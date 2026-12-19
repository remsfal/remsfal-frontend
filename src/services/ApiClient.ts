import axios, {type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
  type AxiosResponse,} from 'axios';
import type { paths as ticketingPaths, components as ticketingComponents, Readable, Writable } from './api/ticketing-schema';
import type { paths as platformPaths, components as platformComponents } from './api/platform-schema';
import type { paths as notificationPaths, components as notificationComponents } from './api/notification-schema';
import { useEventBus } from '@/stores/EventStore';
import { authService } from '@/services/AuthService';
import { reportError } from '@/telemetry/otel';

// Combine all OpenAPI paths
export type ApiPaths = ticketingPaths & platformPaths & notificationPaths;
// Combine all OpenAPI components
export type ApiComponents = ticketingComponents & platformComponents & notificationComponents;

// Re-exported so services can build response/request types without importing a specific *-schema.ts file.
// $Read/$Write markers (from --read-write-markers codegen) resolve identically across all three generated
// schema files, so any one of them serves as the canonical source.
export type { Readable, Writable };

/**
 * Extend AxiosRequestConfig to support a `pathParams` object for URL placeholder substitution.
 */
declare module 'axios' {
  export interface AxiosRequestConfig {
    /**
     * Key-value pairs for pathParams placeholders, e.g. { userId: "42" } for /users/{userId}.
     */
    pathParams?: Record<string, string | number | boolean | null>;

    /**
     * Optional: defines which placeholder syntax is used in the URL.
     * - "curly": {param}  (OpenAPI standard)
     * - "colon": :param   (Express-style)
     * - "both": supports both styles
     *
     * @default "curly"
     */
    pathParamsPlaceholderStyle?: 'curly' | 'colon' | 'both';

    /**
     * Skips the generic error toast for a failed response, and shows more specific message.
     * The error is still reported to telemetry and rethrown.
     */
    suppressErrorToast?: boolean;

    /**
     * Internal flag to prevent infinite retry loops on 401 responses.
     */
    _retry?: boolean;
  }
}

/**
 * Replaces pathParams placeholders in a URL template with actual values.
 *
 * @param template - The URL template containing placeholders (e.g. `/users/{userId}`).
 * @param pathParams - Key-value pairs for placeholder replacement.
 * @param style - The placeholder syntax style to use.
 * @returns The URL with all placeholders replaced.
 * @throws Error if any required path parameter is missing.
 */
export function replacePlaceholders(
  template: string,
  pathParams: AxiosRequestConfig['pathParams'] = {},
  style: AxiosRequestConfig['pathParamsPlaceholderStyle'] = 'curly',
): string {
  // Precompiled safe regex patterns
  const patterns = {
    curly: /\{(\w+)\}/g,
    colon: /:(\w+)/g,
    both: /\{(\w+)\}|:(\w+)/g,
  } as const;

  const rx = patterns[style];

  const url = template.replace(rx, (_m, k1, k2) => {
    const key = (k1 ?? k2) as string;
    const val = pathParams?.[key as keyof typeof pathParams];

    // Allow 0 and false, but not null or undefined
    if (val === null || val === undefined) {
      throw new Error(`Missing path parameter: "${key}"`);
    }
    return encodeURIComponent(String(val));
  });
    // Double-check that no placeholders remain
  if (/\{(\w+)\}/.test(url) || /:(\w+)/.test(url)) {
    throw new Error(`Not all path parameters were replaced. Result: "${url}"`);
  }

  return url;
}

/**
* Axios request interceptor that replaces URL placeholders
 * using the `config.pathParams` object before sending the request.
 */
function emitToast(severity: string, summary: string, detail: string) {
  const bus = useEventBus();
  bus.emit('toast:translate', {
    severity, summary, detail
  });
}

// Telemetry attributes describing the failed request, shared by all response error reports.
function requestAttributes(config: InternalAxiosRequestConfig | undefined, status: number) {
  return {
    'http.method': config?.method ?? 'unknown',
    'http.status_code': status,
    'url.path': config?.url ?? 'unknown',
  };
}
/**
 * Axios interceptors
 */
function requestHandler(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  if (config.url && config.pathParams) {
    const style = config.pathParamsPlaceholderStyle ?? 'curly';
    config.url = replacePlaceholders(config.url, config.pathParams, style);
    delete config.pathParams;
    delete config.pathParamsPlaceholderStyle;
  }
  return config;
}

export function requestErrorHandler(error: AxiosError): Promise<AxiosError> {
  reportError('[request error]', error, { 'http.method': error.config?.method ?? 'unknown' });
  emitToast('error', 'error.general', 'error.apiRequest');
  return Promise.reject(error);
}

