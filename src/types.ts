import type { HassEntityStates } from "home-assistant-js-websocket";

export interface EntityRegistryDisplayEntry {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  translation_key?: string;
  disabled_by?: string | null;
}

export interface HomeAssistant {
  states: HassEntityStates;
  entities?: Record<string, EntityRegistryDisplayEntry>;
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
