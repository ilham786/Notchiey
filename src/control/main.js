import {
  applyGlassConfig,
  applyTheme,
  GLASS_DEFAULTS,
} from "../shared/theme.js";
import { setLanguage, t } from "../shared/i18n.js";
import { createRouter } from "./router.js";
import { createOnboarding } from "./onboarding.js";
import { createSegmented, createSwitch, mascotMarkup, showToast } from "./ui.js";

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const appWin = window.__TAURI__.window.getCurrentWindow();

const VERSION_MANIFEST_URL =
  "https://raw.githubusercontent.com/ilham786/Notchiey/main/version.json";

let currentCfg = null;
let monitors = [];
let appVersion = "3.1.7";
let logoDataUrl = "";
let selfSaveTimer = null;
let ignoreNextExternal = 0;
let notchHiddenState = false;
const toggleNotchVisBtn = document.getElementById("toggleNotchVisBtn");
const toggleNotchVisTxt = document.getElementById("toggleNotchVisTxt");

function syncNotchVisBtn() {
  if (!toggleNotchVisBtn || !toggleNotchVisTxt) return;
  toggleNotchVisTxt.textContent = notchHiddenState ? t("ctrl.show_notch") : t("ctrl.hide_notch");
  toggleNotchVisBtn.classList.toggle("accent", notchHiddenState);
}

function updateStaticChrome() {
  document.getElementById("settingsSearch").placeholder = t("app.search");
  document.getElementById("clearShelfTxt").textContent = t("app.clear_shelf");
  document.getElementById("clearShelfBtn").title = t("app.clear_shelf_tip");
  document.getElementById("closeBtn").title = t("app.close");
  document.getElementById("heroSubtitle").textContent = t("app.subtitle");
  document.getElementById("forcedTitle").textContent = t("app.force_title");
  document.getElementById("forcedUpdateBtn").textContent = t("app.force_btn");
  syncNotchVisBtn();
}

function updateHeroPreview() {
  if (!currentCfg) return;
  const trackEyes = !!currentCfg.mascot_follow_cursor;
  document.documentElement.classList.toggle("mascot-track", trackEyes);
  if (!trackEyes) {
    document.documentElement.style.setProperty("--gx", "0");
    document.documentElement.style.setProperty("--gy", "0");
  }
  const npNotch = document.getElementById("npNotch");
  const npMascot = document.getElementById("npMascot");
  const isPet = currentCfg.resting_mode === "pet";
  const showTime = isPet && currentCfg.show_pet_time !== false;
  const showDate = isPet && currentCfg.show_pet_date !== false;
  const showYear = showDate && currentCfg.show_pet_year !== false;
  const isFull = currentCfg.pet_date_style !== "minimal";
  const is12h = currentCfg.pet_time_format === "12h";
  if (npNotch) {
    npNotch.classList.toggle("island", !!currentCfg.dynamic_island);
    npNotch.classList.toggle("solid-dark", !!currentCfg.notch_solid_dark);
    npNotch.classList.toggle("has-time", showTime);
    npNotch.classList.toggle("has-date", showDate);
    npNotch.classList.toggle("has-year", showYear);
    npNotch.classList.toggle("is-full", isFull);
    npNotch.classList.toggle("is-12h", is12h);
    npNotch.classList.toggle("pet-swap", !!currentCfg.pet_chrono_swap);
  }
  if (npMascot) npMascot.innerHTML = mascotMarkup(currentCfg.mascot_style);
  const d = new Date();
  const rawH = d.getHours();
  const dispH = is12h ? rawH % 12 || 12 : rawH;
  const hh = document.querySelector(".js-np-hh");
  const mm = document.querySelector(".js-np-mm");
  const ampm = document.querySelector(".js-np-ampm");
  const wdEl = document.querySelector(".js-np-wd");
  const dayNumEl = document.querySelector(".js-np-daynum");
  const yrEl = document.querySelector(".js-np-year");
  if (hh) hh.textContent = is12h ? String(dispH) : String(dispH).padStart(2, "0");
  if (mm) mm.textContent = String(d.getMinutes()).padStart(2, "0");
  if (ampm) ampm.textContent = is12h ? (rawH >= 12 ? "PM" : "AM") : "";
  if (wdEl) {
    wdEl.textContent = d.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase();
  }
  if (dayNumEl) dayNumEl.textContent = String(d.getDate());
  if (yrEl) yrEl.textContent = String(d.getFullYear());
}

