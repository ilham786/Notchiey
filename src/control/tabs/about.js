import { t } from "../../shared/i18n.js";
import { escHtml } from "../../shared/theme.js";
import { createCard, createRow, createSectionTitle } from "../ui.js";

const SECTION_KEYS = [
  "enable_home",
  "enable_music",
  "enable_pomo",
  "enable_water",
  "enable_shelf",
  "enable_todo",
  "enable_calendar",
  "enable_notifications",
  "enable_system_stats",
  "enable_shortcuts",
];

function formatKb(kb) {
  const n = Number(kb || 0);
  return n >= 1024 ? `${(n / 1024).toFixed(2)} MB` : `${n} KB`;
}

function mascotName(style) {
  if (style === "mochi") return "Mochi";
  if (style === "kitsune") return "Kitsune";
  return "Notchiey Neko";
}

export function renderAboutTab(ctx) {
  const {
    cfg = {},
    monitors = [],
    appVersion,
    logoDataUrl,
    updateConfig,
    openUrl,
    openConfigDir,
    resetDefaultConfig,
    replayOnboarding,
    getUninstallInfo,
    getUpdateStatus,
    triggerUpdateCheck,
    triggerUpdateInstall,
  } = ctx;
  const frag = document.createDocumentFragment();

  const activeSections = SECTION_KEYS.filter((k) => cfg[k] !== false).length;
  const monCount = Array.isArray(monitors) && monitors.length ? monitors.length : 1;
  const notchMode = cfg.notch_solid_dark ? t("about.mode_oled") : t("about.mode_glass");
  const ctrlMode = cfg.ctrl_solid_dark ? t("about.mode_obsidian") : t("about.mode_glass");
  const isNotchVisible = cfg.notch_visible !== false;

  // 1. Live Identity Hero + Runtime Pulse + 6 Feature Cards
  const heroCard = document.createElement("div");
  heroCard.className = "card padded about-hero-card";
  heroCard.innerHTML = `
    <div class="about-hero">
      <div class="about-logo"><img src="${logoDataUrl}" alt="Notchiey"></div>
      <div class="about-title">
        <div class="about-title-top">
          <h2>Notchiey <span class="about-ver">v${escHtml(appVersion)}</span></h2>
          <span class="about-live-pill ${isNotchVisible ? "on" : "paused"}">
            <i></i>${escHtml(isNotchVisible ? t("about.live_on") : t("about.live_hidden"))}
          </span>
        </div>
        <p>${escHtml(t("about.tagline"))}</p>
        <div class="tag-list">
          <span class="tag">Rust + Tauri v2</span>
          <span class="tag">${escHtml(mascotName(cfg.mascot_style))}</span>
          <span class="tag">${activeSections}/10 ${escHtml(t("about.sections_unit"))}</span>
          <span class="tag">${monCount} ${escHtml(monCount > 1 ? t("about.displays") : t("about.display"))}</span>
        </div>
      </div>
    </div>

    <div class="about-live-grid">
      <div class="about-live-cell">
        <span>${escHtml(t("about.stat_notch"))}</span>
        <b>${escHtml(notchMode)}</b>
      </div>
      <div class="about-live-cell">
        <span>${escHtml(t("about.stat_ctrl"))}</span>
        <b>${escHtml(ctrlMode)}</b>
      </div>
      <div class="about-live-cell">
        <span>${escHtml(t("about.stat_nav"))}</span>
        <b>${escHtml(cfg.scroll_nav_enabled !== false ? t("about.nav_scroll_on") : t("about.nav_arrows"))}</b>
      </div>
      <div class="about-live-cell">
        <span>${escHtml(t("about.stat_runtime"))}</span>
        <b id="aboutRuntimeVal">${escHtml(t("about.detecting"))}</b>
      </div>
    </div>

    <div class="feat-grid">
      <div class="feat-box"><b>${escHtml(t("about.f1_t"))}</b><span>${escHtml(t("about.f1_d"))}</span></div>
      <div class="feat-box"><b>${escHtml(t("about.f2_t"))}</b><span>${escHtml(t("about.f2_d"))}</span></div>
      <div class="feat-box"><b>${escHtml(t("about.f3_t"))}</b><span>${escHtml(t("about.f3_d"))}</span></div>
      <div class="feat-box"><b>${escHtml(t("about.f4_t"))}</b><span>${escHtml(t("about.f4_d"))}</span></div>
      <div class="feat-box"><b>${escHtml(t("about.f5_t"))}</b><span>${escHtml(t("about.f5_d"))}</span></div>
      <div class="feat-box"><b>${escHtml(t("about.f6_t"))}</b><span>${escHtml(t("about.f6_d"))}</span></div>
    </div>
  `;
  frag.appendChild(heroCard);

  // 2. Developer Credits Card (ILHAM FAROOQUE · @relativistic.dev)
  frag.appendChild(createSectionTitle(t("about.sec_credit")));
  const creditCard = document.createElement("div");
  creditCard.className = "card padded about-credit-card";
  creditCard.innerHTML = `
    <div class="about-credit-top">
      <div class="about-credit-left">
        <div class="about-credit-orb" aria-hidden="true">IF</div>
        <div class="about-credit-meta">
          <div class="about-credit-headrow">
            <span class="about-credit-kicker">${escHtml(t("about.credit_kicker"))}</span>
            <span class="about-credit-handle">@relativistic.dev</span>
          </div>
          <h3>ILHAM FAROOQUE</h3>
          <small>${escHtml(t("about.dev_desc"))}</small>
          <div class="about-credit-tags">
            <span class="tag">Rust + Tauri v2</span>
            <span class="tag">Liquid Glass UI</span>
            <span class="tag">MIT Open Source</span>
          </div>
        </div>
      </div>
      <div class="about-credit-acts">
        <button type="button" class="g-btn ig-btn" id="aboutIgBtn" title="Instagram · @relativistic.dev">
          <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg>
          <span>${escHtml(t("about.ig"))}</span>
        </button>
        <button type="button" class="g-btn yt-btn" id="aboutYtBtn" title="YouTube · @ilhamfarooque">
          <svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="4"/><polygon points="10 9 16 12 10 15" fill="currentColor" stroke="none"/></svg>
          <span>${escHtml(t("about.yt"))}</span>
        </button>
        <button type="button" class="g-btn accent" id="aboutGhBtn" title="GitHub · ilham786/Notchiey">
          <svg viewBox="0 0 24 24"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>
          <span>${escHtml(t("about.gh"))}</span>
        </button>
      </div>
    </div>
  `;
  creditCard.querySelector("#aboutIgBtn").addEventListener("click", () => {
    openUrl("https://www.instagram.com/relativistic.dev/");
  });
  creditCard.querySelector("#aboutYtBtn").addEventListener("click", () => {
    openUrl("https://www.youtube.com/@ilhamfarooque");
  });
  creditCard.querySelector("#aboutGhBtn").addEventListener("click", () => {
    openUrl("https://github.com/ilham786/Notchiey");
  });
  frag.appendChild(creditCard);

  // 3. Software Updates Card
  frag.appendChild(createSectionTitle(t("about.sec_updates")));
  const updCard = document.createElement("div");
  updCard.className = "card padded about-upd-card";
  updCard.innerHTML = `
    <div class="about-upd-head">
      <div class="about-upd-info">
        <div class="about-upd-title-row">
          <b id="aboutUpdState">Notchiey v${escHtml(appVersion)}</b>
          <span class="about-upd-badge" id="aboutUpdBadge">${escHtml(t("about.upd_uptodate"))}</span>
        </div>
        <small id="aboutUpdSub">${escHtml(t("about.upd_auto_d"))}</small>
      </div>
      <div class="about-upd-acts">
        <button type="button" class="g-btn" id="aboutUpdCheckBtn">${escHtml(t("about.upd_check_btn"))}</button>
        <button type="button" class="g-btn primary" id="aboutUpdInstallBtn" style="display:none">${escHtml(t("app.update_now"))}</button>
      </div>
    </div>
    <div class="about-upd-notes" id="aboutUpdNotes" style="display:none"></div>
    <div class="about-upd-prog" id="aboutUpdProg" style="display:none">
      <div class="about-upd-track"><i id="aboutUpdFill"></i></div>
      <span id="aboutUpdPct">0%</span>
    </div>
    <div class="about-upd-auto-row">
      <div class="lbl-wrap">
        <b>${escHtml(t("about.upd_auto_t"))}</b>
        <small>${escHtml(t("about.upd_auto_d"))}</small>
      </div>
      <label class="switch">
        <input type="checkbox" id="aboutUpdAutoToggle" ${cfg.auto_check_updates !== false ? "checked" : ""}>
        <span class="track"></span>
      </label>
    </div>
  `;

  const syncUpdUI = (p) => {
    if (!p) return;
    const stateEl = updCard.querySelector("#aboutUpdState");
    const badgeEl = updCard.querySelector("#aboutUpdBadge");
    const subEl = updCard.querySelector("#aboutUpdSub");
    const checkBtn = updCard.querySelector("#aboutUpdCheckBtn");
    const installBtn = updCard.querySelector("#aboutUpdInstallBtn");
    const notesEl = updCard.querySelector("#aboutUpdNotes");
    const progEl = updCard.querySelector("#aboutUpdProg");
    const fillEl = updCard.querySelector("#aboutUpdFill");
    const pctEl = updCard.querySelector("#aboutUpdPct");

    const st = p.status || "idle";
    if (p.is_msix) {
      badgeEl.textContent = "Store";
      badgeEl.className = "about-upd-badge ok";
      subEl.textContent = t("about.upd_msix");
      checkBtn.style.display = "none";
      installBtn.style.display = "none";
      notesEl.style.display = "none";
      progEl.style.display = "none";
      return;
    }

    checkBtn.disabled = st === "checking" || st === "downloading" || st === "installing";
    checkBtn.textContent = st === "checking" ? t("about.upd_checking") : t("about.upd_check_btn");

    if (st === "available") {
      stateEl.textContent = `Notchiey v${p.latest_version}`;
      badgeEl.textContent = t("about.upd_ready");
      badgeEl.className = "about-upd-badge avail";
      subEl.textContent = p.release_date ? `${t("about.upd_notes")} · ${p.release_date}` : t("app.update_sub");
      installBtn.style.display = "inline-flex";
      installBtn.disabled = false;
      progEl.style.display = "none";
      if (p.release_notes) {
        notesEl.textContent = p.release_notes;
        notesEl.style.display = "block";
      } else {
        notesEl.style.display = "none";
      }
    } else if (st === "downloading" || st === "installing") {
      const pct = st === "installing" ? 100 : Math.max(0, Math.min(100, Number(p.progress_pct || 0)));
      stateEl.textContent = p.latest_version ? `Notchiey v${p.latest_version}` : `Notchiey v${appVersion}`;
      badgeEl.textContent = st === "installing" ? t("upd.installing") : `${t("upd.downloading")} ${pct}%`;
      badgeEl.className = "about-upd-badge avail";
      subEl.textContent = st === "installing" ? t("upd.restarting_sub") : t("upd.verifying_sub");
      installBtn.style.display = "none";
      notesEl.style.display = "none";
      progEl.style.display = "flex";
      fillEl.style.width = `${pct}%`;
      pctEl.textContent = `${pct}%`;
    } else if (st === "error") {
      stateEl.textContent = `Notchiey v${appVersion}`;
      badgeEl.textContent = "Offline / Retry";
      badgeEl.className = "about-upd-badge err";
      subEl.textContent = p.error || t("upd.err_generic");
      installBtn.style.display = p.latest_version ? "inline-flex" : "none";
      progEl.style.display = "none";
    } else {
      stateEl.textContent = `Notchiey v${appVersion}`;
      badgeEl.textContent = st === "checking" ? t("about.upd_checking") : t("about.upd_uptodate");
      badgeEl.className = "about-upd-badge ok";
      subEl.textContent = t("about.upd_auto_d");
      installBtn.style.display = "none";
      notesEl.style.display = "none";
      progEl.style.display = "none";
    }
  };

  updCard._syncUpdUI = syncUpdUI;
  updCard.id = "aboutUpdateCard";

  updCard.querySelector("#aboutUpdCheckBtn").addEventListener("click", () => {
    triggerUpdateCheck?.(true);
  });
  updCard.querySelector("#aboutUpdInstallBtn").addEventListener("click", () => {
    triggerUpdateInstall?.();
  });
  updCard.querySelector("#aboutUpdAutoToggle").addEventListener("change", (e) => {
    updateConfig?.({ auto_check_updates: !!e.target.checked });
  });

  if (typeof getUpdateStatus === "function") {
    getUpdateStatus().then(syncUpdUI).catch(() => {});
  }
  frag.appendChild(updCard);

  // 4. Local Data & Storage Row
  frag.appendChild(createSectionTitle(t("sec.dev")));
  const dataBtns = document.createElement("div");
  dataBtns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
  const dirBtn = document.createElement("button");
  dirBtn.type = "button";
  dirBtn.className = "g-btn";
  dirBtn.textContent = t("about.open_dir");
  dirBtn.addEventListener("click", openConfigDir);

  const guideBtn = document.createElement("button");
  guideBtn.type = "button";
  guideBtn.className = "g-btn accent";
  guideBtn.textContent = t("about.replay_guide");
  guideBtn.addEventListener("click", () => replayOnboarding?.());

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "g-btn danger";
  resetBtn.textContent = t("about.reset_all");
  resetBtn.addEventListener("click", resetDefaultConfig);
  dataBtns.append(guideBtn, dirBtn, resetBtn);

  const dataRow = createRow(t("about.data"), t("about.data_desc"), dataBtns);
  frag.appendChild(createCard([dataRow]));

  // Live runtime probe from Rust backend
  if (typeof getUninstallInfo === "function") {
    getUninstallInfo()
      .then((info) => {
        if (!info) return;
        const rtEl = heroCard.querySelector("#aboutRuntimeVal");
        if (rtEl) {
          const autoLbl = info.autostart_enabled ? t("about.auto_on") : t("about.auto_off");
          rtEl.textContent = `${info.channel.toUpperCase()} · ${autoLbl}`;
        }
        const sub = dataRow.querySelector(".lbl-wrap small");
        if (sub) {
          sub.textContent = `${formatKb(info.data_size_kb)} Data · ${formatKb(info.cache_size_kb)} Cache · %AppData%\\Notchiey`;
        }
      })
      .catch(() => {});
  }

  return frag;
}
