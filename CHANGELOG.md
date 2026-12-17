# Changelog

All notable releases of **Notchiey** are documented in this file.

---

## [v3.1.7] — 2026-12-18
### Fixed & Improved
- **True Windows Window Backdrop Switching (`Acrylic` · `Mica` · `Mica Alt` · `Clear / No Blur`):** Rebuilt Control Center backdrop switching using `window-vibrancy` (`clear_*` + `apply_acrylic` / `apply_mica` / `apply_tabbed`) paired with DWM frame resets (`SWP_FRAMECHANGED`), live `<select>` `previewGlass` emission, and calibrated optical translucency (`0.36–0.42` for Mica, `0.56–0.64` for Mica Alt, matte translucent `0.66–0.74` for Clear) so every glass material looks genuinely distinct.
- **Reliable Pomodoro Double-Click & Inline Edit Trigger:** Replaced `#pomoTime` span with a keyboard-accessible `#pomoTime` button + hover pencil trigger (`#pomoEditTrigger`), isolated digits in `#pomoTimeDigits` so 1s timer ticks never disrupt click targets, excluded timer controls from 5-second hold-to-dock capture, and added manual `<= 460ms` second-click fallback alongside `dblclick`.
- **Calm Calendar Experience & Scroll-Lock:** Preserved the user's selected calendar date across Notch page visits (`onEnter`), restricted selection ring pulse animations (`calSelRing`) to explicit date picks, locked vertical wheel scrolling inside `#calList`, `#calStrip`, and `#cxGrid` (`overscroll-behavior: contain` + `handleNotchScroll` containment), and increased `.cal-list` comfortable height.

---

## [v3.1.6] — 2026-12-18
### Fixed & Improved
- **IPv4-First Updater + Dual-Stack Fallback (`updater_sys.rs`):** Fixed `error sending request for url` caused by stalled ISP IPv6 routing to `release-assets.githubusercontent.com` by binding IPv4 sockets cleanly (`12s` connect / `45s` idle read) with automatic dual-stack fallback.
- **30-Minute Download Window (Fixed 20s Timeout Abort):** Separated connect/idle timeouts from total request duration (`1800s` max), ensuring `288 MB` installers complete downloading over any connection speed before Ed25519 signature verification.
- **Fast Vercel CDN `/latest.json` Relay (`Notchiey website/api/latest.js`):** Added `https://notchiey.vercel.app/latest.json` as primary manifest endpoint (backed by Vercel Edge cache) with GitHub Releases `latest.json` as fallback.

---

## [v3.1.5] — 2026-12-18
### Added & Improved
- **Double-Click Pomodoro Duration Editor & Reset Control:** Double-clicking `#pomoTime` opens a tactile inline pill editor (`−` / minutes / `+` / `✓`) supporting keyboard entry (`set_notch_text_input`), `Shift` `±5m` nudges, and persistent sync to Settings via `set_pomo_durations`.
- **Pomodoro Reset (Notch & Productivity Settings):** Added `#pomoResetBtn` (`↺`) right in the Notch timer controls plus **Reset Timer** & **Restore 25m / 5m** actions in **Settings → Productivity** (`reset_pomo_timer`).
- **Smart Scroll-Lock in Notifications & Shortcuts:** Vertical mouse-wheel scrolling stays locked inside `#notifList` and `#scGrid` (`overscroll-behavior: contain` + `±3px` edge bounce) and only switches Notch sections once your cursor leaves those lists.

---

## [v3.1.4] — 2026-12-17
### Fixed & Improved
- **Instant Clickable & Lag-Free Notch Update Popup (`UPDATE_POPUP_OPEN` + GPU Bar):** Fixed click-through (`WS_EX_TRANSPARENT`) trap & hover capture conflicts in `poller.rs` so **Update Now**, **Later**, and **Skip** work cleanly on the very first click; paused background page animations during update popups, switched progress fill to GPU `transform: scaleX(...)`, and surfaced clear errors instead of silent hangs.
- **Settings Topbar & Sidebar Update Indicators:** Added `#hdrUpdateBtn` (**Update Available · vX.Y.Z**) right in the Control Center topbar, a **New** badge on the **Updates** nav item, and live highlighting on the sidebar version pill whenever a newer published release is ready.
- **Smart Non-Intrusive Background Check Schedule:** After PC boot, Notchiey waits quietly until ~10 minutes of OS uptime (or 2 minutes after late app launch), checks GitHub Releases silently at most **once every 24 hours** (`last_auto_update_check_ts`), and respects **Later** (`last_update_dismissed_ts`) for 24 hours so you're never nagged repeatedly.

---

