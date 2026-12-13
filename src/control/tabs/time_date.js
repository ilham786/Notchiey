import { getIntlLocale, t } from "../../shared/i18n.js";
import {
  createCard,
  createRow,
  createSectionTitle,
  createSegmented,
  createSelect,
  createSwitch,
} from "../ui.js";

const HOLIDAY_COUNTRIES = [
  { value: "ID", label: "Indonesia" },
  { value: "US", label: "United States" },
  { value: "GB", label: "United Kingdom" },
  { value: "CA", label: "Canada" },
  { value: "JP", label: "Japan" },
  { value: "KR", label: "South Korea" },
  { value: "SG", label: "Singapore" },
  { value: "MY", label: "Malaysia" },
  { value: "PH", label: "Philippines" },
  { value: "IN", label: "India" },
  { value: "AU", label: "Australia" },
  { value: "DE", label: "Germany" },
  { value: "FR", label: "France" },
  { value: "BR", label: "Brazil" },
];

function buildChronoPreviewCard(cfg) {
  const card = document.createElement("div");
  card.className = "card padded td-preview-card";

  const left = document.createElement("div");
  left.className = "td-preview-meta";
  const badge = document.createElement("span");
  badge.className = "td-preview-badge";
  badge.textContent = t("td.live_badge");
  const sub = document.createElement("small");
  sub.textContent =
    cfg.resting_mode !== "pet"
      ? t("td.resting_hint_off")
      : t("td.resting_hint_on");
  left.append(badge, sub);

  const pill = document.createElement("div");
  pill.className = "td-preview-pill";

  const d = new Date();
  const loc = getIntlLocale();
  const wd = d.toLocaleDateString(loc, { weekday: "short" }).toUpperCase();
  const dayNum = String(d.getDate());
  const yr = String(d.getFullYear());

  const showDate = cfg.show_pet_date !== false;
  const showYear = cfg.show_pet_year !== false;
  const dateFull = cfg.pet_date_style !== "minimal";
  const showTime = cfg.show_pet_time !== false;
  const is12h = cfg.pet_time_format === "12h";
  const swapped = !!cfg.pet_chrono_swap;

  const rawH = d.getHours();
  const dispH = is12h ? rawH % 12 || 12 : rawH;
  const hh = is12h ? String(dispH) : String(dispH).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ampm = is12h ? (rawH >= 12 ? " PM" : " AM") : "";

  const dateSpan = document.createElement("span");
  dateSpan.className = "td-chip-date";
  if (showDate) {
    const parts = [wd];
    if (dateFull) parts.push(dayNum);
    if (showYear) parts.push(`• ${yr}`);
    dateSpan.textContent = parts.join(" ");
  } else {
    dateSpan.style.display = "none";
  }

  const orbSpan = document.createElement("span");
  orbSpan.className = "td-chip-eyes";
  orbSpan.innerHTML = `<i></i><i></i>`;

  const timeSpan = document.createElement("span");
  timeSpan.className = "td-chip-time";
  if (showTime) {
    timeSpan.textContent = `${hh}:${mm}${ampm}`;
  } else {
    timeSpan.style.display = "none";
  }

  if (swapped) {
    pill.append(timeSpan, orbSpan, dateSpan);
  } else {
    pill.append(dateSpan, orbSpan, timeSpan);
  }

  card.append(left, pill);
  return card;
}

export function renderTimeDateTab(ctx) {
  const { cfg, updateConfig } = ctx;
  const frag = document.createDocumentFragment();
  const isPet = cfg.resting_mode === "pet";

  frag.appendChild(buildChronoPreviewCard(cfg));

  // Time Settings
  frag.appendChild(createSectionTitle(t("sec.notch_time")));
  frag.appendChild(
    createCard([
      createRow(
        t("app.pet_time"),
        t("app.pet_time_desc"),
        createSwitch(
          cfg.show_pet_time !== false,
          (val) => updateConfig({ show_pet_time: val }, { rerender: true }),
          !isPet,
        ),
      ),
      createRow(
        t("app.time_fmt"),
        t("app.time_fmt_desc"),
        createSegmented(
          [
            { value: "24h", label: t("app.fmt_24") },
            { value: "12h", label: t("app.fmt_12") },
          ],
          cfg.pet_time_format === "12h" ? "12h" : "24h",
          (val) => updateConfig({ pet_time_format: val }, { rerender: true }),
        ),
      ),
      createRow(
        t("app.chrono_swap"),
        t("app.chrono_swap_desc"),
        createSegmented(
          [
            { value: "dt", label: t("app.swap_dt") },
            { value: "td", label: t("app.swap_td") },
          ],
          cfg.pet_chrono_swap ? "td" : "dt",
          (val) => updateConfig({ pet_chrono_swap: val === "td" }, { rerender: true }),
          !isPet,
        ),
      ),
    ]),
  );

  // Date Settings
  const holOpts = [
    { value: "auto", label: t("cal.hol_auto") },
    ...HOLIDAY_COUNTRIES,
    { value: "none", label: t("cal.hol_none") },
  ];
  frag.appendChild(createSectionTitle(t("sec.notch_date")));
  frag.appendChild(
    createCard([
      createRow(
        t("app.pet_date"),
        t("app.pet_date_desc"),
        createSwitch(
          cfg.show_pet_date !== false,
          (val) => updateConfig({ show_pet_date: val }, { rerender: true }),
          !isPet,
        ),
      ),
      createRow(
        t("app.pet_year"),
        t("app.pet_year_desc"),
        createSwitch(
          cfg.show_pet_year !== false,
          (val) => updateConfig({ show_pet_year: val }, { rerender: true }),
          !isPet || cfg.show_pet_date === false,
        ),
      ),
      createRow(
        t("app.date_style"),
        t("app.date_style_desc"),
        createSegmented(
          [
            { value: "minimal", label: t("app.date_min") },
            { value: "full", label: t("app.date_full") },
          ],
          cfg.pet_date_style === "minimal" ? "minimal" : "full",
          (val) => updateConfig({ pet_date_style: val }, { rerender: true }),
          !isPet || cfg.show_pet_date === false,
        ),
      ),
      createRow(
        t("cal.holidays"),
        t("cal.holidays_desc"),
        createSelect(holOpts, cfg.calendar_holiday_region || "auto", (val) =>
          updateConfig({ calendar_holiday_region: val }),
        ),
      ),
    ]),
  );

  return frag;
}
