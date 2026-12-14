<div align="center">
  <img src="src-tauri/icons/logo.png" alt="Notchiey Logo" width="116" height="116" />

  <h1>Notchiey</h1>

  <p>
    <strong>Living Windows Screen Notch &amp; Productivity Studio</strong><br/>
    Crafted by <strong>ILHAM FAROOQUE</strong> &middot; Powered by Rust, Tauri v2, OLED Dark Mode &amp; Soft Light Glass.
  </p>

  <p>
    <a href="https://github.com/ilham786/Notchiey/releases/latest">
      <img src="https://img.shields.io/badge/Release-v3.0.2-41E0A8?style=for-the-badge&logo=windows&logoColor=07090E" alt="GitHub Releases" />
    </a>
    <img src="https://img.shields.io/badge/Backend-Rust-DEA584?style=for-the-badge&logo=rust&logoColor=120F16" alt="Rust" />
    <img src="https://img.shields.io/badge/Framework-Tauri%20v2-70D6FF?style=for-the-badge&logo=tauri&logoColor=120F16" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Languages-16-A855F7?style=for-the-badge" alt="16 Languages" />
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge" alt="MIT License" />
    </a>
  </p>
</div>

---

## ✨ Overview

**Notchiey** transforms the top edge of your Windows 10 or Windows 11 display into a fast, living desktop companion. Running lightly in the background with deferred non-blocking startup, Notchiey keeps your media, lyrics, notifications, system health, files, quick shortcuts, and daily productivity tools one glance or hover away.

Customize every detail from the **Control Center**—accessible from the **System Tray**, inside the Notch **Home Hub**, or gently introduced once on your very first launch via the inline **Quick Essentials** card.

