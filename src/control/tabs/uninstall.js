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

  let clearCache = true;
  let removeData = false;
  let silent = false;
  let armed = false;
  let running = false;
  let cachedInfo = null;

  // 1. Dedicated Hero / System Scan Card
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

  // 2. Removal Options Card
  frag.appendChild(createSectionTitle(t("uninst.sec_opts")));

  const swCache = createSwitch(clearCache, (v) => {
    clearCache = !!v;
    syncStepSummary();
  });
  const cacheRow = createRow(t("uninst.opt_cache_t"), t("uninst.opt_cache_d"), swCache);

  const swData = createSwitch(removeData, (v) => {
    removeData = !!v;
    syncStepSummary();
  });
  const dataRow = createRow(t("about.uninst_wipe_t"), t("about.uninst_wipe_d"), swData);

  const swSilent = createSwitch(silent, (v) => {
    silent = !!v;
    syncStepSummary();
  });
  const silentRow = createRow(t("uninst.opt_silent_t"), t("uninst.opt_silent_d"), swSilent);

  frag.appendChild(createCard([cacheRow, dataRow, silentRow]));

  // 3. Live Multi-Step Execution Pipeline Card
  const statusBadge = document.createElement("span");
  statusBadge.className = "uninst-live-badge";
  statusBadge.id = "uninstLiveBadge";
  statusBadge.textContent = t("uninst.state_ready");
  frag.appendChild(createSectionTitle(t("uninst.sec_pipeline"), statusBadge));

  const pipeCard = document.createElement("div");
  pipeCard.className = "card padded uninst-pipe-card";
  pipeCard.innerHTML = `
    <div class="uninst-step-list">
      <div class="uninst-step-item" data-step="1" data-status="pending">
        <span class="uninst-step-dot">1</span>
        <div class="uninst-step-txt">
          <b>${escHtml(t("uninst.s1_title"))}</b>
          <small id="uninstS1Desc">${escHtml(t("uninst.s1_desc"))}</small>
        </div>
        <span class="uninst-step-state" id="uninstS1State">${escHtml(t("uninst.st_wait"))}</span>
      </div>
      <div class="uninst-step-item" data-step="2" data-status="pending">
        <span class="uninst-step-dot">2</span>
        <div class="uninst-step-txt">
          <b>${escHtml(t("uninst.s2_title"))}</b>
          <small id="uninstS2Desc">${escHtml(t("uninst.s2_desc_default"))}</small>
        </div>
        <span class="uninst-step-state" id="uninstS2State">${escHtml(t("uninst.st_wait"))}</span>
      </div>
      <div class="uninst-step-item" data-step="3" data-status="pending">
        <span class="uninst-step-dot">3</span>
        <div class="uninst-step-txt">
          <b>${escHtml(t("uninst.s3_title"))}</b>
          <small id="uninstS3Desc">${escHtml(t("about.uninst_step3"))}</small>
        </div>
        <span class="uninst-step-state" id="uninstS3State">${escHtml(t("uninst.st_wait"))}</span>
      </div>
    </div>

    <div class="uninst-log" id="uninstLiveLog" aria-live="polite"></div>

    <div class="uninst-err" id="uninstErrBox" style="display:none"></div>

    <div class="uninst-safety-bar">
      <div class="uninst-arm-wrap" id="uninstArmSlot"></div>
      <div class="uninst-act-btns">
        <button type="button" class="g-btn" id="uninstResetBtn">${escHtml(t("about.uninst_reset_instead"))}</button>
        <button type="button" class="g-btn danger-solid" id="uninstExecuteBtn" disabled>
          <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
          <span id="uninstExecLbl">${escHtml(t("uninst.exec_btn"))}</span>
        </button>
      </div>
    </div>
  `;
  frag.appendChild(pipeCard);

  const channelPill = heroCard.querySelector("#uninstChannelPill");
  const rescanBtn = heroCard.querySelector("#uninstRescanBtn");
  const installDirEl = heroCard.querySelector("#uninstInstallDir");
  const dataSizeEl = heroCard.querySelector("#uninstDataSize");
  const cacheSizeEl = heroCard.querySelector("#uninstCacheSize");
  const autostartEl = heroCard.querySelector("#uninstAutostartState");

  const s2DescEl = pipeCard.querySelector("#uninstS2Desc");
  const s3DescEl = pipeCard.querySelector("#uninstS3Desc");
  const logEl = pipeCard.querySelector("#uninstLiveLog");
  const errEl = pipeCard.querySelector("#uninstErrBox");
  const armSlot = pipeCard.querySelector("#uninstArmSlot");
  const resetBtn = pipeCard.querySelector("#uninstResetBtn");
  const execBtn = pipeCard.querySelector("#uninstExecuteBtn");
  const execLbl = pipeCard.querySelector("#uninstExecLbl");

  const swArm = createSwitch(false, (v) => {
    if (running) return;
    armed = !!v;
    execBtn.disabled = !armed;
  });
  armSlot.innerHTML = `<div class="lbl-wrap"><b>${escHtml(t("uninst.arm_t"))}</b><small>${escHtml(t("uninst.arm_d"))}</small></div>`;
  armSlot.appendChild(swArm);

  function appendLog(tag, msg) {
    const line = document.createElement("div");
    line.className = "uninst-log-line";
    line.innerHTML = `<span class="uninst-ts">${escHtml(nowStamp())}</span><span class="uninst-tag">[${escHtml(tag)}]</span><span>${escHtml(msg)}</span>`;
    logEl.appendChild(line);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function setStepState(num, status, stateText) {
    const item = pipeCard.querySelector(`.uninst-step-item[data-step="${num}"]`);
    const dot = item?.querySelector(".uninst-step-dot");
    const st = pipeCard.querySelector(`#uninstS${num}State`);
    if (!item || !dot || !st) return;
    item.dataset.status = status;
    st.textContent = stateText;
    if (status === "done") dot.innerHTML = "&#10003;";
    else if (status === "error") dot.textContent = "!";
    else if (status === "skipped") dot.textContent = "—";
    else dot.textContent = String(num);
  }

  function syncStepSummary() {
    if (!clearCache && !removeData) {
      s2DescEl.textContent = t("uninst.s2_desc_keep");
    } else if (clearCache && removeData) {
      s2DescEl.textContent = t("uninst.s2_desc_both");
    } else if (removeData) {
      s2DescEl.textContent = t("uninst.s2_desc_data");
    } else {
      s2DescEl.textContent = t("uninst.s2_desc_cache");
    }

    if (cachedInfo) {
      if (cachedInfo.channel === "dev") {
        s3DescEl.textContent = t("about.uninst_step3_dev");
      } else if (cachedInfo.channel === "msix") {
        s3DescEl.textContent = t("about.uninst_step3_msix");
      } else if (cachedInfo.channel === "nsis" || cachedInfo.channel === "msi") {
        s3DescEl.textContent = `${t("about.uninst_step3")} (${cachedInfo.uninstaller_target || cachedInfo.channel.toUpperCase()})`;
      } else {
        s3DescEl.textContent = t("uninst.s3_desc_portable");
      }
    }
  }

  async function scanSystem() {
    rescanBtn.disabled = true;
    channelPill.textContent = t("about.uninst_detecting");
    try {
      const info = await getUninstallInfo?.();
      cachedInfo = info || null;
      if (info) {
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
        appendLog(
          "scan",
          `${channelLabel(info.channel)} · Data ${formatKb(info.data_size_kb)} · Cache ${formatKb(info.cache_size_kb)} · Target: ${info.uninstaller_target}`,
        );
      }
    } catch (err) {
      channelPill.textContent = channelLabel("portable");
      appendLog("scan", `Scan warning: ${String(err)}`);
    } finally {
      rescanBtn.disabled = false;
      syncStepSummary();
    }
  }

  rescanBtn.addEventListener("click", () => {
    if (!running) scanSystem();
  });

  resetBtn.addEventListener("click", () => {
    if (!running) resetDefaultConfig();
  });

  execBtn.addEventListener("click", async () => {
    if (!armed || running) return;
    running = true;
    execBtn.disabled = true;
    resetBtn.disabled = true;
    rescanBtn.disabled = true;
    swArm.disabled = true;
    swCache.disabled = true;
    swData.disabled = true;
    swSilent.disabled = true;
    errEl.style.display = "none";
    statusBadge.textContent = t("uninst.state_running");
    statusBadge.dataset.state = "running";
    execLbl.textContent = t("about.uninst_running");

    try {
      // Step 1: Registry startup + shortcuts + detach notch overlay windows
      setStepState(1, "running", t("uninst.st_run"));
      appendLog("1/3", t("uninst.log_s1"));
      const r1 = await uninstallCleanupStartup();
      setStepState(1, "done", t("uninst.st_done"));
      appendLog("1/3", `OK (${r1 || "cleaned"})`);

      // Step 2: User data & WebView cache cleanup
      if (!clearCache && !removeData) {
        setStepState(2, "skipped", t("uninst.st_skip"));
        appendLog("2/3", t("uninst.log_s2_skip"));
      } else {
        setStepState(2, "running", t("uninst.st_run"));
        appendLog("2/3", t("uninst.log_s2"));
        const r2 = await uninstallCleanupData(removeData, clearCache);
        setStepState(2, "done", t("uninst.st_done"));
        appendLog("2/3", `OK (${r2 || "cleaned"})`);
      }

      // Step 3: Spawn Windows removal worker & cleanly terminate app
      setStepState(3, "running", t("uninst.st_run"));
      appendLog("3/3", t("uninst.log_s3"));
      const r3 = await uninstallExecuteRemoval(removeData, clearCache, silent);
      setStepState(3, "done", t("uninst.st_exiting"));
      statusBadge.textContent = t("uninst.state_done");
      statusBadge.dataset.state = "done";
      execLbl.textContent = t("uninst.exec_exiting");
      appendLog("3/3", `OK (${r3 || "removal_started"})`);
    } catch (err) {
      running = false;
      execBtn.disabled = !armed;
      resetBtn.disabled = false;
      rescanBtn.disabled = false;
      swArm.disabled = false;
      swCache.disabled = false;
      swData.disabled = false;
      swSilent.disabled = false;
      statusBadge.textContent = t("uninst.state_error");
      statusBadge.dataset.state = "error";
      execLbl.textContent = t("uninst.exec_btn");
      errEl.textContent = String(err || t("about.uninst_fail"));
      errEl.style.display = "block";
      appendLog("err", String(err || t("about.uninst_fail")));
      const activeEl = pipeCard.querySelector('.uninst-step-item[data-status="running"]');
      if (activeEl) setStepState(activeEl.dataset.step, "error", t("uninst.st_err"));
    }
  });

  appendLog("init", t("uninst.log_ready"));
  syncStepSummary();
  scanSystem();

  return frag;
}
