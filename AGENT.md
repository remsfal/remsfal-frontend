# AGENT.md

Central AI instructions for the remsfal-frontend repository.
**This is the single source of truth — edit only this file when conventions change.**

## Project Overview

This is the frontend for Remsfal, an open-source facility management software built as a Vue 3 single-page application (SPA) using Vite. It manages real estate projects and works in conjunction with the [`remsfal-backend`](https://github.com/remsfal/remsfal-backend) repository.

**Technology Stack**: Vue 3 (Composition API), TypeScript, Vite, OpenVue 1.2 (MIT-licensed fork of PrimeVue 4, pinned to `1.2.0`), OpenIcons 1.4 (MIT-licensed fork of PrimeIcons, pinned to `1.4.0`), TailwindCSS 4, Pinia, Vue Router 5 (file-based routing), Vitest, Cypress

**Live Version**: https://remsfal.de

## Project Architecture

### Guiding Principles

- **Feature cohesion over technical layering** — code that changes together lives together: a domain's components,
  composables, services, stores and views sit in one feature slice, not spread over global `components/`, `services/`, …
- **Role boundaries** — the app serves three roles (manager, tenant, contractor). Code of one role never depends on
  another role; what several roles need lives in `features/common/`.
- **Nuxt-inspired conventions in Vite** — file-based routing and layouts resolved from route meta, without Nuxt.
- **Thin edges** — pages only map a route to a view; layouts only provide the role chrome.

### Directory Structure

```
src/
├── pages/                      # File-based routes (Vue Router v5); route name + layout via <route> block
│   ├── index.vue               →  /                                (layout: public)
│   ├── login.vue, verify-additional-email.vue                      (layout: auth)
│   ├── manager/                →  /manager/...                     (layout: manager)
│   │   ├── dashboard.vue, projects.vue, activity-feeds.vue
│   │   ├── account-data.vue, account-settings.vue
│   │   ├── contractors/        index.vue, [organizationId].vue
│   │   └── organizations/      new.vue, [organizationId].vue
│   ├── projects/[projectId]/   →  /projects/:projectId/...         (layout: project)
│   │   ├── dashboard.vue, settings.vue
│   │   ├── issues/             index.vue, [issueId].vue
│   │   ├── units/              index.vue, {property,building,apartment,site,storage,commercial}/[unitId].vue
│   │   ├── tenants/            index.vue, [tenantId].vue
│   │   ├── agreements/         index.vue, [agreementId].vue
│   │   └── contractors/        index.vue, [contractorId].vue
│   ├── tenant/                 →  /tenant/...                      (layout: tenant)
│   │   ├── dashboard.vue, account-data.vue, properties.vue, organizations.vue
│   │   └── issues/             index.vue, [issueId].vue
│   └── contractor/             →  /contractor/...                  (layout: contractor)
│       ├── dashboard.vue, account-data.vue, account-settings.vue, properties.vue
│       ├── orders/             open.vue, ongoing.vue, closed.vue, [issueId].vue
│       ├── clients/            index.vue
│       └── organizations/      new.vue, [organizationId].vue
│
├── layouts/                    # One layout per role, selected by route.meta.layout
│   ├── manager.vue             # ManagerMenu + ManagerTopbar + ManagerMobileBar
│   ├── project.vue             # ProjectMenu + ManagerTopbar + ProjectMobileBar
│   ├── tenant.vue              # TenantMenu + AppSimpleTopbar + TenantMobileBar
│   ├── contractor.vue          # ContractorMenu + AppSimpleTopbar + ContractorMobileBar
│   ├── public.vue              # AppSimpleTopbar + AppFooter (landing page)
│   ├── auth.vue                # Login / email verification pages
│   ├── components/             # Layout chrome (AppRoleLayout, Topbars, Menus, MobileBars)
│   └── composables/            # layout.ts, useMobileBarActiveState, useOrganizationMenuSections, ...
│
├── features/                   # Feature slices: features/<view>/<domain>/, index.ts = public API
│   ├── manager/                # Manager view (role manager)
│   │   ├── activityFeeds/      # components, composables, services, stores, views
│   │   └── contractors/        # components, views
│   ├── project/                # Project view (role manager, inside one project)
│   │   ├── rentableUnits/      # components, composables, services (PropertyService, ...), stores
│   │   ├── rentalAgreements/   # components (Step1..Step4 wizard, ...), services, views
│   │   ├── issues/             # components, composables, services (IssueService, ...), views
│   │   ├── contractors/        # components, services (ProjectContractorService), views
│   │   └── settings/           # components, views
│   ├── tenant/                 # Tenant view (role tenant)
│   │   ├── tenancies/          # components (TenancieContractList, ...), services (TenancyService)
│   │   └── tenantIssues/       # components (NewTenancyIssueDialog, ...), services, views
│   ├── contractor/             # Contractor view (role contractor)
│   │   ├── orderManagement/    # components, services, views
│   │   └── customers/          # components, services, views
│   └── common/                 # Domains used by more than one role or by no role at all
│       ├── authentication/     # components, composables, views, platform.ts
│       ├── landing/            # views (LandingPageView, the public start page)
│       ├── organizations/      # components (OrganizationDashboardCards, ...), services (OrganizationService),
│       │                       # stores (OrganizationStore), views
│       ├── projects/           # components (MemberAutoComplete, NewProjectDialog, ...),
│       │                       # composables (useProjectMembers),
│       │                       # services (ProjectService, ProjectMemberService, OrganizationMemberService),
│       │                       # stores (ProjectStore), views (ProjectSelectionView)
│       ├── users/              # components, services (UserService), views
│       ├── issues/             # issueTypes.ts (IssueType, IssueStatus, ...), issueLabels.ts, issueCategories.ts
│       └── rentableUnits/      # unitTypes.ts (UnitType), unitTypeIcons.ts, unitLabels.ts (getUnitTypeLabel,
│                               # formatUnitLabel) — the only place to turn a unit type into a label or icon
│
├── components/                 # Generic, domain-agnostic UI components used by ≥2 features,
│                               # e.g. BaseCard, BaseDialog, KpiCard, PhoneInput, AddressCard, TimelineCard
├── composables/                # Generic composables used by ≥2 features, e.g. useAddressForm
├── services/                   # App-wide infrastructure: ApiClient.ts, AuthService.ts, AddressService.ts,
│                               # generated OpenAPI schemas in services/api/
├── stores/                     # App-wide Pinia stores: UserSession.ts, EventStore.ts
├── router/                     # index.ts (thin), guards.ts, typed-meta.d.ts
├── i18n/                       # i18n config, number formats, locale files
├── helper/                     # Generic utility functions (dates, validation, redirects, IndexedDB, ...)
├── types/, constants/, telemetry/, assets/
│
├── extensions/                 # Reserved for downstream projects — empty upstream (see "Downstream Extensions")
│   ├── overrides/              # Mirror of src/: replaces the upstream file with the same relative path
│   ├── pages/                  # Additional routes (second routesFolder)
│   ├── features/               # New downstream code
│   ├── locales/                # de.json / en.json merged over the upstream messages
│   ├── main.ts                 # Optional entry point: install(app) registers downstream plugins
│   └── package.json            # npm workspace for downstream dependencies (none upstream)
│
├── App.vue                     # Root: resolves route.meta.layout → renders the layout around <RouterView>
├── main.ts                     # Bootstrap only
└── sw.ts                       # Service worker (PWA / push notifications)

test/                           # Mirrors src/ (pages/, layouts/, features/, components/, ...);
├── setup/                      # Global Vitest setup (OpenVue, i18n, router, Pinia)
└── mocks/                      # MSW handlers and fixtures
cypress/e2e/                    # Cypress specs (*.cy.ts)
```

### Pages and Routing

- Routes are generated from `src/pages/` by the router plugin built into Vue Router v5 (`vue-router/vite`); they are
  lazy-loaded automatically. Do not add routes by hand to `src/router/index.ts`.
- Every page declares its route name and meta in a `<route>` block. The meta keys are typed in
  `src/router/typed-meta.d.ts`; route names are typed via the generated `RouteNamedMap`, so navigate with named routes
  (`router.push({ name: 'ProjectDashboard', params: { projectId } })`), never with string paths.
- Pages are thin: they read route params and render **one** view from a feature barrel. No API calls, no business logic.

```vue
<!-- src/pages/projects/[projectId]/contractors/index.vue -->
<route lang="yaml">
name: ProjectContractorList
meta:
  layout: project
  requiresAuth: true
</route>

<script setup lang="ts">
import { ProjectContractorListView } from '@/features/project/contractors'
import { useRoute } from 'vue-router'
const route = useRoute('ProjectContractorList')
</script>

<template>
  <ProjectContractorListView :projectId="(route.params.projectId as string)" />
</template>
```

- Authentication and role redirects live in `src/router/guards.ts` (`requiresAuth`, `homeRouteFor`).

### Layouts

- `App.vue` renders the layout named in `route.meta.layout` (`manager`, `project`, `tenant`, `contractor`, `public`,
  `auth`) around `<RouterView>`. Each role layout wraps `AppRoleLayout` with its own menu, topbar and mobile bar.
- While the app is closed (CONSTRUCTION/MAINTENANCE, see "Environment Configuration"), `App.vue` uses the `closed`
  layout for every page, regardless of `route.meta.layout`.
- Layout chrome belongs to `src/layouts/components/`, layout-scoped composables to `src/layouts/composables/`.
- Menu entries and mobile bar items use i18n keys (`managerMenu.*`, `projectMenu.*`, `tenantMenu.*`,
  `consultantMenu.*`); the mobile bar reuses the keys of the sidebar menu.

### Feature Slices

A feature slice is `src/features/<view>/<domain>/`. `<view>` is `manager`, `project`, `tenant`, `contractor` or
`common`; `<domain>` is a camelCase business domain (`rentalAgreements`, `orderManagement`, …).

**Slice layout** — only the folders a slice needs:

```
features/project/contractors/
├── components/      # ContractorListCard.vue, NewContractorButton.vue, ...
├── composables/     # use*.ts used by this slice (sibling of components/, not inside it)
├── services/        # ContractorService.ts — the only place that calls apiClient
├── stores/          # [Name]Store.ts, only if several components share state
├── views/           # ProjectContractorListView.vue, ProjectContractorDetailView.vue
├── *.ts             # Domain helpers without a folder of their own (e.g. common/issues/issueLabels.ts)
└── index.ts         # Public API
```

**Public API (`index.ts`)**
- The barrel exports everything other code may use: views, components, services, stores **and** types
  (`export { tenantService, type TenantJson } from './services/TenantService'`). If a consumer needs something the
  barrel does not export yet, add it to the barrel.
- **Outside the slice** (pages, other slices, layouts) import only via the barrel.
- **Inside the slice** import with direct paths (`@/features/project/contractors/components/ContractorListCard.vue`),
  never via the own barrel: the barrel re-exports the views, so a view importing its own barrel is a circular import
  and pulls the whole slice into every chunk.
- Two intentional exceptions import a module directly from outside its slice (see the comments there):
  `src/stores/UserSession.ts` → `UserService` (keeps the route-level views of the `users` barrel out of the main
  chunk) and `src/router/guards.ts` → `ProjectStore` (the global test setup loads the router; importing the barrel
  there would evaluate it before a test's `vi.mock` calls are registered).

```ts
// ✅ Outside the slice — through the public API
import { TenantCard, type TenantJson } from '@/features/project/tenants'

// ✅ Inside the slice — direct path
import TenantCard from '@/features/project/tenants/components/TenantCard.vue'

// ❌ Outside the slice — reaching into internals
import type { TenantJson } from '@/features/project/tenants/services/TenantService'
```

**Dependency rules**
- `manager`, `tenant` and `contractor` never import from each other, and pages of one role (`src/pages/<role>/`)
  only use features of their own role or `common/`.
- `project` belongs to the manager role (a manager manages the projects), so `manager` ↔ `project` dependencies are
  allowed — e.g. `pages/manager/dashboard.vue` uses `ProjectDashboardIssueCard` from `project/issues`.
- `common/` never imports from a view slice (`manager`, `project`, `tenant`, `contractor`).
- Slices may use `src/components/`, `src/composables/`, `src/services/`, `src/stores/` and `src/helper/`; those
  generic folders never import from `features/` (sole exception: `UserSession` → `UserService`, see above).
  Layouts may use feature barrels (e.g. `ManagerTopbar` uses `useProjectStore` from `common/projects`).
- Types needed by several roles belong to a `common/` domain, not to a view-specific service. Example: the issue enums
  are defined in `features/common/issues/issueTypes.ts`; `project/issues/services/IssueService.ts` only re-exports
  them. Likewise unit type labels and icons come only from `common/rentableUnits`.
- There is no global `src/views/` folder — views live in the `views/` folder of their slice.

### Where Does New Code Go?

Decide in this order:

1. **Used by exactly one role** → `features/<view>/<domain>/` of that role (`manager`, `project`, `tenant`,
   `contractor`). Pick an existing domain if it fits, otherwise create a new slice with an `index.ts`.
2. **Used by more than one role, or by no role** (public pages, login) → `features/common/<domain>/`.
   If a domain starts in one role and a second role needs it later, move it to `common/` instead of importing across
   roles.
3. **Generic and domain-agnostic** (a card wrapper, an input, a formatting helper that knows nothing about the
   business domain) and used by ≥2 features → `src/components/`, `src/composables/` or `src/helper/`.
   Until a second feature needs it, keep it in the slice.
4. **App-wide infrastructure** (HTTP client, session, event bus) → `src/services/`, `src/stores/`.

Don't confuse `src/components/` with `features/common/`: the former holds domain-agnostic building blocks, the latter
cohesive business domains that several roles share.

### Implementing a New Feature

1. **API:** update the OpenAPI spec in `/openapi` if needed and run `npm run openapi`. Add or extend the resource
   service in `features/<view>/<domain>/services/` (one service per backend resource, see "Service Layer Pattern").
2. **UI:** build components in `components/` (cards on `BaseCard`, dialogs on `BaseDialog`, forms with OpenVue Forms +
   Zod), and a `*View.vue` in `views/` that composes the cards. Add a store only for state shared by several components.
3. **Public API:** export the view and everything other code needs from the slice's `index.ts`.
4. **Route:** add a page in `src/pages/<role>/...` with a `<route>` block (name, layout, `requiresAuth`) that renders
   the view. Add menu and mobile bar entries in `src/layouts/components/` if the page needs navigation.
5. **i18n:** add every key to `src/i18n/locales/de.json` **and** `en.json`.
6. **Tests:** Vitest specs in `test/` at the mirrored path (`test/features/<view>/<domain>/...`, `test/pages/...`);
   dialog-based workflows (button → dialog → table) as Cypress specs in `cypress/e2e/`.
7. **Check:** `npm run lint`, `npm run type-check`, `npm run test:unit`.

### Import Order

Follow the pattern established in `PropertyDataCard.vue`:
```ts
// 1. Vue core
import { ref, reactive, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useToast } from 'openvue/usetoast';

// 2. OpenVue Components
import Button from 'openvue/button';
// ...

// 3. Third-party (forms, validation, etc.)
import { Form } from '@openvue/forms';
import { z } from 'zod';

// 4. Internal generic components
import BaseCard from '@/components/BaseCard.vue';

// 5. Feature modules, services & types
import { tenantService, type TenantJson } from '@/features/project/tenants';

// Props & Emits defined directly in <script setup> (no import section)
```

Only one import per module — use inline `type` modifiers instead of a second `import type` from the same module
(enforced by `import-x/no-duplicates`).

## Development Commands

```bash
# Development server with backend proxy
npm run dev

# Build for production (type check + build)
npm run build

# Run unit tests
npm run test:unit

# Run unit tests in watch mode
npm run test:unit:dev

# Run end-to-end tests (test:e2e serves the test bundle built by test:build from dist-coverage/)
npm run test:build
npm run test:e2e

# Run E2E tests in development mode
npm run test:e2e:dev

# Run all tests (unit + e2e)
npm run test

# Type checking
npm run type-check

# Linting
npm run lint          # Check only
npm run lint:fix      # Auto-fix issues

# Style linting
npm run stylelint      # Check CSS/SCSS
npm run stylelint:fix  # Auto-fix styles

# Regenerate OpenAPI TypeScript schemas
npm run openapi                  # All schemas
npm run openapi:platform         # Platform microservice only
npm run openapi:ticketing        # Ticketing microservice only
npm run openapi:notification     # Notification microservice only
```

## High-Level Architecture

### Microservices-Oriented API Layer

The application communicates with three separate backend microservices, each with its own OpenAPI specification:

- **Platform** (`/api` → localhost:8080) - Core platform functionality
- **Ticketing** (`/ticketing` → localhost:8081) - Issue/ticket management
- **Notification** (`/notification` → localhost:8082) - Notification service (e.g. email settings)

The development proxy (`server.proxy` in `vite.config.ts`) routes requests to the appropriate backends.

### API Integration Pattern

```
User Code
    ↓
Service Classes (ProjectMemberService, IssueService, etc.)
    ↓
apiClient (Type-safe HTTP methods: get, post, put, patch, delete)
    ↓
Axios Instance (with interceptors)
    ↓
OpenAPI-generated schemas (platform-schema.ts, ticketing-schema.ts, notification-schema.ts)
```

**Type-Safe API Calls**:
- OpenAPI specs in `/openapi` directory are the source of truth
- `openapi-typescript` generates TypeScript schemas from specs
- `ApiClient` class in `src/services/ApiClient.ts` provides type-safe HTTP methods
- Path parameters use simplified syntax: `pathParams: { projectId, memberId }`
- Axios interceptors handle URL placeholder replacement and global error handling

**API Client Usage**:
```typescript
// Import the singleton instance and type definitions
import { apiClient, type ApiComponents } from '@/services/ApiClient.ts';

// Extract types from OpenAPI schemas
export type MemberRole = ApiComponents['schemas']['MemberRole'];
export type ProjectMember = ApiComponents['schemas']['ProjectMemberJson'];

// Use type-safe HTTP methods
const members = await apiClient.get('/api/v1/projects/{projectId}/members', {
  pathParams: { projectId: '123' }
});

const newMember = await apiClient.post('/api/v1/projects/{projectId}/members',
  { email: 'user@example.com', role: 'MANAGER' },
  { pathParams: { projectId: '123' } }
);
```

**When modifying API integration**:
1. Update the OpenAPI spec file in `/openapi` directory
2. Run `npm run openapi` to regenerate TypeScript schemas
3. Update service classes if endpoints changed
4. The `apiClient` methods will enforce correct types at compile time

### State Management Architecture

**Pinia Stores** (composition API pattern):
- App-wide stores in `src/stores/`: `UserSessionStore` (authentication state, user contexts, login/logout) and
  `EventStore` (typed event bus for cross-component communication)
- Domain stores live in the `stores/` folder of their feature slice, e.g. `ProjectStore` (`common/projects`),
  `OrganizationStore` (`common/organizations`), `RentableUnitsStore` (`project/rentableUnits`)

Store files are named `[Name]Store.ts` (e.g., `ProjectStore.ts`). Keep stores focused and domain-specific.

**UI State** (separate from Pinia):
- `src/layouts/composables/layout.ts` manages layout state (menu visibility, dark mode, active menu)
- Uses Vue 3 `reactive()` and `ref()` for UI chrome state
- Provides `useLayout()` composable for components

**Key Pattern**: Application data uses Pinia, UI chrome state uses composables.

### Role-Based Routing

The backend returns the user's contexts (`MANAGER`, `CONTRACTOR`, `TENANT`) in `UserJson.userContexts`:
- `useUserSessionStore()` exposes them as the getters `isManager`, `isTenant` and `isContractor` — use these instead of parsing `userContexts`
- Each view has its own layout with dedicated menu/topbar/mobile bar components
- The login and landing pages redirect authenticated users to their home route based on the contexts (`homeRouteFor` in `src/router/guards.ts`)
- Switching between views happens through context-dependent menu entries (e.g. "Persönliche Mietverhältnisse" in the manager menu is only visible with the `TENANT` context)
- Named routes facilitate conditional navigation

Pages, layouts and views are described in "Project Architecture" above.

### Component Standards

**Required Patterns** (enforced via ESLint):
- Always use `<script setup>` syntax with TypeScript
- Component block order: `<script setup>`, `<template>`, `<style scoped>`
- Use `defineProps<T>()` and `defineEmits<T>()` with TypeScript interfaces
- PascalCase for component names and file names
- camelCase for attributes and event names (NOT kebab-case)

**OpenVue Integration**:
- [OpenVue](https://openvue.dev) is a community-maintained, MIT-licensed fork of PrimeVue 4.5.5 (not affiliated with PrimeTek). Its component APIs and `p-*` CSS classes match PrimeVue 4
- Components auto-imported via `unplugin-vue-components` (`PrimeVueResolver` from `@openvue/auto-import-resolver` — the export keeps its PrimeVue name)
- Theme: Aura (`@openvue/themes/aura`)
- Use OpenVue components when available instead of custom implementations
- Toast/dialog/confirm services available globally
- **Do NOT add `primevue` or `@primevue/*` packages back.** PrimeVue 5 is no longer MIT-licensed — it requires a paid PrimeUI Commercial license — which is why the project switched to OpenVue. All four OpenVue packages (`openvue`, `@openvue/forms`, `@openvue/themes`, `@openvue/auto-import-resolver`) are pinned to the exact version `1.2.0` in `package.json`; upgrade them together.
- Icons come from [OpenIcons](https://openicons.openvue.dev/) (`@openvue/openicons`, pinned to `1.4.0`), loaded in `src/assets/styles.scss` via its PrimeIcons compatibility stylesheet `@openvue/openicons/primeicons.css`. Keep using the `pi pi-*` classes (e.g. `icon="pi pi-check"`) for consistency with existing code; `pi-prime` does not exist in OpenIcons. **Do NOT add `primeicons` back.**
- `.github/dependabot.yml` still lists `primevue` / `@primevue/*` and `primeicons` in its major-version `ignore` rules. These entries are leftovers that no longer match any dependency, so they have no effect on OpenVue. They stay until the pinning is removed in a separate change — do not edit `.github/` as part of OpenVue work.

**Accessibility — Label Association**:
- Always associate `<label>` with its control via a matching `for` / `id` pair (SonarCloud rule Web:S6853) — applies to every new form field, not just the ones already flagged
- For native inputs: `<label for="field-id">` + `<InputText id="field-id" />`
- For OpenVue components that already expose their own `inputId` prop (e.g. `Select`, `AutoComplete`, `MultiSelect`, `DatePicker`): bind `<label for="field-id">` + `inputId="field-id"` directly — do not use a plain `id`, it does not reach the inner control
- For custom composite components (e.g. `PhoneInput`): follow the OpenVue convention of an `inputId` prop that is bound to the inner `<input>` element, then pass it from the parent

```vue
<!-- PhoneInput.vue -->
const props = defineProps<{ inputId?: string }>()
<InputText :id="inputId" ... />

<!-- parent template -->
<label for="org-phone" class="font-medium">{{ t('organization.phone') }}</label>
<PhoneInput inputId="org-phone" v-model="phone" />
```

- Existing composite components with this pattern: `PhoneInput` (`src/components/PhoneInput.vue`), `MemberAutoComplete` (`src/features/common/projects/components/MemberAutoComplete.vue`)
- Apply the same `inputId` prop to every new composite input component

**BaseCard Component** (`src/components/BaseCard.vue`):
- Standardized wrapper around OpenVue Card with consistent styling
- Default classes: `flex flex-col gap-4 basis-full`
- Default title styling: `font-semibold text-xl`
- All OpenVue Card slots are supported (title, subtitle, header, content, footer)
- **Use BaseCard instead of OpenVue Card directly** for consistent styling across the application

Usage examples:
```vue
<!-- Basic usage with default styling -->
<BaseCard>
  <template #title>Card Title</template>
  <template #content>Card content here</template>
</BaseCard>

<!-- Custom title styling (e.g., for danger zones) -->
<BaseCard titleClass="text-red-600 font-semibold text-xl">
  <template #title>Danger Zone</template>
  <template #content>Dangerous actions here</template>
</BaseCard>

<!-- Custom card classes -->
<BaseCard cardClass="mb-4">
  <template #content>Custom card styling</template>
</BaseCard>

<!-- Disable default classes -->
<BaseCard cardClass="">
  <template #content>No default styling</template>
</BaseCard>

<!-- Unstyled title (no wrapper div) -->
<BaseCard :unstyled="true">
  <template #title>
    <div class="custom-title-class">Custom Title</div>
  </template>
</BaseCard>
```

Props:
- `cardClass` (string | null): Custom CSS classes for the card. Default: `'flex flex-col gap-4 basis-full'`
- `titleClass` (string): CSS classes for the title wrapper div. Default: `'font-semibold text-xl'`
- `unstyled` (boolean): Disable automatic title wrapper. Default: `false`

**BaseDialog Component** (`src/components/BaseDialog.vue`):
- Standardized wrapper around OpenVue Dialog with consistent styling
- Default: `modal: true`, `dialogClass: 'w-full max-w-lg'`
- All OpenVue Dialog slots and attributes are forwarded via `v-bind="$attrs"`
- **Use BaseDialog instead of OpenVue Dialog directly** — exception: dialogs that contain a Stepper may use Dialog directly
- Do NOT set `dialogClass` unless there is a specific layout reason; use the default

Usage example:
```vue
<BaseDialog v-model:visible="visible" :header="t('my.dialog.title')">
  <template #default>
    <!-- dialog content -->
  </template>
  <template #footer>
    <Button :label="t('button.cancel')" severity="secondary" @click="visible = false" />
    <Button :label="t('button.save')" @click="onSave" />
  </template>
</BaseDialog>
```

Props:
- `dialogClass` (string | null): CSS classes for the dialog. Default: `'w-full max-w-lg'`
- `modal` (boolean): Whether the dialog is modal. Default: `true`

**Tables & Lists (DataTable vs. DataView)**:

Choose the component by the shape of the data, not by the desired look:
- **DataTable** — columnar data (sorting, pagination, aligned columns). The default choice.
- **DataView** (or a plain `v-for` list) — rich entries that don't fit into columns (e.g. `ActivityFeedItem` with checkbox, icon, two-line title and hover actions; `TenantCard` with wrapping layout; `TenantIssueListItem` with title and tag group).
- Structure for list pages: `*View.vue` (thin) → `*Card.vue` (`BaseCard` with `#title`, `:loading`, toolbar, `DataView`) → `*Item.vue` (one row with `interactive-row`). Reference: `ActivityFeedView` → `ActivityFeedCard` → `ActivityFeedItem`, `TenantIssueListView` → `TenantIssueListCard` → `TenantIssueListItem`.
- Toolbar inputs: search as `InputGroup` (search icon | `InputText` | clear `Button`); filter `Select`s with `showClear` instead of "All …" options.

Both follow **one interaction contract**, with DataTable as the reference:
- **Clickable DataTable**: `rowHover` + `class="cursor-pointer"` + `@rowClick` (see `ContractorListCard.vue`). Type the handler with `DataTableRowClickEvent`.
- **Non-clickable DataTable**: no `rowHover` — hover must never suggest an action that doesn't exist.
- **Never** use `selectionMode` just to detect a click. Only use it when the selection state is actually bound (`v-model:selection` / `v-model:selectionKeys`).
- **Clickable DataView / list row**: use the `interactive-row` utility (defined in `src/assets/tailwind.css`). It applies the semantic `--p-content-hover-*` tokens that DataTable's `rowHover` resolves to, plus `cursor-pointer` and a `focus-visible` ring. Never reference component tokens like `--p-datatable-*` outside that component — OpenVue only injects them once the component is mounted, so they are undefined on pages without a DataTable. Keep `role="button"`, `tabindex="0"` and `@keydown.enter` for keyboard access.
- Row separators: `border-b border-surface` / `border-t border-surface` (same color as DataTable cell borders).
- **Don't**: hover shadows (`hover:shadow-*`), rounded rows, lifting/scale effects, or hand-picked `hover:bg-surface-*` colors.

**Theme-aware colors — no `isDarkTheme` ternaries**:
- `tailwindcss-primeui` is imported in `src/assets/tailwind.css` and provides token-based utilities that adapt to light/dark mode automatically: `text-color`, `text-muted-color`, `border-surface`, `bg-emphasis`, `bg-highlight`, `rounded-border`, …
- Prefer these over `:class="isDarkTheme ? 'text-surface-400' : 'text-surface-600'"`-style branches.

### Form Validation Pattern

**Standard:** All forms use **OpenVue Forms + Zod Resolver** for schema-based validation with **OpenVue Message** component for error display.

**Pattern:**
```typescript
import { Form } from '@openvue/forms';
import type { FormSubmitEvent } from '@openvue/forms';
import { zodResolver } from '@openvue/forms/resolvers/zod';
import { z } from 'zod';
import Message from 'openvue/message';

// Define Zod schema with trim() for string inputs
const schema = z.object({
  fieldName: z
    .string()
    .trim()
    .min(3, { message: t('validation.minLength', { min: 3 }) })
    .max(100, { message: t('validation.maxLength', { max: 100 }) })
});

const resolver = zodResolver(schema);
const initialValues = ref({ fieldName: '' });

// Submit handler
const onSubmit = (event: FormSubmitEvent) => {
  const formState = event.states;
  const fieldValue = formState.fieldName?.value?.trim() || '';

  if (!event.valid || !fieldValue) {
    return;
  }

  // ... API call with fieldValue
};
```

**Template:**
```vue
<Form v-slot="$form" :initialValues :resolver @submit="onSubmit">
  <div class="flex flex-col gap-4">
    <label for="fieldName" class="font-semibold">
      {{ t('form.label') }}
    </label>

    <InputText
      name="fieldName"
      type="text"
      :placeholder="t('form.placeholder')"
      :class="{ 'p-invalid': $form.fieldName?.invalid && $form.fieldName?.touched }"
      autofocus
      fluid
    />

    <Message v-if="$form.fieldName?.invalid" severity="error" size="small" variant="simple">
      {{ $form.fieldName.error.message }}
    </Message>
  </div>

  <div class="flex justify-end gap-3 mt-6">
    <Button type="button" :label="t('button.cancel')" severity="secondary" @click="onCancel" />
    <Button
      type="submit"
      :label="t('button.submit')"
      icon="pi pi-check"
      :disabled="!$form.fieldName?.valid || !$form.fieldName?.dirty"
    />
  </div>
</Form>
```

**Key Points:**
- Use `name` attribute on inputs (no v-model needed)
- Access form state via `$form` slot prop
- Use `z.string().trim()` for automatic trimming in Zod schema
- **Error display:** Use `<Message>` component with `v-if="$form.fieldName?.invalid"` for validation errors
- **Button state:** Disable submit button with `:disabled="!$form.fieldName?.valid || !$form.fieldName?.dirty"`
- **Touch state:** Only show errors after field is touched: `$form.fieldName?.touched`
- **p-invalid class:** Apply only when invalid AND touched: `:class="{ 'p-invalid': $form.fieldName?.invalid && $form.fieldName?.touched }"`

**Validation Triggers:**
- Fields validate on blur (touched state)
- Form validates on submit
- Errors only appear after first blur or submit attempt

**Unit suffixes on numeric fields:** Physical units (m², €, kg, etc.) must **not** be written into i18n label keys. Instead, pass the unit as the `suffix` prop on `InputNumber`:
```html
<InputNumber name="grossFloorArea" suffix=" m²" :min="0" :maxFractionDigits="2" fluid />
```
Labels stay clean (e.g. `"building.grossFloorArea": "Brutto-Grundfläche BGF"`), and the unit is rendered consistently by OpenVue.

**Known Issues:**
- PrimeVue issue [#6789](https://github.com/primefaces/primevue/issues/6789) (inherited by OpenVue): `event.values` can be undefined in submit event
- **Workaround:** Extract values from `event.states.[fieldName].value` instead of `event.values`

### Service Layer Pattern

Services are classes with instance methods and singleton exports that wrap the type-safe `apiClient`:

```typescript
import { apiClient, type ApiComponents } from '@/services/ApiClient.ts';

// Extract types from OpenAPI components
export type ProjectMember = ApiComponents['schemas']['ProjectMemberJson'];
export type ProjectMemberList = ApiComponents['schemas']['ProjectMemberListJson'];

class ProjectMemberService {
  async getMembers(projectId: string): Promise<ProjectMemberList> {
    return apiClient.get('/api/v1/projects/{projectId}/members', {
      pathParams: { projectId },
    });
  }

  async addMember(projectId: string, member: ProjectMember): Promise<ProjectMember> {
    return apiClient.post('/api/v1/projects/{projectId}/members', member, {
      pathParams: { projectId },
    });
  }

  async removeMember(projectId: string, memberId: string): Promise<void> {
    return apiClient.delete('/api/v1/projects/{projectId}/members/{memberId}', {
      pathParams: { projectId, memberId },
    });
  }
}

export const projectMemberService = new ProjectMemberService();
```

**Service naming**: `[Domain]Service.ts` (e.g., `ProjectMemberService.ts`, `IssueService.ts`)

**Key patterns**:
- Import `apiClient` and `ApiComponents` from `@/services/ApiClient.ts`
- Export types extracted from `ApiComponents['schemas']` for reuse
- Use `apiClient.get()`, `.post()`, `.put()`, `.patch()`, `.delete()` methods
- Path parameters: `{ pathParams: { projectId, memberId } }` (no curly braces in keys)
- Query parameters: `{ params: { filter: 'active' } }`
- Full type safety is enforced at compile time

**Resource-Specific Services** (CRITICAL):
- **Each backend resource has its own dedicated service** - do NOT call `apiClient` directly from views or components
- Examples of existing services:
  - `PropertyService` - For properties (`/api/v1/projects/{projectId}/properties`)
  - `ApartmentService` - For apartments (`/api/v1/projects/{projectId}/apartments`)
  - `BuildingService` - For buildings (`/api/v1/projects/{projectId}/buildings`)
  - `SiteService` - For sites (`/api/v1/projects/{projectId}/sites`)
  - `CommercialService` - For commercial units (`/api/v1/projects/{projectId}/commercials`)
  - `StorageService` - For storage units (`/api/v1/projects/{projectId}/storages`)
  - `ProjectMemberService` - For project members
  - `IssueService` - For issues/tickets
  - `TenancyService` - For tenant-context tenancies (`/api/v1/tenancies`)
  - `RentalAgreementService` - For project-context rental agreements
- **When implementing CRUD operations**, always use the appropriate service for each resource type
- **Never bypass services** - Components and views should ONLY call services, never `apiClient` directly

**Error Handling**:
- API errors flow through EventStore → toast display
- Axios interceptor emits events on API failures
- Components should handle loading states and error UI

### Testing Organization

**Unit Tests** (Vitest):
- Located in `/test` directory mirroring `/src` structure (`src/features/project/tenants/components/TenantCard.vue`
  → `test/features/project/tenants/components/TenantCard.spec.ts`)
- Test files: `*.spec.ts`
- `vi.mock` targets the module the code under test actually imports: inside a slice that is the direct module path
  (e.g. `vi.mock('@/features/project/contractors/components/ContractorListCard.vue', () => ({ default: … }))`), for
  pages it is the feature barrel. When a page spec mocks a whole barrel, spread the real store into the mock
  (`...(await vi.importActual('@/features/common/projects/stores/ProjectStore'))`) so layouts and guards keep working
- Setup in `test/setup/vitest.setup.ts` configures OpenVue, router, i18n, Pinia globally
- Use `createTestingPinia()` from `@pinia/testing` for store tests
- Mock API calls using MSW (Mock Service Worker)
- **Don't call `<script setup>` internals via `wrapper.vm` casts** (e.g. `(wrapper.vm as InstanceType<typeof MyComponent>).someInternalFn()`) — those functions aren't part of the component's public type unless explicitly `defineExpose`d, and adding `defineExpose` just to satisfy a test leaks private implementation into the public API. Instead, drive the component the way a user or parent would: trigger DOM elements (`find(...).trigger('click')`) or emit events on child-component wrappers (`childWrapper.vm.$emit(...)`) — see `onNewOrganization` and `updateOrganizationRole` tests in `OrganizationMemberSettingsCard.spec.ts` for examples.

**E2E Tests** (Cypress):
- Located in `/cypress/e2e`
- Spec files: `*.cy.ts`
- Base URL: `http://localhost:4173`
- E2E tests run against one test bundle: `npm run test:build` builds an instrumented production bundle (`CYPRESS_COVERAGE=true vite build --outDir dist-coverage`), `npm run test:e2e` / `test:e2e:spec` serve it with `vite preview` and run Cypress, `npm run coverage:e2e` (used by CI) runs both. Instrumentation via the project plugin `plugins/vite-plugin-istanbul-coverage.ts` is opt-in via `CYPRESS_COVERAGE=true`; `npm run build`/`dist` stay uninstrumented. Vitest does not use any build output
- The plugin instruments with the real combined source map (like `@vitest/coverage-istanbul`), so E2E hits land on the exact lines of `.vue` files. **Do not switch back to `vite-plugin-istanbul`:** it uses a line-by-line identity map for SFCs and attributes generated code (hoisted template constants, Vue DevTools inspector, removed `<route>` blocks) to the wrong lines — mostly the imports — which falsifies the Sonar coverage
- MSW configured for API mocking

**Running Single Test**:
```bash
# Unit test - use Vitest filter
npm run test:unit:dev -- ProjectService.spec.ts

# E2E test - after `npm run test:build`; several specs comma-separated
npm run test:e2e:spec -- cypress/e2e/LoginPage.cy.ts
```

### Internationalization

- Default language: German (de)
- Fallback language: English (en)
- Translation files: `src/i18n/locales/{de,en}.json` (downstream additions go to `src/extensions/locales/`, see "Downstream Extensions")
- Use `$t('key')` in templates or `t('key')` in composition functions
- Translation keys should be hierarchical and descriptive
- **Currency and numeric output:** Use `vue-i18n` number formatting (`n()` / `$n()`) with named formats from `src/i18n/numberFormats.ts` (for example `n(amount, 'currency')`) for all user-facing money values.
- Do **not** format currency with `toFixed()` or ad-hoc `Intl.NumberFormat` inside components when a shared i18n number format exists.
- Do **not** append `€` manually when using `n(..., 'currency')`; the locale formatter already renders currency symbol and spacing.

**Adding translations**:
1. Add key to both `de.json` and `en.json`
2. Import `useI18n` and destructure `t` in `<script setup>`
3. Use `t('your.key')` in component

**Keys must appear literally in `t('…')`:** ESLint (`@intlify/vue-i18n/no-unused-keys`) only finds keys written as literals inside `t('…')`. Keys stored as plain strings (`error.value = 'a.b.c'`) or built at runtime (`` t(`a.${x}`) ``) look unused and fail the lint. Do **not** solve this by adding an `ignores` entry in `eslint.config.ts`: an ignore pattern also hides keys that really are unused. Those entries are a last resort for keys that cannot be written literally (e.g. strings sent through the `toast:translate` event).

**Translate lazily, never store translated text:** `t()` called once and stored in a `ref` (or a schema built once) keeps the old language after a locale switch. Preferred patterns:
- **State that maps to a message** (e.g. a server error): store a typed code, expose the text as a `computed` with one literal `t('…')` per case. `t()` reads the reactive locale, so the `computed` re-translates on a locale switch:
  ```ts
  type EmailLoginError = 'invalidEmail' | 'unavailable';
  const errorCode = ref<EmailLoginError | null>(null);
  const error = computed(() => {
    switch (errorCode.value) {
      case 'invalidEmail': return t('login.email.errors.invalidEmail');
      case 'unavailable': return t('login.email.errors.unavailable');
      default: return null;
    }
  });
  ```
  Child components then receive the translated text as prop and render `{{ error }}` — not an i18n key they pass to `t()` (see `useEmailLogin.ts`).
- **Zod messages:** pass a function, `{ error: () => t('validation.required') }`, so the message is translated when the check fails (see `helper/validationHelper.ts`).

**App-wide domain enums** use flat namespaced keys (not feature-prefixed), so they can be reused across features:
- `issuePriority.*` — `urgent`, `high`, `medium`, `low`, `unclassified`
- `issueType.*` — `application`, `task`, `defect`, `maintenance`, `termination`, `inquiry` (singular in German: "Antrag", "Aufgabe", "Mangel", …)

Use singular forms for type labels in selects/dropdowns.

### Styling Guidelines

- **TailwindCSS 4** with `tailwindcss-primeui` plugin for utility-first styling
- **SCSS** for component-level scoped styles
- **Responsive design**: Mobile-first with Tailwind breakpoints
- **Dark mode**: Supported via layout composable with View Transitions API

**Page layout conventions**:
- `AppRoleLayout` stacks the page content with `flex flex-col gap-8`. Pages, views and dashboard components render their cards directly (as fragments) and must not wrap them in an own spacing container (`gap-*`, `p-*`, `space-y-*`, margins). Cards placed side by side use a grid with `gap-8`. `test/layouts/viewCardSpacing.spec.ts` guards this for `*View.vue`, `*KpiCards.vue` and `*Dashboard*.vue`
- Pages have no heading above their cards; the card titles carry the context
- Loading states use skeletons (`BaseCard` with `loading`, `KpiCard` with `loading`, `CardSkeletonRows`), never spinners. Pending actions use the `loading` state of the triggering `Button`

### Environment Configuration

Key environment variables in `.env`:
- `VITE_BASE_URL` - Base URL for application (default: http://localhost:5173)
- `VITE_SERVICE_WORKER_ENABLED` - Enable service worker (default: false in dev)
- `VITE_OTEL_ENABLED` - Enable browser OpenTelemetry (traces + error logs) on the dev server, set to `false` to disable
- `VITE_OTEL_EXPORTER_OTLP_ENDPOINT` - Base URL the OTLP/HTTP exporters POST to on the dev server (`/otlp`, proxied by Vite to the `otel-lgtm` collector on `localhost:4318`)
- `VITE_OTEL_SERVICE_NAME` - `service.name` resource attribute reported to the collector (default: `remsfal-frontend`)

**Service Worker**: Disabled by default in development. Set `VITE_SERVICE_WORKER_ENABLED=true` to enable for local testing.

**OpenTelemetry**: See `src/telemetry/otel.ts`. Exports traces (XHR auto-instrumentation) and error logs (`reportError()`, used by `ApiClient.ts`'s interceptors and the global Vue/window error handlers in `main.ts`) via OTLP/HTTP to the same Grafana `otel-lgtm` stack the backend (`remsfal-backend`) already uses — no separate frontend error-tracking service. Built bundles ignore the two `VITE_OTEL_*` switches above and
read `otelEnabled`/`otlpEndpoint` from the runtime config instead (`src/helper/runtimeConfig.ts`): telemetry is off unless
the container sets `REMSFAL_OTEL_ENABLED=true`; `REMSFAL_OTLP_ENDPOINT` defaults to `/otlp`, a route to the collector on
the same host that the deployment has to provide.

**App mode** (`src/helper/appMode.ts`): The frontend runs in one of four modes.
- `DEVELOPMENT` — always on the Vite dev server (`import.meta.env.DEV`); never read from the runtime config.
- `CONSTRUCTION` / `MAINTENANCE` — the app is closed: `App.vue` renders every page in the `closed` layout (no topbar,
  only content + `AppFooter`), and the first router guard sends every route without `meta.availableWhenClosed` to the
  landing page, which shows `AppClosedNotice` (logo + `appMode.*.message`). `main.ts` skips session refresh,
  telemetry, service worker and IndexedDB, so no backend is needed. Flag pages that must stay reachable (e.g. legal
  texts in downstream projects) with `availableWhenClosed: true` in their `<route>` block.
- `PRODUCTION` — the full app.

Built bundles read the mode at runtime from `/app-config.json` (`src/helper/runtimeConfig.ts`), which the nginx
container renders from the environment variable `REMSFAL_APP_MODE` (`docker/nginx/templates/default.conf.template`). A missing or invalid config
(native apps, `vite preview`, older images) falls back to `PRODUCTION`. The listen port is set via `NGINX_PORT`
(default 80).

## Code Quality Standards

### TypeScript Guidelines
- **Never use `any`** — not in production code, not in tests. ESLint enforces `@typescript-eslint/no-explicit-any`.
  - In tests: import the real type from the service and annotate mock data directly (e.g. `const mockTree: PropertyListJson = { ... }`) instead of casting with `as any`.
  - If a cast is truly unavoidable, use `as unknown as TargetType` and add a comment explaining why.
- Domain types live in their feature slice (API types as aliases in the slice's `*Service.ts`, exported via
  `index.ts`); `src/types/` only holds app-wide declarations (e.g. service worker globals)
- Use type imports: `import type { ComponentType } from './types'`, or an inline `type` modifier when the module
  is imported anyway
- Prefer `interface` over `type` for object definitions

### ESLint Rules
- Max line length: 128 characters
- No unused variables or imports
- TypeScript strict mode enabled
- Component naming and structure enforced
- `<script setup>` syntax required

### Common Anti-patterns to Avoid
- Don't use `v-html` without sanitization
- Don't mix Options API with Composition API
- Don't use `any` type in TypeScript
- Don't skip internationalization for user-facing text
- Don't forget to handle loading and error states
- Don't use direct DOM manipulation - use Vue's reactivity
- Don't use kebab-case for attributes or events (use camelCase)
- **Don't call `apiClient` directly from views or components** - always use the appropriate resource-specific service
- **Don't create a single service for multiple resource types** - each resource (apartment, building, site, etc.) has its own dedicated service

## Important Patterns and Conventions

### Event Bus for Cross-Component Communication
- `EventStore` provides typed event bus (not global event emitter)
- All API errors flow through event bus → toast display
- Use `'toast:translate'` event for translatable messages
- Located at: `src/stores/EventStore.ts`

### OpenAPI Schema-Driven Development
1. OpenAPI specs in `/openapi` are committed to repository
2. TypeScript schemas are generated via `npm run openapi`
3. Generated files: `src/services/api/{platform,ticketing,notification}-schema.ts`
4. Never manually edit generated schema files
5. Use `apiClient` singleton for all API calls to ensure type safety
6. Extract types from `ApiComponents['schemas']` for TypeScript definitions

### Path Aliases
- `@` → `./src` (configured in `vite.config.ts` and `tsconfig.json`)
- Use `@/components/...` instead of relative paths
- `@upstream` → `./src`, bypassing extension overrides — only for use inside `src/extensions/overrides/` (see below)

### Downstream Extensions

Downstream projects (e.g. the commercial `remsfal/online-frontend`) merge `main` regularly. Every upstream file they
modify causes merge conflicts sooner or later. They therefore put **all** their code into `src/extensions/` and only
**add** files there. Upstream ships the folder empty (`.gitkeep`, `README.md` and a `package.json` without
dependencies) and never adds content to it.

| Folder | Mechanism | Rules |
|---|---|---|
| `overrides/` | File-shadowing via `plugins/vite-plugin-extension-overrides.ts` | Mirrors `src/`: `overrides/features/common/landing/views/LandingPageView.vue` replaces `src/features/common/landing/views/LandingPageView.vue` for **every** import (aliased, relative, barrel, generated routes). Each override **must** have an upstream counterpart, otherwise build and unit tests fail. |
| `pages/` | Second `routesFolder` of the vue-router plugin | Same conventions as `src/pages/` (`<route>` block, layout meta). Only for routes that do not exist upstream. |
| `features/` | Plain code | Same structure as `src/features/`; imported via `@/extensions/features/...`. No upstream counterpart needed. |
| `locales/` | Merged in `src/i18n/i18n.ts` (`withExtensionMessages`) | `de.json` / `en.json` with flat keys. Keys are added to — and may override — the upstream messages. Linted like the upstream locale files. |
| `main.ts` | Loaded by `extensionsPlugin` (`src/helper/extensionEntry.ts`) | Optional. Exports `install(app)`, which registers downstream plugins (e.g. `app.use(createHead())`). Called once in `src/main.ts` after all upstream plugins and before `mount` — also while the app is closed. The unit test setup installs it as well, so downstream components find their plugins in tests. |
| `package.json` | npm workspace `src/extensions` (root `package.json`) | Downstream dependencies go here (`npm install <pkg>@<version> -w src/extensions --save-exact`), never into the root `package.json`. npm installs them into the shared `node_modules`, so they are imported as usual. |

**Writing an override:**
- Keep the public interface of the original (props, emits, exposed members, named exports): callers are upstream code
  and `vue-tsc` checks them against the original file, not against the override.
- Reuse upstream parts by importing them normally (`@/features/...`). The original of the overridden file itself is
  available via `@upstream/<path>`, e.g. to wrap it:
  ```vue
  <script setup lang="ts">
  import UpstreamLandingPageView from '@upstream/features/common/landing/views/LandingPageView.vue';
  </script>
  <template>
    <DownstreamBanner />
    <UpstreamLandingPageView />
  </template>
  ```
- Prefer overriding views/components over `src/pages/*.vue`: the router reads the `<route>` block of the original page.
- An override is a fork of that one file — upstream changes to it no longer reach the downstream project. If an override
  would copy more than half of the original, ask upstream for a dedicated extension point instead.
- Adding or removing an override restarts the dev server automatically.

**Testing:** Unit tests run **without** shadowing, so upstream specs keep testing the originals. Downstream tests live in
`test/extensions/...` and import overrides directly (`@/extensions/overrides/...`).

**Dependencies:** The root `package.json` stays identical to upstream. `package-lock.json` differs downstream by the
workspace dependencies; git usually merges it without conflicts. If it does conflict, take the upstream version and
rebuild it with `npm install --package-lock-only`, which adds the workspace dependencies again. Downstream versions are
pinned exactly (`--save-exact`), so this rebuild does not upgrade them.

**Upstream responsibilities:** never put content into `src/extensions/` and keep `src/extensions/package.json` free of
dependencies; when renaming or moving a file, keep in mind that downstream overrides of it break (with a clear build
error) and mention it in the PR.

**Generated route types:** `src/typed-router.d.ts` is not versioned (it would contain the downstream routes and
conflict on every upstream route change). Vite and Vitest regenerate it, and `npm run type-check` creates it first via
`scripts/generate-typed-router.ts`. The router options are shared in `plugins/typed-router-options.ts`.

### Data Flow for API Calls
1. Component → Store action (if shared state) or direct service call
2. Service → `apiClient` type-safe HTTP methods (get, post, put, patch, delete)
3. `apiClient` → Axios interceptors (path placeholder replacement) → API
4. Response → Promise chain back to component
5. Errors → EventStore event → Toast notification

**Example flow**:
```typescript
// 1. Component calls service
const members = await projectMemberService.getMembers(projectId);

// 2. Service uses apiClient
async getMembers(projectId: string) {
  return apiClient.get('/api/v1/projects/{projectId}/members', {
    pathParams: { projectId }
  });
}

// 3. ApiClient enforces types and makes HTTP request
// 4. Interceptor replaces {projectId} with actual value
// 5. Response data is returned with full type safety
```

## Best Practices

1. **Performance**: Use lazy loading for routes and large components
2. **Security**: Sanitize user inputs, validate data, avoid `v-html` without sanitization
3. **Accessibility**: Follow WCAG guidelines, use semantic HTML
4. **Responsive design**: Mobile-first approach with TailwindCSS breakpoints
5. **PWA**: Service worker is configurable via `VITE_SERVICE_WORKER_ENABLED` environment variable

## AI Assistance Guidelines

When working on this codebase:
- Suggest Vue 3 Composition API solutions with `<script setup>`
- Recommend OpenVue components when applicable
- **Use BaseCard instead of OpenVue Card** for consistent styling across the application
- **Use BaseDialog instead of OpenVue Dialog** for dialogs without a Stepper
- Ensure TypeScript type safety (avoid `any`)
- Include proper error handling and loading states
- Follow established project structure and patterns
- Include appropriate tests for new functionality
- Consider internationalization requirements (use `t()`)
- Maintain responsive design principles with Tailwind
- Use camelCase for attributes and events (NOT kebab-case)
- Prefer editing existing components over creating new files
- **Always use resource-specific services** - identify which resource is being operated on (property, apartment, building, site, commercial, storage, etc.) and use the corresponding service
- **When implementing delete/update operations for rentable units**, ensure you're calling the correct service based on the unit type (e.g., `apartmentService.deleteApartment()` for apartments, `buildingService.deleteBuilding()` for buildings)
