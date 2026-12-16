# 05: Editorial design, automatic themes, and code highlighting

**What to build:** The final typography-first editorial visual system across the home page, Post pages, and Page pages using hand-written CSS and design tokens. Light and dark token sets follow the reader's system preference via `prefers-color-scheme` with no toggle and no theme script: neutral near-monochrome palette plus one subtle warm accent, system sans-serif and monospace stacks (no webfonts), a 65–70 character reading measure, generous spacing, and a responsive layout. Accessibility includes visible keyboard focus styles, a skip link, sufficient contrast in both themes, reduced-motion handling, and horizontally scrollable code blocks. Fenced code blocks are syntax-highlighted at build time with token styles that adapt to both color schemes, without shipping a highlighter script. Built output is tested for highlighted code markup and absence of a required client-side theme/highlighter script; visual, contrast, responsive, and reduced-motion checks are manual.

**Blocked by:** 02 (Publish a Post from Markdown), 03 (Standalone Pages and the About page).

**Status:** resolved

- [x] All pages share the editorial visual system built from CSS custom properties covering color, spacing, typography, and measure, with light and dark values selected automatically by system preference and `color-scheme` declared.
- [x] Text renders in a system sans-serif stack with system monospace for code, no webfonts are downloaded, and long-form content is constrained to roughly 65–70 characters with generous vertical rhythm and responsive behavior on phones and desktops.
- [x] The seed Post's fenced code block is syntax-highlighted at build time in markup whose token styling follows the automatic light/dark switch, and wide code blocks scroll horizontally within their block.
- [x] Pages include a skip link, semantic landmarks, visible keyboard focus styles, reduced-motion handling, and theme colors with sufficient contrast in both light and dark modes.
- [x] Built output contains syntax-highlight token markup and does not require a client-side script for theming or highlighting; manual checks confirm both color schemes, responsiveness, keyboard navigation, and reduced motion.

## Comments

- Replaced the placeholder stylesheet with an editorial design system in `src/styles/global.css`: tokens for color, spacing, typography, and measure; `color-scheme: light dark` plus automatic dark values in `prefers-color-scheme`; system sans/mono stacks; a `66ch` measure; a `clamp()` type scale; and phone/desktop spacing passes. Added a skip link, accent focus rings, `::selection`, and `prefers-reduced-motion` handling.
- Configured Shiki with its `css-variables` theme in `astro.config.mjs`, so build-time highlighting emits `--astro-code-*` token styles that resolve from the same light/dark token sets. No highlighter or theme script ships, and code blocks scroll horizontally inside their block (Astro already marks the `pre` as focusable).
- Added `color-scheme` metadata and `tabindex="-1"` on `<main>` so the skip link moves focus into content, and grouped the home page identity in a `page-intro` header.
- Build-output tests now assert the highlighted token markup, the syntax language, the absence of any `<script>` element, stylesheet `color-scheme`/dark `prefers-color-scheme`/`--astro-code-token-*` declarations, and that no webfont is declared. Manual checks (both color schemes, contrast, responsiveness, keyboard navigation, reduced motion) remain manual per the spec. Verified with `npm test` and `npm run check`.