## [v3.1.3] — 2026-12-17
### Added & Improved
- **Eye-Comfort `Minimal Slate` Default Palette & Balanced Glass (`0.78` Acrylic):** Replaced the high-glare pink/lavender washed-out defaults with calm brushed slate-silver (`#8FA8C8`, `#A7B5C9`, `#7EB8DA`), softened text/card contrast, neutralized card frost, and added `ui_comfort_migrated` so legacy untouched `0.42` dusk configs upgrade cleanly.
- **Zero-Disk-Write 60fps Glass Slider Preview (`preview_glass_live`):** Slider drags and custom color pickers now stream lightweight memory-only `"glass-preview"` updates at `24ms` and commit to disk once on release.
- **Fixed Notch Shell Opacity & Backdrop Live Sync:** Added missing `notch_bg_opacity` / `bg_backdrop` tracking to `notch/main.js` (`glassSig`), added matte `data-backdrop="none"` fallback contrast, and dimmed overridden controls in **Appearance & Glass** when Solid Dark is active.

---

## [v3.1.2] — 2026-12-17
### Added & Improved
- **Dedicated Settings → Updates Tab & Version Pill Shortcut:** Added a clear **Updates** section in Settings (plus clickable `v3.1.2` version badge) showing whether Notchiey is **Updated / Latest Version**, **Last Checked** time, **Check for Updates**, **Update Now**, and release notes.
- **Release-Only Update Checks (No Premature Prompts):** Normal update detection now reads strictly from published signed GitHub Releases (`latest.json`) rather than preview `main/version.json` commits, preventing unpublished version alerts.
- **Seamless In-Place Upgrades Preserving Data (`src-tauri/nsis/hooks.nsh`):** NSIS upgrades automatically stop any running `notchiey.exe`, cleanly remove previous install binaries/entries without file-lock conflicts, and preserve all user settings and data in `%AppData%\Notchiey`.

---

## [v3.1.1] — 2026-12-17
### Added
- **Cryptographically Signed In-App Auto-Updater (`tauri-plugin-updater` v2):**
  - Automatic staggered background update check (~14s after startup + every 12 hours), configurable via **Auto-Check for Updates**.
  - Dedicated interactive **Notch Update Popup** (`.l-update` / `data-s="update"`) with version badge, release notes, **Update Now**, **Later**, **Skip**, and live download/install percentage bar.
  - **Control Center → About → Software Updates** card (`#aboutUpdateCard`) synced in real time with the top update banner.
  - System Tray **Check for Updates** menu item (multilingual fallback ready).
  - Ed25519 signature + `requireSignedVersion` verification, MSIX packaging guard, and clean pre-exit Win32 `WndProc` restoration.
- **Automated Signed CI Releases:** Updated `.github/workflows/release.yml` to sign NSIS installers and publish BOM-free `latest.json`, `*_x64-setup.exe.sig`, `*_x64-setup.exe`, and `SHA256SUMS.txt`.
- **AI Agent Context & Release Tooling:** Added `AGENTS.md`, `.agent/MEMORY.md`, `CHANGELOG.md`, and `.agent/bump-version.ps1`.

---

## [v3.1.0] — 2026-12-16
### Added & Improved
- **5-Second Hold-to-Dock (Left · Center · Right):** Synchronized OS placement without config-rebuild stutter.
- **Minimal `4.5px` Stealth Hide & Adaptive Home Hub:** Minimal sliver collapse plus centered middle Recent Windows Apps bar when the motivational quote is hidden.
- **4-Step Interactive Onboarding Tour & Larger Control Center:** First-launch customization tour (`980×680` default Settings size).
- **Celestial File Shelf Overhaul:** Multi-file OLE drag-in/out (`SHDoDragDrop`), STA native File Picker, `Add` & `Paste` pills, Explorer `Copy as path` support, `Ctrl+A` / `Delete`.
- **Optional Cursor Eye-Tracking & Compositor Optimization:** Real-time cursor tracking for Neko, Mochi, and Kitsune mascots (off by default), boot `t()` initialization fix, paused hidden keyframes, and `WHY_NOTCHIEY.md`.

---

## [v3.0.2] — 2026-12-14
### Fixed
- Fixed GitHub Actions release workflow conditional step syntax in `.github/workflows/release.yml`.

---

## [v3.0.1] — 2026-12-14
### Changed & Fixed
- Enabled **Start with Windows** by default (respecting user toggle off) and defaulted calendar year display to off.
- Fixed Windows uninstaller backend execution reliability.
- Updated repository docs and Showcase website (`Notchiey website/`) for `v3.0.1`.

---

## [v3.0.0] — 2026-12-14
### Added
- Automated Windows x64 NSIS release workflow via GitHub Actions (`softprops/action-gh-release`) with SHA-256 verification and direct installer CTA on `https://notchiey.vercel.app`.
- Liquid Glass Control Center, MIT `LICENSE`, English `PRIVACY.md`, and refreshed brand logo/icon assets.

---

## [v2.1.2] — 2026-12-13
### Added
- Initial public baseline of Notchiey on Windows (Tauri v2 + Rust + Liquid Glass UI, media/lyrics, notifications, peeks, mascots, file shelf, and shortcuts).

---

<!-- Release Template for Next Versions:
## [vX.Y.Z] — YYYY-MM-DD
### Added
- 
### Changed
- 
### Fixed
- 
-->