🌐 **Showcase Website:** Live at [notchiey.vercel.app](https://notchiey.vercel.app) or open [Notchiey website/index.html](Notchiey%20website/index.html) for the interactive Liquid Glass Simulator, Gallery, Control Center Demo, FAQ, and Direct Installer page.

---

## 🚀 Feature Highlights

### 🏠 Home Hub & Idle Chrono Bar
- **Idle Clock, Date & Mascot:** Display minimal live time (`12h` / `24h`), weekday, date, and year pills alongside reactive animated mascots, with a one-click swap between Time and Date alignment.
- **Smart Home Overview:** Live seconds counter, battery indicator, Open-Meteo local weather pill, hourly auto-refreshing quote & joke bar, quick section launcher, **Recent Windows Apps** quick-launch row with native app icons, plus **Pin**, **Hide**, and **Off** controls.

### 🔔 Live Windows Notification Center & Toast Peeks
- Captures real-time Windows notifications locally and organizes them cleanly into **All**, **Social**, **Apps**, **System**, and **Network** filters.
- **Idle Toast Peek:** Whenever a new notification arrives, the shrunken Notch briefly surfaces the app badge and summary before gliding smoothly back to rest.

### 📈 System Telemetry & Hardware Strip
- Optional live **System** page showing **CPU**, **RAM usage**, **Battery %**, **Wi-Fi / LAN** connectivity, and **Bluetooth** status synced cleanly to your active theme.

### 🎵 Media Controls & Multi-Provider Karaoke Lyrics
- Integrates natively with Windows Media Sessions (**GSMTC**) for Spotify, browsers, and desktop players with ambient album-art glow animations.
- **Multi-Provider Lyrics Engine:** Uses **LRCLIB** as primary source with word-by-word karaoke upgrades when available, shared single-fetch caching across multi-monitor setups, manual `±0.5s` sync offsets, and compact idle lyrics mode.

### 📂 Celestial File Shelf & Custom Shortcuts
- **Drag & Drop File Shelf:** Drag files into the Notch with smooth wave feedback, view image thumbnails, copy/paste (`Ctrl+V`), multi-select, open, or drag files directly back out to other Windows apps.
- **Quick Shortcuts:** Launch custom apps, folders, websites, or system actions right from the Notch.

### 🍅 Productivity Suite (Pomodoro, Water, To-Do & Calendar)
- **Pomodoro Focus Timer:** Circular progress ring, `25/5`, `50/10`, and `90/20` presets, optional auto-break, chime alerts, and built-in ambient rain audio.
- **Water Tracker:** Animated daily hydration goal tracker with customizable cup sizes, intervals, and daily reset.
- **To-Do List:** Add, complete, and manage daily tasks directly inside the Notch with horizontal or vertical layouts.
- **Calendar & Event Reminders:** Weekly strip and expanded monthly grid, inline glass time picker, daily/weekly recurring events, timezone-aware public holidays, and pre-event peek reminders.

### ⚡ 12 Native System Peeks
Non-intrusive pop-ups driven by lightweight native Win32 polling, each individually toggleable:
`Volume & Mute` · `Display Brightness` · `Microphone Mute` · `Charging & Battery` · `Bluetooth` · `Caps Lock` · `Num Lock` · `Keyboard Layout` · `Clipboard Copy` · `USB & Drives` · `Network Status` · `Low Battery Alert`

### 🖱️ Smooth Navigation & Modular Sections
- **Hover + Scroll Navigation:** Place your cursor inside the Notch and scroll your mouse wheel to glide across pages (enabled by default; loop wrap at section ends is optional and off by default).
- **Interactive Indicator Dots & 1s Anti-Shrink Delay:** Click any pagination dot to jump directly to a page; clicking section controls holds the Notch open cleanly (`1s` debounce) so size transitions never accidentally collapse under your cursor.
- **Show, Hide & Drag-to-Reorder All 10 Sections:** Reorder `Home`, `Music`, `Pomodoro`, `Water`, `Shelf`, `To-Do`, `Calendar`, `Notifications`, `System`, and `Shortcuts` in Control Center.

### 🖥️ Multi-Monitor & Smart Proximity
- Display Notchiey on your **Primary** display, **All** monitors, or a **Custom** subset simultaneously.
- Native Win32 `WM_NCHITTEST` **Smart Proximity** automatically shrinks the Notch over crowded browser tabs/toolbars and keeps it resting gently over empty titlebars, with accurate per-monitor fullscreen auto-hide and global **`Alt+N`** hotkey toggle.

### 🎨 Dual Appearance, Themes & Built-In Uninstaller
- **Soft Light Glass & Independent Solid OLED Dark Mode:** Toggle true pitch-black / Obsidian surfaces independently for **Notch** and **Control Center**, or mix Windows 11 **Acrylic / Mica / Mica Alt / Clear** backdrops, blur depth, glass rim shine, and 3-color palettes.
- **Resizable Window Chrome:** Control Center supports drag-edge resizing, Maximize/Restore, and one-click Compact mode.
- **Built-In Clean Uninstaller:** Inspect install path, WebView cache size, auto-start state, and cleanly remove Notchiey right from Settings.

---

## 🌐 Localization (`16` Languages + Auto)

Notchiey detects your Windows locale automatically and supports:

`English` · `Bahasa Indonesia` · `日本語` · `한국어` · `简体中文` · `繁體中文` · `Español` · `Deutsch` · `Nederlands` · `Français` · `Русский` · `Bahasa Melayu` · `Filipino` · `ไทย` · `Tiếng Việt` · `हिन्दी`

---

## 🏗️ Project Architecture

```text
Notchiey/
├── src/                             # Frontend (Tauri WebView · Vanilla ES Modules + CSS)
│   ├── notch.html                   # Top-screen living Notch window shell
│   ├── control.html                 # Settings & Control Center shell (resizable + First-Time Quick Essentials)
│   ├── notch/
│   │   ├── main.js & router.js      # Notch lifecycle, scroll-wheel nav, dot nav, 1s hover grace, peeks
│   │   └── pages/                   # home, media, lyrics, shelf, notifications, system, pomo, water, todo, calendar, shortcuts
│   ├── control/
│   │   ├── main.js & router.js      # Config sync, live theme preview, single-run onboarding card
│   │   └── tabs/                    # general, appearance, time_date, home_screen, mascot, audio, productivity, shortcuts, about, uninstall
│   └── shared/                      # theme.js, i18n.js, glass.css, shortcut_icons.js & 14 locale JSONs
└── src-tauri/
    ├── tauri.conf.json              # App metadata (com.notchiey.app · v3.0.2)
    ├── icons/                       # Unified Notchiey app logo & installer icons
    └── src/
        ├── lib.rs                   # Window setup, deferred low-lag boot, tray menu, Tauri IPC commands
        ├── config.rs                # Persistent %AppData%\Notchiey\config.json & startup task/registry sync
        ├── poller.rs                # Native Win32 idle/proximity/fullscreen monitor & telemetry loop
        ├── media.rs & lyrics_http.rs # Windows GSMTC media session & cached lyrics fetcher
        ├── notifications.rs         # Local Windows notification listener & category classifier
        ├── recent_apps.rs           # Local recent Windows applications + icon extraction
        ├── system_stats.rs          # Real-time CPU, RAM, battery, Wi-Fi/LAN & Bluetooth stats
        ├── extra_peeks.rs           # Brightness, USB, clipboard, layout, network & battery peeks
        ├── shelf.rs & shortcuts.rs  # Drag-and-drop shelf operations & custom launcher commands
        └── window_manager.rs        # Multi-monitor placement & Win32 window styling
```

---

## 🛠️ Build from Source

### Prerequisites
- **Node.js** + **pnpm** (recommended)
- **Rust** (`rustup` stable toolchain)
- **Visual Studio C++ Build Tools**
- **Microsoft Edge WebView2** runtime (standard on Windows 10/11)

### Commands

```bash
# 1. Clone the repository
git clone https://github.com/ilham786/Notchiey.git
cd Notchiey

# 2. Install CLI dependencies
pnpm install

# 3. Run in development mode
pnpm tauri dev

# 4. Build the release binary & NSIS Windows installer
pnpm tauri build --bundles nsis
```

The installer output is generated at:
`src-tauri/target/release/bundle/nsis/Notchiey_3.0.2_x64-setup.exe`

---

## 📦 Release v3.0.2 Summary

- **Default Dynamic Island & Windows Startup Fix:** Dynamic Island pill style is enabled by default for first-time installs, and **Start with Windows** backend persistence + Windows Startup registration launch reliably at login.
- **Control Center Segmented Pill UI Fix:** Resolved `.seg-bar` / `.seg-btn` 2-line text wrapping and vertical overflow on long options (`Date · Mascot · Time`, `With Day (SAT 12)`), plus responsive mobile/compact reflow under `620px`.
- **Developer Credits & YouTube (`@ilhamfarooque`):** Added YouTube alongside Instagram (`@relativistic.dev`) and GitHub in Control Center About, showcase website footer, and `README.md`.
- **Publisher Metadata, Website & SignPath Readiness:** Fixed package & NSIS publisher identity to `ILHAM FAROOQUE`, promoted `Notchiey website/` with Vercel Web Analytics & SmartScreen SHA-256 verification guide, and added SignPath Foundation Code Signing Policy + CI workflow hooks.

---

## 🔒 Privacy & Transparency

Notchiey stores all preferences, tasks, shelf paths, and onboarding state **locally** in `%AppData%\Notchiey\config.json` with **zero telemetry or analytics**. Network access is used strictly on demand for optional Weather (`Open-Meteo`), synchronized song lyrics (`LRCLIB`), and GitHub release version checks. See [PRIVACY.md](PRIVACY.md) for full details.

---

## Code signing policy

Free code signing provided by SignPath.io, certificate by SignPath Foundation.

> **Status:** SignPath Foundation open-source code signing integration is configured in `.github/workflows/release.yml` and pending SignPath project approval. Once active, all official Windows releases built by GitHub Actions will carry a verified **SignPath Foundation** Authenticode signature.

### What is signed
- **Official Windows Releases:** Windows x64 installer builds (`Notchiey_*_x64-setup.exe`) starting with the first release published after SignPath Foundation onboarding approval.
- **Trusted CI Only:** All release artifacts are built and submitted exclusively from public source code via automated workflows in **GitHub Actions** (`.github/workflows/release.yml`). Locally compiled developer builds are never signed.

### Team roles
In accordance with SignPath Foundation requirements:
- **Committers and Reviewers:** **ILHAM FAROOQUE** ([`@ilham786`](https://github.com/ilham786)) — authors code and reviews any pull requests before merging.
- **Approvers:** **ILHAM FAROOQUE** ([`@ilham786`](https://github.com/ilham786)) — manually reviews and approves signing requests in the SignPath dashboard.
- Multi-factor authentication (MFA) is enforced on both GitHub and SignPath accounts for all project maintainers.

### Verification
On signed releases, users can verify the digital signature in Windows by right-clicking the downloaded installer `.exe`, opening **Properties → Digital Signatures**, and confirming the signer certificate is issued to **SignPath Foundation** (alongside the matching `SHA256SUMS.txt` digest on GitHub Releases).

### Privacy
Notchiey collects **zero telemetry, tracking, crash uploads, or analytics**. Audio, notification, window, and recent-app inspection occurs strictly locally in memory. See [PRIVACY.md](PRIVACY.md).

---

## 📄 License

Notchiey is open-source software licensed under the [MIT License](LICENSE) — Copyright (c) 2026 **ILHAM FAROOQUE**.

---

## 👨‍💻 Developer

Designed & engineered by **ILHAM FAROOQUE** ([`@relativistic.dev`](https://www.instagram.com/relativistic.dev/) · [YouTube](https://www.youtube.com/@ilhamfarooque)).

<p>
  <a href="https://www.instagram.com/relativistic.dev/">
    <img src="https://img.shields.io/badge/Instagram-%40relativistic.dev-E4405F?style=for-the-badge&logo=instagram&logoColor=white" alt="Instagram @relativistic.dev" />
  </a>
  <a href="https://www.youtube.com/@ilhamfarooque">
    <img src="https://img.shields.io/badge/YouTube-%40ilhamfarooque-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="YouTube @ilhamfarooque" />
  </a>
  <a href="https://github.com/ilham786/Notchiey">
    <img src="https://img.shields.io/badge/GitHub-ilham786%2FNotchiey-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repository" />
  </a>
  <a href="https://github.com/ilham786/Notchiey/releases">
    <img src="https://img.shields.io/badge/Releases-v3.0.2-41E0A8?style=for-the-badge&logo=windows&logoColor=07090E" alt="Releases" />
  </a>
</p>

---

<div align="center">
  <strong>Developed by ILHAM FAROOQUE</strong> &middot;
  <a href="https://www.instagram.com/relativistic.dev/">Instagram (@relativistic.dev)</a> &middot;
  <a href="https://www.youtube.com/@ilhamfarooque">YouTube (@ilhamfarooque)</a> &middot;
  <a href="https://github.com/ilham786/Notchiey">GitHub</a> &middot;
  <a href="https://github.com/ilham786/Notchiey/releases">Releases</a>
  <br/>
  <sub>Built with Rust, Tauri v2, and precision craft for Windows.</sub>
</div>
