import type { HassEntityStates } from "home-assistant-js-websocket";

export interface HomeAssistant {
  states: HassEntityStates;
  locale?: {
    language: string;
    [key: string]: any;
  };
  localize: (key: string, ...args: any[]) => string;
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
