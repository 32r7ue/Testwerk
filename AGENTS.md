# AGENTS.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Testwerk** is a monorepo for a block-based test creation tool aimed at German teachers. It enables creating, managing, and exporting school tests (*Schulaufgaben*). The project is in early development — only the core data model is implemented so far.

## Commands

```bash
# Run all workspaces
turbo run dev       # start dev servers (persistent, no cache)
turbo run build     # compile all packages
turbo run test      # run tests (depends on build)
turbo run lint      # type-check all packages (tsc --noEmit)

# Or from root via npm scripts
npm run dev
npm run build
npm run test
npm run lint
```

Individual packages compile with plain `tsc`. There is no bundler configured yet.

## Monorepo Structure

```
apps/
  desktop/   # Planned Electron/desktop app (empty)
  web/       # Planned web app (empty)
packages/
  document-model/  # Core types — the only implemented package
  ai/              # AI generation module (placeholder)
  editor/          # Block editor (placeholder)
  export/          # Export/PDF generation (placeholder)
  ui/              # Shared UI components (placeholder)
```

All packages in `apps/*` and `packages/*` are Turbo workspaces. Internal packages are referenced as `@testwerk/<name>` workspace dependencies.

## Architecture

The entire system is built around `TestwerkDocument` (defined in `packages/document-model/src/index.ts`), which represents a `.twk` file — the native document format.

**Document structure:**
- `metadata` — subject, grade, date, teacher, test type (Schulaufgabe, Stegreifaufgabe, Kurzarbeit, Test, etc.)
- `header` — school logo, name, and variable placeholders
- `blocks: Block[]` — the ordered content of the test
- `gradingKey` — point thresholds mapped to grades (Bavarian scale or points-based)
- `solution?: TestwerkDocument` — optional parallel document with answers

**Block types:**
- `TaskBlock` — a test question with title, points, estimated time, difficulty (1–5), Bloom taxonomy level, subtasks, content elements, and answer fields
- `TextBlock` — freeform text
- `SectionBlock` — section header (optional point/numbering reset)
- `PageBreakBlock` — explicit page break

**Content elements inside a TaskBlock:**
- `TextContent` (HTML), `ImageContent`, `DiagramContent` (SVG, AI-generated flag), `FormulaContent` (LaTeX), `TableContent` (rows/cols, optional input fields)

All other packages (`ai`, `editor`, `export`, `ui`) will import from `@testwerk/document-model` as their shared data contract. New runtime logic should start from this model.

## Agent Rules

- Never commit directly to main or develop — always use a feature branch
- Never hardcode API keys or secrets anywhere in the codebase
- Never make AI API calls from the renderer process — always route through main process
- Always run `npm run lint` after making changes
- When modifying document-model/src/index.ts, flag it explicitly — everything depends on it
- Keep commits small and focused — one thing per commit
- Always explain what you changed and why in the commit message

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## Cursor Cloud specific instructions

### Scope

Only the **Testwerk** repository (`/agent/repos/Testwerk`) is developable on Linux. The other repos (GAIT, Lucid) are iOS/macOS-only Xcode projects.

### Running the development environment

Commands per CLAUDE.md/README — `npm run dev`, `npm run build`, `npm run lint`, `npm run test` — all work from repo root.

- `npm run dev` starts `electron-vite dev`, which launches the Electron desktop app with Vite HMR at `http://localhost:5173/`.
- D-Bus and GPU errors in the Electron console output are expected on headless Linux (Xvfb) and are non-fatal — the app renders correctly regardless.
- No test framework is configured yet — `npm run test` is a no-op (turbo runs dependent `build` tasks only).
- No databases, Docker, or external services are needed.

### Gotchas

- The root `package.json` specifies `"packageManager": "npm@11.12.1"` but the pre-installed npm is 10.x. This works fine — just use `npm install` (not `npm ci` which would error on the mismatch).
- Turbo emits warnings about missing `outputs` in `turbo.json` after build (safe to ignore — output globs don't match the desktop's `out/` dir).