import { t } from "../../shared/i18n.js";
import { escHtml } from "../../shared/theme.js";
import { createCard, createRow, createSectionTitle, createSwitch } from "../ui.js";

function channelLabel(ch) {
  if (ch === "msix") return t("about.ch_msix");
  if (ch === "nsis") return t("about.ch_nsis");
  if (ch === "msi") return t("uninst.ch_msi");
  if (ch === "dev") return t("about.ch_dev");
  return t("about.ch_portable");
}

function formatKb(kb) {
  const n = Number(kb || 0);
  if (n >= 1024) return `${(n / 1024).toFixed(2)} MB`;
  return `${n} KB`;
}

function nowStamp() {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

export function renderUninstallTab(ctx) {
  const {
    appVersion,
    getUninstallInfo,
    uninstallCleanupStartup,
    uninstallCleanupData,
    uninstallExecuteRemoval,
    resetDefaultConfig,
  } = ctx;

  const frag = document.createDocumentFragment();

  let removeData = false;
  let confirmArmed = false;
  let confirmTimer = null;
  let running = false;

  // 1. Hero / System Scan Card (exact clean layout as requested)
  const heroCard = document.createElement("div");
  heroCard.className = "card padded uninst-hero-card";
  heroCard.innerHTML = `
    <div class="uninst-hero-top">
      <div class="uninst-hero-id">
        <span class="uninst-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/></svg>
        </span>
        <div>
          <h3>${escHtml(t("uninst.title"))} <span class="uninst-ver-tag">v${escHtml(appVersion)}</span></h3>
          <p>${escHtml(t("uninst.subtitle"))}</p>
        </div>
      </div>
      <div class="uninst-hero-right">
        <span class="uninst-ch-pill" id="uninstChannelPill">${escHtml(t("about.uninst_detecting"))}</span>
        <button type="button" class="g-btn" id="uninstRescanBtn">${escHtml(t("uninst.rescan"))}</button>
      </div>
    </div>

    <div class="uninst-scan-grid" id="uninstScanGrid">
      <div class="uninst-stat-box">
        <span class="uninst-stat-lbl">${escHtml(t("uninst.loc_lbl"))}</span>
        <b class="uninst-stat-val" id="uninstInstallDir">—</b>
      </div>
      <div class="uninst-stat-box">
        <span class="uninst-stat-lbl">${escHtml(t("uninst.data_lbl"))}</span>
        <b class="uninst-stat-val" id="uninstDataSize">—</b>
      </div>
      <div class="uninst-stat-box">
        <span class="uninst-stat-lbl">${escHtml(t("uninst.cache_lbl"))}</span>
        <b class="uninst-stat-val" id="uninstCacheSize">—</b>
      </div>
      <div class="uninst-stat-box">
        <span class="uninst-stat-lbl">${escHtml(t("uninst.startup_lbl"))}</span>
        <b class="uninst-stat-val" id="uninstAutostartState">—</b>
      </div>
    </div>
  `;
  frag.appendChild(heroCard);

  // 2. Simple One-Card Action Panel
  const actionCard = document.createElement("div");
  actionCard.className = "card padded uninst-simple-card";

  const swData = createSwitch(removeData, (v) => {
    removeData = !!v;
  });
  const dataRow = createRow(
    t("about.uninst_wipe_t"),
    t("uninst.simple_wipe_d"),
    swData,
  );
  dataRow.classList.add("uninst-wipe-row");
  actionCard.appendChild(dataRow);

  const flowWrap = document.createElement("div");
  flowWrap.className = "uninst-flow-wrap";
  flowWrap.innerHTML = `
    <div class="uninst-flow-head">
      <span class="uninst-flow-msg" id="uninstFlowMsg">${escHtml(t("uninst.simple_ready"))}</span>
      <span class="uninst-live-badge" id="uninstLiveBadge">${escHtml(t("uninst.state_ready"))}</span>
    </div>
    <div class="uninst-rail">
      <div class="uninst-rail-fill" id="uninstRailFill"></div>
    </div>
    <div class="uninst-mini-steps">
      <span class="uninst-mstep" data-step="1"><i>1</i>${escHtml(t("uninst.simple_s1"))}</span>
      <span class="uninst-mstep" data-step="2"><i>2</i>${escHtml(t("uninst.simple_s2"))}</span>
      <span class="uninst-mstep" data-step="3"><i>3</i>${escHtml(t("uninst.simple_s3"))}</span>
    </div>
    <div class="uninst-err" id="uninstErrBox" style="display:none"></div>
    <div class="uninst-simple-acts">
      <button type="button" class="g-btn" id="uninstResetBtn">${escHtml(t("about.uninst_reset_instead"))}</button>
      <button type="button" class="g-btn danger-solid uninst-exec-btn" id="uninstExecuteBtn">
        <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
        <span id="uninstExecLbl">${escHtml(t("uninst.exec_btn"))}</span>
      </button>
    </div>
  `;
  actionCard.appendChild(flowWrap);
  frag.appendChild(actionCard);

  let isMsixChannel = false;

  const channelPill = heroCard.querySelector("#uninstChannelPill");
  const rescanBtn = heroCard.querySelector("#uninstRescanBtn");
  const installDirEl = heroCard.querySelector("#uninstInstallDir");
  const dataSizeEl = heroCard.querySelector("#uninstDataSize");
  const cacheSizeEl = heroCard.querySelector("#uninstCacheSize");
  const autostartEl = heroCard.querySelector("#uninstAutostartState");

  const flowMsgEl = flowWrap.querySelector("#uninstFlowMsg");
  const statusBadge = flowWrap.querySelector("#uninstLiveBadge");
  const railFill = flowWrap.querySelector("#uninstRailFill");
  const errEl = flowWrap.querySelector("#uninstErrBox");
  const resetBtn = flowWrap.querySelector("#uninstResetBtn");
  const execBtn = flowWrap.querySelector("#uninstExecuteBtn");
  const execLbl = flowWrap.querySelector("#uninstExecLbl");

  function setMiniStep(num, status) {
    const el = flowWrap.querySelector(`.uninst-mstep[data-step="${num}"]`);
    if (!el) return;
    el.dataset.status = status;
    const ico = el.querySelector("i");
    if (ico) {
      ico.innerHTML = status === "done" ? "&#10003;" : status === "error" ? "!" : String(num);
    }
  }

  function disarmConfirm() {
    confirmArmed = false;
    if (confirmTimer) {
      clearTimeout(confirmTimer);
      confirmTimer = null;
    }
    execBtn.classList.remove("is-armed");
    if (!running) {
      execLbl.textContent = isMsixChannel
        ? "Open Windows Installed Apps"
        : t("uninst.exec_btn");
      flowMsgEl.textContent = isMsixChannel
        ? "Microsoft Store apps are cleanly removed from Windows Installed Apps."
        : t("uninst.simple_ready");
    }
  }

  async function scanSystem() {
    rescanBtn.disabled = true;
    channelPill.textContent = t("about.uninst_detecting");
    try {
      const info = await getUninstallInfo?.();
      if (info) {
        isMsixChannel = info.channel === "msix";
        channelPill.textContent = channelLabel(info.channel);
        installDirEl.textContent = info.install_dir || "—";
        installDirEl.title = info.exe_path || info.install_dir || "";
        dataSizeEl.textContent = `${formatKb(info.data_size_kb)} (%AppData%\\Notchiey)`;
        dataSizeEl.title = info.data_dir || "";
        cacheSizeEl.textContent = formatKb(info.cache_size_kb);
        cacheSizeEl.title = info.cache_dir || "";
        autostartEl.textContent = info.autostart_enabled
          ? t("uninst.startup_on")
          : t("uninst.startup_off");
        autostartEl.classList.toggle("is-on", !!info.autostart_enabled);

        const stepsEl = flowWrap.querySelector(".uninst-mini-steps");
        const railEl = flowWrap.querySelector(".uninst-rail");
        if (stepsEl) stepsEl.style.display = isMsixChannel ? "none" : "";
        if (railEl) railEl.style.display = isMsixChannel ? "none" : "";
        if (!running && !confirmArmed) {
          execLbl.textContent = isMsixChannel
            ? "Open Windows Installed Apps"
            : t("uninst.exec_btn");
          flowMsgEl.textContent = isMsixChannel
            ? "Microsoft Store apps are cleanly removed from Windows Installed Apps."
            : t("uninst.simple_ready");
        }
      }
    } catch {
      channelPill.textContent = channelLabel("portable");
    } finally {
      rescanBtn.disabled = false;
    }
  }

  rescanBtn.addEventListener("click", () => {
    if (!running) scanSystem();
  });

  resetBtn.addEventListener("click", () => {
    if (!running) resetDefaultConfig();
  });

  execBtn.addEventListener("click", async () => {
    if (running) return;
    if (!confirmArmed) {
      confirmArmed = true;
      execBtn.classList.add("is-armed");
      execLbl.textContent = t("uninst.simple_confirm_btn");
      flowMsgEl.textContent = t("uninst.simple_confirm_hint");
      confirmTimer = setTimeout(disarmConfirm, 5000);
      return;
    }

    if (confirmTimer) {
      clearTimeout(confirmTimer);
      confirmTimer = null;
    }
    confirmArmed = false;
    running = true;
    execBtn.classList.remove("is-armed");
    execBtn.disabled = true;
    resetBtn.disabled = true;
    rescanBtn.disabled = true;
    swData.disabled = true;
    errEl.style.display = "none";
    statusBadge.textContent = t("uninst.state_running");
    statusBadge.dataset.state = "running";
    execLbl.textContent = t("about.uninst_running");

    try {
      setMiniStep(1, "running");
      railFill.style.width = "33%";
      flowMsgEl.textContent = t("uninst.log_s1");
      await uninstallCleanupStartup();
      setMiniStep(1, "done");

      setMiniStep(2, "running");
      railFill.style.width = "68%";
      flowMsgEl.textContent = t("uninst.log_s2");
      await uninstallCleanupData(removeData, true);
      setMiniStep(2, "done");

      setMiniStep(3, "running");
      railFill.style.width = "100%";
      flowMsgEl.textContent = t("uninst.log_s3");
      await uninstallExecuteRemoval(removeData, true, false);
      setMiniStep(3, "done");
      statusBadge.textContent = t("uninst.state_done");
      statusBadge.dataset.state = "done";
      execLbl.textContent = t("uninst.exec_exiting");
    } catch (err) {
      running = false;
      execBtn.disabled = false;
      resetBtn.disabled = false;
      rescanBtn.disabled = false;
      swData.disabled = false;
      railFill.style.width = "0%";
      statusBadge.textContent = t("uninst.state_error");
      statusBadge.dataset.state = "error";
      execLbl.textContent = isMsixChannel
        ? "Open Windows Installed Apps"
        : t("uninst.exec_btn");
      flowMsgEl.textContent = t("about.uninst_fail");
      errEl.textContent = String(err || t("about.uninst_fail"));
      errEl.style.display = "block";
      const active = flowWrap.querySelector('.uninst-mstep[data-status="running"]');
      if (active) setMiniStep(active.dataset.step, "error");
    }
  });

  scanSystem();
  return frag;
}
