import { applyGlassConfig, applyTheme } from "../shared/theme.js";
import { getIntlLocale, setLanguage, t } from "../shared/i18n.js";
import { createNotchRouter, PAGES } from "./router.js";
import { createMascotModule } from "./pages/mascot.js";
import { createMediaModule, fmtTime } from "./pages/media.js";
import { createLyricsModule } from "./pages/lyrics.js";
import { createPomoModule } from "./pages/pomo.js";
import { createWaterModule } from "./pages/water.js";
import { createShelfModule } from "./pages/shelf.js";
import { createTodoModule } from "./pages/todo.js";
import { createCalendarModule } from "./pages/calendar.js";
import { createHomeModule } from "./pages/home.js";
import { createNotificationsModule } from "./pages/notifications.js";
import { createSystemModule } from "./pages/system.js";
import { createShortcutsModule } from "./pages/shortcuts.js";

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const appWin = window.__TAURI__.window.getCurrentWindow();

const mn = document.getElementById("mn");
const holderEl = mn?.closest(".holder");
const router = createNotchRouter(mn);
const mascot = createMascotModule(router);

let audioCtx = null;
let soundFlags = { pomo: true, waterTap: true, waterRemind: true };
let lastAppliedLang = "";
let lastLangPref = "";
let lastThemeSig = "";
let lastGlassSig = "";

function getAudioCtx() {
  try {
    if (!audioCtx)
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
  } catch {
    return null;
  }
}

function playChime(type) {
  if (type === "pomo" && !soundFlags.pomo) return;
  if (type === "water_tap" && !soundFlags.waterTap) return;
  if (type === "water_remind" && !soundFlags.waterRemind) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes =
      type === "pomo"
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === "water_remind"
          ? [587.33, 783.99, 987.77]
          : [587.33, 880.0];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.11 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.7);
    });
  } catch {}
}

let media,
  home,
  lyrics,
  pomo,
  water,
  shelf,
  todo,
  calendar,
  notifications,
  systemStats,
  shortcuts;

function syncWidgetData() {
  const wState = water.getState();
  invoke("sync_widget_data", {
    todos: todo.getItems(),
    waterCurrentMl: wState.waterCurrentMl,
    lastWaterDate: wState.lastWaterDate,
    shelf: shelf.getItems(),
  }).catch(() => {});
}

lyrics = createLyricsModule({ router, getMedia: () => media });
media = createMediaModule({
  router,
  mascot,
  onTrackChanged: (tr, ar, dur) => lyrics.onTrackChanged(tr, ar, dur),
  onTickSync: () => lyrics.syncScroll(),
});
pomo = createPomoModule({ router, mascot, playChime, getAudioCtx });
water = createWaterModule({ router, mascot, playChime, syncWidgetData });
shelf = createShelfModule({ router, syncWidgetData });
todo = createTodoModule({ syncWidgetData });
calendar = createCalendarModule({ router, mascot, playChime });
home = createHomeModule({ router, mascot, playChime });
notifications = createNotificationsModule({ router, mascot, playChime });
systemStats = createSystemModule();
shortcuts = createShortcutsModule({ router, mascot, playChime });

// Router lifecycle hooks
router.hooks.onHideInputs = (expanded, currentPage) => {
  if (pomo.isInputOpen() && (!expanded || currentPage !== "pomo"))
    pomo.hideInput();
  if (todo.isInputOpen() && (!expanded || currentPage !== "todo"))
    todo.hideInput();
  if (calendar.isInputOpen() && (!expanded || currentPage !== "calendar"))
    calendar.hideInput();
  if (!expanded || currentPage !== "shelf") shelf.onLeave();
  if (!expanded || currentPage !== "home") home.onLeave();
  if (!expanded || currentPage !== "notifications") notifications.onLeave();
  if (!expanded || currentPage !== "shortcuts") shortcuts.onLeave();
};
router.hooks.onPageEnter = (next) => {
  if (next === "home") home.onEnter();
  if (next === "calendar") calendar.onEnter();
  if (next === "todo") todo.onEnter();
  if (next === "shelf") shelf.onEnter();
  if (next === "notifications") notifications.onEnter();
  if (next === "shortcuts") shortcuts.onEnter();
};
router.hooks.onStateChange = (next) => {
  lyrics.onStateChange(next);
};
router.hooks.onPinChange = (pinned) => {
  home.syncPinState(pinned);
  shortcuts.syncPinState(pinned);
};

// Navigasi tombol & dots
// 5-second non-intrusive hold-to-reposition gesture + navigation clicks
const HOLD_GRACE_MS = 1100;
const HOLD_TARGET_MS = 5000;
const holdPosRing = document.getElementById("holdPosRing");
const holdPosTxt = document.getElementById("holdPosTxt");
const posDoneBtn = document.getElementById("posDoneBtn");
const posOptsEl = document.getElementById("posOpts");
let holdTimer = null;
let holdGraceTimer = null;
let holdRaf = 0;
let holdStartAt = 0;
let holdOrigin = null;
let lastHoldPing = 0;
let suppressNextClick = false;
let wasPinnedBeforePos = false;

function syncPositionOverlayUI() {
  const pos = router.state.notchPosition || "center";
  if (holderEl) holderEl.dataset.pos = pos;
  posOptsEl?.querySelectorAll(".pos-opt").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.pos === pos);
  });
  const titleEl = document.getElementById("posTitleTxt");
  const lEl = document.getElementById("posLblLeft");
  const cEl = document.getElementById("posLblCenter");
  const rEl = document.getElementById("posLblRight");
  if (titleEl) titleEl.textContent = t("pos.overlay_title");
  if (lEl) lEl.textContent = t("gen.pos_left");
  if (cEl) cEl.textContent = t("gen.pos_center");
  if (rEl) rEl.textContent = t("gen.pos_right");
  if (posDoneBtn) posDoneBtn.textContent = t("pos.done");
}