function persistConfig(silent = false) {
  if (!currentCfg) return;
  ignoreNextExternal = Date.now() + 400;
  invoke("save_full_config", { newCfg: currentCfg })
    .then(() => {
      if (!silent) showToast(t("app.saved"));
    })
    .catch(() => {});
}

let previewRaf = 0;
let pendingPreviewPatch = {};

function previewGlass(patch) {
  if (!currentCfg) return;
  Object.assign(currentCfg, patch);
  Object.assign(pendingPreviewPatch, patch);
  if (!previewRaf) {
    previewRaf = requestAnimationFrame(() => {
      previewRaf = 0;
      applyTheme(currentCfg.theme_preset, currentCfg);
      applyGlassConfig(currentCfg);
    });
  }
  clearTimeout(selfSaveTimer);
  selfSaveTimer = setTimeout(() => {
    const out = pendingPreviewPatch;
    pendingPreviewPatch = {};
    if (Object.keys(out).length) {
      invoke("preview_glass_live", { patch: out }).catch(() => {});
    }
  }, 24);
}

function updateConfig(patch, opts = {}) {
  if (!currentCfg) return;
  clearTimeout(selfSaveTimer);
  pendingPreviewPatch = {};
  Object.assign(currentCfg, patch);
  applyTheme(currentCfg.theme_preset, currentCfg);
  applyGlassConfig(currentCfg);
  updateHeroPreview();
  if (!currentCfg.has_completed_onboarding) renderOnboardingCard(false);
  persistConfig(false);
  if (opts.rerender) router.renderAll(false);
}

async function onLanguageChange(lang) {
  if (!currentCfg) return;
  currentCfg.language = lang;
  await setLanguage(lang);
  updateStaticChrome();
  if (!currentCfg.has_completed_onboarding) onboarding.render(false);
  router.renderAll(false);
  persistConfig(false);
}

async function resetDefaultConfig() {
  if (!currentCfg) return;
  const keepTodos = currentCfg.todos || [];
  const keepShelf = currentCfg.shelf || [];
  const keepCal = currentCfg.calendar_json || "";
  currentCfg = {
    ...currentCfg,
    language: "auto",
    monitor_mode: "primary",
    selected_monitors: [0],
    use_primary_monitor: true,
    selected_monitor_index: 0,
    hide_on_fullscreen: true,
    smart_proximity: true,
    start_with_windows: true,
    interaction_mode: "hover",
    hover_close_speed: "normal",
    enable_hotkey: true,
    scroll_nav_enabled: true,
    scroll_nav_wrap: false,
    scroll_nav_invert: false,
    resting_mode: "pet",
    show_pet_time: true,
    pet_time_format: "24h",
    show_pet_date: true,
    show_pet_year: false,
    pet_date_style: "full",
    pet_chrono_swap: false,
    mascot_style: "neko",
    mascot_follow_cursor: false,
    notch_position: "center",
    hold_reposition_enabled: true,
    theme_preset: "minimal",
    custom_c1: "#8FA8C8",
    custom_c2: "#A7B5C9",
    custom_c3: "#7EB8DA",
    dynamic_island: true,
    album_art_glow: true,
    lyrics_pinned_open: false,
    ...GLASS_DEFAULTS,
    enable_audio_visualizer: true,
    ambient_volume: 55,
    enable_peeks: true,
    peek_duration_ms: 2400,
    peek_volume: true,
    peek_brightness: true,
    peek_mic: true,
    peek_charging: true,
    peek_bluetooth: true,
    peek_capslock: true,
    peek_numlock: true,
    peek_keyboard_layout: true,
    peek_clipboard: true,
    peek_usb: true,
    peek_network: true,
    peek_battery_low: true,
    enable_notifications: true,
    notif_capture_peeks: true,
    notif_peek_toast: true,
    notif_sound: true,
    notif_show_badge: true,
    enable_home: true,
    home_show_seconds: true,
    home_show_weather: true,
    home_weather_city: "",
    home_temp_unit: "c",
    home_show_line: true,
    home_line_mode: "mix",
    home_show_nav: true,
    enable_music: true,
    enable_pomo: true,
    enable_water: true,
    enable_shelf: true,
    enable_todo: true,
    enable_calendar: true,
    enable_system_stats: true,
    enable_shortcuts: true,
    section_order: [
      "home",
      "music",
      "pomo",
      "water",
      "shelf",
      "todo",
      "calendar",
      "notifications",
      "system",
      "shortcuts",
    ],
    section_dots_align: "center",
    enable_sound: true,
    pomo_auto_break: false,
    pomo_minutes: 25,
    pomo_break_minutes: 5,
    water_reminder_enabled: true,
    water_tap_sound: true,
    water_reminder_sound: true,
    water_goal_ml: 1500,
    water_cup_ml: 250,
    water_interval_min: 45,
    todo_style: "horizontal",
    calendar_holiday_region: "auto",
    calendar_reminder_enabled: true,
    calendar_reminder_lead_min: 10,
    calendar_reminder_sound: true,
    calendar_json: keepCal,
    todos: keepTodos,
    shelf: keepShelf,
    has_completed_onboarding: true,
  };
  await setLanguage(currentCfg.language);
  applyTheme(currentCfg.theme_preset, currentCfg);
  applyGlassConfig(currentCfg);
  updateStaticChrome();
  updateHeroPreview();
  renderOnboardingCard(false);
  router.renderAll(false);
  persistConfig(false);
}

