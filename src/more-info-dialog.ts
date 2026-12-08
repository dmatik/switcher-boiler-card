import { html, LitElement, nothing, TemplateResult } from "lit";
import { property } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import type { HassEntity } from "home-assistant-js-websocket";
import { localizeField, localizeTimerAction, type LocalizeKey } from "./localize";
import styles from "./more-info-dialog.styles";
import type { HomeAssistant, LovelaceCardConfig } from "./types";
import {
  COLD_THRESHOLD_COLOR,
  computeThresholdColor,
  computeTileColor,
  DEFAULT_COLD_THRESHOLD,
  DEFAULT_HOT_THRESHOLD,
  formatAutoOff,
  formatSensorReading,
  formatShutdownTime,
  formatUnit,
  isValidTimerMinutes,
  trimTrailingDecimalZeros,
} from "./utils";

type MoreInfoView = "info" | "history" | "settings" | "related";

interface PopulatedSensor {
  configKey: string;
  entityId: string;
  stateObj: HassEntity;
  label: string;
  value: string;
}

interface TemperatureDisplay {
  numericValue: number;
  formattedValue: string;
  unit: string;
  ariaLabel: string;
}

const SENSOR_FIELDS: Array<{ configKey: string; labelKey: LocalizeKey }> = [
  { configKey: "shutdown_time", labelKey: "shutdown_time" },
  { configKey: "auto_off", labelKey: "auto_off" },
  { configKey: "power", labelKey: "power" },
  { configKey: "current", labelKey: "current" },
];

