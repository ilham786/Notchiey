import { t } from "../shared/i18n.js";
import { renderGeneralTab } from "./tabs/general.js";
import { renderAppearanceTab } from "./tabs/appearance.js";
import { renderTimeDateTab } from "./tabs/time_date.js";
import { renderHomeScreenTab } from "./tabs/home_screen.js";
import { renderMascotTab } from "./tabs/mascot.js";
import { renderAudioTab } from "./tabs/audio.js";
import { renderProductivityTab } from "./tabs/productivity.js";
import { renderShortcutsTab } from "./tabs/shortcuts.js";
import { renderAboutTab } from "./tabs/about.js";
import { renderUpdatesTab } from "./tabs/updates.js";
import { renderUninstallTab } from "./tabs/uninstall.js";

export const ROUTES = [
  {
    id: "general",
    titleKey: "nav.general",
    icon: `<circle cx="7" cy="7" r="2.2"/><circle cx="17" cy="7" r="2.2"/><circle cx="7" cy="17" r="2.2"/><circle cx="17" cy="17" r="2.2"/>`,
    render: renderGeneralTab,
  },
  {
    id: "appearance",
    titleKey: "nav.appearance",
    icon: `<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 9 9c0 1.66-1.34 3-3 3h-1.5a1.5 1.5 0 0 0-1.5 1.5c0 .83.67 1.5 1.5 1.5H17"/>`,
    render: renderAppearanceTab,
  },
  {
    id: "time_date",
    titleKey: "nav.time_date",
    icon: `<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 2h6"/>`,
    render: renderTimeDateTab,
  },
  {
    id: "home_screen",
    titleKey: "nav.home_screen",
    icon: `<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-5h4v5h5V9.5"/>`,
    render: renderHomeScreenTab,
  },
  {
    id: "mascot",
    titleKey: "nav.mascot",
    icon: `<path d="M12 3c4.97 0 9 3.58 9 8 0 3.2-2.1 5.96-5.15 7.24L15 21l-3-1.5L9 21l-.85-2.76C5.1 16.96 3 14.2 3 11c0-4.42 4.03-8 9-8z"/><circle cx="9" cy="11" r="1"/><circle cx="15" cy="11" r="1"/>`,
    render: renderMascotTab,
  },
  {
    id: "audio",
    titleKey: "nav.audio",
    icon: `<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>`,
    render: renderAudioTab,
  },
  {
    id: "productivity",
    titleKey: "nav.productivity",
    icon: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>`,
    render: renderProductivityTab,
  },
  {
    id: "shortcuts",
    titleKey: "nav.shortcuts",
    icon: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`,
    render: renderShortcutsTab,
  },
  {
    id: "updates",
    titleKey: "nav.updates",
    icon: `<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/><path d="M12 8v5l3 2"/>`,
    render: renderUpdatesTab,
  },
  {
    id: "about",
    titleKey: "nav.about",
    icon: `<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>`,
    render: renderAboutTab,
  },
  {
    id: "uninstall",
    titleKey: "nav.uninstall",
    icon: `<path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/>`,
    render: renderUninstallTab,
  },
];

