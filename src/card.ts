import { html, LitElement, nothing, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import styles from "./card.styles";
import type { HomeAssistant, LovelaceCardConfig } from "./types";
import {
  areTileElementsLoaded,
  ensureTileElementsLoaded,
} from "./ha-tile-loader";

export class SwitcherBoilerCard extends LitElement {
  @state() timerValue: string;

  @state() private _now: number = Date.now();

  @state() private _elementsLoaded: boolean = areTileElementsLoaded();

  private _tickInterval?: number;

  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ attribute: false }) config!: LovelaceCardConfig;
  @property({ attribute: false }) layout?: string;

  static styles = styles;

  constructor() {
    super();
    this.timerValue = "15";
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._syncTickTimer();
    if (!this._elementsLoaded) {
      ensureTileElementsLoaded().then(() => {
        this._elementsLoaded = true;
      });
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stopTickTimer();
  }

  protected updated(): void {
    this._syncTickTimer();
  }

  private _isTimestampShutdownTime(): boolean {
    const entityId = this.config?.shutdown_time;
    if (!entityId) return false;
    const stateObj = this.hass?.states?.[entityId];
    return stateObj?.attributes?.device_class === "timestamp";
  }

  private _syncTickTimer(): void {
    if (this._isTimestampShutdownTime()) {
      this._startTickTimer();
    } else {
      this._stopTickTimer();
    }
  }

  private _startTickTimer(): void {
    if (this._tickInterval !== undefined) return;
    this._tickInterval = window.setInterval(() => {
      this._now = Date.now();
    }, 1000);
  }

  private _stopTickTimer(): void {
    if (this._tickInterval !== undefined) {
      window.clearInterval(this._tickInterval);
      this._tickInterval = undefined;
    }
  }

  private _shutdownTimeDisplay(): string {
    const entityId = this.config.shutdown_time;
    const stateObj = this.hass.states[entityId];
    if (!stateObj) return "";
    if (stateObj.attributes?.device_class === "timestamp") {
      const remaining = this._remainingSeconds(stateObj.state, this._now);
      return this.config.shutdown_time_format === "hh:mm:ss"
        ? this._formatDigital(remaining)
        : this._formatShort(remaining);
    }
    return stateObj.state;
  }

  private _remainingSeconds(state: string, now: number): number | null {
    if (!state || state === "unknown" || state === "unavailable") {
      return null;
    }
    const timestamp = Date.parse(state);
    if (isNaN(timestamp)) {
      return null;
    }
    return Math.max(0, Math.floor(timestamp / 1000 - now / 1000));
  }

  private _formatDigital(remaining: number | null): string {
    if (remaining === null) return "00:00:00";
    const hours = Math.floor(remaining / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    const seconds = remaining % 60;
    return [hours, minutes, seconds]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
  }

  // Compact representation: "1:05" over an hour, "15 min" under an hour
  // (rounded up), "45 sec" in the final minute, "--" when expired or unknown.
  private _formatShort(remaining: number | null): string {
    if (remaining === null || remaining <= 0) return "--";
    if (remaining >= 3600) {
      const hours = Math.floor(remaining / 3600);
      const minutes = Math.floor((remaining % 3600) / 60);
      return `${hours}:${String(minutes).padStart(2, "0")}`;
    }
    if (remaining >= 60) {
      const minutes = Math.ceil(remaining / 60);
      return minutes >= 60 ? "1:00" : this._formatUnit(minutes, "minute");
    }
    return this._formatUnit(remaining, "second");
  }

  // Localized short unit ("15 min", "45 sec"), following the Home Assistant
  // locale so the label reads correctly in any language.
  private _formatUnit(value: number, unit: "minute" | "second"): string {
    const language = this.hass?.locale?.language || navigator.language;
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

  private _computeTileColor(isOn: boolean): string | undefined {
    if (!isOn) {
      return undefined;
    }

    const configuredColor = this.config.color as string | undefined;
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

  private _computeThresholdColor(
    value: number,
    coldThreshold: number,
    hotThreshold: number
  ): string {
    if (value <= coldThreshold) {
      return "var(--blue-color, #2196f3)";
    }
    if (value <= hotThreshold) {
      return "var(--orange-color, #ff6f22)";
    }
    return "var(--red-color, #f44336)";
  }

  private _formatAutoOff(entityId?: string): string | null {
    if (!entityId) return null;
    const stateObj = this.hass?.states?.[entityId];
    if (
      !stateObj ||
      stateObj.state === "unknown" ||
      stateObj.state === "unavailable"
    ) {
      return null;
    }
    const numericValue = Number(stateObj.state);
    if (Number.isNaN(numericValue)) return null;
    return this._formatUnit(numericValue, "minute");
  }

  private _formatSensorReading(entityId?: string): string | null {
    if (!entityId) return null;
    const stateObj = this.hass?.states?.[entityId];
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

  private _formatStateContentItem(key: string): string | null {
    switch (key) {
      case "shutdown_time":
        return this.config.shutdown_time
          ? this._shutdownTimeDisplay() || null
          : null;
      case "auto_off":
        return this._formatAutoOff(this.config.auto_off);
      case "current":
        return this._formatSensorReading(this.config.current);
      case "power":
        return this._formatSensorReading(this.config.power);
      case "temperature":
        return this._formatSensorReading(this.config.icon_sensor);
      default:
        return null;
    }
  }

  private _buildDisplayState(isOn: boolean): string {
    const items: string[] = isOn
      ? this.config.on_state_content || []
      : this.config.off_state_content || [];

    const parts = items
      .map((item) => this._formatStateContentItem(item))
      .filter((value): value is string => Boolean(value));

    if (parts.length === 0) {
      parts.push(
        this.hass.localize(
          isOn
            ? "component.switch.entity_component._.state.on"
            : "component.switch.entity_component._.state.off"
        ) || (isOn ? "on" : "off")
      );
    }

    return parts.join(" • ");
  }

  static getConfigElement() {
    return document.createElement("switcher-boiler-card-editor");
  }

  static getStubConfig() {
    return {
      type: "custom:switcher-boiler-card",
      name: "Boiler",
      entity: "",
      icon: "",
      shutdown_time: "",
      shutdown_time_format: "short",
      auto_off: "",
      current: "",
      power: "",
      icon_sensor: "",
      on_state_content: [],
      off_state_content: [],
      color_thresholds: false,
      cold_threshold: 20,
      hot_threshold: 50,
      temp_resolution: 1,
    };
  }

  setConfig(config: LovelaceCardConfig) {
    if (!config.entity) {
      throw new Error("You need to define an entity");
    }
    this.config = config;
    this.timerValue = this.config.timer_values
      ? this.config.timer_values[0]
      : "15";

    const coldThreshold: number = this.config.cold_threshold;
    const hotThreshold: number = this.config.hot_threshold;
    if (hotThreshold <= coldThreshold) {
      throw new Error("Cold Threshold must be lower then Hot Threshold");
    }

    // Validate temp_resolution
    let tempResolution = this.config.temp_resolution;
    if (
      tempResolution != undefined &&
      tempResolution != null &&
      tempResolution != ""
    ) {
      tempResolution = Number(tempResolution);
      if (isNaN(tempResolution) || ![0, 1, 2].includes(tempResolution)) {
        throw new Error(
          "Temperature Resolution must be a number and only 0, 1, or 2"
        );
      }
    }
  }

  render() {
    if (!this.config || !this.hass || !this._elementsLoaded) {
      return nothing;
    }

    const { name, icon, entity } = this.config;
    const entityState = this.hass.states[entity];
    if (!entityState) {
      return html`
        <hui-warning>Entity not found: ${entity}</hui-warning>
      `;
    }

    const useColorThresholds: boolean = this.config.color_thresholds === true;
    const coldThreshold: number = this.config.cold_threshold || 20;
    const hotThreshold: number = this.config.hot_threshold || 50;
    const tempResolution: number = this.config.temp_resolution ?? 1;

    const friendlyName =
      entityState.attributes?.friendly_name || "Unknown Entity";
    const displayName = name || friendlyName || "Boiler";
    const isOn = entityState.state === "on";
    const displayIcon = icon || entityState.attributes?.icon || "mdi:waves";

    const iconSensorValue = parseFloat(
      this.hass.states[this.config.icon_sensor]?.state
    );
    const isIconSensor = Boolean(
      this.config.icon_sensor &&
        this.hass.states[this.config.icon_sensor] &&
        !isNaN(iconSensorValue)
    );

    const tileColor = this._computeTileColor(isOn);
    const cardStyle = tileColor ? { "--tile-color": tileColor } : {};
    const iconStyle =
      useColorThresholds && isIconSensor
        ? {
            "--tile-icon-color": this._computeThresholdColor(
              iconSensorValue,
              coldThreshold,
              hotThreshold
            ),
          }
        : {};

    const resolutionClass =
      tempResolution === 0
        ? "resolution-0"
        : tempResolution === 2
          ? "resolution-2"
          : "resolution-1";

    const displayState = this._buildDisplayState(isOn);
    const fixedInfoHeight =
      this.layout === "grid" && this.config.grid_options?.rows !== "auto";

    return html`
      <ha-card
        style=${styleMap(cardStyle)}
        class=${classMap({ active: isOn })}
        role="group"
        aria-labelledby="name"
      >
        <ha-tile-container
          .featurePosition=${"bottom"}
          .fixedInfoHeight=${fixedInfoHeight}
          .interactive=${true}
          @action=${this._handleCardAction}
        >
          <ha-tile-icon
            slot="icon"
            .interactive=${true}
            .accessibleLabel=${displayName}
            style=${styleMap(iconStyle)}
            @action=${this._handleIconAction}
          >
            ${isIconSensor
              ? this._renderIconSensor(
                  resolutionClass,
                  iconSensorValue,
                  tempResolution
                )
              : html`
                  <ha-state-icon
                    slot="icon"
                    .hass=${this.hass}
                    .stateObj=${entityState}
                    .icon=${displayIcon}
                  ></ha-state-icon>
                `}
          </ha-tile-icon>

          <ha-tile-info slot="info">
            <span slot="primary" class="primary" id="name">${displayName}</span>
            <span slot="secondary" id="state">${displayState}</span>
          </ha-tile-info>

          <ha-control-button-group slot="features">
            <ha-control-button
              class=${classMap({ power: true, active: isOn })}
              .label=${isOn ? "Turn off" : "Turn on"}
              @click=${this._toggleBoiler}
            >
              <ha-icon icon="mdi:power"></ha-icon>
            </ha-control-button>
            <ha-control-button
              .label=${`Turn on for ${this.timerValue} min`}
              @click=${this._turnOnBoilerWithTimer}
            >
              <ha-icon icon="mdi:timer-outline"></ha-icon>
            </ha-control-button>
            <ha-control-button
              class="timer-value"
              .label=${`Timer: ${this.timerValue} min`}
              @click=${this._cycleTimerValue}
            ><span class="timer-value-text">${this.timerValue}</span></ha-control-button>
          </ha-control-button-group>
        </ha-tile-container>
      </ha-card>
    `;
  }

  private _renderIconSensor(
    resolutionClass: string,
    iconSensorValue: number,
    tempResolution: number
  ): TemplateResult {
    const displayValue =
      tempResolution === 0
        ? Math.round(iconSensorValue).toString()
        : iconSensorValue.toFixed(tempResolution);

    return html`<span slot="icon" class="icon-sensor ${resolutionClass}">${displayValue}°</span>`;
  }

  private _handleCardAction(event: CustomEvent<{ action?: string }>): void {
    if (event.detail?.action && event.detail.action !== "tap") return;
    this._showMoreInfo(event, this.config.entity);
  }

  private _handleIconAction(event: CustomEvent<{ action?: string }>): void {
    event.stopPropagation();
    if (event.detail?.action && event.detail.action !== "tap") return;
    this._showMoreInfo(event, this.config.icon_sensor || this.config.entity);
  }

  private _toggleBoiler(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();

    this.hass.callService("homeassistant", "toggle", {
      entity_id: this.config.entity,
    });
  }

  private _turnOnBoilerWithTimer(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();

    this.hass.callService("switcher_kis", "turn_on_with_timer", {
      entity_id: this.config.entity,
      timer_minutes: this.timerValue,
    });
  }

  private _cycleTimerValue(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();

    // Create a unique, sorted array, filter values, and convert back to strings
    const timerValues: string[] = [
      ...new Set(
        (
          (this.config.timer_values as string[] | number[]) || [
            "15",
            "30",
            "45",
            "60",
          ]
        )
          .map(Number) // Convert all values to numbers
          .filter((value) => value >= 1 && value <= 150) // Keep only values in the range of 1 and 150
          .sort((a, b) => a - b) // Sort numerically
          .map(String) // Convert back to strings
      ),
    ];
    const currentIndex = timerValues.indexOf(this.timerValue);

    // Fallback to the first value if currentValue is not in the array
    this.timerValue =
      currentIndex === -1
        ? timerValues[0]
        : timerValues[(currentIndex + 1) % timerValues.length];
  }

  private _showMoreInfo(event: Event, entityId: string): void {
    event.stopPropagation();
    event.preventDefault();

    if (!entityId) return;

    const moreInfoEvent = new CustomEvent("hass-more-info", {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: { entityId },
    });

    this.dispatchEvent(moreInfoEvent);
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return {
      columns: 6,
      rows: 2,
      min_columns: 6,
      min_rows: 2,
    };
  }
}
