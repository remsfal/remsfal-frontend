import { type Plugin, type ResolvedConfig } from 'vite';
import { describe, expect, it } from 'vitest';
import istanbulCoverage, { isInstrumentable } from '../../plugins/vite-plugin-istanbul-coverage';

const ROOT = '/project';

type TransformHook = (
  this: { getCombinedSourcemap: () => object }, code: string, id: string,
) => { code: string; map: unknown } | null;

function createPlugin(enabled = true) {
  const plugin = istanbulCoverage({ enabled, include: 'src/**/*.{ts,vue}' }) as Plugin;
  (plugin.configResolved as (config: ResolvedConfig) => void)({ root: ROOT } as ResolvedConfig);
  const sourceMap = {
    version: 3,
    sources: [`${ROOT}/src/App.vue?vue&type=script&setup=true&lang.ts`],
    names: [],
    mappings: 'AAAA',
  };
  const transform = (code: string, id: string) =>
    (plugin.transform as TransformHook).call({ getCombinedSourcemap: () => ({ ...sourceMap }) }, code, id);
  return { plugin, transform };
}

describe('isInstrumentable', () => {
  it.each([
    ['/project/src/services/Service.ts', ''],
    ['/project/src/App.vue?vue&type=script&setup=true&lang.ts', ''],
    ['/project/src/Options.vue', 'const _sfc_main = {};'],
  ])('instruments %s', (id, code) => {
    expect(isInstrumentable(id, code)).toBe(true);
  });

  it.each([
    ['the entry module of a <script setup> SFC', '/project/src/App.vue', 'import _sfc_main from "./App.vue?vue&type=script"'],
    ['SFC styles', '/project/src/App.vue?vue&type=style&index=0&lang.css', ''],
    ['SFC custom blocks', '/project/src/pages/index.vue?vue&type=route&index=0&lang.yaml', ''],
    ['declaration files', '/project/src/typed-router.d.ts', ''],
    ['other file types', '/project/src/assets/styles.scss', ''],
    ['virtual modules', '\0virtual:pwa-register.ts', ''],
  ])('skips %s', (_, id, code) => {
    expect(isInstrumentable(id, code)).toBe(false);
  });
});

describe('istanbulCoverage', () => {
  it('only applies when enabled', () => {
    const apply = (enabled: boolean) => (createPlugin(enabled).plugin.apply as () => boolean)();
    expect(apply(true)).toBe(true);
    expect(apply(false)).toBe(false);
  });

  it('instruments included files with the combined source map of the Vite plugin chain', () => {
    const result = createPlugin().transform(
      'export const answer = () => 42;',
      `${ROOT}/src/App.vue?vue&type=script&setup=true&lang.ts`,
    );
    expect(result?.code).toContain('__coverage__');
    // The coverage is registered under the SFC itself, with the input source map for remapping.
    expect(result?.code).toContain(`path: "${ROOT}/src/App.vue"`);
    expect(result?.code).toContain('inputSourceMap');
    expect(result?.code).toContain(`"${ROOT}/src/App.vue"`);
    expect(result?.code).not.toContain('type=script');
    expect(result?.map).toBeTruthy();
  });

  it('skips files outside of the include pattern', () => {
    const { transform } = createPlugin();
    expect(transform('export const a = 1;', `${ROOT}/node_modules/lib/index.ts`)).toBeNull();
    expect(transform('export const a = 1;', `${ROOT}/test/helper.ts`)).toBeNull();
  });
});