const router = createRouter(() => ({
  cfg: currentCfg,
  monitors,
  appVersion,
  logoDataUrl,
  updateConfig,
  previewGlass,
  onLanguageChange,
  openUrl: (url) => invoke("open_external_url", { url }),
  openConfigDir: () => invoke("open_config_folder"),
  resetDefaultConfig,
  replayOnboarding: () => onboarding.replay(),
  getUninstallInfo: () => invoke("get_uninstall_info"),
  getUpdateStatus: () => invoke("get_update_status"),
  triggerUpdateCheck: (manual = true) =>
    invoke("check_app_update", { manual: !!manual }).catch((err) => {
      if (manual) showToast(String(err || "Update check failed"));
    }),
  triggerUpdateInstall: () =>
    invoke("install_app_update").catch((err) => {
      showToast(String(err || "Update install failed"));
    }),
  uninstallCleanupStartup: () => invoke("uninstall_cleanup_startup"),
  uninstallCleanupData: (removeData, clearCache) =>
    invoke("uninstall_cleanup_data", {
      removeData: !!removeData,
      clearCache: !!clearCache,
    }),
  uninstallExecuteRemoval: (removeData, clearCache, silent) =>
    invoke("uninstall_execute_removal", {
      removeData: !!removeData,
      clearCache: !!clearCache,
      silent: !!silent,
    }),
}));

function compareSemver(v1, v2) {
  const a = String(v1).split(".").map(Number);
  const b = String(v2).split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) > (b[i] || 0)) return 1;
    if ((a[i] || 0) < (b[i] || 0)) return -1;
  }
  return 0;
}