export class SwitcherBoilerMoreInfoDialog extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ attribute: false }) config!: LovelaceCardConfig;
  @property({ type: Boolean }) open = false;
  @property({ type: String }) timerValue = "15";
  @property({ type: Number }) now: number = Date.now();

  private _pendingServices = new Set<string>();

  static styles = styles;

  render() {
    if (!this.open || !this.hass || !this.config) {
      return nothing;
    }

    const entityId = this.config.entity;
    const entityState = this.hass.states[entityId];
    if (!entityState) {
      return nothing;
    }

    const friendlyName =
      entityState.attributes?.friendly_name || "Unknown Entity";
    const displayName = this.config.name || friendlyName || "Boiler";
    const isOn = entityState.state === "on";
    const tileColor = computeTileColor(isOn, this.config.color);
    const dialogStyle = tileColor ? { "--tile-color": tileColor } : {};

    const body = this._renderBody(entityState, isOn);
    const headerActions = this._renderHeaderActions(entityId);

    // HA 2026.3+ provides ha-adaptive-dialog; fall back to ha-dialog on HA 2026.2.
    if (customElements.get("ha-adaptive-dialog")) {
      return html`
        <ha-adaptive-dialog
          .hass=${this.hass}
          .open=${this.open}
          .headerTitle=${displayName}
          .flexContent=${true}
          .allowModeChange=${true}
          style=${styleMap(dialogStyle)}
          @closed=${this._handleClosed}
        >
          ${headerActions} ${body}
        </ha-adaptive-dialog>
      `;
    }

    return html`
      <ha-dialog
        .hass=${this.hass}
        .open=${this.open}
        .headerTitle=${displayName}
        style=${styleMap(dialogStyle)}
        @closed=${this._handleClosed}
      >
        ${headerActions} ${body}
      </ha-dialog>
    `;
  }

  private _renderHeaderActions(entityId: string): TemplateResult {
    const showSettings = this.hass.user?.is_admin !== false;
    const historyLabel = localizeField(this.hass, "history");
    const settingsLabel = localizeField(this.hass, "settings");
    const menuLabel = localizeField(this.hass, "menu");
    const relatedLabel = localizeField(this.hass, "related");
    const infoLabel = localizeField(this.hass, "info");

    return html`
      <ha-icon-button
        slot="headerActionItems"
        .label=${historyLabel}
        @click=${() => this._requestNativeMoreInfo(entityId, "history")}
      >
        <ha-icon icon="mdi:chart-box-outline"></ha-icon>
      </ha-icon-button>
      ${showSettings
        ? html`
            <ha-icon-button
              slot="headerActionItems"
              .label=${settingsLabel}
              @click=${() => this._requestNativeMoreInfo(entityId, "settings")}
            >
              <ha-icon icon="mdi:cog-outline"></ha-icon>
            </ha-icon-button>
          `
        : nothing}
      <ha-dropdown
        slot="headerActionItems"
        placement="bottom-end"
        @wa-select=${this._handleMenuSelect}
      >
        <ha-icon-button slot="trigger" .label=${menuLabel}>
          <ha-icon icon="mdi:dots-vertical"></ha-icon>
        </ha-icon-button>
        <ha-dropdown-item value="related">${relatedLabel}</ha-dropdown-item>
        <ha-dropdown-item value="info">${infoLabel}</ha-dropdown-item>
      </ha-dropdown>
    `;
  }

  private _renderBody(entityState: HassEntity, isOn: boolean): TemplateResult {
    const isUnavailable =
      entityState.state === "unavailable" || entityState.state === "unknown";
    const stateLabel = isUnavailable
      ? this.hass.formatEntityState?.(entityState) ||
        this.hass.localize(`state.default.${entityState.state}`) ||
        entityState.state
      : this.hass.formatEntityState?.(entityState) ||
        this.hass.localize(
          isOn
            ? "component.switch.entity_component._.state.on"
            : "component.switch.entity_component._.state.off"
        ) ||
        (isOn ? "On" : "Off");

    const tempDisplay = this._getTemperatureDisplay();
    const coldThreshold = this.config.cold_threshold ?? DEFAULT_COLD_THRESHOLD;
    const hotThreshold = this.config.hot_threshold ?? DEFAULT_HOT_THRESHOLD;
    const waterColor = tempDisplay
      ? computeThresholdColor(
          tempDisplay.numericValue,
          coldThreshold,
          hotThreshold
        )
      : COLD_THRESHOLD_COLOR;
    const isHeating = isOn && !isUnavailable;
    const timerDurationLabel = formatUnit(
      Number(this.timerValue),
      "minute",
      this.hass
    );
    const sensors = this._getPopulatedSensors();

    return html`
      <div class="dialog-content">
        <div class="state-header">
          <p class="state-value">${stateLabel}</p>
          <p class="state-last-changed">
            <ha-relative-time
              .hass=${this.hass}
              .datetime=${entityState.last_changed}
            ></ha-relative-time>
          </p>
        </div>

        <div
          class="boiler-visual"
          style=${styleMap({ "--boiler-water-color": waterColor })}
        >
          <div class="boiler-frame">
            <div class="boiler-tank">
              <svg
                class="boiler-svg"
                viewBox="18 0 164 230"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  class="boiler-water-back"
                  d="M0 36 Q 50 24 100 36 T 200 36 L 200 230 L 0 230 Z"
                />
                <path
                  class="boiler-water"
                  d="M0 42 Q 50 54 100 42 T 200 42 L 200 230 L 0 230 Z"
                />
                <g class=${classMap({ "boiler-heater": true, heating: isHeating })}>
                  <path
                    class="boiler-heater-shadow"
                    d="M 91 230 L 91 206 C 91 196 83 194 83 186 C 83 177 92 175 100 175 C 108 175 117 177 117 186 C 117 194 109 196 109 206 L 109 230"
                    fill="none"
                    stroke-width="8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <path
                    class="boiler-heater-coil"
                    d="M 91 230 L 91 206 C 91 196 83 194 83 186 C 83 177 92 175 100 175 C 108 175 117 177 117 186 C 117 194 109 196 109 206 L 109 230"
                    fill="none"
                    stroke-width="5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <rect
                    class="boiler-heater-base"
                    x="82"
                    y="223"
                    width="36"
                    height="7"
                    rx="2.5"
                  />
                </g>
              </svg>
              ${tempDisplay
                ? html`
                    <button
                      type="button"
                      class="boiler-temp-button"
                      aria-label=${tempDisplay.ariaLabel}
                      @click=${() =>
                        this._requestNativeMoreInfo(this.config.icon_sensor)}
                    >
                      <span class="boiler-temp-value"
                        >${tempDisplay.formattedValue}</span
                      ><span class="boiler-temp-unit">${tempDisplay.unit}</span>
                    </button>
                  `
                : nothing}
            </div>
          </div>
        </div>

        ${sensors.length > 0
          ? html`
              <ul class="sensors-grid" data-count=${sensors.length}>
                ${sensors.map(
                  (sensor) => html`
                    <li class="sensor-chip-item">
                      <button
                        type="button"
                        class="sensor-chip"
                        @click=${() =>
                          this._requestNativeMoreInfo(sensor.entityId)}
                      >
                        <ha-state-icon
                          class="sensor-chip-icon"
                          .hass=${this.hass}
                          .stateObj=${sensor.stateObj}
                        ></ha-state-icon>
                        <span class="sensor-chip-info">
                          <span class="sensor-chip-label">${sensor.label}</span>
                          <span class="sensor-chip-value">${sensor.value}</span>
                        </span>
                      </button>
                    </li>
                  `
                )}
              </ul>
            `
          : nothing}

        <div class="controls-section">
          <ha-control-button-group>
            <ha-control-button
              class=${classMap({ power: true, active: isOn })}
              .label=${localizeField(this.hass, isOn ? "turn_off" : "turn_on")}
              .disabled=${isUnavailable}
              @click=${this._toggleBoiler}
            >
              <ha-icon icon="mdi:power"></ha-icon>
            </ha-control-button>
            <ha-control-button
              .label=${localizeTimerAction(
                this.hass,
                "turn_on_timer",
                timerDurationLabel
              )}
              .disabled=${isUnavailable}
              @click=${this._turnOnBoilerWithTimer}
            >
              <ha-icon icon="mdi:timer-outline"></ha-icon>
            </ha-control-button>
            <ha-control-button
              class="timer-value"
              .label=${localizeTimerAction(
                this.hass,
                "timer_label",
                timerDurationLabel
              )}
              .disabled=${isUnavailable}
              @click=${this._cycleTimerValue}
            ><span class="timer-value-text">${this.timerValue}</span></ha-control-button>
          </ha-control-button-group>
        </div>
      </div>
    `;
  }

  private _getTemperatureDisplay(): TemperatureDisplay | null {
    const entityId = this.config.icon_sensor;
    if (!entityId) return null;
    const stateObj = this.hass.states[entityId];
    if (
      !stateObj ||
      stateObj.state === "unknown" ||
      stateObj.state === "unavailable" ||
      stateObj.state.trim() === ""
    ) {
      return null;
    }
    const numericValue = Number(stateObj.state);
    if (!Number.isFinite(numericValue)) {
      return null;
    }

    const tempResolution = this.config.temp_resolution ?? 1;
    const formattedValue =
      tempResolution === 0
        ? Math.round(numericValue).toString()
        : numericValue.toFixed(tempResolution);
    const unit = stateObj.attributes?.unit_of_measurement || "°";
    const ariaLabel =
      stateObj.attributes?.friendly_name ||
      localizeField(this.hass, "temperature");

    return {
      numericValue,
      formattedValue,
      unit,
      ariaLabel,
    };
  }

  private _getPopulatedSensors(): PopulatedSensor[] {
    const result: PopulatedSensor[] = [];

    for (const { configKey, labelKey } of SENSOR_FIELDS) {
      const entityId = this.config[configKey];
      if (!entityId) continue;

      const stateObj = this.hass.states[entityId];
      if (!stateObj) continue;

      const label = localizeField(this.hass, labelKey);
      const value = this._formatSensorValue(configKey, entityId, stateObj);

      result.push({ configKey, entityId, stateObj, label, value });
    }

    return result;
  }

  private _formatSensorValue(
    configKey: string,
    entityId: string,
    stateObj: HassEntity
  ): string {
    if (configKey === "shutdown_time") {
      return formatShutdownTime(this.hass, this.config, this.now) || stateObj.state;
    }
    if (configKey === "auto_off") {
      return (
        formatAutoOff(this.hass, entityId, this.config.auto_off_time_format) ||
        this.hass.formatEntityState?.(stateObj) ||
        stateObj.state
      );
    }
    if (configKey === "current") {
      const formatted =
        this.hass.formatEntityState?.(stateObj) ||
        formatSensorReading(this.hass, entityId) ||
        stateObj.state;
      return trimTrailingDecimalZeros(formatted);
    }
    return (
      this.hass.formatEntityState?.(stateObj) ||
      formatSensorReading(this.hass, entityId) ||
      stateObj.state
    );
  }

  private _handleClosed(): void {
    this.dispatchEvent(
      new CustomEvent("switcher-dialog-closed", {
        bubbles: true,
        composed: true,
      })
    );
  }

  private _handleMenuSelect(
    event: CustomEvent<{ item?: { value?: string } }>
  ): void {
    const view = event.detail?.item?.value as MoreInfoView | undefined;
    if (!view || !this.config?.entity) return;
    this._requestNativeMoreInfo(this.config.entity, view);
  }

  private _requestNativeMoreInfo(entityId: string, view?: MoreInfoView): void {
    if (!entityId) return;
    this.dispatchEvent(
      new CustomEvent("open-native-more-info", {
        bubbles: true,
        composed: true,
        detail: view ? { entityId, view } : { entityId },
      })
    );
  }

  private _isEntityUnavailable(): boolean {
    const state = this.hass?.states?.[this.config.entity]?.state;
    return state === "unavailable" || state === "unknown";
  }

  private _callBoilerService(
    domain: string,
    service: string,
    serviceData: Record<string, unknown>
  ): void {
    const key = `${domain}.${service}`;
    if (this._pendingServices.has(key)) return;
    const result = this.hass.callService(domain, service, serviceData) as unknown;
    if (result && typeof (result as Promise<unknown>).then === "function") {
      this._pendingServices.add(key);
      const clear = () => {
        this._pendingServices.delete(key);
      };
      (result as Promise<unknown>).then(clear, clear);
    }
  }

  private _toggleBoiler(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();
    if (this._isEntityUnavailable()) return;
    this._callBoilerService("homeassistant", "toggle", {
      entity_id: this.config.entity,
    });
  }

  private _turnOnBoilerWithTimer(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();
    if (this._isEntityUnavailable() || !isValidTimerMinutes(this.timerValue)) {
      return;
    }
    this._callBoilerService("switcher_kis", "turn_on_with_timer", {
      entity_id: this.config.entity,
      timer_minutes: this.timerValue,
    });
  }

  private _cycleTimerValue(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();
    this.dispatchEvent(
      new CustomEvent("timer-value-cycle", { bubbles: true, composed: true })
    );
  }
}
