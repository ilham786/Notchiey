import { t } from "../../shared/i18n.js";
import { escHtml } from "../../shared/theme.js";

const { invoke } = window.__TAURI__.core;

const ICON_PATHS = {
  bell: `<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>`,
  clip: `<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>`,
  network: `<circle cx="12" cy="6" r="2.2"/><circle cx="6.5" cy="17.5" r="2.2"/><circle cx="17.5" cy="17.5" r="2.2"/><path d="M12 8.2v3.6M12 11.8l-4.5 3.8M12 11.8l4.5 3.8"/>`,
  usb: `<path d="M12 2v14M8 6l4-4 4 4M6 12v2a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-2"/>`,
  battery: `<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 10.5v3M8 10l-1.5 2h3L8 14"/>`,
  bt: `<path d="m7 7 10 10-5 5V2l5 5L7 17"/>`,
  audio: `<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>`,
  bright: `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/>`,
  timer: `<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>`,
  water: `<path d="M12 2.8s6 6.5 6 11.2a6 6 0 0 1-12 0c0-4.7 6-11.2 6-11.2z"/>`,
  calendar: `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>`,
  shelf: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>`,
};

const ACCENT_COLORS = {
  ok: "#33e07a",
  c1: "var(--c1)",
  c2: "var(--c2)",
  c3: "var(--c3)",
  warn: "#feca57",
  danger: "#ff7b8b",
};

function fmtAge(tsMs) {
  const diffSec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000));
  if (diffSec < 12) return t("notch.notif_now");
  if (diffSec < 60) return "0m";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

export function createNotificationsModule({ router, mascot, playChime }) {
  const mn = document.getElementById("mn");
  const listEl = document.getElementById("notifList");
  const filtersEl = document.getElementById("notifFilters");
  const filterPill = document.getElementById("notifFilterPill");
  const clearBtn = document.getElementById("notifClearBtn");
  const unreadPill = document.getElementById("notifUnreadPill");
  const hdrTitle = document.getElementById("notifHdrTitle");

  const cntEls = {
    all: document.getElementById("nfCntAll"),
    apps: document.getElementById("nfCntApps"),
    system: document.getElementById("nfCntSystem"),
    network: document.getElementById("nfCntNetwork"),
  };

  let items = [];
  let unreadCount = 0;
  let activeCat = "all";
  let lastSeenLatestId = 0;
  let lastRenderSig = "";
  let readTimer = null;
  let cfgFlags = {
    enabled: true,
    peekToast: true,
    sound: true,
    showBadge: true,
  };

  const reduceMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  )?.matches;

  function syncFilterPill() {
    if (!filtersEl || !filterPill) return;
    const activeBtn = filtersEl.querySelector(`.nf-btn[data-cat="${activeCat}"]`);
    if (!activeBtn) return;
    const x = activeBtn.offsetLeft;
    const w = activeBtn.offsetWidth;
    if (w > 0) {
      filterPill.style.opacity = "1";
      filterPill.style.width = `${w}px`;
      filterPill.style.transform = `translateX(${x}px)`;
    }
  }

  function syncBadges() {
    if (unreadPill) {
      unreadPill.textContent = String(unreadCount);
      unreadPill.classList.toggle("zero", unreadCount === 0);
    }
    if (mn) {
      mn.classList.toggle(
        "has-unread",
        cfgFlags.enabled && cfgFlags.showBadge && unreadCount > 0,
      );
    }
  }

  function triggerNotchPulse() {
    if (!mn || reduceMotion) return;
    mn.classList.remove("notif-pulse");
    void mn.offsetWidth;
    mn.classList.add("notif-pulse");
  }

  function updateRelativeTimes() {
    if (!listEl) return;
    listEl.querySelectorAll(".ncard[data-ts]").forEach((card) => {
      const ts = Number(card.dataset.ts);
      const tm = card.querySelector(".ncard-time");
      if (tm && ts) tm.textContent = fmtAge(ts);
    });
  }

  function render(force = false, animateEntrance = false) {
    const counts = { all: items.length, apps: 0, system: 0, network: 0 };
    items.forEach((it) => {
      if (counts[it.category] !== undefined) counts[it.category]++;
    });

    Object.entries(cntEls).forEach(([k, el]) => {
      if (el) el.textContent = String(counts[k] ?? 0);
    });

    if (clearBtn) {
      clearBtn.style.opacity = items.length ? "1" : ".38";
    }

    const filtered =
      activeCat === "all"
        ? items
        : items.filter((it) => it.category === activeCat);

    const sig =
      activeCat +
      "|" +
      filtered
        .map((n) => `${n.id}:${n.read ? 1 : 0}:${n.timestamp_ms}:${n.title}`)
        .join(",");

    if (!force && sig === lastRenderSig) {
      syncBadges();
      requestAnimationFrame(syncFilterPill);
      return;
    }

    // Capture old positions for smooth FLIP reorder
    const oldRects = new Map();
    if (!reduceMotion && listEl) {
      listEl.querySelectorAll(".ncard[data-id]").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height > 0) oldRects.set(el.dataset.id, r);
      });
    }

    const prevScroll = listEl ? listEl.scrollTop : 0;
    lastRenderSig = sig;

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="notif-empty">
          <svg viewBox="0 0 24 24">${ICON_PATHS.bell}</svg>
          <span>${escHtml(t("notch.notif_empty"))}</span>
        </div>`;
      syncBadges();
      requestAnimationFrame(syncFilterPill);
      return;
    }

    listEl.innerHTML = filtered
      .map((n, idx) => {
        const ico = ICON_PATHS[n.icon] || ICON_PATHS.bell;
        const accent = n.accent || "ok";
        const isNew = animateEntrance && idx === 0;
        return `
        <div class="ncard ${n.read ? "" : "unread"} ${isNew ? "n-enter" : ""}" style="--k:${Math.min(idx, 5)}" data-id="${n.id}" data-ts="${n.timestamp_ms}" data-accent="${escHtml(accent)}">
          <span class="ncard-ico"><svg viewBox="0 0 24 24">${ico}</svg></span>
          <div class="ncard-main">
            <div class="ncard-title">${escHtml(n.title)}</div>
            <div class="ncard-sub"><span class="ncard-src">${escHtml(n.source)}</span> · ${escHtml(n.body)}</div>
          </div>
          <div class="ncard-right">
            <span class="ncard-time">${escHtml(fmtAge(n.timestamp_ms))}</span>
            <button type="button" class="ncard-del" data-del="${n.id}" aria-label="Dismiss">
              <svg viewBox="0 0 10 10"><path d="M2 2l6 6M8 2L2 8"/></svg>
            </button>
          </div>
        </div>`;
      })
      .join("");

    if (listEl) listEl.scrollTop = prevScroll;

    if (!reduceMotion && oldRects.size) {
      listEl.querySelectorAll(".ncard[data-id]").forEach((el) => {
        const o = oldRects.get(el.dataset.id);
        if (!o) return;
        const n = el.getBoundingClientRect();
        const dy = o.top - n.top;
        if (Math.abs(dy) > 1) {
          el.animate([{ translate: `0 ${dy}px` }, { translate: "0 0" }], {
            duration: 260,
            easing: "cubic-bezier(.22, 1, .36, 1)",
          });
        }
      });
    }

    syncBadges();
    requestAnimationFrame(syncFilterPill);
  }

  function applySync(payload) {
    if (!payload) return;
    items = Array.isArray(payload.items) ? payload.items : [];
    unreadCount = Number(payload.unread) || 0;

    const latest = payload.latest;
    const isTrulyNew = latest && latest.id !== lastSeenLatestId;
    if (latest) lastSeenLatestId = latest.id;

    render(false, !!isTrulyNew);

    if (isTrulyNew && cfgFlags.enabled) {
      triggerNotchPulse();
      mascot.bumpActivity();
      mascot.setMood(latest.accent === "danger" ? "surprised" : "happy", 2000);
      if (cfgFlags.sound) playChime("water_tap");

      // Show collapsed peek toast only when Notch isn't already viewing Notifications
      const viewingNotifs =
        router.isNotchExpanded() && mn?.dataset.s === "notifications";
      if (viewingNotifs) {
        scheduleMarkRead();
      } else if (cfgFlags.peekToast && !router.isNotchExpanded()) {
        const ico = ICON_PATHS[latest.icon] || ICON_PATHS.bell;
        const col = ACCENT_COLORS[latest.accent] || ACCENT_COLORS.ok;
        router.showCustomPeek(
          `<svg viewBox="0 0 24 24" style="width:16px;height:16px;stroke:${col};fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${ico}</svg>`,
          latest.title,
          `${latest.source} · ${latest.body}`,
          latest.category.toUpperCase(),
          col,
        );
      }
    }
  }

  function scheduleMarkRead() {
    clearTimeout(readTimer);
    if (unreadCount === 0) return;
    readTimer = setTimeout(() => {
      invoke("mark_notifications_read").catch(() => {});
    }, 650);
  }

  function onEnter() {
    requestAnimationFrame(syncFilterPill);
    scheduleMarkRead();
  }

  function onLeave() {
    clearTimeout(readTimer);
  }

  function refreshLanguage() {
    if (hdrTitle) hdrTitle.textContent = t("notch.notif_title");
    if (clearBtn) clearBtn.title = t("notch.notif_clear");
    filtersEl?.querySelectorAll(".nf-btn").forEach((btn) => {
      const lbl = btn.querySelector(".nf-lbl");
      const key = lbl?.dataset.i18n;
      if (lbl && key) lbl.textContent = t(`notch.notif_cat_${key}`);
    });
    render(true, false);
  }

  function onConfig(cfg) {
    cfgFlags.enabled = cfg.enable_notifications !== false;
    cfgFlags.peekToast = cfg.notif_peek_toast !== false;
    cfgFlags.sound = cfg.notif_sound !== false;
    cfgFlags.showBadge = cfg.notif_show_badge !== false;
    syncBadges();
  }

  filtersEl?.addEventListener("click", (e) => {
    const btn = e.target.closest(".nf-btn[data-cat]");
    if (!btn) return;
    e.stopPropagation();
    const cat = btn.dataset.cat;
    if (cat === activeCat) return;
    activeCat = cat;
    filtersEl
      .querySelectorAll(".nf-btn")
      .forEach((b) => b.classList.toggle("active", b.dataset.cat === activeCat));
    syncFilterPill();
    render(true, false);
  });

  clearBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!items.length) return;
    invoke("clear_notifications", {
      category: activeCat === "all" ? null : activeCat,
    }).catch(() => {});
  });

  listEl?.addEventListener("click", (e) => {
    const del = e.target.closest(".ncard-del[data-del]");
    if (!del) return;
    e.stopPropagation();
    const id = Number(del.dataset.del);
    const card = del.closest(".ncard");
    if (card && !reduceMotion) {
      card.classList.add("n-exit");
      setTimeout(() => {
        invoke("dismiss_notification", { id }).catch(() => {});
      }, 180);
    } else {
      invoke("dismiss_notification", { id }).catch(() => {});
    }
  });

  setInterval(updateRelativeTimes, 15000);

  return {
    applySync,
    onEnter,
    onLeave,
    onConfig,
    refreshLanguage,
    getCount: () => items.length,
    getUnread: () => unreadCount,
  };
}
