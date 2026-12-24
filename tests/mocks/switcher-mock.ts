import { vi } from "vitest";
import type { HassEntity, HassEntityStates } from "home-assistant-js-websocket";
import type {
  EntityRegistryDisplayEntry,
  HomeAssistant,
  LovelaceCardConfig,
} from "../../src/types";

export const DEFAULT_ENTITY_ID = "switch.switcher_boiler";
export const DEFAULT_SHUTDOWN_TIME_ENTITY =
  "sensor.switcher_boiler_shutdown_time";
export const DEFAULT_AUTO_OFF_ENTITY = "sensor.switcher_boiler_auto_off";
export const DEFAULT_POWER_ENTITY = "sensor.switcher_boiler_power_consumption";
export const DEFAULT_CURRENT_ENTITY = "sensor.switcher_boiler_electric_current";
export const DEFAULT_TEMP_ENTITY = "sensor.boiler_temperature";

const NOW_ISO = "2026-01-01T12:00:00.000Z";

export function makeEntity(
  entityId: string,
  state: string,
  attributes: Record<string, unknown> = {}
): HassEntity {
  return {
    entity_id: entityId,
    state,
    attributes,
    last_changed: NOW_ISO,
    last_updated: NOW_ISO,
    context: { id: "mock-ctx", parent_id: null, user_id: null },
  };
}

export function createMockStates(
  overrides: Record<string, HassEntity | undefined> = {}
): HassEntityStates {
  const defaults: HassEntityStates = {
    [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "off", {
      friendly_name: "Switcher Boiler",
      icon: "mdi:water-boiler",
    }),
    [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
      DEFAULT_SHUTDOWN_TIME_ENTITY,
      "00:00:00",
      {
        friendly_name: "Shutdown Time",
      }
    ),
    [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "300", {
      friendly_name: "Auto-off",
      device_class: "duration",
      unit_of_measurement: "min",
    }),
    [DEFAULT_POWER_ENTITY]: makeEntity(DEFAULT_POWER_ENTITY, "0", {
      friendly_name: "Power Consumption",
      device_class: "power",
      unit_of_measurement: "W",
    }),
    [DEFAULT_CURRENT_ENTITY]: makeEntity(DEFAULT_CURRENT_ENTITY, "0", {
      friendly_name: "Electric Current",
      device_class: "current",
      unit_of_measurement: "A",
    }),
    [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "42.5", {
      friendly_name: "Boiler Temperature",
      unit_of_measurement: "°C",
      device_class: "temperature",
    }),
  };

  const merged: HassEntityStates = { ...defaults };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete merged[key];
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

const LOCALIZATIONS: Record<string, string> = {
  "component.switch.entity_component._.state.on": "On",
  "component.switch.entity_component._.state.off": "Off",
  "component.sensor.entity_component.current.name": "Current",
  "component.sensor.entity_component.power.name": "Power",
  "component.sensor.entity_component.temperature.name": "Temperature",
  "ui.panel.lovelace.editor.card.tile.color": "Color",
  "ui.panel.lovelace.editor.card.tile.content": "Content",
  "ui.panel.lovelace.editor.card.tile.state_content": "State content",
  "ui.panel.lovelace.editor.card.config.optional": "Optional",
  "ui.panel.lovelace.editor.card.generic.entity": "Entity",
  "ui.panel.lovelace.editor.card.generic.name": "Name",
  "ui.panel.lovelace.editor.card.generic.icon": "Icon",
  "ui.panel.lovelace.editor.card.generic.state": "State",
  "ui.dialogs.more_info_control.history": "History",
  "ui.dialogs.more_info_control.settings": "Settings",
  "ui.dialogs.more_info_control.related": "Related",
  "ui.dialogs.more_info_control.info": "Info",
  "ui.common.menu": "Menu",
};

export interface MockHassOptions {
  states?: Record<string, HassEntity | undefined>;
  entities?: Record<string, EntityRegistryDisplayEntry>;
  language?: string;
  themes?: HomeAssistant["themes"];
  localize?: (key: string, ...args: unknown[]) => string;
  callService?: HomeAssistant["callService"];
  formatEntityName?: HomeAssistant["formatEntityName"];
}

export function createMockHass(options: MockHassOptions = {}): HomeAssistant {
  return {
    states: createMockStates(options.states),
    entities: options.entities,
    locale: {
      language: options.language ?? "en",
    },
    themes: options.themes,
    localize:
      options.localize ??
      ((key: string) => LOCALIZATIONS[key] ?? ""),
    callService:
      options.callService ?? vi.fn().mockResolvedValue(undefined),
    formatEntityName: options.formatEntityName,
  };
}

export function createMockConfig(
  overrides: Partial<LovelaceCardConfig> = {}
): LovelaceCardConfig {
  return {
    type: "custom:switcher-boiler-card",
    entity: DEFAULT_ENTITY_ID,
    name: "Boiler",
    ...overrides,
  };
}

const STUB_HA_TAGS = [
  "ha-card",
  "ha-tile-container",
  "ha-tile-icon",
  "ha-tile-info",
  "ha-control-button-group",
  "ha-control-button",
  "ha-state-icon",
  "ha-icon",
  "ha-form",
  "ha-expansion-panel",
  "hui-warning",
  "ha-dialog",
  "ha-icon-button",
  "ha-dropdown",
  "ha-dropdown-item",
  "ha-relative-time",
] as const;

export function registerStubHaElements(): void {
  for (const tag of STUB_HA_TAGS) {
    if (!customElements.get(tag)) {
      customElements.define(
        tag,
        class extends HTMLElement {
          [key: string]: any;
        }
      );
    }
  }
}
