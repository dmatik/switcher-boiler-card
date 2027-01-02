import type { HassEntity } from "home-assistant-js-websocket";
import type {
  ContentPart,
  EntityNameConfig,
  EntityNameItem,
  HomeAssistant,
  LineContent,
  LovelaceCardConfig,
  SensorKey,
} from "./types";
import { computeDisplayName, DEFAULT_STATE_CONTENT } from "./utils";

export const SENSOR_KEYS: readonly SensorKey[] = [
  "shutdown_time",
  "auto_off",
  "current",
  "power",
  "temperature",
];

function isSensorKey(value: unknown): value is SensorKey {
  return SENSOR_KEYS.includes(value as SensorKey);
}

function isContentPart(part: any): part is ContentPart {
  switch (part?.type) {
    case "name":
      return typeof part.name === "string";
    case "state":
      return true;
    case "sensor":
      return isSensorKey(part.sensor);
    case "text":
      return typeof part.text === "string";
    default:
      return false;
  }
}

/** The valid parts of a line. Tolerates a single part written without a list. */
export function lineParts(content: unknown): ContentPart[] {
  const parts = Array.isArray(content) ? content : [content];
  return parts.filter(isContentPart);
}

/** As in the Tile card, `false`, `""` and `[]` hide a line. */
export function isHiddenLine(content: LineContent | undefined): boolean {
  return (
    content === false ||
    content === "" ||
    (Array.isArray(content) && content.length === 0)
  );
}

function legacyNameToContent(name: unknown): LineContent | undefined {
  if (name === undefined || name === null || name === "") return undefined;
  if (typeof name !== "object") return String(name);

  const items = (Array.isArray(name) ? name : [name]) as Array<
    Record<string, any>
  >;
  // An empty list meant "friendly name", while an empty line is hidden.
  if (items.length === 0) return undefined;
  return items.map((item) =>
    item?.type === "text"
      ? { type: "text", text: item.text }
      : { type: "name", name: item?.type }
  );
}

function legacyStateContentToContent(raw: unknown): ContentPart[] | undefined {
  if (raw === undefined) return undefined;
  const items = Array.isArray(raw) ? raw : [raw];
  const parts: ContentPart[] = [];
  for (const item of items) {
    if (item === DEFAULT_STATE_CONTENT) parts.push({ type: "state" });
    else if (isSensorKey(item)) parts.push({ type: "sensor", sensor: item });
  }
  // The old fields never hid the line: nothing usable meant "state".
  return parts.length > 0 ? parts : [{ type: "state" }];
}

/**
 * Converts `name`, `on_state_content` and `off_state_content` to `primary`,
 * `on_secondary` and `off_secondary`. A new key wins over its old one.
 */
export function migrateCardConfig(
  config: LovelaceCardConfig
): LovelaceCardConfig {
  const { name, on_state_content, off_state_content, ...rest } = config;
  const migrated = rest as LovelaceCardConfig;

  const lines = {
    primary: config.primary ?? legacyNameToContent(name),
    on_secondary:
      config.on_secondary ?? legacyStateContentToContent(on_state_content),
    off_secondary:
      config.off_secondary ?? legacyStateContentToContent(off_state_content),
  };
  for (const [key, value] of Object.entries(lines)) {
    if (value === undefined || value === null) {
      delete migrated[key];
    } else {
      migrated[key] = value;
    }
  }
  return migrated;
}

function isNameLike(part: ContentPart): boolean {
  return part.type === "name" || part.type === "text";
}

function toEntityNameItems(parts: ContentPart[]): EntityNameItem[] {
  return parts.map((part) =>
    part.type === "text"
      ? { type: "text", text: part.text }
      : { type: (part as { name: string }).name }
  );
}

/** Formats a line made only of names and text, as the old `name` did. */
function formatNameLine(
  hass: HomeAssistant,
  stateObj: HassEntity,
  parts: ContentPart[]
): string {
  const items: EntityNameConfig = toEntityNameItems(parts);
  if (typeof hass.formatEntityName !== "function") {
    return computeDisplayName(hass, stateObj, items);
  }
  return (
    hass.formatEntityName(stateObj, items) ||
    parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .filter(Boolean)
      .join(" ")
  );
}

