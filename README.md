# FindProof

**Windows Search Diagnostics for Windows Desktop**

> *"Don't just search for files. Understand why your search misses them."*

FindProof is a local-first Windows desktop application that helps users diagnose why files or folders are missing from Windows Search results. It inspects the `WSearch` service, reads available `CrawlScopeManager` indexing scope rules, audits selected folders for accessibility issues, and compares direct filesystem discovery against Windows Search `SystemIndex` results.

FindProof is a **diagnostic tool** — it is **not** a replacement file search engine.

---

## Problem Statement

When a file exists on disk but does not appear in Windows Search, users are often left guessing why. Common causes include:

- The `WSearch` indexing service is stopped, paused, or disabled.
- The folder falls outside configured Windows Search include rules or matches an exclude rule.
- Access permissions block enumeration of a directory or subfolder.
- Symlinks, junctions, or reparse points prevent traversal.
- Files were recently moved, renamed, deleted, or have not yet been crawled by the indexer.
- Differences in search query semantics or stale index entries cause mismatched results.

FindProof gathers observable evidence for each of these factors locally without modifying Windows settings.

---

## Features

- **Dashboard:** Displays an honest empty state before diagnostics run. After checks or audits complete, displays live `WSearch` service status, audit status, folders inspected, files discovered, confirmed inaccessible locations, actionable findings, and recent session activity.
- **Folder Audit:** Select single or multiple folders using the native Windows folder dialog. Runs safe, non-destructive enumeration on a background thread with live progress events, cancellation support, reparse-point loop protection, permission/OS error tracking (capped at 500 displayed entries), and inferred scope-rule coverage.
- **Windows Search Service Diagnostics:** Queries the live `WSearch` service state and startup type via the Win32 Service Control Manager (`OpenSCManagerW`, `OpenServiceW`, `QueryServiceStatusEx`, `QueryServiceConfigW`).
- **CrawlScopeManager Scope-Rule Inspection:** Reads available `file://` include/exclude rules from `HKLM\SOFTWARE\Microsoft\Windows Search\CrawlScopeManager\Windows\SystemIndex\WorkingSetRules`, decodes Windows 11 volume-GUID-prefixed URLs (including `*` wildcard segment rules), and evaluates coverage with depth-aware precedence.
- **Search Investigation:** Compares direct filesystem name matching (files and folders, case-insensitive) against Windows Search `SystemIndex` results via `Search.CollatorDSO` when available. Displays separate summary counts for Direct Filesystem, Windows Search, Only in Filesystem, In Both, and Only in Windows Search, auto-selects the first non-empty diff tab, and lets users add, individually remove, or clear scoped folders.
- **Diagnostic Recommendations:** Generates understandable, non-destructive guidance derived strictly from confirmed or inferred findings. Never alters Windows configuration automatically.
- **JSON Report Export:** Exports structured local JSON diagnostic reports containing audit metadata, inspected locations, Windows Search diagnostics, optional comparison results, recommendations, and limitations. Clearly labels independent timestamps (`audit.completed_at`, `windows_search.checked_at`, `comparison.investigated_at`) as separate operations.
- **Personal Profile Path Redaction:** Optional export setting replaces the current account's `USERPROFILE` prefix (including backslash, slash, `%20`-encoded space, and volume-GUID-prefixed `raw_url` forms) with `%USERPROFILE%` for shareable or sample reports.
- **Evidence Classifications:** Findings are explicitly labeled as:
  - **Verified** — directly observed via Win32 APIs, registry reads, or filesystem metadata.
  - **Inferred** — reasoned from configuration rules or indirect comparison (not proof of indexing failure or completion).
  - **Unavailable** — could not be checked due to permissions, platform, or API availability.

---

## Technical Architecture

| Layer | Technology |
|---|---|
| Desktop shell | Tauri 2 |
| Frontend | React 19, TypeScript, Vite, Lucide icons |
| Backend engine | Rust |
| Windows APIs | `windows-sys` (Service Control Manager & Registry) |
| Index comparison | Windows Search OLE DB provider (`Search.CollatorDSO`) via hidden built-in PowerShell `System.Data.OleDb` |
| Native dialogs | `@tauri-apps/plugin-dialog` |

### Project Structure

- `src/` — React 19 UI
  - `src/App.tsx` — Application shell, navigation state, and command coordination
  - `src/lib/brand.ts` — Centralized product name and version constant
  - `src/lib/api.ts` — Typed Tauri command and event wrappers
  - `src/lib/format.ts` — Display formatters and status labels
  - `src/types/diagnostics.ts` — TypeScript interfaces mirroring Rust serde models
  - `src/components/Badges.tsx` — Verification, audit, service, coverage, and severity badges
  - `src/pages/` — `DashboardPage`, `FolderAuditPage`, `WindowsSearchPage`, `InvestigationPage`, `RecommendationsPage`, `ReportsPage`
