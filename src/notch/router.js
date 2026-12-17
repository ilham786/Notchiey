import { t } from "../shared/i18n.js";

const { invoke } = window.__TAURI__.core;

const DOT_LABEL_KEYS = {
  home: "sec_tile.home",
  music: "sec_tile.music",
  pomo: "sec_tile.pomo",
  water: "sec_tile.water",
  shelf: "sec_tile.shelf",
  todo: "sec_tile.todo",
  calendar: "sec_tile.cal",
  notifications: "sec_tile.notif",
  system: "sec_tile.sys",
  shortcuts: "sec_tile.sc",
};

export const DEFAULT_PAGES = [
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
];

export const PAGES = [...DEFAULT_PAGES];

export function normalizeSectionOrder(raw) {
  const seen = new Set();
  const out = [];
  if (Array.isArray(raw)) {
    for (const s of raw) {
      if (DEFAULT_PAGES.includes(s) && !seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    }
  }
  for (const s of DEFAULT_PAGES) {
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  return out;
}

const PAGE_SELECTORS = {
  home: ".l-home",
  music: ".l-music",
  pomo: ".l-pomo",
  water: ".l-water",
  shelf: ".l-shelf",
  todo: ".l-todo",
  calendar: ".l-calendar",
  notifications: ".l-notifications",
  system: ".l-system",
  shortcuts: ".l-shortcuts",
};

const SLIDE_CLASSES = [
  "ly-in-next",
  "ly-in-prev",
  "ly-out-next",
  "ly-out-prev",
];

export function createNotchRouter(mn) {
  const state = {
    bootPhase: "boot", // "boot" | "intro" | "done"
    pageIdx: 0,
    isLyricsOpen: false,
    lyricsPinnedOpen: false,
    calExpanded: (() => {
      try {
        return localStorage.getItem("mmCalX") === "1";
      } catch {
        return false;
      }
    })(),
    dynamicIsland: false,
    interactionMode: "hover",
    restingMode: "pet",
    showPetTime: true,
    petTimeFormat: "24h",
    showPetDate: true,
    showPetYear: true,
    petDateStyle: "full",
    petChronoSwap: false,
    dotsAlign: "center",
    scrollNavEnabled: true,
    scrollNavWrap: false,
    scrollNavInvert: false,
    peekDurationMs: 2400,
    isHovered: false,
    isExpandedByClick: false,
    isPinned: false,
    isObstructed: false,
    isUserHidden: false,
    isRepositioning: false,
    isUpdatePopup: false,
    notchPosition: "center",
    holdRepositionEnabled: true,
    homeShowLine: true,
    homeShowNav: true,
    homeShowRecent: true,
    hasMedia: false,
    isPlaying: false,
    pomoRunning: false,
    dynLyricsW: 520,
    dynIdleLyricsW: 340,
  };

  let peekTimer = null;
  let slideTimer = null;
  let pendingSlideDir = 0; // 1 = next (geser kiri), -1 = prev (geser kanan), 0 = tanpa slide
  let pendingHoldMs = 0;
  let lastHoldInvokeAt = 0;
  const disabledPages = new Set();

  function holdOpen(ms = 1000) {
    if (!isNotchExpanded()) return;
    const now = performance.now();
    if (now - lastHoldInvokeAt < 120) return;
    lastHoldInvokeAt = now;
    invoke("hold_notch_open", { ms }).catch(() => {});
  }

  function enabledIndices() {
    const out = [];
    for (let i = 0; i < PAGES.length; i++) {
      if (!disabledPages.has(PAGES[i])) out.push(i);
    }
    return out;
  }

  const hooks = {
    onHideInputs: () => {},
    onPageEnter: () => {},
    onStateChange: () => {},
    onPinChange: () => {},
  };

  function clearSlideClasses() {
    clearTimeout(slideTimer);
    slideTimer = null;
    mn.querySelectorAll(".ly").forEach((el) =>
      el.classList.remove(...SLIDE_CLASSES),
    );
  }

  function runPageSlide(prevName, nextName, dir) {
    clearSlideClasses();
    if (!dir || prevName === nextName) return;
    const outSel = PAGE_SELECTORS[prevName];
    const inSel = PAGE_SELECTORS[nextName];
    if (!outSel || !inSel) return;

    const outEl = mn.querySelector(outSel);
    const inEl = mn.querySelector(inSel);
    if (!outEl || !inEl) return;

    const isNext = dir > 0;
    outEl.classList.add(isNext ? "ly-out-next" : "ly-out-prev");
    inEl.classList.add(isNext ? "ly-in-next" : "ly-in-prev");

    slideTimer = setTimeout(clearSlideClasses, 360);
  }

  function liveKind() {
    if (state.pomoRunning) return "pomo";
    if (state.hasMedia && state.isPlaying) return "music";
    return null;
  }

  function isNotchExpanded() {
    if (state.isUpdatePopup || state.isRepositioning) return false;
    if (state.isPinned) return true;
    return state.interactionMode === "click"
      ? state.isHovered && state.isExpandedByClick
      : state.isHovered;
  }

  function setPinned(next) {
    state.isPinned = !!next;
    if (state.isPinned) {
      state.isHovered = true;
      if (state.interactionMode === "click") state.isExpandedByClick = true;
      clearPeek();
    }
    invoke("set_shortcuts_pinned", { pinned: state.isPinned }).catch(() => {});
    hooks.onPinChange?.(state.isPinned);
    renderActivePage();
  }

  function getEnabledPages() {
    return PAGES.filter((name) => !disabledPages.has(name));
  }

  function applyNotchState(next) {
    const prev = mn.dataset.s;
    const slideDir = pendingSlideDir;
    pendingSlideDir = 0;
    const navHoldMs = pendingHoldMs;
    pendingHoldMs = 0;

    if (slideDir && PAGE_SELECTORS[prev] && PAGE_SELECTORS[next]) {
      runPageSlide(prev, next, slideDir);
    } else if (prev !== next) {
      clearSlideClasses();
    }

    mn.dataset.s = next;
    mn.dataset.island = state.dynamicIsland ? "1" : "0";
    mn.classList.toggle("has-pet-time", state.showPetTime);
    mn.classList.toggle("has-pet-date", state.showPetDate);
    mn.classList.toggle("has-pet-year", state.showPetYear);
    mn.classList.toggle("pet-12h", state.petTimeFormat === "12h");
    mn.classList.toggle("pet-date-full", state.petDateStyle === "full");
    mn.classList.toggle("pet-swap", state.petChronoSwap);
    mn.classList.toggle("mm-open", state.lyricsPinnedOpen);
    mn.classList.toggle("mm-cal-x", state.calExpanded);
    mn.classList.toggle("mm-pinned", state.isPinned);
    mn.classList.toggle(
      "click-ready",
      state.interactionMode === "click" &&
        state.isHovered &&
        !state.isExpandedByClick,
    );

    const activeList = enabledIndices();
    const dotsBox = document.getElementById("pageDots");
    if (dotsBox) {
      dotsBox.style.display = activeList.length <= 1 ? "none" : "flex";
      dotsBox.dataset.align = state.dotsAlign || "center";
    }

    document.querySelectorAll("#pageDots i").forEach((d, i) => {
      const name = d.dataset.name || PAGES[i];
      const idx = PAGES.indexOf(name);
      if (idx !== -1) d.dataset.page = String(idx);
      d.style.display = disabledPages.has(name) ? "none" : "";
      d.classList.toggle("on", idx === state.pageIdx);
    });

    const petDims = () => {
      const is12h = state.petTimeFormat === "12h";
      const isFull = state.petDateStyle === "full";
      const hasYr = state.showPetYear;
      if (state.showPetTime && state.showPetDate) {
        let w = 224;
        if (isFull && hasYr && is12h) w = 282;
        else if (isFull && hasYr) w = 268;
        else if (hasYr && is12h) w = 264;
        else if (isFull && is12h) w = 256;
        else if (hasYr) w = 248;
        else if (isFull) w = 242;
        else if (is12h) w = 240;
        return { w, h: 30 };
      }
      if (state.showPetTime) {
        return { w: is12h ? 204 : 188, h: 30 };
      }
      if (state.showPetDate) {
        let w = 170;
        if (hasYr && isFull) w = 214;
        else if (hasYr) w = 196;
        else if (isFull) w = 188;
        return { w, h: 30 };
      }
      return { w: 155, h: 30 };
    };
    const pet = petDims();

    let w = next === "pet" ? pet.w : 155,
      h = next === "pet" ? pet.h : 30;
    if (next === "boot") {
      w = 44;
      h = 4;
    } else if (next === "intro") {
      w = 284;
      h = 64;
    } else if (next === "minimal") {
      w = 112;
      h = 5;
    } else if (next === "live") {
      w = 164;
      h = 34;
    } else if (next === "idle-lyrics") {
      w = state.dynIdleLyricsW;
      h = 32;
    } else if (next === "peek") {
      w = 320;
      h = 62;
    } else if (next === "notif-peek") {
      w = 352;
      h = 68;
    } else if (next === "update") {
      w = 406;
      h = 112;
    } else if (next === "position") {
      w = 344;
      h = 92;
    } else if (next === "lyrics") {
      w = state.lyricsPinnedOpen ? 600 : state.dynLyricsW;
      h = 140;
    } else if (next === "calendar" && state.calExpanded) {
      w = 520;
      h = 170;
    } else if (next === "home") {
      w = 500;
      if (state.homeShowLine) {
        h = 192;
      } else if (state.homeShowNav && state.homeShowRecent) {
        h = 158;
      } else if (state.homeShowNav || state.homeShowRecent) {
        h = 126;
      } else {
        h = 116;
      }
    } else if (next === "notifications") {
      w = 476;
      h = 192;
    } else if (
      next === "system" ||
      next === "shortcuts"
    ) {
      w = 448;
      h = 170;
    } else if (!["pet", "idle"].includes(next)) {
      w = 420;
      h = 140;
    }

    const restingW =
      next === "live"
        ? 164
        : state.isLyricsOpen && state.hasMedia
          ? state.lyricsPinnedOpen
            ? 600
            : state.dynIdleLyricsW
          : state.restingMode === "minimal"
            ? 112
            : state.restingMode === "pet"
              ? pet.w
              : 155;

    const holdMs =
      navHoldMs > 0
        ? navHoldMs
        : prev !== next && isNotchExpanded() && PAGE_SELECTORS[next]
          ? 1000
          : null;
    if (holdMs) lastHoldInvokeAt = performance.now();

    invoke("update_notch_hitbox", {
      width: w,
      height: h + (state.dynamicIsland ? 8 : 0),
      restingWidth: restingW,
      holdMs,
    }).catch(() => {});

    if (prev !== next) {
      hooks.onPageEnter(next);
      hooks.onStateChange(next);
    }
  }

  function renderActivePage() {
    if (state.bootPhase !== "done") {
      applyNotchState(state.bootPhase);
      return;
    }

    if (state.isUserHidden) {
      clearPeek();
      applyNotchState("minimal");
      return;
    }

    if (state.isRepositioning) {
      clearPeek();
      applyNotchState("position");
      return;
    }

    if (state.isUpdatePopup) {
      clearPeek();
      applyNotchState("update");
      return;
    }

    const activeList = enabledIndices();
    const expanded = isNotchExpanded() && activeList.length > 0;
    if (peekTimer && !expanded) return;

    const currentPage = PAGES[state.pageIdx] || PAGES[0];
    hooks.onHideInputs(expanded, currentPage);

    if (!expanded) {
      if (
        state.isObstructed &&
        !(state.interactionMode === "click" && state.isHovered)
      ) {
        applyNotchState("minimal");
      } else if (state.isLyricsOpen && state.hasMedia) {
        applyNotchState(state.lyricsPinnedOpen ? "lyrics" : "idle-lyrics");
      } else if (state.dynamicIsland && liveKind()) {
        applyNotchState("live");
      } else if (
        state.restingMode === "minimal" &&
        state.interactionMode === "click" &&
        state.isHovered
      ) {
        applyNotchState("pet");
      } else {
        applyNotchState(state.restingMode);
      }
      return;
    }

    if (currentPage === "music" && state.isLyricsOpen) {
      applyNotchState("lyrics");
    } else {
      applyNotchState(currentPage);
    }
  }

  function getCurrentPage() {
    return PAGES[state.pageIdx] || PAGES[0];
  }

  function goToPage(idxOrName, explicitDir = 0) {
    const list = enabledIndices();
    if (!list.length) return;
    let idx =
      typeof idxOrName === "string" ? PAGES.indexOf(idxOrName) : idxOrName;
    if (!Number.isFinite(idx) || idx < 0) idx = list[0];
    let normalized = ((idx % PAGES.length) + PAGES.length) % PAGES.length;
    if (disabledPages.has(PAGES[normalized])) {
      normalized = list[0];
    }
    if (normalized === state.pageIdx && !state.isLyricsOpen) {
      holdOpen(1000);
      return;
    }

    const dir = explicitDir || (normalized > state.pageIdx ? 1 : -1);
    pendingSlideDir = isNotchExpanded() ? dir : 0;
    if (isNotchExpanded()) pendingHoldMs = 1000;
    state.isLyricsOpen = false;
    state.pageIdx = normalized;
    renderActivePage();
    pulseDots(false);
  }

  function nextPage() {
    const list = enabledIndices();
    if (list.length <= 1) return;
    const pos = list.indexOf(state.pageIdx);
    const nextIdx = list[(pos + 1) % list.length];
    goToPage(nextIdx, 1);
  }
  function prevPage() {
    const list = enabledIndices();
    if (list.length <= 1) return;
    const pos = list.indexOf(state.pageIdx);
    const prevIdx = list[(pos - 1 + list.length) % list.length];
    goToPage(prevIdx, -1);
  }
  function pulseDots(edge = false) {
    const dotsBox = document.getElementById("pageDots");
    if (!dotsBox) return;
    const cls = edge ? "scroll-edge" : "scroll-pulse";
    dotsBox.classList.remove("scroll-pulse", "scroll-edge");
    void dotsBox.offsetWidth;
    dotsBox.classList.add(cls);
  }

  function stepPage(dir, wrap = state.scrollNavWrap) {
    const list = enabledIndices();
    if (list.length <= 1) return false;
    const pos = list.indexOf(state.pageIdx);
    const cur = pos === -1 ? 0 : pos;
    let targetPos = cur + (dir > 0 ? 1 : -1);
    if (wrap) {
      targetPos = ((targetPos % list.length) + list.length) % list.length;
    } else if (targetPos < 0 || targetPos >= list.length) {
      pulseDots(true);
      return false;
    }
    goToPage(list[targetPos], dir > 0 ? 1 : -1);
    pulseDots(false);
    return true;
  }
  function refreshDotLabels() {
    document.querySelectorAll("#pageDots i[data-name]").forEach((dot) => {
      const name = dot.dataset.name || "";
      const key = DOT_LABEL_KEYS[name];
      const lbl = key ? t(key) : name.charAt(0).toUpperCase() + name.slice(1);
      dot.title = lbl;
      dot.setAttribute("aria-label", lbl);
      const span = dot.querySelector(".dot-lbl");
      if (span) span.textContent = lbl;
    });
  }

  function syncDotsOrder() {
    const dotsBox = document.getElementById("pageDots");
    if (!dotsBox) return;
    const byName = new Map();
    dotsBox.querySelectorAll("i[data-name]").forEach((d) => {
      byName.set(d.dataset.name, d);
    });
    PAGES.forEach((name, idx) => {
      const dot = byName.get(name);
      if (dot) {
        dot.dataset.page = String(idx);
        dotsBox.appendChild(dot);
      }
    });
    refreshDotLabels();
  }

  function setPageOrder(order) {
    const curName = PAGES[state.pageIdx] || PAGES[0];
    const normalized = normalizeSectionOrder(order);
    PAGES.splice(0, PAGES.length, ...normalized);
    syncDotsOrder();
    const list = enabledIndices();
    const newIdx = PAGES.indexOf(curName);
    if (newIdx !== -1 && !disabledPages.has(curName)) {
      state.pageIdx = newIdx;
    } else if (list.length) {
      state.pageIdx = list[0];
    }
  }

  function setDotsAlign(align) {
    state.dotsAlign =
      align === "left" || align === "right" ? align : "center";
    const dotsBox = document.getElementById("pageDots");
    if (dotsBox) dotsBox.dataset.align = state.dotsAlign;
  }

  function setEnabledPages(map = {}) {
    Object.entries(map).forEach(([name, on]) => {
      if (on === false) disabledPages.add(name);
      else disabledPages.delete(name);
    });
    const list = enabledIndices();
    if (disabledPages.has(PAGES[state.pageIdx]) && list.length) {
      state.pageIdx = list[0];
    }
  }

  function clearPeek() {
    if (peekTimer) {
      clearTimeout(peekTimer);
      peekTimer = null;
    }
  }

  function showCustomPeek(
    svgHtml,
    titleTxt,
    subTxt,
    rightTxt,
    rightColor,
    barPct = null,
  ) {
    if (state.isUserHidden || state.isRepositioning || isNotchExpanded() || state.bootPhase !== "done") return;
    document.getElementById("peekIcon").innerHTML = svgHtml;
    document.getElementById("peekTitle").textContent = titleTxt;
    document.getElementById("peekSub").textContent = subTxt;
    const right = document.getElementById("peekRight");
    right.textContent = rightTxt;
    right.style.color = rightColor;

    const barWrap = document.getElementById("peekBarWrap");
    const barFill = document.getElementById("peekBarFill");
    if (barPct !== null && barPct >= 0) {
      barWrap.style.display = "block";
      barFill.style.width = `${Math.min(100, Math.max(0, barPct))}%`;
      barFill.style.background = rightColor;
    } else {
      barWrap.style.display = "none";
    }

    applyNotchState("peek");
    clearPeek();
    peekTimer = setTimeout(() => {
      peekTimer = null;
      renderActivePage();
    }, state.peekDurationMs);
  }

  function showNotificationPeek(opts) {
    if (state.isUserHidden || state.isRepositioning || isNotchExpanded() || state.bootPhase !== "done") return;
    const layer = document.getElementById("notifPeekLayer");
    const icoEl = document.getElementById("npeekIco");
    const catEl = document.getElementById("npeekCat");
    const srcEl = document.getElementById("npeekSrc");
    const musicEl = document.getElementById("npeekMusic");
    const titleEl = document.getElementById("npeekTitle");
    const bodyEl = document.getElementById("npeekBody");
    const fillEl = document.getElementById("npeekTimerFill");
    if (!layer || !icoEl || !catEl || !srcEl || !titleEl || !bodyEl) return;

    layer.style.setProperty("--na", opts.color || "var(--c1)");
    icoEl.innerHTML = `<svg viewBox="0 0 24 24">${opts.svgInner || ""}</svg>`;
    catEl.textContent = (opts.category || "APP").toUpperCase();
    srcEl.textContent = opts.source || "Windows";
    titleEl.textContent = opts.title || "Notification";
    bodyEl.textContent = opts.body || "";
    if (musicEl) {
      musicEl.classList.toggle("on", !!state.isPlaying);
    }

    const dur = Math.max(2400, Number(opts.durationMs) || state.peekDurationMs || 3200);
    if (fillEl) {
      fillEl.style.setProperty("--npeek-dur", `${dur}ms`);
      fillEl.classList.remove("run");
      void fillEl.offsetWidth;
      fillEl.classList.add("run");
    }

    applyNotchState("notif-peek");
    clearPeek();
    peekTimer = setTimeout(() => {
      peekTimer = null;
      renderActivePage();
    }, dur);
  }

  function setDynamicWidths(expW, idleW) {
    state.dynLyricsW = state.lyricsPinnedOpen ? 600 : expW;
    state.dynIdleLyricsW = idleW;
    document.documentElement.style.setProperty(
      "--dyn-lyr-w",
      `${state.dynLyricsW}px`,
    );
    document.documentElement.style.setProperty(
      "--dyn-idle-lyr-w",
      `${state.dynIdleLyricsW}px`,
    );
    if (mn.dataset.s === "lyrics" || mn.dataset.s === "idle-lyrics") {
      applyNotchState(mn.dataset.s);
    }
  }

  function setCalExpanded(val) {
    state.calExpanded = !!val;
    try {
      localStorage.setItem("mmCalX", state.calExpanded ? "1" : "0");
    } catch {}
    renderActivePage();
  }

  function showUpdatePopup() {
    if (state.bootPhase !== "done") return;
    if (state.isUserHidden) {
      state.isUserHidden = false;
      mn.classList.remove("is-user-min", "min-hover");
      invoke("set_notch_hidden", { hidden: false }).catch(() => {});
    }
    state.isExpandedByClick = false;
    state.isUpdatePopup = true;
    invoke("set_update_popup_open", { open: true }).catch(() => {});
    clearPeek();
    renderActivePage();
  }

  function hideUpdatePopup() {
    if (!state.isUpdatePopup) return;
    state.isUpdatePopup = false;
    invoke("set_update_popup_open", { open: false }).catch(() => {});
    renderActivePage();
  }

  return {
    state,
    hooks,
    liveKind,
    isNotchExpanded,
    applyNotchState,
    renderActivePage,
    getCurrentPage,
    getEnabledPages,
    setPinned,
    goToPage,
    nextPage,
    prevPage,
    stepPage,
    setPageOrder,
    refreshDotLabels,
    setDotsAlign,
    setEnabledPages,
    clearPeek,
    showCustomPeek,
    showNotificationPeek,
    setDynamicWidths,
    setCalExpanded,
    showUpdatePopup,
    hideUpdatePopup,
    holdOpen,
  };
}