function formatName(
  hass: HomeAssistant,
  stateObj: HassEntity,
  type: string
): string {
  if (typeof hass.formatEntityName === "function") {
    return hass.formatEntityName(stateObj, { type }) || "";
  }
  return type === "entity"
    ? String(stateObj.attributes?.friendly_name ?? "")
    : "";
}

// The separator rules below follow Home Assistant's format_entity_content.ts.
const NO_SPACE_AFTER = "([{«“‘";
const NO_SPACE_BEFORE = ",.:;!?%)]}»”’";
const SIGN_OR_SPACE = /[\p{P}\p{S}\s]/u;

function separatorBetween(previous: ContentPart, next: ContentPart): string {
  const before =
    previous.type === "text" ? (Array.from(previous.text).pop() ?? "") : "";
  const after = next.type === "text" ? (Array.from(next.text)[0] ?? "") : "";

  if (
    (before && NO_SPACE_AFTER.includes(before)) ||
    (after && NO_SPACE_BEFORE.includes(after))
  ) {
    return "";
  }
  if (SIGN_OR_SPACE.test(before) || SIGN_OR_SPACE.test(after)) return " ";
  if (isNameLike(previous) && isNameLike(next)) return " ";
  return " • ";
}

export interface LineSegment {
  separator: string;
  value: string;
}

export interface ResolveLineContext {
  hass: HomeAssistant;
  stateObj: HassEntity;
  /** Value of a `state` or `sensor` part, or null to drop it. */
  formatValue: (part: ContentPart) => string | null;
  /** Parts used when the line is not configured. */
  defaultParts: ContentPart[];
}

/** Resolves a line to the values to display, skipping parts with no value. */
export function resolveLine(
  content: LineContent | undefined,
  { hass, stateObj, formatValue, defaultParts }: ResolveLineContext
): LineSegment[] {
  if (isHiddenLine(content)) return [];
  if (typeof content === "string") {
    return [{ separator: "", value: content }];
  }

  const parts = content === undefined ? defaultParts : lineParts(content);
  if (parts.length === 0) return [];
  if (parts.every(isNameLike)) {
    const value = formatNameLine(hass, stateObj, parts);
    return value ? [{ separator: "", value }] : [];
  }

  const hasDevice = parts.some(
    (part) => part.type === "name" && part.name === "device"
  );
  const resolveValue = (part: ContentPart): string | null => {
    if (part.type === "text") return part.text.trim() ? part.text : null;
    if (part.type !== "name") return formatValue(part);
    const value = formatName(hass, stateObj, part.name);
    const repeatsDevice =
      part.name === "entity" &&
      hasDevice &&
      value === formatName(hass, stateObj, "device");
    return repeatsDevice ? null : value || null;
  };

  const segments: LineSegment[] = [];
  let previous: ContentPart | undefined;
  for (const part of parts) {
    const value = resolveValue(part);
    if (!value) continue;
    segments.push({
      separator: previous ? separatorBetween(previous, part) : "",
      value,
    });
    previous = part;
  }
  return segments;
}

/** The card's name for the dialog title and accessible labels. */
export function computeCardName(
  hass: HomeAssistant,
  stateObj: HassEntity,
  primary: LineContent | undefined
): string {
  if (typeof primary === "string" && primary) return primary;
  const parts = lineParts(primary);
  const name =
    parts.length > 0 && parts.every(isNameLike)
      ? formatNameLine(hass, stateObj, parts)
      : "";
  return name || computeDisplayName(hass, stateObj, undefined);
}

export function partToToken(part: ContentPart): string {
  switch (part.type) {
    case "name":
      return `___name:${part.name}___`;
    case "sensor":
      return `___sensor:${part.sensor}___`;
    case "state":
      return "___state___";
    case "text":
      return part.text;
  }
}

/** Reverse of `partToToken`. Anything else the user typed is free text. */
export function tokenToPart(token: string): ContentPart {
  if (token === "___state___") return { type: "state" };
  const match = /^___(name|sensor):([a-z_]+)___$/.exec(token);
  if (match?.[1] === "name") return { type: "name", name: match[2] };
  if (match && isSensorKey(match[2])) {
    return { type: "sensor", sensor: match[2] };
  }
  return { type: "text", text: token };
}
