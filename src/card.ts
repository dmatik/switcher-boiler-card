import { html, LitElement, nothing, PropertyValues, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import styles from "./card.styles";
import type { HassEntity } from "home-assistant-js-websocket";
import type {
  ContentPart,
  HomeAssistant,
  LineContent,
  LovelaceCardConfig,
} from "./types";
import {
  areTileElementsLoaded,
  ensureTileElementsLoaded,
} from "./ha-tile-loader";
import { localizeField, localizeTimerAction } from "./localize";
import {
  computeCardName,
  isHiddenLine,
  type LineSegment,
  migrateCardConfig,
  resolveLine,
} from "./entity-content";
import {
  callBoilerServiceOnce,
  computeThresholdColor,
  computeTileColor,
  DEFAULT_COLD_THRESHOLD,
  DEFAULT_HOT_THRESHOLD,
  DEFAULT_STATE_CONTENT,
  discoverRelatedBoilerSensors,
  formatAutoOff,
  formatSensorReading,
  formatShutdownTime,
  formatUnit,
  getEntityState,
  getNextTimerValue,
  getNormalizedTimerValues,
  isValidTimerMinutes,
  parseFiniteNumber,
  remainingSeconds,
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
    if (this._isTimestampShutdownTime()) {
      this._now = Date.now();
    }
    this._syncTickTimer();
    if (!this._elementsLoaded) {
      ensureTileElementsLoaded().then(() => {
        if (this.isConnected) {
          this._elementsLoaded = true;
        }
      });
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._moreInfoOpen = false;
    this._stopTickTimer();
    this._cleanupMoreInfoWatcher?.();
  }

  protected willUpdate(changedProperties: PropertyValues): void {
    if (
      (changedProperties.has("hass") || changedProperties.has("config")) &&
      this._isTimestampShutdownTime()
    ) {
      this._now = Date.now();
    }
  }

  protected updated(): void {
    this._syncTickTimer();
  }

  private _isTimestampShutdownTime(): boolean {
    const stateObj = getEntityState(this.hass, this.config?.shutdown_time);
    return stateObj?.attributes?.device_class === "timestamp";
  }

  private _hasActiveShutdownCountdown(): boolean {
    if (!this._isTimestampShutdownTime()) return false;
    const stateObj = getEntityState(this.hass, this.config?.shutdown_time);
    if (!stateObj) return false;
    const remaining = remainingSeconds(stateObj.state, this._now);
    return remaining !== null && remaining > 0;
  }

  private _syncTickTimer(): void {
    if (this.isConnected && this._hasActiveShutdownCountdown()) {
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

  private _formatSwitchState(entityState: HassEntity, isOn: boolean): string {
    return (
      this.hass.formatEntityState?.(entityState) ||
      this.hass.localize(
        isOn
          ? "component.switch.entity_component._.state.on"
          : "component.switch.entity_component._.state.off"
      ) ||
      (isOn ? "On" : "Off")
    );
  }

  private _formatStateContentItem(
    key: string,
    entityState: HassEntity,
    isOn: boolean
  ): string | null {
    switch (key) {
      case DEFAULT_STATE_CONTENT:
        return this._formatSwitchState(entityState, isOn);
      case "shutdown_time":
        return this.config.shutdown_time
          ? formatShutdownTime(this.hass, this.config, this._now) || null
          : null;
      case "auto_off":
        return formatAutoOff(
          this.hass,
          this.config.auto_off,
          this.config.auto_off_time_format
        );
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

  private _isEntityUnavailable(entityState?: HassEntity): boolean {
    return (
      entityState?.state === "unavailable" || entityState?.state === "unknown"
    );
  }

  private _formatContentPart(
    part: ContentPart,
    entityState: HassEntity,
    isOn: boolean,
    unavailableText: string | null
  ): string | null {
    if (part.type === "state") {
      return unavailableText ?? this._formatSwitchState(entityState, isOn);
    }
    if (part.type !== "sensor" || unavailableText !== null) return null;
    return this._formatStateContentItem(part.sensor, entityState, isOn);
  }

  private _formatUnavailable(entityState: HassEntity): string {
    return (
      this.hass.formatEntityState?.(entityState) ||
      this.hass.localize(`state.default.${entityState.state}`) ||
      entityState.state
    );
  }

  // Returns the segments of a card line, or null when the line is hidden.
  private _resolveCardLine(
    content: LineContent | undefined,
    entityState: HassEntity,
    isOn: boolean,
    unavailableText: string | null
  ): LineSegment[] | null {
    if (isHiddenLine(content)) return null;
    return resolveLine(content, {
      hass: this.hass,
      stateObj: entityState,
      formatValue: (part) =>
        this._formatContentPart(part, entityState, isOn, unavailableText),
      defaultParts: [{ type: "state" }],
    });
  }

  private _renderSegments(segments: LineSegment[]) {
    return segments.map(
      ({ separator, value }) => html`${separator}<bdi>${value}</bdi>`
    );
  }

  static getConfigElement() {
    return document.createElement("switcher-boiler-card-editor");
  }

  // Home Assistant's card picker passes `entities` (unused on the dashboard) and
  // `entitiesFallback` (already used on the dashboard). Both exclude unavailable
  // entities, so `hass.states` is searched as well. Never returns an entity that
  // does not exist: with no matching switch, `entity` is left blank.
  static getStubConfig(
    hass?: HomeAssistant,
    entities?: string[],
    entitiesFallback?: string[]
  ) {
    const candidates = [
      ...new Set([
        ...(Array.isArray(entities) ? entities : []),
        ...(Array.isArray(entitiesFallback) ? entitiesFallback : []),
        ...Object.keys(hass?.states ?? {}),
      ]),
    ];
    const switchEntities = candidates.filter(
      (id) =>
        id.startsWith("switch.") && (!hass || getEntityState(hass, id) !== undefined)
    );
    const discoveredEntity =
      switchEntities.find(
        (id) => hass?.entities?.[id]?.platform === "switcher_kis"
      ) ??
      switchEntities.find((id) => /switcher|boiler/i.test(id)) ??
      switchEntities[0];
    const defaultEntity = discoveredEntity ?? "";
    const discovered =
      discoveredEntity && hass
        ? discoverRelatedBoilerSensors(hass, discoveredEntity)
        : {};

    return {
      type: "custom:switcher-boiler-card",
      primary: [{ type: "name", name: "entity" }],
      entity: defaultEntity,
      icon: "",
      shutdown_time: discovered.shutdown_time ?? "",
      shutdown_time_format: "short",
      auto_off: discovered.auto_off ?? "",
      auto_off_time_format: "short",
      current: discovered.current ?? "",
      power: discovered.power ?? "",
      icon_sensor: "",
      on_secondary: [{ type: "state" }],
      off_secondary: [{ type: "state" }],
      color_thresholds: false,
      cold_threshold: 20,
      hot_threshold: 50,
      temp_resolution: 1,
      show_buttons: true,
    };
  }

  private _parseThreshold(value: unknown, defaultValue: number): number {
    if (
      value === undefined ||
      value === null ||
      (typeof value === "string" && value.trim() === "")
    ) {
      return defaultValue;
    }
    const parsed = parseFiniteNumber(value);
    if (parsed === null) {
      throw new Error("Threshold must be a finite number");
    }
    return parsed;
  }

  setConfig(config: LovelaceCardConfig) {
    if (!config?.entity) {
      throw new Error("You need to define an entity");
    }

    const coldThreshold = this._parseThreshold(config.cold_threshold, 20);
    const hotThreshold = this._parseThreshold(config.hot_threshold, 50);
    if (hotThreshold <= coldThreshold) {
      throw new Error("Cold Threshold must be lower then Hot Threshold");
    }

    let tempResolution = 1;
    const rawResolution = config.temp_resolution;
    const isBlankResolution =
      rawResolution === undefined ||
      rawResolution === null ||
      (typeof rawResolution === "string" && rawResolution.trim() === "");
    if (!isBlankResolution) {
      const parsedResolution = parseFiniteNumber(rawResolution);
      if (
        parsedResolution === null ||
        !Number.isInteger(parsedResolution) ||
        ![0, 1, 2].includes(parsedResolution)
      ) {
        throw new Error(
          "Temperature Resolution must be a number and only 0, 1, or 2"
        );
      }
      tempResolution = parsedResolution;
    }

    const normalizedConfig = migrateCardConfig(config);
    if (
      config.cold_threshold !== undefined &&
      config.cold_threshold !== null &&
      !(typeof config.cold_threshold === "string" && config.cold_threshold.trim() === "")
    ) {
      normalizedConfig.cold_threshold = coldThreshold;
    } else if (typeof config.cold_threshold === "string" && config.cold_threshold.trim() === "") {
      normalizedConfig.cold_threshold = DEFAULT_COLD_THRESHOLD;
    }
    if (
      config.hot_threshold !== undefined &&
      config.hot_threshold !== null &&
      !(typeof config.hot_threshold === "string" && config.hot_threshold.trim() === "")
    ) {
      normalizedConfig.hot_threshold = hotThreshold;
    } else if (typeof config.hot_threshold === "string" && config.hot_threshold.trim() === "") {
      normalizedConfig.hot_threshold = DEFAULT_HOT_THRESHOLD;
    }
    if (!isBlankResolution) {
      normalizedConfig.temp_resolution = tempResolution;
    } else if (typeof rawResolution === "string" && rawResolution.trim() === "") {
      normalizedConfig.temp_resolution = 1;
    }

    this.config = normalizedConfig;
    this.timerValue = getNormalizedTimerValues(normalizedConfig.timer_values)[0];
  }

  render() {
    if (!this.config || !this.hass || !this._elementsLoaded) {
      return nothing;
    }

    const { primary, icon, entity } = this.config;
    const entityState = getEntityState(this.hass, entity);
    if (!entityState) {
      return html`
        <hui-warning>Entity not found: ${entity}</hui-warning>
      `;
    }

    const useColorThresholds: boolean = this.config.color_thresholds === true;
    const coldThreshold: number = this.config.cold_threshold ?? DEFAULT_COLD_THRESHOLD;
    const hotThreshold: number = this.config.hot_threshold ?? DEFAULT_HOT_THRESHOLD;
    const tempResolution: number = this.config.temp_resolution ?? 1;

    const cardName =
      computeCardName(this.hass, entityState, primary) || "Boiler";
    const isUnavailable = this._isEntityUnavailable(entityState);
    const isOn = !isUnavailable && entityState.state === "on";
    const displayIcon = icon || entityState.attributes?.icon || "mdi:waves";

    const iconSensorState = getEntityState(this.hass, this.config.icon_sensor);
    const iconSensorRawState = iconSensorState?.state;
    const iconSensorValue =
      typeof iconSensorRawState === "string" && iconSensorRawState.trim() !== ""
        ? Number(iconSensorRawState)
        : NaN;
    const isIconSensor = Boolean(
      iconSensorState && Number.isFinite(iconSensorValue)
    );
    const formattedIconTemp = isIconSensor
      ? tempResolution === 0
        ? Math.round(iconSensorValue).toString()
        : iconSensorValue.toFixed(tempResolution)
      : "";

    const tileColor = isUnavailable
      ? "var(--state-unavailable-color)"
      : computeTileColor(isOn, this.config.color);
    const cardStyle = tileColor ? { "--tile-color": tileColor } : {};
    const iconStyle =
      useColorThresholds && isIconSensor
        ? {
            "--tile-icon-color": computeThresholdColor(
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

    const unavailableText = isUnavailable
      ? this._formatUnavailable(entityState)
      : null;

    // A configured line with nothing to show falls back to the name or state.
    let primaryLine =
      primary === undefined
        ? []
        : this._resolveCardLine(primary, entityState, isOn, unavailableText);
    if (primaryLine?.length === 0) {
      primaryLine = [{ separator: "", value: cardName }];
    }

    const secondary = isOn
      ? this.config.on_secondary
      : this.config.off_secondary;
    let secondaryLine =
      unavailableText !== null && !isHiddenLine(secondary)
        ? [{ separator: "", value: unavailableText }]
        : this._resolveCardLine(secondary, entityState, isOn, null);
    if (secondaryLine?.length === 0) {
      secondaryLine = [
        { separator: "", value: this._formatSwitchState(entityState, isOn) },
      ];
    }
    const fixedInfoHeight =
      this.layout === "grid" && this.config.grid_options?.rows !== "auto";
    const iconBaseLabel =
      iconSensorState?.attributes?.friendly_name || cardName;
    const iconUnit = iconSensorState?.attributes?.unit_of_measurement || "°";
    const iconAccessibleLabel = isIconSensor
      ? `${iconBaseLabel}: ${formattedIconTemp}${iconUnit}`
      : cardName;
    const timerDurationLabel = formatUnit(
      Number(this.timerValue),
      "minute",
      this.hass
    );

    return html`
      <ha-card
        style=${styleMap(cardStyle)}
        class=${classMap({ active: isOn })}
        role="group"
        aria-label=${cardName}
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
            .accessibleLabel=${iconAccessibleLabel}
            style=${styleMap(iconStyle)}
            @action=${this._handleIconAction}
          >
            ${isIconSensor
              ? this._renderIconSensor(resolutionClass, formattedIconTemp)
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
            ${primaryLine
              ? html`<span slot="primary" class="primary" id="name"
                  >${this._renderSegments(primaryLine)}</span
                >`
              : nothing}
            ${secondaryLine
              ? html`<span slot="secondary" id="state"
                  >${this._renderSegments(secondaryLine)}</span
                >`
              : nothing}
          </ha-tile-info>

          ${this._showButtons()
            ? html`
                <ha-control-button-group slot="features">
                  <ha-control-button
                    class=${classMap({ power: true, active: isOn })}
                    .label=${localizeField(
                      this.hass,
                      isOn ? "turn_off" : "turn_on"
                    )}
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
    displayValue: string
  ): TemplateResult {
    return html`<span slot="icon" class="icon-sensor ${resolutionClass}"
      >${displayValue}°</span
    >`;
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
      if (!this.isConnected) return;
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
      if (cancelled || !this.isConnected) return;
      const path = ev.composedPath();
      const isBackButton = path.some(
        (node) =>
          node instanceof HTMLElement &&
          node.localName === "ha-icon-button-prev"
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
        this._dispatchMoreInfo(null);
      }
      this._moreInfoOpen = true;
    };

    const onDialogClosed = (ev: Event) => {
      if (ev.type === "closed" && observedEl) {
        const origin = ev.composedPath()[0];
        const isDialogShell =
          origin === observedEl ||
          (origin instanceof HTMLElement &&
            (origin.localName === "ha-adaptive-dialog" ||
              origin.localName === "ha-dialog"));
        if (!isDialogShell) {
          return;
        }
      }
      if (cancelled || !this.isConnected) {
        cleanup();
        return;
      }
      cleanup();
      if (mode === "sensor-close") {
        this._moreInfoOpen = true;
      }
    };

    const deadline = performance.now() + 2000;
    const attachIfReady = () => {
      if (cancelled || !this.isConnected) {
        cleanup();
        return;
      }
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
      if (performance.now() < deadline) {
        rafId = requestAnimationFrame(attachIfReady);
      } else {
        cleanup();
      }
    };

    this._cleanupMoreInfoWatcher = cleanup;
    attachIfReady();
  }

  private _handleDialogTimerCycle(event: Event): void {
    event.stopPropagation();
    this.timerValue = getNextTimerValue(
      this.timerValue,
      this.config.timer_values
    );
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

    if (this._isEntityUnavailable(getEntityState(this.hass, this.config?.entity))) {
      return;
    }

    this._callBoilerService("homeassistant", "toggle", {
      entity_id: this.config.entity,
    });
  }

  private _turnOnBoilerWithTimer(event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();

    if (
      this._isEntityUnavailable(getEntityState(this.hass, this.config?.entity)) ||
      !isValidTimerMinutes(this.timerValue)
    ) {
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

    if (this._isEntityUnavailable(getEntityState(this.hass, this.config?.entity))) {
      return;
    }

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

  private _dispatchMoreInfo(entityId: string | null, view?: string): void {
    if (entityId === "") return;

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
