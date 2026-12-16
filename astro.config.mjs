import { defineConfig } from 'astro/config';
import { site } from './src/config.ts';

export default defineConfig({
  site: site.origin,
  base: site.basePath,
  markdown: {
    shikiConfig: {
      // Highlight at build time only. Token colors come from CSS variables
      // defined in global.css, so the same emitted markup follows the
      // reader's light/dark preference without a client-side highlighter.
      theme: 'css-variables',
    },
  },
  build: {
    // Always emit linked stylesheets so asset URLs are base-prefixed and cacheable.
    inlineStylesheets: 'never',
  },
});