function enterRepositionMode() {
  suppressNextClick = true;
  setTimeout(() => {
    suppressNextClick = false;
  }, 450);
  wasPinnedBeforePos = router.state.isPinned;
  router.state.isRepositioning = true;
  router.state.isHovered = true;
  if (router.state.interactionMode === "click") {
    router.state.isExpandedByClick = true;
  }
  playChime?.("water_tap");
  mascot.bumpActivity();
  mascot.setMood("happy", 1500);
  syncPositionOverlayUI();
  invoke("set_shortcuts_pinned", { pinned: true }).catch(() => {});
  router.renderActivePage();
}

function exitRepositionMode() {
  if (!router.state.isRepositioning) return;
  cancelHoldGesture();
  suppressNextClick = false;
  router.state.isRepositioning = false;
  if (!wasPinnedBeforePos) {
    invoke("set_shortcuts_pinned", { pinned: false }).catch(() => {});
  }
  router.renderActivePage();
  if (router.isNotchExpanded()) router.holdOpen(900);
}

function cancelHoldGesture() {
  clearTimeout(holdTimer);
  holdTimer = null;
  clearTimeout(holdGraceTimer);
  holdGraceTimer = null;
  cancelAnimationFrame(holdRaf);
  holdRaf = 0;
  holdOrigin = null;
  lastHoldPing = 0;
  mn.classList.remove("is-holding-pos");
  if (holdPosRing) holdPosRing.style.strokeDashoffset = "100";
}

function tickHoldGesture() {
  if (!holdStartAt || !holdTimer) return;
  const now = performance.now();
  const elapsed = now - holdStartAt;
  mn.classList.add("is-holding-pos");
  const pct = Math.min(1, (elapsed - HOLD_GRACE_MS) / (HOLD_TARGET_MS - HOLD_GRACE_MS));
  if (holdPosRing) holdPosRing.style.strokeDashoffset = (100 - pct * 100).toFixed(1);
  const remSec = Math.max(1, Math.ceil((HOLD_TARGET_MS - elapsed) / 1000));
  if (holdPosTxt) {
    holdPosTxt.textContent = t("pos.hold_hint").replace("{s}", String(remSec));
  }
  if (router.isNotchExpanded() && now - lastHoldPing > 450) {
    lastHoldPing = now;
    router.holdOpen(1000);
  }
  if (elapsed < HOLD_TARGET_MS) {
    holdRaf = requestAnimationFrame(tickHoldGesture);
  }
}

posOptsEl?.addEventListener("click", (e) => {
  const btn = e.target.closest(".pos-opt[data-pos]");
  if (!btn) return;
  e.stopPropagation();
  const nextPos = btn.dataset.pos || "center";
  router.state.notchPosition = nextPos;
  posOptsEl?.querySelectorAll(".pos-opt").forEach((b) => {
    b.classList.toggle("active", b.dataset.pos === nextPos);
  });
  playChime?.("water_tap");
  invoke("set_notch_position", { position: nextPos }).catch(() => {});
});

posDoneBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  playChime?.("water_tap");
  exitRepositionMode();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && router.state.isRepositioning) {
    e.preventDefault();
    exitRepositionMode();
  }
});

mn.addEventListener(
  "pointerdown",
  (e) => {
    if (e.button !== 0) return;
    if (router.isNotchExpanded() && !e.target.closest?.("#homeHideBtn, #homePowerBtn, #homeSettingsBtn")) {
      router.holdOpen(1000);
    }
    if (
      !router.state.holdRepositionEnabled ||
      router.state.isUserHidden ||
      router.state.isRepositioning ||
      router.state.bootPhase !== "done"
    ) {
      return;
    }
    if (
      e.target.closest?.(
        "button, input, textarea, select, a, [role='button'], #pageDots, .home-nav-btn, .home-app-pill, .home-stat-pill, .home-ctrl-pill, .home-vibe-card, .sh-card, .sh-clear, .zone, #shelfItems, .todo-row, .trow, .vol-track, .vol-wrap, .sc-tile, .sc-qpill, .sc-hdr-btn, .cd, .c2, .ncard, .ctl, .wbtn, .pill, .bub, .mmpin, .mmoff, .arw, .pos-opt, .pos-done-btn, .l-pos, .l-update, .upd-btn, .upd-skip-btn, .pomo-time-btn, .pomo-edit, .pomo-nudge, .pomo-min-inp, .pomo-save, .pomo-reset-btn",
      )
    ) {
      return;
    }
    cancelHoldGesture();
    holdStartAt = performance.now();
    holdOrigin = { x: e.clientX, y: e.clientY };
    holdTimer = setTimeout(() => {
      holdTimer = null;
      cancelHoldGesture();
      enterRepositionMode();
    }, HOLD_TARGET_MS);
    holdGraceTimer = setTimeout(() => {
      holdGraceTimer = null;
      if (holdTimer && holdStartAt) {
        holdRaf = requestAnimationFrame(tickHoldGesture);
      }
    }, HOLD_GRACE_MS);
  },
  { passive: true },
);

mn.addEventListener(
  "pointermove",
  (e) => {
    if (!holdOrigin || !holdTimer) return;
    const dist = Math.hypot(e.clientX - holdOrigin.x, e.clientY - holdOrigin.y);
    if (dist > 26) cancelHoldGesture();
  },
  { passive: true },
);
["pointerup", "pointercancel", "pointerleave"].forEach((evt) => {
  mn.addEventListener(evt, cancelHoldGesture, { passive: true });
});

