<div align="center">

<img src="src-tauri/icons/logo.png" alt="Notchiey" width="96" height="96" />

<h1>✨ Why Notchiey?</h1>

<p>
  <em>A calm, tactile little home at the top of your Windows screen — crafted to feel alive, stay out of your way, and bend effortlessly to your taste.</em>
</p>

<p>
  <a href="https://apps.microsoft.com/store/detail/9P6PMN7JSFVT?cid=DevShareMTwPCS"><img src="https://img.shields.io/badge/Microsoft%20Store-Get%20It%20Free-00A4EF?style=for-the-badge&logo=windows&logoColor=white" alt="Microsoft Store" /></a>
  <a href="https://notchiey.vercel.app"><img src="https://img.shields.io/badge/Live%20Showcase-notchiey.vercel.app-FFB7C5?style=for-the-badge&logo=vercel&logoColor=140D1C" alt="Live Website" /></a>
  <a href="https://github.com/ilham786/Notchiey/releases/latest"><img src="https://img.shields.io/badge/Download-v3.1.7-A2E4F5?style=for-the-badge&logo=windows&logoColor=140D1C" alt="Release v3.1.7" /></a>
  <img src="https://img.shields.io/badge/Built%20With-Rust%20%2B%20Tauri%20v2-E2D1F9?style=for-the-badge&logo=rust&logoColor=140D1C" alt="Rust + Tauri v2" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-33E07A?style=for-the-badge" alt="MIT License" /></a>
</p>

<p>
  <a href="#-the-cozy-promise">Why Use It</a> &nbsp;&middot;&nbsp;
  <a href="#-how-notchiey-is-different">How It's Different</a> &nbsp;&middot;&nbsp;
  <a href="#-pros--everyday-advantages">Pros &amp; Advantages</a> &nbsp;&middot;&nbsp;
  <a href="#-explore-all-10-living-modules">10 Living Modules</a> &nbsp;&middot;&nbsp;
  <a href="#-endless-customization-playground">Endless Customization</a> &nbsp;&middot;&nbsp;
  <a href="#-quick-gestures--cheat-sheet">Cheat Sheet</a>
</p>

</div>

---

