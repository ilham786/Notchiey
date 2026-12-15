import { t } from "../shared/i18n.js";
import { THEMES } from "../shared/theme.js";
import { createSegmented, createSwitch } from "./ui.js";

const GUIDE_STEPS = [
  { id: "basics", tabId: "general" },
  { id: "style", tabId: "appearance" },
  { id: "personal", tabId: "home_screen" },
  { id: "explore", tabId: "shortcuts" },
];

const HUB_TABS = [
  { id: "general", titleKey: "nav.general", hintKey: "onb.hub_general" },
  { id: "appearance", titleKey: "nav.appearance", hintKey: "onb.hub_appearance" },
  { id: "time_date", titleKey: "nav.time_date", hintKey: "onb.hub_time" },
  { id: "home_screen", titleKey: "nav.home_screen", hintKey: "onb.hub_home" },
  { id: "mascot", titleKey: "nav.mascot", hintKey: "onb.hub_mascot" },
  { id: "audio", titleKey: "nav.audio", hintKey: "onb.hub_audio" },
  { id: "productivity", titleKey: "nav.productivity", hintKey: "onb.hub_prod" },
  { id: "shortcuts", titleKey: "nav.shortcuts", hintKey: "onb.hub_sc" },
];

const SWATCH_KEYS = ["dusk", "cyber", "emerald", "sakura", "grape", "sunset", "amber"];