mn.addEventListener("click", (e) => {
  if (suppressNextClick) {
    e.stopPropagation();
    suppressNextClick = false;
    return;
  }
  if (router.state.isUserHidden) {
    e.stopPropagation();
    playChime?.("water_tap");
    mascot.bumpActivity();
    mascot.setMood("happy", 1200);
    router.state.isUserHidden = false;
    mn.classList.remove("is-user-min", "min-hover");
    router.state.isHovered = true;
    router.state.isExpandedByClick = true;
    media.syncVolumeFromSystem();
    invoke("set_notch_hidden", { hidden: false }).catch(() => {});
    router.renderActivePage();
    router.holdOpen(1000);
    return;
  }
  if (
    !router.state.isUpdatePopup &&
    router.state.interactionMode === "click" &&
    !router.state.isExpandedByClick
  ) {
    e.stopPropagation();
    router.state.isExpandedByClick = true;
    router.clearPeek();
    media.syncVolumeFromSystem();
    router.renderActivePage();
  }
});

document.querySelectorAll(".js-prev-page").forEach((b) => {
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    router.prevPage();
  });
});
document.querySelectorAll(".js-next-page").forEach((b) => {
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    router.nextPage();
  });
});
const dotsNavEl = document.getElementById("pageDots");
const dotHoverTipEl = document.getElementById("dotHoverTip");
let dotTipHideTimer = null;

function showDotTipFor(dot, autoHideMs = 0) {
  if (!dot || !dotHoverTipEl) return;
  clearTimeout(dotTipHideTimer);
  const lbl = dot.querySelector(".dot-lbl")?.textContent || dot.title || dot.dataset.name;
  const mnRect = mn.getBoundingClientRect();
  const dRect = dot.getBoundingClientRect();
  const cx = Math.max(46, Math.min(mnRect.width - 46, dRect.left - mnRect.left + dRect.width / 2));
  dotHoverTipEl.textContent = lbl;
  dotHoverTipEl.style.left = `${cx.toFixed(1)}px`;
  dotHoverTipEl.classList.add("on");
  if (autoHideMs > 0) {
    dotTipHideTimer = setTimeout(() => dotHoverTipEl.classList.remove("on"), autoHideMs);
  }
}

dotsNavEl?.addEventListener("click", (e) => {
  e.stopPropagation();
  const dot = e.target.closest("i[data-page]");
  if (!dot) return;
  const target = dot.dataset.name || parseInt(dot.dataset.page, 10);
  router.goToPage(target);
  requestAnimationFrame(() => showDotTipFor(dot, 950));
});

dotsNavEl?.addEventListener("pointerover", (e) => {
  const dot = e.target.closest("i[data-name]");
  if (dot) showDotTipFor(dot, 0);
});
dotsNavEl?.addEventListener("pointerleave", () => {
  clearTimeout(dotTipHideTimer);
  dotHoverTipEl?.classList.remove("on");
});

// Wheel navigation & scroll (supports both DOM wheel and OS-level WH_MOUSE_LL fallback)
let wheelCooldown = 0;
let wheelAccum = 0;
let wheelIdleTimer = null;
let lastOsWheelAt = 0;

function nudgeScrollEdge(el, dy) {
  if (!el || el.dataset.edgeNudging === "1") return;
  el.dataset.edgeNudging = "1";
  el.style.transform = `translateY(${dy > 0 ? -3 : 3}px)`;
  setTimeout(() => {
    el.style.transform = "";
    el.dataset.edgeNudging = "";
  }, 140);
}

