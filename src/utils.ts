import type { HomeAssistant, LovelaceCardConfig } from "./types";

export const DEFAULT_TIMER_VALUES = ["15", "30", "45", "60"];

export function remainingSeconds(state: string, now: number): number | null {
  if (!state || state === "unknown" || state === "unavailable") {
    return null;
  }
  const timestamp = Date.parse(state);
  if (isNaN(timestamp)) {
    return null;
  }
  return Math.max(0, Math.floor(timestamp / 1000 - now / 1000));
}

export function formatDigital(remaining: number | null): string {
  if (remaining === null) return "00:00:00";
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;
  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

// Localized short unit ("15 min", "45 sec"), following the Home Assistant
// locale so the label reads correctly in any language.
export function formatUnit(
  value: number,
  unit: "minute" | "second",
  hass?: HomeAssistant
): string {
  const language = hass?.locale?.language || navigator.language;
  try {
    // "unit" style and short unit display are newer than this repo's TS lib.
    const options = {
      style: "unit",
      unit,
      unitDisplay: "short",
    } as unknown as Intl.NumberFormatOptions;
    return new Intl.NumberFormat(language, options).format(value);
  } catch {
    return `${value} ${unit === "minute" ? "min" : "sec"}`;
  }
}

// Compact representation: "1:05" over an hour, "15 min" under an hour
// (rounded up), "45 sec" in the final minute, "--" when expired or unknown.
export function formatShort(
  remaining: number | null,
  hass?: HomeAssistant
): string {
  if (remaining === null || remaining <= 0) return "--";
  if (remaining >= 3600) {
    const hours = Math.floor(remaining / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    return `${hours}:${String(minutes).padStart(2, "0")}`;
  }
  if (remaining >= 60) {
    const minutes = Math.ceil(remaining / 60);
    return minutes >= 60 ? "1:00" : formatUnit(minutes, "minute", hass);
  }
  return formatUnit(remaining, "second", hass);
}

export function formatShutdownTime(
  hass: HomeAssistant,
  config: LovelaceCardConfig,
  now: number
): string {
  const entityId = config.shutdown_time;
  const stateObj = entityId ? hass?.states?.[entityId] : undefined;
  if (!stateObj) return "";
  if (stateObj.attributes?.device_class === "timestamp") {
    const remaining = remainingSeconds(stateObj.state, now);
    return config.shutdown_time_format === "hh:mm:ss"
      ? formatDigital(remaining)
      : formatShort(remaining, hass);
  }
  return stateObj.state;
}

export function formatAutoOff(
  hass: HomeAssistant,
  entityId?: string
): string | null {
  if (!entityId) return null;
  const stateObj = hass?.states?.[entityId];
  if (
    !stateObj ||
    stateObj.state === "unknown" ||
    stateObj.state === "unavailable"
  ) {
    return null;
  }
  const numericValue = Number(stateObj.state);
  if (Number.isNaN(numericValue)) return null;
  return formatUnit(numericValue, "minute", hass);
}

export function formatSensorReading(
  hass: HomeAssistant,
  entityId?: string
): string | null {
  if (!entityId) return null;
  const stateObj = hass?.states?.[entityId];
  if (
    !stateObj ||
    stateObj.state === "unknown" ||
    stateObj.state === "unavailable"
  ) {
    return null;
  }
  const unit = stateObj.attributes?.unit_of_measurement ?? "";
  return `${stateObj.state}${unit}`;
}

export function computeTileColor(
  isOn: boolean,
  configuredColor?: string
): string | undefined {
  if (!isOn) {
    return undefined;
  }

  if (!configuredColor) {
    return "var(--red-color, #f44336)";
  }
  if (configuredColor === "state") {
    return "var(--state-switch-on-color, var(--state-switch-active-color, var(--state-active-color)))";
  }
  if (/^(#|rgb\(|hsl\(|var\()/.test(configuredColor)) {
    return configuredColor;
  }
  return `var(--${configuredColor}-color)`;
}

export function getNormalizedTimerValues(
  timerValues?: Array<string | number>
): string[] {
  return [
    ...new Set(
      (timerValues || DEFAULT_TIMER_VALUES)
        .map(Number)
        .filter((value) => value >= 1 && value <= 150)
        .sort((a, b) => a - b)
        .map(String)
    ),
  ];
}

export function getNextTimerValue(
  currentValue: string,
  timerValues?: Array<string | number>
): string {
  const normalized = getNormalizedTimerValues(timerValues);
  if (normalized.length === 0) {
    return DEFAULT_TIMER_VALUES[0];
  }
  const currentIndex = normalized.indexOf(currentValue);
  return currentIndex === -1
    ? normalized[0]
    : normalized[(currentIndex + 1) % normalized.length];
}
