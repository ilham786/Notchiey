import { LANGUAGE_OPTIONS, t } from "../../shared/i18n.js";
import {
  createCard,
  createRow,
  createSectionTitle,
  createSegmented,
  createSelect,
  createSwitch,
} from "../ui.js";

const NOTCH_SECTION_TILES = [
  {
    id: "home",
    key: "enable_home",
    titleKey: "sec_tile.home",
    subKey: "sec_tile.home_sub",
    icon: `<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>`,
  },
  {
    id: "music",
    key: "enable_music",
    titleKey: "sec_tile.music",
    subKey: "sec_tile.music_sub",
    icon: `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`,
  },
  {
    id: "pomo",
    key: "enable_pomo",
    titleKey: "sec_tile.pomo",
    subKey: "sec_tile.pomo_sub",
    icon: `<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>`,
  },
  {
    id: "water",
    key: "enable_water",
    titleKey: "sec_tile.water",
    subKey: "sec_tile.water_sub",
    icon: `<path d="M12 2.8s6 6.5 6 11.2a6 6 0 0 1-12 0c0-4.7 6-11.2 6-11.2z"/>`,
  },
  {
    id: "shelf",
    key: "enable_shelf",
    titleKey: "sec_tile.shelf",
    subKey: "sec_tile.shelf_sub",
    icon: `<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>`,
  },
  {
    id: "todo",
    key: "enable_todo",
    titleKey: "sec_tile.todo",
    subKey: "sec_tile.todo_sub",
    icon: `<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>`,
  },
  {
    id: "calendar",
    key: "enable_calendar",
    titleKey: "sec_tile.cal",
    subKey: "sec_tile.cal_sub",
    icon: `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>`,
  },
  {
    id: "notifications",
    key: "enable_notifications",
    titleKey: "sec_tile.notif",
    subKey: "sec_tile.notif_sub",
    icon: `<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>`,
  },
  {
    id: "system",
    key: "enable_system_stats",
    titleKey: "sec_tile.sys",
    subKey: "sec_tile.sys_sub",
    icon: `<path d="M3 12h4l3-7 4 14 3-7h4"/>`,
  },
  {
    id: "shortcuts",
    key: "enable_shortcuts",
    titleKey: "sec_tile.sc",
    subKey: "sec_tile.sc_sub",
    icon: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`,
  },
];

const DEFAULT_SECTION_ORDER = NOTCH_SECTION_TILES.map((x) => x.id);
const SECTION_BY_ID = Object.fromEntries(NOTCH_SECTION_TILES.map((x) => [x.id, x]));

function normalizeOrder(raw) {
  const seen = new Set();
  const out = [];
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (SECTION_BY_ID[id] && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  for (const id of DEFAULT_SECTION_ORDER) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function renderGeneralTab(ctx) {
  const { cfg, monitors, updateConfig, onLanguageChange } = ctx;
  const frag = document.createDocumentFragment();

  // Section 1: Perilaku Layar & Interaksi
  frag.appendChild(createSectionTitle(t("sec.behavior")));
  frag.appendChild(
    createCard([
      createRow(
        t("gen.lang"),
        t("gen.lang_desc"),
        createSelect(
          LANGUAGE_OPTIONS.map((l) => ({ value: l.code, label: l.label })),
          cfg.language || "auto",
          (val) => onLanguageChange(val),
        ),
      ),
      createRow(
        t("gen.inter"),
        t("gen.inter_desc"),
        createSegmented(
          [
            { value: "hover", label: t("gen.hover") },
            { value: "click", label: t("gen.click") },
          ],
          cfg.interaction_mode,
          (val) => updateConfig({ interaction_mode: val }),
        ),
      ),
      createRow(
        t("gen.position"),
        t("gen.position_desc"),
        createSegmented(
          [
            { value: "left", label: t("gen.pos_left") },
            { value: "center", label: t("gen.pos_center") },
            { value: "right", label: t("gen.pos_right") },
          ],
          ["left", "center", "right"].includes(cfg.notch_position)
            ? cfg.notch_position
            : "center",
          (val) => updateConfig({ notch_position: val }),
        ),
      ),
      createRow(
        t("gen.hold_pos"),
        t("gen.hold_pos_desc"),
        createSwitch(cfg.hold_reposition_enabled !== false, (val) =>
          updateConfig({ hold_reposition_enabled: val }),
        ),
      ),
      createRow(
        t("gen.close_speed"),
        t("gen.close_speed_desc"),
        createSelect(
          [
            { value: "fast", label: t("gen.speed_fast") },
            { value: "normal", label: t("gen.speed_normal") },
            { value: "relaxed", label: t("gen.speed_relaxed") },
          ],
          cfg.hover_close_speed,
          (val) => updateConfig({ hover_close_speed: val }),
        ),
      ),
      createRow(
        t("gen.scroll_nav"),
        t("gen.scroll_nav_desc"),
        createSwitch(cfg.scroll_nav_enabled !== false, (val) =>
          updateConfig({ scroll_nav_enabled: val }, { rerender: true }),
        ),
      ),
      (() => {
        const off = cfg.scroll_nav_enabled === false;
        const sw = createSwitch(!!cfg.scroll_nav_wrap, (val) =>
          updateConfig({ scroll_nav_wrap: val }),
        );
        sw._input.disabled = off;
        if (off) sw.style.opacity = ".42";
        return createRow(t("gen.scroll_wrap"), t("gen.scroll_wrap_desc"), sw);
      })(),
      (() => {
        const off = cfg.scroll_nav_enabled === false;
        const sw = createSwitch(!!cfg.scroll_nav_invert, (val) =>
          updateConfig({ scroll_nav_invert: val }),
        );
        sw._input.disabled = off;
        if (off) sw.style.opacity = ".42";
        return createRow(t("gen.scroll_invert"), t("gen.scroll_invert_desc"), sw);
      })(),
      createRow(
        t("gen.hotkey"),
        t("gen.hotkey_desc"),
        createSwitch(cfg.enable_hotkey, (val) =>
          updateConfig({ enable_hotkey: val }),
        ),
      ),
      createRow(
        t("gen.autostart"),
        t("gen.autostart_desc"),
        createSwitch(cfg.start_with_windows, (val) =>
          updateConfig({ start_with_windows: val }),
        ),
      ),
    ]),
  );

  // Section 2: Multi-Monitor & Deteksi Jendela
  frag.appendChild(createSectionTitle(t("sec.monitors")));

  const monRows = [
    createRow(
      t("mon.mode"),
      t("mon.mode_desc"),
      createSelect(
        [
          { value: "primary", label: t("mon.primary") },
          { value: "all", label: t("mon.all") },
          { value: "custom", label: t("mon.custom") },
        ],
        cfg.monitor_mode || "primary",
        (val) => {
          updateConfig(
            {
              monitor_mode: val,
              use_primary_monitor: val === "primary",
            },
            { rerender: true },
          );
        },
      ),
    ),
  ];

  // Picker multi-monitor interaktif saat mode === "custom"
  if ((cfg.monitor_mode || "primary") === "custom") {
    const listWrap = document.createElement("div");
    listWrap.className = "mon-list";
    const selectedSet = new Set(
      cfg.selected_monitors && cfg.selected_monitors.length
        ? cfg.selected_monitors
        : [0],
    );

    monitors.forEach((m) => {
      const pill = document.createElement("button");
      pill.type = "button";
      const isSel = selectedSet.has(m.index);
      pill.className = "mon-pill" + (isSel ? " selected" : "");
      const cleanName = m.name.replace(" - Primary", "");
      pill.innerHTML = `
        <span class="mon-dot"></span>
        <span>${cleanName}${m.is_primary ? ` (${t("mon.primary_tag")})` : ""}</span>
        <small>${m.width}×${m.height}</small>
      `;
      pill.addEventListener("click", () => {
        if (selectedSet.has(m.index)) {
          if (selectedSet.size === 1) return; // Minimal 1 monitor aktif
          selectedSet.delete(m.index);
        } else {
          selectedSet.add(m.index);
        }
        const nextList = Array.from(selectedSet).sort((a, b) => a - b);
        updateConfig(
          {
            selected_monitors: nextList,
            selected_monitor_index: nextList[0] ?? 0,
          },
          { rerender: true },
        );
      });
      listWrap.appendChild(pill);
    });

    monRows.push(createRow(t("mon.pick"), t("mon.pick_desc"), listWrap, true));
  }

  monRows.push(
    createRow(
      t("mon.fs"),
      t("mon.fs_desc"),
      createSwitch(cfg.hide_on_fullscreen, (val) =>
        updateConfig({ hide_on_fullscreen: val }),
      ),
    ),
    createRow(
      t("mon.prox"),
      t("mon.prox_desc"),
      createSwitch(cfg.smart_proximity, (val) =>
        updateConfig({ smart_proximity: val }),
      ),
    ),
  );

  frag.appendChild(createCard(monRows));

  // Section 3: Notch Sections (Show / Hide, Order & Align)
  let currentOrder = normalizeOrder(cfg.section_order);
  const activeCount = currentOrder.filter(
    (id) => cfg[SECTION_BY_ID[id].key] !== false,
  ).length;

  const countBadge = document.createElement("span");
  countBadge.className = "sec-count-badge";
  countBadge.textContent = `${activeCount}/${DEFAULT_SECTION_ORDER.length} ${t("sec.active_lbl")}`;

  frag.appendChild(createSectionTitle(t("sec.notch_sections"), countBadge));

  const alignSeg = createSegmented(
    [
      { value: "left", label: t("sec.align_left") },
      { value: "center", label: t("sec.align_center") },
      { value: "right", label: t("sec.align_right") },
    ],
    cfg.section_dots_align || "center",
    (val) => {
      updateConfig({ section_dots_align: val });
      renderOrderStrip();
    },
  );
  const alignRow = createRow(t("sec.dots_align"), t("sec.dots_align_desc"), alignSeg);

  // Live Sequence Strip & Quick Preset Actions inside unified Card
  const stripHeader = document.createElement("div");
  stripHeader.className = "sec-toolbar";

  const stripText = document.createElement("div");
  stripText.className = "lbl-wrap";
  stripText.innerHTML = `<b>${t("sec.strip_lbl")}</b><small>${t("sec.drag_hint")}</small>`;

  const quickActs = document.createElement("div");
  quickActs.className = "sec-meta-acts";

  const allOnBtn = document.createElement("button");
  allOnBtn.type = "button";
  allOnBtn.className = "sec-quick-btn";
  allOnBtn.textContent = t("sec.enable_all");
  allOnBtn.addEventListener("click", () => {
    const patch = {};
    NOTCH_SECTION_TILES.forEach((item) => {
      patch[item.key] = true;
    });
    updateConfig(patch, { rerender: true });
  });

  const essBtn = document.createElement("button");
  essBtn.type = "button";
  essBtn.className = "sec-quick-btn";
  essBtn.textContent = t("sec.essentials");
  essBtn.addEventListener("click", () => {
    updateConfig(
      {
        enable_home: true,
        enable_music: true,
        enable_pomo: false,
        enable_water: false,
        enable_shelf: false,
        enable_todo: false,
        enable_calendar: false,
        enable_notifications: true,
        enable_system_stats: true,
        enable_shortcuts: true,
      },
      { rerender: true },
    );
  });

  const resetOrdBtn = document.createElement("button");
  resetOrdBtn.type = "button";
  resetOrdBtn.className = "sec-quick-btn";
  resetOrdBtn.textContent = t("sec.reset_order");
  resetOrdBtn.addEventListener("click", () => {
    updateConfig(
      { section_order: [...DEFAULT_SECTION_ORDER], section_dots_align: "center" },
      { rerender: true },
    );
  });

  quickActs.append(allOnBtn, essBtn, resetOrdBtn);
  stripHeader.append(stripText, quickActs);

  const stripPreviewBox = document.createElement("div");
  stripPreviewBox.className = "sec-strip-box";

  const orderStrip = document.createElement("div");
  orderStrip.className = "sec-order-strip";

  const miniDotsWrap = document.createElement("div");
  miniDotsWrap.className = "sec-mini-dots";

  function renderOrderStrip(orderArr = currentOrder) {
    orderStrip.innerHTML = "";
    miniDotsWrap.innerHTML = "";
    miniDotsWrap.dataset.align = cfg.section_dots_align || "center";

    let activeRank = 0;
    orderArr.forEach((id) => {
      const item = SECTION_BY_ID[id];
      const isOn = cfg[item.key] !== false;
      if (isOn) activeRank++;

      const chip = document.createElement("span");
      chip.className = "sec-strip-chip" + (isOn ? " on" : "");
      chip.title = t(item.titleKey);
      chip.innerHTML = `<i class="sec-chip-num">${isOn ? activeRank : "·"}</i><svg viewBox="0 0 24 24">${item.icon}</svg><span>${t(item.titleKey)}</span>`;
      orderStrip.appendChild(chip);

      if (isOn) {
        const dot = document.createElement("i");
        if (activeRank === 1) dot.className = "on";
        miniDotsWrap.appendChild(dot);
      }
    });
  }
  renderOrderStrip();
  stripPreviewBox.append(orderStrip, miniDotsWrap);

  const stripRow = document.createElement("div");
  stripRow.className = "row stack";
  stripRow.append(stripHeader, stripPreviewBox);

  // Full-Width Sortable Section List (Pointer-Event 60fps Drag Reordering — immune to WebView2 DnD interception)
  const secList = document.createElement("div");
  secList.className = "sec-rows-list";

  function moveSection(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= currentOrder.length || fromIdx === toIdx) return;
    const next = [...currentOrder];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    updateConfig({ section_order: normalizeOrder(next) }, { rerender: true });
  }

  const rowEls = [];

  currentOrder.forEach((id, idx) => {
    const item = SECTION_BY_ID[id];
    const isOn = cfg[item.key] !== false;
    const row = document.createElement("div");
    row.className = "sec-row" + (isOn ? " on" : "");
    row.dataset.secId = id;

    row.innerHTML = `
      <span class="sec-drag-grip" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
      <span class="sec-pos-badge">${idx + 1}</span>
      <span class="sec-row-ico"><svg viewBox="0 0 24 24">${item.icon}</svg></span>
      <span class="sec-row-info">
        <b>${t(item.titleKey)}</b>
        <small>${t(item.subKey)}</small>
      </span>
      <span class="sec-row-acts">
        <button type="button" class="sc-mv js-mv-up" title="Move Up" ${idx === 0 ? "disabled" : ""}>&#9650;</button>
        <button type="button" class="sc-mv js-mv-dn" title="Move Down" ${idx === currentOrder.length - 1 ? "disabled" : ""}>&#9660;</button>
      </span>
    `;

    const sw = createSwitch(isOn, (next) => {
      cfg[item.key] = next;
      row.classList.toggle("on", next);
      const nowActive = currentOrder.filter((secId) => cfg[SECTION_BY_ID[secId].key] !== false).length;
      countBadge.textContent = `${nowActive}/${DEFAULT_SECTION_ORDER.length} ${t("sec.active_lbl")}`;
      renderOrderStrip();
      updateConfig({ [item.key]: next });
    });
    row.querySelector(".sec-row-acts").appendChild(sw);

    row.querySelector(".js-mv-up").addEventListener("click", (e) => {
      e.stopPropagation();
      moveSection(idx, idx - 1);
    });
    row.querySelector(".js-mv-dn").addEventListener("click", (e) => {
      e.stopPropagation();
      moveSection(idx, idx + 1);
    });

    row.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      if (e.target.closest("button, input, label, .switch, .sc-mv")) return;

      const startIdx = idx;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      let started = false;
      let targetIdx = startIdx;
      let slotStep = 48;
      let rowMids = [];

      const measureSlots = () => {
        const rects = rowEls.map((el) => el.getBoundingClientRect());
        if (rects.length >= 2) {
          slotStep = rects[1].top - rects[0].top;
        } else if (rects.length === 1) {
          slotStep = rects[0].height + 6;
        }
        rowMids = rects.map((r) => r.top + r.height / 2);
      };

      const applyDisplacement = (dy) => {
        row.style.transform = `translate3d(0, ${dy}px, 0) scale(1.018)`;
        const draggedCenter = rowMids[startIdx] + dy;
        let nextTarget = startIdx;
        for (let i = 0; i < rowMids.length; i++) {
          if (i < startIdx && draggedCenter < rowMids[i]) {
            nextTarget = Math.min(nextTarget, i);
          } else if (i > startIdx && draggedCenter > rowMids[i]) {
            nextTarget = Math.max(nextTarget, i);
          }
        }

        if (nextTarget !== targetIdx) {
          targetIdx = nextTarget;
          rowEls.forEach((el, i) => {
            if (i === startIdx) return;
            let shift = 0;
            if (startIdx < targetIdx && i > startIdx && i <= targetIdx) {
              shift = -slotStep;
            } else if (startIdx > targetIdx && i >= targetIdx && i < startIdx) {
              shift = slotStep;
            }
            el.style.transform = shift ? `translate3d(0, ${shift}px, 0)` : "";
            const badge = el.querySelector(".sec-pos-badge");
            if (badge) {
              const displayIdx =
                startIdx < targetIdx && i > startIdx && i <= targetIdx
                  ? i
                  : startIdx > targetIdx && i >= targetIdx && i < startIdx
                    ? i + 2
                    : i + 1;
              badge.textContent = String(displayIdx);
            }
          });

          const selfBadge = row.querySelector(".sec-pos-badge");
          if (selfBadge) selfBadge.textContent = String(targetIdx + 1);

          const liveOrder = [...currentOrder];
          const [moved] = liveOrder.splice(startIdx, 1);
          liveOrder.splice(targetIdx, 0, moved);
          renderOrderStrip(liveOrder);
        }
      };

      const cleanup = (commit) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        if (started) {
          try {
            if (row.hasPointerCapture(pointerId)) row.releasePointerCapture(pointerId);
          } catch {}
          secList.classList.remove("is-dragging");
          row.classList.remove("dragging");
          rowEls.forEach((el) => {
            el.style.transform = "";
          });
          if (commit && targetIdx !== startIdx) {
            moveSection(startIdx, targetIdx);
          } else {
            rowEls.forEach((el, i) => {
              const badge = el.querySelector(".sec-pos-badge");
              if (badge) badge.textContent = String(i + 1);
            });
            renderOrderStrip(currentOrder);
          }
        }
      };

      const onMove = (ev) => {
        if (ev.pointerId !== pointerId) return;
        const dy = ev.clientY - startY;
        if (!started) {
          if (Math.abs(dy) < 5) return;
          started = true;
          measureSlots();
          secList.classList.add("is-dragging");
          row.classList.add("dragging");
          try {
            row.setPointerCapture(pointerId);
          } catch {}
        }
        ev.preventDefault();
        applyDisplacement(dy);
      };

      const onUp = (ev) => {
        if (ev.pointerId !== pointerId) return;
        cleanup(true);
      };

      const onCancel = (ev) => {
        if (ev.pointerId !== pointerId) return;
        cleanup(false);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    });

    rowEls.push(row);
    secList.appendChild(row);
  });

  const listRow = document.createElement("div");
  listRow.className = "row stack";
  listRow.appendChild(secList);

  frag.appendChild(createCard([alignRow, stripRow, listRow]));
  return frag;
}
