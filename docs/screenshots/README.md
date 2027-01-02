# KEBABASE Screenshot Capture Guide

No fabricated mockups are committed as product screenshots. Capture **6 real screenshots** from the running Windows desktop application (`npm run tauri dev` or the release binary) and save them directly in this folder.

## Recommended Capture Spec
- **Window size:** `1280 × 800` (100% or 125% Windows scaling)
- **Format:** PNG (lossless)
- **Privacy rule:** Use sample/demo folders or redact personal usernames before committing screenshots publicly.
- **Framing:** Keep the native dark desktop window frame consistent across all 6 shots (or cleanly crop strictly to the client area for all 6).

## Required Files

| File | Screen | Recommended State |
|---|---|---|
| `dashboard.png` | `01 / Dashboard` | After a `WSearch` check and a sample audit (showing real counts and activity) |
| `folder-audit.png` | `02 / Folder Audit` | Completed multi-folder audit showing root summaries and coverage badges |
| `windows-search.png` | `03 / Windows Search` | Live `WSearch` service status + `CrawlScopeManager` rule distribution ring |
| `investigation.png` | `04 / Investigation` | Completed direct disk vs `SystemIndex` comparison with `ComparisonSpectrum` bar |
| `recommendations.png` | `05 / Recommendations` | Cards showing `Verified` / `Inferred` evidence and suggested next steps |
| `reports.png` | `06 / Reports` | Preview table showing separate timestamps and `%USERPROFILE%` redaction toggle ON |
