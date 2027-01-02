import { html, LitElement } from "lit";
import { property, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import styles from "./editor.styles";
import { localizeField, type LocalizeKey, withOptional } from "./localize";
import {
  isHiddenLine,
  lineParts,
  migrateCardConfig,
  partToToken,
  tokenToPart,
} from "./entity-content";
import type {
  HomeAssistant,
  LineContent,
  LovelaceCardConfig,
  SensorKey,
} from "./types";
import {
  AUTO_SENSOR_FIELDS,
  DEFAULT_COLD_THRESHOLD,
  DEFAULT_HOT_THRESHOLD,
  DEFAULT_STATE_CONTENT,
  discoverRelatedBoilerSensors,
  getEntityState,
  getNormalizedTimerValues,
  parseFiniteNumber,
} from "./utils";

const SENSOR_OPTIONS: Array<{
  configKey: string;
  sensor: SensorKey & LocalizeKey;
}> = [
  { configKey: "shutdown_time", sensor: "shutdown_time" },
  { configKey: "auto_off", sensor: "auto_off" },
  { configKey: "current", sensor: "current" },
  { configKey: "power", sensor: "power" },
  { configKey: "icon_sensor", sensor: "temperature" },
];

const NAME_TYPES = ["entity", "device", "area", "floor"];

const LINE_KEYS = ["primary", "on_secondary", "off_secondary"] as const;
type LineKey = (typeof LINE_KEYS)[number];

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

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
  private _linesSchemaCache?: {
    key: string;
    schema: Array<Record<string, any>>;
  };
  private _contentSchemaCache?: {
    key: string;
    schema: Array<Record<string, any>>;
  };

  @property({ attribute: false }) public hass!: HomeAssistant;

  static styles = styles;

  setConfig(config: LovelaceCardConfig) {
    this._config = {
      ...migrateCardConfig(config),
      // The card renders `short` when the key is absent, so show that in the UI.
      shutdown_time_format: config.shutdown_time_format ?? "short",
      auto_off_time_format: config.auto_off_time_format ?? "short",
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

  private _defaultTokens(key: LineKey): string[] {
    if (key !== "primary") return [partToToken({ type: "state" })];

    // Mirrors the friendly name, which is the device and entity names combined.
    const entity = partToToken({ type: "name", name: "entity" });
    const stateObj = getEntityState(this.hass, this._config.entity);
    const format = this.hass?.formatEntityName?.bind(this.hass);
    if (!stateObj || !format) return [entity];
    const deviceName = format(stateObj, { type: "device" });
    const entityName = format(stateObj, { type: "entity" });
    return deviceName && entityName && deviceName !== entityName
      ? [partToToken({ type: "name", name: "device" }), entity]
      : [entity];
  }

  // The chips picker handles strings only, so lines are edited as tokens.
  private _lineTokens(key: LineKey): string[] {
    const content: LineContent | undefined = this._config[key];
    if (content === undefined) return this._defaultTokens(key);
    if (isHiddenLine(content)) return [];
    if (typeof content === "string") return [content];
    return lineParts(content).map(partToToken);
  }

  private _formData(): LovelaceCardConfig {
    const data: LovelaceCardConfig = { ...this._config };
    for (const key of LINE_KEYS) {
      data[key] = this._lineTokens(key);
    }
    return data;
  }

  private _lineOptions(usedTokens: string[]) {
    const usedParts = usedTokens.map(tokenToPart);
    const names = [...NAME_TYPES];
    if (
      usedParts.some((p) => p.type === "name" && p.name === "parent_device")
    ) {
      names.push("parent_device");
    }
    const sensors = SENSOR_OPTIONS.filter(
      ({ configKey, sensor }) =>
        Boolean(this._config[configKey]) ||
        usedParts.some((p) => p.type === "sensor" && p.sensor === sensor)
    );

    return [
      ...names.map((name) => ({
        value: partToToken({ type: "name", name }),
        label: localizeField(this.hass, `name_${name}` as LocalizeKey),
      })),
      {
        value: partToToken({ type: "state" }),
        label: localizeField(this.hass, DEFAULT_STATE_CONTENT),
      },
      ...sensors.map(({ sensor }) => ({
        value: partToToken({ type: "sensor", sensor }),
        label: localizeField(this.hass, sensor),
      })),
    ];
  }

  _getLinesSchema() {
    const usedTokens = LINE_KEYS.reduce<string[]>(
      (tokens, key) => tokens.concat(this._lineTokens(key)),
      []
    );
    const cacheKey = JSON.stringify([
      this.hass?.locale?.language ?? "",
      this._config.entity ?? "",
      ...SENSOR_OPTIONS.map(({ configKey }) => Boolean(this._config[configKey])),
      usedTokens,
    ]);
    if (this._linesSchemaCache?.key === cacheKey) {
      return this._linesSchemaCache.schema;
    }
    const lineSelector = {
      select: {
        multiple: true,
        reorder: true,
        custom_value: true,
        mode: "dropdown",
        options: this._lineOptions(usedTokens),
      },
    };
    const schema = LINE_KEYS.map((name) => ({ name, selector: lineSelector }));
    this._linesSchemaCache = { key: cacheKey, schema };
    return schema;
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
    const schema: Array<Record<string, any>> = [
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

    const data = this._formData();

    return html`
      <div class="card-config">
        <ha-form
          data-section="entity"
          .hass=${this.hass}
          .data=${data}
          .schema=${ENTITY_SCHEMA}
          .computeLabel=${this._computeLabelCallback}
          @value-changed=${this._valueChanged}
        ></ha-form>

        <ha-form
          data-section="lines"
          .hass=${this.hass}
          .data=${data}
          .schema=${this._getLinesSchema()}
          .computeLabel=${this._computeLabelCallback}
          .computeHelper=${this._computeHelperCallback}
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
              .data=${data}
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
              .data=${data}
              .schema=${this._getContentSchema()}
              .computeLabel=${this._computeLabelCallback}
              @value-changed=${this._valueChanged}
            ></ha-form>
            ${this._renderTimerValues()}
            <ha-form
              class="show-buttons-form"
              .hass=${this.hass}
              .data=${data}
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
        detail: {
          value: { ...this._formData(), timer_values: normalizedValues },
        },
      })
    );
  }

  // Turns the edited tokens back into parts. A line that was not touched keeps
  // its stored value, so other edits never rewrite it.
  private _applyLines(nextConfig: LovelaceCardConfig): void {
    const cleared: string[] = SENSOR_OPTIONS.filter(
      ({ configKey }) => this._config[configKey] && !nextConfig[configKey]
    ).map(({ sensor }) => partToToken({ type: "sensor", sensor }));

    for (const key of LINE_KEYS) {
      const previous = this._lineTokens(key);
      const edited: unknown = nextConfig[key];
      const tokens = isStringList(edited) ? edited : previous;
      const kept = tokens.filter((token) => !cleared.includes(token));
      const unchanged =
        kept.length === previous.length &&
        kept.every((token, index) => token === previous[index]);

      let value: LineContent | undefined = this._config[key];
      if (!unchanged) {
        // A line emptied by removing a sensor goes back to its default.
        const emptiedByCleanup = kept.length === 0 && tokens.length > 0;
        value = emptiedByCleanup ? undefined : kept.map(tokenToPart);
      }

      if (value === undefined) {
        delete nextConfig[key];
      } else {
        nextConfig[key] = value;
      }
    }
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

    this._applyLines(nextConfig);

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

  _computeHelperCallback = (schema: { name: string }) =>
    (LINE_KEYS as readonly string[]).includes(schema.name)
      ? localizeField(this.hass, "content_helper")
      : undefined;

  _computeLabelCallback = (schema: { name: string }) => {
    const { name } = schema;
    switch (name) {
      case "shutdown_time":
      case "shutdown_time_format":
      case "auto_off":
      case "auto_off_time_format":
      case "current":
      case "power":
      case "primary":
      case "on_secondary":
      case "off_secondary":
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
