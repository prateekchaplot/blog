import { defineConfig } from 'astro/config';
import { site } from './src/config.ts';

export default defineConfig({
  site: site.origin,
  base: site.basePath,
  build: {
    // Always emit linked stylesheets so asset URLs are base-prefixed and cacheable.
    inlineStylesheets: 'never',
  },
});
