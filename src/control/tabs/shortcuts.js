import { t } from "../../shared/i18n.js";
import { escHtml } from "../../shared/theme.js";
import { SHORTCUT_ICONS, shortcutIconSvg } from "../../shared/shortcut_icons.js";
import {
  createCard,
  createRow,
  createSectionTitle,
  createSelect,
  createSwitch,
} from "../ui.js";

const { invoke } = window.__TAURI__.core;

const SYSTEM_PRESET_ACTIONS = [
  { value: "explorer", label: "File Explorer" },
  { value: "downloads", label: "Downloads Folder" },
  { value: "terminal", label: "Terminal" },
  { value: "snip", label: "Screen Snip" },
  { value: "sound_settings", label: "Sound Settings" },
  { value: "control_center", label: "Notchiey Settings" },
];

export function renderShortcutsTab(ctx) {
  const { cfg, updateConfig } = ctx;
  const frag = document.createDocumentFragment();
  const list = Array.isArray(cfg.shortcuts) ? cfg.shortcuts : [];

  // Section 1: Visibility & Bulk Actions
  frag.appendChild(createSectionTitle(t("sec.shortcuts_cfg")));

  const bulkActs = document.createElement("div");
  bulkActs.className = "sc-bulk-acts";

  const restoreBtn = document.createElement("button");
  restoreBtn.type = "button";
  restoreBtn.className = "g-btn";
  restoreBtn.textContent = t("sc.restore_btn");
  restoreBtn.addEventListener("click", () => {
    invoke("reset_shortcuts").catch(() => {});
  });

  const clearAllBtn = document.createElement("button");
  clearAllBtn.type = "button";
  clearAllBtn.className = "g-btn";
  clearAllBtn.textContent = t("sc.clear_btn");
  clearAllBtn.disabled = list.length === 0;
  clearAllBtn.addEventListener("click", () => {
    updateConfig({ shortcuts: [] }, { rerender: true });
  });

  bulkActs.append(restoreBtn, clearAllBtn);

  frag.appendChild(
    createCard([
      createRow(
        t("sc.enable"),
        t("sc.enable_desc"),
        createSwitch(cfg.enable_shortcuts !== false, (val) =>
          updateConfig({ enable_shortcuts: val }),
        ),
      ),
      createRow(t("sc.manage"), t("sc.manage_desc"), bulkActs),
    ]),
  );

  // Section 2: Add Custom Shortcut
  frag.appendChild(createSectionTitle(t("sec.shortcuts_add")));
  const addCard = document.createElement("div");
  addCard.className = "card sc-add-card";

  let draftKind = "url";
  let draftIcon = "globe";

  const formRow = document.createElement("div");
  formRow.className = "sc-form-row";

  const labelInp = document.createElement("input");
  labelInp.type = "text";
  labelInp.className = "ctrl-input";
  labelInp.placeholder = t("sc.ph_label");
  labelInp.maxLength = 22;

  const targetInp = document.createElement("input");
  targetInp.type = "text";
  targetInp.className = "ctrl-input";
  targetInp.placeholder = "https://...";

  let actionTarget = SYSTEM_PRESET_ACTIONS[0].value;
  const actionSelectWrap = createSelect(
    SYSTEM_PRESET_ACTIONS,
    actionTarget,
    (val) => {
      actionTarget = val;
    },
  );
  actionSelectWrap.style.display = "none";

  const kindSelect = createSelect(
    [
      { value: "url", label: t("sc.kind_url") },
      { value: "app", label: t("sc.kind_app") },
      { value: "folder", label: t("sc.kind_folder") },
      { value: "action", label: t("sc.kind_action") },
    ],
    draftKind,
    (val) => {
      draftKind = val;
      const isAction = val === "action";
      targetInp.style.display = isAction ? "none" : "";
      actionSelectWrap.style.display = isAction ? "" : "none";
      if (val === "url") targetInp.placeholder = "https://example.com";
      else if (val === "app") targetInp.placeholder = "notepad.exe or spotify:";
      else if (val === "folder")
        targetInp.placeholder = "C:\\Users\\Name\\Projects";
    },
  );

  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "g-btn accent";
  addBtn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg><span>${escHtml(t("sc.add_btn"))}</span>`;

  addBtn.addEventListener("click", () => {
    const lbl = labelInp.value.trim();
    const tgt = draftKind === "action" ? actionTarget : targetInp.value.trim();
    if (!lbl || !tgt) {
      (!lbl ? labelInp : targetInp).classList.add("mm-shake");
      setTimeout(() => {
        labelInp.classList.remove("mm-shake");
        targetInp.classList.remove("mm-shake");
      }, 360);
      return;
    }
    const next = [
      ...list,
      {
        id: `custom_${Date.now()}`,
        label: lbl,
        kind: draftKind,
        target: tgt,
        icon: draftIcon,
      },
    ];
    labelInp.value = "";
    targetInp.value = "";
    updateConfig({ shortcuts: next }, { rerender: true });
  });

  formRow.append(kindSelect, labelInp, targetInp, actionSelectWrap, addBtn);

  // Icon Picker Row
  const iconPick = document.createElement("div");
  iconPick.className = "sc-icon-pick";
  Object.entries(SHORTCUT_ICONS).forEach(([key, info]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sc-ipick-btn" + (key === draftIcon ? " active" : "");
    btn.title = info.label;
    btn.innerHTML = shortcutIconSvg(key);
    btn.addEventListener("click", () => {
      draftIcon = key;
      iconPick
        .querySelectorAll(".sc-ipick-btn")
        .forEach((b) => b.classList.toggle("active", b === btn));
    });
    iconPick.appendChild(btn);
  });

  addCard.append(formRow, iconPick);
  frag.appendChild(addCard);

  // Section 3: Active Shortcuts List
  frag.appendChild(createSectionTitle(`${t("sec.shortcuts_list")} (${list.length})`));
  const listCard = document.createElement("div");
  listCard.className = "card";

  if (!list.length) {
    listCard.innerHTML = `<div style="padding:12px 4px;font-size:12px;color:var(--mist);text-align:center">${escHtml(t("notch.sc_empty"))}</div>`;
  } else {
    const grid = document.createElement("div");
    grid.className = "sc-ctrl-list";
    list.forEach((sc, idx) => {
      const row = document.createElement("div");
      row.className = "sc-ctrl-row";
      row.innerHTML = `
        <span class="sc-ctrl-ico">${shortcutIconSvg(sc.icon)}</span>
        <div class="sc-ctrl-info">
          <b>${escHtml(sc.label)}</b>
          <small>${escHtml(sc.kind.toUpperCase())} · ${escHtml(sc.target)}</small>
        </div>
        <div class="sc-ctrl-btns">
          <button type="button" class="sc-mv" data-dir="-1" title="Move up" ${idx === 0 ? "disabled" : ""}>▲</button>
          <button type="button" class="sc-mv" data-dir="1" title="Move down" ${idx === list.length - 1 ? "disabled" : ""}>▼</button>
          <button type="button" class="icon-del" title="Remove">
            <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
          </button>
        </div>
      `;
      row.querySelectorAll(".sc-mv").forEach((mv) => {
        mv.addEventListener("click", () => {
          const dir = parseInt(mv.dataset.dir, 10);
          const swapIdx = idx + dir;
          if (swapIdx < 0 || swapIdx >= list.length) return;
          const next = [...list];
          [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
          updateConfig({ shortcuts: next }, { rerender: true });
        });
      });
      row.querySelector(".icon-del").addEventListener("click", () => {
        const next = list.filter((_, i) => i !== idx);
        updateConfig({ shortcuts: next }, { rerender: true });
      });
      grid.appendChild(row);
    });
    listCard.appendChild(grid);
  }

  frag.appendChild(listCard);
  return frag;
}
