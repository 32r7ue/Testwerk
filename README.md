# Testwerk

Block-based test creation software for German teachers.

Testwerk replaces Microsoft Word as the standard authoring tool for school exams. It solves the core problem every teacher knows: Word destroying a carefully formatted test the moment you add or remove a single line. Testwerk is a dedicated desktop and web application for creating, managing, and exporting school tests (*Schulaufgaben*, *Stegreifaufgaben*, *Kurzarbeiten*, etc.) with a block-based editor where layout is always stable and predictable.

---

## Table of Contents

1. [The Problem](#the-problem)
2. [Design Principles](#design-principles)
3. [Target Users](#target-users)
4. [Architecture Overview](#architecture-overview)
5. [Document Model — .twk Format](#document-model--twk-format)
6. [Feature Specification](#feature-specification)
   - [6.1 Block Editor](#61-block-editor)
   - [6.2 Header System](#62-header-system)
   - [6.3 Points and Grading System](#63-points-and-grading-system)
   - [6.4 Comments and Annotations](#64-comments-and-annotations)
   - [6.5 AI Test Generation](#65-ai-test-generation)
   - [6.6 Task Database](#66-task-database)
   - [6.7 Export and Print System](#67-export-and-print-system)
   - [6.8 Import and Migration](#68-import-and-migration)
   - [6.9 Start Screen and File Management](#69-start-screen-and-file-management)
   - [6.10 Offline Mode](#610-offline-mode)
   - [6.11 .twk Web Preview](#611-twk-web-preview-testwerkdeopen)
   - [6.12 Export Culture and Format Strategy](#612-export-culture-and-format-strategy)
7. [Tech Stack](#tech-stack)
8. [Platform Decisions](#platform-decisions)
9. [AI Integration](#ai-integration)
10. [Privacy and DSGVO](#privacy-and-dsgvo)
11. [Project Structure](#project-structure)
12. [Getting Started](#getting-started)
13. [Branching and Contribution Guidelines](#branching-and-contribution-guidelines)

---

## The Problem

Teachers at German schools (*Gymnasien*, *Realschulen*, *Mittelschulen*) create an estimated **15–40 written tests per school year per teacher** across all subjects they teach. The standard tool is Microsoft Word. The structural mismatch between Word's general document model and the specific requirements of test creation causes recurring, predictable failures:

| Problem | Root Cause | Frequency |
|---|---|---|
| Image detaches from task when content shifts | Word's inline/floating image model | Very high |
| Answer lines collapse or disappear when printing | Manual spacing with Enter key | High |
| Task block splits across page break | No forced block-atomicity logic | High |
| Header must be rebuilt for every new test | No template variable system | Every test |
| Point values must be summed manually | No structured data model | Every test |
| Grading key calculated by hand | No awareness of exam context | Every test |
| Solution document maintained separately | No linked document concept | Every test |
| Old tests are unsearchable files | No taxonomy or metadata | Cumulative |

**There is no dedicated test creation tool for German teachers.** mebis provides an archive for official Bavarian final exams, but no authoring environment. Publishers provide templates, but these are static Word documents with the same fundamental problems.

---

## Design Principles

These five principles govern every technical and product decision in Testwerk. When in doubt, refer back to them.

### Principle 1: Stability
Every technical decision must be measured against this. Print accuracy — pixel-perfect, page-break-aware, block-atomic rendering — is a **first-class architectural requirement**, not an afterthought. A teacher must be able to trust that what they see in the editor is exactly what prints.

### Principle 2: Minimal Learning Curve
The UI paradigm must be immediately recognizable to a Microsoft Office user. Ribbon toolbar, familiar keyboard shortcuts (`Ctrl+B`, `Ctrl+Z`, `Ctrl+P`), a start screen that looks like Word's "Recent" view. The product wins adoption by being better at one specific task — not by forcing a new mental model. **Never add UI complexity that requires explanation.**

### Principle 3: AI as Accelerator, Not Replacement
AI features exist to handle tasks the teacher would do anyway. The teacher retains full control. AI-generated content is always editable and always optional. Teachers who never touch the AI tab must experience a fully functional, non-confusing product. AI is a secondary layer, never the primary interface.

### Principle 4: Offline-First
Core editing features must work without an internet connection. A teacher making last-minute changes on a locked school network or with unstable home internet must not be blocked. The AI tab shows "not available (offline)". Everything else is identical.

### Principle 5: Data Portability
Tests are saved in an open, documented file format. Teachers can export to known formats. Their data is never locked in. Local data storage means no subscription dependency for file access. If Testwerk stops existing, teachers can still open their files.

---

## Target Users

**Primary:**
- Teachers at German *Gymnasien* (G9), *Realschulen*, and *Mittelschulen*
- Bayern as first market (GSO regulatory context, mebis ecosystem familiarity, ~32,000 *Gymnasium* teachers)
- Expansion: all 16 German federal states (~800,000 teachers total)

**User Persona:**
- Average teacher age in Germany: 45+ (range 20–70)
- Technical literacy: High familiarity with Microsoft Office, low willingness to learn new paradigms from scratch
- Core need: **Reliability and speed.** Tests are created under time pressure, often the evening before the exam.
- Secondary need: **Reusability.** Good tasks should be findable and reusable — not buried in a folder structure.

---

## Architecture Overview

Testwerk is a **monorepo** containing a shared codebase used by both the Desktop (Electron) app and the Web version.

```
apps/
  desktop/     → Electron app (Windows, macOS)
                 Main process: file system, SQLite, Puppeteer, AI relay
                 Renderer process: shared React codebase
  web/         → Web version (browser-based, same React components)
                 Server-side AI relay (API key never in browser)

packages/
  document-model/  → Core TypeScript types for .twk format (foundation)
  editor/          → React block editor (shared between desktop + web)
  export/          → PDF, DOCX, .twkdb export logic
  ai/              → AI integration layer (test generation, task helpers)
  ui/              → Shared UI components, design tokens
```

**The central architectural invariant:** A `TaskBlock` is atomic. It cannot be split by a page break. If a block does not fit on the current page, it moves entirely to the next page. This is enforced at render time, not left to user judgment.

**Electron process split:**
- **Main process (Node.js):** File system R/W, SQLite database, Puppeteer PDF export, AI API calls. API keys live here — never in the renderer.
- **Renderer process (React):** All UI, editor, block rendering, state management.
- **Preload script:** Safe IPC bridge between main and renderer (e.g., `window.testwerk.saveFile()`).

**Golden rule:** Never make AI API calls from the renderer. Always route through the main process (Desktop) or a server-side relay (Web).

---

## Document Model — .twk Format

`.twk` is the native Testwerk file format. It is a **ZIP archive** containing:

```
document.json    → the complete document tree
media/           → embedded images and uploaded files
meta.json        → version, creation/modification timestamps, author
```

This makes files portable, human-readable, and version-control friendly. The internal structure is publicly documented — even if Testwerk stops existing, a teacher can rename `.twk` to `.zip`, open `document.json`, and read their data.

### Document Tree Structure

```
TestwerkDocument
├── version
├── metadata
│   ├── subject (Fach)
│   ├── grade (Klasse)
│   ├── date (Datum)
│   ├── teacher (Lehrkraft)
│   ├── schoolYear (Schuljahr)
│   ├── type (Schulaufgabe | Stegreifaufgabe | Kurzarbeit | Test |
│   │         Probearbeit | Vergleichsarbeit | Lernzielkontrolle)
│   ├── school (Schulname)
│   ├── totalPoints (Gesamtpunkte)
│   └── estimatedTime (Bearbeitungszeit)
├── header (HeaderBlock)
│   ├── schoolLogo
│   ├── schoolName
│   ├── teacherName
│   ├── layout (logo-left | centered | minimal)
│   └── variables ({{Fach}}, {{Klasse}}, {{Datum}}, {{Typ}}, etc.)
├── blocks (Block[])
│   ├── TaskBlock (atomic — never split across pages)
│   │   ├── number (auto-assigned)
│   │   ├── title
│   │   ├── points
│   │   ├── estimatedTime
│   │   ├── difficultyLevel (1–5)
│   │   ├── bloomLevel (Erinnern | Verstehen | Anwenden |
│   │   │              Analysieren | Bewerten | Erschaffen)
│   │   ├── content (ContentElement[])
│   │   │   ├── TextContent (HTML)
│   │   │   ├── ImageContent (src, caption, source, width)
│   │   │   ├── DiagramContent (SVG, aiGenerated flag)
│   │   │   ├── FormulaContent (LaTeX)
│   │   │   └── TableContent (rows, cols, cells[][], hasInputFields)
│   │   ├── subtasks (SubTaskBlock[])
│   │   │   └── each: label (a/b/c), points, content, answerField, solution
│   │   ├── answerField (AnswerFieldBlock)
│   │   │   └── fieldType (lines | grid | free), height, autoSize
│   │   └── comment (CommentBlock — internal, not printed)
│   ├── TextBlock (freeform rich text)
│   ├── SectionBlock (section divider, optional numbering reset)
│   └── PageBreakBlock (manual forced page break)
├── pointSummary (auto-calculated from TaskBlocks)
├── gradingKey
│   ├── totalPoints
│   ├── passingThreshold (default 50%, configurable 50–60%)
│   ├── scale (bavarian | points)
│   └── grades (GradeEntry[]: grade, minPoints, maxPoints, minPercent)
└── solution (optional — mirrored TestwerkDocument with answers)
```

### Usage Pattern (mirrors Word/PowerPoint paradigm)

| Scenario | Format |
|---|---|
| Working / editing / archiving | `.twk` |
| Printing for students | PDF (from print dialog) |
| Sending to colleague for editing | `.twk` |
| Sending to colleague for printing/reading | PDF |
| Sharing tasks with school database | `.twkdb` |
| Backup / cloud sync | `.twk` (auto-saved to configured folder) |

---

## Feature Specification

### 6.1 Block Editor

The editor is a **WYSIWYG canvas** that renders the document exactly as it will print — including page boundaries. The editor paradigm is consciously modeled after Microsoft Office to minimize learning curve.

**Block Types:**

| Block | Description |
|---|---|
| `TaskBlock` | Complete exam task. Contains all sub-elements. Atomic — never split across pages. |
| `SubTaskBlock` | a), b), c) items within a task. Inherits parent's keep-together constraint. |
| `TextBlock` | General rich text (instructions, preamble, section separator). Full formatting options. |
| `AnswerFieldBlock` | Lined answer area, grid paper, or free space. Configurable height, auto-resize based on estimated answer length. |
| `ImageBlock` | Uploaded photo or graphic. Anchored to parent task, scales with block. Caption and source fields. |
| `DiagramBlock` | AI-generated SVG diagram or formula diagram. Editable after generation. |
| `FormulaBlock` | Mathematical notation via LaTeX input or visual formula editor. |
| `TableBlock` | Structured table with configurable rows/columns and fill-in fields. |
| `SectionBlock` | Section subdivision (Part A / Part B, mandatory / optional tasks). Resets sub-numbering. |
| `PageBreakBlock` | Manual forced page break. |

**Block Operations:**
- Drag-and-drop reordering
- Duplicate block
- Move to another test (copy to task database)
- Collapse/expand for overview mode
- Lock block (prevent accidental edits)

**Auto-numbering:**
- Automatic: 1., 2., 3. at task level; a), b), c) at subtask level
- Supports custom prefixes (Aufgabe 1, Exercise 1, etc.)
- Automatic renumbering when blocks are reordered

**Text Editing:**
Full rich text in text areas: Bold, Italic, Underline, Strikethrough, Font, Font Size, Font Color, Highlight Color, Alignment, Line Spacing, Indentation, Bullet and numbered lists, Superscript, Subscript. Spell check with German dictionary (and subject-specific dictionaries for Chemistry, Math symbol names, etc.). Find & Replace. Character count. Undo/Redo stack (minimum 100 steps).

---

### 6.2 Header System

Every test has a configurable header template. Defined once per user/school, automatically applied to every new test.

**Static elements (set once):**
- School logo (uploaded image)
- School name
- Teacher name

**Variable elements (set per test, interactive):**
- `{{Fach}}` — dropdown, predefined subject list (Bavaria GSO standard), editable
- `{{Klasse}}` — text field or dropdown (5a, 5b, … 13)
- `{{Datum}}` — date picker, defaults to today
- `{{Typ}}` — dropdown: Schulaufgabe, Stegreifaufgabe, Kurzarbeit, Test, Probearbeit, Vergleichsarbeit, Lernzielkontrolle
- `{{Schuljahr}}` — auto-filled, editable
- `{{Gesamtpunkte}}` — auto-filled from point sum, live-updated
- `{{Bearbeitungszeit}}` — auto-calculated from task time estimates; displayed as "Empfohlene Zeit: 45 Min."
- `{{Lehrkraft}}` — from user profile, editable per test

**Header behavior:**
- On test creation: a modal ("Neuer Test") prompts all variable fields interactively before opening the editor
- During editing: variables remain editable by clicking in the header or via a "Test-Info" side panel
- The header can be temporarily hidden for content-focused work ("Nur Aufgaben anzeigen" mode)

**Header templates:**
Multiple layouts available (logo left / info right, centered, minimal). The school can define and lock a custom layout once.

---

### 6.3 Points and Grading System

**Points per task:**
Each `TaskBlock` has a points field displayed as `[___ BE]` (Bewertungseinheiten). `SubTaskBlock`s each have their own points field. The task header automatically shows the sum of subtask points in the format `[ x + y + z BE]`. Total test points are summed live and mirrored in the `{{Gesamtpunkte}}` header variable.

**Point display formats:**
- `[12 BE]` — task total only
- `[ 4 + 4 + 4 BE]` — breakdown by subtask
- Points can be hidden for student view (print without points, teacher copy with points)

**Grading Key Generator:**
Auto-generated as soon as total points are defined.

Parameters:
- Total points (from document)
- Pass threshold: configurable, default 50% (adjustable to 55% or 60%; Bavarian standard allows 50–60% range)
- Grade distribution: Bavarian 1–6 scale, auto-calculated with linear distribution above passing threshold, or *Oberstufe* point system
- Output: formatted table, printable as footer on last test page or as a separate sheet
- Optionally shown on teacher copy only

**Example auto-generated grading key (40 BE, 50% threshold):**

| Grade | Points | Percent |
|---|---|---|
| 1 | 37–40 | ≥ 92% |
| 2 | 31–36 | ≥ 77% |
| 3 | 25–30 | ≥ 62% |
| 4 | 20–24 | ≥ 50% |
| 5 | 12–19 | ≥ 30% |
| 6 | 0–11 | < 30% |

---

### 6.4 Comments and Annotations

**Teacher comments (internal — not printed):**
Every block supports an attached comment thread. Comments are visible in edit mode, invisible in all exports by default (configurable).

Use cases: "This task was too hard last year — simplify numbers", "Source: Cornelsen Mathe 9, p. 142", "Only use in Q2 — depends on Chapter 7".

**Comment features:**
- Add comment to any block via right-click or keyboard shortcut
- Comment badge on block in editor (colored dot, readable on hover)
- Comment panel (sidebar) with all comments in the current document
- Filter comments by label: `Schwierigkeit`, `Quelle`, `Notiz`, `TODO`
- Export comments optionally as a separate "Lehrerhinweise" PDF

**Time Estimates:**
Each `TaskBlock` has an optional "Estimated Processing Time" field (in minutes). Total document time is summed and displayed in the `{{Bearbeitungszeit}}` header variable. The app suggests a time based on point value and task type (configurable benchmark: ~1.5 min/BE for calculation tasks, ~2 min/BE for writing tasks).

---

### 6.5 AI Test Generation

AI assistance is divided into distinct categories: full test generation from scratch, and per-task AI helpers in existing documents.

AI functions are accessible as a secondary tab ("JosefAI") always available in the sidebar of an open document. Teachers who ignore the tab experience a fully functional product.

**Full AI Test Generation (complete test from materials)**

Access via: Start screen → "Neuer Test mit KI" template (prominently displayed), or via AI Assistant tab → "Vollständigen Test generieren".

Onboarding wizard (step by step):
1. **Test metadata** — subject (dropdown), grade level, type (Schulaufgabe/Stegreifaufgabe/etc.), date picker, target point total
2. **Upload materials** — drag-and-drop or file selection. Accepts: `.pdf`, `.docx`, `.txt`, `.jpg`, `.png`. Examples: book pages, vocabulary lists, curriculum excerpts, old tasks, handwritten notes (OCR), graphics
3. **Task structure** — how many main tasks? How many subtasks per task? Which task types? (fill-in-the-blank, short answer, calculation, analysis, translation, etc.)
4. **Focus/additional notes** — optional free text: "Focus on Chapter 3, especially passive constructions"
5. **Generate** → AI creates a complete test in block format

Generated output:
- Complete test as editable block document (standard TaskBlocks, no locked AI outputs)
- Each generated task includes: task text, answer field, suggested point value, and an attached source comment ("Derived from: [filename], page X")
- AI-generated diagrams (SVG) where appropriate (e.g. geometric figures, circuits, graph axes)
- Immediately editable after generation — no separate accept/reject step required

**What the AI does NOT do:**
- Auto-submit. The teacher reviews everything before export.
- Select copyrighted images from the web. It generates diagrams or uses only uploaded teacher materials.

**Per-Task AI Helpers**

Available via a button on each `TaskBlock` ("KI-Vorschlag"):
- **Formulate task** — paste rough notes, AI returns clean task text
- **Generate variation** — creates another version of the task/test with changed values/names/contexts
- **Generate solution** — generates a model solution for the solution document
- **Adjust difficulty** — "Make this task harder / easier"
- **Generate diagram** — generates an SVG diagram based on the task context

**A/B Variant Generation**

One click from the document menu: "A/B-Variante erstellen". Creates a second test document where:
- Numerical values are changed (different but mathematically equivalently difficult)
- Names in word problems are swapped
- Multiple-choice order is shuffled
- Task order within sections can optionally be shuffled

Both versions retain identical point structures and grading keys. The variant is saved as a linked sibling document.

---

### 6.6 Task Database

A structured, searchable repository of individual `TaskBlock`s saved from tests.

**Saving to database:**
- Right-click any `TaskBlock` → "In Datenbank speichern"
- Or: bulk "Save all tasks" when closing a test
- Auto-save prompt: "Would you like to save these tasks to the database?" on test completion (optional, configurable)

**Metadata per saved task:**
- Subject (auto-filled from test)
- Grade / class level
- Topic area (suggested by AI from task text, editable)
- Task type (fill-in, calculation, analysis, translation, drawing, etc.)
- Difficulty level (1–5, optional)
- Bloom taxonomy level (optional tag: Erinnern / Verstehen / Anwenden / Analysieren / Bewerten / Erschaffen)
- Points
- Average student performance (manual input: "Average: 3.2/5 BE", for later reference)
- Comments
- Source / original test
- Date last used

**Search and filter:**
- Full-text search across task content
- Filter by: subject, grade level, task type, difficulty, point range, date, tags
- Semantic search (AI-powered, online only): "Show me oxidation tasks with fill-in-the-blank for grade 9"
- Preview card for each result with task text and point value

**Insert from database:**
Drag task from database panel into current test, or click "Insert". Task becomes a standard editable block.

**Sharing (P2P, DSGVO-compliant):**
No central cloud server. Sharing via:
- Export as `.twkdb` — exports selected tasks (or entire database or filtered subset) as portable database file. Can be shared via email, USB, school network share, or any file transfer method.
- Import `.twkdb` — merges received database into local database, with duplicate detection and conflict resolution
- QR code / link — generates a local network share link (LAN only, no internet required) for live sharing in the teachers' lounge

Teachers who want to share school-wide can set a shared network folder as a sync target. Testwerk monitors this folder and merges updates automatically.

---

### 6.7 Export and Print System

**Export targets:**

| Output | Contents | Format |
|---|---|---|
| Test (student) | Tasks, answer fields, header | PDF |
| Test + points | Same, with visible BE annotations | PDF |
| Solution document | Tasks + model solutions + points | PDF |
| Grading key | Grading table only | PDF (separate sheet) |
| Complete teacher package | Test + solutions + grading key | Combined PDF |
| Task database | Selected tasks | `.twkdb` |
| Word export | Best-effort .docx for compatibility | `.docx` |
| Testwerk file | Fully editable document | `.twk` |

**Solution document:**
Auto-created as a shadow document linked to every test. Alternatively, a one-click "Lösungsdokument erstellen" button generates it on demand. When a teacher writes a task, they can optionally fill in the solution in the linked panel. The solution document is identically formatted to the test, with a "LÖSUNGEN" watermark header. If no solution is entered, the solution document exports the question only with the placeholder `[Lösung: _______]`.

The solution document is always stored as a separate logical unit within the `.twk` file — essential for the web preview student-sharing scenario (see 6.11).

**Design philosophy:**
Clean, minimal. No decorative elements. Standard sans-serif font (Inter or similar). Page numbers in footer. School logo and header data at top. Tests should look professionally typeset, not like a Word document from 2003.

---

### 6.8 Import and Migration

**This feature determines adoption. Teachers will not switch if they lose their existing materials.**

**Supported import formats:**
- `.docx` and `.doc` (via Mammoth.js-based converter)
- `.pdf` (OCR-based, for scanned printed tests)
- `.txt` and `.md`
- Image files (`.jpg`, `.png`) for individually uploaded pages

**Conversion process:**
1. File is parsed and structure is inferred (headings → task breaks, numbered lists → subtasks, lines/underscores → answer fields, images → ImageBlocks)
2. User sees a preview of the inferred block structure next to the original
3. User can adjust block boundaries before confirming the import
4. Imported document is immediately fully editable

**Batch import:**
Import an entire folder of Word tests at once. Each file becomes a separate Testwerk document. Metadata (subject, class) is derived from filename where possible (e.g., `Mathe_9a_Schulaufgabe_2_2024.docx`), otherwise prompted interactively.

---

### 6.9 Start Screen and File Management

Consciously modeled after Microsoft Word's start screen.

**Layout:**
- Top: "Neuer Test" button, template thumbnails (Blank, Create with AI, Schulaufgabe template, Stegreifaufgabe template, Kurzarbeit template)
- Middle: "Zuletzt bearbeitet" — grid of recent tests with thumbnail preview, date, subject badge
- Bottom / sidebar: All files, sortable by subject, date, type, class

**Subject tabs:**
Files are organized in a tab bar by subject. "Alle" tab shows everything. Tabs for each configured subject show filtered views. Tests without an assigned subject land under "Unsortiert".

**Local storage configuration:**
User sets a base folder on first launch (e.g., `~/Dokumente/Testwerk/`). All tests are saved there by default in subfolders by subject. User can also configure a secondary folder (e.g., network drive, iCloud Drive, Dropbox) as a backup or sync target. Testwerk never requires a cloud account.

**Search:**
Global search bar. Searches test titles, content, metadata, and task database simultaneously.

---

### 6.10 Offline Mode

All core features require no internet connection:
- Full editor, all block types
- Local open/save/export files
- Printing
- Task database (local)
- Import

When offline, the AI assistant tab shows a clear, non-intrusive status indicator: "KI nicht verfügbar (offline)". All other UI elements remain unchanged. No error states, no reduced functionality outside the AI tab.

---

### 6.11 .twk Web Preview (testwerk.de/open)

A dedicated page on the Testwerk website that allows anyone to open, view, and export a `.twk` file — without installing the app or creating an account.

**Rendering:** Entirely client-side. The browser unpacks the `.twk` archive (with JSZip), parses `document.json`, and renders the block structure as read-only HTML. No content is uploaded to a server. This is verifiable by using the page offline.

**Available actions (no login):**
- Full read-only preview of all pages
- Export as PDF (via browser print dialog)
- Print directly
- "In Testwerk öffnen" — if the desktop app is installed, opens the file in the editor via a custom URL scheme (`testwerk://open?file=...`)

**Available actions (with login / Testwerk account):**
- Open in web editor (full editing, requires Pro subscription)
- Save to personal Testwerk library

**Acquisition function:**
The page prominently but non-intrusively shows: "Erstellt mit Testwerk — Tests professionell erstellen, verwalten und drucken. [Kostenlos herunterladen]". This is the primary discovery path for new users who receive a `.twk` file from a colleague. The first contact with Testwerk for many teachers will not be a download or recommendation situation — it will be opening a colleague's test file.

**Solution document visibility in web preview:**
A `.twk` file contains both the test and the linked solution document. When a teacher shares a `.twk` file with students (e.g., via a school cloud link), the web preview shows only the test by default — the solution document is always hidden. The teacher can explicitly enable solution visibility ("Lösung freigeben") before sharing, which embeds a visibility flag in the file. This allows a single `.twk` file to be safely sent to students without risk of accidental solution disclosure.

---

### 6.12 Export Culture and Format Strategy

The intended usage pattern to be conveyed in onboarding, documentation, and UI text:

| Scenario | Format |
|---|---|
| Working / editing / archiving | `.twk` |
| Printing for students | PDF (from print dialog) |
| Sending to colleague for editing | `.twk` |
| Sending to colleague for printing/reading | PDF |
| Sharing tasks with school database | `.twkdb` |
| Backup / cloud sync | `.twk` (auto-saved in configured folder) |

This mirrors the established Word/PowerPoint paradigm and requires no behavior change from existing Office users.

---

## Tech Stack

### Frontend

| Technology | Purpose |
|---|---|
| React + TypeScript | UI framework |
| TipTap (ProseMirror-based) | Rich text editor engine within blocks |
| Tailwind CSS | Styling |
| Zustand | State management |
| React-PDF / Puppeteer | PDF generation (print-accurate rendering) |
| Mammoth.js | .docx import/conversion |
| Tesseract.js | OCR for image/PDF imports |

### Backend (Electron Main Process)

| Technology | Purpose |
|---|---|
| Node.js | File system, local database |
| SQLite (via better-sqlite3) | Task database |
| Electron-store | User settings, school configuration |
| Puppeteer (headless Chromium) | PDF export with pixel-accurate print rendering |

### Web App

| Layer | Technology |
|---|---|
| Frontend | Same React components as Desktop |
| AI relay | Server-side (Next.js API routes or Express) |
| Offline | Service Worker PWA |

---

## Platform Decisions

### Why Electron (not Tauri)
- Electron provides native file system access, print control, and offline capability
- Web app serves mobile use and school network-restricted environments
- Shared React codebase minimizes maintenance overhead
- **Tauri rejected:** Rust backend overhead for an app that doesn't need it; the JavaScript ecosystem for document editing is unmatched

### Desktop vs. Web Feature Comparison

| Feature | Desktop (Electron) | Web |
|---|---|---|
| File access | Full local file system | Browser file picker only |
| Print quality | Puppeteer (pixel-perfect) | Browser print dialog |
| Offline | Full | Full (Service Worker PWA) |
| AI features | ✓ (backend API call) | ✓ (server-side relay) |
| Installation | Required (.exe / .dmg) | None |
| Auto-updates | ✓ | Always current |

---

## AI Integration

**API architecture:**
API calls are made from the backend (main process or server-side), never directly from the browser/renderer. This keeps API keys secure and prevents exposure in client-side code. Model selection based on price/performance tradeoffs.

**Diagram generation:**
SVG output requested via structured JSON schema, rendered directly in the app — no external image hosting.

**AI features summary:**
- Full test generation from uploaded materials (PDF, DOCX, images, handwritten notes via OCR)
- Per-task helpers: formulate, vary, generate solution, adjust difficulty, generate diagram
- A/B variant generation (mathematically equivalent alternate versions)
- Semantic search in task database
- Topic tagging for saved tasks

**What AI never does:**
- Select copyrighted images from the web
- Auto-submit or publish anything without teacher review
- Store uploaded content beyond the duration of the API call

---

## Privacy and DSGVO


### Sharing
P2P sharing via `.twkdb` file export is not routed through Testwerk servers. Teachers transfer files themselves (email, USB, network share). No Testwerk account or server is involved.

### AI Processing
AI API calls are the **only case where content leaves the device.** This is:
- Opt-in
- Clearly disclosed during setup
- Subject to the privacy policy of the chosen AI provider (Anthropic/OpenAI/Google)

Schools that prohibit cloud processing for any reason can use Testwerk fully without ever activating AI features.

Teachers are advised not to upload materials containing student personal data (names, grades, etc.) to the AI.

---

## Project Structure

```
Testwerk/
├── apps/
│   ├── desktop/                  Electron desktop app
│   │   ├── src/
│   │   │   ├── main/             Electron main process (Node.js)
│   │   │   │   ├── index.ts      App entry, window management
│   │   │   │   ├── fileSystem.ts .twk read/write
│   │   │   │   ├── pdfExport.ts  Puppeteer PDF generation
│   │   │   │   ├── database.ts   SQLite task DB
│   │   │   │   └── aiRelay.ts    AI API calls (never from renderer)
│   │   │   └── preload/          IPC bridge (exposes safe API to renderer)
│   │   └── package.json
│   │
│   └── web/                      Web version
│       ├── src/
│       │   ├── pages/
│       │   └── api/              Server-side AI relay
│       └── package.json
│
├── packages/
│   ├── document-model/           START HERE — core .twk types
│   │   └── src/index.ts          All TypeScript interfaces
│   ├── editor/                   React block editor
│   │   └── src/blocks/           One file per block type
│   ├── export/                   PDF, DOCX, .twkdb export logic
│   ├── ai/                       AI integration layer
│   └── ui/                       Shared components, design tokens
│
├── CLAUDE.md                     AI agent context (read by Claude Code)
├── AGENTS.md                     AI agent context (read by Antigravity)
├── turbo.json                    Turborepo build orchestration
└── package.json                  Root workspace config
```

---

## Getting Started

### Prerequisites
- Node.js v20+ (LTS recommended)
- npm v10+
- Git

//+ @jan du kannst dir entweder antigravity downloaden+codex extension downloaden (like me just with codex inst. of claude) oder codex direkt in der desktop version nutzen
or you can decide what you want to use, entweder claude code, gemini oder codex. claude c kannst du nicht benutzen ohne zu bezahlen und gemini ist eig auch trash im free mode (du kannst halt irg 2 messages senden). Codex hat eig ziemlich gute limits im free tier selbst mit gpt 5.4, hab ich btw für blender genutzt

### Setup
//@jan: ausführen im terminal

```bash
git clone https://github.com/32r7ue/Testwerk.git
cd Testwerk
npm install
```

### Development

```bash
npm run dev          # start all dev servers
npm run build        # build all packages
npm run lint         # TypeScript type-check all packages
npm run test         # run tests
```

### First time working on this codebase

Start with `packages/document-model/src/index.ts`. This file defines the complete TypeScript type system for the `.twk` document format. Every other package imports from here. Understanding these types is understanding the product.

---

## Branching and Contribution Guidelines (GitHub)

//@jan: du kannst entweder diese commands im terminal (like me) nutzen oder du machst es in antigrav direkt, but idk if you can do all of those there, irgendwo unter "source control"


### Branch model

```
main          → stable, always working, what users download
  └── develop → integration branch, all features merge here first
        ├── feature/block-editor
        ├── feature/pdf-export
        └── fix/answer-field-collapse
```

### Daily workflow

```bash
# Always start from develop
git checkout develop
git pull

# Create a feature branch
git checkout -b feature/your-feature

# Code, commit often
git commit -m "feat: describe what you did"

# Push and open PR → develop
git push origin feature/your-feature
```

### Commit message convention 
//@jan schreibe die pls per hand und nicht mit agents sodass du auch weißt was du eig commitest

```
feat:     new feature
fix:      bug fix
docs:     documentation only
refactor: code restructure, no behavior change
chore:    maintenance (dependencies, config)
test:     adding tests
```

### Rules
- Never commit directly to `main`
- Never commit code you don't understand
- Always run `npm run lint` before committing
- Always read `git diff --staged` before committing
- Small, focused commits over large multi-feature commits

### Before Every Commit (especially AI-written code)

Before staging anything, ask yourself:
- Do I understand what every changed file does?
- Does TypeScript compile without errors? (`npm run lint`)
- Did I manually test the change?
- Are there hardcoded secrets or API keys in the diff?
- Did I read `git diff --staged` line by line?

**Never commit code you don't understand.** If an AI agent wrote it,
that makes reading it more important, not less. In 3 weeks when
something breaks, you need to know what every line does to debug it.
If you committed a black box, you are debugging a black box.

---

*Private repository. All rights reserved.*