function applyBannerFromStatus(p) {
  const banner = document.getElementById("updateBanner");
  const titleEl = document.getElementById("updateBannerTitle");
  const subEl = document.getElementById("updateBannerSub");
  const btn = document.getElementById("updateBannerBtn");
  const hdrBtn = document.getElementById("hdrUpdateBtn");
  const hdrTxt = document.getElementById("hdrUpdateTxt");
  const navDot = document.getElementById("navUpdDot");
  const verPill = document.getElementById("hdrVerPill");

  const hasAvail = !!(p && !p.is_msix && (p.status === "available" || p.status === "downloading" || p.status === "installing") && p.latest_version);
  if (hdrBtn) {
    if (hasAvail) {
      const pct = Math.max(0, Math.min(100, Number(p.progress_pct || 0)));
      hdrTxt.textContent =
        p.status === "installing"
          ? t("upd.installing")
          : p.status === "downloading"
            ? `${t("upd.downloading")} ${pct}%`
            : `${t("upd.hdr_badge")} · v${p.latest_version}`;
      hdrBtn.style.display = "inline-flex";
      hdrBtn.onclick = () => router.focusTab("updates");
    } else {
      hdrBtn.style.display = "none";
    }
  }
  if (navDot) navDot.style.display = hasAvail ? "inline-flex" : "none";
  if (verPill) {
    verPill.classList.toggle("has-upd", hasAvail);
    verPill.textContent = hasAvail ? `v${appVersion} → v${p.latest_version}` : `v${appVersion}`;
  }

  document.querySelectorAll(".js-upd-card").forEach((card) => {
    if (typeof card._syncUpdUI === "function") {
      card._syncUpdUI(p);
    }
  });
  if (!banner || !p || p.is_msix) {
    if (banner) banner.style.display = "none";
    return;
  }
  const st = p.status || "idle";
  if (st === "available" && p.latest_version) {
    titleEl.textContent = `Notchiey v${p.latest_version} — ${t("app.update_avail")}`;
    subEl.textContent = p.release_notes || t("app.update_sub");
    btn.textContent = t("app.update_now");
    btn.disabled = false;
    btn.onclick = () => {
      btn.disabled = true;
      invoke("install_app_update").catch((err) => {
        btn.disabled = false;
        showToast(String(err || "Update install failed"));
      });
    };
    banner.style.display = "flex";
  } else if (st === "downloading" || st === "installing") {
    const pct = st === "installing" ? 100 : Math.max(0, Math.min(100, Number(p.progress_pct || 0)));
    titleEl.textContent = st === "installing" ? t("upd.installing") : `${t("upd.downloading")} v${p.latest_version || ""} (${pct}%)`;
    subEl.textContent = st === "installing" ? t("upd.restarting_sub") : t("upd.verifying_sub");
    btn.textContent = `${pct}%`;
    btn.disabled = true;
    banner.style.display = "flex";
  } else if (st !== "error") {
    banner.style.display = "none";
  }
}

listen("update-status-changed", (ev) => {
  applyBannerFromStatus(ev.payload);
});

