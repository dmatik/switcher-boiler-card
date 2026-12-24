import { html, LitElement } from "lit";
import { property, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import styles from "./editor.styles";
import { localizeField, type LocalizeKey, withOptional } from "./localize";
import type { HomeAssistant, LovelaceCardConfig } from "./types";
import {
  AUTO_SENSOR_FIELDS,
  DEFAULT_COLD_THRESHOLD,
  DEFAULT_HOT_THRESHOLD,
  DEFAULT_STATE_CONTENT,
  discoverRelatedBoilerSensors,
  getNormalizedTimerValues,
  parseFiniteNumber,
} from "./utils";

const STATE_CONTENT_FIELDS: Array<{
  configKey: string;
  optionKey: LocalizeKey;
}> = [
  { configKey: "shutdown_time", optionKey: "shutdown_time" },
  { configKey: "auto_off", optionKey: "auto_off" },
  { configKey: "current", optionKey: "current" },
  { configKey: "power", optionKey: "power" },
  { configKey: "icon_sensor", optionKey: "temperature" },
];

const ENTITY_SCHEMA = [
  { name: "entity", selector: { entity: { domain: ["switch"] } } },
];

const SENSORS_SCHEMA = [
  {
    name: "shutdown_time",
    selector: { entity: { domain: ["sensor"], device_class: ["timestamp"] } },
  },
  {
    name: "auto_off",
    selector: { entity: { domain: ["sensor"], device_class: ["duration"] } },
  },
  {
    name: "current",
    selector: { entity: { domain: ["sensor"], device_class: ["current"] } },
  },
  {
    name: "power",
    selector: { entity: { domain: ["sensor"], device_class: ["power"] } },
  },
  { name: "icon_sensor", selector: { entity: { domain: ["sensor"] } } },
];

const BUTTONS_SCHEMA = [{ name: "show_buttons", selector: { boolean: {} } }];

function coerceNumberOrDefault(value: unknown, defaultValue: number): number {
  return parseFiniteNumber(value) ?? defaultValue;
}

const fireEvent = (
  node: HTMLElement,
  type: string,
  detail: any,
  options: { bubbles?: boolean; cancelable?: boolean; composed?: boolean } = {}
): CustomEvent => {
  const event = new CustomEvent(type, {
    bubbles: options.bubbles === undefined ? true : options.bubbles,
    cancelable: Boolean(options.cancelable),
    composed: options.composed === undefined ? true : options.composed,
    detail: detail,
  });

  node.dispatchEvent(event);
  return event;
};

export class SwitcherBoilerCardEditor extends LitElement {
  @state() _config: LovelaceCardConfig = {} as LovelaceCardConfig;
  private _contentSchemaCache?: {
    key: string;
    schema: Array<Record<string, any>>;
  };

  @property({ attribute: false }) public hass!: HomeAssistant;

  static styles = styles;

  setConfig(config: LovelaceCardConfig) {
    const validKeys = new Set(this._getPopulatedStateContentKeys(config));
    this._config = {
      ...config,
      // The card renders `short` when the key is absent, so show that in the UI.
      shutdown_time_format: config.shutdown_time_format ?? "short",
      auto_off_time_format: config.auto_off_time_format ?? "short",
      on_state_content: this._normalizeStateContent(
        config.on_state_content,
        validKeys
      ),
      off_state_content: this._normalizeStateContent(
        config.off_state_content,
        validKeys
      ),
      show_buttons: config.show_buttons ?? true,
      cold_threshold: coerceNumberOrDefault(
        config.cold_threshold,
        DEFAULT_COLD_THRESHOLD
      ),
      hot_threshold: coerceNumberOrDefault(
        config.hot_threshold,
        DEFAULT_HOT_THRESHOLD
      ),
      temp_resolution: coerceNumberOrDefault(config.temp_resolution, 1),
      timer_values: getNormalizedTimerValues(config.timer_values),
    };
  }

  private _getPopulatedStateContentKeys(config: LovelaceCardConfig): string[] {
    return [
      DEFAULT_STATE_CONTENT,
      ...STATE_CONTENT_FIELDS.filter(({ configKey }) =>
        Boolean(config[configKey])
      ).map(({ optionKey }) => optionKey),
    ];
  }

  private _normalizeStateContent(
    rawValue: unknown,
    validKeys: Set<string>
  ): string[] {
    const items = Array.isArray(rawValue)
      ? rawValue
      : typeof rawValue === "string" && rawValue
        ? [rawValue]
        : [];
    const filtered = [
      ...new Set(
        items.filter(
          (key): key is string => typeof key === "string" && validKeys.has(key)
        )
      ),
    ];
    return filtered.length > 0 ? filtered : [DEFAULT_STATE_CONTENT];
  }

  _getContentSchema() {
    const cacheKey = JSON.stringify([
      this.hass?.locale?.language ?? "",
      this._config.entity ?? "",
      Boolean(this._config.shutdown_time),
      Boolean(this._config.auto_off),
      Boolean(this._config.current),
      Boolean(this._config.power),
      Boolean(this._config.icon_sensor),
      Boolean(this._config.color_thresholds),
      this._config.cold_threshold ?? DEFAULT_COLD_THRESHOLD,
      this._config.hot_threshold ?? DEFAULT_HOT_THRESHOLD,
    ]);
    if (this._contentSchemaCache?.key === cacheKey) {
      return this._contentSchemaCache.schema;
    }
    const stateContentOptions = [
      {
        value: DEFAULT_STATE_CONTENT,
        label: localizeField(this.hass, DEFAULT_STATE_CONTENT),
      },
      ...STATE_CONTENT_FIELDS.filter(({ configKey }) =>
        Boolean(this._config[configKey])
      ).map(({ optionKey }) => ({
        value: optionKey,
        label: localizeField(this.hass, optionKey),
      })),
    ];

    const stateContentSelector = {
      select: {
        multiple: true,
        reorder: true,
        mode: "dropdown",
        options: stateContentOptions,
      },
    };

    const schema: Array<Record<string, any>> = [
      {
        name: "name",
        selector: { entity_name: {} },
        context: { entity: "entity" },
      },
      {
        name: "icon",
        selector: { icon: {} },
        context: { icon_entity: "entity" },
      },
      {
        name: "color",
        selector: {
          ui_color: {
            default_color: "red",
            include_state: true,
            include_none: false,
          },
        },
      },
      { name: "on_state_content", selector: stateContentSelector },
      { name: "off_state_content", selector: stateContentSelector },
    ];

    if (this._config.shutdown_time) {
      schema.push({
        name: "shutdown_time_format",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              {
                value: "short",
                label: localizeField(this.hass, "short_format_option"),
              },
              { value: "hh:mm:ss", label: "hh:mm:ss" },
            ],
          },
        },
      });
    }

    if (this._config.auto_off) {
      schema.push({
        name: "auto_off_time_format",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              {
                value: "short",
                label: localizeField(this.hass, "short_format_option"),
              },
              { value: "hh:mm", label: "hh:mm" },
              {
                value: "minutes",
                label: localizeField(this.hass, "minutes_format_option"),
              },
            ],
          },
        },
      });
    }

    if (this._config.icon_sensor) {
      schema.push({ name: "color_thresholds", selector: { boolean: {} } });
      if (this._config.color_thresholds) {
        const cold = coerceNumberOrDefault(
          this._config.cold_threshold,
          DEFAULT_COLD_THRESHOLD
        );
        const hot = coerceNumberOrDefault(
          this._config.hot_threshold,
          DEFAULT_HOT_THRESHOLD
        );
        schema.push({
          type: "grid",
          name: "",
          schema: [
            {
              name: "cold_threshold",
              selector: {
                number: {
                  min: 10,
                  max: Math.max(10, Math.min(80, hot - 1)),
                  step: 1,
                  mode: "slider",
                },
              },
            },
            {
              name: "hot_threshold",
              selector: {
                number: {
                  min: Math.min(80, Math.max(10, cold + 1)),
                  max: 80,
                  step: 1,
                  mode: "slider",
                },
              },
            },
          ],
        });
      }
      schema.push({
        name: "temp_resolution",
        selector: { number: { min: 0, max: 2, step: 1, mode: "slider" } },
      });
    }

    this._contentSchemaCache = { key: cacheKey, schema };
    return schema;
  }

  render() {
    if (!this.hass || !this._config) {
      return html``;
    }

    return html`
      <div class="card-config">
        <ha-form
          data-section="entity"
          .hass=${this.hass}
          .data=${this._config}
          .schema=${ENTITY_SCHEMA}
          .computeLabel=${this._computeLabelCallback}
          @value-changed=${this._valueChanged}
        ></ha-form>

        <ha-expansion-panel
          outlined
          data-section="sensors"
          .header=${localizeField(this.hass, "sensors")}
        >
          <ha-icon slot="leading-icon" icon="mdi:gauge"></ha-icon>
          <div class="panel-content">
            <ha-form
              .hass=${this.hass}
              .data=${this._config}
              .schema=${SENSORS_SCHEMA}
              .computeLabel=${this._computeLabelCallback}
              @value-changed=${this._valueChanged}
            ></ha-form>
          </div>
        </ha-expansion-panel>

        <ha-expansion-panel
          outlined
          data-section="content"
          .header=${localizeField(this.hass, "content")}
        >
          <ha-icon slot="leading-icon" icon="mdi:text-short"></ha-icon>
          <div class="panel-content">
            <ha-form
              .hass=${this.hass}
              .data=${this._config}
              .schema=${this._getContentSchema()}
              .computeLabel=${this._computeLabelCallback}
              @value-changed=${this._valueChanged}
            ></ha-form>
            ${this._renderTimerValues()}
            <ha-form
              class="show-buttons-form"
              .hass=${this.hass}
              .data=${this._config}
              .schema=${BUTTONS_SCHEMA}
              .computeLabel=${this._computeLabelCallback}
              @value-changed=${this._valueChanged}
            ></ha-form>
          </div>
        </ha-expansion-panel>
      </div>
    `;
  }

  _renderTimerValues() {
    const timerValues = [
      { value: "15", label: "15" },
      { value: "30", label: "30" },
      { value: "45", label: "45" },
      { value: "60", label: "60" },
      { value: "75", label: "75" },
      { value: "90", label: "90" },
      { value: "105", label: "105" },
      { value: "120", label: "120" },
      { value: "135", label: "135" },
      { value: "150", label: "150" },
    ];

    const selectedValues = this._config.timer_values || [];

    return html`
      <div class="timer-values-label" id="timer-values-label">
        ${withOptional(this.hass, localizeField(this.hass, "timer_values"))}
      </div>
      <div
        class="timer-values"
        role="group"
        aria-labelledby="timer-values-label"
      >
        ${timerValues.map(
          (option) => html`
            <label>
              <input
                type="checkbox"
                value="${option.value}"
                .checked=${live(selectedValues.includes(option.value))}
                @change=${this._onTimerValueChanged}
              />
              ${option.label}
            </label>
          `
        )}
      </div>
    `;
  }

  _onTimerValueChanged(e: Event) {
    const target = e.target as HTMLInputElement | null;
    const value = target?.value;
    const checked = target?.checked ?? false;
    const currentValues: string[] = this._config.timer_values || [];
    const updatedValues = checked
      ? [...currentValues, value]
      : currentValues.filter((v) => v !== value);

    const normalizedValues = getNormalizedTimerValues(
      updatedValues.filter((v): v is string => v !== undefined)
    );

    this._valueChanged(
      new CustomEvent("value-changed", {
        detail: { value: { ...this._config, timer_values: normalizedValues } },
      })
    );
  }

  _valueChanged = (ev: CustomEvent) => {
    const nextConfig = { ...ev.detail.value };
    const nextEntity =
      typeof nextConfig.entity === "string" ? nextConfig.entity.trim() : "";
    const prevEntity =
      typeof this._config?.entity === "string"
        ? this._config.entity.trim()
        : "";

    if (nextEntity && nextEntity !== prevEntity) {
      const discovered = discoverRelatedBoilerSensors(this.hass, nextEntity);
      for (const field of AUTO_SENSOR_FIELDS) {
        const currentValue = nextConfig[field];
        const isEmpty =
          typeof currentValue !== "string" || currentValue.trim() === "";
        if (isEmpty && discovered[field]) {
          nextConfig[field] = discovered[field];
        }
      }
    }

    if (nextConfig.name === undefined) {
      delete nextConfig.name;
    }

    const validKeys = new Set(this._getPopulatedStateContentKeys(nextConfig));

    nextConfig.on_state_content = this._normalizeStateContent(
      nextConfig.on_state_content,
      validKeys
    );
    nextConfig.off_state_content = this._normalizeStateContent(
      nextConfig.off_state_content,
      validKeys
    );

    const prevCold = coerceNumberOrDefault(
      this._config?.cold_threshold,
      DEFAULT_COLD_THRESHOLD
    );
    const prevHot = coerceNumberOrDefault(
      this._config?.hot_threshold,
      DEFAULT_HOT_THRESHOLD
    );
    const nextCold = coerceNumberOrDefault(
      nextConfig.cold_threshold,
      DEFAULT_COLD_THRESHOLD
    );
    const nextHot = coerceNumberOrDefault(
      nextConfig.hot_threshold,
      DEFAULT_HOT_THRESHOLD
    );
    if (nextCold >= nextHot) {
      if (nextCold !== prevCold && nextHot === prevHot) {
        if (nextHot <= 10) {
          nextConfig.cold_threshold = 10;
          nextConfig.hot_threshold = 11;
        } else {
          nextConfig.cold_threshold = Math.max(10, nextHot - 1);
        }
      } else if (nextCold >= 80) {
        nextConfig.cold_threshold = 79;
        nextConfig.hot_threshold = 80;
      } else {
        nextConfig.hot_threshold = Math.min(80, nextCold + 1);
      }
    }

    this._config = { ...nextConfig };
    fireEvent(this, "config-changed", { config: nextConfig });
  };

  _computeLabelCallback = (schema: { name: string }) => {
    const { name } = schema;
    switch (name) {
      case "shutdown_time":
      case "shutdown_time_format":
      case "auto_off":
      case "auto_off_time_format":
      case "current":
      case "power":
      case "on_state_content":
      case "off_state_content":
      case "icon_sensor":
      case "color_thresholds":
      case "temp_resolution":
      case "show_buttons":
        return withOptional(this.hass, localizeField(this.hass, name));
      case "cold_threshold":
      case "hot_threshold":
        return localizeField(this.hass, name);
      case "color": {
        const localized = this.hass.localize(
          "ui.panel.lovelace.editor.card.tile.color"
        );
        return withOptional(this.hass, localized || "Color");
      }
      case "entity":
        return (
          this.hass.localize("ui.panel.lovelace.editor.card.generic.entity") ||
          "Entity"
        );
      default: {
        const localized = this.hass.localize(
          `ui.panel.lovelace.editor.card.generic.${name}`
        );
        return withOptional(this.hass, localized || name);
      }
    }
  };
}
