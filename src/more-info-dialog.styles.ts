import { css } from "lit";

export default css`
  :host {
    --tile-color: var(--state-inactive-color);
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

  .state-temp-button {
    background: transparent;
    border: none;
    padding: 0;
    margin: 0;
    font: inherit;
    color: inherit;
    cursor: pointer;
    direction: ltr;
    unicode-bidi: isolate;
    border-radius: var(--ha-border-radius-sm, 4px);
    transition: opacity 150ms ease-in-out;
  }

  .state-temp-button:hover {
    opacity: 0.75;
  }

  .state-temp-button:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }

  .state-last-changed {
    font-family: var(--ha-font-family-body, "Roboto", sans-serif);
    font-size: var(--ha-font-size-l, 16px);
    font-weight: var(--ha-font-weight-normal, 400);
    color: var(--primary-text-color);
    margin: 0;
  }

  /* Populated sensors list centered between state header and bottom controls */
  .sensors-list {
    display: flex;
    flex-direction: column;
    list-style: none;
    margin: auto 0;
    padding: 0;
    gap: 4px;
  }

  .sensor-item {
    margin: 0;
    padding: 0;
  }

  .sensor-row {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 44px;
    padding: 6px 8px;
    border-radius: var(--ha-border-radius-md, 8px);
    cursor: pointer;
    transition: background-color 150ms ease-in-out;
    background: transparent;
    border: none;
    width: 100%;
    text-align: start;
    font: inherit;
    color: var(--primary-text-color);
  }

  .sensor-row:hover {
    background-color: var(
      --ha-hover-background-color,
      rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.04)
    );
  }

  .sensor-row:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }

  .sensor-row ha-state-icon {
    flex: 0 0 auto;
    color: var(--paper-item-icon-color, var(--secondary-text-color));
  }

  .sensor-name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--ha-font-size-m, 14px);
    color: var(--primary-text-color);
  }

  .sensor-value {
    flex: 0 0 auto;
    font-size: var(--ha-font-size-m, 14px);
    font-weight: var(--ha-font-weight-medium, 500);
    font-variant-numeric: tabular-nums;
    color: var(--primary-text-color);
    unicode-bidi: plaintext;
  }

  /* Controls section anchored at bottom, matching HA more-info controls */
  .controls-section {
    margin-top: auto;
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

  @media (max-width: 870px), (max-height: 500px) {
    .dialog-content {
      height: 100%;
      padding-bottom: max(56px, calc(48px + env(safe-area-inset-bottom, 0px)));
    }
  }
`;
