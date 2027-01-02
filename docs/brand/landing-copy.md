# KEBABASE — Landing Page Copy & Brand System (`kebabase.pages.dev`)

Reusable copy and visual tokens prepared for a future **KEBABASE** website. *(Not deployed.)*

---

## Brand Identity
- **Wordmark:** `KEBABASE` (uppercase, geometric sans, `+0.14em`–`+0.18em` tracking)
- **Product Name:** `KebaBase` (title case in prose & UI)
- **Tagline:** **See clearly. Verify confidently.**
- **One-line pitch:** Local-first Windows Search diagnostics that explain why files go missing from search — with verified evidence, never guesses.
- **Symbol:** Split-aperture `"O"` ring framing a centered verification prism diamond (`docs/assets/kebabase-mark.svg`, `docs/assets/kebabase-mark.png`). Recognizable from `16×16` favicon to `512×512` app icon.

## Colour Tokens
| Token | Hex | Role |
|---|---|---|
| Obsidian | `#070910` | Primary canvas |
| Charcoal | `#0D1220` | Elevated panels & cards |
| Hairline Border | `rgba(255,255,255,0.12)` | Dividers & card edges |
| Primary Text | `#FFFFFF` | Display headings |
| Secondary Text | `#A6B4CB` | Body copy |
| Electric Blue | `#3987FF` | Primary actions & filesystem source |
| Cyan | `#43E6DC` | Technical highlights & verified optics |
| Violet | `#A78BFA` | Secondary accents & Windows Search source |
| Mint | `#48D597` | Verified / healthy / in-both states |
| Amber | `#FFD166` | Inferred / attention / exclusion rules |
| Rose | `#FF5268` | Errors / inaccessible locations |

## Suggested Website Sections (`kebabase.pages.dev`)
1. **Hero:** `KEBABASE` wordmark, *“See clearly. Verify confidently.”*, primary CTA (*Download for Windows x64*), secondary CTA (*View Source on GitHub*).
2. **Problem vs. Solution:** Pair `docs/assets/kebabase-problem-vs-solution.svg` with concise copy explaining why Windows Search misses files without assuming index corruption.
3. **Interactive Product Tour:** Showcase the 6 real screenshots (`docs/screenshots/*.png`) framed in dark desktop windows.
4. **How It Works:** Embed `docs/assets/kebabase-how-it-works.svg` and explain **Verified**, **Inferred**, and **Unavailable** evidence labels.
5. **Architecture & Privacy:** Embed `docs/assets/kebabase-architecture.svg`; highlight local-first execution, zero telemetry, read-only diagnostics, strict CSP, and `%USERPROFILE%` export redaction.
6. **Footer:** Link to `https://github.com/darkvex-x/KEBABASE`, releases, and known limitations.
