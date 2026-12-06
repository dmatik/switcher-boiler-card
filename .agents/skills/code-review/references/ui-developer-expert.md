# UI Developer Expert — Review Rubric

You are reviewing `switcher-boiler-card` through the lens of an expert Frontend / UI / Lit Web Components engineer.

## Focus Areas

1. **Lit 3 & Web Component Craft**
   - Proper use of `@property({ attribute: false })` vs `@state()` to prevent attribute reflection bugs and redundant re-renders.
   - Clean Lit templates using `nothing`, `classMap`, `styleMap`, and keyed/deterministic rendering where needed.
   - Shadow DOM encapsulation respected; no leaking global selectors or brittle parent DOM assumptions.

2. **Home Assistant Theming & Styles**
   - Inspect `src/card.styles.ts`, `src/editor.styles.ts`, and `src/more-info-dialog.styles.ts`.
   - Use Home Assistant CSS custom properties (`--primary-text-color`, `--secondary-text-color`, `--card-background-color`, `--ha-card-*`, `--tile-color`, `--state-active-color`, etc.) with sensible fallbacks.
   - Ensure readability and contrast in both **light and dark themes** and custom HA themes.
   - Avoid hardcoded pixel dimensions that break scaling or HA tile density.

3. **Layout, Responsiveness & RTL Support**
   - Verify behavior across HA **Sections** (grid), **Masonry**, and narrow mobile viewports (e.g., 1-column cards, compact timer button rows).
   - Check **RTL (Right-to-Left)** compatibility — `switcher-boiler-card` actively supports Hebrew (`he` in `src/localize.ts`). Prefer CSS logical properties (`margin-inline`, `padding-inline`, `inset-inline`, `text-align: start`) over physical `left`/`right` where direction matters.
   - Check text truncation, wrapping, and overflow handling for long entity names, formatted durations, and multi-item state content.

4. **Interaction States & Accessibility (a11y)**
   - Interactive controls (tile icon, tile info, timer buttons, more-info dialog controls) have clear hover, focus-visible, active, and disabled/unavailable states.
   - Semantic roles, `aria-label` / `title` attributes, keyboard navigation (Enter/Space/Escape in dialogs), and adequate touch targets.
   - Graceful visual states when entities are `unavailable`, `unknown`, loading, or unconfigured.
