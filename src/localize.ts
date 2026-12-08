import type { HomeAssistant } from "./types";

export type LocalizeKey =
  | "shutdown_time"
  | "shutdown_time_format"
  | "auto_off"
  | "auto_off_time_format"
  | "current"
  | "power"
  | "temperature"
  | "state"
  | "on_state_content"
  | "off_state_content"
  | "short_format_option"
  | "minutes_format_option"
  | "icon_sensor"
  | "color_thresholds"
  | "cold_threshold"
  | "hot_threshold"
  | "temp_resolution"
  | "timer_values"
  | "show_buttons"
  | "sensors"
  | "content"
  | "history"
  | "settings"
  | "related"
  | "info"
  | "menu"
  | "turn_on"
  | "turn_off"
  | "turn_on_timer"
  | "timer_label";

const FALLBACKS: Record<string, Record<LocalizeKey, string>> = {
  en: {
    shutdown_time: "Shutdown time",
    shutdown_time_format: "Shutdown time format",
    auto_off: "Auto-off",
    auto_off_time_format: "Auto-off time format",
    current: "Current",
    power: "Power",
    temperature: "Temperature",
    state: "State",
    on_state_content: "State content - On",
    off_state_content: "State content - Off",
    short_format_option: "Short (15 min / 45 sec / 1:05)",
    minutes_format_option: "Minutes (300 min)",
    icon_sensor: "Icon Sensor",
    color_thresholds: "Color Thresholds",
    cold_threshold: "Cold Threshold",
    hot_threshold: "Hot Threshold",
    temp_resolution: "Temperature Resolution",
    timer_values: "Timer Values (Minutes)",
    show_buttons: "Show buttons",
    sensors: "Sensors",
    content: "Content",
    history: "History",
    settings: "Settings",
    related: "Related",
    info: "Info",
    menu: "Menu",
    turn_on: "Turn on",
    turn_off: "Turn off",
    turn_on_timer: "Turn on for {duration}",
    timer_label: "Timer: {duration}",
  },
  he: {
    shutdown_time: "זמן כיבוי",
    shutdown_time_format: "פורמט זמן כיבוי",
    auto_off: "כיבוי אוטומטי",
    auto_off_time_format: "פורמט זמן כיבוי אוטומטי",
    current: "זרם",
    power: "הספק",
    temperature: "טמפרטורה",
    state: "מצב",
    on_state_content: "תוכן המצב - פעיל",
    off_state_content: "תוכן המצב - כבוי",
    short_format_option: "קצר (15 דק׳ / 45 שנ׳ / 1:05)",
    minutes_format_option: "דקות (300 דק׳)",
    icon_sensor: "חיישן אייקון",
    color_thresholds: "ספי צבע",
    cold_threshold: "סף קור",
    hot_threshold: "סף חום",
    temp_resolution: "רזולוציית טמפרטורה",
    timer_values: "ערכי טיימר (דקות)",
    show_buttons: "הצג כפתורים",
    sensors: "חיישנים",
    content: "תוכן",
    history: "היסטוריה",
    settings: "הגדרות",
    related: "קשורים",
    info: "מידע",
    menu: "תפריט",
    turn_on: "הפעל",
    turn_off: "כבה",
    turn_on_timer: "הפעל ל-{duration}",
    timer_label: "טיימר: {duration}",
  },
};

function getLanguage(hass?: HomeAssistant): string {
  const lang = hass?.locale?.language || "en";
  return lang.split("-")[0].toLowerCase();
}

function getFallback(key: LocalizeKey, hass?: HomeAssistant): string {
  const lang = getLanguage(hass);
  return FALLBACKS[lang]?.[key] ?? FALLBACKS.en[key];
}

function haLocalize(hass: HomeAssistant | undefined, key: string): string {
  const result = hass?.localize?.(key);
  return result && result !== key ? result : "";
}

/**
 * Resolves a localized label for a card field or option, preferring Home
 * Assistant's built-in translations and falling back to local translations.
 */