function canScrollYAt(el, dy) {
  if (!el || el.scrollHeight <= el.clientHeight + 2) return false;
  if (dy < 0) return el.scrollTop > 1;
  if (dy > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 2;
  return false;
}

function canScrollXAt(el, dx) {
  if (!el || el.scrollWidth <= el.clientWidth + 2) return false;
  if (dx < 0) return el.scrollLeft > 1;
  if (dx > 0) return el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
  return false;
}

function handleNotchScroll(target, deltaX, deltaY, rawEvent = null) {
  if (
    (!router.state.isHovered && !router.isNotchExpanded()) ||
    document.activeElement?.tagName === "INPUT"
  ) {
    return;
  }

  const dx = Number(deltaX) || 0;
  const dy = Number(deltaY) || 0;
  if (!dx && !dy) return;

  const isHoriz = Math.abs(dx) > Math.abs(dy);
  const hitEl = target && typeof target.closest === "function" ? target : mn;

  // Vertical scroll inside scrollable lists when not at boundary
  if (!isHoriz) {
    const inTodo = hitEl.closest("#todoList");
    if (inTodo && todo.getItems().length > 2) {
      if (todo.getStyle() === "horizontal" && canScrollXAt(inTodo, dy)) {
        inTodo.scrollLeft += dy * 1.2;
        rawEvent?.preventDefault?.();
        return;
      }
      if (todo.getStyle() !== "horizontal" && canScrollYAt(inTodo, dy)) {
        if (!rawEvent) inTodo.scrollTop += dy;
        return;
      }
    }

    const inShelf = hitEl.closest("#shelfItems");
    if (inShelf && shelf.getCount() > 4 && canScrollXAt(inShelf, dy)) {
      inShelf.scrollLeft += dy * 1.2;
      rawEvent?.preventDefault?.();
      return;
    }

    // Scroll-lock Notifications & Shortcuts lists: vertical scroll strictly stays inside
    // the list while cursor is over it; moving cursor outside restores section scrolling.
    const inNotif = hitEl.closest("#notifList");
    if (inNotif) {
      if (canScrollYAt(inNotif, dy)) {
        if (!rawEvent) inNotif.scrollTop += dy;
      } else {
        rawEvent?.preventDefault?.();
        nudgeScrollEdge(inNotif, dy);
      }
      wheelAccum = 0;
      return;
    }

    const inSc = hitEl.closest("#scGrid");
    if (inSc) {
      if (canScrollYAt(inSc, dy)) {
        if (!rawEvent) inSc.scrollTop += dy;
      } else {
        rawEvent?.preventDefault?.();
        nudgeScrollEdge(inSc, dy);
      }
      wheelAccum = 0;
      return;
    }

    // Calendar scroll containment: scroll events, week strip, or month grid without jumping Notch pages
    const inCalList = hitEl.closest("#calList");
    if (inCalList) {
      if (canScrollYAt(inCalList, dy)) {
        if (!rawEvent) inCalList.scrollTop += dy;
      } else {
        rawEvent?.preventDefault?.();
        nudgeScrollEdge(inCalList, dy);
      }
      wheelAccum = 0;
      return;
    }

    const inCalStrip = hitEl.closest("#calStrip");
    if (inCalStrip) {
      rawEvent?.preventDefault?.();
      calendar.stepWeek?.(dy > 0 ? 1 : -1);
      wheelAccum = 0;
      return;
    }

    const inCalGrid = hitEl.closest("#cxGrid");
    if (inCalGrid) {
      rawEvent?.preventDefault?.();
      calendar.stepMonth?.(dy > 0 ? 1 : -1);
      wheelAccum = 0;
      return;
    }

    if (hitEl.closest("#volWrap")) {
      rawEvent?.preventDefault?.();
      media.handleVolumeWheel(dy);
      return;
    }
  } else {
    const inDock = hitEl.closest("#homeSectionDock");
    if (inDock && canScrollXAt(inDock, dx)) {
      if (!rawEvent) inDock.scrollLeft += dx;
      return;
    }
  }

  if (!router.state.scrollNavEnabled || router.state.isLyricsOpen) return;

  const rawDelta = isHoriz ? dx : dy;
  if (!rawDelta) return;

  rawEvent?.preventDefault?.();
  mascot.bumpActivity();

  if (!router.isNotchExpanded() && router.state.isHovered) {
    router.state.isExpandedByClick = true;
    router.clearPeek();
    media.syncVolumeFromSystem();
    router.renderActivePage();
    wheelCooldown = performance.now() + 180;
    wheelAccum = 0;
    return;
  }

  const now = performance.now();
  if (now < wheelCooldown) return;

  const signed = router.state.scrollNavInvert ? -rawDelta : rawDelta;
  wheelAccum =
    Math.sign(signed) === Math.sign(wheelAccum)
      ? wheelAccum + signed
      : signed;
  clearTimeout(wheelIdleTimer);
  wheelIdleTimer = setTimeout(() => {
    wheelAccum = 0;
  }, 140);

  if (Math.abs(wheelAccum) >= 22) {
    const dir = wheelAccum > 0 ? 1 : -1;
    wheelAccum = 0;
    if (router.stepPage(dir)) {
      wheelCooldown = now + 165;
    } else {
      wheelCooldown = now + 125;
    }
  }
}

window.addEventListener(
  "wheel",
  (e) => {
    // Ignore native DOM wheel if OS hook already delivered the same tick
    if (performance.now() - lastOsWheelAt < 35) {
      e.preventDefault();
      return;
    }
    const mult = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 120 : 1;
    handleNotchScroll(e.target, e.deltaX * mult, e.deltaY * mult, e);
  },
  { passive: false },
);

appWin.listen("notch-os-wheel", (ev) => {
  const p = ev.payload;
  if (!p) return;
  lastOsWheelAt = performance.now();
  const target =
    document.elementFromPoint(
      Math.max(1, Math.min(window.innerWidth - 2, p.x || window.innerWidth / 2)),
      Math.max(1, Math.min(window.innerHeight - 2, p.y || 24)),
    ) || mn;
  handleNotchScroll(target, p.deltaX, p.deltaY, null);
});

async function applyConfigData(cfg) {
  lastNotchCfg = cfg;
  const nextLangPref = cfg.language || "auto";
  let langChanged = false;
  if (nextLangPref !== lastLangPref) {
    lastLangPref = nextLangPref;
    const resolvedLang = await setLanguage(nextLangPref);
    langChanged = resolvedLang !== lastAppliedLang;
    lastAppliedLang = resolvedLang;
  }

  const themeSig = `${cfg.theme_preset}|${cfg.custom_c1}|${cfg.custom_c2}|${cfg.custom_c3}|${!!cfg.notch_solid_dark}`;
  if (themeSig !== lastThemeSig) {
    lastThemeSig = themeSig;
    applyTheme(cfg.theme_preset, cfg);
  }
  const glassSig = `${cfg.bg_backdrop}|${cfg.bg_opacity}|${cfg.notch_bg_opacity}|${cfg.comp_opacity}|${cfg.comp_blur}|${cfg.btn_opacity}|${cfg.btn_blur}|${cfg.glass_rim}|${!!cfg.dynamic_island}|${!!cfg.notch_solid_dark}`;
  if (glassSig !== lastGlassSig) {
    lastGlassSig = glassSig;
    applyGlassConfig(cfg);
  }

  router.state.interactionMode = cfg.interaction_mode || "hover";
  router.state.scrollNavEnabled = cfg.scroll_nav_enabled !== false;
  router.state.scrollNavWrap = !!cfg.scroll_nav_wrap;
  router.state.scrollNavInvert = !!cfg.scroll_nav_invert;
  router.state.restingMode = cfg.resting_mode || "pet";
  router.state.showPetTime = cfg.show_pet_time !== false;
  router.state.petTimeFormat = cfg.pet_time_format === "12h" ? "12h" : "24h";
  router.state.showPetDate = cfg.show_pet_date !== false;
  router.state.showPetYear = cfg.show_pet_year !== false;
  router.state.petDateStyle = cfg.pet_date_style === "minimal" ? "minimal" : "full";
  router.state.petChronoSwap = !!cfg.pet_chrono_swap;
  router.state.dynamicIsland = !!cfg.dynamic_island;
  router.setPageOrder(cfg.section_order);
  router.setDotsAlign(cfg.section_dots_align);
  router.setEnabledPages({
    home: cfg.enable_home !== false,
    music: cfg.enable_music !== false,
    pomo: cfg.enable_pomo !== false,
    water: cfg.enable_water !== false,
    shelf: cfg.enable_shelf !== false,
    todo: cfg.enable_todo !== false,
    calendar: cfg.enable_calendar !== false,
    notifications: cfg.enable_notifications !== false,
    system: cfg.enable_system_stats !== false,
    shortcuts: cfg.enable_shortcuts !== false,
  });
  router.state.lyricsPinnedOpen = !!cfg.lyrics_pinned_open;
  router.state.peekDurationMs = cfg.peek_duration_ms || 2400;
  router.state.notchPosition = ["left", "center", "right"].includes(cfg.notch_position)
    ? cfg.notch_position
    : "center";
  router.state.holdRepositionEnabled = cfg.hold_reposition_enabled !== false;
  syncPositionOverlayUI();
  router.state.homeShowLine = cfg.home_show_line !== false;
  router.state.homeShowNav = cfg.home_show_nav !== false;
  router.state.homeShowRecent = cfg.home_show_recent !== false;
  const noQuote = !router.state.homeShowLine;
  mn.classList.toggle("home-no-quote", noQuote);
  mn.classList.toggle(
    "home-compact-1",
    noQuote && (router.state.homeShowNav !== router.state.homeShowRecent),
  );
  mn.classList.toggle(
    "home-compact-0",
    noQuote && !router.state.homeShowNav && !router.state.homeShowRecent,
  );

  soundFlags.pomo = cfg.enable_sound !== false;
  soundFlags.waterTap = cfg.water_tap_sound !== false;
  soundFlags.waterRemind = cfg.water_reminder_sound !== false;

  const trackEyes = !!cfg.mascot_follow_cursor;
  document.documentElement.classList.toggle("mascot-track", trackEyes);
  if (!trackEyes) {
    document.documentElement.style.setProperty("--gx", "0");
    document.documentElement.style.setProperty("--gy", "0");
  }

  mascot.render(cfg.mascot_style);
  home.onConfig(cfg);
  media.onConfig(cfg);
  pomo.onConfig(cfg);
  water.onConfig(cfg);
  shelf.onConfig(cfg);
  todo.onConfig(cfg);
  calendar.onConfig(cfg);
  notifications.onConfig(cfg);
  shortcuts.onConfig(cfg);

  if (langChanged) {
    home.refreshLanguage();
    media.refreshLanguage();
    lyrics.refreshLanguage();
    pomo.refreshLanguage();
    shelf.refreshLanguage();
    todo.refreshLanguage();
    calendar.refreshLanguage();
    notifications.refreshLanguage();
    systemStats.refreshLanguage();
    shortcuts.refreshLanguage();
    router.refreshDotLabels();
    syncPositionOverlayUI();
    syncUpdatePopupLabels();
  }
  updateClock();

  router.renderActivePage();
}

// === PER-MONITOR TARGETED EVENTS ===
appWin.listen("notch-hover", (ev) => {
  mascot.bumpActivity();
  router.state.isHovered = !!ev.payload;
  if (router.state.isUpdatePopup || router.state.isRepositioning) return;
  if (!router.state.isHovered) {
    router.state.isExpandedByClick = false;
  } else if (router.state.interactionMode === "hover") {
    router.clearPeek();
    media.syncVolumeFromSystem();
  }
  router.renderActivePage();
});

// === SOFTWARE UPDATE NOTCH POP-UP ===
const notchUpdKicker = document.getElementById("notchUpdKicker");
const notchUpdVer = document.getElementById("notchUpdVer");
const notchUpdNotes = document.getElementById("notchUpdNotes");
const notchUpdSkipBtn = document.getElementById("notchUpdSkipBtn");
const notchUpdLaterBtn = document.getElementById("notchUpdLaterBtn");
const notchUpdInstallBtn = document.getElementById("notchUpdInstallBtn");
const notchUpdProgFill = document.getElementById("notchUpdProgFill");
const notchUpdProgTxt = document.getElementById("notchUpdProgTxt");
let activeUpdateVer = "";
let updLabelsSynced = false;

function syncUpdatePopupLabels() {
  updLabelsSynced = true;
  if (notchUpdKicker) notchUpdKicker.textContent = t("upd.kicker");
  if (notchUpdSkipBtn) notchUpdSkipBtn.textContent = t("upd.skip");
  if (notchUpdLaterBtn) notchUpdLaterBtn.textContent = t("upd.later");
  if (notchUpdInstallBtn) notchUpdInstallBtn.textContent = t("app.update_now");
}

function setUpdBarPct(pct) {
  if (!notchUpdProgFill) return;
  const ratio = Math.max(0, Math.min(1, Number(pct || 0) / 100));
  notchUpdProgFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
}

function renderNotchUpdateStatus(p) {
  if (!p) return;
  if (!updLabelsSynced) syncUpdatePopupLabels();
  if (p.latest_version) activeUpdateVer = p.latest_version;
  if (notchUpdVer) {
    const verTxt = activeUpdateVer ? `v${activeUpdateVer}` : "";
    if (notchUpdVer.textContent !== verTxt) notchUpdVer.textContent = verTxt;
  }
  const st = p.status || "idle";
  const busy = st === "downloading" || st === "installing";
  mn.classList.toggle("upd-busy", busy);

  if (st === "downloading") {
    const pct = Math.max(0, Math.min(100, Number(p.progress_pct || 0)));
    setUpdBarPct(Math.max(4, pct));
    if (notchUpdProgTxt) notchUpdProgTxt.textContent = `${t("upd.downloading")} ${pct}%`;
    if (notchUpdNotes) notchUpdNotes.textContent = t("upd.verifying_sub");
  } else if (st === "installing") {
    setUpdBarPct(100);
    if (notchUpdProgTxt) notchUpdProgTxt.textContent = t("upd.installing");
    if (notchUpdNotes) notchUpdNotes.textContent = t("upd.restarting_sub");
  } else if (st === "error") {
    setUpdBarPct(0);
    if (notchUpdNotes) notchUpdNotes.textContent = p.error || t("upd.err_generic");
  } else if (st === "available") {
    if (notchUpdNotes) {
      notchUpdNotes.textContent = p.release_notes || t("app.update_sub");
    }
  }
}

notchUpdLaterBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  playChime?.("water_tap");
  router.hideUpdatePopup();
  invoke("dismiss_update_popup").catch(() => {});
});

notchUpdSkipBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  playChime?.("water_tap");
  const ver = activeUpdateVer;
  router.hideUpdatePopup();
  if (ver) {
    invoke("skip_update_version", { version: ver }).catch(() => {});
  }
});

notchUpdInstallBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  playChime?.("water_tap");
  mn.classList.add("upd-busy");
  setUpdBarPct(4);
  if (notchUpdProgTxt) notchUpdProgTxt.textContent = `${t("upd.downloading")} 0%`;
  invoke("install_app_update").catch((err) => {
    mn.classList.remove("upd-busy");
    setUpdBarPct(0);
    if (notchUpdNotes) notchUpdNotes.textContent = String(err || t("upd.err_generic"));
  });
});

listen("notch-update-available", (ev) => {
  const p = ev.payload;
  if (!p) return;
  renderNotchUpdateStatus(p);
  mascot.bumpActivity();
  mascot.setMood("happy", 1500);
  playChime?.("water_tap");
  router.showUpdatePopup();
});

listen("update-status-changed", (ev) => {
  const p = ev.payload;
  if (!p) return;
  renderNotchUpdateStatus(p);
  if ((p.status === "downloading" || p.status === "installing") && !router.state.isUpdatePopup) {
    router.showUpdatePopup();
  }
});

listen("notch-update-dismiss", () => {
  router.hideUpdatePopup();
});

