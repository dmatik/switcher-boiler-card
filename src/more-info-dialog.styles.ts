import { css } from "lit";

export default css`
  :host {
    --tile-color: var(--state-inactive-color);
    --boiler-surface-bg: color-mix(
      in srgb,
      var(--control-button-background-color, var(--disabled-color, #9e9e9e))
        calc(var(--control-button-background-opacity, 0.2) * 100%),
      transparent
    );
    --boiler-surface-bg-hover: color-mix(
      in srgb,
      var(--control-button-background-color, var(--disabled-color, #9e9e9e)) 32%,
      transparent
    );
  }

  ha-adaptive-dialog,
  ha-dialog {
    --dialog-content-padding: 0 24px 24px 24px;
    --ha-bottom-sheet-height: calc(
      100vh - max(var(--safe-area-inset-top, 0px), 56px)
    );
    --ha-bottom-sheet-height: calc(
      100dvh - max(var(--safe-area-inset-top, 0px), 56px)
    );
    --ha-bottom-sheet-max-height: var(--ha-bottom-sheet-height);
  }

  .dialog-content {
    display: flex;
    flex-direction: column;
    flex: 1;
    justify-content: space-between;
    box-sizing: border-box;
    gap: 16px;
    padding-top: 16px;
  }

  /* State header matching HA ha-more-info-state-header */
  .state-header {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 8px;
  }

  .state-value {
    font-family: var(--ha-font-family-body, "Roboto", sans-serif);
    font-size: var(--ha-font-size-4xl, 36px);
    font-weight: var(--ha-font-weight-normal, 400);
    line-height: var(--ha-line-height-condensed, 1.2);
    color: var(--primary-text-color);
    margin: 0;
  }

  .state-last-changed {
    font-family: var(--ha-font-family-body, "Roboto", sans-serif);
    font-size: var(--ha-font-size-l, 16px);
    font-weight: var(--ha-font-weight-normal, 400);
    color: var(--primary-text-color);
    margin: 0;
  }

  /* Cover-style boiler tank visual */
  .boiler-visual {
    display: flex;
    justify-content: center;
    align-items: center;
    margin: auto 0;
  }

  .boiler-frame {
    padding: 12px;
    border-radius: 32px;
    background-color: var(--boiler-surface-bg);
  }

  .boiler-tank {
    position: relative;
    width: 164px;
    height: 224px;
    border-radius: 22px;
    overflow: hidden;
    background-color: var(--card-background-color, #ffffff);
    box-shadow: inset 0 0 0 1px
      rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.06);
  }

  .boiler-svg {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
  }

  .boiler-water-back {
    fill: var(--boiler-water-color, var(--blue-color, #2196f3));
    opacity: 0.45;
  }

  .boiler-water {
    fill: var(--boiler-water-color, var(--blue-color, #2196f3));
  }

  .boiler-visual.dark-theme:not(.unavailable) .boiler-water-back,
  .boiler-visual.dark-theme:not(.unavailable) .boiler-water {
    fill: color-mix(
      in srgb,
      var(--boiler-water-color, var(--blue-color, #2196f3)) 65%,
      #000000
    );
  }

  .boiler-visual.unavailable .boiler-tank {
    opacity: 0.65;
  }

  .boiler-top-accent {
    position: absolute;
    inset: 0 0 auto 0;
    height: 23%;
    pointer-events: none;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--boiler-accent-color) 32%, transparent) 0%,
      color-mix(in srgb, var(--boiler-accent-color) 10%, transparent) 55%,
      transparent 100%
    );
  }

  .boiler-bubble {
    fill: rgba(255, 255, 255, 0.72);
    stroke: rgba(255, 255, 255, 0.9);
    stroke-width: 0.6;
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    animation: boiler-bubble-rise var(--bubble-duration, 1600ms) ease-out
      var(--bubble-delay, 0ms) 1 forwards;
  }

  @keyframes boiler-bubble-rise {
    0% {
      opacity: 0;
      transform: translate(0, 0) scale(0.45);
    }
    18% {
      opacity: 0.9;
      transform: translate(calc(var(--bubble-drift, 0px) * 0.35), -18px)
        scale(1);
    }
    75% {
      opacity: 0.75;
    }
    100% {
      opacity: 0;
      transform: translate(
          var(--bubble-drift, 0px),
          var(--bubble-rise, -130px)
        )
        scale(0.85);
    }
  }

  .boiler-heater-glow {
    stroke: color-mix(
      in srgb,
      var(--state-light-active-color, var(--amber-color, #ffc107)) 75%,
      #ff6d00
    );
    opacity: 0;
    transition: opacity 250ms ease;
  }

  .boiler-heater-shadow {
    stroke: rgba(0, 0, 0, 0.22);
  }

  .boiler-heater-coil {
    stroke: rgba(255, 255, 255, 0.55);
    transition: stroke 250ms ease;
  }

  .boiler-heater-base {
    fill: rgba(255, 255, 255, 0.45);
    transition: fill 250ms ease;
  }

  .boiler-heater.heating .boiler-heater-glow {
    opacity: 0.92;
  }

  .boiler-heater.heating .boiler-heater-coil {
    stroke: var(--state-light-active-color, var(--amber-color, #ffc107));
  }

  .boiler-heater.heating .boiler-heater-base {
    fill: var(--state-light-active-color, var(--amber-color, #ffc107));
  }

  @media (prefers-reduced-motion: reduce) {
    .boiler-bubbles,
    .boiler-bubble {
      display: none;
      animation: none;
    }
  }

  .boiler-temp-button {
    position: absolute;
    left: 50%;
    top: 47%;
    transform: translate(-50%, -50%);
    display: inline-flex;
    align-items: flex-start;
    justify-content: center;
    background: transparent;
    border: none;
    padding: 6px 10px;
    margin: 0;
    cursor: pointer;
    direction: ltr;
    unicode-bidi: isolate;
    white-space: nowrap;
    border-radius: var(--ha-border-radius-md, 8px);
    color: #ffffff;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
    transition: opacity 150ms ease-in-out;
  }

  .boiler-temp-button:hover {
    opacity: 0.85;
  }

  .boiler-temp-button:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: 2px;
    box-shadow: 0 0 0 4px rgba(0, 0, 0, 0.45);
  }

  .boiler-temp-value {
    font-family: var(--ha-font-family-body, "Roboto", sans-serif);
    font-size: 34px;
    font-weight: var(--ha-font-weight-normal, 400);
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  .boiler-temp-unit {
    font-family: var(--ha-font-family-body, "Roboto", sans-serif);
    font-size: 15px;
    font-weight: var(--ha-font-weight-normal, 400);
    line-height: 1;
    margin-top: 2px;
    margin-inline-start: 2px;
    opacity: 0.92;
  }

  /* Climate-style sensor chips above bottom controls */
  .sensors-grid {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    list-style: none;
    margin: 0;
    padding: 0;
    gap: 8px;
  }

  .sensor-chip-item {
    flex: 0 1 calc(50% - 4px);
    min-width: 0;
    margin: 0;
    padding: 0;
  }

  .sensor-chip {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 48px;
    padding: 8px 10px;
    border-radius: var(--ha-border-radius-lg, 14px);
    background-color: var(--boiler-surface-bg);
    border: none;
    cursor: pointer;
    text-align: start;
    font: inherit;
    color: var(--primary-text-color);
    transition: background-color 150ms ease-in-out;
  }

  .sensor-chip:hover {
    background-color: var(--boiler-surface-bg-hover);
  }

  .sensor-chip:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }

  .sensor-chip-icon {
    flex: 0 0 auto;
    --mdc-icon-size: 20px;
    color: var(--paper-item-icon-color, var(--secondary-text-color));
  }

  .sensor-chip-info {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1 1 auto;
    gap: 2px;
  }

  .sensor-chip-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--ha-font-size-xs, 11px);
    line-height: 1.25;
    color: var(--secondary-text-color);
  }

  .sensor-chip-value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--ha-font-size-s, 13px);
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: 1.25;
    font-variant-numeric: tabular-nums;
    color: var(--primary-text-color);
    text-align: start;
  }

  /* Controls section anchored at bottom, matching HA more-info controls */
  .controls-section {
    padding-top: 4px;
  }

  ha-control-button-group {
    --feature-color: var(--tile-color);
    --feature-height: 56px;
    --feature-border-radius: var(--ha-border-radius-xl, 16px);
    --feature-button-spacing: 12px;
    --control-button-group-spacing: var(--feature-button-spacing);
    --control-button-group-thickness: var(--feature-height);
  }

  ha-control-button-group > ha-control-button {
    flex-basis: 20px;
    --control-button-padding: 0px;
    --control-button-border-radius: var(--feature-border-radius);
    --control-button-focus-color: var(--feature-color);
  }

  ha-control-button:not(.timer-value) ha-icon {
    --mdc-icon-size: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    transform: translateY(-1px);
  }

  ha-control-button.power.active {
    --control-button-background-color: var(--tile-color);
    --control-button-background-opacity: 1;
    --control-button-icon-color: var(--text-primary-color, #fff);
  }

  ha-control-button.timer-value {
    font-size: 22px;
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: 1;
  }

  .timer-value-text {
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
  }

  @media (max-height: 620px) {
    .boiler-tank {
      width: 132px;
      height: 180px;
    }

    .boiler-temp-value {
      font-size: 28px;
    }

    .boiler-temp-unit {
      font-size: 13px;
    }
  }

  @media (max-width: 870px), (max-height: 500px) {
    .dialog-content {
      min-height: 100%;
      padding-bottom: max(56px, calc(48px + env(safe-area-inset-bottom, 0px)));
    }
  }
`;
