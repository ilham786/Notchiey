# Notchiey — Project Memory & Architecture Map

> **Current Version:** `3.1.7` (tag `v3.1.7`, released `2026-12-18`)
> **Microsoft Store:** Live · Store ID `9P6PMN7JSFVT` · PFN `ILHAMFAROOQUE.Notchiey_8h7979cje7z8m` (`--no-default-features --features store`, `https://apps.microsoft.com/store/detail/9P6PMN7JSFVT?cid=DevShareMTwPCS`)
> **Repository:** `https://github.com/ilham786/Notchiey` | **Website:** `https://notchiey.vercel.app` (Privacy: `/privacy`)
> **Stack:** Tauri v2 (`2.x`) · Rust (`edition 2021`) · Windows Win32 (`windows` crate) · Vanilla ES Modules (zero frontend bundler)

---

## 1. Directory & Module Map

### Root Config & Docs
| File | Role |
|---|---|
| `AGENTS.md` | Session instructions, token rules, PowerShell 5.1 rules, release checklist |
| `CHANGELOG.md` | Historical release log (`v2.1.2` → `v3.1.1`) |
| `version.json` | Fallback release/min-supported version manifest fetched by Control Center banner |
| `README.md` / `WHY_NOTCHIEY.md` / `PRIVACY.md` / `LICENSE` | GitHub docs, English-only privacy notice, MIT license |
| `.github/workflows/release.yml` | Signed Windows x64 NSIS CI build, `latest.json` generator, SHA-256 & GH Release |
| `.agent/bump-version.ps1` | One-command helper to sync version bumps across all 11 repo files |
| `Notchiey website/` (`index.html`, `app.js`, `styles.css`, `assets/`) | Standalone showcase site & direct release installer download page |

### Rust Backend (`src-tauri/src/`)
| Module | Responsibility |
|---|---|
| `main.rs` | Binary entry point calling `notchiey_lib::run()` |
| `lib.rs` | App setup, System Tray + multilingual menu, deferred runtime startup, Tauri invoke commands |
| `state.rs` | `SharedState`, `NotchHitbox`, active cursor/window states |
| `config.rs` | `AppConfig` schema + `%AppData%\Notchiey\config.json` persistence + Windows autostart (`HKCU\...\Run`) |
| `window_manager.rs` | Win32 overlay/notch positioning (`Left` / `Center` / `Right`), `SetWindowPos`, monitor detection, WndProc hooks (`restore_all_notch_wndprocs`) |
| `poller.rs` | Cursor/hitbox hover polling, click/hold-to-dock detection, notch visibility tracking |
| `updater_sys.rs` | **Tauri v2 Updater backend** (`SharedUpdaterState`, non-blocking startup check, 12h interval, throttled `%` progress events, MSIX guard, Skip/Dismiss commands) |
| `media.rs` / `lyrics_http.rs` | Windows SMTC media controls + LRCLIB synced karaoke lyrics |
| `notifications.rs` | Windows UserNotificationListener capture & category classification |
| `shelf.rs` | Celestial File Shelf state, OLE drag-in/out (`SHDoDragDrop`), native STA file picker, Explorer path paste |
| `recent_apps.rs` | Active/recent foreground desktop app enumeration + HICON PNG extraction |
| `shortcuts.rs` | Quick-launch shortcuts resolution & execution |
| `audio.rs` / `system_hw.rs` / `system_stats.rs` / `extra_peeks.rs` | Volume/audio endpoint control, battery/CPU/RAM/network telemetry, calendar/peeks |

### Frontend (`src/`)
| Area | Key Files |
|---|---|
| **Notch Window** | `notch.html`, `notch/main.js`, `notch/router.js`, `notch/styles/{shell,resting,widgets}.css`, `notch/pages/*.js` |
| **Control Center** | `control.html`, `control/main.js`, `control/router.js`, `control/ui.js`, `control/onboarding.js`, `control/styles/{layout,controls}.css`, `control/tabs/*.js` |
| **Shared & i18n** | `shared/glass.css`, `shared/theme.js`, `shared/shortcut_icons.js`, `shared/i18n.js`, `shared/locales/*.json` (14 locales; English keys live in `BUILTIN.en` inside `i18n.js` and act as fallback for all locales) |

---

## 2. Critical Technical Invariants & Solved Pitfalls

### Runtime & Performance
1. **No direct `tokio` dependency in `Cargo.toml`:** Async Rust tasks spawned from background threads use `std::thread::spawn` + `tauri::async_runtime::block_on(...)` (e.g., `updater_sys.rs`). Do not add raw `#[tokio::main]` or `tokio::spawn` unless `tokio` is explicitly added.
2. **Zero startup lag:** Keep heavy/network work deferred inside `start_runtime_services` (`lib.rs`). Auto-update checks wait ~14 seconds after boot before hitting the network.
3. **Hidden CSS animations:** Background animations must stay paused when the notch is minimized/hidden (`4.5px` stealth sliver mode) to keep idle CPU/GPU usage near zero.
4. **Win32 WndProc hygiene:** Before exiting or launching a self-update installer (`run_install`), call `crate::window_manager::restore_all_notch_wndprocs()`.

