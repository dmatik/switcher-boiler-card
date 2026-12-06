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
import {
  computeTileColor,
  formatAutoOff,
  formatSensorReading,
  formatShutdownTime,
  getNextTimerValue,
} from "./utils";

export class SwitcherBoilerCard extends LitElement {
  @state() timerValue: string;

  @state() private _now: number = Date.now();

  @state() private _elementsLoaded: boolean = areTileElementsLoaded();

  @state() private _moreInfoOpen = false;

  private _tickInterval?: number;

  private _cleanupMoreInfoWatcher?: () => void;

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
    this._cleanupMoreInfoWatcher?.();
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

  private _formatStateContentItem(key: string): string | null {
    switch (key) {
      case "shutdown_time":
        return this.config.shutdown_time
          ? formatShutdownTime(this.hass, this.config, this._now) || null
          : null;
      case "auto_off":
        return formatAutoOff(this.hass, this.config.auto_off);
      case "current":
        return formatSensorReading(this.hass, this.config.current);
      case "power":
        return formatSensorReading(this.hass, this.config.power);
      case "temperature":
        return formatSensorReading(this.hass, this.config.icon_sensor);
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
      show_buttons: true,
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

    const tileColor = computeTileColor(isOn, this.config.color);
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

          ${this._showButtons()
            ? html`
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
              `
            : nothing}
        </ha-tile-container>
      </ha-card>
      ${this._moreInfoOpen
        ? html`
            <switcher-boiler-more-info-dialog
              .hass=${this.hass}
              .config=${this.config}
              .open=${this._moreInfoOpen}
              .timerValue=${this.timerValue}
              .now=${this._now}
              @switcher-dialog-closed=${this._handleDialogClosed}
              @open-native-more-info=${this._handleOpenNativeMoreInfo}
              @timer-value-cycle=${this._handleDialogTimerCycle}
            ></switcher-boiler-more-info-dialog>
          `
        : nothing}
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
    event.stopPropagation();
    event.preventDefault();
    this._moreInfoOpen = true;
  }

  private _handleIconAction(event: CustomEvent<{ action?: string }>): void {
    event.stopPropagation();
    if (event.detail?.action && event.detail.action !== "tap") return;
    if (this.config.icon_sensor) {
      this._showMoreInfo(event, this.config.icon_sensor);
    } else {
      event.preventDefault();
      this._moreInfoOpen = true;
    }
  }

  private _handleDialogClosed(event: Event): void {
    event.stopPropagation();
    this._moreInfoOpen = false;
  }

  private _handleOpenNativeMoreInfo(
    event: CustomEvent<{ entityId?: string; view?: string }>
  ): void {
    event.stopPropagation();
    const { entityId, view } = event.detail || {};
    this._moreInfoOpen = false;
    if (!entityId) return;
    Promise.resolve().then(() => {
      this._dispatchMoreInfo(entityId, view);
      if (entityId === this.config.entity && view && view !== "info") {
        this._watchNativeMoreInfoReturn("subview-back");
      } else if (entityId !== this.config.entity && !view) {
        this._watchNativeMoreInfoReturn("sensor-close");
      }
    });
  }

  private _findNativeMoreInfoDialog(): (HTMLElement & { closeDialog?: () => void }) | null {
    const haRoot = document.querySelector("home-assistant")?.shadowRoot;
    return (
      (haRoot?.querySelector("ha-more-info-dialog") as HTMLElement | null) ||
      (document.querySelector("ha-more-info-dialog") as HTMLElement | null)
    );
  }

  // Watches HA's native more-info dialog either to intercept the back chevron
  // from a boiler subview ("subview-back") or to reopen our popup when a
  // sensor's more-info dialog is closed ("sensor-close").
  private _watchNativeMoreInfoReturn(mode: "subview-back" | "sensor-close"): void {
    this._cleanupMoreInfoWatcher?.();

    let cancelled = false;
    let rafId: number | undefined;
    let observedEl: (HTMLElement & { closeDialog?: () => void }) | null = null;

    const cleanup = () => {
      cancelled = true;
      if (rafId !== undefined) {
        cancelAnimationFrame(rafId);
        rafId = undefined;
      }
      if (observedEl) {
        observedEl.shadowRoot?.removeEventListener("click", onCaptureClick, true);
        observedEl.removeEventListener("closed", onDialogClosed);
        observedEl.removeEventListener("dialog-closed", onDialogClosed);
        observedEl = null;
      }
      if (this._cleanupMoreInfoWatcher === cleanup) {
        this._cleanupMoreInfoWatcher = undefined;
      }
    };

    const onCaptureClick = (ev: Event) => {
      const path = ev.composedPath();
      const isBackButton = path.some(
        (node) =>
          node instanceof HTMLElement &&
          (node.localName === "ha-icon-button-prev" ||
            node.getAttribute("slot") === "headerNavigationIcon")
      );
      if (!isBackButton) return;

      ev.stopImmediatePropagation();
      ev.stopPropagation();
      ev.preventDefault();

      const dialog = observedEl;
      cleanup();
      if (dialog?.closeDialog) {
        dialog.closeDialog();
      } else {
        this._dispatchMoreInfo("");
      }
      this._moreInfoOpen = true;
    };

    const onDialogClosed = () => {
      cleanup();
      if (mode === "sensor-close") {
        this._moreInfoOpen = true;
      }
    };

    const attachIfReady = (attemptsLeft: number) => {
      if (cancelled) return;
      const dialog = this._findNativeMoreInfoDialog();
      if (dialog?.shadowRoot) {
        observedEl = dialog;
        if (mode === "subview-back") {
          dialog.shadowRoot.addEventListener("click", onCaptureClick, true);
        }
        dialog.addEventListener("closed", onDialogClosed);
        dialog.addEventListener("dialog-closed", onDialogClosed);
        return;
      }
      if (attemptsLeft > 0) {
        rafId = requestAnimationFrame(() => attachIfReady(attemptsLeft - 1));
      } else {
        cleanup();
      }
    };

    this._cleanupMoreInfoWatcher = cleanup;
    attachIfReady(30);
  }

  private _handleDialogTimerCycle(event: Event): void {
    event.stopPropagation();
    this.timerValue = getNextTimerValue(
      this.timerValue,
      this.config.timer_values
    );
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

    this.timerValue = getNextTimerValue(
      this.timerValue,
      this.config.timer_values
    );
  }

  private _showMoreInfo(event: Event, entityId: string): void {
    event.stopPropagation();
    event.preventDefault();

    this._dispatchMoreInfo(entityId);
  }

  private _dispatchMoreInfo(entityId: string, view?: string): void {
    if (!entityId) return;

    const detail = view ? { entityId, view } : { entityId };
    const moreInfoEvent = new CustomEvent("hass-more-info", {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail,
    });

    this.dispatchEvent(moreInfoEvent);
  }

  private _showButtons(): boolean {
    return this.config?.show_buttons !== false;
  }

  getCardSize() {
    return this._showButtons() ? 2 : 1;
  }

  getGridOptions() {
    const rows = this._showButtons() ? 2 : 1;
    return {
      columns: 6,
      rows,
      min_columns: 6,
      min_rows: rows,
    };
  }
}
