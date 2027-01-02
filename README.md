<p align="center">
  <img src="docs/assets/kebabase-hero.svg" alt="KEBABASE — See clearly. Verify confidently." width="100%" />
</p>

<h3 align="center">Stop guessing why Windows Search can't find your files.</h3>

<p align="center">
  <strong>KebaBase</strong> is a lightweight, read-only Windows desktop diagnostic app that compares what’s actually on your disk against what Windows Search exposes — then tells you <em>why</em> they disagree.
</p>

<p align="center">
  <a href="https://github.com/darkvex-x/KebaBase/releases"><strong>⬇ Download for Windows</strong></a>
  &nbsp;&nbsp;•&nbsp;&nbsp;
  <a href="#why-download-kebabase">Why KebaBase</a>
  &nbsp;&nbsp;•&nbsp;&nbsp;
  <a href="#what-you-get">Features</a>
  &nbsp;&nbsp;•&nbsp;&nbsp;
  <a href="#how-it-works">How It Works</a>
  &nbsp;&nbsp;•&nbsp;&nbsp;
  <a href="#privacy--safety">Privacy</a>
  &nbsp;&nbsp;•&nbsp;&nbsp;
  <a href="#build-from-source">Build from Source</a>
</p>

<table align="center">
  <tr>
    <td align="center"><strong>100% Local-First</strong><br /><sub>Zero telemetry or uploads</sub></td>
    <td align="center"><strong>Read-Only by Design</strong><br /><sub>Never modifies system settings</sub></td>
    <td align="center"><strong>No Admin Needed</strong><br /><sub>Standard user folder audits</sub></td>
    <td align="center"><strong>Native Windows App</strong><br /><sub>Rust + Tauri 2 (no Python)</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/kebabase-divider.svg" alt="" width="100%" />
</p>

## Why Download KebaBase?

You know the file is right there on your drive. You type its exact name into Windows Search — and nothing comes back.

Instead of blindly clicking **"Rebuild Index"** and waiting hours, KebaBase lets you **pinpoint the actual reason in seconds**:

- **Is the folder even covered?** Inspects real Windows `CrawlScopeManager` include and exclude rules (including Windows 11 volume-GUID-prefixed URLs).
- **Is Windows Search running properly?** Reads the live `WSearch` service state and startup configuration directly via the Win32 Service Control Manager.
- **Are permissions blocking discovery?** Safely enumerates folders and flags exact OS permission or missing-path errors.
- **Is it a real mismatch?** Compares direct filesystem results side-by-side against `SystemIndex` so you can see exactly what is **Only on Disk**, **In Both**, or **Only in Windows Search**.

<p align="center">
  <img src="docs/assets/kebabase-problem-vs-solution.svg" alt="Without diagnostics vs with KEBABASE" width="100%" />
</p>

> **What KebaBase is NOT:** It is not a replacement file search engine and it will never promise a magic "fix everything" button. It is a **truthful, read-only diagnostic instrument** built to show you what Windows can actually prove.

<p align="center">
  <img src="docs/assets/kebabase-divider.svg" alt="" width="100%" />
</p>

## What You Get

<p align="center">
  <img src="docs/assets/kebabase-capabilities.svg" alt="KEBABASE three-pillar capabilities: Audit, Diagnose, Verify" width="100%" />
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 · Instant Health Dashboard</h3>
      <p>Zero fake stats. Starts with an honest empty state and updates live with your <code>WSearch</code> status, audited folder/file counts, confirmed inaccessible locations, actionable findings, and session timeline.</p>
    </td>
    <td width="50%" valign="top">
      <h3>02 · Safe Folder Auditing</h3>
      <p>Pick one or multiple folders using the native Windows dialog. Scans off the UI thread with live progress, instant cancellation, reparse-point loop protection, exact OS error codes (up to 500 entries), and inferred scope coverage.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 · Windows Search Diagnostics</h3>
      <p>Reads live <code>WSearch</code> service state and start type via Win32 SCM, inspects readable <code>WorkingSetRules</code> in the registry, decodes volume-GUID paths, and applies depth-aware wildcard precedence.</p>
    </td>
    <td width="50%" valign="top">
      <h3>04 · Side-by-Side Investigation</h3>
      <p>Run a name query directly against the filesystem (files &amp; folders, case-insensitive) and compare it against Windows Search <code>SystemIndex</code> via <code>Search.CollatorDSO</code>. Easily filter <strong>Only in Filesystem</strong>, <strong>In Both</strong>, and <strong>Only in Windows Search</strong>.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>05 · Actionable Recommendations</h3>
      <p>Translates confirmed findings into plain-English next steps tied to their evidence level. KebaBase never alters your registry, permissions, or Windows Search settings behind your back.</p>
    </td>
    <td width="50%" valign="top">
      <h3>06 · Shareable Redacted Reports</h3>
      <p>Export clean JSON snapshots with separate operation timestamps (<code>audit.completed_at</code>, <code>windows_search.checked_at</code>, <code>comparison.investigated_at</code>) and one-click <code>%USERPROFILE%</code> redaction covering <code>\</code>, <code>/</code>, <code>%20</code>, and volume-GUID URLs.</p>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/kebabase-divider.svg" alt="" width="100%" />