> [!TIP]
> **New to Notchiey?** Launch the app, glance up at the top of your screen, and try clicking or hovering the little pill — or open **Settings** once to make every corner yours. Want to test the glass feel first? Visit **[notchiey.vercel.app](https://notchiey.vercel.app)**.

---

## 🌙 The Cozy Promise

Most desktop tools shout for attention: heavy Electron overlays, crowded Rainmeter skins, noisy popups, or half-baked Dynamic Island clones that get in the way of browser tabs and full-screen games.

**Notchiey takes the opposite approach.**

It rests at the edge of your display like a quiet companion — keeping an eye on your time, your music, a tiny animated mascot, and your focus — then **glides open smoothly only when you need something**:

```text
  ╭─────────────────────────────────────────────────────────────────────╮
  │  TUE · DEC 16   │   ( ^ ᴥ ^ )   Neko / Mochi / Kitsune   │  02:11   │   ← At Rest: calm & tiny
  ╰─────────────────────────────────────────────────────────────────────╯
                                     │
                        Hover / Click / Drop a File
                                     ▼
  ╭─────────────────────────────────────────────────────────────────────╮
  │  ( ^ ᴥ ^ )  02:11:45   [ ⚡ 84% ]  [ ☀ 22°C ]  [ Share ]  [ 📌 ] [⚙] │
  │  ─────────────────────────────────────────────────────────────────  │
  │  ✦ "Little steps every hour beat giant plans you never start."  30m │
  │  ─────────────────────────────────────────────────────────────────  │
  │  [🎵][🍅][💧][📂][✅][📅][🔔][📈][⊞]   │  Recent Apps  │ [Hide][Off]│   ← Expanded: calm studio
  ╰─────────────────────────────────────────────────────────────────────╯
```

---

## ⚡ How Notchiey Is Different

| Experience Dimension | Typical Notch Clones & Desktop Widgets | **Notchiey (v3.1.7)** |
| :--- | :--- | :--- |
| **Engine & Weight** | Heavy Electron shells or polling scripts using hundreds of MB | **Native Rust core (`Tauri v2`)** with OS-level Win32 hit-testing & smart click-through |
| **Mouse Blocking Fix** | Steals clicks above your browser tabs or games | **Click-through when idle**, automatically hides in fullscreen & shrinks when obscured (**Smart Proximity**) |
| **Docking Freedom** | Locked dead-center (blocking browser tabs or app titlebars) | **Hold 5 seconds anywhere on the shell** to dock seamlessly **Left · Center · Right**, or switch in Settings |
| **Stealth Hide Mode** | Either completely on or completely quit | **One-click Hide** shrinks into a **luminous 4.5 px hairline sliver** — hover/click to pop right back |
| **File Sharing Flow** | Read-only widgets with no OS shell integration | **Two-way Celestial File Shelf**: drag files in, press `Ctrl+V`, pick files, or **drag files straight back out** to Explorer/Discord/Desktop |
| **Music & Lyrics** | Basic play/pause title only | **Windows GSMTC + LRCLIB multi-provider karaoke lyrics**, album-art ambient glow & ±0.5s sync |
| **Privacy & Telemetry** | Cloud accounts, telemetry pings, forced upsells | **100% local & offline-first**, open-source MIT license, zero tracking ([PRIVACY.md](PRIVACY.md)) |
| **Design Modes** | Flat black box or fixed skin | **HyperOS 4 Soft Light Glass** (live Windows Acrylic/Mica/blur dials) **+ independent `#000` OLED Dark Mode** |

<details>
<summary><strong>🧠 Peek Under the Hood — How Smart States Flow Without Lag</strong></summary>

<br/>

```mermaid
flowchart LR
    Rest["🐾 Quiet Resting Pill<br/>Clock · Date · Mascot"] -->|"Smart Proximity<br/>(Tabs behind notch)"| Slim["✨ Minimalist Sliver"]
    Rest -->|"Audio / Pomo Active"| Live["🎵 Live Dynamic Island<br/>Art · Ring · Lyrics"]
    Rest -->|"Click Hide Pill"| Min["➖ 4.5px Stealth Line"]
    Rest -->|"Hover / Click / Drag File"| Hub["🏠 Expanded Studio<br/>10 Customizable Pages"]
    Live -->|"New Toast / Vol / Brightness"| Peek["🔔 Ambient Idle Peek"]
    Peek -->|"Auto-glide back"| Live
    Hub -->|"5s Hold Gesture"| Pos["📍 Dock Left · Center · Right"]
    Rest -->|"F11 Fullscreen App"| Gone["🎮 Auto-Hidden (Zero Interference)"]
```

</details>

---

## 🌟 Pros & Everyday Advantages

<details open>
<summary><strong>Why users keep Notchiey pinned at the top of their screen every day</strong></summary>

<br/>

- **🪶 Featherlight Native Architecture:** Core window positioning, global hotkey (`Alt + N`), Windows audio capture (`WASAPI`), media sessions (`GSMTC`), clipboard/OLE drag-drop (`SHDoDragDrop`), and hardware stats run natively in **Rust**.
- **🪟 Zero Window-Edge Annoyance:** When resting or dismissed with **Hide**, Windows sets `WS_EX_TRANSPARENT` click-through outside the tiny pill — your top browser tabs, close buttons, and menus work right underneath without fighting you.
- **🎮 Gamer & Movie Safe:** **Auto-Hide on Fullscreen** detects F11 browsers, full-screen videos, and games independently per monitor so the overlay disappears cleanly when you want pure immersion.
- **🖥️ True Multi-Monitor Intelligence:** Choose **Primary Display**, **All Monitors**, or **Custom Selected Displays** — each monitor tracks its own DPI scaling and hover state independently.
- **📂 Clipboard & Drag Superpowers:** Screenshot a bug with `Win+Shift+S`, hover Shelf, hit `Ctrl+V` (or click **Paste**), then drag that PNG card straight into GitHub, Slack, Discord, or Figma — no hunting inside `%Temp%` folders.
- **🌈 Cozy Aesthetic Discipline:** Hand-tuned spring physics, ambient album-art aurora diffusion, optional **0 px crystal clear blur**, and **pure `#000000` OLED Dark Mode** toggleable *separately* for the Notch and Control Center.
- **🔐 Respectful Onboarding & Full Control:** A gentle 4-step tour introduces key settings once on first launch, and an clean built-in **Uninstall Assistant** lets you remove startup keys, cache, or personal data neatly whenever you wish.

</details>

---

## 🧩 Explore All 10 Living Modules

Click any module below to explore what lives inside it:

<details>
<summary><strong>1. 🏠 Home Hub & Idle Chrono Bar</strong> — <em>Your personal command strip</em></summary>

- **Customizable Chrono Wings:** Show Time (`12h`/`24h`), Date (`Minimal` or `Full`), Year, and even swap Time & Date sides around your mascot.
- **Top Control Row:** Live seconds digital clock, animated Mascot card (click to pat!), **Battery %** chip, local **Open-Meteo Weather** pill (`°C`/`°F`), 1-click **Share** card, **Pin Open**, and **Settings** gear.
- **Hourly Spark Card:** Rotating motivational lines & cozy dev jokes refreshing automatically every hour (with a 1-click **Hide Quote** button that morphs Home into an ultra-compact workspace!).
- **Adaptive Dock + Recent Windows Apps:** Jump directly to any enabled section and launch your **most recently used Windows apps** with native `.exe` icons fetched right from Windows.
- **Quick Hide & Power:** Shrink to a minimal hairline sliver (**Hide**) or close cleanly (**Off**).

</details>

<details>
<summary><strong>2. 🎵 Media Studio & Karaoke Lyrics</strong> — <em>Feel your music visually</em></summary>

- Syncs seamlessly with **Spotify, YouTube, Apple Music Web, Chrome, Edge, VLC**, and any Windows `GSMTC` source.
- Dynamic **album-art aurora wash** & tactile audio-reactive equalizer bars driven by live `WASAPI` peak telemetry.
- **Live Synced Lyrics:** Powered by **LRCLIB** with automatic fallback matching, clickable timestamp seeking, word-by-word karaoke highlighting when supported, `±0.5s` manual offset nudge, pinned wide reader view (`600px`), and **Compact Idle 1-Line Lyrics** while the notch is resting.

</details>

<details>
<summary><strong>3. 📂 Celestial File Shelf</strong> — <em>Pocket teleportation for files</em></summary>

- **Drop In:** Drag files or folders from Desktop/Explorer onto the collapsed or expanded notch from anywhere on screen — even row-1 icons.
- **Pick or Paste:** Click **Add** for a native multi-file Windows dialog, or press `Ctrl+V` / click **Paste** to capture Explorer files (`CF_HDROP`), Snipping Tool screenshots (`PNG`/`CF_DIB`), copied paths (`Ctrl+Shift+C`), or text snippets as instant `.txt` notes.
- **Drag Out Anywhere:** Grab one file or click **All** to multi-select, then drag straight onto Desktop, Explorer folders, emails, or web upload boxes (`SHDoDragDrop`).
- Double-click any card to open, right-click to **Reveal in Explorer**, or press `Delete` to clear selected cards.

</details>

<details>
<summary><strong>4. 🍅 Pomodoro Focus Studio</strong> — <em>Deep work with cozy rain</em></summary>

- Instant `25/5`, `50/10`, and `90/20` focus presets with circular SVG progress ring (mirrored inside the **Dynamic Island Live Pill** when resting!).
- Optional **Auto-start Break**, gentle harmonic chimes, and built-in procedural **Ambient Rain** soundscapes with dedicated volume mixer.

</details>

<details>
<summary><strong>5. 💧 Hydration Water Tracker</strong> — <em>Stay refreshed gently</em></summary>

- Interactive liquid-fill progress tank with custom daily targets (ml), per-cup increments, timed hydration reminders, tap sound feedback, and automatic midnight daily reset.

</details>

<details>
<summary><strong>6. ✅ Quick To-Do List & 📅 Compact Calendar</strong> — <em>Daily flow without opening heavy apps</em></summary>

- **To-Do List:** Add tasks inline right inside the notch, check them off with spring animations, switch between compact horizontal chips or vertical checklists, and persist across restarts.
- **Calendar:** Interactive week strip or expandable `520px` full month view (`Expand Calendar`), complete with date notes/events synced live to Control Center.

</details>

<details>
<summary><strong>7. 🔔 Live Notification Center & Ambient Peeks</strong> — <em>Calm awareness</em></summary>

- Captures native Windows notifications locally into filterable **All · Social · Apps · System · Network** tabs.
- Brief idle **Toast Peeks** surface new messages, **Volume** changes, **Brightness** sliders, **Bluetooth**, **Caps Lock**, and **Power** events without stealing focus from what you're doing.

</details>

<details>
<summary><strong>8. 📈 Live System Telemetry</strong> — <em>Hardware pulse on demand</em></summary>

- Real-time sparklines for **CPU %**, **RAM usage**, **Network Rx/Tx throughput**, **Battery state**, **Wi-Fi/LAN**, and **Bluetooth** status styled automatically in your active accent colors.

</details>

<details>
<summary><strong>9. ⊞ Custom Shortcuts Launchpad</strong> — <em>One-tap superpowers</em></summary>

- **3 Instant Quick Pills:** Toggle **System Mute/Sound**, **Toast Alerts**, and **Auto-hide on Fullscreen** in a single click.
- **12+ Custom Tiles:** Launch **Websites**, **Apps / Protocols** (`spotify:`, `notepad.exe`), **Folders**, or **System Actions** (`Screen Snip`, `Terminal`, `Sound Settings`, `Downloads`) with 16+ curated icons and reorderable grid tiles.

</details>

<details>
<summary><strong>10. 🐾 Living Mascots (`Neko`, `Mochi`, `Kitsune`)</strong> — <em>Personality in 3 styles</em></summary>

- Switch anytime between glowing cyber-cat **Neko**, squishy pastel **Mochi** (which subtly bounces to music beats!), and mystical diamond-eyed **Kitsune**.
- Reacts with `happy`, `surprised`, `party`, and `sleepy` moods based on your music, tasks, system events, or pats — plus an **optional cursor eye-tracking toggle** (`Eyes Follow Mouse Cursor`).

</details>

---

## 🎨 Endless Customization Playground

Make Notchiey look moody, pastel, clinical, cyberpunk, or invisible — **literally every layer has its own dials:**

<details open>
<summary><strong>✨ Interactive Style Matrix — Pick Your Vibe</strong></summary>

<br/>

| Layer | What You Can Customize |
| :--- | :--- |
| **🎨 9 Curated Palettes + Custom** | `MangNime Dusk` · `Matcha Emerald` · `Racing Red` · `Sunset` · `Ice Blue` · `Sakura` · `Grape` · `Mint` · `Amber` — **plus any 3 custom hex colors (`C1 / C2 / C3`)** |
| **🪟 Surface & Blur Physics** | Backdrop (`Acrylic` · `Mica` · `Mica Alt` · `Clear / No Blur`), Window Tint Opacity, Notch Base Opacity, Card Opacity, Card Blur (`px`), Button Opacity, Button Blur (`px`), and Specular Glass Rim Intensity |
| **🖤 Independent OLED Dark** | Turn on **Solid Pure `#000` OLED Dark Mode** independently for the **Notch**, for **Control Center Settings**, or both! |
| **📐 Shape & Screen Placement** | Toggle **Dynamic Island Floating Capsule** vs **Flush Top Cutout** · Dock **Left / Center / Right** via Settings or 5-second Hold · Set **Hover** vs **Click** open mode |
| **🧭 Section Choreography** | Show/hide any of the **10 notch sections**, drag/reorder them into your own sequence, toggle infinite **Scroll Wrap** & **Invert Wheel**, and move dot indicators (`Left` / `Center` / `Right`) |
| **🕒 Chrono & Home Zen** | Toggle seconds, weather city & `°C`/`°F`, quote visibility (**Minimal Home Bar**), nav icons bar, recent Windows apps bar, 12h/24h clock, year pill, and Time/Date wing swap |
| **🌍 Global Localization** | Instant live switching across **17 languages** (`Auto OS`, `English`, `Indonesian`, `Japanese`, `Korean`, `Spanish`, `German`, `Dutch`, `French`, `Russian`, `简体中文`, `繁體中文`, `Malay`, `Filipino`, `Thai`, `Vietnamese`, `Hindi`) |

</details>

---

## ⌨️ Quick Gestures & Cheat Sheet

| Action | How to Trigger |
| :--- | :--- |
| **Toggle Notch Anywhere** | Press **`Alt + N`** (multi-monitor cursor-aware) |
| **Move Left / Center / Right** | **Hold click ~5 seconds** on Notch background (or open **Settings -> General**) |
| **Switch Notch Sections** | **Mouse wheel** over open Notch, click bottom dots, or click `<` / `>` arrows |
| **Hide to Thin 4.5 px Line** | Click **Hide** on Home Hub (hover & click sliver to bring it right back) |
| **Quick Paste to File Shelf** | Open **File Shelf** and press **`Ctrl + V`** (or click **Paste** / **Add**) |
| **Multi-Select / Delete Shelf Cards** | **`Ctrl + A`** to select all, **`Shift + Click`** range select, **`Delete`** to remove |
| **Reveal File in Explorer** | **Right-click** any card in File Shelf (`Double-click` opens it) |
| **Nudge Lyrics Timing** | Use **`-0.5s` / `+0.5s`** controls inside **Lyrics** view |
| **Search Any Setting Fast** | Open **Control Center** (`Settings`) and press **`/`** |

---

<div align="center">

### 💫 Ready to Upgrade the Top Edge of Your Screen?

<a href="https://notchiey.vercel.app">
  <img src="https://img.shields.io/badge/Visit%20Interactive%20Site-notchiey.vercel.app-FFB7C5?style=for-the-badge" alt="Visit Website" />
</a>
&nbsp;
<a href="https://github.com/ilham786/Notchiey/releases/latest">
  <img src="https://img.shields.io/badge/Download%20Windows%20Installer-v3.1.7-A2E4F5?style=for-the-badge" alt="Download Installer" />
</a>

<br/><br/>

Crafted with care by **ILHAM FAROOQUE**
<br/>
<a href="https://github.com/ilham786">GitHub</a> &middot;
<a href="https://www.instagram.com/relativistic.dev/">Instagram</a> &middot;
<a href="https://www.youtube.com/@ilhamfarooque">YouTube</a> &middot;
<a href="LICENSE">MIT License</a> &middot;
<a href="PRIVACY.md">Privacy Policy</a>

</div>
