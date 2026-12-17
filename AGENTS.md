# AGENTS.md — Notchiey Workspace Guide

> Read this first in every session. It keeps architecture context compact, prevents repeated exploration, and regulates token usage.

## 1. Project Identity
- **App:** Notchiey (`com.notchiey.app`, MIT License, Author: **ILHAM FAROOQUE**)
- **Stack:** Rust + **Tauri v2** (`src-tauri/`) with **vanilla ES-module HTML/CSS/JS** (`src/`, zero bundler — served directly via `frontendDist: "../src"` with `withGlobalTauri: true`).
- **Website:** Static Showcase site in `Notchiey website/` (deployed separately on Vercel).
- **Important:** Do **not** assume Vite, React, Next.js, or Tailwind exist in this repository. Only `src/`, `src-tauri/`, and `Notchiey website/` are present.

## 2. Token & Context Regulation Rules (Mandatory)
Follow these rules strictly to avoid wasting tokens and rate limits:
1. **Locate before reading:** Use PowerShell `Select-String -Path ... -Pattern ...` to find line numbers instead of reading whole files.
2. **Read narrow slices only:** `lib.rs`, `poller.rs`, `notch/main.js`, and `shared/i18n.js` are large. Read 50–150 lines around the target symbol (`StartLine`/`EndLine`).
3. **Never re-read unchanged files:** Rely on your session observations; do not re-inspect files you already read or wrote unless they changed.
4. **Do not format unrelated code:** Never run `cargo fmt` across the repo—touched formatting churn hides real diffs and triggers unnecessary recompiles.
5. **Fast verification first:**
   - Frontend JS: `node --check <modified-file.js>` (instant, detects ES module syntax errors).
   - Rust backend: `cargo check` inside `src-tauri` (~5–25s incremental).
   - Reserve full `pnpm tauri build --bundles nsis` (3–4m) for final release verification or packaging tasks only.
6. **Automate version bumps:** Run `.\\.agent\\bump-version.ps1 -Version X.Y.Z -Notes "..."` instead of manually searching and editing 11 files.
7. **Batch independent calls:** Combine related reads, edits, or short PowerShell checks in parallel rather than sequential one-at-a-time steps.

## 3. Environment & Shell Rules (Windows PowerShell 5.1)
- Do **not** use `&&`, `||`, `grep`, `rg`, `head`, `tail`, or `rm -rf`.
- Chain commands with `;` and check `$LASTEXITCODE`.
- Search with `Select-String` or `git grep -n`.
- Read `.agent/MEMORY.md` for module roles, Win32/Tauri invariants, and updater details.
- Read `CHANGELOG.md` for past releases before drafting new release notes.

## 4. Security & Secrets Rules
- **Never** read, print, log, or commit private signing keys (`%USERPROFILE%\.tauri\notchiey.key`).
- Public Minisign/Tauri verification key lives in `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).
- GitHub Actions signs NSIS installers using repository secret `TAURI_SIGNING_PRIVATE_KEY` (`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` optional/empty).

## 5. Standard Release Checklist
1. Check `CHANGELOG.md` + `.agent/MEMORY.md`.
2. Run `.\\.agent\\bump-version.ps1 -Version X.Y.Z -Notes "Update vX.Y.Z: ..."` and update `CHANGELOG.md` + release highlights in `.github/workflows/release.yml` and `README.md`.
3. Verify fast checks (`node --check` on touched JS files + `cargo check` in `src-tauri`).
4. Optionally test local signed build:
   ```powershell
   $env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content "$env:USERPROFILE\.tauri\notchiey.key" -Raw).Trim()
   $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
   pnpm tauri build --bundles nsis
   ```
5. Commit cleanly (`git status --short` must contain zero `.key` files), tag `vX.Y.Z`, and push:
   ```powershell
   git add -A; git commit -m "release: vX.Y.Z"; git tag vX.Y.Z; git push origin main; git push origin vX.Y.Z
   ```
6. GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) builds the signed NSIS `.exe`, `.exe.sig`, `latest.json`, and `SHA256SUMS.txt` and publishes the release.
