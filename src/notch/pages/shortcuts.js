import { t } from "../../shared/i18n.js";
import { escHtml } from "../../shared/theme.js";
import { shortcutIconSvg } from "../../shared/shortcut_icons.js";

const { invoke } = window.__TAURI__.core;

export function createShortcutsModule({ router, mascot, playChime }) {
  const hdrTitle = document.getElementById("scHdrTitle");
  const countPill = document.getElementById("scCountPill");
  const addBtn = document.getElementById("scManageBtn");
  const clearBtn = document.getElementById("scClearBtn");
  const pinBtn = document.getElementById("scPinBtn");

  const soundBtn = document.getElementById("scSoundBtn");
  const soundTxt = document.getElementById("scSoundTxt");
  const soundIco = document.getElementById("scSoundIco");

  const alertsBtn = document.getElementById("scAlertsBtn");
  const alertsTxt = document.getElementById("scAlertsTxt");

  const autohideBtn = document.getElementById("scAutohideBtn");
  const autohideTxt = document.getElementById("scAutohideTxt");

  const gridEl = document.getElementById("scGrid");

  let items = [];
  let isPinned = false;
  let sysMuted = false;
  let lastVol = 50;
  let alertsOn = true;
  let autohideOn = true;
  let lastRenderSig = "";

  const reduceMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  )?.matches;

  function spawnRipple(el, ev) {
    if (reduceMotion || !el) return;
    const rect = el.getBoundingClientRect();
    const x = ev ? ev.clientX - rect.left : rect.width / 2;
    const y = ev ? ev.clientY - rect.top : rect.height / 2;
    const r = document.createElement("span");
    r.className = "mm-ripple";
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    r.style.width = `${Math.max(rect.width, rect.height)}px`;
    r.style.height = `${Math.max(rect.width, rect.height)}px`;
    el.appendChild(r);
    setTimeout(() => r.remove(), 580);
  }

  function syncQuickToggles() {
    if (soundBtn && soundTxt && soundIco) {
      soundBtn.classList.toggle("active", !sysMuted);
      soundBtn.classList.toggle("muted", sysMuted);
      soundTxt.textContent = sysMuted
        ? t("notch.sc_sound_off")
        : t("notch.sc_sound_on");
      soundIco.innerHTML = sysMuted
        ? `<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/>`
        : `<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>`;
    }
    if (alertsBtn && alertsTxt) {
      alertsBtn.classList.toggle("active", alertsOn);
      alertsTxt.textContent = alertsOn
        ? t("notch.sc_alerts_on")
        : t("notch.sc_alerts_off");
    }
    if (autohideBtn && autohideTxt) {
      autohideBtn.classList.toggle("active", autohideOn);
      autohideTxt.textContent = t("notch.sc_autohide");
    }
  }

  function renderGrid(force = false) {
    if (!gridEl) return;
    if (countPill) {
      countPill.textContent = String(items.length);
      countPill.classList.toggle("zero", items.length === 0);
    }
    if (clearBtn) {
      clearBtn.style.display = items.length ? "grid" : "none";
    }

    const sig = JSON.stringify(items.map((x) => [x.id, x.label, x.icon, x.kind, x.target]));
    if (!force && sig === lastRenderSig) return;
    lastRenderSig = sig;

    if (!items.length) {
      gridEl.classList.add("is-empty");
      gridEl.innerHTML = `
        <div class="sc-empty">
          <span>${escHtml(t("notch.sc_empty"))}</span>
          <div class="sc-empty-acts">
            <button type="button" class="sc-mini-btn primary" id="scRestoreEmptyBtn">${escHtml(t("notch.sc_restore"))}</button>
            <button type="button" class="sc-mini-btn" id="scAddEmptyBtn">${escHtml(t("notch.sc_customize"))}</button>
          </div>
        </div>`;
      return;
    }

    gridEl.classList.remove("is-empty");
    gridEl.innerHTML = items
      .map(
        (sc, idx) => `
      <div class="sc-tile sc-enter" style="--k:${Math.min(idx, 10)}" data-idx="${idx}" title="${escHtml(sc.label)}">
        <span class="sc-del" data-del="${idx}" title="Remove"><svg viewBox="0 0 10 10"><path d="M2 2l6 6M8 2L2 8"/></svg></span>
        <span class="sc-ico">${shortcutIconSvg(sc.icon)}</span>
        <span class="sc-lbl">${escHtml(sc.label)}</span>
      </div>`,
      )
      .join("");
  }

  function setPinned(next) {
    isPinned = !!next;
    if (pinBtn) pinBtn.classList.toggle("on", isPinned);
    if (!!router.state.isPinned !== isPinned) {
      router.setPinned(isPinned);
    }
  }

  function syncPinState(pinned) {
    isPinned = !!pinned;
    if (pinBtn) pinBtn.classList.toggle("on", isPinned);
  }

  function onConfig(cfg) {
    alertsOn = cfg.enable_peeks !== false;
    autohideOn = cfg.hide_on_fullscreen !== false;
    items = Array.isArray(cfg.shortcuts) ? cfg.shortcuts : [];
    syncQuickToggles();
    renderGrid(false);
  }

  function syncVolume(vol, muted) {
    if (vol > 0) lastVol = vol;
    sysMuted = !!muted || vol === 0;
    syncQuickToggles();
  }

  function onEnter() {
    invoke("get_system_volume")
      .then((res) => {
        if (res) syncVolume(res.volume, res.muted);
      })
      .catch(() => {});
  }

  function onLeave() {
    syncPinState(router.state.isPinned);
  }

  function refreshLanguage() {
    if (hdrTitle) hdrTitle.textContent = t("notch.sc_title");
    if (addBtn) addBtn.title = t("notch.sc_customize");
    if (clearBtn) clearBtn.title = t("notch.sc_clear");
    if (pinBtn) pinBtn.title = t("notch.sc_pin");
    syncQuickToggles();
    renderGrid(true);
  }

  // Cursor-reactive glass spotlight tracking on tiles & quick pills
  const layer = document.getElementById("shortcutsLayer");
  layer?.addEventListener(
    "pointermove",
    (e) => {
      const target = e.target.closest?.(".sc-tile, .sc-qpill");
      if (!target) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
      target.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
    },
    { passive: true },
  );

  soundBtn?.addEventListener("click", async (e) => {
    e.stopPropagation();
    spawnRipple(soundBtn, e);
    try {
      const nextMuted = !sysMuted;
      const res = nextMuted
        ? await invoke("set_system_volume", { volume: null, mute: true })
        : await invoke("set_system_volume", {
            volume: lastVol > 0 ? lastVol : 40,
            mute: false,
          });
      if (res) syncVolume(res.volume, res.muted);
    } catch {}
  });

  alertsBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    spawnRipple(alertsBtn, e);
    alertsOn = !alertsOn;
    syncQuickToggles();
    invoke("toggle_alerts_setting", { enabled: alertsOn }).catch(() => {});
  });

  autohideBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    spawnRipple(autohideBtn, e);
    autohideOn = !autohideOn;
    syncQuickToggles();
    invoke("toggle_autohide_setting", { enabled: autohideOn }).catch(() => {});
  });

  pinBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    setPinned(!isPinned);
  });

  addBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    setPinned(false);
    invoke("open_control_center_tab", { tab: "shortcuts" }).catch(() => {});
  });

  clearBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    items = [];
    renderGrid(true);
    invoke("save_shortcuts", { shortcuts: [] }).catch(() => {});
  });

  gridEl?.addEventListener("click", (e) => {
    if (e.target.closest("#scRestoreEmptyBtn")) {
      e.stopPropagation();
      invoke("reset_shortcuts").catch(() => {});
      return;
    }
    if (e.target.closest("#scAddEmptyBtn")) {
      e.stopPropagation();
      setPinned(false);
      invoke("open_control_center_tab", { tab: "shortcuts" }).catch(() => {});
      return;
    }

    const del = e.target.closest(".sc-del[data-del]");
    if (del) {
      e.stopPropagation();
      const idx = parseInt(del.dataset.del, 10);
      const next = items.filter((_, i) => i !== idx);
      items = next;
      renderGrid(true);
      invoke("save_shortcuts", { shortcuts: next }).catch(() => {});
      return;
    }

    const tile = e.target.closest(".sc-tile[data-idx]");
    if (!tile) return;
    e.stopPropagation();
    const sc = items[parseInt(tile.dataset.idx, 10)];
    if (!sc) return;

    spawnRipple(tile, e);
    tile.classList.remove("sc-launched");
    void tile.offsetWidth;
    tile.classList.add("sc-launched");
    mascot.bumpActivity();
    mascot.setMood("happy", 1400);
    playChime("water_tap");

    if (sc.kind === "action" && sc.target === "snip" && isPinned) {
      setPinned(false);
    }
    invoke("run_shortcut", { kind: sc.kind, target: sc.target }).catch(
      () => {},
    );
  });

  return {
    onConfig,
    syncVolume,
    syncPinState,
    onEnter,
    onLeave,
    refreshLanguage,
  };
}