### Auto-Updater Architecture (`v3.1.1+`)
1. **Plugin:** `tauri-plugin-updater` (`"2"`) + `@tauri-apps/plugin-updater`, permission `"updater:default"` in `src-tauri/capabilities/default.json` (covering `"notch*"` and `"control"`). No unused `desktop.json` targeting `"main"`.
2. **Endpoint & Security:**
   - `endpoints`: `["https://notchiey.vercel.app/latest.json", "https://github.com/ilham786/Notchiey/releases/latest/download/latest.json"]`
   - `Notchiey website/api/latest.js` + `vercel.json` rewrite serve the latest signed release asset from Vercel Edge with zero GH bot commits.
   - `updater_sys.rs` binds IPv4 sockets first (`12s` connect, `45s` idle read, `1800s` download cap) with dual-stack fallback so ISP IPv6 blackholes never stall checks or kill `288 MB` downloads.
   - `requireSignedVersion: true` (prevents downgrade attacks via signed version metadata).
   - `windows.installMode: "passive"` (runs NSIS silently `/P /UPDATE /R`).
   - Private Ed25519 key lives **outside** repo at `C:\Users\Lenovo\.tauri\notchiey.key` and in GitHub Secret `TAURI_SIGNING_PRIVATE_KEY`.
   - MSIX builds automatically skip GitHub self-update prompts (`is_msix_packaged()` check in `updater_sys.rs`).
3. **Notch UI Layer:** `.l-update` (`data-s="update"`, `406x112px`) in `notch.html` / `router.js` (`isUpdatePopup`, `showUpdatePopup`, `hideUpdatePopup`). Pointer events must include `[data-s="update"] .l-update` in `shell.css`.
4. **Control Center UI:** **About → Software Updates** (`#aboutUpdateCard` in `control/tabs/about.js`) stays synchronized with the top update banner (`control/main.js`) via Tauri event `"update-status-changed"`.
5. **`latest.json` CI generation:** `release.yml` runs `pwsh` using `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))` so `latest.json` is written **without a UTF-8 BOM** (PowerShell 5.1 `Set-Content -Encoding UTF8` adds a BOM which breaks JSON parsers).
6. **Important Signer Ordering:** If Authenticode PFX signing (`signtool.exe`) is ever enabled in `release.yml`, `.sig` must be generated *after* `signtool` modifies the `.exe`—otherwise the Ed25519 signature mismatches.

### Notch UX Rules (User-Established Defaults)
- **Loop section wrap:** OFF by default (`false`).
- **Start with Windows:** ON by default (`true`).
- **Dynamic Island style:** ON by default (`true`).
- **Cursor eye-tracking:** OFF by default (`false`).
- **Default Theme & Glass:** `"minimal"` (**Minimal Slate** `["#8FA8C8", "#A7B5C9", "#7EB8DA"]`, eye-comfort dark acrylic `bg_opacity: 0.78`, `comp_opacity: 0.07`, `btn_opacity: 0.11`, `glass_rim: 0.12`). Glass/palette slider drags use zero-disk-write `preview_glass_live` + `"glass-preview"` IPC, committing once via `save_full_config` on release.
- **Pomodoro & Scroll-Lock:** Double-clicking `#pomoTime` opens an inline duration editor synced via `set_pomo_durations`, with reset buttons in both Notch (`#pomoResetBtn`) and Settings (`reset_pomo_timer`). Vertical scroll over `#notifList` / `#scGrid` stays locked to those lists cleanly until the cursor moves outside them.
- **Hide button:** Collapses notch into minimal `4.5px` sliver; hiding Home motivational quote centers Recent Windows Apps in a sleek middle dock bar.
- **5-second hold on Notch:** Opens Left / Center / Right position docking selector cleanly without triggering config-rebuild stutter.
- **Control Center initial dimensions:** Spacious default (`980x680`, expandable/maximizable).

---

## 3. Files Requiring Version Updates on Release
Handled automatically by `.\\.agent\\bump-version.ps1`:
1. `src-tauri/tauri.conf.json` (`version`)
2. `src-tauri/Cargo.toml` (`version`)
3. `package.json` (`version`)
4. `src/control.html` (`#hdrVerPill`)
5. `src/control/main.js` (`appVersion`)
6. `version.json` (`latest_version`, `store_latest_version`, `release_notes`)
7. `.github/workflows/release.yml` (`inputs.tag.default` & description)
8. `README.md` (badges, path, release summary)
9. `WHY_NOTCHIEY.md` (badges, comparison table)
10. `Notchiey website/index.html` (CTA, hero button, download URL, meta line, footer)
11. `Notchiey website/app.js` (todo demo, notif demo, analytics version, verify PowerShell snippet)
