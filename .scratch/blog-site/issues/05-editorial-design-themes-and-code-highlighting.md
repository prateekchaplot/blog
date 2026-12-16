# 05: Editorial design, automatic themes, and code highlighting

**What to build:** The final typography-first editorial visual system across the home page, Post pages, and Page pages using hand-written CSS and design tokens. Light and dark token sets follow the reader's system preference via `prefers-color-scheme` with no toggle and no theme script: neutral near-monochrome palette plus one subtle warm accent, system sans-serif and monospace stacks (no webfonts), a 65–70 character reading measure, generous spacing, and a responsive layout. Accessibility includes visible keyboard focus styles, a skip link, sufficient contrast in both themes, reduced-motion handling, and horizontally scrollable code blocks. Fenced code blocks are syntax-highlighted at build time with token styles that adapt to both color schemes, without shipping a highlighter script. Built output is tested for highlighted code markup and absence of a required client-side theme/highlighter script; visual, contrast, responsive, and reduced-motion checks are manual.

**Blocked by:** 02 (Publish a Post from Markdown), 03 (Standalone Pages and the About page).

**Status:** ready-for-agent

- [ ] All pages share the editorial visual system built from CSS custom properties covering color, spacing, typography, and measure, with light and dark values selected automatically by system preference and `color-scheme` declared.
- [ ] Text renders in a system sans-serif stack with system monospace for code, no webfonts are downloaded, and long-form content is constrained to roughly 65–70 characters with generous vertical rhythm and responsive behavior on phones and desktops.
- [ ] The seed Post's fenced code block is syntax-highlighted at build time in markup whose token styling follows the automatic light/dark switch, and wide code blocks scroll horizontally within their block.
- [ ] Pages include a skip link, semantic landmarks, visible keyboard focus styles, reduced-motion handling, and theme colors with sufficient contrast in both light and dark modes.
- [ ] Built output contains syntax-highlight token markup and does not require a client-side script for theming or highlighting; manual checks confirm both color schemes, responsiveness, keyboard navigation, and reduced motion.
