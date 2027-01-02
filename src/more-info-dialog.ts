import {
  html,
  LitElement,
  nothing,
  type PropertyValues,
  svg,
  TemplateResult,
} from "lit";
import { property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import type { HassEntity } from "home-assistant-js-websocket";
import { localizeField, localizeTimerAction, type LocalizeKey } from "./localize";
import styles from "./more-info-dialog.styles";
import type { HomeAssistant, LovelaceCardConfig } from "./types";
import {
  callBoilerServiceOnce,
  COLD_THRESHOLD_COLOR,
  computeThresholdColor,
  computeTileColor,
  DEFAULT_COLD_THRESHOLD,
  DEFAULT_HOT_THRESHOLD,
  formatAutoOff,
  formatSensorReading,
  formatShutdownTime,
  formatUnit,
  getEntityState,
  isValidTimerMinutes,
  trimTrailingDecimalZeros,
} from "./utils";
import { computeCardName, migrateCardConfig } from "./entity-content";

type MoreInfoView = "info" | "history" | "settings" | "related";

interface BubbleSpec {
  cx: number;
  cy: number;
  r: number;
  delay: number;
  duration: number;
  drift: number;
  rise: number;
}

const BUBBLE_BURST_DURATION_MS = 2300;

const HEATER_COIL_PATH =
  "M 79 224 L 79 172 A 7 7 0 0 1 93 172 L 93 211 A 7 7 0 0 0 107 211 L 107 172 A 7 7 0 0 1 121 172 L 121 224";

const BOILER_BUBBLES: readonly BubbleSpec[] = [
  { cx: 84, cy: 204, r: 3.2, delay: 0, duration: 1550, drift: -6, rise: -125 },
  { cx: 112, cy: 196, r: 2.5, delay: 110, duration: 1450, drift: 7, rise: -130 },
  { cx: 96, cy: 186, r: 3.8, delay: 180, duration: 1700, drift: -4, rise: -128 },
  { cx: 120, cy: 208, r: 2.2, delay: 280, duration: 1500, drift: 5, rise: -140 },
  { cx: 88, cy: 176, r: 2.8, delay: 360, duration: 1650, drift: 6, rise: -118 },
  { cx: 105, cy: 212, r: 3.4, delay: 440, duration: 1750, drift: -7, rise: -145 },
  { cx: 79, cy: 190, r: 2.4, delay: 560, duration: 1550, drift: 4, rise: -124 },
  { cx: 114, cy: 172, r: 3.0, delay: 650, duration: 1600, drift: -5, rise: -115 },
];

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

  @state() private _bubbling = false;

  private _wasHeating: boolean | null = null;
  private _bubbleTimer?: number;

  static styles = styles;

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stopBubbling();
    this._wasHeating = null;
  }

  protected willUpdate(_changedProperties: PropertyValues): void {
    super.willUpdate(_changedProperties);

    if (!this.open || !this.hass || !this.config) {
      this._wasHeating = null;
      this._stopBubbling();
      return;
    }

    const entityState = getEntityState(this.hass, this.config.entity);
    if (!entityState) {
      this._wasHeating = null;
      this._stopBubbling();
      return;
    }

    const isUnavailable =
      entityState.state === "unavailable" || entityState.state === "unknown";
    const isHeating = entityState.state === "on" && !isUnavailable;

    if (this._wasHeating === null) {
      this._wasHeating = isHeating;
      return;
    }

    if (!this._wasHeating && isHeating) {
      this._startBubbling();
    } else if (this._wasHeating && !isHeating) {
      this._stopBubbling();
    }

    this._wasHeating = isHeating;
  }

  private _clearBubbleTimer(): void {
    if (this._bubbleTimer !== undefined) {
      window.clearTimeout(this._bubbleTimer);
      this._bubbleTimer = undefined;
    }
  }

  private _startBubbling(): void {
    this._clearBubbleTimer();
    this._bubbling = true;
    this._bubbleTimer = window.setTimeout(() => {
      this._bubbling = false;
      this._bubbleTimer = undefined;
    }, BUBBLE_BURST_DURATION_MS);
  }

  private _stopBubbling(): void {
    this._clearBubbleTimer();
    if (this._bubbling) {
      this._bubbling = false;
    }
  }

  render() {
    if (!this.open || !this.hass || !this.config) {
      return nothing;
    }

    const entityId = this.config.entity;
    const entityState = getEntityState(this.hass, entityId);
    if (!entityState) {
      return nothing;
    }

    const displayName =
      computeCardName(
        this.hass,
        entityState,
        migrateCardConfig(this.config).primary
      ) || "Boiler";
    const isUnavailable =
      entityState.state === "unavailable" || entityState.state === "unknown";
    const isOn = !isUnavailable && entityState.state === "on";
    const tileColor = isUnavailable
      ? "var(--state-unavailable-color)"
      : computeTileColor(isOn, this.config.color);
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
    const thresholdColor = tempDisplay
      ? computeThresholdColor(
          tempDisplay.numericValue,
          coldThreshold,
          hotThreshold
        )
      : COLD_THRESHOLD_COLOR;
    const accentColor =
      !isUnavailable && thresholdColor !== COLD_THRESHOLD_COLOR
        ? thresholdColor
        : undefined;
    const isHeating = isOn && !isUnavailable;
    const isDarkTheme = Boolean(this.hass.themes?.darkMode);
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
          class=${[
            "boiler-visual",
            isUnavailable ? "unavailable" : "",
            isDarkTheme ? "dark-theme" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style=${styleMap({
            "--boiler-water-color": isUnavailable
              ? "var(--state-unavailable-color, #9e9e9e)"
              : COLD_THRESHOLD_COLOR,
            ...(accentColor ? { "--boiler-accent-color": accentColor } : {}),
          })}
        >
          <div class="boiler-frame">
            <div class="boiler-tank">
              ${accentColor
                ? html`<div class="boiler-top-accent" aria-hidden="true"></div>`
                : nothing}
              <svg
                class="boiler-svg"
                viewBox="18 0 164 230"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <clipPath id="boiler-water-clip">
                    <path
                      d="M0 42 Q 50 54 100 42 T 200 42 L 200 230 L 0 230 Z"
                    />
                  </clipPath>
                  <filter
                    id="boiler-heater-glow"
                    x="30"
                    y="130"
                    width="140"
                    height="120"
                    filterUnits="userSpaceOnUse"
                  >
                    <feGaussianBlur stdDeviation="5.5" result="blur" />
                    <feComponentTransfer in="blur">
                      <feFuncA type="linear" slope="1.15" />
                    </feComponentTransfer>
                  </filter>
                </defs>
                <path
                  class="boiler-water-back"
                  d="M0 36 Q 50 24 100 36 T 200 36 L 200 230 L 0 230 Z"
                />
                <path
                  class="boiler-water"
                  d="M0 42 Q 50 54 100 42 T 200 42 L 200 230 L 0 230 Z"
                />
                ${this._bubbling
                  ? svg`
                      <g
                        class="boiler-bubbles"
                        clip-path="url(#boiler-water-clip)"
                      >
                        ${BOILER_BUBBLES.map(
                          (bubble) => svg`
                            <circle
                              class="boiler-bubble"
                              cx=${bubble.cx}
                              cy=${bubble.cy}
                              r=${bubble.r}
                              style=${styleMap({
                                "--bubble-delay": `${bubble.delay}ms`,
                                "--bubble-duration": `${bubble.duration}ms`,
                                "--bubble-drift": `${bubble.drift}px`,
                                "--bubble-rise": `${bubble.rise}px`,
                              })}
                            />
                          `
                        )}
                      </g>
                    `
                  : nothing}
                <g class=${classMap({ "boiler-heater": true, heating: isHeating })}>
                  <path
                    class="boiler-heater-glow"
                    d=${HEATER_COIL_PATH}
                    fill="none"
                    stroke-width="9"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    filter="url(#boiler-heater-glow)"
                  />
                  <path
                    class="boiler-heater-shadow"
                    d=${HEATER_COIL_PATH}
                    fill="none"
                    stroke-width="8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <path
                    class="boiler-heater-coil"
                    d=${HEATER_COIL_PATH}
                    fill="none"
                    stroke-width="5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <rect
                    class="boiler-heater-base"
                    x="73"
                    y="223"
                    width="54"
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
                        title=${`${sensor.label}: ${sensor.value}`}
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
                          <span class="sensor-chip-value"
                            ><bdi>${sensor.value}</bdi></span
                          >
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
    const stateObj = getEntityState(this.hass, this.config.icon_sensor);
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
    if (!Number.isFinite(numericValue)) {
      return null;
    }

    const tempResolution = this.config.temp_resolution ?? 1;
    const formattedValue =
      tempResolution === 0
        ? Math.round(numericValue).toString()
        : numericValue.toFixed(tempResolution);
    const unit = stateObj.attributes?.unit_of_measurement || "°";
    const baseLabel =
      stateObj.attributes?.friendly_name ||
      localizeField(this.hass, "temperature");
    const ariaLabel = `${baseLabel}: ${formattedValue}${unit}`;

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

      const stateObj = getEntityState(this.hass, entityId);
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
    const rawState = typeof stateObj.state === "string" ? stateObj.state : "";
    if (configKey === "shutdown_time") {
      return (
        formatShutdownTime(this.hass, this.config, this.now) ||
        this.hass.formatEntityState?.(stateObj) ||
        rawState
      );
    }
    if (configKey === "auto_off") {
      return (
        formatAutoOff(this.hass, entityId, this.config.auto_off_time_format) ||
        this.hass.formatEntityState?.(stateObj) ||
        rawState
      );
    }
    if (configKey === "current") {
      const formatted =
        this.hass.formatEntityState?.(stateObj) ||
        formatSensorReading(this.hass, entityId) ||
        rawState;
      return trimTrailingDecimalZeros(formatted);
    }
    return (
      this.hass.formatEntityState?.(stateObj) ||
      formatSensorReading(this.hass, entityId) ||
      rawState
    );
  }

  private _handleClosed(event: Event): void {
    if (event.target !== event.currentTarget) return;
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
    const state = getEntityState(this.hass, this.config.entity)?.state;
    return state === "unavailable" || state === "unknown";
  }

  private _callBoilerService(
    domain: string,
    service: string,
    serviceData: Record<string, unknown>
  ): void {
    callBoilerServiceOnce(this.hass, domain, service, serviceData);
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
    if (this._isEntityUnavailable()) return;
    this.dispatchEvent(
      new CustomEvent("timer-value-cycle", { bubbles: true, composed: true })
    );
  }
}