appWin.listen("notch-proximity", (ev) => {
  router.state.isObstructed = !!ev.payload;
  if (!router.isNotchExpanded()) router.renderActivePage();
});

appWin.listen("notch-hotkey-toggle", (ev) => {
  const open = !!ev.payload;
  router.state.isHovered = open;
  router.state.isExpandedByClick = open;
  if (open) media.syncVolumeFromSystem();
  router.renderActivePage();
});

appWin.listen("notch-min-hover", (ev) => {
  mn.classList.toggle("min-hover", router.state.isUserHidden && !!ev.payload);
});

appWin.listen("mascot-gaze", (ev) => {
  const g = ev.payload;
  if (!g) return;
  const rs = document.documentElement.style;
  rs.setProperty("--gx", Number(g.x || 0).toFixed(3));
  rs.setProperty("--gy", Number(g.y || 0).toFixed(3));
});

listen("notch-hidden-changed", (ev) => {
  const hidden = !!ev.payload;
  router.state.isUserHidden = hidden;
  mn.classList.toggle("is-user-min", hidden);
  if (hidden) {
    router.state.isHovered = false;
    router.state.isExpandedByClick = false;
    mn.classList.remove("min-hover");
    router.clearPeek();
  } else {
    mn.classList.remove("min-hover");
  }
  router.renderActivePage();
});

appWin.listen("shelf-drag-enter", () => shelf.handleDragEnter());
appWin.listen("shelf-drag-leave", () => shelf.handleDragLeave());
appWin.listen("shelf-drag-position", (ev) =>
  shelf.handleDragPosition(ev.payload),
);
appWin.listen("shelf-drag-drop", (ev) => shelf.handleDropPaths(ev.payload));

listen("notch-position-changed", (ev) => {
  const nextPos = ["left", "center", "right"].includes(ev.payload)
    ? ev.payload
    : "center";
  router.state.notchPosition = nextPos;
  requestAnimationFrame(() => {
    syncPositionOverlayUI();
    mn.classList.remove("pos-land");
    void mn.offsetWidth;
    mn.classList.add("pos-land");
    setTimeout(() => mn.classList.remove("pos-land"), 260);
  });
});

// === GLOBAL BROADCAST EVENTS ===
let lastNotchCfg = null;
let notchPreviewRaf = 0;
let pendingNotchGlass = null;

listen("glass-preview", (ev) => {
  const patch = ev.payload;
  if (!patch) return;
  pendingNotchGlass = Object.assign(pendingNotchGlass || {}, patch);
  if (notchPreviewRaf) return;
  notchPreviewRaf = requestAnimationFrame(() => {
    notchPreviewRaf = 0;
    const p = pendingNotchGlass;
    pendingNotchGlass = null;
    if (!p) return;
    const merged = Object.assign(lastNotchCfg ? { ...lastNotchCfg } : {}, p);
    lastNotchCfg = merged;
    lastThemeSig = `${merged.theme_preset}|${merged.custom_c1}|${merged.custom_c2}|${merged.custom_c3}|${!!merged.notch_solid_dark}`;
    lastGlassSig = `${merged.bg_backdrop}|${merged.bg_opacity}|${merged.notch_bg_opacity}|${merged.comp_opacity}|${merged.comp_blur}|${merged.btn_opacity}|${merged.btn_blur}|${merged.glass_rim}|${!!merged.dynamic_island}|${!!merged.notch_solid_dark}`;
    applyTheme(merged.theme_preset, merged);
    applyGlassConfig(merged);
  });
});

listen("config-updated", (ev) => {
  lastNotchCfg = ev.payload;
  applyConfigData(ev.payload);
});
listen("pomo-reset", () => pomo.resetTimer());
listen("calendar-updated", (ev) => calendar.loadJson(ev.payload));
listen("media-update", (ev) => media.applyMediaPayload(ev.payload));
listen("media-seek-sync", (ev) => media.syncSeekFromRemote(ev.payload));
listen("lyrics-data-sync", (ev) => lyrics.applySharedData(ev.payload));
listen("lyrics-ui-sync", (ev) => lyrics.applySharedUi(ev.payload));
listen("notifications-sync", (ev) => notifications.applySync(ev.payload));
listen("recent-apps-sync", (ev) => home.applyRecentApps(ev.payload));
listen("system-stats", (ev) => {
  systemStats.applyStats(ev.payload);
  home.applyStats(ev.payload);
});
listen("volume-sync", (ev) => {
  if (!media.isVolBusy())
    media.renderVolumeUI(ev.payload.volume, ev.payload.muted);
  shortcuts.syncVolume(ev.payload.volume, ev.payload.muted);
});

