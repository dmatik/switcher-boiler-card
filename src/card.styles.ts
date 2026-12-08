import { css } from "lit";

export default css`
  /* Matches core hui-tile-card (tile-card-style.ts) */
  :host {
    --tile-color: var(--state-inactive-color);
  }
  ha-card:has(ha-tile-container[focused]) {
    --shadow-default: var(--ha-card-box-shadow, 0 0 0 0 transparent);
    --shadow-focus: 0 0 0 1px var(--tile-color);
    border-color: var(--tile-color);
    box-shadow: var(--shadow-default), var(--shadow-focus);
  }
  ha-card {
    height: 100%;
    transition:
      box-shadow 180ms ease-in-out,
      border-color 180ms ease-in-out;
  }
  ha-tile-icon {
    --tile-icon-color: var(--tile-color);
    will-change: transform;
  }

  /* Matches core hui-card-features.ts & card-feature-styles.ts */
  ha-control-button-group {
    --feature-color: var(--tile-color);
    --feature-height: 42px;
    --feature-border-radius: var(
      --ha-card-features-border-radius,
      var(--ha-border-radius-lg, 12px)
    );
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
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    transform: translateY(-1px);
  }

  /* Active power button: solid active color with white icon */
  ha-control-button.power.active {
    --control-button-background-color: var(--tile-color);
    --control-button-background-opacity: 1;
    --control-button-icon-color: var(--text-primary-color, #fff);
  }

  /* Timer value button text */
  ha-control-button.timer-value {
    font-size: 18px;
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: 1;
  }
  .timer-value-text {
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
  }

  /* Optional numeric temperature text inside ha-tile-icon slot="icon" */
  .icon-sensor {
    display: block;
    line-height: 1;
    text-box-trim: trim-both;
    text-box-edge: cap alphabetic;
    text-align: center;
    white-space: nowrap;
    direction: ltr;
    font-family: var(--ha-font-family-body, "Roboto", sans-serif);
    font-weight: var(--ha-font-weight-medium, 500);
    font-variant-numeric: tabular-nums;
    letter-spacing: -1px;
    color: var(--tile-icon-color);
    transition: color 180ms ease-in-out;
  }
  .icon-sensor.resolution-0 {
    font-size: 18px;
  }
  .icon-sensor.resolution-0.compact {
    font-size: 14px;
  }
  .icon-sensor.resolution-1 {
    font-size: 15px;
  }
  .icon-sensor.resolution-1.compact {
    font-size: 11px;
  }
  .icon-sensor.resolution-2 {
    font-size: 12px;
  }
  .icon-sensor.resolution-2.compact {
    font-size: 9px;
  }
`;
