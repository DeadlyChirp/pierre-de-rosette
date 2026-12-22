import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { typography } from './web/format.ts';
import { fill } from './web/numbers.ts';

/** Writes the recorded numbers and the French punctuation into the page, so it is complete without a script. */
function copy(): Plugin {
  return {
    name: 'page-copy',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => {
        const body = html.indexOf('<body');
        return html.slice(0, body) + fill(html.slice(body), 'fr').replace(/>([^<]+)</g, (_, text: string) => `>${typography(text, 'fr')}<`);
      },
    },
  };
}

/** The preview server answers with the same policy as production, so the tests run under it. */
const policy = /Content-Security-Policy: (.*)/.exec(readFileSync(new URL('./web/public/_headers', import.meta.url), 'utf8'))![1]!;

export default defineConfig({
  root: 'web',
  plugins: [copy()],
  worker: { format: 'es' },
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2023', modulePreload: { polyfill: false } },
  server: { port: 8851, strictPort: true, fs: { allow: ['..'] } },
  preview: { port: 8851, strictPort: true, headers: { 'Content-Security-Policy': policy } },
});
