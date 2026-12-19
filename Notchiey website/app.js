(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const state = {
    pageIndex: 0,
    resting: false,
    dynamicIsland: false,
    oledNotch: false,
    obsidianPage: false,
    notifCat: "all",
    showOnboard: true,
    hoverOpen: true,
    showClock: true,
    scrollWrap: false,
    ctrlTab: "essentials",
    playing: true,
    pinned: false,
    quoteIndex: 0,
    waterCups: 5,
    palette: { name: "Notchiey Cyan", c1: "#38bdf8", r1: "56, 189, 248", c2: "#818cf8", r2: "129, 140, 248" },
    todos: [
      { text: "Polish Liquid Glass optics", done: true },
      { text: "Ship Notchiey v3.1.7 release", done: false },
      { text: "Drink 250ml water", done: false },
    ],
    activePeek: null,
  };

  const PALETTES = [
    { name: "Notchiey Cyan", c1: "#38bdf8", r1: "56, 189, 248", c2: "#818cf8", r2: "129, 140, 248" },
    { name: "Apple Azure", c1: "#007aff", r1: "0, 122, 255", c2: "#5856d6", r2: "88, 86, 214" },
    { name: "Emerald Pulse", c1: "#10b981", r1: "16, 185, 129", c2: "#06b6d4", r2: "6, 182, 212" },
    { name: "MangNime Violet", c1: "#8b5cf6", r1: "139, 92, 246", c2: "#ec4899", r2: "236, 72, 153" },
    { name: "Sunset Amber", c1: "#f59e0b", r1: "245, 158, 11", c2: "#ef4444", r2: "239, 68, 68" },
  ];

  const QUOTES = [
    "Quick reminder: one honest twenty-minute sprint can flip your whole day around — you are closer than you think.",
    "Gentle nudge: drinking water and relaxing your shoulders unlocks better thinking — one click at a time.",
    "Build quietly with taste; details nobody asks for are the ones people remember most.",
  ];

  const NOTCH_PAGES = [
    { id: "home", label: "Home Hub" },
    { id: "music", label: "Music & Lyrics" },
    { id: "pomo", label: "Pomodoro" },
    { id: "water", label: "Water Tracker" },
    { id: "shelf", label: "File Shelf" },
    { id: "todo", label: "To-Do List" },
    { id: "calendar", label: "Calendar" },
    { id: "notifications", label: "Notifications" },
    { id: "system", label: "System Stats" },
    { id: "shortcuts", label: "Shortcuts" },
  ];

  const PEEK_TRIGGERS = [
    { label: "Volume · 72%", badge: "VOL", title: "Speakers · 72%", sub: "Windows Audio Mixer" },
    { label: "Brightness · 85%", badge: "SUN", title: "Display Brightness · 85%", sub: "Primary Monitor" },
    { label: "Mic Unmuted", badge: "MIC", title: "Microphone Live", sub: "Privacy indicator active" },
    { label: "Fast Charging", badge: "77%", title: "AC Power Connected", sub: "Estimated 28 min to full" },
    { label: "Bluetooth Connected", badge: "BT", title: "AirPods Pro Connected", sub: "Battery 92%" },
    { label: "Caps Lock", badge: "ABC", title: "Caps Lock On", sub: "Keyboard State" },
    { label: "Num Lock", badge: "123", title: "Num Lock Active", sub: "Numpad Enabled" },
    { label: "Keyboard · ENG", badge: "EN", title: "Layout · English (US)", sub: "Alt+Shift Switch" },
    { label: "Clipboard Saved", badge: "CLP", title: "Copied Text Captured", sub: "Ready to paste" },
    { label: "USB Drive Ready", badge: "USB", title: "SanDisk Extreme (E:)", sub: "Removable drive mounted" },
    { label: "Wi-Fi Connected", badge: "NET", title: "Wi-Fi 6E Connected", sub: "5 GHz · 866 Mbps" },
    { label: "Battery Saver", badge: "15%", title: "Battery Low Alert", sub: "Plug in charger soon" },
  ];

  const FAQS = [
    {
      q: "How much RAM and CPU does Notchiey use in the background?",
      a: "Notchiey compiles to a native Rust binary paired with Tauri v2 WebView2, idling around ~33 MB RAM on Windows 11 with deferred post-boot initialization so cold start never lags your desktop.",
    },
    {
      q: "Does Notchiey block browser tabs or fullscreen games?",
      a: "No. Win32 WM_NCHITTEST Smart Proximity monitors top-edge chrome per display—keeping the resting mascot clear over empty titlebars while shrinking automatically over crowded tabs, and hiding cleanly during fullscreen video or games.",
    },
    {
      q: "How does the First-Time Quick Essentials guide work?",
      a: "On a fresh install only, Control Center opens calmly after boot finishes with a compact inline card for Startup, Open Mode, Solid OLED Dark, and Clock. Dismissing it, clicking Done, or closing the window records has_completed_onboarding locally so it never interrupts you again.",
    },
    {
      q: "Are my Windows notifications, recent apps, or files uploaded anywhere?",
      a: "Never. Notifications, GSMTC media metadata, system hardware stats, file shelf paths, and recent app icons are processed 100% in local RAM. Only optional weather (Open-Meteo), song lyrics (LRCLIB), and GitHub release checks use HTTPS.",
    },
    {
      q: "Can I use Solid OLED Dark Mode without changing Control Center?",
      a: "Yes. Solid OLED Dark Mode can be toggled independently for the top Notch and the Control Center window, or mixed with native Windows 11 Acrylic, Mica, Mica Alt, and Clear glass effects.",
    },
    {
      q: "Why does Windows show 'Windows protected your PC' (SmartScreen)?",
      a: "The official Microsoft Store edition is signed by Microsoft and installs with zero SmartScreen warnings and automatic background updates. Only the optional direct GitHub .exe installer shows SmartScreen because it is an unsigned MIT open-source build—you can verify its SHA-256 checksum on the Direct Installer tab before clicking More info -> Run anyway.",
    },
    {
      q: "How do I uninstall Notchiey cleanly?",
      a: "Open Control Center -> Uninstall to inspect exact install size, WebView2 cache, user config folder, and startup registration—and run clean one-click removal anytime.",
    },
  ];

  function applyPalette(p) {
    state.palette = p;
    const r = document.documentElement;
    r.style.setProperty("--accent", p.c1);
    r.style.setProperty("--accent-rgb", p.r1);
    r.style.setProperty("--accent-2", p.c2);
    r.style.setProperty("--accent-2-rgb", p.r2);
  }

  function nowParts() {
    const d = new Date();
    return {
      hh: String(d.getHours()).padStart(2, "0"),
      mm: String(d.getMinutes()).padStart(2, "0"),
      ss: String(d.getSeconds()).padStart(2, "0"),
      wd: d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase(),
      mo: d.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
      dy: d.getDate(),
      yr: d.getFullYear(),
    };
  }

  function tickClock() {
    const t = nowParts();
    const hm = document.getElementById("simLiveHm");
    const ss = document.getElementById("simLiveSs");
    const ds = document.getElementById("simLiveDate");
    const petTime = document.getElementById("simPetTime");
    const petWd = document.getElementById("simPetWd");
    const petDay = document.getElementById("simPetDay");
    if (hm) hm.textContent = `${t.hh}:${t.mm}`;
    if (ss) ss.textContent = `:${t.ss}`;
    if (ds) ds.textContent = `${t.wd} · ${t.mo} ${t.dy}, ${t.yr}`;
    if (petTime) petTime.textContent = `${t.hh}:${t.mm}`;
    if (petWd) petWd.textContent = t.wd;
    if (petDay) petDay.textContent = String(t.dy);
  }

  // ── 60fps Scroll Effects & Mobile Nav Auto-Close ──
  const orb1 = document.getElementById("orb1");
  const orb2 = document.getElementById("orb2");
  const scrollBar = document.getElementById("scrollBar");
  const navWrap = document.getElementById("navWrap");
  const heroEmblem = document.getElementById("heroEmblem");
  const simStage = document.getElementById("simStage");
  const navLinks = Array.from(document.querySelectorAll("#navLinks a"));
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      const colEl = document.getElementById("mainNavCollapse");
      if (colEl?.classList.contains("show") && window.bootstrap?.Collapse) {
        window.bootstrap.Collapse.getOrCreateInstance(colEl).hide();
      }
    });
  });

  let scrollRaf = 0;
  function updateScrollEffects() {
    scrollRaf = 0;
    const y = window.scrollY || 0;
    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(1, Math.max(0, y / docH));
    if (scrollBar) scrollBar.style.transform = `scaleX(${pct.toFixed(4)})`;
    if (navWrap) navWrap.classList.toggle("scrolled", y > 24);

    if (!reducedMotion) {
      if (orb1) orb1.style.transform = `translate3d(0, ${(y * 0.14).toFixed(1)}px, 0)`;
      if (orb2) orb2.style.transform = `translate3d(0, ${(-y * 0.11).toFixed(1)}px, 0)`;
      if (heroEmblem) {
        const sc = Math.max(0.86, 1 - y * 0.00045);
        heroEmblem.style.transform = `translate3d(0, ${(y * 0.08).toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
      }
      if (simStage) {
        const rect = simStage.getBoundingClientRect();
        const midDelta = (rect.top + rect.height / 2 - window.innerHeight / 2) / window.innerHeight;
        const stageScale = 1 - Math.abs(Math.max(-0.5, Math.min(0.5, midDelta))) * 0.025;
        simStage.style.transform = `scale(${stageScale.toFixed(4)})`;
      }
    }

    let currentId = sections[0]?.id || "";
    const triggerY = window.innerHeight * 0.36;
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= triggerY) currentId = sec.id;
    }
    navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${currentId}`));
  }

  window.addEventListener("scroll", () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollEffects);
  }, { passive: true });

  const revealEls = document.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && !reducedMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.08 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("in"));
  }

  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".glass-card, .sculpt-card");
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    }
  });

  // ── Authentic 1:1 Notchiey Hardware Cutout Renderer ──
  const simNotch = document.getElementById("simNotch");
  let peekTimer = null;

  function triggerPeekToast(title, sub = "Native System Peek", badge = "SYS") {
    state.activePeek = { title, sub, badge };
    renderSimNotch();
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => {
      state.activePeek = null;
      renderSimNotch();
    }, 2400);
  }

  function stepPage(delta) {
    if (state.scrollWrap) {
      state.pageIndex = (state.pageIndex + delta + NOTCH_PAGES.length) % NOTCH_PAGES.length;
    } else {
      state.pageIndex = Math.max(0, Math.min(NOTCH_PAGES.length - 1, state.pageIndex + delta));
    }
    state.resting = false;
    state.activePeek = null;
    renderSimNotch();
  }

  function renderSimNotch() {
    if (!simNotch) return;
    const t = nowParts();
    const page = NOTCH_PAGES[state.pageIndex];

    simNotch.classList.toggle("solid-oled", state.oledNotch);
    simNotch.setAttribute("data-island", state.dynamicIsland ? "1" : "0");

    const modeBadge = document.getElementById("simModeBadge");
    if (modeBadge) {
      modeBadge.textContent = state.activePeek
        ? `Peek · ${state.activePeek.title}`
        : state.resting
          ? `Idle Pill · Click or Hover to Expand`
          : `${page.label} (${state.pageIndex + 1}/10)`;
    }

    if (state.activePeek) {
      simNotch.setAttribute("data-state", "peek");
      simNotch.innerHTML = `
        <div class="mn-peek-inner">
          <div style="display:flex;align-items:center;gap:11px;min-width:0;">
            <div class="mn-peek-badge">${state.activePeek.badge}</div>
            <div style="min-width:0;">
              <div style="font-size:12.5px;font-weight:750;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${state.activePeek.title}</div>
              <div style="font-size:10.5px;color:rgba(226,232,240,0.68);">${state.activePeek.sub}</div>
            </div>
          </div>
          <span class="mono" style="font-size:10px;color:var(--accent);font-weight:700;">LIVE</span>
        </div>`;
      return;
    }

    if (state.resting) {
      simNotch.setAttribute("data-state", "pet");
      simNotch.innerHTML = `
        <div class="mn-pet-row" title="Click to expand Notchiey">
          ${state.showClock ? `<span class="mn-date-chip"><span id="simPetWd">${t.wd}</span><span class="mn-date-num" id="simPetDay">${t.dy}</span></span><span class="mn-sep-dot"></span>` : ""}
          <div class="mn-pet-eyes">
            <span class="mn-ear-l"></span><span class="mn-ear-r"></span>
            <span class="mn-eye-oval l"></span><span class="mn-eye-oval r"></span>
          </div>
          ${state.showClock ? `<span class="mn-sep-dot"></span><span class="mono" id="simPetTime" style="font-size:12px;">${t.hh}:${t.mm}</span>` : ""}
        </div>`;
      return;
    }

    simNotch.setAttribute("data-state", page.id);

    let bodyHtml = "";
    if (page.id === "home") {
      bodyHtml = `
        <div class="mn-home-top">
          <div class="mn-home-id">
            <div class="mn-mascot-tile">
              <div class="mn-pet-eyes" style="transform:scale(.85);">
                <span class="mn-ear-l"></span><span class="mn-ear-r"></span>
                <span class="mn-eye-oval l"></span><span class="mn-eye-oval r"></span>
              </div>
            </div>
            <div>
              <div class="mn-clock-main mono"><span id="simLiveHm">${t.hh}:${t.mm}</span><span class="mn-clock-sec" id="simLiveSs">:${t.ss}</span></div>
              <div class="mn-date-sub" id="simLiveDate">${t.wd} · ${t.mo} ${t.dy}, ${t.yr}</div>
            </div>
          </div>
          <div class="mn-top-badges">
            <span class="mn-chip" style="color:#4ade80;">77%</span>
            <span class="mn-chip">15°C</span>
            <button class="mn-chip" id="simShareBtn" type="button">Share</button>
            <button class="mn-chip icon" id="simPinBtn" type="button" title="Pin expanded" style="${state.pinned ? "border-color:var(--accent);color:var(--accent);" : ""}">P</button>
            <button class="mn-chip icon" id="simCfgBtn" type="button" title="Jump to Control Center">⚙</button>
          </div>
        </div>
        <div class="mn-glow-line"></div>
        <div class="mn-quote-box">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span class="mn-quote-spark">✦</span>
            <span style="white-space:normal;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${QUOTES[state.quoteIndex]}</span>
          </div>
          <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
            <span class="mono" style="font-size:9px;opacity:.65;">27m</span>
            <button class="mn-chip icon" id="simNextQuote" type="button" title="Next quote">↻</button>
          </div>
        </div>
        <div class="mn-glow-line"></div>
        <div class="mn-home-bottom">
          <div class="mn-sec-icons">
            ${[1, 2, 3, 4, 5, 6, 7].map((i) => `<button class="mn-ico-btn" data-jump="${i}" type="button" title="${NOTCH_PAGES[i].label}">${i === 1 ? "♪" : i === 2 ? "◷" : i === 3 ? "💧" : i === 4 ? "▢" : i === 5 ? "✓" : i === 6 ? "▤" : "🔔"}</button>`).join("")}
          </div>
          <div class="mn-recent-apps">
            <span class="mn-app-ico" title="Google Chrome" style="color:#60a5fa;">G</span>
            <span class="mn-app-ico" title="VS Code" style="color:#38bdf8;">VS</span>
            <span class="mn-app-ico" title="Notepad" style="color:#93c5fd;">N</span>
            <span class="mn-app-ico" title="Spotify" style="color:#4ade80;">S</span>
          </div>
          <div style="display:flex;gap:5px;">
            <button class="mn-hide-btn" id="simHideBtn" type="button">Hide</button>
            <button class="mn-off-btn" type="button" id="simOffBtn">Off</button>
          </div>
        </div>`;
    } else if (page.id === "music") {
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;margin:auto 0;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="width:52px;height:52px;border-radius:14px;background:radial-gradient(circle at 30% 30%, var(--accent), #1e1b4b);box-shadow:0 0 24px -4px rgba(var(--accent-rgb),0.75);display:grid;place-items:center;font-size:20px;">♪</div>
            <div>
              <div style="font-size:13.5px;font-weight:750;">Starlight Nocturne</div>
              <div style="font-size:11px;color:rgba(226,232,240,0.68);">Midnight Waves · LRCLIB Synced</div>
              <div style="font-size:10.5px;color:var(--accent);margin-top:4px;">"Drifting over silver clouds above..."</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <button class="mn-chip icon" type="button">⏮</button>
            <button class="mn-chip" id="simPlayBtn" type="button" style="background:rgba(var(--accent-rgb),0.26);border-color:var(--accent);">${state.playing ? "Pause" : "Play"}</button>
            <button class="mn-chip icon" type="button">⏭</button>
          </div>
        </div>`;
    } else if (page.id === "shelf") {
      bodyHtml = `
        <div style="font-size:11.5px;font-weight:750;margin-bottom:6px;display:flex;justify-content:space-between;">
          <span>File <span style="color:var(--accent);">Shelf</span></span>
          <span class="mono" style="font-size:9.5px;opacity:.62;">Celestial Wave Ready</span>
        </div>
        <div class="mn-shelf-wave">
          <div style="font-size:12px;font-weight:700;">Drop files, click Select, or press Ctrl+V</div>
          <div style="font-size:9.5px;opacity:.75;margin-top:2px;">Click = select &middot; Double-click = open &middot; Drag = move out</div>
        </div>`;
    } else if (page.id === "notifications") {
      const notifs = [
        { cat: "social", app: "WhatsApp", text: "Ilham: New v3.1.7 notch feels unreal!" },
        { cat: "system", app: "Windows", text: "Battery health check completed" },
        { cat: "apps", app: "GitHub", text: "v3.1.7 release workflow passed" },
        { cat: "network", app: "Wi-Fi 6E", text: "Connected · 866 Mbps" },
      ].filter((n) => state.notifCat === "all" || n.cat === state.notifCat);
      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:10px;font-weight:800;letter-spacing:.08em;">NOTIFICATIONS</span>
          <div style="display:flex;gap:4px;">
            ${["all", "social", "apps", "system", "network"].map((c) => `<button class="mn-chip" data-ncat="${c}" type="button" style="height:19px;font-size:9px;${state.notifCat === c ? "background:rgba(var(--accent-rgb),0.28);border-color:var(--accent);" : ""}">${c.toUpperCase()}</button>`).join("")}
          </div>
        </div>
        <div style="display:grid;gap:6px;margin-bottom:4px;">
          ${notifs.slice(0, 3).map((n) => `<div style="display:flex;justify-content:space-between;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);font-size:11px;"><b>${n.app}</b><span style="opacity:.78;">${n.text}</span></div>`).join("")}
        </div>`;
    } else if (page.id === "system") {
      bodyHtml = `
        <div style="font-size:10px;font-weight:800;letter-spacing:.08em;margin-bottom:8px;">SYSTEM TELEMETRY</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:6px;">
          <div style="padding:9px 11px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);"><small style="opacity:.65;font-size:9.5px;">CPU</small><div class="mono" style="font-size:14px;font-weight:800;color:var(--accent);">14% · 3.8 GHz</div></div>
          <div style="padding:9px 11px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);"><small style="opacity:.65;font-size:9.5px;">RAM</small><div class="mono" style="font-size:14px;font-weight:800;">6.4 / 16 GB</div></div>
          <div style="padding:9px 11px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);"><small style="opacity:.65;font-size:9.5px;">NETWORK</small><div style="font-size:12px;font-weight:700;">Wi-Fi 6E · 5 GHz</div></div>
          <div style="padding:9px 11px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);"><small style="opacity:.65;font-size:9.5px;">BLUETOOTH</small><div style="font-size:12px;font-weight:700;color:#4ade80;">Connected</div></div>
        </div>`;
    } else if (page.id === "water") {
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;margin:auto 0;">
          <div>
            <div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:var(--accent);">WATER TRACKER</div>
            <div class="mono" style="font-size:20px;font-weight:800;">${state.waterCups * 250} / 1500 ml</div>
            <div style="font-size:11px;opacity:.7;">${state.waterCups} of 6 cups today</div>
          </div>
          <button class="mn-chip" id="simDrinkBtn" type="button" style="height:30px;padding:0 14px;background:rgba(var(--accent-rgb),0.26);border-color:var(--accent);">+250 ml Cup</button>
        </div>`;
    } else if (page.id === "todo") {
      bodyHtml = `
        <div style="display:grid;gap:5px;margin:auto 0;">
          ${state.todos.map((td, idx) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,0.06);font-size:11.5px;"><span style="text-decoration:${td.done ? "line-through" : "none"};opacity:${td.done ? 0.55 : 1};">${td.text}</span><button class="mn-chip" data-todo="${idx}" type="button" style="height:20px;">${td.done ? "✓" : "Done"}</button></div>`).join("")}
        </div>`;
    } else if (page.id === "pomo") {
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;margin:auto 0;">
          <div>
            <div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:var(--accent);">POMODORO FOCUS</div>
            <div class="mono" style="font-size:24px;font-weight:800;">24:18</div>
            <div style="font-size:11px;opacity:.7;">Preset 25/5 · Soft Rain Ambience Ready</div>
          </div>
          <span class="mn-chip" style="height:28px;border-color:var(--accent);color:var(--accent);">Running</span>
        </div>`;
    } else if (page.id === "calendar") {
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin:auto 0;">
          <div>
            <div style="font-size:10px;font-weight:800;letter-spacing:.08em;color:var(--accent);">CALENDAR · ${t.wd} ${t.dy}</div>
            <div style="font-size:14px;font-weight:750;">Design &amp; Release Sync · 14:00</div>
            <div style="font-size:11px;opacity:.7;">Reminder 10 min before · Auto Holiday Region</div>
          </div>
          <span class="mn-chip">Weekly</span>
        </div>`;
    } else {
      bodyHtml = `
        <div style="font-size:10px;font-weight:800;letter-spacing:.08em;margin-bottom:8px;">QUICK SHORTCUTS</div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:auto 0;">
          ${["GitHub", "Spotify", "Downloads", "Terminal"].map((s) => `<div style="padding:10px 6px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);text-align:center;font-size:11px;font-weight:700;">${s}</div>`).join("")}
        </div>`;
    }

    simNotch.innerHTML = `
      <div class="mn-expanded">
        <button class="mn-arrow l" id="simPrevArr" type="button" aria-label="Previous section">‹</button>
        <button class="mn-arrow r" id="simNextArr" type="button" aria-label="Next section">›</button>
        ${bodyHtml}
        <div class="mn-bottom-meta">
          <div class="mn-credit-micro"><span>✦</span> BY ILHAM FAROOQUE</div>
          <div class="mn-dots">
            ${NOTCH_PAGES.map((p, idx) => `<button type="button" class="mn-dot ${idx === state.pageIndex ? "active" : ""}" data-dot="${idx}" title="${p.label}" aria-label="${p.label}"></button>`).join("")}
          </div>
        </div>
      </div>`;

    simNotch.querySelector("#simPrevArr")?.addEventListener("click", (e) => { e.stopPropagation(); stepPage(-1); });
    simNotch.querySelector("#simNextArr")?.addEventListener("click", (e) => { e.stopPropagation(); stepPage(1); });
    simNotch.querySelectorAll("[data-dot]").forEach((d) => {
      d.addEventListener("click", (e) => { e.stopPropagation(); state.pageIndex = Number(d.dataset.dot); renderSimNotch(); });
    });
    simNotch.querySelectorAll("[data-jump]").forEach((b) => {
      b.addEventListener("click", (e) => { e.stopPropagation(); state.pageIndex = Number(b.dataset.jump); renderSimNotch(); });
    });
    simNotch.querySelector("#simNextQuote")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.quoteIndex = (state.quoteIndex + 1) % QUOTES.length;
      renderSimNotch();
    });
    simNotch.querySelector("#simPinBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.pinned = !state.pinned;
      renderSimNotch();
    });
    simNotch.querySelector("#simCfgBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      document.getElementById("control-center")?.scrollIntoView({ behavior: "smooth" });
    });
    simNotch.querySelector("#simShareBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerPeekToast("Notchiey Link Ready", "Copied github.com/ilham786/Notchiey", "↗");
    });
    simNotch.querySelector("#simHideBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.resting = true;
      renderSimNotch();
    });
    simNotch.querySelector("#simPlayBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.playing = !state.playing;
      renderSimNotch();
    });
    simNotch.querySelector("#simDrinkBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.waterCups = (state.waterCups % 6) + 1;
      renderSimNotch();
    });
    simNotch.querySelectorAll("[data-ncat]").forEach((b) => {
      b.addEventListener("click", (e) => { e.stopPropagation(); state.notifCat = b.dataset.ncat; renderSimNotch(); });
    });
    simNotch.querySelectorAll("[data-todo]").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.todo);
        state.todos[i].done = !state.todos[i].done;
        renderSimNotch();
      });
    });
  }

  // Click idle pill -> expand cleanly
  simNotch?.addEventListener("click", () => {
    if (state.resting) {
      state.resting = false;
      renderSimNotch();
    }
  });

  // Wheel scrolling over real Notch changes sections smoothly
  let wheelCooldown = 0;
  simNotch?.addEventListener("wheel", (e) => {
    if (state.resting) return;
    e.preventDefault();
    const now = Date.now();
    if (now - wheelCooldown < 130) return;
    wheelCooldown = now;
    stepPage((e.deltaY || e.deltaX) > 0 ? 1 : -1);
  }, { passive: false });

  document.getElementById("simToggleRestBtn")?.addEventListener("click", (e) => {
    state.resting = !state.resting;
    state.activePeek = null;
    e.currentTarget.classList.toggle("active", state.resting);
    renderSimNotch();
  });
  document.getElementById("simToggleIslandBtn")?.addEventListener("click", (e) => {
    state.dynamicIsland = !state.dynamicIsland;
    e.currentTarget.classList.toggle("active", state.dynamicIsland);
    renderSimNotch();
  });
  document.getElementById("simToggleOledBtn")?.addEventListener("click", (e) => {
    state.oledNotch = !state.oledNotch;
    e.currentTarget.classList.toggle("active", state.oledNotch);
    renderSimNotch();
  });
  document.getElementById("simTriggerNotifBtn")?.addEventListener("click", () => {
    triggerPeekToast("WhatsApp · Ilham", "New message arrived just now", "WA");
  });
  document.getElementById("simTriggerVolBtn")?.addEventListener("click", () => {
    triggerPeekToast("Volume · 76%", "Speakers · Realtek Audio", "VOL");
  });

  // ── Gallery Split Compare ──
  const compareRange = document.getElementById("compareRange");
  const compareBox = document.getElementById("compareBox");
  compareRange?.addEventListener("input", () => {
    if (compareBox) compareBox.style.setProperty("--split", `${compareRange.value}%`);
  });

  // ── 12 Peek Chips ──
  const peekChips = document.getElementById("peekChips");
  if (peekChips) {
    PEEK_TRIGGERS.forEach((pk) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "peek-tag";
      b.textContent = pk.label;
      b.addEventListener("click", () => {
        triggerPeekToast(pk.title, pk.sub, pk.badge);
        document.getElementById("simulator")?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      peekChips.appendChild(b);
    });
  }

  // ── Control Center Showcase ──
  const ctrlMain = document.getElementById("ctrlMain");
  function renderControlShowcase() {
    if (!ctrlMain) return;
    document.querySelectorAll("#ctrlSide .ctrl-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.tab === state.ctrlTab);
    });

    if (state.ctrlTab === "essentials") {
      ctrlMain.innerHTML = `
        <div class="onboard-mini ${state.showOnboard ? "" : "hidden"}">
          <div class="onboard-mini-head">
            <div>
              <span class="eyebrow" style="margin-bottom:4px;"><span class="eyebrow-dot"></span> First-Time Setup · Quick Essentials</span>
              <strong style="display:block;font-size:15px;">Appears once on fresh install — never intrusive</strong>
              <small style="color:var(--text-soft);">Closes permanently on Done, Dismiss, or closing Settings.</small>
            </div>
            <button class="sim-chip-btn" style="color:var(--text);border-color:var(--hairline);" id="demoDismissOnb" type="button">Done ✓</button>
          </div>
        </div>
        ${!state.showOnboard ? `<div class="ctrl-row"><div><b>First-Time Guide Completed</b><small>Saved locally so it never reappears automatically</small></div><button class="sim-chip-btn" style="color:var(--accent);border-color:rgba(var(--accent-rgb),0.4);" id="demoResetOnb" type="button">Preview Again</button></div>` : ""}
        <div class="ctrl-row">
          <div><b>Solid OLED Dark Notch</b><small>Syncs immediately with the 1:1 Notch Simulator above</small></div>
          <button class="sw-btn ${state.oledNotch ? "on" : ""}" id="ctrlOledSw" type="button" aria-label="Solid OLED Dark"></button>
        </div>
        <div class="ctrl-row">
          <div><b>Dynamic Island Floating Mode</b><small>Detaches Notch smoothly from top screen bezel</small></div>
          <button class="sw-btn ${state.dynamicIsland ? "on" : ""}" id="ctrlIslandSw" type="button" aria-label="Dynamic Island"></button>
        </div>
        <div class="ctrl-row">
          <div><b>Loop Section Ends (Wrap)</b><small>Off by default to prevent accidental page wraparound</small></div>
          <button class="sw-btn ${state.scrollWrap ? "on" : ""}" id="ctrlWrapSw" type="button" aria-label="Scroll wrap"></button>
        </div>
        <div class="ctrl-row">
          <div><b>Show Idle Clock &amp; Date Pill</b><small>Display time &amp; date alongside reactive mascot</small></div>
          <button class="sw-btn ${state.showClock ? "on" : ""}" id="ctrlClockSw" type="button" aria-label="Show clock"></button>
        </div>`;

      ctrlMain.querySelector("#demoDismissOnb")?.addEventListener("click", () => { state.showOnboard = false; renderControlShowcase(); });
      ctrlMain.querySelector("#demoResetOnb")?.addEventListener("click", () => { state.showOnboard = true; renderControlShowcase(); });
      ctrlMain.querySelector("#ctrlOledSw")?.addEventListener("click", () => { state.oledNotch = !state.oledNotch; renderControlShowcase(); renderSimNotch(); });
      ctrlMain.querySelector("#ctrlIslandSw")?.addEventListener("click", () => { state.dynamicIsland = !state.dynamicIsland; renderControlShowcase(); renderSimNotch(); });
      ctrlMain.querySelector("#ctrlWrapSw")?.addEventListener("click", () => { state.scrollWrap = !state.scrollWrap; renderControlShowcase(); });
      ctrlMain.querySelector("#ctrlClockSw")?.addEventListener("click", () => { state.showClock = !state.showClock; renderControlShowcase(); renderSimNotch(); });
    } else if (state.ctrlTab === "appearance") {
      ctrlMain.innerHTML = `
        <div class="ctrl-row">
          <div><b>Website &amp; Notch Accent Palette</b><small>Live color synchronization across Notch cutout and Control Center</small></div>
          <div class="palette-swatches">
            ${PALETTES.map((p, i) => `<button class="swatch ${p.name === state.palette.name ? "active" : ""}" data-pal="${i}" title="${p.name}" type="button" style="background:linear-gradient(135deg, ${p.c1}, ${p.c2});"></button>`).join("")}
          </div>
        </div>
        <div class="ctrl-row">
          <div><b>Obsidian Midnight Theme</b><small>Independent dark surface for Control Center &amp; Showcase</small></div>
          <button class="sw-btn ${state.obsidianPage ? "on" : ""}" id="ctrlPageDarkSw" type="button" aria-label="Obsidian Dark"></button>
        </div>`;
      ctrlMain.querySelectorAll("[data-pal]").forEach((sw) => {
        sw.addEventListener("click", () => { applyPalette(PALETTES[Number(sw.dataset.pal)]); renderControlShowcase(); renderSimNotch(); });
      });
      ctrlMain.querySelector("#ctrlPageDarkSw")?.addEventListener("click", () => { setObsidianTheme(!state.obsidianPage); renderControlShowcase(); });
    } else {
      ctrlMain.innerHTML = `
        <div class="ctrl-row"><div><b>Install Directory</b><small class="mono">%LocalAppData%\\Notchiey\\notchiey.exe</small></div><span class="mono" style="font-size:12px;">Detected ✓</span></div>
        <div class="ctrl-row"><div><b>User Configuration</b><small class="mono">%AppData%\\Notchiey\\config.json</small></div><span class="mono" style="font-size:12px;">Local JSON</span></div>
        <div class="ctrl-row"><div><b>Clean Uninstaller Included</b><small>Stops background Notch overlays, clears auto-start keys &amp; removes cache cleanly</small></div><a class="sculpt-btn" style="padding:8px 16px;font-size:12px;" href="#download">Installer Ready</a></div>`;
    }
  }

  document.querySelectorAll("#ctrlSide .ctrl-tab").forEach((btn) => {
    btn.addEventListener("click", () => { state.ctrlTab = btn.dataset.tab; renderControlShowcase(); });
  });

  // ── FAQ Accordion ──
  const faqList = document.getElementById("faqList");
  if (faqList) {
    FAQS.forEach((f, idx) => {
      const item = document.createElement("div");
      item.className = `faq-item ${idx === 0 ? "open" : ""}`;
      item.innerHTML = `<button type="button" class="faq-q"><span>${f.q}</span><span class="faq-plus">+</span></button><div class="faq-a-wrap"><div class="faq-a-inner"><p class="faq-a">${f.a}</p></div></div>`;
      item.querySelector(".faq-q").addEventListener("click", () => item.classList.toggle("open"));
      faqList.appendChild(item);
    });
  }

  // ── Theme Toggle & Copy Build Command ──
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeIcon = document.getElementById("themeIcon");
  function setObsidianTheme(on) {
    state.obsidianPage = on;
    document.documentElement.classList.toggle("theme-obsidian", on);
    if (themeIcon) {
      themeIcon.innerHTML = on
        ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
        : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }
  }
  function trackEvent(name, data) {
    try {
      if (typeof window.va === "function") {
        window.va("event", data ? { name, ...data } : { name });
      }
    } catch {}
  }

  themeToggleBtn?.addEventListener("click", () => {
    setObsidianTheme(!state.obsidianPage);
    trackEvent("theme_toggle", { mode: state.obsidianPage ? "obsidian" : "platinum" });
    if (state.ctrlTab === "appearance") renderControlShowcase();
  });

  document.querySelector(".dl-primary-btn")?.addEventListener("click", () => {
    trackEvent("download_installer_click", { version: "3.1.7" });
  });

  document.querySelectorAll(".ending-link").forEach((el) => {
    el.addEventListener("click", () => {
      const label = el.textContent.trim();
      if (label) trackEvent("footer_link_click", { target: label });
    });
  });

  // Download Channel Switcher (Microsoft Store Default vs Direct GitHub .exe)
  const dlTabs = document.querySelectorAll("[data-dl-tab]");
  const dlPanelStore = document.getElementById("dlPanelStore");
  const dlPanelDirect = document.getElementById("dlPanelDirect");

  function switchDownloadChannel(ch) {
    const isStore = ch !== "direct";
    dlTabs.forEach((btn) => {
      const active = btn.dataset.dlTab === (isStore ? "store" : "direct");
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (dlPanelStore) {
      dlPanelStore.hidden = !isStore;
      dlPanelStore.classList.toggle("active", isStore);
    }
    if (dlPanelDirect) {
      dlPanelDirect.hidden = isStore;
      dlPanelDirect.classList.toggle("active", !isStore);
    }
    trackEvent("switch_dl_channel", { channel: isStore ? "store" : "direct" });
  }

  dlTabs.forEach((btn) => {
    btn.addEventListener("click", () => switchDownloadChannel(btn.dataset.dlTab));
  });
  document.getElementById("switchToDirectBtn")?.addEventListener("click", () => switchDownloadChannel("direct"));
  document.getElementById("switchToStoreLink")?.addEventListener("click", () => switchDownloadChannel("store"));
  document.getElementById("heroStoreBtn")?.addEventListener("click", () => trackEvent("click_microsoft_store", { src: "hero" }));
  document.getElementById("dlStorePrimaryBtn")?.addEventListener("click", () => trackEvent("click_microsoft_store", { src: "card" }));
  document.getElementById("dlStoreAppBtn")?.addEventListener("click", () => trackEvent("click_ms_store_deep_link"));

  const copyStoreIdBtn = document.getElementById("copyStoreIdBtn");
  copyStoreIdBtn?.addEventListener("click", async () => {
    trackEvent("copy_store_id");
    try {
      await navigator.clipboard.writeText("9P6PMN7JSFVT");
      const prev = copyStoreIdBtn.textContent;
      copyStoreIdBtn.textContent = "Copied ✓";
      setTimeout(() => (copyStoreIdBtn.textContent = prev), 2000);
    } catch {}
  });

  const copyCloneBtn = document.getElementById("copyCloneBtn");
  copyCloneBtn?.addEventListener("click", async () => {
    const cmd = "git clone https://github.com/ilham786/Notchiey.git && cd Notchiey && pnpm install && pnpm tauri build --bundles nsis";
    trackEvent("copy_build_command");
    try {
      await navigator.clipboard.writeText(cmd);
      const prev = copyCloneBtn.textContent;
      copyCloneBtn.textContent = "Copied CLI build steps ✓";
      setTimeout(() => (copyCloneBtn.textContent = prev), 2200);
    } catch {
      copyCloneBtn.textContent = "github.com/ilham786/Notchiey";
    }
  });

  const shaEl = document.getElementById("dlSha256");
  const copyHashBtn = document.getElementById("copyHashBtn");
  const copyVerifyCmdBtn = document.getElementById("copyVerifyCmdBtn");

  copyHashBtn?.addEventListener("click", async () => {
    const hash = (shaEl?.textContent || "").trim();
    if (!hash) return;
    trackEvent("copy_sha256");
    try {
      await navigator.clipboard.writeText(hash);
      const prev = copyHashBtn.textContent;
      copyHashBtn.textContent = "Copied ✓";
      setTimeout(() => (copyHashBtn.textContent = prev), 2000);
    } catch {}
  });

  copyVerifyCmdBtn?.addEventListener("click", async () => {
    const hash = (shaEl?.textContent || "").trim();
    const exeName = document.querySelector(".dl-primary-btn")?.getAttribute("download") || "Notchiey_3.1.7_x64-setup.exe";
    const cmd = `(Get-FileHash "$HOME\\Downloads\\${exeName}" -Algorithm SHA256).Hash -ieq "${hash}"`;
    trackEvent("copy_verify_ps");
    try {
      await navigator.clipboard.writeText(cmd);
      const prev = copyVerifyCmdBtn.textContent;
      copyVerifyCmdBtn.textContent = "Copied check ✓";
      setTimeout(() => (copyVerifyCmdBtn.textContent = prev), 2200);
    } catch {}
  });

  fetch("https://api.github.com/repos/ilham786/Notchiey/releases/latest")
    .then((r) => (r.ok ? r.json() : null))
    .then((rel) => {
      const exe = rel?.assets?.find((a) => /_x64-setup\.exe$/i.test(a.name));
      if (!exe) return;
      if (shaEl && typeof exe.digest === "string" && exe.digest.startsWith("sha256:")) {
        shaEl.textContent = exe.digest.slice(7);
      }
      const dlBtn = document.querySelector(".dl-primary-btn");
      if (dlBtn && exe.browser_download_url) {
        dlBtn.href = exe.browser_download_url;
        dlBtn.setAttribute("download", exe.name);
      }
    })
    .catch(() => {});

  applyPalette(PALETTES[0]);
  renderSimNotch();
  setInterval(tickClock, 1000);
  renderControlShowcase();
  updateScrollEffects();
})();