const barBoxCache = Array.from(document.querySelectorAll(".js-bars")).map((barBox) => ({
  barBox,
  bars: Array.from(barBox.querySelectorAll("i")),
}));
let lastBarsActive = false;

listen("audio-peak", (ev) => {
  const peak = Number(ev.payload) || 0;
  mascot.setAudioBeat(peak);
  const active = peak > 0.02;
  if (!active && !lastBarsActive) return;
  lastBarsActive = active;
  for (let k = 0; k < barBoxCache.length; k++) {
    const { barBox, bars } = barBoxCache[k];
    if (active) {
      barBox.classList.remove("playing");
      const mults = [0.65, 1.0, 0.85, 0.95, 0.7];
      for (let i = 0; i < bars.length; i++) {
        bars[i].style.height = `${Math.max(22, Math.min(100, Math.round(peak * mults[i] * 115)))}%`;
      }
    } else {
      for (let i = 0; i < bars.length; i++) {
        bars[i].style.height = "";
      }
      barBox.classList.toggle("playing", router.state.isPlaying);
    }
  }
});

listen("system-peek", (ev) => {
  const p = ev.payload;
  if (p.kind === "battery_sync") {
    document.documentElement.style.setProperty("--bat", `${p.percent}%`);
    return;
  }
  mascot.bumpActivity();
  if (
    ["capslock", "numlock", "kb_layout", "clipboard", "battery_low"].includes(
      p.kind,
    )
  ) {
    mascot.setMood("surprised", 1800);
  } else if (
    ["charging", "bluetooth", "usb", "network"].includes(p.kind) &&
    p.active
  ) {
    mascot.setMood("happy", 2200);
  }

  if (p.kind === "volume") {
    const ico =
      !p.active || p.percent === 0
        ? `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:#ff7b7b;fill:none;stroke-width:2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>`
        : `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:var(--c1);fill:none;stroke-width:2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
    router.showCustomPeek(
      ico,
      "Volume",
      p.label || "System Master Audio",
      p.active ? `${p.percent}%` : "MUTE",
      p.active ? "var(--c1)" : "#ff7b7b",
      p.percent,
    );
  } else if (p.kind === "brightness") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:#feca57;fill:none;stroke-width:2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
      "Brightness",
      p.label || "Display Backlight",
      `${p.percent}%`,
      "#feca57",
      p.percent,
    );
  } else if (p.kind === "bluetooth") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:#A2E4F5;fill:none;stroke-width:2"><path d="m6.5 6.5 11 11L12 23V1l5.5 5.5-11 11"/></svg>`,
      "Bluetooth",
      p.label || "Bluetooth",
      p.active ? (p.percent > 0 ? "LINKED" : "ON") : "OFF",
      p.active ? "#A2E4F5" : "rgba(255,255,255,.45)",
    );
  } else if (p.kind === "capslock") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:var(--c1);fill:none;stroke-width:2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 15h8"/></svg>`,
      "Caps Lock",
      p.label || "Caps Lock",
      p.active ? "ON" : "OFF",
      p.active ? "var(--c1)" : "rgba(255,255,255,.45)",
    );
  } else if (p.kind === "numlock") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:var(--c2);fill:none;stroke-width:2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01M8 16h4M16 16h.01"/></svg>`,
      "Num Lock",
      p.label || "Numpad",
      p.active ? "ON" : "OFF",
      p.active ? "var(--c2)" : "rgba(255,255,255,.45)",
    );
  } else if (p.kind === "kb_layout") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:var(--c3);fill:none;stroke-width:2"><circle cx="12" cy="12" r="9"/><path d="M2 12h20M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`,
      "Keyboard",
      "Input Language",
      p.label || "EN",
      "var(--c3)",
    );
  } else if (p.kind === "clipboard") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:var(--c1);fill:none;stroke-width:2"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>`,
      "Clipboard",
      p.label || "Copied",
      "COPIED",
      "var(--c1)",
    );
  } else if (p.kind === "usb") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:${p.active ? "#33e07a" : "#feca57"};fill:none;stroke-width:2"><path d="M12 2v15M8 6l4-4 4 4M6 12v2a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-2"/><circle cx="6" cy="11" r="1.5"/><rect x="16.5" y="9.5" width="3" height="3" rx=".5"/></svg>`,
      p.active ? "Drive Connected" : "Drive Ejected",
      p.label || "Storage",
      p.active ? "READY" : "SAFE",
      p.active ? "#33e07a" : "#feca57",
    );
  } else if (p.kind === "network") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:${p.active ? "#33e07a" : "#ff7b7b"};fill:none;stroke-width:2"><path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/></svg>`,
      "Network",
      p.label || "",
      p.active ? "ONLINE" : "OFFLINE",
      p.active ? "#33e07a" : "#ff7b7b",
    );
  } else if (p.kind === "battery_low") {
    const crit = !p.active;
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:${crit ? "#ff5b6b" : "#feca57"};fill:none;stroke-width:2"><rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 11v2M7 11v2"/></svg>`,
      crit ? "Battery Critical" : "Low Battery",
      p.label || "Plug in charger",
      `${p.percent}%`,
      crit ? "#ff5b6b" : "#feca57",
      p.percent,
    );
  } else if (p.kind === "charging") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;fill:${p.active ? "#33e07a" : "#feca57"}"><path d="M13 2L3 14h7l-1 8 10-12h-7z"/></svg>`,
      p.active ? "Charging" : "On Battery",
      p.label || "",
      `${p.percent}%`,
      p.active ? "#33e07a" : "#feca57",
      p.percent,
    );
  } else if (p.kind === "mic") {
    router.showCustomPeek(
      `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:${p.active ? "#33e07a" : "#ff7b7b"};fill:none;stroke-width:2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>`,
      "Microphone",
      p.label || "",
      p.active ? "LIVE" : "MUTED",
      p.active ? "#33e07a" : "#ff7b7b",
    );
  }
});

