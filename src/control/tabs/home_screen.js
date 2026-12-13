import { t } from "../../shared/i18n.js";
import {
  createCard,
  createRow,
  createSectionTitle,
  createSegmented,
  createSwitch,
} from "../ui.js";

export function renderHomeScreenTab(ctx) {
  const { cfg, updateConfig } = ctx;
  const frag = document.createDocumentFragment();
  const homeDisabled = cfg.enable_home === false;

  frag.appendChild(createSectionTitle(t("sec.home_widget")));

  const cityInput = document.createElement("input");
  cityInput.type = "text";
  cityInput.className = "ctrl-input";
  cityInput.style.width = "196px";
  cityInput.placeholder = t("home_cfg.city_ph");
  cityInput.value = cfg.home_weather_city || "";
  cityInput.disabled = homeDisabled || cfg.home_show_weather === false;

  const commitCity = () => {
    const val = cityInput.value.trim().slice(0, 64);
    if (val !== (cfg.home_weather_city || "")) {
      updateConfig({ home_weather_city: val });
    }
  };
  cityInput.addEventListener("change", commitCity);
  cityInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      commitCity();
      cityInput.blur();
    }
  });

  frag.appendChild(
    createCard([
      createRow(
        t("home_cfg.enable"),
        t("home_cfg.enable_desc"),
        createSwitch(cfg.enable_home !== false, (val) =>
          updateConfig({ enable_home: val }, { rerender: true }),
        ),
      ),
      createRow(
        t("home_cfg.seconds"),
        t("home_cfg.seconds_desc"),
        createSwitch(
          cfg.home_show_seconds !== false,
          (val) => updateConfig({ home_show_seconds: val }),
          homeDisabled,
        ),
      ),
      createRow(
        t("home_cfg.weather"),
        t("home_cfg.weather_desc"),
        createSwitch(
          cfg.home_show_weather !== false,
          (val) => updateConfig({ home_show_weather: val }, { rerender: true }),
          homeDisabled,
        ),
      ),
      createRow(t("home_cfg.city"), t("home_cfg.city_desc"), cityInput),
      createRow(
        t("home_cfg.unit"),
        t("home_cfg.unit_desc"),
        createSegmented(
          [
            { value: "c", label: "°C" },
            { value: "f", label: "°F" },
          ],
          cfg.home_temp_unit === "f" ? "f" : "c",
          (val) => updateConfig({ home_temp_unit: val }),
          homeDisabled || cfg.home_show_weather === false,
        ),
      ),
      createRow(
        t("home_cfg.line"),
        t("home_cfg.line_desc"),
        createSwitch(
          cfg.home_show_line !== false,
          (val) => updateConfig({ home_show_line: val }, { rerender: true }),
          homeDisabled,
        ),
      ),
      createRow(
        t("home_cfg.mode"),
        t("home_cfg.mode_desc"),
        createSegmented(
          [
            { value: "mix", label: t("home_cfg.m_mix") },
            { value: "motivate", label: t("home_cfg.m_motivate") },
            { value: "jokes", label: t("home_cfg.m_jokes") },
          ],
          ["motivate", "jokes"].includes(cfg.home_line_mode)
            ? cfg.home_line_mode
            : "mix",
          (val) => updateConfig({ home_line_mode: val }),
          homeDisabled || cfg.home_show_line === false,
        ),
      ),
      createRow(
        t("home_cfg.nav"),
        t("home_cfg.nav_desc"),
        createSwitch(
          cfg.home_show_nav !== false,
          (val) => updateConfig({ home_show_nav: val }),
          homeDisabled,
        ),
      ),
      createRow(
        t("home_cfg.recent"),
        t("home_cfg.recent_desc"),
        createSwitch(
          cfg.home_show_recent !== false,
          (val) => updateConfig({ home_show_recent: val }),
          homeDisabled,
        ),
      ),
    ]),
  );

  return frag;
}
