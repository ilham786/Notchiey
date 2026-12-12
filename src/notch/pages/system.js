import { t } from "../../shared/i18n.js";

function fmtRate(bps) {
  const v = Math.max(0, Number(bps) || 0);
  if (v < 1024) return `${Math.round(v)} B/s`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB/s`;
  if (v < 1024 * 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(1)} MB/s`;
  return `${(v / (1024 * 1024 * 1024)).toFixed(2)} GB/s`;
}

function buildSparkGeometry(values, maxVal, width = 380, height = 16.5, topPad = 2.5) {
  const list = Array.isArray(values) && values.length ? values : [0];
  const n = list.length;
  const ceiling = Math.max(maxVal || 1, 1);

  if (n === 1) {
    const y = height - (Math.min(ceiling, Math.max(0, list[0])) / ceiling) * (height - topPad);
    const x1 = width - 26;
    const x2 = width - 2;
    return {
      line: `M ${x1.toFixed(1)} ${y.toFixed(1)} L ${x2.toFixed(1)} ${y.toFixed(1)}`,
      fill: `M ${x1.toFixed(1)} ${height} L ${x1.toFixed(1)} ${y.toFixed(1)} L ${x2.toFixed(1)} ${y.toFixed(1)} L ${x2.toFixed(1)} ${height} Z`,
      lastX: x2,
      lastY: y,
    };
  }

  // Anchor recent history smoothly on the right edge like Task Manager / reference
  const step = Math.min(13.8, (width - 4) / Math.max(1, n - 1));
  const startX = Math.max(2, width - 2 - (n - 1) * step);
  const pts = list.map((raw, i) => {
    const norm = Math.min(1, Math.max(0, (Number(raw) || 0) / ceiling));
    return {
      x: startX + i * step,
      y: height - norm * (height - topPad),
    };
  });

  let line = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const mx = ((prev.x + curr.x) / 2).toFixed(1);
    const my = ((prev.y + curr.y) / 2).toFixed(1);
    line += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${mx} ${my}`;
  }
  const last = pts[pts.length - 1];
  line += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  const fill = `${line} L ${last.x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;

  return { line, fill, lastX: last.x, lastY: last.y };
}

function applySpark(lineId, fillId, dotId, values, maxVal) {
  const lineEl = document.getElementById(lineId);
  const fillEl = fillId ? document.getElementById(fillId) : null;
  const dotEl = document.getElementById(dotId);
  if (!lineEl) return;

  const g = buildSparkGeometry(values, maxVal);
  lineEl.setAttribute("d", g.line);
  if (fillEl) fillEl.setAttribute("d", g.fill);
  if (dotEl) {
    dotEl.setAttribute("cx", g.lastX.toFixed(1));
    dotEl.setAttribute("cy", g.lastY.toFixed(1));
  }
}

export function createSystemModule() {
  const hdrTitle = document.getElementById("sysHdrTitle");
  const cpuLbl = document.getElementById("sysCpuLbl");
  const memLbl = document.getElementById("sysMemLbl");
  const netLbl = document.getElementById("sysNetLbl");

  const cpuVal = document.getElementById("sysCpuVal");
  const memVal = document.getElementById("sysMemVal");
  const rxVal = document.getElementById("sysRxVal");
  const txVal = document.getElementById("sysTxVal");

  const batChip = document.getElementById("sysBatChip");
  const batIco = document.getElementById("sysBatIco");
  const batTxt = document.getElementById("sysBatTxt");

  const netChip = document.getElementById("sysNetChip");
  const netIco = document.getElementById("sysNetIco");
  const netKindTxt = document.getElementById("sysNetKindTxt");

  const btChip = document.getElementById("sysBtChip");
  const btTxt = document.getElementById("sysBtTxt");

  let lastStats = null;

  function render(stats) {
    if (!stats) return;
    lastStats = stats;

    if (cpuVal) cpuVal.textContent = `${stats.cpu_pct ?? 0}%`;
    if (memVal) {
      const used = Number(stats.mem_used_gb || 0).toFixed(1);
      const total = Number(stats.mem_total_gb || 0).toFixed(1);
      memVal.textContent = `${stats.mem_pct ?? 0}% · ${used} GB of ${total} GB`;
    }
    if (rxVal) rxVal.textContent = fmtRate(stats.net_rx_bps);
    if (txVal) txVal.textContent = fmtRate(stats.net_tx_bps);

    applySpark("sysCpuLine", "sysCpuFill", "sysCpuDot", stats.cpu_history, 100);
    applySpark("sysMemLine", "sysMemFill", "sysMemDot", stats.mem_history, 100);

    const netPeak = Math.max(
      16 * 1024,
      ...(stats.rx_history || [0]),
      ...(stats.tx_history || [0]),
    );
    applySpark("sysRxLine", "sysRxFill", "sysRxDot", stats.rx_history, netPeak);
    applySpark("sysTxLine", null, "sysTxDot", stats.tx_history, netPeak);

    // Battery chip
    if (batChip && batTxt && batIco) {
      batChip.classList.remove("charging", "warn", "danger", "dimmed");
      if (stats.battery_pct === null || stats.battery_pct === undefined) {
        batTxt.textContent = "AC";
        batIco.innerHTML = `<path d="M13 2 3 14h7l-1 8 10-12h-7z"/>`;
      } else {
        const pct = Number(stats.battery_pct);
        batTxt.textContent = `${pct}%`;
        if (stats.battery_charging) {
          batChip.classList.add("charging");
          batIco.innerHTML = `<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 10.5v3M10.5 9.5 8 12.5h3l-1 2.5 2.5-3H9.5z"/>`;
        } else {
          if (pct <= 15) batChip.classList.add("danger");
          else if (pct <= 25) batChip.classList.add("warn");
          batIco.innerHTML = `<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 10.5v3"/>`;
        }
      }
    }

    // Network LAN vs Wi-Fi chip
    if (netChip && netKindTxt && netIco) {
      netChip.classList.remove("ok", "danger", "dimmed");
      if (stats.net_kind === "wifi") {
        netChip.classList.add("ok");
        netKindTxt.textContent = stats.net_label || "Wi-Fi";
        netIco.innerHTML = `<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/>`;
      } else if (stats.net_kind === "lan") {
        netChip.classList.add("ok");
        netKindTxt.textContent = stats.net_label || "LAN";
        netIco.innerHTML = `<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 7v4M5 16v-3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/>`;
      } else {
        netChip.classList.add("danger");
        netKindTxt.textContent = t("notch.sys_offline");
        netIco.innerHTML = `<path d="m2 2 20 20M8.53 16.11a6 6 0 0 1 6.95 0M5 12.55a11 11 0 0 1 5.17-2.39"/>`;
      }
    }

    // Bluetooth chip
    if (btChip && btTxt) {
      btChip.classList.remove("bt-on", "dimmed");
      if (!stats.bt_on) {
        btChip.classList.add("dimmed");
        btTxt.textContent = t("notch.sys_bt_off");
      } else if (stats.bt_connected) {
        btChip.classList.add("bt-on");
        btTxt.textContent = stats.bt_device
          ? stats.bt_device
          : t("notch.sys_bt_conn");
      } else {
        btTxt.textContent = t("notch.sys_bt_on");
      }
    }
  }

  function refreshLanguage() {
    if (hdrTitle) hdrTitle.textContent = t("notch.sys_title");
    if (cpuLbl) cpuLbl.textContent = t("notch.sys_cpu");
    if (memLbl) memLbl.textContent = t("notch.sys_mem");
    if (netLbl) netLbl.textContent = t("notch.sys_net");
    if (lastStats) render(lastStats);
  }

  return {
    applyStats: render,
    refreshLanguage,
  };
}
