import { css } from 'lit';

export default css`

  .card-config {
    display: flex;
    flex-direction: column;
    gap: 16px;
    /* Cancels overlapping Margins for HAForm + Card Config options */
    overflow: auto;
  }
  ha-expansion-panel {
    --expansion-panel-summary-padding: 0 16px;
    --expansion-panel-content-padding: 0 16px;
  }
  .panel-content {
    padding: 12px 0;
  }
  .timer-values {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
    gap: 8px;
    margin-top: 16px;
  }
  .timer-values label {
    display: flex;
    align-items: center;
    min-height: 36px;
    cursor: pointer;
  }
  .timer-values input {
    margin-inline-end: 8px;
    accent-color: var(--primary-color);
  }
  .timer-values-label {
    margin-top: 24px;
    margin-bottom: 8px;
    margin-inline: 6px;
  }
  .show-buttons-form {
    display: block;
    margin-top: 24px;
  }

`;