export function createRouter(getContext) {
  let activeId = "general";
  let lastIdx = 0;
  let searchQuery = "";
  const paneMap = new Map();

  const navEl = document.getElementById("ctrlNav");
  const pillEl = document.getElementById("navPill");
  const mountEl = document.getElementById("tabMount");
  const contentEl = document.getElementById("ctrlContent");
  const titleEl = document.getElementById("activePaneTitle");

  function updateNavHighlight() {
    ROUTES.forEach((route, idx) => {
      const btn = navEl.querySelector(`.nav-item[data-id="${route.id}"]`);
      if (btn) btn.classList.toggle("active", route.id === activeId);
      if (route.id === activeId && pillEl) {
        pillEl.style.transform = `translateY(${idx * 40}px)`;
      }
    });
    const activeRoute = ROUTES.find((r) => r.id === activeId) || ROUTES[0];
    if (titleEl) titleEl.textContent = t(activeRoute.titleKey);
  }

  function attachJumpBar(pane, route) {
    const titles = [...pane.querySelectorAll(".sec-title")];
    if (titles.length < 2) return;
    const bar = document.createElement("div");
    bar.className = "ctrl-jump-bar";
    titles.forEach((hdr, i) => {
      const lbl = hdr.firstChild?.textContent?.trim();
      if (!lbl) return;
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "jump-pill" + (i === 0 ? " active" : "");
      pill.textContent = lbl;
      pill.addEventListener("click", () => {
        bar.querySelectorAll(".jump-pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        hdr.scrollIntoView({ behavior: "smooth", block: "start" });
        const targetCard = hdr.nextElementSibling;
        if (targetCard) {
          targetCard.classList.remove("card-flash");
          void targetCard.offsetWidth;
          targetCard.classList.add("card-flash");
        }
      });
      bar.appendChild(pill);
    });
    pane.prepend(bar);
  }

  function applyVisibility(animate = false) {
    const q = searchQuery.trim().toLowerCase();
    let totalMatches = 0;

    let emptyBox = mountEl.querySelector("#searchEmptyState");
    if (emptyBox) emptyBox.remove();

    paneMap.forEach((pane, id) => {
      const route = ROUTES.find((r) => r.id === id);
      const show = q ? true : id === activeId;
      pane.classList.remove("tab-animate");
      pane.classList.toggle("active", show);
      pane.querySelectorAll(".search-tab-badge").forEach((b) => b.remove());

      const jumpBar = pane.querySelector(".ctrl-jump-bar");
      if (jumpBar) jumpBar.classList.toggle("search-hidden", !!q);

      if (q) {
        const blocks = [...pane.children].filter(
          (el) => !el.classList.contains("ctrl-jump-bar"),
        );
        let curTitle = null;
        let curTitleHasMatch = false;

        const flushTitle = () => {
          if (!curTitle) return;
          curTitle.classList.toggle("search-hidden", !curTitleHasMatch);
          if (curTitleHasMatch && route) {
            const badge = document.createElement("button");
            badge.type = "button";
            badge.className = "search-tab-badge";
            badge.textContent = t(route.titleKey);
            badge.title = `Open ${t(route.titleKey)}`;
            badge.addEventListener("click", () => focusTab(route.id));
            curTitle.appendChild(badge);
          }
          curTitle = null;
          curTitleHasMatch = false;
        };

        blocks.forEach((el) => {
          if (el.classList.contains("sec-title")) {
            flushTitle();
            curTitle = el;
            curTitleHasMatch = el.textContent.toLowerCase().includes(q);
            return;
          }

          let blockMatched = false;
          if (el.classList.contains("card")) {
            const rows = [...el.querySelectorAll(".row")];
            if (!rows.length) {
              blockMatched =
                curTitleHasMatch || el.textContent.toLowerCase().includes(q);
              el.classList.toggle("search-hidden", !blockMatched);
            } else {
              rows.forEach((r) => {
                const secItems = [...r.querySelectorAll(".sec-row")];
                if (secItems.length) {
                  let anySec = false;
                  secItems.forEach((sr) => {
                    const m =
                      curTitleHasMatch || sr.textContent.toLowerCase().includes(q);
                    sr.classList.toggle("search-hidden", !m);
                    if (m) anySec = true;
                  });
                  r.classList.toggle("search-hidden", !anySec);
                  if (anySec) blockMatched = true;
                } else {
                  const m =
                    curTitleHasMatch || r.textContent.toLowerCase().includes(q);
                  r.classList.toggle("search-hidden", !m);
                  if (m) blockMatched = true;
                }
              });
              el.classList.toggle("search-hidden", !blockMatched);
            }
          } else if (el.classList.contains("tiles-grid")) {
            const tiles = [...el.querySelectorAll(".peek-tile")];
            tiles.forEach((tile) => {
              const m =
                curTitleHasMatch || tile.textContent.toLowerCase().includes(q);
              tile.classList.toggle("search-hidden", !m);
              if (m) blockMatched = true;
            });
            el.classList.toggle("search-hidden", !blockMatched);
          } else {
            blockMatched =
              curTitleHasMatch || el.textContent.toLowerCase().includes(q);
            el.classList.toggle("search-hidden", !blockMatched);
          }

          if (blockMatched) {
            curTitleHasMatch = true;
            totalMatches++;
          }
        });
        flushTitle();
      } else {
        pane
          .querySelectorAll(".search-hidden")
          .forEach((el) => el.classList.remove("search-hidden"));
        if (show && animate) {
          void pane.offsetWidth;
          pane.classList.add("tab-animate");
        }
      }
    });

    if (q && totalMatches === 0) {
      const box = document.createElement("div");
      box.id = "searchEmptyState";
      box.className = "card padded search-empty-card";
      box.innerHTML = `
        <b>${t("app.search_empty") || "No matching settings found"}</b>
        <small>${t("app.search_empty_sub") || "Try another keyword like weather, scroll, mascot, clock, or glass"}</small>
        <button type="button" class="g-btn primary" id="emptyClearBtn">${t("app.search_clear") || "Clear Search"}</button>
      `;
      box.querySelector("#emptyClearBtn")?.addEventListener("click", () => {
        const searchInp = document.getElementById("settingsSearch");
        if (searchInp) {
          searchInp.value = "";
          searchInp.dispatchEvent(new Event("input"));
          searchInp.focus();
        }
      });
      mountEl.appendChild(box);
    }
  }

  function renderNav() {
    navEl.querySelectorAll(".nav-item").forEach((n) => n.remove());
    ROUTES.forEach((route, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-item" + (route.id === activeId ? " active" : "");
      btn.dataset.id = route.id;
      btn.innerHTML = `
        <span class="nav-ico"><svg viewBox="0 0 24 24">${route.icon}</svg></span>
        <span>${t(route.titleKey)}</span>
        ${route.id === "updates" ? `<span class="nav-upd-dot" id="navUpdDot" style="display:none">New</span>` : ""}
      `;
      btn.addEventListener("click", () => {
        if (route.id === activeId && !searchQuery) return;
        const searchInp = document.getElementById("settingsSearch");
        if (searchInp && searchInp.value) {
          searchInp.value = "";
          searchQuery = "";
        }
        const dist = Math.abs(idx - lastIdx);
        if (contentEl) contentEl.dataset.dir = idx >= lastIdx ? "down" : "up";
        lastIdx = idx;
        activeId = route.id;

        if (pillEl && dist > 0) {
          navEl.classList.add("pressing");
          setTimeout(() => navEl.classList.remove("pressing"), 220);
          if (pillEl.animate) {
            const sy = 1 + Math.min(0.14, 0.045 * dist);
            const sx = 1 - Math.min(0.03, 0.01 * dist);
            pillEl.animate(
              [
                { scale: "1 1" },
                { scale: `${sx} ${sy}`, offset: 0.38 },
                { scale: "1.01 .99", offset: 0.76 },
                { scale: "1 1" },
              ],
              { duration: 340, easing: "cubic-bezier(.22, 1, .36, 1)" },
            );
          }
        }
        updateNavHighlight();
        if (route.id === "about" && !searchQuery) {
          const aboutPane = paneMap.get("about");
          if (aboutPane) {
            aboutPane.innerHTML = "";
            aboutPane.appendChild(route.render(getContext()));
            attachJumpBar(aboutPane, route);
          }
        }
        applyVisibility(true);
      });
      navEl.appendChild(btn);
    });
    updateNavHighlight();
  }

  function renderAll(animate = false) {
    const ctx = getContext();
    renderNav();
    mountEl.innerHTML = "";
    paneMap.clear();
    ROUTES.forEach((route) => {
      const pane = document.createElement("div");
      pane.className = "tab-pane";
      pane.appendChild(route.render(ctx));
      attachJumpBar(pane, route);
      paneMap.set(route.id, pane);
      mountEl.appendChild(pane);
    });
    applyVisibility(animate);
  }

  function setSearch(q) {
    searchQuery = q;
    applyVisibility(false);
  }

  function focusTab(id) {
    const idx = ROUTES.findIndex((r) => r.id === id);
    if (idx < 0) return;
    lastIdx = idx;
    activeId = id;
    searchQuery = "";
    const searchInp = document.getElementById("settingsSearch");
    if (searchInp) {
      searchInp.value = "";
      searchInp.dispatchEvent(new Event("input"));
    }
    updateNavHighlight();
    applyVisibility(true);
  }

  return { renderAll, setSearch, focusTab, getActiveId: () => activeId };
}
