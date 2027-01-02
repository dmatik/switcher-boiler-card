# Project Guidelines — Switcher Boiler Card

## Overview

Custom Home Assistant Lovelace card (`switcher-boiler-card`) for Switcher Boiler devices, distributed via HACS (`hacs.json` -> `dist/switcher-boiler-card.js`).

Use the `.agents/skills/home-assistant-card/SKILL.md` skill when creating, modifying, reviewing, or debugging the card, its visual editor, or its HACS/Lovelace integration.

## Tech Stack & Build

- **Framework**: TypeScript + **Lit 3** (`lit`), bundled as an ES module with **Vite 8** (`vite.config.ts`, entrypoint `src/main.ts`, output `dist/switcher-boiler-card.js`).
- **TypeScript**: Configured in `tsconfig.json` (`experimentalDecorators: true`, `useDefineForClassFields: false`, `strict: true`, `noEmit: true`).
- **Build command**: `npm run build` (dev watch + serve on port 4000 via `npm run watch`).

## Architecture & Conventions

- **Custom Elements** (`src/main.ts`):
  - `switcher-boiler-card` (`SwitcherBoilerCard` in `src/card.ts`)
  - `switcher-boiler-card-editor` (`SwitcherBoilerCardEditor` in `src/editor.ts`)
  - `switcher-boiler-more-info-dialog` (`SwitcherBoilerMoreInfoDialog` in `src/more-info-dialog.ts`)
  - Registered on `window.customCards` with `preview: true` and `configurable: true`.
- **Lazy-Loaded HA Tile Elements** (`src/ha-tile-loader.ts`):
  - Home Assistant lazy-loads `<ha-tile-container>`, `<ha-tile-icon>`, `<ha-tile-info>`, `<ha-control-button-group>`, and `<ha-control-button>` per view.
  - Preserve `ensureTileElementsLoaded()` (which calls `window.loadCardHelpers()` and `customElements.whenDefined` with a timeout guard) so the card renders reliably even on views without core Tile cards.
- **Card lines** (`src/entity-content.ts`): `primary`, `on_secondary` and `off_secondary` hold HA's entity content parts plus a `sensor` type. The legacy `name` and `on/off_state_content` keys are converted by `migrateCardConfig` and must keep working. Do not rely on HA 2027.1 components: `hacs.json` still supports older versions.
- **Visual Editor** (`src/editor.ts`):
  - Uses Home Assistant `ha-form` schemas (`entity`, `text`, `icon`, `ui_color`, `boolean`, etc.) and dispatches `config-changed` events with the updated config.
  - Keep `src/translations/*.json` and `src/localize.ts` in sync when adding or renaming editor fields/options.
- **Styles**: Separated into `src/card.styles.ts`, `src/editor.styles.ts`, and `src/more-info-dialog.styles.ts`.

## Testing & Local HA Dev

- **Unit tests** (`tests/unit/*.test.ts`): Vitest with `happy-dom` (`vite.config.ts`).
  - Run: `npm test` (or `npm run test:coverage`)
- **E2E tests** (`tests/e2e/card.spec.ts`): Playwright against `tests/e2e/harness/server.mjs` on `http://127.0.0.1:4173` (`playwright.config.ts`).
  - Run: `npm run test:e2e`
- **Full validation**: `npm run test:all` (runs unit tests, Vite build, and Playwright E2E tests).
- **Pre-release Home Assistant**: `npm run start:hass:beta` / `start:hass:dev` (`scripts/start-hass.mjs`) run a copy of `.hass_dev` kept in the ignored `.hass_run/`.
- **Local Home Assistant instance**: Configured in `.hass_dev/` (Docker via `npm run start:hass`, port 8123). Do not commit untracked runtime files under `.hass_dev/` (covered by `.gitignore`).

## PR Titles & Release Notes

The Release workflow drafts notes with GitHub's generator, which groups PRs by label (`.github/release.yml`). `.github/workflows/label-pr.yml` sets those labels from the PR title, so use Conventional Commits titles: `type(scope): subject`.

| PR title | Label | Section |
|---|---|---|
| any type with `!` (e.g. `feat!:`) | `breaking-change` | 💥 Breaking Changes |
| `feat`, `perf` | `enhancement` | ✨ New Features |
| `fix` | `bug` | 🐛 Bug Fixes |
| scope `localize`, `i18n`, `translations` | `translations` | 🌍 Translations |
| `docs` | `documentation` | 📚 Documentation |
| `chore`, `ci`, `build`, `refactor`, `test`, `style` | `maintenance` | 🧰 Maintenance |
| scope `deps`, `deps-dev` | `dependencies` | ⬆️ Dependency Updates |
| anything else | none | 📦 Other Changes |

Scope rules win over type rules. Add the `ignore-for-release` label to leave a PR out of the notes. When adding a label to the workflow, create it in the GitHub repository too.

## Dependabot Handling ("handle Dependabot")

Whenever the user asks to check or handle Dependabot PRs or alerts, follow [`.agents/rules/dependabot-procedure.md`](.agents/rules/dependabot-procedure.md). This is an exception to the usual commit rules: commit to a side branch, push it, open a PR and merge it when green, without asking again.

## Code Review Strategy

Use the `.agents/skills/code-review/SKILL.md` skill for code reviews, PR reviews, and pre-commit audits. It orchestrates three parallel read-only subagents—**UI Developer Expert**, **HA Custom Card Developer Expert**, and **Red Team Expert**—and synthesizes their findings into a single severity-ranked report.

