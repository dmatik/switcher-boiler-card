import type { HassEntity } from "home-assistant-js-websocket";
import type {
  EntityNameConfig,
  EntityRegistryDisplayEntry,
  HomeAssistant,
  LovelaceCardConfig,
} from "./types";

/** Safe own-property lookup on `hass.states` to ignore Object.prototype keys. */
export function getEntityState(
  hass: HomeAssistant | undefined,
  entityId: string | undefined
): HassEntity | undefined {
  if (!entityId || !hass?.states) return undefined;
  if (!Object.prototype.hasOwnProperty.call(hass.states, entityId)) {
    return undefined;
  }
  return hass.states[entityId];
}

/**
 * Resolves the card title from the `name` config, mirroring Lovelace's
 * composed-name handling: custom string, composed parts via
 * `hass.formatEntityName`, falling back to the entity's friendly name.
 */
export function computeDisplayName(
  hass: HomeAssistant | undefined,
  stateObj: HassEntity | undefined,
  name: EntityNameConfig | undefined
): string {
  const friendlyName =
    (stateObj?.attributes?.friendly_name as string | undefined) ||
    "Unknown Entity";

  if (name === undefined || name === null || name === "") {
    return friendlyName;
  }
  if (typeof name === "string") {
    return name;
  }
  if (typeof name !== "object") {
    return String(name);
  }

  const items = Array.isArray(name) ? name : [name];
  if (items.length === 0) {
    return friendlyName;
  }

  if (stateObj && typeof hass?.formatEntityName === "function") {
    const formatted = hass.formatEntityName(stateObj, name);
    if (formatted) {
      return formatted;
    }
  }

  const textParts = items
    .filter((item): item is { type: "text"; text: string } => item.type === "text")
    .map((item) => item.text)
    .filter(Boolean);
  return textParts.length > 0 ? textParts.join(" ") : friendlyName;
}

export const DEFAULT_TIMER_VALUES = ["15", "30", "45", "60"];
export const DEFAULT_STATE_CONTENT = "state";
export const DEFAULT_COLD_THRESHOLD = 20;
export const DEFAULT_HOT_THRESHOLD = 50;
export const COLD_THRESHOLD_COLOR = "var(--blue-color, #2196f3)";

export function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function resolveThreshold(value: unknown, fallback: number): number {
  return parseFiniteNumber(value) ?? fallback;
}

export function computeThresholdColor(
  value: number,
  coldThreshold: number = DEFAULT_COLD_THRESHOLD,
  hotThreshold: number = DEFAULT_HOT_THRESHOLD
): string {
  const cold = resolveThreshold(coldThreshold, DEFAULT_COLD_THRESHOLD);
  const hot = resolveThreshold(hotThreshold, DEFAULT_HOT_THRESHOLD);
  if (value <= cold) {
    return COLD_THRESHOLD_COLOR;
  }
  if (value <= hot) {
    return "var(--orange-color, #ff6f22)";
  }
  return "var(--red-color, #f44336)";
}

export const AUTO_SENSOR_FIELDS = [
  "shutdown_time",
  "auto_off",
  "current",
  "power",
] as const;

export type AutoSensorField = (typeof AUTO_SENSOR_FIELDS)[number];

const SWITCHER_PLATFORM = "switcher_kis";

const SENSOR_FIELD_MATCHERS: ReadonlyArray<{
  field: AutoSensorField;
  deviceClass: string;
  preferredKeys: readonly string[];
}> = [
  {
    field: "shutdown_time",
    deviceClass: "timestamp",
    preferredKeys: ["shutdown_time"],
  },
  {
    field: "auto_off",
    deviceClass: "duration",
    preferredKeys: ["auto_off"],
  },
  {
    field: "current",
    deviceClass: "current",
    preferredKeys: ["electric_current", "current"],
  },
  {
    field: "power",
    deviceClass: "power",
    preferredKeys: ["power_consumption", "power"],
  },
];

function pickSensorCandidate(
  candidates: EntityRegistryDisplayEntry[],
  preferredKeys: readonly string[]
): EntityRegistryDisplayEntry {
  const byTranslationKey = candidates.find(
    (entry) =>
      entry.translation_key && preferredKeys.includes(entry.translation_key)
  );
  if (byTranslationKey) return byTranslationKey;

  const byEntitySuffix = candidates.find((entry) =>
    preferredKeys.some((key) => entry.entity_id.endsWith(`_${key}`))
  );
  return byEntitySuffix ?? candidates[0];
}

/**
 * Discovers enabled sibling `switcher_kis` sensors on the same device as
 * `switchEntityId` for the four boiler sensor fields (`shutdown_time`,
 * `auto_off`, `current`, `power`). Leaves `icon_sensor` untouched.
 */
export function discoverRelatedBoilerSensors(
  hass: HomeAssistant | undefined,
  switchEntityId: string
): Partial<Record<AutoSensorField, string>> {
  if (!hass?.entities || !switchEntityId) {
    return {};
  }

  const switchEntry = hass.entities[switchEntityId];
  if (
    !switchEntry ||
    switchEntry.platform !== SWITCHER_PLATFORM ||
    !switchEntry.device_id
  ) {
    return {};
  }

  const deviceId = switchEntry.device_id;
  const siblingSensors = Object.values(hass.entities).filter(
    (entry) =>
      entry.entity_id.startsWith("sensor.") &&
      entry.device_id === deviceId &&
      entry.platform === SWITCHER_PLATFORM &&
      !entry.disabled_by &&
      Boolean(getEntityState(hass, entry.entity_id))
  );

  const discovered: Partial<Record<AutoSensorField, string>> = {};
  for (const { field, deviceClass, preferredKeys } of SENSOR_FIELD_MATCHERS) {
    const candidates = siblingSensors.filter(
      (entry) =>
        getEntityState(hass, entry.entity_id)?.attributes?.device_class ===
        deviceClass
    );
    if (candidates.length === 0) continue;

    discovered[field] = pickSensorCandidate(candidates, preferredKeys).entity_id;
  }

  return discovered;
}

