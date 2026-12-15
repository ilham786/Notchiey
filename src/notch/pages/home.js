import { getIntlLocale, t } from "../../shared/i18n.js";
import { escHtml } from "../../shared/theme.js";
import { getHourlyQuote } from "./quotes_bank.js";

const { invoke } = window.__TAURI__.core;

const SECTION_NAV_META = {
  music: {
    labelKey: "sec_tile.music",
    icon: `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`,
  },
  pomo: {
    labelKey: "sec_tile.pomo",
    icon: `<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>`,
  },
  water: {
    labelKey: "sec_tile.water",
    icon: `<path d="M12 2.8s6 6.5 6 11.2a6 6 0 0 1-12 0c0-4.7 6-11.2 6-11.2z"/>`,
  },
  shelf: {
    labelKey: "sec_tile.shelf",
    icon: `<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>`,
  },
  todo: {
    labelKey: "sec_tile.todo",
    icon: `<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>`,
  },
  calendar: {
    labelKey: "sec_tile.cal",
    icon: `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>`,
  },
  notifications: {
    labelKey: "sec_tile.notif",
    icon: `<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>`,
  },
  system: {
    labelKey: "sec_tile.sys",
    icon: `<path d="M3 12h4l3-7 4 14 3-7h4"/>`,
  },
  shortcuts: {
    labelKey: "sec_tile.sc",
    icon: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`,
  },
};

function weatherIconSvg(code, isDay) {
  const c = Number(code) || 0;
  if (c === 0) {
    return isDay === 0
      ? `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>`
      : `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>`;
  }
  if (c <= 3 || c === 45 || c === 48) {
    return `<path d="M17.5 19H9a5 5 0 1 1 .9-9.9 6 6 0 0 1 11.4 1.9A3.5 3.5 0 0 1 17.5 19z"/>`;
  }
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) {
    return `<path d="M17.5 16H9a5 5 0 1 1 .9-9.9 6 6 0 0 1 11.4 1.9A3.5 3.5 0 0 1 17.5 16z"/><path d="M8 19h.01M12 20h.01M16 19h.01"/>`;
  }
  if (c >= 95) {
    return `<path d="M17.5 16H9a5 5 0 1 1 .9-9.9 6 6 0 0 1 11.4 1.9A3.5 3.5 0 0 1 17.5 16z"/><path d="M13 15l-2 4h3l-1 4"/>`;
  }
  return `<path d="M17.5 16H9a5 5 0 1 1 .9-9.9 6 6 0 0 1 11.4 1.9A3.5 3.5 0 0 1 17.5 16z"/><path d="M10 19v2M14 19v2"/>`;
}

function mascotMiniHtml(style) {
  const s = style === "visor" ? "mochi" : style || "neko";
  if (s === "mochi") {
    return `
      <div class="mochi-stage hp-mini">
        <div class="mochi-body">
          <div class="mochi-face">
            <i class="mochi-eye l"></i><i class="mochi-eye r"></i>
            <i class="mochi-blush l"></i><i class="mochi-blush r"></i>
            <i class="mochi-mouth"></i>
          </div>
        </div>
      </div>`;
  }
  if (s === "kitsune") {
    return `<div class="kitsune-wrap hp-mini"><i class="kit-eye"></i><i class="kit-eye"></i></div>`;
  }
  return `
    <div class="neko-stage hp-mini">
      <span class="neko-ear left"></span>
      <div class="neko-eye-wrap"><i class="neko-eye left"></i><i class="neko-eye right"></i></div>
      <span class="neko-ear right"></span>
    </div>`;
}

export function createHomeModule({ router, mascot, playChime }) {
  const layer = document.getElementById("homeLayer");
  const homeShell = layer?.querySelector(".home-shell");
  const mascotBtn = document.getElementById("homeMascotBtn");
  const mascotSlot = document.getElementById("homeMascotSlot");
  const petSpark = document.getElementById("homePetSpark");
  const secWrap = document.getElementById("homeSecWrap");
  const dateEl = document.getElementById("homeDate");

  const batBtn = document.getElementById("homeBatBtn");
  const batIco = document.getElementById("homeBatIco");
  const batTxt = document.getElementById("homeBatTxt");

  const weatherBtn = document.getElementById("homeWeatherBtn");
  const weatherIco = document.getElementById("homeWeatherIco");
  const weatherTxt = document.getElementById("homeWeatherTxt");

  const shareBtn = document.getElementById("homeShareBtn");
  const shareTxt = document.getElementById("homeShareTxt");
  const pinBtn = document.getElementById("homePinBtn");
  const settingsBtn = document.getElementById("homeSettingsBtn");

  const vibeCard = document.getElementById("homeVibeCard");
  const ruleTop = document.getElementById("homeRuleTop");
  const ruleBot = document.getElementById("homeRuleBot");
  const lineBadge = document.getElementById("homeLineBadge");
  const lineTxt = document.getElementById("homeLineTxt");
  const hrCountdown = document.getElementById("homeHrCountdown");
  const lineNextBtn = document.getElementById("homeLineNext");
  const lineHideBtn = document.getElementById("homeLineHide");

  const dockWrap = document.getElementById("homeDockWrap");
  const dockEl = document.getElementById("homeSectionDock");
  const powerGrp = document.getElementById("homePowerGrp");
  const hideBtn = document.getElementById("homeHideBtn");
  const hideTxt = document.getElementById("homeHideTxt");
  const powerBtn = document.getElementById("homePowerBtn");
  const powerTxt = document.getElementById("homePowerTxt");
  const recentRow = document.getElementById("homeRecentRow");
  const recentTxt = document.getElementById("homeRecentTxt");
  const recentAppsEl = document.getElementById("homeRecentApps");

  let showSeconds = true;
  let showWeather = true;
  let weatherCity = "";
  let tempUnit = "c";
  let showLine = true;
  let lineMode = "mix";
  let showNav = true;
  let showRecent = true;
  let mascotStyle = "";
  let dockRenderSig = "";
  let recentAppsList = [];
  let recentRenderSig = "";

  let lineOffset = 0;
  let lastHourBucket = -1;
  let weatherCache = null;
  let lastWeatherAt = 0;
  let weatherFetching = false;
  let lastCoords = null;
  let shareTimer = null;
  let secTimer = null;
  let patTimer = null;
  let hourTimer = null;
  let freshFlashTimer = null;

  function renderMascotMini(style = mascotStyle || "neko") {
    const nextStyle = style === "visor" ? "mochi" : style || "neko";
    if (nextStyle === mascotStyle && mascotSlot?.firstElementChild) return;
    mascotStyle = nextStyle;
    if (mascotSlot) mascotSlot.innerHTML = mascotMiniHtml(mascotStyle);
  }

  function patMascot() {
    mascot.bumpActivity();
    mascot.setMood("happy", 1600);
    playChime?.("water_tap");
    if (mascotBtn) {
      mascotBtn.classList.remove("patted");
      void mascotBtn.offsetWidth;
      mascotBtn.classList.add("patted");
      clearTimeout(patTimer);
      patTimer = setTimeout(() => mascotBtn.classList.remove("patted"), 750);
    }
    if (petSpark) {
      petSpark.textContent = Math.random() < 0.5 ? "\u2665" : "\u2726";
    }
  }

  function updateHourBadge() {
    if (!hrCountdown) return;
    if (hrCountdown.classList.contains("is-fresh")) return;
    const remMs = 3600000 - (Date.now() % 3600000);
    const remMin = Math.ceil(remMs / 60000);
    hrCountdown.textContent = remMin >= 60 ? "1h" : `${remMin}m`;
    hrCountdown.title = `Auto-refreshes every hour (${remMin}m left)`;
  }

  function flashHourlyRefresh() {
    if (!hrCountdown) return;
    clearTimeout(freshFlashTimer);
    hrCountdown.classList.add("is-fresh");
    hrCountdown.textContent = "Fresh";
    freshFlashTimer = setTimeout(() => {
      hrCountdown.classList.remove("is-fresh");
      updateHourBadge();
    }, 2600);
  }

  function scheduleNextHourRefresh() {
    clearTimeout(hourTimer);
    const msToNextHour = 3600000 - (Date.now() % 3600000) + 60;
    hourTimer = setTimeout(() => {
      lineOffset = 0;
      lastHourBucket = Math.floor(Date.now() / 3600000);
      renderHourlyLine(true);
      flashHourlyRefresh();
      scheduleNextHourRefresh();
    }, msToNextHour);
  }

  function updateClockDetails() {
    const d = new Date();
    const is12h = router.state.petTimeFormat === "12h";
    const rawH = d.getHours();
    const displayH = is12h ? rawH % 12 || 12 : rawH;
    const hh = is12h ? String(displayH) : String(displayH).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    const ampm = is12h ? (rawH >= 12 ? "PM" : "AM") : "";

    layer?.querySelectorAll(".js-hh").forEach((el) => {
      if (el.textContent !== hh) el.textContent = hh;
    });
    layer?.querySelectorAll(".js-mm").forEach((el) => {
      if (el.textContent !== mm) el.textContent = mm;
    });
    layer?.querySelectorAll(".js-ss").forEach((el) => {
      if (el.textContent !== ss) el.textContent = ss;
    });
    layer?.querySelectorAll(".js-ampm").forEach((el) => {
      if (el.textContent !== ampm) el.textContent = ampm;
    });

    if (secWrap) {
      const disp = showSeconds ? "inline-flex" : "none";
      if (secWrap.style.display !== disp) secWrap.style.display = disp;
    }
    if (dateEl) {
      const loc = getIntlLocale();
      const wd = d.toLocaleDateString(loc, { weekday: "short" }).toUpperCase();
      const mon = d.toLocaleDateString(loc, { month: "short" }).toUpperCase();
      const dateStr = `${wd} · ${mon} ${d.getDate()}, ${d.getFullYear()}`;
      if (dateEl.textContent !== dateStr) dateEl.textContent = dateStr;
    }

    const bucket = Math.floor(Date.now() / 3600000);
    if (bucket !== lastHourBucket) {
      lastHourBucket = bucket;
      lineOffset = 0;
      renderHourlyLine(true);
      flashHourlyRefresh();
    } else {
      updateHourBadge();
    }
  }

  function syncHomeCompactLayout() {
    if (!homeShell) return;
    const noQuote = !showLine;
    const hasBottom = showNav || showRecent;
    const oneRow = noQuote && !(showNav && showRecent);
    homeShell.classList.toggle("no-quote", noQuote);
    homeShell.classList.toggle("one-row", oneRow);
    if (ruleTop) ruleTop.style.display = showLine || hasBottom ? "flex" : "none";
    if (ruleBot) ruleBot.style.display = showLine ? "flex" : "none";
  }

  function renderHourlyLine(animate = false) {
    if (vibeCard) vibeCard.style.display = showLine ? "flex" : "none";
    syncHomeCompactLayout();
    if (!showLine || !lineTxt) return;

    const bucket = Math.floor(Date.now() / 3600000);
    lastHourBucket = bucket;
    const item = getHourlyQuote(bucket, lineOffset, lineMode);
    if (lineBadge) {
      lineBadge.innerHTML = item.kind === "joke" ? "&#9786;" : "&#10022;";
      lineBadge.dataset.kind = item.kind;
    }
    lineTxt.textContent = item.text;
    if (vibeCard) vibeCard.title = item.text;
    updateHourBadge();

    if (animate) {
      lineTxt.classList.remove("fade-swap");
      void lineTxt.offsetWidth;
      lineTxt.classList.add("fade-swap");
    }
  }

  function applyStats(stats) {
    if (!stats || !batBtn || !batTxt || !batIco) return;
    batBtn.classList.remove("charging", "warn", "danger");
    if (stats.battery_pct === null || stats.battery_pct === undefined) {
      batTxt.textContent = "AC";
      batIco.innerHTML = `<path d="M13 2 3 14h7l-1 8 10-12h-7z"/>`;
    } else {
      const pct = Number(stats.battery_pct);
      batTxt.textContent = `${pct}%`;
      if (stats.battery_charging) {
        batBtn.classList.add("charging");
        batIco.innerHTML = `<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 10.5v3M10.5 9.5 8 12.5h3l-1 2.5 2.5-3H9.5z"/>`;
      } else {
        if (pct <= 15) batBtn.classList.add("danger");
        else if (pct <= 25) batBtn.classList.add("warn");
        batIco.innerHTML = `<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 10.5v3"/>`;
      }
    }
  }

  function renderWeatherUI() {
    if (weatherBtn) {
      weatherBtn.style.display = showWeather ? "inline-flex" : "none";
    }
    if (!showWeather || !weatherTxt || !weatherIco) return;
    if (!weatherCache) {
      weatherTxt.textContent = `--°${tempUnit.toUpperCase()}`;
      weatherBtn.title = t("home.weather_tip");
      return;
    }
    const val =
      tempUnit === "f"
        ? Math.round((weatherCache.tempC * 9) / 5 + 32)
        : Math.round(weatherCache.tempC);
    weatherTxt.textContent = `${val}°${tempUnit.toUpperCase()}`;
    weatherIco.innerHTML = weatherIconSvg(weatherCache.code, weatherCache.isDay);
    weatherBtn.title = weatherCache.place
      ? `${weatherCache.place} · ${val}°${tempUnit.toUpperCase()}`
      : t("home.weather_tip");
  }

  async function fetchWeather(force = false) {
    if (!showWeather || weatherFetching) return;
    if (!force && weatherCache && Date.now() - lastWeatherAt < 30 * 60 * 1000) {
      renderWeatherUI();
      return;
    }
    weatherFetching = true;
    try {
      let coords = lastCoords;
      const cleanCity = (weatherCity || "").trim();
      if (cleanCity) {
        const geoRes = await invoke("lyrics_http_get", {
          url: `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanCity)}&count=1&format=json`,
        });
        if (geoRes?.status === 200 && geoRes.body) {
          const parsed = JSON.parse(geoRes.body);
          const first = parsed?.results?.[0];
          if (first) {
            coords = {
              lat: first.latitude,
              lon: first.longitude,
              place: first.name || cleanCity,
            };
            lastCoords = coords;
          }
        }
      } else if (!coords) {
        const ipProviders = [
          {
            url: "https://ipwho.is/",
            parse: (ip) =>
              ip?.success &&
              Number.isFinite(Number(ip.latitude)) &&
              Number.isFinite(Number(ip.longitude))
                ? { lat: Number(ip.latitude), lon: Number(ip.longitude), place: ip.city || ip.country || "" }
                : null,
          },
          {
            url: "https://get.geojs.io/v1/ip/geo.json",
            parse: (ip) =>
              Number.isFinite(Number(ip?.latitude)) &&
              Number.isFinite(Number(ip?.longitude))
                ? { lat: Number(ip.latitude), lon: Number(ip.longitude), place: ip.city || ip.country || "" }
                : null,
          },
          {
            url: "https://ipapi.co/json/",
            parse: (ip) =>
              Number.isFinite(Number(ip?.latitude)) &&
              Number.isFinite(Number(ip?.longitude))
                ? { lat: Number(ip.latitude), lon: Number(ip.longitude), place: ip.city || ip.country_name || "" }
                : null,
          },
        ];
        for (const prov of ipProviders) {
          try {
            const ipRes = await invoke("lyrics_http_get", { url: prov.url });
            if (ipRes?.status === 200 && ipRes.body) {
              const found = prov.parse(JSON.parse(ipRes.body));
              if (found) {
                coords = found;
                lastCoords = coords;
                break;
              }
            }
          } catch {}
        }
      }

      if (coords) {
        const wRes = await invoke("lyrics_http_get", {
          url: `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,weather_code,is_day`,
        });
        if (wRes?.status === 200 && wRes.body) {
          const wData = JSON.parse(wRes.body);
          if (wData?.current) {
            weatherCache = {
              tempC: Number(wData.current.temperature_2m),
              code: wData.current.weather_code,
              isDay: wData.current.is_day,
              place: coords.place || "",
            };
            lastWeatherAt = Date.now();
          }
        }
      }
    } catch {}
    weatherFetching = false;
    renderWeatherUI();
  }

  function renderDock(force = false) {
    if (dockWrap) dockWrap.style.display = showNav ? "flex" : "none";
    if (recentRow) recentRow.classList.toggle("solo", !showNav);
    if (powerGrp) powerGrp.classList.toggle("solo", !showNav && !showRecent);
    if (!showNav || !dockEl) return;
    const enabled = router.getEnabledPages().filter((id) => id !== "home");
    const sig = enabled.join(",");
    if (!force && sig === dockRenderSig) return;
    dockRenderSig = sig;
    dockEl.innerHTML = "";
    enabled.forEach((secId, idx) => {
      const meta = SECTION_NAV_META[secId];
      if (!meta) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "home-nav-btn";
      btn.dataset.target = secId;
      btn.title = t(meta.labelKey);
      btn.style.setProperty("--k", String(idx));
      btn.innerHTML = `<svg viewBox="0 0 24 24">${meta.icon}</svg>`;
      dockEl.appendChild(btn);
    });
  }

  function renderRecentApps(force = false) {
    if (recentRow) {
      recentRow.style.display = showRecent ? "flex" : "none";
      recentRow.classList.toggle("solo", !showNav);
    }
    if (powerGrp) powerGrp.classList.toggle("solo", !showNav && !showRecent);
    if (!showRecent || !recentAppsEl) return;

    const top = Array.isArray(recentAppsList) ? recentAppsList.slice(0, 4) : [];
    if (recentRow) recentRow.style.display = showRecent && top.length ? "flex" : "none";
    const sig = top
      .map((a) => `${a.id}:${a.running ? 1 : 0}:${a.icon_data ? 1 : 0}`)
      .join("|");
    if (!force && sig === recentRenderSig) return;
    recentRenderSig = sig;

    if (!top.length) {
      recentAppsEl.innerHTML = "";
      return;
    }

    recentAppsEl.innerHTML = top
      .map((app) => {
        const ch = escHtml((app.name || "A").slice(0, 1).toUpperCase());
        const ico = app.icon_data
          ? `<img class="home-app-ico" src="${escHtml(app.icon_data)}" alt="" draggable="false">`
          : `<span class="home-app-mono">${ch}</span>`;
        const dot = app.running ? `<i class="home-app-dot" aria-hidden="true"></i>` : "";
        return `
          <button type="button" class="home-app-pill" data-exe="${escHtml(app.exe_path)}" aria-label="${escHtml(app.name)}" title="${escHtml(app.name)} — ${escHtml(t("home.recent_open_tip"))}">
            ${ico}
            ${dot}
          </button>`;
      })
      .join("");
  }

  function applyRecentApps(list) {
    if (!Array.isArray(list)) return;
    recentAppsList = list;
    renderRecentApps(false);
  }

  function fetchRecentApps() {
    if (!showRecent) return;
    invoke("get_recent_apps")
      .then((list) => applyRecentApps(list))
      .catch(() => {});
  }

  function syncPinState(pinned) {
    if (pinBtn) pinBtn.classList.toggle("on", !!pinned);
  }

  function onConfig(cfg) {
    const prevCity = weatherCity;
    const prevMode = lineMode;
    showSeconds = cfg.home_show_seconds !== false;
    showWeather = cfg.home_show_weather !== false;
    weatherCity = (cfg.home_weather_city || "").trim();
    tempUnit = cfg.home_temp_unit === "f" ? "f" : "c";
    showLine = cfg.home_show_line !== false;
    lineMode = ["motivate", "jokes"].includes(cfg.home_line_mode)
      ? cfg.home_line_mode
      : "mix";
    showNav = cfg.home_show_nav !== false;
    showRecent = cfg.home_show_recent !== false;

    if (prevCity !== weatherCity) {
      lastCoords = null;
      lastWeatherAt = 0;
    }

    renderMascotMini(cfg.mascot_style);
    updateClockDetails();
    syncHomeCompactLayout();
    renderHourlyLine(prevMode !== lineMode);
    renderWeatherUI();
    renderDock();
    renderRecentApps(true);
    syncPinState(router.state.isPinned);

    if (showRecent && !recentAppsList.length) {
      setTimeout(() => {
        if (!recentAppsList.length) fetchRecentApps();
      }, 1850);
    }

    if (showWeather && (prevCity !== weatherCity || !weatherCache)) {
      const forceWx = prevCity !== weatherCity;
      if (forceWx || router.isNotchExpanded()) {
        fetchWeather(forceWx);
      } else {
        setTimeout(() => {
          if (!weatherCache) fetchWeather(false);
        }, 2100);
      }
    }
  }

  function refreshLanguage() {
    if (shareTxt) shareTxt.textContent = t("home.share");
    if (pinBtn) pinBtn.title = t("home.pin_tip");
    if (settingsBtn) settingsBtn.title = t("home.settings_tip");
    if (lineNextBtn) lineNextBtn.title = t("home.next_line_tip");
    if (lineHideBtn) lineHideBtn.title = t("home.hide_quote_tip");
    if (hideTxt) hideTxt.textContent = t("home.hide");
    if (hideBtn) hideBtn.title = t("home.hide_tip");
    if (powerTxt) powerTxt.textContent = t("home.off");
    if (powerBtn) powerBtn.title = t("home.off_tip");
    if (recentTxt) recentTxt.textContent = t("home.recent");
    updateClockDetails();
    renderWeatherUI();
    renderDock(true);
    renderRecentApps(true);
  }

  function onEnter() {
    updateClockDetails();
    renderDock();
    fetchRecentApps();
    syncPinState(router.state.isPinned);
    fetchWeather(false);
    clearInterval(secTimer);
    secTimer = setInterval(() => {
      if (router.getCurrentPage() === "home" && router.isNotchExpanded()) {
        updateClockDetails();
      } else {
        clearInterval(secTimer);
        secTimer = null;
      }
    }, 1000);
  }

  function onLeave() {
    if (secTimer) {
      clearInterval(secTimer);
      secTimer = null;
    }
  }

  // Cursor spotlight tracking across glass pills & quick nav icons
  layer?.addEventListener(
    "pointermove",
    (e) => {
      const target = e.target.closest?.(".home-stat-pill, .home-nav-btn, .home-pet-card, .home-ctrl-pill, .home-app-pill");
      if (!target) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
      target.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
    },
    { passive: true },
  );

  mascotBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    patMascot();
  });

  batBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    router.goToPage("system");
  });

  weatherBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    fetchWeather(true);
  });

  shareBtn?.addEventListener("click", async (e) => {
    e.stopPropagation();
    mascot.bumpActivity();
    const quote = showLine && lineTxt?.textContent ? `\n"${lineTxt.textContent}"` : "";
    const wx = showWeather && weatherTxt ? ` · ${weatherTxt.textContent}` : "";
    const shareText = `Notchiey — ${dateEl?.textContent || ""}${wx}${quote}`;
    let sharedOk = false;
    let copiedOk = false;
    try {
      copiedOk = await invoke("copy_text_to_clipboard", { text: shareText });
    } catch {}
    if (!copiedOk && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareText);
        copiedOk = true;
      } catch {}
    }
    if (!copiedOk && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Notchiey Daily Note", text: shareText });
        sharedOk = true;
      } catch {}
    }
    playChime?.("water_tap");
    mascot.setMood("happy", 1200);
    if (shareTxt) {
      clearTimeout(shareTimer);
      shareTxt.textContent = sharedOk ? t("home.shared") : t("home.copied");
      shareBtn.classList.add("shared");
      shareTimer = setTimeout(() => {
        shareTxt.textContent = t("home.share");
        shareBtn.classList.remove("shared");
      }, 1500);
    }
  });

  pinBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    router.setPinned(!router.state.isPinned);
  });

  settingsBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (router.state.isPinned) router.setPinned(false);
    invoke("open_control_center_tab", { tab: "general" }).catch(() => {});
  });

  lineNextBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    lineOffset += 1;
    mascot.bumpActivity();
    renderHourlyLine(true);
  });

  lineHideBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    mascot.bumpActivity();
    playChime?.("water_tap");
    invoke("set_home_show_line", { show: false }).catch(() => {});
  });

  dockEl?.addEventListener("click", (e) => {
    const btn = e.target.closest(".home-nav-btn[data-target]");
    if (!btn) return;
    e.stopPropagation();
    router.goToPage(btn.dataset.target);
  });

  recentAppsEl?.addEventListener("click", (e) => {
    const pill = e.target.closest(".home-app-pill[data-exe]");
    if (!pill) return;
    e.stopPropagation();
    const exePath = pill.dataset.exe;
    if (!exePath) return;
    mascot.bumpActivity();
    mascot.setMood("happy", 1000);
    playChime?.("water_tap");
    pill.classList.add("launched");
    setTimeout(() => pill.classList.remove("launched"), 550);
    if (router.state.isPinned) router.setPinned(false);
    invoke("open_recent_app", { exePath })
      .then((list) => applyRecentApps(list))
      .catch(() => {});
  });

  hideBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    mascot.bumpActivity();
    playChime?.("water_tap");
    if (router.state.isPinned) router.setPinned(false);
    invoke("set_notch_hidden", { hidden: true }).catch(() => {});
  });

  powerBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    powerBtn.disabled = true;
    mascot.bumpActivity();
    playChime?.("water_tap");
    if (powerTxt) powerTxt.textContent = t("home.turning_off");
    setTimeout(() => {
      invoke("quit_notch_app").catch(() => {});
    }, 150);
  });

  refreshLanguage();
  renderHourlyLine(false);
  scheduleNextHourRefresh();

  return {
    onConfig,
    applyStats,
    applyRecentApps,
    syncPinState,
    refreshLanguage,
    onEnter,
    onLeave,
  };
}
