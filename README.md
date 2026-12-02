# Testwerk

Block-based test creation software for German teachers.

##
###
##
##
Test ob ich ändern kann
####
####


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
9. [Pricing Model](#pricing-model)
10. [AI Integration](#ai-integration)
11. [Security](#security)
12. [Stability and Reliability](#stability-and-reliability)
13. [Project Structure](#project-structure)
14. [Getting Started](#getting-started)
15. [Branching and Contribution Guidelines](#branching-and-contribution-guidelines)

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

**The central architectural invariant:** A `TaskBlock` is atomic. It cannot be split by a page break. If a block does not fit on the current page, it moves entirely to the next page. This is enforced at render time, not left to user judgment. If a block is taller than one full page, the editor shows a warning and offers to split it into two linked blocks. Split blocks can be merged back into one with a single action.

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
└── solution (optional — auto-generated for AI tests; generated on demand via export dialog for manual tests)
```

---

## Feature Specification

### 6.1 Block Editor

The editor is a **WYSIWYG canvas** that renders the document exactly as it will print — including page boundaries. The editor paradigm is consciously modeled after Microsoft Office to minimize learning curve.

**Block Types:**

| Block | Description |
|---|---|
| `TaskBlock` | Complete exam task. Contains all sub-elements. |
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
- Split block — if a TaskBlock exceeds one page in height, the editor warns and offers to split it into two linked blocks
- Merge blocks — reassemble two adjacent linked blocks back into one with a single action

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

AI functions are accessible as a secondary tab always available in the sidebar of an open document.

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
For AI-generated tests, the solution document is created automatically as part of the generation process. For manually created tests, no solution is generated by default — the export dialog provides a "Lösungsdokument erstellen" button that generates it on demand via AI, so credits are only used when the teacher explicitly requests it.

When writing tasks manually, a teacher can optionally fill in solutions in a linked panel alongside each block. These are used directly if a solution document is later generated, without an additional AI call.

The solution document is identically formatted to the test, with a "LÖSUNGEN" watermark header. If no solution is provided for a task, the exported solution document shows the question with the placeholder `[Lösung: _______]`.

On export, the teacher chooses to export the test only, or both the test and the solution document as separate PDFs (or as a combined "Lehrerpaket" PDF).

The solution document is stored as a separate logical unit within the `.twk` file — essential for the web preview student-sharing scenario (see 6.11).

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
| Puppeteer | PDF generation (print-accurate rendering) |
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

> **Open question:** The web app's browser print dialog produces different output than Puppeteer — this conflicts with the Principle 1 stability guarantee. A server-side Puppeteer PDF export endpoint for the web tier should be evaluated before the web version launches.

---

## Pricing Model

Testwerk uses a subscription model. The subscription covers access to Testwerk's features and the AI usage quota included in each tier.

### Free trial — 14 days, no credit card required
// at least some kind of free trial so the teacher can try out base functionality, whether it is only one free test gen or a limited trial about a few days or so

New accounts get 14 days of full Pro access. Every feature — including AI test generation, A/B variants, and PDF export — is available without restriction during the trial. No credit card is required to start.

After 14 days, the account moves to the chosen subscription tier or loses access to paid features. Existing `.twk` files remain readable and editable regardless of subscription status — teachers never lose access to their own documents.

The `.twk` web preview at `testwerk.de/open` is permanently free for anyone receiving a file, with no account required. A teacher can always open and print a colleague's test in the browser without signing up.

### Basic — €9.99/month

- Unlimited test creation (all block types, all editor features, no AI)
- Task database — local, full-featured, searchable
- Import from `.docx` and `.pdf`
- **8 full AI test generations per month** — enough for a teacher who uses AI selectively, one subject, or only for complex tests
- Unlimited per-task AI helpers (formulate, adjust difficulty, generate solution) — these are fast and low-cost operations that don't count against the generation quota
- All export formats


### Pro — €19.99/month

Everything in Basic, plus:

- **25 full AI test generations per month** — covers most or all AI-assisted test creation across multiple subjects
- **A/B variant generation** — mathematically equivalent alternate test versions; Pro-only because this is an exam-security feature most useful to teachers with parallel classes
- **Semantic search in task database** — AI-powered search ("show me oxidation tasks with fill-in-the-blank for Klasse 9"); standard keyword search is available on all tiers
- Priority support

### Pricing notes

- Monthly/or annual  billing with a slight discount for annual billing
- AI generation counts reset on the first of each month. Unused generations do not roll over.
- "Full AI test generation" = one complete test generated from uploaded materials via the AI. Per-task helpers (formulate, vary, solve, diagram) are not counted against this quota.
- Schools and Fachschaften interested in site licenses: contact us. Bulk pricing exists for 5+ teachers at the same school.

---

## AI Integration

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

### Who holds the API key

Testwerk holds one Anthropic API key for all users. Teachers never create an AI provider account, never see a key, and never pay Anthropic directly. The subscription fee covers everything.

`.env` files are listed in `.gitignore` at the root. API keys are never hardcoded in any file, never committed to any branch, never logged.

### Provider

**Anthropic Claude, exclusively.**

The decision to use a single provider is intentional. One API means one integration, one data processing agreement (DSGVO-relevant), one billing relationship, and one set of model behavior guarantees. Multi-provider switching is not a planned feature and should not be built into the architecture prematurely.

### Model selection by task

Two models are used, selected automatically by the AI relay layer based on task type. Teachers never see or configure this.

| Task | Model | Rationale |
|---|---|---|
| Full test generation from materials | Claude Sonnet 4.6 | Long-context PDF understanding, strong structured output, best German-language comprehension, 1M token context window |
| Per-task helpers (formulate, vary, solve, adjust difficulty) | Claude Haiku 4.5 | Fast, low-latency, low-cost — appropriate for interactive single-task operations |
| A/B variant generation | Claude Haiku 4.5 | Value substitution and text variation does not require heavy reasoning |
| SVG diagram generation | Claude Haiku 4.5 | Structured format output, fast enough for inline editor use |

Current pricing (April 2026, subject to change):

| Model | Input (per MTok) | Output (per MTok) |
|---|---|---|
| Claude Sonnet 4.6 | $3.00 | $15.00 |
| Claude Haiku 4.5 | $1.00 | $5.00 |

### Cost structure

A full AI test generation (teacher uploads 2–3 pages of materials, receives a complete structured test) costs approximately $0.20–$0.30 in API costs at current rates. Per-task helper calls cost approximately $0.005–$0.01 each.

Prompt caching is enabled for all calls. The system prompt, JSON schema, and output format definition are cached across API calls, reducing input token costs by up to 90% on cached content.

### Prompt engineering

The quality of AI-generated tests in Testwerk is determined more by prompt quality than by model capability. A well-engineered prompt means every generated test comes out in the correct block structure, with valid point values, in proper German, without hallucinated content. A poorly written prompt means inconsistent output that requires manual correction — which defeats the purpose.

Every AI call in Testwerk uses three layers of prompt engineering:

**System prompt** — the permanent instruction set sent with every call. This defines Testwerk's identity to the model, the output format, the rules, and the constraints. Key contents:

```
- You are a German school test generation assistant for Testwerk.
- Always output valid JSON matching the TestwerkDocument schema exactly.
- Never invent content not present in the uploaded materials.
- All task text must be in German unless the subject requires otherwise.
- Point values across all TaskBlocks must sum to the requested total.
- Never split a TaskBlock — each task must be self-contained.
- Output only JSON. No prose before or after.
```

The system prompt is the most important engineering surface in the entire AI layer. It is never shown to teachers. It is versioned alongside the codebase.

**Few-shot examples** — one or two complete examples of a correctly structured output are embedded directly in the prompt. The model pattern-matches the example format rather than guessing. This is the single most effective technique for reliable structured JSON output. A `TaskBlock` example with correct field names, a `SubTaskBlock` with correct point structure, and a valid `AnswerFieldBlock` — included as a concrete example — eliminates an entire class of format errors.

**Output constraints** — explicit rules that prevent the most common failure modes, stated as imperatives in the system prompt:

- "If total points cannot be distributed evenly, round the last task up."
- "Never generate an answer field with `autoSize: true` if the task has a fixed point value under 4."
- "Bloom taxonomy levels must be distributed — do not assign all tasks the same level."
- "Every generated SVG diagram must be valid SVG and under 4000 characters."

These are not personality instructions — they are engineering guardrails. Add one every time a failure mode is observed in testing.

**What prompt engineering is not:** it is not a substitute for choosing the right model. Haiku on a complex multi-document generation task will fail regardless of prompt quality. Prompt engineering operates within the capability ceiling of the selected model. The model selection table above defines that ceiling.

Prompt files live in `packages/ai/src/prompts/`. Each task type has its own prompt file. System prompts are never hardcoded inline in relay logic — they are imported as versioned strings. This makes prompt iteration possible without touching application code.

### Prompt caching

Every API call has two parts: content that is identical across all calls (system prompt, JSON schema, few-shot examples) and content that is unique to each call (teacher's uploaded materials, their specific request). Without caching, the API bills the static content at full rate on every single call — as if it had never seen it before.

Prompt caching stores the static prefix of the request on Anthropic's infrastructure and bills subsequent reads at 10% of the normal input token rate. The first call writes the cache (billed at 125% of normal — a one-time overhead). Every call after that reads from cache at 10% for as long as the cache remains warm.

**What gets cached in Testwerk:**

| Content | Cached? | Reason |
|---|---|---|
| System prompt | Yes | Identical for every call of the same type |
| JSON schema definition | Yes | Never changes between calls |
| Few-shot examples | Yes | Static — same examples every time |
| Teacher's uploaded materials | No | Different every call |
| Teacher's specific request | No | Different every call |

In practice, the system prompt and schema together are approximately 8,000–12,000 tokens. At Sonnet 4.6 rates, that's $0.024–$0.036 billed at full rate per call without caching, versus $0.0024–$0.0036 with a cache hit — a saving of ~$0.03 per call. At 100 calls per day, that's roughly $3/day or ~$90/month recovered purely from caching.

**Cache TTL:** Anthropic's default cache lifetime is 5 minutes (extendable to 1 hour with the extended caching beta). If no request is made for 5 minutes, the cache expires and the next call re-writes it. For Testwerk at early scale this means caching helps most during concurrent usage — multiple teachers generating tests simultaneously share the warm cache. For isolated single calls with long gaps between them, the benefit is smaller.

**Implementation:** Add `cache_control: { type: "ephemeral" }` to the system prompt and schema content blocks in the API request. The static prefix must come before the dynamic content in the message array — Anthropic caches from the beginning of the request up to the last cache-marked block.

> **Implementation note:** The code example below contains an error — the system prompt is placed inside a `user` message content block, which is incorrect. System prompts with `cache_control` must use the `system` parameter (as an array of content blocks), not the `messages` array. Do not implement this as-is; the example will be corrected before development.

```typescript
// packages/ai/src/relay.ts
const messages = [
  {
    role: "user",
    content: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" }  // ← cached
      },
      {
        type: "text",
        text: JSON_SCHEMA,
        cache_control: { type: "ephemeral" }  // ← cached
      },
      {
        type: "text",
        text: teacherMaterials   // ← NOT cached, fresh every call
      },
      {
        type: "text",
        text: teacherRequest     // ← NOT cached, fresh every call
      }
    ]
  }
]
```

### Ai provider criteria

**DSGVO compliance:** Anthropic's policy is that uploaded content is not used for model training by default, with no opt-out required. OpenAI requires explicit opt-out configuration. Google Gemini's policy depends on Google Cloud settings and account type. For a product serving German schools operating under strict data protection requirements, Anthropic's default stance removes a configuration risk.

**German-language performance:** Claude Sonnet 4.6 handles German natively and accurately, including subject-specific terminology across Gymnasium subjects (Chemie, Mathematik, Deutsch, Geschichte, etc.).

**Long-context document understanding:** Full test generation requires ingesting uploaded teacher materials (textbook pages, vocabulary lists, old exams) alongside a system prompt and output schema. Claude's large effective context window processes these as a unified object rather than indexing and retrieving chunks.

**Structured output reliability:** SVG diagram generation and test block JSON require the model to follow a strict format schema without deviation. Claude's instruction-following on structured output is well-suited to this.

### Architecture summary

```
Teacher action in editor (Renderer)
  → window.testwerk.generateTest(data) via Preload bridge
    → Electron main process (Node.js)
      → constructs API request with ANTHROPIC_API_KEY_PROD
      → POST to api.anthropic.com/v1/messages
        → Anthropic API
      ← structured response
    ← parsed result
  ← rendered in editor as editable blocks
```

For the web version, the Electron main process is replaced by a server-side API route (Next.js or Express).

### Content and privacy

Uploaded teacher materials (textbook pages, vocabulary lists, exam drafts) are sent to Anthropic's API during AI generation. This is the only case in which content leaves the teacher's device. It is disclosed during onboarding and again at first use of the AI tab.

Teachers are advised not to include student names, grades, or other personal student data in materials uploaded to the AI.

### Usage limits and abuse prevention

Each Testwerk account is tracked server-side for AI generation count against their subscription tier. The Electron main process (desktop) and server-side relay (web) both validate the teacher's session and remaining quota before forwarding a request to the Anthropic API. Requests that exceed the quota return a clear in-app message rather than an API error.

---

## Security

Security in Testwerk is not a single feature — it is a property of the architecture. The decisions that matter most are already structural: the local-first data model means teacher content never reaches Testwerk's servers. The Electron process split means the renderer cannot access the filesystem or network directly. These are not defensive measures applied after the fact — they are load-bearing properties of the design.

### Electron hardening

The Electron main process must be configured with security flags set explicitly. These are not defaults — they must be stated in the `BrowserWindow` constructor:

```typescript
// apps/desktop/src/main/index.ts
const win = new BrowserWindow({
  webPreferences: {
    nodeIntegration: false,        // renderer cannot call Node APIs directly
    contextIsolation: true,        // preload runs in isolated context
    sandbox: true,                 // renderer is OS-sandboxed
    webSecurity: true,             // enforces same-origin policy
    allowRunningInsecureContent: false,
    preload: path.join(__dirname, '../preload/index.js'),
  }
})
```

`nodeIntegration: false` is the critical one. With it enabled, any XSS vulnerability in the renderer could read arbitrary files from the teacher's machine. With it disabled, the renderer is a sandboxed browser tab that can only communicate through the preload bridge.

The preload bridge must expose only the minimum surface required:

```typescript
// apps/desktop/src/preload/index.ts
contextBridge.exposeInMainWorld('testwerk', {
  saveFile: (data: string) => ipcRenderer.invoke('file:save', data),
  openFile: () => ipcRenderer.invoke('file:open'),
  exportPdf: (html: string) => ipcRenderer.invoke('pdf:export', html),
  generateTest: (payload: GeneratePayload) => ipcRenderer.invoke('ai:generate', payload),
})
// nothing else. no fs, no path, no shell, no require.
```

### Content Security Policy

The renderer must declare a Content Security Policy that blocks inline scripts and restricts resource loading. Set this in the main process when loading the renderer:

```typescript
win.webContents.session.webRequest.onHeadersReceived((details, callback) => {
  callback({
    responseHeaders: {
      ...details.responseHeaders,
      'Content-Security-Policy': [
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'"
      ]
    }
  })
})
```

This prevents injected scripts from executing even if XSS occurs, and blocks the renderer from making unauthorized network requests.

### Input sanitization

The TipTap editor accepts rich text input from teachers. It must be configured with an explicit schema that only permits known-safe node and mark types. TipTap's StarterKit does this by default, but any custom extensions must be reviewed to ensure they do not pass raw HTML through.

Uploaded files (for AI generation) must be validated before being passed to the AI relay:

```typescript
// apps/desktop/src/main/aiRelay.ts
const ALLOWED_TYPES = ['application/pdf', 'text/plain', 'image/jpeg', 'image/png']
const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB

function validateUpload(file: UploadedFile): void {
  if (!ALLOWED_TYPES.includes(file.mimeType)) throw new Error('Unsupported file type')
  if (file.size > MAX_FILE_SIZE) throw new Error('File too large')
}
```

File contents are passed to the Anthropic API as base64 data — they are never written to disk as executable files, never parsed as code, and never rendered as HTML.

### Authentication and session management

Testwerk accounts are authenticated via the web backend. Passwords are hashed with bcrypt (minimum cost factor 12) before storage. Plain passwords are never stored, logged, or transmitted after the initial hash. Session tokens are:

- Randomly generated (minimum 32 bytes of cryptographic entropy)
- Short-lived (expire after 30 days of inactivity)
- Invalidated server-side on logout — not just deleted client-side
- Transmitted only over HTTPS

The desktop app stores the session token in Electron's encrypted keychain (via `keytar`), not in `localStorage` or any plaintext file.

### Dependency security

Every dependency is a potential attack surface. The following practices apply:

`package-lock.json` is committed and used for all installs (`npm ci`, not `npm install`) in CI. This ensures exact version reproducibility and prevents supply-chain attacks that modify packages between builds.

`npm audit` runs in CI on every push. Any high or critical severity vulnerability blocks the build. Dependencies are reviewed before being added — no package is added without understanding what it does.

Dependabot is enabled on the GitHub repository to automatically open PRs for security updates. These are reviewed before merging, not auto-merged.

### Code signing

The Electron app must be code-signed before distribution:

- **macOS**: signed with an Apple Developer ID certificate and notarized by Apple. Without this, Gatekeeper blocks installation on macOS 10.15+. Teachers will not debug Gatekeeper errors — they will assume the app is broken.
- **Windows**: signed with a code-signing certificate. Without this, SmartScreen shows a "Windows protected your PC" warning on every install.

Code signing is configured in `electron-builder.yml`. Certificates are stored as GitHub Actions secrets and injected at build time. They are never committed to the repository.

### What Testwerk does not do

Testwerk's servers never store test content, exam questions, student-related data, or uploaded materials. The only data Testwerk's infrastructure holds is account metadata (email, hashed password, subscription status, AI generation count). A breach of Testwerk's backend is therefore a breach of account metadata — not of any pedagogically or legally sensitive content. This is a deliberate architectural property and must be maintained as the product grows.

### Data sharing and privacy

P2P sharing via `.twkdb` file export is not routed through Testwerk servers. Teachers transfer files themselves (email, USB, network share). No Testwerk account or server is involved.

AI processing is opt-in, disclosed during onboarding, and covers only materials a teacher explicitly uploads for generation. Schools that prohibit cloud AI processing can use Testwerk fully without enabling AI features. Full DSGVO compliance documentation (AVV, privacy policy) will be added as a separate section before launch.

---

## Stability and Reliability

A test editor that loses data, produces corrupted PDFs, or crashes without warning is worse than no tool at all. Testwerk's target user is a teacher working the evening before an exam — the cost of a failure at that moment is high and the trust damage is permanent. Reliability is therefore a first-class architectural requirement, not a post-launch concern.

### Atomic file writes

The most catastrophic failure mode is a corrupted `.twk` file — the teacher's test is unrecoverable and the editor has destroyed their work. This happens when a write is interrupted midway (process crash, power loss, disk full) and the file is left in a partial state.

The fix is an atomic write pattern. Never write directly to the target file:

```typescript
// packages/editor/src/fileSystem.ts
async function saveTwk(path: string, data: Buffer): Promise<void> {
  const tempPath = `${path}.tmp`
  await fs.writeFile(tempPath, data)   // write to temp file first
  await fs.rename(tempPath, path)      // atomic rename — this cannot be partial
}
```

`fs.rename` on the same filesystem is atomic at the OS level — it either completes or doesn't happen. The original file is intact until the rename succeeds. If the process crashes during `writeFile`, the temp file is incomplete and the original is untouched.

### Auto-save and crash recovery

The editor auto-saves to a recovery file every 30 seconds. This is separate from the main `.twk` file and does not count as a manual save:

```typescript
// packages/editor/src/autoSave.ts
const AUTOSAVE_INTERVAL = 30_000
const RECOVERY_SUFFIX = '.recovery'

setInterval(() => {
  const state = store.getState().document
  if (state.isDirty) {
    saveToRecovery(currentFilePath + RECOVERY_SUFFIX, state)
  }
}, AUTOSAVE_INTERVAL)
```

On startup, if a recovery file exists alongside a `.twk` file, the app presents a recovery prompt: "Testwerk found unsaved changes from your last session. Restore them?" The teacher can restore or discard. The recovery file is deleted after a clean close.

### SQLite integrity

The task database uses SQLite in WAL (Write-Ahead Log) mode. WAL mode means reads never block writes and a crash during a write never corrupts the database — the incomplete transaction is simply not committed:

```typescript
// apps/desktop/src/main/database.ts
import Database from 'better-sqlite3'

const db = new Database(dbPath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')
db.pragma('synchronous = NORMAL') // faster than FULL, still crash-safe with WAL
```

All multi-step database operations are wrapped in explicit transactions. If any step fails, the entire operation rolls back:

```typescript
const insertTask = db.transaction((task: TaskBlock) => {
  const id = db.prepare('INSERT INTO tasks ...').run(task)
  db.prepare('INSERT INTO task_tags ...').run({ taskId: id, ...task.tags })
  // if this throws, the INSERT above is rolled back automatically
})
```

### Graceful degradation

Core editing must work regardless of the state of external services. The Anthropic API, Testwerk's auth server, and the internet itself are all external dependencies that can fail. The editor must never fail because of them.

The dependency failure matrix:

| External service | Failure mode | User experience |
|---|---|---|
| Anthropic API | Down or rate-limited | AI tab shows clear status indicator. All editing, saving, exporting unaffected. |
| Testwerk auth server | Unreachable | Existing sessions remain valid (token cached locally). Login/signup unavailable. |
| Internet connection | No network | Full editor works. AI tab shows "offline". Subscription validation falls back to locally cached status. |
| Puppeteer (PDF export) | Crash or timeout | Error message with retry option. Document is not affected. |

The AI tab's offline state is a first-class UI state, not an error state. It is displayed without alarm: "KI nicht verfügbar — keine Internetverbindung." No other UI element changes.

### Retry logic for external calls

Transient failures (network hiccup, brief API timeout) should be invisible to the teacher. All calls to the Anthropic API and Testwerk's own backend use exponential backoff retry:

```typescript
// packages/ai/src/relay.ts
async function callWithRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 500
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn()
    } catch (err) {
      if (attempt === maxAttempts) throw err
      const delay = baseDelayMs * 2 ** (attempt - 1) // 500ms, 1000ms, 2000ms
      await sleep(delay)
    }
  }
  throw new Error('unreachable')
}
```

Retry is appropriate for network errors and 5xx responses. It is not appropriate for 4xx errors (bad request, quota exceeded, unauthorized) — these should fail immediately and surface a clear message.

### Electron auto-update strategy

A broken auto-update that deploys to every teacher's machine simultaneously is the highest-severity failure mode for a desktop app. Testwerk uses a staged rollout:

1. A new version is uploaded to the release server but marked as `staged: true`
2. 5% of users receive the update in the first 24 hours
3. If no elevated error rate is detected, the rollout expands to 50%, then 100%
4. A rollback mechanism exists: the release server can serve the previous version to any client that reports errors

Electron's auto-updater (via `electron-updater`) checks for updates on launch and again every 4 hours. Updates download silently in the background and are applied on the next launch — never forced mid-session. The teacher is shown a notification: "An update is ready. It will be applied next time you open Testwerk."

The update binary is signed (same code-signing certificate as the app) and its checksum is verified before applying. An unsigned or tampered update is rejected.

### Testing strategy

Stability cannot be asserted — it must be measured. The test pyramid for Testwerk:

**Unit tests** (Jest) — fast, isolated, run on every commit. Target: document-model type validation, grading key calculation, point summation logic, file format serialization/deserialization. These are the functions where a silent bug has the highest consequence (wrong grade calculation, corrupted file on round-trip).

**Integration tests** (Jest + better-sqlite3 in-memory) — test the database layer end-to-end: insert a task, retrieve it, verify it round-trips correctly. Test the `.twk` save/load cycle: build a document in memory, serialize it, deserialize it, assert structural equality.

**E2E tests** (Playwright) — test critical user paths in the actual running app. The minimum viable E2E suite covers: create a test → add a TaskBlock → set points → export to PDF → verify PDF is non-empty. This path exercises the editor, the document model, Puppeteer, and the file system in one sequence.

E2E tests run in CI on every PR to `develop`. They do not run on every commit — they are slow and that is acceptable.

**What is not tested:** UI pixel accuracy, exact PDF layout, AI output quality. These are tested manually during development.

### Error tracking and monitoring

Sentry is integrated in both the Electron main process and the renderer. Errors are captured with context (OS version, app version, which operation failed) but never with file content — teacher documents are never sent to Sentry.

```typescript
// apps/desktop/src/main/index.ts
import * as Sentry from '@sentry/electron'

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  beforeSend(event) {
    // strip any file content from breadcrumbs
    delete event.extra?.documentContent
    return event
  }
})
```

The web version's AI relay has uptime monitoring (via UptimeRobot or similar) that alerts within 1 minute of a service outage. API cost monitoring alerts if daily Anthropic spend exceeds 150% of the rolling average — this catches runaway usage or a leaked key before it becomes a large bill.

### File format versioning

The `.twk` format carries a version field. When the document model changes, the version increments and a migration function runs on open:

```typescript
// packages/document-model/src/migrate.ts
const MIGRATIONS: Record<number, (doc: unknown) => unknown> = {
  2: migrateV1toV2,
  3: migrateV2toV3,
}

export function migrateDocument(doc: TestwerkDocument): TestwerkDocument {
  let current = doc
  while (current.version < CURRENT_VERSION) {
    const migrate = MIGRATIONS[current.version + 1]
    if (!migrate) throw new Error(`No migration from v${current.version}`)
    current = migrate(current) as TestwerkDocument
  }
  return current
}
```

A teacher's file from version 1 opens correctly in version 3. No teacher ever sees a "file format not supported" error. Migration functions are tested explicitly — a test fixture for each old version is kept in the test suite permanently.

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

Schau dir auch die Project structure an damit du weißt wo in etwa was liegt.

### Prerequisites 

Was du brauchst (Prerequisites)
Bevor du anfangen kannst, müssen diese Programme auf deinem PC installiert sein. Falls du nicht weißt wie, frag einfach Gemini — gib ihm den Namen des Programms und dein Betriebssystem, er führt dich Schritt für Schritt durch die Installation.
ProgrammWofürNode.js v20+ (LTS)Führt den JavaScript-Code ausnpm v10+Installiert Pakete/Abhängigkeiten (kommt mit Node)GitVersionskontrolle — synchronisiert deinen Code mit GitHubKI mit DateizugriffZum Schreiben und Erklären von Code
Welche KI nutzen? Du hast drei Optionen:

Antigravity + Codex-Extension — was ich nutze (mit Codex statt Claude)
Codex Desktop — funktioniert auch direkt
Claude Code / Gemini — Claude Code kostet Geld; Gemini Free ist sehr limitiert (~2 Messages). Codex hat im Free Tier gute Limits, sogar mit GPT-5.4 — hab ich auch für Blender genutzt.


Ersteinrichtung
Das musst du einmalig machen: das Repository auf deinen PC klonen (= lokal speichern). Öffne dein Terminal und führe diese drei Befehle nacheinander aus:

```bash
git clone https://github.com/32r7ue/Testwerk.git
cd Testwerk
npm install
```

Was passiert da:

git clone — lädt das gesamte Projekt von GitHub herunter
cd Testwerk — wechselt in den Projektordner
npm install — installiert alle Pakete die das Projekt braucht


Falls etwas nicht funktioniert: Terminal-Output kopieren, Gemini fragen.

📺 GitHub-Grundlagen als Video: https://www.youtube.com/watch?v=a9u2yZvsqHA (nur den ersten Teil schauen — Installation überspringen)

Entwicklung starten
Das brauchst du erstmal noch nicht — für später aber wichtig:

```bash
npm run dev          # start all dev servers
npm run build        # build all packages
npm run test         # run tests
```

Das erste Mal im Codebase
Die wichtigste Datei zum Verstehen ist:
packages/document-model/src/index.ts
Diese Datei definiert das gesamte TypeScript-Typsystem für das .twk-Dateiformat. Alle anderen Pakete importieren von hier. Du musst hier nichts ändern — aber wenn du verstehst, was hier steht, verstehst du das Produkt.

## Branching and Contribution Guidelines (GitHub)

Das Grundprinzip
Stell dir GitHub wie eine Cloud-Backup-Lösung für Code vor, bei der jede gespeicherte Version (= Commit) einen beschreibenden Namen hat und du jederzeit zu einer älteren Version zurückspringen kannst.
Das Testwerk-Repository hat zwei Hauptbranches:

```
main          → stable, always working, what users download
  └── develop → integration branch, all features merge here first
        ├── feature/block-editor
        ├── feature/pdf-export
        └── fix/answer-field-collapse
```

Du arbeitest fast immer in develop. Für jede größere neue Funktion erstellst du einen eigenen Feature-Branch aus develop, und mergst ihn danach wieder rein (per Pull Request — ich muss dann zustimmen). Kleine Sachen wie README-Änderungen kannst du direkt in develop committen.

develop ist als Default-Branch gesetzt — du musst nichts umstellen, lass es einfach so wie es ist.


### Daily workflow

-> diese commands musst du basically dauernd ausführen wenn du das alle code änderungen über das terminal commitest. Frag gemini wie etwas genau funktioniert/welche commands du benutzen kannst... Entweder du nutzt den Terminal dafür (universell) oder du nutzt die funktionen der ide, bei antigravity gibt es links den source control tab, dort geht basically dasselbe. Für antigravity schau bei Commit Message/Branch naming Convention.

```bash
# Always start from develop -> du holst dir quasi die aktuellste version aus der cloud (github) mit der du weitercodest.
git checkout develop
git pull

# Create a feature branch
git checkout -b feature/your-feature

# Code, commit often
git commit -m "feat: describe what you did"

# Push and open PR → develop
git push origin feature/your-feature
```

### Commit Message/Branch naming Convention

Jeder Commit bekommt eine kurze Beschreibung mit einem Typ-Präfix, damit man in der History sofort sieht was eine Änderung gemacht hat.

```
feat:     new feature
fix:      bug fix
docs:     documentation only
refactor: code restructure, no behavior change
chore:    maintenance (dependencies, config)
test:     adding tests
```
Beispiel:
bashgit commit -m "docs: getting started Abschnitt überarbeitet"
git commit -m "feat: TaskBlock Drag-and-Drop implementiert"

Wichtig: Schreib Commit Messages selbst von Hand — nicht von einer KI generieren lassen. Du musst wissen was du commitest.

Beim erstellen einer neuen Branch benennt man sie ähnlich wie pull requests. (eine branch ist quasi eine abgetrennte version des codes wo do ein neues feature einbauen kannst und commits erstellt werden. nachdem das feature vollständig getestet ist wird der code wieder mit develop gemerged (pull request) und committements werden bei develop angezeigt.)

```
feature/     → neues Feature
fix/         → Bug fix
docs/        → nur Dokumentation
chore/       → Wartung
```

Ein name für eine branch könnte zum beispiel so aussehen: feature/pdf-export für web version
Wenn du ein neues feature implementieren willst gehst du eig immer so vor (im source control tab in antigravity ohne terminal commands):

````
1. pull (hole dir die aktuellste version von github auf deinen PC)
2. check if you are in develop with checkout to...
3.create and name a new branch with the naming convention above
4. schreibe deinen cod
5. wenn du einen Teil des features fertig hast/änderungen vornimmst commitest (commitement naming convention) du und pusht. Das wiederholst du solange bis das feature fertig ist. Note: beim ersten commit in einer neuen branch musst du die branch zu github publishen damit es weiß das sie existiert. (wird automatisch als warnung angezeigt)
6. wenn das gesamte feature fertig ist erstellst du in github einen Pull request to merge into develop. (create pull request -> merge pull request) after, delete the finished and merged branch
7. Wenn alles gemergest ist kannst du über antigravity checkout to... -> develop zurückgehen. 
8. pull (damit du die neusten changes bekommst)
9. zuletzt löschst du die branch auch noch lokal da sie vorher nur in github (online) gelöscht wurde.  Source control-> branch -> delete branch...
````


### Rules
(Für später relevant)
- Never commit directly to `main`
- Never commit code you don't understand
- (Always run `npm run lint` before committing)
- (Always read `git diff --staged` before committing)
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