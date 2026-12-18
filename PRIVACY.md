# Privacy Policy — Notchiey

**Effective Date:** December 18, 2026  
**Developer:** ILHAM FAROOQUE  
**Application:** Notchiey v3.1.7 (Windows Desktop Application · Microsoft Store & Direct Releases)

---

### 1. Overview
**Notchiey** is an open-source Windows desktop notch companion and productivity utility. We respect your privacy completely: **Notchiey does not collect, log, track, sell, or transmit personal telemetry, usage analytics, or device identifiers to any developer-controlled server.**

### 2. Data Stored Locally on Your Device
All settings, personalization, and workspace state are stored **100% locally** inside `%AppData%\Notchiey\config.json`. This includes:
- Display, multi-monitor, mascot, clock/date, glass, Solid Dark Mode, and section-order preferences.
- One-time first-launch onboarding flag (`has_completed_onboarding`) so the Quick Essentials card never repeats after setup.
- Pomodoro timer configuration, daily Water Tracker progress, To-Do tasks, Calendar events, custom Shortcuts, and local file paths placed in the File Shelf.

You stay in complete control of this data and can inspect, reset, or remove it anytime through **Settings → About / Uninstall** or by deleting `%AppData%\Notchiey`.

### 3. Windows System APIs (Local In-Memory Processing Only)
To deliver live desktop features, Notchiey reads standard Windows APIs strictly inside local RAM on your PC:
- **Windows Global System Media Transport Controls (GSMTC):** Reads active song title, artist, duration, and album cover art locally and sends play/pause/skip actions.
- **Windows Notification Listener:** Displays active Windows desktop notifications (Social, Apps, System, Network) locally inside the Notch and idle peek bar. No notification content leaves your PC.
- **Recent Applications & Launcher APIs:** Reads recently used Windows application metadata and extracts local app icons for the Home Hub quick-launch strip.
- **Hardware & Power State APIs (Win32):** Reads local CPU, RAM, battery percentage, charging status, Wi-Fi/LAN connectivity, Bluetooth status, brightness, volume, microphone mute, Caps/Num Lock, keyboard layout, clipboard change triggers, and USB events solely for live System stats and System Peeks.
- **Display & Window Proximity (`WM_NCHITTEST`):** Measures monitor geometry, fullscreen states, and top-edge tab bar layout locally to position or auto-shrink the Notch.

None of the local telemetry, notification text, clipboard triggers, file shelf paths, or window geometry ever leaves your device.

### 4. Optional On-Demand Network Requests
Notchiey connects to the internet **only** for user-facing utility features when enabled:
- **Synchronized Lyrics (`LRCLIB` & optional lyric providers):** When media is playing and lyrics are active, Notchiey sends only the **Song Title** and **Artist Name** over HTTPS (`https://lrclib.net/...`) to fetch synced lyrics.
- **Home Hub Weather (`Open-Meteo`):** When the Home Weather widget is enabled, Notchiey queries Open-Meteo (`geocoding-api.open-meteo.com`, `api.open-meteo.com`) for your configured city, or performs a coarse city-level IP lookup (`ipwho.is` / `get.geojs.io` / `ipapi.co`) if set to automatic location. Turning off Weather in Home Screen settings disables all weather lookups.
- **App Update Check (Website/GitHub Builds):** Standalone desktop builds check `https://notchiey.vercel.app/latest.json` (and GitHub Releases fallback) to see if a newer signed version is published. Microsoft Store editions receive updates directly through Windows Update and the Microsoft Store with no external update checks.

### 5. Open Source Transparency & Contact
You can audit Notchiey's entire source code on GitHub:
- **Repository:** [https://github.com/ilham786/Notchiey](https://github.com/ilham786/Notchiey)
- **Issues & Support:** [https://github.com/ilham786/Notchiey/issues](https://github.com/ilham786/Notchiey/issues)
