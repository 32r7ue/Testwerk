# CLAUDE.md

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