export function localizeField(
  hass: HomeAssistant | undefined,
  key: LocalizeKey
): string {
  switch (key) {
    case "shutdown_time":
      if (getLanguage(hass) === "he") {
        return getFallback("shutdown_time", hass);
      }
      return (
        haLocalize(
          hass,
          "component.switcher_kis.entity.sensor.shutdown_time.name"
        ) || getFallback("shutdown_time", hass)
      );
    case "auto_off":
      if (getLanguage(hass) === "he") {
        return getFallback("auto_off", hass);
      }
      return (
        haLocalize(
          hass,
          "component.switcher_kis.entity.sensor.auto_off.name"
        ) || getFallback("auto_off", hass)
      );
    case "current":
      if (getLanguage(hass) === "he") {
        return getFallback("current", hass);
      }
      return (
        haLocalize(hass, "component.sensor.entity_component.current.name") ||
        haLocalize(
          hass,
          "ui.dialogs.entity_registry.editor.device_classes.sensor.current"
        ) ||
        getFallback("current", hass)
      );
    case "power":
      return (
        haLocalize(hass, "component.sensor.entity_component.power.name") ||
        haLocalize(
          hass,
          "ui.dialogs.entity_registry.editor.device_classes.sensor.power"
        ) ||
        getFallback("power", hass)
      );
    case "temperature":
      return (
        haLocalize(
          hass,
          "component.sensor.entity_component.temperature.name"
        ) ||
        haLocalize(
          hass,
          "ui.dialogs.entity_registry.editor.device_classes.sensor.temperature"
        ) ||
        getFallback("temperature", hass)
      );
    case "state":
      return (
        haLocalize(
          hass,
          "ui.components.entity.entity-state-content-picker.state"
        ) ||
        haLocalize(hass, "ui.panel.lovelace.editor.card.generic.state") ||
        getFallback("state", hass)
      );
    case "on_state_content": {
      const stateContent = haLocalize(
        hass,
        "ui.panel.lovelace.editor.card.tile.state_content"
      );
      const onLabel = haLocalize(
        hass,
        "component.switch.entity_component._.state.on"
      );
      if (stateContent && onLabel) {
        return `${stateContent} - ${onLabel}`;
      }
      return getFallback("on_state_content", hass);
    }
    case "off_state_content": {
      const stateContent = haLocalize(
        hass,
        "ui.panel.lovelace.editor.card.tile.state_content"
      );
      const offLabel = haLocalize(
        hass,
        "component.switch.entity_component._.state.off"
      );
      if (stateContent && offLabel) {
        return `${stateContent} - ${offLabel}`;
      }
      return getFallback("off_state_content", hass);
    }
    case "history":
      return (
        haLocalize(hass, "ui.dialogs.more_info_control.history") ||
        getFallback("history", hass)
      );
    case "settings":
      return (
        haLocalize(hass, "ui.dialogs.more_info_control.settings") ||
        getFallback("settings", hass)
      );
    case "related":
      return (
        haLocalize(hass, "ui.dialogs.more_info_control.related") ||
        getFallback("related", hass)
      );
    case "info":
      return (
        haLocalize(hass, "ui.dialogs.more_info_control.info") ||
        getFallback("info", hass)
      );
    case "menu":
      return (
        haLocalize(hass, "ui.common.menu") ||
        getFallback("menu", hass)
      );
    case "turn_on":
      return (
        haLocalize(hass, "ui.card.common.turn_on") ||
        getFallback("turn_on", hass)
      );
    case "turn_off":
      return (
        haLocalize(hass, "ui.card.common.turn_off") ||
        getFallback("turn_off", hass)
      );
    case "content":
      return (
        haLocalize(hass, "ui.panel.lovelace.editor.card.tile.content") ||
        getFallback("content", hass)
      );
    case "sensors":
    case "shutdown_time_format":
    case "auto_off_time_format":
    case "short_format_option":
    case "minutes_format_option":
    case "icon_sensor":
    case "color_thresholds":
    case "cold_threshold":
    case "hot_threshold":
    case "temp_resolution":
    case "timer_values":
    case "show_buttons":
    case "turn_on_timer":
    case "timer_label":
      return getFallback(key, hass);
  }
}

export function localizeTimerAction(
  hass: HomeAssistant | undefined,
  key: "turn_on_timer" | "timer_label",
  duration: string
): string {
  return getFallback(key, hass).replace("{duration}", duration);
}

/**
 * Appends the localized "(Optional)" suffix to a field label.
 */
export function withOptional(
  hass: HomeAssistant | undefined,
  label: string
): string {
  const optional = haLocalize(
    hass,
    "ui.panel.lovelace.editor.card.config.optional"
  );
  return `${label} (${optional || "Optional"})`;
}