async function checkAppUpdate() {
  try {
    const channel = await invoke("get_install_channel");
    const res = await fetch(`${VERSION_MANIFEST_URL}?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      const targetUrl =
        channel === "msix"
          ? data.store_url || "ms-windows-store://pdp/?ProductId=9PNWT253Z5RL"
          : data.github_download_url ||
            "https://github.com/ilham786/Notchiey/releases/latest";
      const minVer =
        channel === "msix"
          ? data.store_min_supported_version || "1.0.0"
          : data.min_supported_version || "1.0.0";

      // Only trigger forced emergency lockout from version.json; normal updates come
      // strictly from signed published GitHub Releases via updater_sys (latest.json).
      if (minVer && compareSemver(appVersion, minVer) < 0) {
        document.getElementById("forcedNotes").textContent =
          data.release_notes || t("app.force_desc");
        document.getElementById("forcedUpdateBtn").onclick = () =>
          invoke("launch_update_and_exit", { url: targetUrl });
        document.getElementById("forcedUpdateModal").style.display = "grid";
        invoke("trigger_update_window", { isForced: true });
        return;
      }
    }
  } catch {}

  try {
    const st = await invoke("get_update_status");
    applyBannerFromStatus(st);
  } catch {}
}

const onboarding = createOnboarding({
  getCfg: () => currentCfg,
  updateConfig,
  persistConfig,
  focusTab: (tabId) => router.focusTab(tabId),
});

function renderOnboardingCard(animate = true) {
  onboarding.render(animate);
}

async function init() {
  try {
    appVersion = await invoke("get_app_version");
  } catch {}
  const verPillEl = document.getElementById("hdrVerPill");
  verPillEl.textContent = `v${appVersion}`;
  verPillEl.style.cursor = "pointer";
  verPillEl.title = t("about.upd_check_btn");
  verPillEl.addEventListener("click", () => router.focusTab("updates"));

  try {
    logoDataUrl = await invoke("get_app_logo");
    document.querySelectorAll(".js-app-logo").forEach((img) => {
      img.src = logoDataUrl;
    });
  } catch {}

  monitors = await invoke("get_monitors");
  currentCfg = await invoke("get_config");

  await setLanguage(currentCfg.language || "auto");
  applyTheme(currentCfg.theme_preset, currentCfg);
  applyGlassConfig(currentCfg);
  updateStaticChrome();
  updateHeroPreview();
  router.renderAll(false);
  renderOnboardingCard(true);

  checkAppUpdate();
}

const searchInp = document.getElementById("settingsSearch");
const searchKbd = document.getElementById("searchKbd");
const clearSearchBtn = document.getElementById("clearSearchBtn");
function syncSearchChrome() {
  const hasVal = !!searchInp?.value.trim();
  if (clearSearchBtn) clearSearchBtn.style.display = hasVal ? "grid" : "none";
  if (searchKbd) searchKbd.style.display = hasVal ? "none" : "grid";
}
searchInp.addEventListener("input", (e) => {
  syncSearchChrome();
  router.setSearch(e.target.value);
});
clearSearchBtn?.addEventListener("click", () => {
  searchInp.value = "";
  syncSearchChrome();
  router.setSearch("");
  searchInp.focus();
});
window.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
    e.preventDefault();
    searchInp.focus();
    searchInp.select();
  } else if (e.key === "Escape" && searchInp.value) {
    searchInp.value = "";
    syncSearchChrome();
    router.setSearch("");
  }
});
syncSearchChrome();
toggleNotchVisBtn?.addEventListener("click", () => {
  const next = !notchHiddenState;
  notchHiddenState = next;
  syncNotchVisBtn();
  invoke("set_notch_hidden", { hidden: next }).catch(() => {});
});
invoke("get_notch_hidden").then((h) => {
  notchHiddenState = !!h;
  syncNotchVisBtn();
}).catch(() => {});
listen("notch-hidden-changed", (ev) => {
  notchHiddenState = !!ev.payload;
  syncNotchVisBtn();
});

document.getElementById("clearShelfBtn").addEventListener("click", () => {
  updateConfig({ shelf: [] });
});
document.getElementById("closeBtn").addEventListener("click", async () => {
  onboarding.clearNavHint();
  if (currentCfg && !currentCfg.has_completed_onboarding) {
    currentCfg.has_completed_onboarding = true;
    await invoke("save_full_config", { newCfg: currentCfg }).catch(() => {});
  }
  appWin.close();
});

const compactBtn = document.getElementById("compactBtn");
const minBtn = document.getElementById("minBtn");
const maxBtn = document.getElementById("maxBtn");
const maxBtnIco = document.getElementById("maxBtnIco");

async function syncWindowStateChrome() {
  try {
    const isMax = await appWin.isMaximized();
    document.documentElement.classList.toggle("ctrl-maximized", !!isMax);
    if (maxBtnIco) {
      maxBtnIco.innerHTML = isMax
        ? '<rect x="7" y="7" width="12" height="12" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'
        : '<rect x="5" y="5" width="14" height="14" rx="2.5"/>';
    }
    if (maxBtn) maxBtn.title = isMax ? "Restore Size" : "Maximize";
    const isCompact = !isMax && window.innerWidth <= 650;
    document.documentElement.classList.toggle("ctrl-compact", isCompact);
    if (compactBtn) compactBtn.classList.toggle("accent", isCompact);
  } catch {}
}

minBtn?.addEventListener("click", () => {
  appWin.minimize().catch(() => {});
});

maxBtn?.addEventListener("click", async () => {
  try {
    await appWin.toggleMaximize();
    syncWindowStateChrome();
  } catch {}
});

compactBtn?.addEventListener("click", async () => {
  try {
    if (await appWin.isMaximized()) {
      await appWin.unmaximize();
    }
    const maxScreenW = Math.max(520, (window.screen?.availWidth || 1280) - 40);
    const maxScreenH = Math.max(440, (window.screen?.availHeight || 800) - 48);
    const currentlyCompact = window.innerWidth <= 650;
    const w = currentlyCompact ? Math.min(1020, maxScreenW) : Math.min(580, maxScreenW);
    const h = currentlyCompact ? Math.min(720, maxScreenH) : Math.min(490, maxScreenH);
    const LogicalCtor =
      window.__TAURI__?.window?.LogicalSize || window.__TAURI__?.dpi?.LogicalSize;
    if (LogicalCtor) {
      await appWin.setSize(new LogicalCtor(w, h));
    } else {
      await appWin.setSize({ width: w, height: h });
    }
    setTimeout(syncWindowStateChrome, 60);
  } catch {}
});

document.querySelectorAll(".win-resize-edge").forEach((edge) => {
  edge.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const dir = edge.dataset.dir;
    if (dir && appWin.startResizeDragging) {
      appWin.startResizeDragging(dir).catch(() => {});
    }
  });
});

appWin.onResized?.(() => {
  syncWindowStateChrome();
});
window.addEventListener("resize", () => {
  const isMax = document.documentElement.classList.contains("ctrl-maximized");
  const isCompact = !isMax && window.innerWidth <= 650;
  document.documentElement.classList.toggle("ctrl-compact", isCompact);
  if (compactBtn) compactBtn.classList.toggle("accent", isCompact);
});
syncWindowStateChrome();

const startDrag = (e) => {
  if (
    e.buttons !== 1 ||
    e.target.closest(
      "button, input, label, .csel-wrap, .nav-item, .seg-bar, .peek-tile, .sec-row, .sec-rows-list, .lg-slider, .color-pill, .win-resize-edge",
    )
  )
    return;
  appWin.startDragging();
};
const topbarEl = document.getElementById("topbarDragArea");
topbarEl.addEventListener("mousedown", startDrag);
topbarEl.addEventListener("dblclick", (e) => {
  if (e.target.closest("button, input")) return;
  appWin.toggleMaximize().then(syncWindowStateChrome).catch(() => {});
});
document
  .getElementById("sidebarDragArea")
  .addEventListener("mousedown", startDrag);

listen("control-focus-tab", (ev) => {
  if (typeof ev.payload === "string" && ev.payload) {
    router.focusTab(ev.payload);
  }
});

listen("notch-position-changed", (ev) => {
  const pos = ["left", "center", "right"].includes(ev.payload)
    ? ev.payload
    : "center";
  if (currentCfg) currentCfg.notch_position = pos;
  if (router.getActiveId() === "general") {
    router.renderAll(false);
  }
});

listen("config-updated", async (ev) => {
  if (Date.now() < ignoreNextExternal) return;
  const prevLang = currentCfg?.language;
  const prevTodos = JSON.stringify(currentCfg?.todos || []);
  const prevShortcuts = JSON.stringify(currentCfg?.shortcuts || []);
  currentCfg = ev.payload;

  if (currentCfg.language !== prevLang) {
    await setLanguage(currentCfg.language || "auto");
    updateStaticChrome();
    router.renderAll(false);
  } else if (
    router.getActiveId() === "productivity" &&
    JSON.stringify(currentCfg.todos || []) !== prevTodos
  ) {
    router.renderAll(false);
  } else if (
    router.getActiveId() === "shortcuts" &&
    JSON.stringify(currentCfg.shortcuts || []) !== prevShortcuts
  ) {
    router.renderAll(false);
  }

  applyTheme(currentCfg.theme_preset, currentCfg);
  applyGlassConfig(currentCfg);
  updateHeroPreview();
});

let ctrlGazeRaf = 0;
let lastCtrlPtr = null;
window.addEventListener(
  "pointermove",
  (e) => {
    if (!currentCfg || !currentCfg.mascot_follow_cursor) return;
    lastCtrlPtr = { x: e.clientX, y: e.clientY };
    if (ctrlGazeRaf) return;
    ctrlGazeRaf = requestAnimationFrame(() => {
      ctrlGazeRaf = 0;
      if (!lastCtrlPtr) return;
      const anchor =
        document.getElementById("npMascot") || document.querySelector(".hero-card");
      const r = anchor?.getBoundingClientRect();
      const cx = r ? r.left + r.width * 0.5 : window.innerWidth * 0.72;
      const cy = r ? r.top + r.height * 0.5 : 88;
      const rawX = (lastCtrlPtr.x - cx) / Math.max(180, window.innerWidth * 0.42);
      const rawY = (lastCtrlPtr.y - cy) / Math.max(140, window.innerHeight * 0.45);
      const gx = Math.max(-1, Math.min(1, rawX / (0.6 + Math.abs(rawX))));
      const gy = Math.max(-0.5, Math.min(1, rawY / (0.65 + Math.abs(rawY))));
      const rs = document.documentElement.style;
      rs.setProperty("--gx", gx.toFixed(3));
      rs.setProperty("--gy", gy.toFixed(3));
    });
  },
  { passive: true },
);

init();