export function createOnboarding({ getCfg, updateConfig, persistConfig, focusTab }) {
  let stepIdx = 0;

  function clearNavHint() {
    document
      .querySelectorAll("#ctrlNav .nav-item.onboard-hint")
      .forEach((btn) => btn.classList.remove("onboard-hint"));
  }

  function applyNavHint(tabId) {
    clearNavHint();
    if (!tabId) return;
    const btn = document.querySelector(`#ctrlNav .nav-item[data-id="${tabId}"]`);
    if (btn) btn.classList.add("onboard-hint");
  }

  function makeItem(title, desc, controlEl) {
    const item = document.createElement("div");
    item.className = "onboard-item";
    const copy = document.createElement("div");
    copy.className = "onboard-item-copy";
    const b = document.createElement("b");
    b.textContent = title;
    const sm = document.createElement("small");
    sm.textContent = desc;
    copy.append(b, sm);
    item.append(copy, controlEl);
    return item;
  }

  function goToStep(nextIdx, followTab = true) {
    stepIdx = Math.max(0, Math.min(GUIDE_STEPS.length - 1, nextIdx));
    const step = GUIDE_STEPS[stepIdx];
    if (followTab && step?.tabId) {
      focusTab(step.tabId);
    }
    render(true, true);
  }

  function complete(animate = true) {
    const cfg = getCfg();
    clearNavHint();
    if (cfg && !cfg.has_completed_onboarding) {
      cfg.has_completed_onboarding = true;
      persistConfig(true);
    }
    stepIdx = 0;
    const slot = document.getElementById("onboardSlot");
    const card = slot?.querySelector(".onboard-card");
    if (card && animate) {
      card.classList.add("is-closing");
      setTimeout(() => {
        if (slot) slot.innerHTML = "";
      }, 320);
    } else if (slot) {
      slot.innerHTML = "";
    }
  }

  function replay() {
    const cfg = getCfg();
    if (!cfg) return;
    cfg.has_completed_onboarding = false;
    stepIdx = 0;
    persistConfig(true);
    focusTab(GUIDE_STEPS[0].tabId);
    render(true, false);
    const slot = document.getElementById("onboardSlot");
    slot?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function buildStepBody(cfg, stepId) {
    const wrap = document.createElement("div");
    wrap.className = "onboard-step-body";

    if (stepId === "basics") {
      const grid = document.createElement("div");
      grid.className = "onboard-grid";
      grid.append(
        makeItem(
          t("onb.startup"),
          t("onb.startup_d"),
          createSwitch(!!cfg.start_with_windows, (val) =>
            updateConfig({ start_with_windows: val }, { rerender: true }),
          ),
        ),
        makeItem(
          t("onb.mode"),
          t("onb.mode_d"),
          createSegmented(
            [
              { value: "hover", label: t("gen.hover") },
              { value: "click", label: t("gen.click") },
            ],
            cfg.interaction_mode || "hover",
            (val) => updateConfig({ interaction_mode: val }, { rerender: true }),
          ),
        ),
        makeItem(
          t("onb.island"),
          t("onb.island_d"),
          createSwitch(!!cfg.dynamic_island, (val) =>
            updateConfig({ dynamic_island: val }, { rerender: true }),
          ),
        ),
        makeItem(
          t("onb.scroll"),
          t("onb.scroll_d"),
          createSwitch(cfg.scroll_nav_enabled !== false, (val) =>
            updateConfig({ scroll_nav_enabled: val }, { rerender: true }),
          ),
        ),
      );
      wrap.appendChild(grid);
      return wrap;
    }

    if (stepId === "style") {
      const paletteItem = document.createElement("div");
      paletteItem.className = "onboard-item onboard-palette-item";
      const copy = document.createElement("div");
      copy.className = "onboard-item-copy";
      const pb = document.createElement("b");
      pb.textContent = t("onb.palette");
      const psm = document.createElement("small");
      psm.textContent = t("onb.palette_d");
      copy.append(pb, psm);

      const swatches = document.createElement("div");
      swatches.className = "onboard-swatches";
      SWATCH_KEYS.forEach((key) => {
        const theme = THEMES[key];
        if (!theme) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
          "onboard-swatch" + (cfg.theme_preset === key ? " active" : "");
        btn.title = theme.name;
        btn.setAttribute("aria-label", theme.name);
        btn.style.background = `linear-gradient(135deg, ${theme.colors[0]}, ${theme.colors[1]})`;
        btn.addEventListener("click", () => {
          updateConfig({ theme_preset: key }, { rerender: true });
        });
        swatches.appendChild(btn);
      });
      paletteItem.append(copy, swatches);

      const grid = document.createElement("div");
      grid.className = "onboard-grid";
      grid.append(
        makeItem(
          t("onb.oled"),
          t("onb.oled_d"),
          createSwitch(!!cfg.notch_solid_dark, (val) =>
            updateConfig({ notch_solid_dark: val }, { rerender: true }),
          ),
        ),
        makeItem(
          t("onb.ctrl_dark"),
          t("onb.ctrl_dark_d"),
          createSwitch(!!cfg.ctrl_solid_dark, (val) =>
            updateConfig({ ctrl_solid_dark: val }, { rerender: true }),
          ),
        ),
      );
      wrap.append(paletteItem, grid);
      return wrap;
    }

    if (stepId === "personal") {
      const grid = document.createElement("div");
      grid.className = "onboard-grid";
      grid.append(
        makeItem(
          t("onb.mascot"),
          t("onb.mascot_d"),
          createSegmented(
            [
              { value: "neko", label: "Neko" },
              { value: "mochi", label: "Mochi" },
              { value: "kitsune", label: "Kitsune" },
            ],
            cfg.mascot_style === "visor" ? "mochi" : cfg.mascot_style || "neko",
            (val) => updateConfig({ mascot_style: val }, { rerender: true }),
          ),
        ),
        makeItem(
          t("onb.clock"),
          t("onb.clock_d"),
          createSwitch(
            Boolean(cfg.show_pet_time || cfg.show_pet_date),
            (val) =>
              updateConfig(
                { show_pet_time: val, show_pet_date: val },
                { rerender: true },
              ),
          ),
        ),
        makeItem(
          t("onb.quote"),
          t("onb.quote_d"),
          createSwitch(cfg.home_show_line !== false, (val) =>
            updateConfig({ home_show_line: val }, { rerender: true }),
          ),
        ),
        makeItem(
          t("onb.recent"),
          t("onb.recent_d"),
          createSwitch(cfg.home_show_recent !== false, (val) =>
            updateConfig({ home_show_recent: val }, { rerender: true }),
          ),
        ),
      );
      wrap.appendChild(grid);
      return wrap;
    }

    // Step 4: Full Customization Map & Gesture Recap
    const hub = document.createElement("div");
    hub.className = "onboard-hub-grid";
    HUB_TABS.forEach((entry) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "onboard-hub-chip";
      chip.innerHTML = `<b>${t(entry.titleKey)}</b><small>${t(entry.hintKey)}</small>`;
      chip.addEventListener("click", () => {
        focusTab(entry.id);
        applyNavHint(entry.id);
      });
      hub.appendChild(chip);
    });

    const gestures = document.createElement("div");
    gestures.className = "onboard-gestures";
    gestures.innerHTML = `
      <span><kbd>Scroll</kbd> ${t("onb.g_scroll")}</span>
      <span><kbd>Hide</kbd> ${t("onb.g_hide")}</span>
      <span><kbd>Alt+N</kbd> ${t("onb.g_hotkey")}</span>
      <span><kbd>/</kbd> ${t("onb.g_search")}</span>
    `;

    wrap.append(hub, gestures);
    return wrap;
  }

  function render(animate = true, stepSlide = false) {
    const slot = document.getElementById("onboardSlot");
    const cfg = getCfg();
    if (!slot || !cfg) return;
    if (cfg.has_completed_onboarding) {
      clearNavHint();
      slot.innerHTML = "";
      return;
    }

    const total = GUIDE_STEPS.length;
    const step = GUIDE_STEPS[stepIdx] || GUIDE_STEPS[0];
    applyNavHint(step.tabId);

    slot.innerHTML = "";
    const card = document.createElement("section");
    card.className = "onboard-card" + (stepSlide ? " is-step-swap" : "");
    if (!animate) card.style.animation = "none";
    card.setAttribute("aria-label", t("onb.kicker"));

    const progressTrack = document.createElement("div");
    progressTrack.className = "onboard-progress-track";
    const progressFill = document.createElement("div");
    progressFill.className = "onboard-progress-fill";
    progressFill.style.width = `${((stepIdx + 1) / total) * 100}%`;
    progressTrack.appendChild(progressFill);

    const head = document.createElement("div");
    head.className = "onboard-head";

    const titleGroup = document.createElement("div");
    titleGroup.className = "onboard-title-group";

    const kickerRow = document.createElement("div");
    kickerRow.className = "onboard-kicker-row";

    const kicker = document.createElement("span");
    kicker.className = "onboard-kicker";
    kicker.innerHTML = `<span class="onboard-kicker-dot"></span>`;
    kicker.appendChild(
      document.createTextNode(
        `${t("onb.step_of").replace("{cur}", String(stepIdx + 1)).replace("{tot}", String(total))} · ${t(`onb.s${stepIdx + 1}_kicker`)}`,
      ),
    );

    const stepDots = document.createElement("div");
    stepDots.className = "onboard-step-dots";
    GUIDE_STEPS.forEach((s, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className =
        "onboard-step-dot" +
        (idx === stepIdx ? " active" : idx < stepIdx ? " done" : "");
      dot.textContent = String(idx + 1);
      dot.title = t(`onb.s${idx + 1}_title`);
      dot.addEventListener("click", () => goToStep(idx, true));
      stepDots.appendChild(dot);
    });

    kickerRow.append(kicker, stepDots);

    const h3 = document.createElement("h3");
    h3.textContent = t(`onb.s${stepIdx + 1}_title`);

    const sub = document.createElement("p");
    sub.textContent = t(`onb.s${stepIdx + 1}_sub`);

    titleGroup.append(kickerRow, h3, sub);

    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.className = "onboard-skip";
    skipBtn.textContent = `${t("onb.skip")} ×`;
    skipBtn.addEventListener("click", () => complete(true));

    head.append(titleGroup, skipBtn);

    const body = buildStepBody(cfg, step.id);

    const foot = document.createElement("div");
    foot.className = "onboard-foot";

    const tip = document.createElement("div");
    tip.className = "onboard-tip";
    tip.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l2.5 2.5"/></svg>`;
    const tipSpan = document.createElement("span");
    tipSpan.textContent = t("onb.tip");
    tip.appendChild(tipSpan);

    const navActs = document.createElement("div");
    navActs.className = "onboard-nav-acts";

    if (stepIdx > 0) {
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "g-btn onboard-back";
      backBtn.textContent = `← ${t("onb.back")}`;
      backBtn.addEventListener("click", () => goToStep(stepIdx - 1, true));
      navActs.appendChild(backBtn);
    }

    if (stepIdx < total - 1) {
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "g-btn accent onboard-done";
      nextBtn.textContent = `${t("onb.next")} →`;
      nextBtn.addEventListener("click", () => goToStep(stepIdx + 1, true));
      navActs.appendChild(nextBtn);
    } else {
      const doneBtn = document.createElement("button");
      doneBtn.type = "button";
      doneBtn.className = "g-btn accent onboard-done";
      doneBtn.textContent = t("onb.done");
      doneBtn.addEventListener("click", () => {
        focusTab("general");
        complete(true);
      });
      navActs.appendChild(doneBtn);
    }

    foot.append(tip, navActs);
    card.append(progressTrack, head, body, foot);
    slot.appendChild(card);
  }

  return { render, complete, replay, clearNavHint };
}
