import type {
  HassEntity,
  HassEntityStates,
} from "home-assistant-js-websocket";

export interface EntityRegistryDisplayEntry {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  translation_key?: string;
  disabled_by?: string | null;
}

/** One part of a composed entity name, as produced by HA's entity_name selector. */
export type EntityNameItem =
  | { type: string }
  | { type: "text"; text: string };

/** Card `name`: a custom string, one composed part, or a list of parts. */
export type EntityNameConfig = string | EntityNameItem | EntityNameItem[];

export type SensorKey =
  | "shutdown_time"
  | "auto_off"
  | "current"
  | "power"
  | "temperature";

/** One part of a card line: Home Assistant's part format, plus `sensor`. */
export type ContentPart =
  | { type: "name"; name: string }
  | { type: "state" }
  | { type: "sensor"; sensor: SensorKey }
  | { type: "text"; text: string };

/** Card line: literal text, a list of parts, or `false` to hide it. */
export type LineContent = false | string | ContentPart[];

export interface HomeAssistant {
  states: HassEntityStates;
  entities?: Record<string, EntityRegistryDisplayEntry>;
  formatEntityName?: (
    stateObj: HassEntity,
    name?: EntityNameConfig,
    options?: { separator?: string }
  ) => string;
  locale?: {
    language: string;
    [key: string]: any;
  };
  themes?: {
    darkMode?: boolean;
    [key: string]: any;
  };
  user?: {
    is_admin?: boolean;
    [key: string]: any;
  };
  localize: (key: string, ...args: any[]) => string;
  formatEntityState?: (stateObj: any, state?: string) => string;
  callService: (
    domain: string,
    service: string,
    serviceData?: Record<string, any>
  ) => Promise<void>;
}

export interface LovelaceCardConfig {
  type: string;
  [key: string]: any;
}