- `src-tauri/src/` — Rust diagnostic engine
  - `commands.rs` — Async non-blocking Tauri command handlers and in-memory session state
  - `models.rs` — Structured serde data models
  - `diagnostics/audit.rs` — Safe filesystem enumeration, progress events, cancellation, and query scanning
  - `diagnostics/windows_search.rs` — `WSearch` SCM inspection, `CrawlScopeManager` registry reader, URL decoding, and coverage evaluation
  - `diagnostics/comparison.rs` — Direct filesystem vs `SystemIndex` comparison and disk-state verification
  - `diagnostics/recommendations.rs` — Evidence-backed, non-destructive recommendations
  - `diagnostics/report.rs` — JSON report builder, path redaction, and safe file writer
- `src-tauri/tests/qa_validation.rs` — Live Windows integration tests

---

## Privacy & Safety

Verified properties based on the current implementation:

- **Local-first operation:** All diagnostics execute locally on the machine. The app contains no telemetry, analytics, cloud accounts, or external upload logic.
- **Strict Content Security Policy & capabilities:** `tauri.conf.json` restricts CSP to `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`. `src-tauri/capabilities/default.json` grants only `core:default`, `dialog:allow-open`, and `dialog:allow-save`.
- **Read-only diagnostics:** Folder audits, service queries, registry reads, and `SystemIndex` queries do not modify, move, or delete user files, permissions, or Windows Search settings.
- **No admin required for normal audits:** Standard user permissions are used; inaccessible locations are reported rather than bypassed.
- **Redaction scope caveat:** Profile-path redaction replaces only the current account's `USERPROFILE` prefix (case-insensitively, including slash, `%20`, and volume-GUID `raw_url` forms). It is **not** a universal anonymization system — paths for other user accounts, non-profile drives, or bare usernames embedded inside filenames are not automatically removed. Always review a JSON report before sharing it publicly.

---

## Installation (Windows)

A Windows x64 NSIS installer (`FindProof_0.1.0_x64-setup.exe`) will be published as a GitHub Release asset for version `0.1.0`.

1. Download `FindProof_0.1.0_x64-setup.exe` from the release assets.
2. Run the installer and follow the setup prompts.
3. Launch **FindProof** from the Start Menu or desktop shortcut.

Prerequisites: Windows 10 or Windows 11 (Windows 11 is the primary target) and Microsoft Edge WebView2 Runtime (preinstalled on Windows 11).

---

## Development

### Prerequisites

- Windows 10/11 (primary target: Windows 11)
- Node.js 20+ and npm
- Rust (`x86_64-pc-windows-msvc`) with Cargo
- Microsoft Edge WebView2 Runtime

### Commands (PowerShell)

```powershell
npm install
npm test
npm run build

Set-Location .\src-tauri
cargo test --lib
cargo test --test qa_validation -- --nocapture

Set-Location ..
npm run tauri dev
npm run tauri build
```

---

## Verification Status

Automated checks verified on Windows 11:

- **Frontend unit tests (`npm test`):** `vitest run` — 1 file passed, 2 tests passed.
- **TypeScript & Vite production build (`npm run build`):** `tsc --noEmit && vite build` — 0 errors.
- **Rust unit tests (`cargo test --lib`):** 19 passed, 0 failed, 0 warnings (covering root normalization, nested audits, cancellation, missing-root errors, file/folder query matching, URL decoding, wildcard rule precedence, deduplication, disk-state explanations, recommendations, and profile-path redaction including `raw_url` with spaces and volume GUIDs).
- **Live Windows 11 integration tests (`cargo test --test qa_validation -- --nocapture`):** 2 passed, 0 failed (verifying real `WSearch` status, `WorkingSetRules` decoding, `Start Menu` and `Users` coverage, folder audits, JSON report export, and live `Search.CollatorDSO` comparison).
- **Release build & NSIS installer (`npm run tauri build`):** Builds `findproof.exe` and `FindProof_0.1.0_x64-setup.exe` cleanly with 0 errors and 0 warnings.

---

## Known Limitations

- Matching an include rule in `CrawlScopeManager` does **not** guarantee every subfolder or file is completely indexed.
- Live Windows Search catalog health (corruption, crawl backlog, or indexer backoff) is not directly exposed without elevated or undocumented APIs.
- Reading `WorkingSetRules` or querying `Search.CollatorDSO` may be restricted depending on system policy or user permissions; FindProof reports unavailable states honestly instead of fabricating results.
- `Search.CollatorDSO` queries run via a hidden `powershell.exe` `System.Data.OleDb` helper (200-result cap, 10-second SQL `CommandTimeout`). There is not yet a Rust-side process kill timeout if PowerShell itself hangs during startup.
- Direct filesystem audits intentionally skip symlinks, junctions, and reparse points to prevent infinite loops and cross-volume traversal.
- Displayed inaccessible entries are capped at 500 items per audit (with overflow noted in `errors`).
- Audit and comparison history is stored in memory for the current session only.

---

## Project Status

**Version `0.1.0`** — early Windows-focused release. Prepared for publication under GitHub account `darkvex-x`. No license file has been added yet pending explicit selection.