/**
 * HTTP Status Code Categories for Response Body Validation
 * 
 * Status codes that should NOT have a response body:
 * - 204 No Content: By definition, this status code must not contain a body
 * 
 * Status codes where response body is OPTIONAL:
 * - 201 Created: May return the created resource OR just a Location header
 * - 202 Accepted: May return status information OR no body
 * - 205 Reset Content: Instructs client to reset view, body is optional
 * 
 * All other 2xx status codes (200, 203, 206, etc.) are expected to have a response body.
 * If they don't, it indicates a potential API error.
 */
const NO_BODY_EXPECTED = new Set([204]); // 204 No Content
const BODY_OPTIONAL = new Set([201, 202, 205]); // 201 Created, 202 Accepted, 205 Reset Content

/**
 * Response interceptor for successful HTTP responses (2xx).
 *
 * This interceptor validates that responses which should contain data actually have it.
 * It gracefully handles all 2xx status codes, differentiating between:
 * - Status codes that must not have a body (204)
 * - Status codes where body is optional (201, 202, 205)
 * - Status codes that should have a body (200, 203, 206, etc.)
 *
 * Shows an error toast only when a response that should have data is empty or undefined.
 * Note: Empty arrays [], empty strings "", 0, and false are considered valid response data.
 *
 * @param response - The Axios response object
 * @returns The unmodified response object
 */
function responseHandler(response: AxiosResponse): AxiosResponse {
  // Handle all 2xx responses gracefully
  if (response.status >= 200 && response.status < 300) {
    // Determine if this status code should have a response body
    const shouldHaveBody = !NO_BODY_EXPECTED.has(response.status) &&
      !BODY_OPTIONAL.has(response.status);
    
    if (shouldHaveBody) {
      const data = response?.data;
      // Check for null or undefined only - allow falsy values like 0, false, '', []
      if (data === null || data === undefined) {
        emitToast('error', 'error.general', 'error.apiResponse');
      }
    }
  }
  return response;
}

