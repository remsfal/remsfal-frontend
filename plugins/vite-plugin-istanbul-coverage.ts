import { createInstrumenter } from 'istanbul-lib-instrument';
import { createFilter, type FilterPattern, type Plugin, type Rollup } from 'vite';

/**
 * Istanbul instrumentation for the Cypress E2E coverage (`npm run coverage:e2e`).
 *
 * Instruments with the real combined source map of the Vite plugin chain and stores it in the
 * coverage data, so that `@cypress/code-coverage` (nyc) maps every hit back to the exact line of the
 * original file — the same approach as `@vitest/coverage-istanbul` for the unit tests.
 *
 * Replaces `vite-plugin-istanbul`, which builds a line-by-line identity map for `.vue` files: code a
 * compiler or plugin adds or moves (hoisted template constants, Vue DevTools inspector, removed
 * `<route>` blocks) was attributed to the wrong lines, mostly the imports at the top of an SFC.
 */
export interface IstanbulCoverageOptions {
  /** Whether to instrument at all. */
  enabled: boolean;
  /** Files to instrument (picomatch patterns, relative to the Vite root). */
  include: FilterPattern;
  /** Files to skip (picomatch patterns, relative to the Vite root). */
  exclude?: FilterPattern;
}

const SCRIPT_EXTENSIONS = /\.(ts|vue)$/;
/** The entry module of a `<script setup>` SFC only re-exports `?vue&type=script`; instrumenting it as
 *  well would register a second, empty coverage object under the same file name. */
const SFC_ENTRY_MODULE = /import _sfc_main from/;

/** Returns whether the module with the given Vite id holds source code that should be instrumented. */
export function isInstrumentable(id: string, code: string): boolean {
  if (id.startsWith('\0')) return false;
  const [filename, query] = id.split('?');
  if (!SCRIPT_EXTENSIONS.test(filename) || filename.endsWith('.d.ts')) return false;
  // Of all SFC sub-modules (style, template, custom blocks like <route>) only the script holds code.
  if (query !== undefined) return /^vue&type=script\b/.test(query);
  return !(filename.endsWith('.vue') && SFC_ENTRY_MODULE.test(code));
}

export default function istanbulCoverage(options: IstanbulCoverageOptions): Plugin {
  const instrumenter = createInstrumenter({
    esModules: true,
    produceSourceMap: true,
    autoWrap: true,
    compact: false,
    coverageGlobalScope: 'globalThis',
    coverageGlobalScopeFunc: false,
  });
  let filter: (id: string) => boolean = () => false;

  return {
    name: 'remsfal:istanbul-coverage',
    enforce: 'post',
    apply: () => options.enabled,
    configResolved(config) {
      filter = createFilter(options.include, options.exclude, { resolve: config.root });
    },
    transform(code, id) {
      const filename = id.split('?')[0];
      if (!filter(filename) || !isInstrumentable(id, code)) return null;
      const sourceMap = this.getCombinedSourcemap();
      sourceMap.sources = sourceMap.sources.map((source) => source?.split('?')[0] ?? null);
      // istanbul-lib-instrument and Rollup type the same source map v3 object differently.
      type InputSourceMap = Parameters<typeof instrumenter.instrumentSync>[2];
      const instrumented = instrumenter.instrumentSync(code, filename, sourceMap as unknown as InputSourceMap);
      return { code: instrumented, map: instrumenter.lastSourceMap() as unknown as Rollup.SourceMapInput };
    },
  };
}
