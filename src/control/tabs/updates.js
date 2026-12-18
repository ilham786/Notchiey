import { t } from "../../shared/i18n.js";
import { escHtml } from "../../shared/theme.js";
import { createCard, createRow, createSectionTitle } from "../ui.js";

function formatCheckedTime(tsSec) {
  const ts = Number(tsSec || 0);
  if (!ts) return "";
  try {
    return new Date(ts * 1000).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function createUpdateStatusCard(ctx) {
  const {
    cfg = {},
    appVersion,
    updateConfig,
    getUpdateStatus,
    triggerUpdateCheck,
    triggerUpdateInstall,
  } = ctx;

  const updCard = document.createElement("div");
  updCard.className = "card padded about-upd-card js-upd-card";
  updCard.innerHTML = `
    <div class="about-upd-head">
      <div class="about-upd-info">
        <div class="about-upd-title-row">
          <b class="js-upd-state">Notchiey v${escHtml(appVersion)}</b>
          <span class="about-upd-badge js-upd-badge">${escHtml(t("upd.idle_badge"))}</span>
        </div>
        <small class="js-upd-sub">${escHtml(t("upd.idle_sub"))}</small>
      </div>
      <div class="about-upd-acts">
        <button type="button" class="g-btn js-upd-check">${escHtml(t("about.upd_check_btn"))}</button>
        <button type="button" class="g-btn primary js-upd-install" style="display:none">${escHtml(t("app.update_now"))}</button>
      </div>
    </div>
    <div class="about-upd-notes js-upd-notes" style="display:none"></div>
    <div class="about-upd-prog js-upd-prog" style="display:none">
      <div class="about-upd-track"><i class="js-upd-fill"></i></div>
      <span class="js-upd-pct">0%</span>
    </div>
    <div class="about-upd-auto-row">
      <div class="lbl-wrap">
        <b>${escHtml(t("about.upd_auto_t"))}</b>
        <small>${escHtml(t("about.upd_auto_d"))}</small>
      </div>
      <label class="switch">
        <input type="checkbox" class="js-upd-auto" ${cfg.auto_check_updates !== false ? "checked" : ""}>
        <span class="track"></span>
      </label>
    </div>
  `;

  const syncUpdUI = (p) => {
    if (!p) return;
    const stateEl = updCard.querySelector(".js-upd-state");
    const badgeEl = updCard.querySelector(".js-upd-badge");
    const subEl = updCard.querySelector(".js-upd-sub");
    const checkBtn = updCard.querySelector(".js-upd-check");
    const installBtn = updCard.querySelector(".js-upd-install");
    const notesEl = updCard.querySelector(".js-upd-notes");
    const progEl = updCard.querySelector(".js-upd-prog");
    const fillEl = updCard.querySelector(".js-upd-fill");
    const pctEl = updCard.querySelector(".js-upd-pct");
    const autoRowEl = updCard.querySelector(".about-upd-auto-row");

    const st = p.status || "idle";
    const checkedWhen = formatCheckedTime(p.last_checked_ts);
    const verNow = p.current_version || appVersion;

    if (p.is_msix) {
      stateEl.textContent = `Notchiey v${verNow}`;
      badgeEl.textContent = "Store";
      badgeEl.className = "about-upd-badge ok";
      subEl.textContent = t("about.upd_msix");
      checkBtn.style.display = "none";
      installBtn.style.display = "none";
      notesEl.style.display = "none";
      progEl.style.display = "none";
      if (autoRowEl) autoRowEl.style.display = "none";
      if (typeof updCard._onMsixSync === "function") updCard._onMsixSync(true);
      return;
    }
    if (autoRowEl) autoRowEl.style.display = "";
    if (typeof updCard._onMsixSync === "function") updCard._onMsixSync(false);

    checkBtn.disabled = st === "checking" || st === "downloading" || st === "installing";
    checkBtn.textContent = st === "checking" ? t("about.upd_checking") : t("about.upd_check_btn");

    if (st === "available") {
      stateEl.textContent = `Notchiey v${p.latest_version}`;
      badgeEl.textContent = t("about.upd_ready");
      badgeEl.className = "about-upd-badge avail";
      subEl.textContent = p.release_date
        ? `${t("about.upd_notes")} · ${p.release_date}`
        : t("app.update_sub");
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
      stateEl.textContent = p.latest_version ? `Notchiey v${p.latest_version}` : `Notchiey v${verNow}`;
      badgeEl.textContent = st === "installing" ? t("upd.installing") : `${t("upd.downloading")} ${pct}%`;
      badgeEl.className = "about-upd-badge avail";
      subEl.textContent = st === "installing" ? t("upd.restarting_sub") : t("upd.verifying_sub");
      installBtn.style.display = "none";
      notesEl.style.display = "none";
      progEl.style.display = "flex";
      fillEl.style.width = `${pct}%`;
      pctEl.textContent = `${pct}%`;
    } else if (st === "up_to_date") {
      stateEl.textContent = `Notchiey v${verNow}`;
      badgeEl.textContent = t("about.upd_uptodate");
      badgeEl.className = "about-upd-badge ok";
      subEl.textContent = checkedWhen
        ? `${t("upd.uptodate_sub")} · ${t("upd.last_checked")} ${checkedWhen}`
        : t("upd.uptodate_sub");
      installBtn.style.display = "none";
      notesEl.style.display = "none";
      progEl.style.display = "none";
    } else if (st === "error") {
      stateEl.textContent = `Notchiey v${verNow}`;
      badgeEl.textContent = "Offline / Retry";
      badgeEl.className = "about-upd-badge err";
      subEl.textContent = p.error || t("upd.err_generic");
      installBtn.style.display = p.latest_version && p.latest_version !== verNow ? "inline-flex" : "none";
      progEl.style.display = "none";
    } else {
      stateEl.textContent = `Notchiey v${verNow}`;
      badgeEl.textContent = st === "checking" ? t("about.upd_checking") : t("upd.idle_badge");
      badgeEl.className = st === "checking" ? "about-upd-badge avail" : "about-upd-badge";
      subEl.textContent = checkedWhen
        ? `${t("upd.last_checked")} ${checkedWhen}`
        : t("upd.idle_sub");
      installBtn.style.display = "none";
      notesEl.style.display = "none";
      progEl.style.display = "none";
    }
  };

  updCard._syncUpdUI = syncUpdUI;

  updCard.querySelector(".js-upd-check").addEventListener("click", () => {
    triggerUpdateCheck?.(true);
  });
  updCard.querySelector(".js-upd-install").addEventListener("click", () => {
    triggerUpdateInstall?.();
  });
  updCard.querySelector(".js-upd-auto").addEventListener("change", (e) => {
    updateConfig?.({ auto_check_updates: !!e.target.checked });
  });

  if (typeof getUpdateStatus === "function") {
    getUpdateStatus().then(syncUpdUI).catch(() => {});
  }

  return updCard;
}

export function renderUpdatesTab(ctx) {
  const { openUrl } = ctx;
  const frag = document.createDocumentFragment();

  frag.appendChild(createSectionTitle(t("about.sec_updates")));
  const statusCard = createUpdateStatusCard(ctx);
  frag.appendChild(statusCard);

  const releasesBtn = document.createElement("button");
  releasesBtn.type = "button";
  releasesBtn.className = "g-btn js-upd-feed-btn";
  releasesBtn.textContent = "GitHub Releases";
  releasesBtn.addEventListener("click", () => {
    const target =
      releasesBtn.dataset.storeOnly === "1"
        ? "ms-windows-store://pdp/?ProductId=9P6PMN7JSFVT"
        : "https://github.com/ilham786/Notchiey/releases";
    openUrl?.(target);
  });

  const feedRow = createRow(
    "Official Release Feed",
    "Published releases are verified with Ed25519 signatures from github.com/ilham786/Notchiey.",
    releasesBtn,
  );
  feedRow.classList.add("js-upd-feed-row");
  statusCard._onMsixSync = (isMsix) => {
    const b = feedRow.querySelector("b");
    const sm = feedRow.querySelector("small");
    if (isMsix) {
      if (b) b.textContent = "Microsoft Store Updates";
      if (sm) sm.textContent = "Updates are delivered and verified automatically through the Microsoft Store.";
      releasesBtn.textContent = "Microsoft Store";
      releasesBtn.dataset.storeOnly = "1";
    } else {
      if (b) b.textContent = "Official Release Feed";
      if (sm) sm.textContent = "Published releases are verified with Ed25519 signatures from github.com/ilham786/Notchiey.";
      releasesBtn.textContent = "GitHub Releases";
      releasesBtn.dataset.storeOnly = "";
    }
  };
  const infoCard = createCard([
    createRow(t("upd.data_safe_t"), t("upd.data_safe_d"), null),
    feedRow,
  ]);
  frag.appendChild(createSectionTitle("Upgrade & Data Safety"));
  frag.appendChild(infoCard);

  return frag;
}