function createAxiosInstance() {
  // indexes: null serializes array params as repeated keys (status=OPEN&status=CLOSED)
  // instead of axios' default bracket notation (status[]=OPEN), matching the backend's expected format.
  const instance = axios.create({ paramsSerializer: { indexes: null } });

  let isRefreshing = false;
  let pendingQueue: Array<{ resolve: () => void; reject: (e: unknown) => void }> = [];

  const processQueue = (error: unknown) => {
    pendingQueue.forEach(p => error ? p.reject(error) : p.resolve());
    pendingQueue = [];
  };

  const responseErrorHandler = async (error: AxiosError) => {
    const originalConfig = error.config;

    if (error.response?.status === 401 && !originalConfig?._retry) {
      if (isRefreshing) {
        return new Promise<void>((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then(() => instance(originalConfig!))
          .catch(e => { throw e; });
      }

      originalConfig!._retry = true;
      isRefreshing = true;

      const refreshResult = await authService.refreshTokens();
      isRefreshing = false;

      if (refreshResult === 'refreshed') {
        processQueue(null);
        return instance(originalConfig!);
      }
      if (refreshResult === 'expired') {
        processQueue(error);
        useEventBus().emit('auth:session-expired', {});
        throw error;
      }
      // Server not reachable: the session may still be valid, so this must not end it.
      // The thrown error deliberately carries no `response`, so callers checking for a
      // 401 (e.g. UserSession.refreshSessionState) don't treat the user as logged out.
      const unavailableError = new Error('Token refresh unavailable', { cause: error });
      processQueue(unavailableError);
      reportError('[token refresh unavailable]', error, requestAttributes(originalConfig, 401));
      emitToast('error', 'error.general', 'error.apiResponse');
      throw unavailableError;
    }

    reportError('[response error]', error, requestAttributes(error.config, error.response?.status ?? 0));
    if (!error.config?.suppressErrorToast) {
      emitToast('error', 'error.general', 'error.apiResponse');
    }
    throw error;
  };

  instance.interceptors.request.use(requestHandler, requestErrorHandler);
  instance.interceptors.response.use(responseHandler, responseErrorHandler);
  return instance;
}

// ============================================================================
// Type-Safe API Client with OpenAPI Validation
// ============================================================================

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export type PathsForMethod<M extends HttpMethod> = {
  [P in keyof ApiPaths]: M extends keyof ApiPaths[P] ? P : never;
}[keyof ApiPaths];

// Extract request body type
type RequestBody<P extends keyof ApiPaths, M extends HttpMethod> =
  P extends keyof ApiPaths
    ? M extends keyof ApiPaths[P]
      ? ApiPaths[P][M] extends { requestBody?: { content: { 'application/json': infer Body } } }
        ? Writable<Body>
        : ApiPaths[P][M] extends { requestBody?: { content: { 'multipart/form-data': unknown } } }
          ? FormData
          : never
      : never
    : never;

// Extract path parameters
type PathParams<P extends keyof ApiPaths, M extends HttpMethod> =
  P extends keyof ApiPaths
    ? M extends keyof ApiPaths[P]
      ? ApiPaths[P][M] extends { parameters: { path?: infer Params } }
        ? Params
        : Record<string, never>
      : Record<string, never>
    : Record<string, never>;

// Extract query parameters
type QueryParams<P extends keyof ApiPaths, M extends HttpMethod> =
  P extends keyof ApiPaths
    ? M extends keyof ApiPaths[P]
      ? ApiPaths[P][M] extends { parameters: { query?: infer Params } }
        ? Params
        : Record<string, never>
      : Record<string, never>
    : Record<string, never>;

// Extract response type
type ResponseType<P extends keyof ApiPaths, M extends HttpMethod> =
  P extends keyof ApiPaths
    ? M extends keyof ApiPaths[P]
      ? ApiPaths[P][M] extends { responses: { 200: { content: { 'application/json': infer Res } } } }
        ? Readable<Res>
        : ApiPaths[P][M] extends { responses: { 204: unknown } }
          ? void
          : ApiPaths[P][M] extends { responses: { 200: unknown } }
            ? void
            : unknown
      : unknown
    : unknown;

// Convert path parameters to Record<string, string | number>
type PathParamsConfig<P> = {
  [K in keyof P]: string | number;
};

// Request options
export type RequestOptions<P extends keyof ApiPaths, M extends HttpMethod> = {
  pathParams?: PathParamsConfig<PathParams<P, M>>;
  params?: QueryParams<P, M>;
  config?: AxiosRequestConfig;
};

/**
 * Type-safe API client wrapper with full OpenAPI validation.
 * Wraps the Axios instance with interceptors while providing compile-time type safety.
 */
class ApiClient {
  private readonly instance: AxiosInstance;

  constructor() {
    this.instance = createAxiosInstance();
  }

  /**
   * Type-safe GET request
   *
   * @example
   * const members = await apiClient.get('/api/v1/projects/{projectId}/members', {
   *   pathParams: { projectId: '123' }
   * });
   */
  async get<P extends PathsForMethod<'get'>>(
    path: P,
    options?: RequestOptions<P, 'get'>
  ): Promise<ResponseType<P, 'get'>> {
    const response = await this.instance.get(path as string, {
      pathParams: options?.pathParams,
      params: options?.params,
      ...options?.config,
    });
    return response.data;
  }

  /**
   * Type-safe POST request
   *
   * @example
   * const member = await apiClient.post('/api/v1/projects/{projectId}/members',
   *   { email: 'user@example.com', role: 'MANAGER' },
   *   { pathParams: { projectId: '123' } }
   * );
   */
  async post<P extends PathsForMethod<'post'>>(
    path: P,
    body: RequestBody<P, 'post'>,
    options?: RequestOptions<P, 'post'>
  ): Promise<ResponseType<P, 'post'>> {
    const response = await this.instance.post(path as string, body, {
      pathParams: options?.pathParams,
      params: options?.params,
      ...options?.config,
    });
    return response.data;
  }

  /**
   * Type-safe PUT request
   *
   * @example
   * const updated = await apiClient.put('/api/v1/projects/{projectId}',
   *   { title: 'New Title' },
   *   { pathParams: { projectId: '123' } }
   * );
   */
  async put<P extends PathsForMethod<'put'>>(
    path: P,
    body: RequestBody<P, 'put'>,
    options?: RequestOptions<P, 'put'>
  ): Promise<ResponseType<P, 'put'>> {
    const response = await this.instance.put(path as string, body, {
      pathParams: options?.pathParams,
      params: options?.params,
      ...options?.config,
    });
    return response.data;
  }

  /**
   * Type-safe PATCH request
   *
   * @example
   * const updated = await apiClient.patch('/api/v1/projects/{projectId}/members/{memberId}',
   *   { role: 'CONTRACTOR' },
   *   { pathParams: { projectId: '123', memberId: '456' } }
   * );
   */
  async patch<P extends PathsForMethod<'patch'>>(
    path: P,
    body: RequestBody<P, 'patch'>,
    options?: RequestOptions<P, 'patch'>
  ): Promise<ResponseType<P, 'patch'>> {
    const response = await this.instance.patch(path as string, body, {
      pathParams: options?.pathParams,
      params: options?.params,
      ...options?.config,
    });
    return response.data;
  }

  /**
   * Type-safe DELETE request
   *
   * @example
   * await apiClient.delete('/api/v1/projects/{projectId}/members/{memberId}', {
   *   pathParams: { projectId: '123', memberId: '456' }
   * });
   */
  async delete<P extends PathsForMethod<'delete'>>(
    path: P,
    options?: RequestOptions<P, 'delete'>
  ): Promise<ResponseType<P, 'delete'>> {
    const response = await this.instance.delete(path as string, {
      pathParams: options?.pathParams,
      params: options?.params,
      ...options?.config,
    });
    return response.data;
  }
}

export const apiClient = new ApiClient();