</p>

## Download & Install (Windows x64)

### Option 1 — Download the Installer

1. Open the [**GitHub Releases page**](https://github.com/darkvex-x/KebaBase/releases).
2. Download the Windows x64 setup executable.
3. Run the installer and launch the app — **no Python, Node, or extra runtimes needed** (uses the built-in Windows WebView2 Runtime).
4. Choose your folders, click **Run Folder Audit**, and see what Windows Search is actually doing.

> **Latest release:** **`KebaBase v0.2.0`** (`KebaBase_0.2.0_x64-setup.exe`). The earlier [`v0.1.0`](https://github.com/darkvex-x/KebaBase/releases/tag/v0.1.0) release (`FindProof_0.1.0_x64-setup.exe`) is preserved for history under the project's original name.

### System Requirements

| Requirement | Details |
|---|---|
| **OS** | Windows 11 (primary target) or Windows 10 (x64) |
| **Runtime** | Microsoft Edge WebView2 Runtime (preinstalled on Windows 11) |
| **Privileges** | Standard user account (administrator access **not** required for ordinary audits) |
| **Internet** | Not required — works completely offline |

<p align="center">
  <img src="docs/assets/kebabase-divider.svg" alt="" width="100%" />
</p>

## How It Works

<p align="center">
  <img src="docs/assets/kebabase-how-it-works.svg" alt="Direct filesystem discovery versus Windows Search SystemIndex comparison flow" width="100%" />
</p>

Every finding inside KebaBase is strictly labeled so you always know how strong the evidence is:

| Label | What It Means |
|---|---|
| **Verified** | Directly observed from Win32 SCM, readable registry keys, or filesystem metadata (`symlink_metadata`). |
| **Inferred** | Derived from scope rules or comparison results — never overstated as proof that an entire folder is indexed or broken. |
| **Unavailable** | Could not be inspected due to permissions, system policy, or API availability. |

<p align="center">
  <img src="docs/assets/kebabase-divider.svg" alt="" width="100%" />
</p>

## Privacy & Safety

Your filenames and paths never leave your computer.

- **Zero network activity:** No telemetry, analytics, accounts, cloud sync, or crash uploads.
- **Strictly read-only:** Never modifies, moves, or deletes user files, ACLs, or Windows Search settings.
- **Locked-down Tauri shell:** Enforces `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:` with only `core:default`, `dialog:allow-open`, and `dialog:allow-save` capabilities.
- **Honest redaction warning:** Optional export redaction replaces only the current account’s `USERPROFILE` prefix. It is **not** a universal anonymization tool — paths for other users, secondary drives, or usernames inside filenames may still remain. Review any exported JSON before sharing it publicly.

<p align="center">
  <img src="docs/assets/kebabase-divider.svg" alt="" width="100%" />
</p>

## Product Screenshots

No fabricated mockups are committed as screenshots. Real PNG captures from the running Windows app follow the framing guide in [`docs/screenshots/README.md`](docs/screenshots/README.md):

| Screen | Capture Path | Status |
|---|---|---|
| `01` Dashboard | `docs/screenshots/dashboard.png` | Pending capture |
| `02` Folder Audit | `docs/screenshots/folder-audit.png` | Pending capture |
| `03` Windows Search | `docs/screenshots/windows-search.png` | Pending capture |
| `04` Investigation | `docs/screenshots/investigation.png` | Pending capture |
| `05` Recommendations | `docs/screenshots/recommendations.png` | Pending capture |
| `06` Reports | `docs/screenshots/reports.png` | Pending capture |

<p align="center">
  <img src="docs/assets/kebabase-divider.svg" alt="" width="100%" />
</p>

## Architecture

<p align="center">
  <img src="docs/assets/kebabase-architecture.svg" alt="KEBABASE technical architecture diagram" width="100%" />
</p>

- **Rust Diagnostic Engine (`src-tauri/src/diagnostics/`):**
  - `audit.rs` — safe filesystem enumeration, throttled progress events, cancellation (`AtomicBool`), and case-insensitive file/folder matching
  - `windows_search.rs` — Win32 `WSearch` SCM queries (`OpenSCManagerW`, `OpenServiceW`, `QueryServiceStatusEx`, `QueryServiceConfigW`), `CrawlScopeManager` registry reader, volume-GUID URL decoding, and segment-depth wildcard matching
  - `comparison.rs` — normalized set diffing, `Search.CollatorDSO` OLE DB helper, scope-boundary validation, and on-disk state verification
  - `recommendations.rs` — evidence-backed, non-destructive guidance
  - `report.rs` — JSON snapshot builder, `redact_report_paths()`, and safe local export writer
- **Tauri 2 IPC Shell (`src-tauri/src/commands.rs`):** Typed async commands keeping all filesystem and Windows API calls off the UI thread.
- **React 19 Frontend (`src/`):** TypeScript, Vite, Phosphor Icons (`@phosphor-icons/react`), and locally bundled `Space Grotesk`, `Plus Jakarta Sans`, and `JetBrains Mono` fonts (`@fontsource`) — zero external CDN calls.

<p align="center">
  <img src="docs/assets/kebabase-divider.svg" alt="" width="100%" />
</p>

## Build from Source

Prerequisites: Windows 10 or Windows 11 (x64), [Node.js 20+](https://nodejs.org/), [Rust (`x86_64-pc-windows-msvc`)](https://rustup.rs/), and Microsoft Edge WebView2 Runtime.

```powershell
git clone https://github.com/darkvex-x/KebaBase.git
cd KebaBase

# Install dependencies and verify the frontend
npm install
npm test
npm run build

# Run Rust unit tests & live Windows 11 QA suite
Set-Location .\src-tauri
cargo test --lib
cargo test --test qa_validation -- --nocapture

# Launch in dev mode or build the Windows NSIS installer
Set-Location ..
npm run tauri dev
npm run tauri build
```

## Verification & Test Results

Last verified locally on Windows 11:

| Suite | Command | Result |
|---|---|---|
| Frontend unit tests | `npm test` (`vitest run`) | **1/1 file passed · 2/2 tests passed** |
| TypeScript & Vite build | `npm run build` (`tsc --noEmit && vite build`) | **0 errors · 4,603 modules** |
| Rust unit tests | `cargo test --lib` | **19 passed · 0 failed** |
| Live Windows 11 QA | `cargo test --test qa_validation -- --nocapture` | **2 passed · 0 failed** |

*(No stars, user counts, performance benchmarks, security certifications, or trademark/domain clearances are claimed.)*

## Known Limitations

- Matching an include rule in `CrawlScopeManager` does **not** guarantee every file or subfolder inside it is indexed.
- Live Windows Search catalog health (corruption, crawl backlog, or indexer backoff) is not directly exposed without elevated or undocumented APIs.
- Reading `WorkingSetRules` or querying `Search.CollatorDSO` may be restricted by system policy or permissions; KebaBase reports unavailable states honestly.
- `Search.CollatorDSO` runs via a hidden `powershell.exe` `System.Data.OleDb` helper (200-result cap, 10-second SQL `CommandTimeout`). A Rust-side hard process kill timeout is planned.
- Direct filesystem audits skip symlinks, junctions, and reparse points to prevent loops and cross-volume traversal.
- Displayed inaccessible entries are capped at 500 items per audit (with overflow noted in `errors`).
- Audit and comparison history lives in memory for the current session only.

## Roadmap

- [ ] Direct in-process Rust COM (`ISearchQueryHelper`) query support to reduce reliance on the PowerShell OLE DB helper.
- [ ] Hard Rust-side timeout for external query execution.
- [ ] KebaBase-branded installer published to GitHub Releases.
- [ ] Real application screenshots under `docs/screenshots/`.
- [ ] GitHub Actions CI workflow running frontend tests, TypeScript checks, Vite build, and Rust unit tests.

## Contributing & Brand Assets

Issues and pull requests are welcome once a project license is chosen. When reporting a Windows Search discrepancy, please include:
1. Your Windows version/build.
2. Whether `WSearch` was running.
3. A **redacted** KebaBase JSON report (with `%USERPROFILE%` redaction enabled and reviewed).

Reusable brand assets and landing-page copy live in [`docs/assets/`](docs/assets/) and [`docs/brand/landing-copy.md`](docs/brand/landing-copy.md).

## License & Status

**Status:** Active Windows-focused release (`0.2.0`) in [`darkvex-x/KebaBase`](https://github.com/darkvex-x/KebaBase). No `LICENSE` file has been added yet pending explicit selection.

---

<p align="center">
  <a href="https://github.com/darkvex-x/KebaBase/releases"><strong>⬇ Download KebaBase for Windows</strong></a>
  &nbsp;&nbsp;•&nbsp;&nbsp;
  <strong>See clearly. Verify confidently.</strong>
</p>
