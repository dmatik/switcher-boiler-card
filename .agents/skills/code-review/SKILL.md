---
name: code-review
description: >-
  Orchestrates a multi-perspective code review for switcher-boiler-card using
  three parallel read-only subagents: UI Developer Expert, HA Custom Card
  Developer Expert, and Red Team Expert. Use whenever the user asks for a code
  review, PR review, diff review, pre-commit check, or UI/HA/security audit.
---

# Multi-Agent Code Review Strategy

Run every code review by orchestrating **three specialized read-only subagents in parallel**, then deduplicating, cross-checking, and synthesizing their findings into a single prioritized report.

## Subagent Roster

| Role | Focus | Rubric |
| --- | --- | --- |
| **UI Developer Expert** | Lit 3 rendering, Shadow DOM & CSS theming, HA layout/responsiveness, RTL (`he`), accessibility | [ui-developer-expert.md](./references/ui-developer-expert.md) |
| **HA Custom Card Developer Expert** | Lovelace card contract, `hass` APIs, `ha-form` editor, `ha-tile-loader`, localization, HACS/Rollup packaging | [ha-card-developer-expert.md](./references/ha-card-developer-expert.md) |
| **Red Team Expert** | XSS/injection, malformed YAML/entity states, lifecycle/timer leaks, service-call safety, edge-case test gaps | [red-team-expert.md](./references/red-team-expert.md) |

## Orchestration Procedure

### 1. Establish Review Scope

Before launching subagents, determine what is being reviewed:
- Uncommitted changes: `git status --short`, `git diff`, `git diff --cached`
- Branch / PR changes: `git diff main...HEAD --stat` and `git diff main...HEAD`
- Specific files or commits named by the user

Collect the list of changed files and a concise summary of the change intent. Do not modify any files during review.

### 2. Launch All 3 Subagents in Parallel

In a **single turn**, invoke all three subagents concurrently via `invoke_subagent` with `TypeName: "research"` (read-only) and distinct `Role` names:
1. `Role: "UI Developer Expert"`
2. `Role: "HA Custom Card Developer Expert"`
3. `Role: "Red Team Expert"`

In each subagent's `Prompt`, include:
- The exact **review scope** (changed files, diff/commit range, and user context).
- Instruction to read its dedicated rubric file under `.agents/skills/code-review/references/`.
- For the **HA Custom Card Developer Expert**, also instruct it to read `.agents/skills/home-assistant-card/SKILL.md` (and relevant references under `.agents/skills/home-assistant-card/references/`).
- Instruction to inspect the changed files and relevant surrounding code/tests directly using read-only tools.
- The **Required Output Format** below.

Stop calling tools after launching all three subagents and wait for all three to report back.

### 3. Required Subagent Output Format

Instruct every subagent to return findings strictly in this format (or `"No issues found."` if clean):

```markdown
### Findings (<Role>)

For each finding:
- **Severity**: CRITICAL | HIGH | MEDIUM | LOW | NIT
- **Location**: `<path>:<line>`
- **Issue**: Concrete description grounded in observed code
- **Impact**: What breaks, degrades, or can be exploited
- **Recommendation**: Specific, actionable fix
```

Subagents must:
- Cite real file paths and line numbers from code they actually read.
- Avoid speculative style nitpicks or duplicate generic linter advice.
- Call out missing unit/E2E test coverage when it leaves a concrete regression or edge case unprotected.

### 4. Synthesize & Verify

Once all three subagents have responded:

1. **Deduplicate**: Merge overlapping findings and note which experts flagged them (higher confidence when multiple lenses converge).
2. **Cross-check**: For every `CRITICAL` and `HIGH` finding, verify the cited lines directly in the repository before reporting them to the user.
3. **Resolve trade-offs**: If two experts propose conflicting recommendations (e.g., UI polish vs. HA native component contract or security hardening), explain the trade-off and recommend the safest balanced path.
4. **Produce the Final Review Report**:
   - **Verdict**: `APPROVE`, `APPROVE WITH SUGGESTIONS`, or `REQUEST CHANGES` (any unresolved `CRITICAL` or `HIGH` issue requires `REQUEST CHANGES`).
   - **Summary Table**: Finding counts by severity per expert.
   - **Prioritized Findings**: Grouped from `CRITICAL` down to `LOW`/`NIT`, with clickable file links and clear fixes.
   - **Suggested Verification**: Relevant commands (`npm test`, `npm run build`, `npm run test:e2e`, or `npm run test:all`) to run after addressing findings.
