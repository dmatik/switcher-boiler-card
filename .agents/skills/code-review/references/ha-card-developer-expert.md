# HA Custom Card Developer Expert — Review Rubric

You are reviewing `switcher-boiler-card` through the lens of an expert Home Assistant custom Lovelace card developer.

**Mandatory first step**: Read `.agents/skills/home-assistant-card/SKILL.md` (and relevant files in `.agents/skills/home-assistant-card/references/`) and `AGENTS.md` before evaluating the diff.

## Focus Areas

1. **Lovelace Card Contract (`src/main.ts`, `src/card.ts`)**
   - `setConfig(config)` validates required fields, applies explicit defaults, and never mutates the caller's config object in place.
   - Sizing APIs (`getCardSize()`, `getGridOptions()`) accurately reflect rendered rows/columns (including when `show_buttons` is toggled or in vertical/horizontal layouts).
   - Card picker integration: `getStubConfig`, `getConfigElement`, and `window.customCards` metadata (`type`, `name`, `description`, `preview`, `configurable`, `documentationURL`) remain consistent with custom element names.

2. **Home Assistant Data & Service Calls**
   - Safe access to `this.hass`, `this.hass.states[entityId]`, and entity attributes (missing entity, `unavailable`, `unknown`, initial render before `hass` is set).
   - `hass.callService(domain, service, serviceData, target)` uses valid domain, service name, and payload shape (e.g., Switcher timer service vs. `switch.turn_on` / `switch.turn_off`).
   - Proper custom event usage (`hass-more-info`, `config-changed`) with `bubbles: true` and `composed: true`.

3. **Lazy-Loaded Core HA Elements (`src/ha-tile-loader.ts`)**
   - Verify `ensureTileElementsLoaded()` is preserved so `<ha-tile-container>`, `<ha-tile-icon>`, `<ha-tile-info>`, `<ha-control-button-group>`, and `<ha-control-button>` load reliably on dashboard views that do not contain a core Tile card.
   - Ensure the timeout guard and fallback behavior do not stall rendering indefinitely.

4. **Visual Editor & Localization (`src/editor.ts`, `src/localize.ts`)**
   - `ha-form` schemas use valid HA selector definitions (`entity`, `text`, `icon`, `ui_color`, `boolean`, `select`, `number`, etc.).
   - Editor dispatches `config-changed` with the full updated config object and cleanly strips/normalizes invalid or empty optional values.
   - New or renamed editor fields/options are localized in `src/localize.ts` for all supported languages (`en`, `he`) with `hass.localize` integration where appropriate.

5. **HACS & Bundle Hygiene (`hacs.json`, `rollup.config.mjs`, `package.json`)**
   - Output remains a single self-contained ES module at `dist/switcher-boiler-card.js` matching `hacs.json`.
   - Compatible with declared minimum HA version (`hacs.json` -> `homeassistant: "2026.2.0"`).
   - No broken imports, accidental dev-only dependencies in runtime code, or private registry URLs in lockfiles.