// Live Pill Dynamic Island sync
let lastLiveKind = null;
setInterval(() => {
  const k = router.liveKind();
  const liveEl = document.getElementById("mmLive");
  if (router.state.dynamicIsland && k !== lastLiveKind) {
    lastLiveKind = k;
    if (
      !router.isNotchExpanded() &&
      mn.dataset.s !== "peek" &&
      mn.dataset.s !== "notif-peek"
    )
      router.renderActivePage();
  }
  if (k && liveEl) {
    liveEl.dataset.k = k;
    if (k === "pomo") {
      const { remSec, totalSec } = pomo.getLiveState();
      document.getElementById("liveTime").textContent = fmtTime(remSec);
      document
        .getElementById("liveRing")
        .style.setProperty(
          "--lp",
          ((1 - remSec / Math.max(1, totalSec)) * 100).toFixed(1),
        );
    }
  }
}, 1000);

// Play/Pause icon pop morph
document.querySelectorAll(".js-play-icon").forEach((el) => {
  new MutationObserver(() => {
    el.classList.remove("pop");
    void el.getBoundingClientRect();
    el.classList.add("pop");
  }).observe(el, { subtree: true, attributes: true, attributeFilter: ["d"] });
});

// Pause animasi CSS saat hidden
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("mm-paused", document.hidden);
});

// Clock
function updateClock() {
  const d = new Date();
  const is12h = router.state.petTimeFormat === "12h";
  const rawH = d.getHours();
  const displayH = is12h ? rawH % 12 || 12 : rawH;
  const hh = is12h ? String(displayH) : String(displayH).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ampm = is12h ? (rawH >= 12 ? "PM" : "AM") : "";
  const tm = is12h ? `${hh}:${mm} ${ampm}` : `${hh}:${mm}`;
  const loc = getIntlLocale();
  const dt = d.toLocaleDateString(loc, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const wd = d.toLocaleDateString(loc, { weekday: "short" }).toUpperCase();
  const dayNum = String(d.getDate());
  const petYear = String(d.getFullYear());

  document.querySelectorAll(".js-hh").forEach((e) => {
    e.textContent = hh;
  });
  document.querySelectorAll(".js-mm").forEach((e) => {
    e.textContent = mm;
  });
  document.querySelectorAll(".js-ampm").forEach((e) => {
    e.textContent = ampm;
  });
  document.querySelectorAll(".js-pet-wd").forEach((e) => {
    e.textContent = wd;
  });
  document.querySelectorAll(".js-pet-daynum").forEach((e) => {
    e.textContent = dayNum;
  });
  document.querySelectorAll(".js-pet-year").forEach((e) => {
    e.textContent = petYear;
  });
  document.querySelectorAll(".js-time").forEach((e) => {
    e.textContent = tm;
  });
  document.querySelectorAll(".js-date").forEach((e) => {
    e.textContent = dt;
  });
  water.checkDailyAutoReset();
}
updateClock();
setInterval(updateClock, 5000);

// Opening animation
function startOpeningAnimation() {
  if (router.state.bootPhase !== "boot") return;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      router.state.bootPhase = "intro";
      router.renderActivePage();
      const fill = document.getElementById("introBarFill");
      if (fill) fill.style.transform = "scaleX(1)";
      setTimeout(() => {
        router.state.bootPhase = "done";
        router.renderActivePage();
      }, 880);
    });
  });
}

appWin.listen("notch-revealed", () => setTimeout(startOpeningAnimation, 50));

// Staggered cold-start boot: render clock & mascot at 0ms, then hydrate heavy backends after opening animation
async function boot() {
  invoke("get_app_logo")
    .then((logoUrl) => {
      if (!logoUrl) return;
      document.querySelectorAll(".js-app-logo").forEach((img) => {
        img.src = logoUrl;
      });
    })
    .catch(() => {});

  const cfg = await invoke("get_config");
  const initHidden = await invoke("get_notch_hidden").catch(() => false);
  router.state.isUserHidden = !!initHidden;
  mn.classList.toggle("is-user-min", router.state.isUserHidden);
  await applyConfigData(cfg);

  let sent = false;
  const sendReady = () => {
    if (sent) return;
    sent = true;
    invoke("notch_ready").catch(() => {});
    setTimeout(startOpeningAnimation, 420);
  };
  requestAnimationFrame(() => requestAnimationFrame(sendReady));
  setTimeout(sendReady, 220);

  // Stagger background state hydration cleanly after intro animation begins/settles
  setTimeout(() => {
    invoke("get_current_media")
      .then((curMedia) => {
        if (curMedia && curMedia.has_media) media.applyMediaPayload(curMedia);
      })
      .catch(() => {});
    lyrics.hydrateFromShared().catch(() => {});
    media.syncVolumeFromSystem();
  }, 380);

  setTimeout(() => {
    invoke("get_system_stats")
      .then((curStats) => {
        if (curStats) {
          systemStats.applyStats(curStats);
          home.applyStats(curStats);
        }
      })
      .catch(() => {});
  }, 1100);

  setTimeout(() => {
    invoke("get_notifications")
      .then((curNotifs) => {
        if (curNotifs) notifications.applySync(curNotifs);
      })
      .catch(() => {});
  }, 1450);

  setTimeout(() => {
    invoke("get_recent_apps")
      .then((curRecent) => {
        if (curRecent) home.applyRecentApps(curRecent);
      })
      .catch(() => {});
  }, 1850);
}

boot();