export function remainingSeconds(state: string, now: number): number | null {
  if (
    typeof state !== "string" ||
    !state ||
    state === "unknown" ||
    state === "unavailable"
  ) {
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

export function formatHHMM(remaining: number | null): string {
  if (remaining === null) return "00:00";
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  return [hours, minutes]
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
  const stateObj = getEntityState(hass, config.shutdown_time);
  if (!stateObj) return "";
  if (stateObj.attributes?.device_class === "timestamp") {
    const remaining = remainingSeconds(stateObj.state, now);
    return config.shutdown_time_format === "hh:mm:ss"
      ? formatDigital(remaining)
      : formatShort(remaining, hass);
  }
  if (
    typeof stateObj.state !== "string" ||
    stateObj.state === "unknown" ||
    stateObj.state === "unavailable"
  ) {
    return "";
  }
  return stateObj.state;
}

function durationToSeconds(value: number, unit?: string): number {
  switch (unit) {
    case "d":
      return value * 86400;
    case "h":
      return value * 3600;
    case "s":
      return value;
    case "ms":
      return value / 1000;
    case "min":
    default:
      return value * 60;
  }
}

export function formatAutoOff(
  hass: HomeAssistant,
  entityId?: string,
  format?: string
): string | null {
  const stateObj = getEntityState(hass, entityId);
  if (
    !stateObj ||
    typeof stateObj.state !== "string" ||
    stateObj.state === "unknown" ||
    stateObj.state === "unavailable" ||
    stateObj.state.trim() === ""
  ) {
    return null;
  }
  const numericValue = Number(stateObj.state);
  if (!Number.isFinite(numericValue)) return null;
  const seconds = Math.max(
    0,
    Math.round(
      durationToSeconds(numericValue, stateObj.attributes?.unit_of_measurement)
    )
  );
  if (format === "hh:mm") {
    return formatHHMM(seconds);
  }
  if (format === "minutes") {
    return formatUnit(Math.round(seconds / 60), "minute", hass);
  }
  return formatShort(seconds, hass);
}

export function trimTrailingDecimalZeros(value: string): string {
  if (typeof value !== "string") return "";
  return value.replace(
    /([.,]\d*?[1-9])0+(?=\s|$|[^\d.,])|([.,])0{1,2}(?=\s|$|[^\d.,])/g,
    "$1"
  );
}

export function formatSensorReading(
  hass: HomeAssistant,
  entityId?: string
): string | null {
  const stateObj = getEntityState(hass, entityId);
  if (
    !stateObj ||
    typeof stateObj.state !== "string" ||
    stateObj.state === "unknown" ||
    stateObj.state === "unavailable" ||
    stateObj.state.trim() === ""
  ) {
    return null;
  }
  const unit = stateObj.attributes?.unit_of_measurement ?? "";
  const formattedState = Number.isFinite(Number(stateObj.state))
    ? String(Number(stateObj.state))
    : stateObj.state;
  return `${formattedState}${unit}`;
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
  if (/^[a-z0-9-]+$/i.test(configuredColor)) {
    return `var(--${configuredColor}-color)`;
  }
  if (
    /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(
      configuredColor
    ) ||
    /^(rgb|hsl)a?\(\s*[0-9.%\s,/-]+\)$/i.test(configuredColor) ||
    /^var\(\s*--[a-z0-9-]+\s*\)$/i.test(configuredColor)
  ) {
    return configuredColor;
  }
  return "var(--red-color, #f44336)";
}

export function isValidTimerMinutes(value: unknown): boolean {
  if (typeof value !== "number" && typeof value !== "string") return false;
  const str = String(value).trim();
  if (!str) return false;
  const num = Number(str);
  return Number.isInteger(num) && num >= 1 && num <= 150;
}

export function getNormalizedTimerValues(
  timerValues?: Array<string | number>
): string[] {
  const source = Array.isArray(timerValues) ? timerValues : DEFAULT_TIMER_VALUES;
  const normalized = [
    ...new Set(
      source
        .filter((value) => isValidTimerMinutes(value))
        .map((value) => Number(String(value).trim()))
        .sort((a, b) => a - b)
        .map(String)
    ),
  ];
  return normalized.length > 0 ? normalized : [...DEFAULT_TIMER_VALUES];
}

const pendingByCallService = new WeakMap<
  HomeAssistant["callService"],
  Map<string, symbol>
>();

const SERVICE_LOCK_TIMEOUT_MS = 10_000;

export function callBoilerServiceOnce(
  hass: HomeAssistant,
  domain: string,
  service: string,
  serviceData: Record<string, unknown>
): void {
  const entityId =
    typeof serviceData.entity_id === "string"
      ? serviceData.entity_id
      : `${domain}.${service}`;
  let pending = pendingByCallService.get(hass.callService);
  if (!pending) {
    pending = new Map<string, symbol>();
    pendingByCallService.set(hass.callService, pending);
  }
  if (pending.has(entityId)) return;
  const result = hass.callService(domain, service, serviceData) as unknown;
  if (result && typeof (result as Promise<unknown>).then === "function") {
    const token = Symbol(entityId);
    pending.set(entityId, token);
    const release = () => {
      if (pending.get(entityId) === token) {
        pending.delete(entityId);
      }
    };
    const timeoutId = setTimeout(release, SERVICE_LOCK_TIMEOUT_MS);
    const clear = () => {
      clearTimeout(timeoutId);
      release();
    };
    (result as Promise<unknown>).then(clear, clear);
  }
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
