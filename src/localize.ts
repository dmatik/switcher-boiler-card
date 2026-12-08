import en from "./translations/en.json";
import he from "./translations/he.json";
import ru from "./translations/ru.json";
import type { HomeAssistant } from "./types";

export type LocalizeKey = keyof typeof en;

type SupportedLanguage = "en" | "he" | "ru";

const TRANSLATIONS: Record<SupportedLanguage, Record<LocalizeKey, string>> = {
  en,
  he,
  ru,
};

/**
 * Keys for which local translations are preferred over Home Assistant's
 * built-in translations (e.g. when an integration lacks translations for that
 * language and HA falls back to English).
 */
const PREFER_LOCAL_KEYS: Partial<
  Record<SupportedLanguage, ReadonlySet<LocalizeKey>>
> = {
  he: new Set(["shutdown_time", "auto_off", "current"]),
  ru: new Set(["shutdown_time", "auto_off"]),
};

const HA_LOCALIZE_KEYS: Partial<Record<LocalizeKey, readonly string[]>> = {
  shutdown_time: ["component.switcher_kis.entity.sensor.shutdown_time.name"],
  auto_off: ["component.switcher_kis.entity.sensor.auto_off.name"],
  current: [
    "component.sensor.entity_component.current.name",
    "ui.dialogs.entity_registry.editor.device_classes.sensor.current",
  ],
  power: [
    "component.sensor.entity_component.power.name",
    "ui.dialogs.entity_registry.editor.device_classes.sensor.power",
  ],
  temperature: [
    "component.sensor.entity_component.temperature.name",
    "ui.dialogs.entity_registry.editor.device_classes.sensor.temperature",
  ],
  state: [
    "ui.components.entity.entity-state-content-picker.state",
    "ui.panel.lovelace.editor.card.generic.state",
  ],
  history: ["ui.dialogs.more_info_control.history"],
  settings: ["ui.dialogs.more_info_control.settings"],
  related: ["ui.dialogs.more_info_control.related"],
  info: ["ui.dialogs.more_info_control.info"],
  menu: ["ui.common.menu"],
  turn_on: ["ui.card.common.turn_on"],
  turn_off: ["ui.card.common.turn_off"],
  content: ["ui.panel.lovelace.editor.card.tile.content"],
};

const COMPOSITE_STATE_CONTENT_KEYS: Partial<Record<LocalizeKey, string>> = {
  on_state_content: "component.switch.entity_component._.state.on",
  off_state_content: "component.switch.entity_component._.state.off",
};

function getLanguage(hass?: HomeAssistant): string {
  const lang = hass?.locale?.language || "en";
  return lang.split("-")[0].toLowerCase();
}

function getFallback(key: LocalizeKey, hass?: HomeAssistant): string {
  const lang = getLanguage(hass);
  if (Object.prototype.hasOwnProperty.call(TRANSLATIONS, lang)) {
    return TRANSLATIONS[lang as SupportedLanguage][key];
  }
  return TRANSLATIONS.en[key];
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
  const lang = getLanguage(hass);
  if (
    Object.prototype.hasOwnProperty.call(PREFER_LOCAL_KEYS, lang) &&
    PREFER_LOCAL_KEYS[lang as SupportedLanguage]?.has(key)
  ) {
    return getFallback(key, hass);
  }

  const stateKey = COMPOSITE_STATE_CONTENT_KEYS[key];
  if (stateKey) {
    const stateContent = haLocalize(
      hass,
      "ui.panel.lovelace.editor.card.tile.state_content"
    );
    const stateLabel = haLocalize(hass, stateKey);
    if (stateContent && stateLabel) {
      return `${stateContent} - ${stateLabel}`;
    }
    return getFallback(key, hass);
  }

  const haKeys = HA_LOCALIZE_KEYS[key];
  if (haKeys) {
    for (const haKey of haKeys) {
      const result = haLocalize(hass, haKey);
      if (result) {
        return result;
      }
    }
  }

  return getFallback(key, hass);
}

/**
 * Resolves a localized timer button or aria-label string with `{duration}` substituted.
 */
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
