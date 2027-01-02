// Visual Home Assistant Light Theme harness for generating README screenshots.
// Renders authentic HA Tile, Form, Expansion Panel, and More-Info Dialog styling
// around the compiled switcher-boiler-card custom elements.

const MDI_PATHS = {
  "mdi:waves":
    "M17,16.95C15.6,16.95 14.37,16.45 13.31,15.5C12.25,16.45 11,16.95 9.6,16.95C8.2,16.95 6.95,16.45 5.9,15.5C5.15,16.17 4.24,16.65 3.25,16.86L2.84,14.9C3.65,14.73 4.39,14.31 4.96,13.71L5.9,12.71L6.84,13.71C7.58,14.5 8.56,14.95 9.6,14.95C10.64,14.95 11.62,14.5 12.36,13.71L13.31,12.71L14.25,13.71C14.99,14.5 15.97,14.95 17,14.95C18.04,14.95 19.02,14.5 19.76,13.71L20.7,12.71L21.64,13.71C21.75,13.83 21.87,13.94 22,14.04V16.29C21.39,16.03 20.84,15.67 20.36,15.22C19.3,16.17 18.07,16.95 17,16.95M17,11.95C15.6,11.95 14.37,11.45 13.31,10.5C12.25,11.45 11,11.95 9.6,11.95C8.2,11.95 6.95,11.45 5.9,10.5C5.15,11.17 4.24,11.65 3.25,11.86L2.84,9.9C3.65,9.73 4.39,9.31 4.96,8.71L5.9,7.71L6.84,8.71C7.58,9.5 8.56,9.95 9.6,9.95C10.64,9.95 11.62,9.5 12.36,8.71L13.31,7.71L14.25,8.71C14.99,9.5 15.97,9.95 17,9.95C18.04,9.95 19.02,9.5 19.76,8.71L20.7,7.71L21.64,8.71C21.75,8.83 21.87,8.94 22,9.04V11.29C21.39,11.03 20.84,10.67 20.36,10.22C19.3,11.17 18.07,11.95 17,11.95Z",
  "mdi:power":
    "M16.56,5.44L15.11,6.89C16.84,7.94 18,9.83 18,12A6,6 0 0,1 12,18A6,6 0 0,1 6,12C6,9.83 7.16,7.94 8.88,6.88L7.44,5.44C5.36,6.88 4,9.28 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,9.28 18.64,6.88 16.56,5.44M13,3H11V13H13V3Z",
  "mdi:timer-outline":
    "M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M19.03,7.39L20.45,5.97C20,5.46 19.55,5 19.04,4.56L17.62,6C16.07,4.74 14.12,4 12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22C17,22 21,17.97 21,13C21,10.88 20.26,8.93 19.03,7.39M11,14H13V8H11M15,1H9V3H15V1Z",
  "mdi:gauge":
    "M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,4A8,8 0 0,1 20,12C20,14.4 19,16.5 17.3,18C15.9,16.7 14,16 12,16C10,16 8.2,16.7 6.7,18C5,16.5 4,14.4 4,12A8,8 0 0,1 12,4M14,5.89C13.62,5.9 13.26,6.15 13.1,6.54L11.81,9.77C11.42,9.86 11.1,10.14 10.93,10.54C10.57,11.39 10.97,12.37 11.82,12.73C12.67,13.09 13.65,12.69 14,11.84C14.18,11.44 14.18,11 14.03,10.64L15.32,7.41C15.5,6.96 15.27,6.44 14.82,6.26C14.55,6.15 14.27,6.12 14,5.89Z",
  "mdi:text-short":
    "M4,9H20V11H4V9M4,13H14V15H4V13Z",
  "mdi:chart-box-outline":
    "M19,3H5C3.9,3 3,3.9 3,5V19C3,20.1 3.9,21 5,21H19C20.1,21 21,20.1 21,19V5C21,3.9 20.1,3 19,3M19,19H5V5H19V19M9,17H7V10H9V17M13,17H11V7H13V17M17,17H15V13H17V17Z",
  "mdi:cog-outline":
    "M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8M12,10A2,2 0 0,0 10,12A2,2 0 0,0 12,14A2,2 0 0,0 14,12A2,2 0 0,0 12,10M10,22C9.75,22 9.54,21.82 9.5,21.58L9.13,18.93C8.5,18.68 7.96,18.34 7.44,17.94L4.95,18.95C4.73,19.03 4.46,18.95 4.34,18.73L2.34,15.27C2.21,15.05 2.27,14.78 2.46,14.63L4.57,12.97L4.5,12L4.57,11L2.46,9.37C2.27,9.22 2.21,8.95 2.34,8.73L4.34,5.27C4.46,5.05 4.73,4.96 4.95,5.05L7.44,6.05C7.96,5.66 8.5,5.32 9.13,5.07L9.5,2.42C9.54,2.18 9.75,2 10,2H14C14.25,2 14.46,2.18 14.5,2.42L14.87,5.07C15.5,5.32 16.04,5.66 16.56,6.05L19.05,5.05C19.27,4.96 19.54,5.05 19.66,5.27L21.66,8.73C21.79,8.95 21.73,9.22 21.54,9.37L19.43,11L19.5,12L19.43,13L21.54,14.63C21.73,14.78 21.79,15.05 21.66,15.27L19.66,18.73C19.54,18.95 19.27,19.04 19.05,18.95L16.56,17.95C16.04,18.34 15.5,18.68 14.87,18.93L14.5,21.58C14.46,21.82 14.25,22 14,22H10M11.25,4L10.88,6.61C9.68,6.86 8.62,7.5 7.85,8.39L5.44,7.35L4.69,8.65L6.8,10.2C6.4,11.37 6.4,12.64 6.8,13.8L4.68,15.36L5.43,16.66L7.86,15.62C8.63,16.5 9.68,17.14 10.87,17.38L11.24,20H12.76L13.13,17.39C14.32,17.14 15.37,16.5 16.14,15.62L18.57,16.66L19.32,15.36L17.2,13.81C17.6,12.64 17.6,11.37 17.2,10.2L19.31,8.65L18.56,7.35L16.15,8.39C15.38,7.5 14.32,6.86 13.12,6.62L12.75,4H11.25Z",
  "mdi:dots-vertical":
    "M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z",
  "mdi:close":
    "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z",
  "mdi:chevron-down":
    "M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z",
  "mdi:help-circle":
    "M15.07,11.25L14.17,12.17C13.45,12.89 13,13.5 13,15H11V14.5C11,13.39 11.45,12.39 12.17,11.67L13.41,10.41C13.78,10.05 14,9.55 14,9C14,7.89 13.1,7 12,7A2,2 0 0,0 10,9H8A4,4 0 0,1 12,5A4,4 0 0,1 16,9C16,9.88 15.64,10.67 15.07,11.25M13,19H11V17H13M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12C22,6.47 17.5,2 12,2Z",
  "mdi:help-circle-outline":
    "M11,18H13V16H11V18M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,6A4,4 0 0,0 8,10H10A2,2 0 0,1 12,8A2,2 0 0,1 14,10C14,12 11,11.75 11,15H13C13,12.75 16,12.5 16,10A4,4 0 0,0 12,6Z",
  "mdi:menu-down":
    "M7,10L12,15L17,10H7Z",
  "mdi:plus":
    "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",
  "mdi:drag-horizontal-variant":
    "M21,11H3V9H21V11M21,13H3V15H21V13Z",
  "mdi:light-switch":
    "M7,3H17A2,2 0 0,1 19,5V19A2,2 0 0,1 17,21H7A2,2 0 0,1 5,19V5A2,2 0 0,1 7,3M7,5V19H17V5H7M9,14H15V17H9V14Z",
  "mdi:timer-off-outline":
    "M15,1H9V3H15M12,6A7,7 0 0,1 19,13C19,14.5 18.5,15.88 17.7,17L19.1,18.4C20.3,16.9 21,15.03 21,13C21,10.88 20.26,8.93 19.03,7.39L20.45,5.97C20,5.46 19.55,5 19.04,4.56L17.62,6C16.07,4.74 14.12,4 12,4C10.5,4 9.07,4.36 7.82,5L9.35,6.53C10.17,6.19 11.06,6 12,6M2.81,2.81L1.39,4.22L4.6,7.43C3.59,8.98 3,10.92 3,13A9,9 0 0,0 12,22C14.08,22 16.02,21.41 17.57,20.4L19.78,22.61L21.19,21.19L2.81,2.81M12,20A7,7 0 0,1 5,13C5,11.5 5.5,10.12 6.3,9L11,13.7V14H11.3L16,18.7C14.88,19.5 13.5,20 12,20Z",
  "mdi:clock-outline":
    "M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z",
  "mdi:flash":
    "M7,2V13H10V22L17,10H13L17,2H7Z",
  "mdi:current-ac":
    "M12,18C9.83,18 8.33,16.54 7.04,13.68C5.93,11.21 4.78,10 3.5,10H2V8H3.5C5.67,8 7.17,9.46 8.46,12.32C9.57,14.79 10.72,16 12,16C13.28,16 14.43,14.79 15.54,12.32C16.83,9.46 18.33,8 20.5,8H22V10H20.5C19.22,10 18.07,11.21 16.96,13.68C15.67,16.54 14.17,18 12,18Z",
  "mdi:thermometer":
    "M15,13V5A3,3 0 0,0 9,5V13A5,5 0 1,0 15,13M12,4A1,1 0 0,1 13,5V8H11V5A1,1 0 0,1 12,4Z",
};

function renderMdiSvg(iconName) {
  const d = MDI_PATHS[iconName] || MDI_PATHS["mdi:waves"];
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${d}"></path></svg>`;
}

if (!customElements.get("ha-icon")) {
  customElements.define(
    "ha-icon",
    class extends HTMLElement {
      static get observedAttributes() {
        return ["icon"];
      }
      connectedCallback() {
        this._render();
      }
      attributeChangedCallback() {
        this._render();
      }
      set icon(val) {
        this._icon = val;
        this._render();
      }
      get icon() {
        return this._icon ?? this.getAttribute("icon");
      }
      _render() {
        if (!this.shadowRoot) {
          this.attachShadow({ mode: "open" });
        }
        const iconName = this.icon || "mdi:waves";
        this.shadowRoot.innerHTML = `
          <style>
            :host { display: inline-flex; align-items: center; justify-content: center; width: var(--mdc-icon-size, 24px); height: var(--mdc-icon-size, 24px); }
            svg { width: 100%; height: 100%; display: block; }
          </style>
          ${renderMdiSvg(iconName)}
        `;
      }
    }
  );
}

if (!customElements.get("ha-state-icon")) {
  customElements.define(
    "ha-state-icon",
    class extends HTMLElement {
      connectedCallback() {
        this._render();
      }
      set stateObj(val) {
        this._stateObj = val;
        this._render();
      }
      get stateObj() {
        return this._stateObj;
      }
      set icon(val) {
        this._icon = val;
        this._render();
      }
      get icon() {
        return this._icon;
      }
      _render() {
        if (!this.shadowRoot) {
          this.attachShadow({ mode: "open" });
        }
        const dc = this._stateObj?.attributes?.device_class;
        const defaultByClass = {
          timestamp: "mdi:timer-outline",
          duration: "mdi:clock-outline",
          power: "mdi:flash",
          current: "mdi:current-ac",
          temperature: "mdi:thermometer",
        };
        const iconName =
          this._icon ||
          this._stateObj?.attributes?.icon ||
          (dc && defaultByClass[dc]) ||
          "mdi:waves";
        this.shadowRoot.innerHTML = `
          <style>
            :host { display: inline-flex; align-items: center; justify-content: center; width: var(--mdc-icon-size, 24px); height: var(--mdc-icon-size, 24px); }
            svg { width: 100%; height: 100%; display: block; }
          </style>
          ${renderMdiSvg(iconName)}
        `;
      }
    }
  );
}

function defineStyled(tag, htmlStr) {
  if (customElements.get(tag)) return;
  customElements.define(
    tag,
    class extends HTMLElement {
      connectedCallback() {
        if (!this.shadowRoot) {
          const shadow = this.attachShadow({ mode: "open" });
          shadow.innerHTML = htmlStr;
        }
      }
    }
  );
}

defineStyled(
  "ha-card",
  `<style>
    :host {
      display: block;
      border-radius: 12px;
      background: var(--ha-card-background, #ffffff);
      border: 1px solid var(--ha-card-border-color, #e0e0e0);
      padding: 0;
    }
  </style><slot></slot>`
);

defineStyled(
  "ha-tile-container",
  `<style>
    :host { display: block; }
    .header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 10px 12px 10px;
    }
    .info { min-width: 0; flex: 1; }
    .features { padding: 0 12px 12px 12px; }
  </style>
  <div class="header">
    <slot name="icon"></slot>
    <div class="info"><slot name="info"></slot></div>
  </div>
  <div class="features"><slot name="features"></slot></div>`
);

defineStyled(
  "ha-tile-icon",
  `<style>
    :host {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      flex: 0 0 36px;
      border-radius: 50%;
      background: color-mix(in srgb, var(--tile-icon-color, var(--tile-color, #9e9e9e)) 20%, transparent);
      color: var(--tile-icon-color, var(--tile-color, #9e9e9e));
    }
  </style><slot name="icon"></slot><slot></slot>`
);

defineStyled(
  "ha-tile-info",
  `<style>
    :host {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    ::slotted([slot="primary"]) {
      font-size: 14px;
      font-weight: 500;
      line-height: 20px;
      letter-spacing: 0.1px;
      color: var(--primary-text-color, #212121);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    ::slotted([slot="secondary"]) {
      font-size: 12px;
      font-weight: 400;
      line-height: 16px;
      letter-spacing: 0.4px;
      color: var(--primary-text-color, #212121);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  </style><slot name="primary"></slot><slot name="secondary"></slot>`
);

defineStyled(
  "ha-control-button-group",
  `<style>
    :host {
      display: flex;
      gap: var(--control-button-group-spacing, 12px);
      height: var(--control-button-group-thickness, 42px);
    }
  </style><slot></slot>`
);

defineStyled(
  "ha-control-button",
  `<style>
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 1;
      height: 100%;
      --mdc-icon-size: 20px;
      border-radius: var(--control-button-border-radius, 12px);
      background: color-mix(
        in srgb,
        var(--control-button-background-color, #bdbdbd) calc(var(--control-button-background-opacity, 0.2) * 100%),
        transparent
      );
      color: var(--control-button-icon-color, #212121);
      cursor: pointer;
    }
  </style><slot></slot>`
);

defineStyled(
  "ha-icon-button",
  `<style>
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      color: var(--primary-text-color, #212121);
    }
  </style><slot></slot>`
);

defineStyled(
  "ha-dropdown",
  `<style>
    :host { display: inline-flex; position: relative; }
    .menu { display: none; }
  </style>
  <slot name="trigger"></slot>
  <div class="menu"><slot></slot></div>`
);

defineStyled("ha-dropdown-item", `<slot></slot>`);
defineStyled("ha-relative-time", `<span>5 minutes ago</span>`);

if (!customElements.get("ha-expansion-panel")) {
  customElements.define(
    "ha-expansion-panel",
    class extends HTMLElement {
      connectedCallback() {
        if (!this.shadowRoot) {
          const shadow = this.attachShadow({ mode: "open" });
          shadow.innerHTML = `
            <style>
              :host {
                display: block;
                border: 1px solid var(--ha-expansion-border, #e0e0e0);
                border-radius: 10px;
                background: var(--ha-expansion-bg, #ffffff);
                overflow: hidden;
              }
              .summary {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 12px 14px;
                font-size: 14px;
                font-weight: 500;
                color: var(--primary-text-color, #212121);
              }
              :host([expanded]) .summary {
                background: var(--ha-expansion-expanded-bg, #f5f5f5);
              }
              ::slotted([slot="leading-icon"]) {
                color: var(--primary-text-color, #212121);
                --mdc-icon-size: 20px;
              }
              .header-text { flex: 1; }
              .chevron {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 26px;
                height: 26px;
                border-radius: 50%;
                color: var(--primary-text-color, #212121);
                transition: transform 150ms ease;
              }
              .chevron svg { width: 20px; height: 20px; }
              :host([expanded]) .chevron {
                background: var(--ha-expansion-chevron-bg, #e4e4e4);
                transform: rotate(180deg);
              }
              .body { display: none; padding: 14px 16px 14px; }
              :host([expanded]) .body { display: block; }
            </style>
            <div class="summary">
              <slot name="leading-icon"></slot>
              <span class="header-text"></span>
              <span class="chevron">${renderMdiSvg("mdi:chevron-down")}</span>
            </div>
            <div class="body"><slot></slot></div>
          `;
        }
        this._sync();
      }
      set header(val) {
        this._header = val;
        this._sync();
      }
      get header() {
        return this._header;
      }
      set expanded(val) {
        if (val) this.setAttribute("expanded", "");
        else this.removeAttribute("expanded");
      }
      get expanded() {
        return this.hasAttribute("expanded");
      }
      _sync() {
        const el = this.shadowRoot?.querySelector(".header-text");
        if (el) el.textContent = this._header || "";
      }
    }
  );
}

if (!customElements.get("ha-adaptive-dialog")) {
  customElements.define(
    "ha-adaptive-dialog",
    class extends HTMLElement {
      connectedCallback() {
        if (!this.shadowRoot) {
          const shadow = this.attachShadow({ mode: "open" });
          shadow.innerHTML = `
            <style>
              :host {
                display: inline-block;
              }
              .dialog {
                background: var(--ha-dialog-bg, #ffffff);
                border-radius: 28px;
                width: 580px;
                box-shadow: var(--ha-dialog-shadow, 0 8px 32px rgba(0, 0, 0, 0.16));
                border: 1px solid var(--ha-dialog-border, rgba(0, 0, 0, 0.08));
                overflow: hidden;
              }
              .header {
                display: flex;
                align-items: center;
                padding: 18px 20px 8px;
                gap: 12px;
              }
              .close-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 36px;
                height: 36px;
                color: var(--primary-text-color, #212121);
              }
              .close-btn svg { width: 22px; height: 22px; }
              .title {
                flex: 1;
                font-size: 20px;
                font-weight: 500;
                color: var(--primary-text-color, #212121);
              }
              .actions {
                display: flex;
                align-items: center;
                gap: 6px;
              }
              .body {
                padding: 0 24px 24px;
              }
            </style>
            <div class="dialog" role="dialog">
              <div class="header">
                <span class="close-btn">${renderMdiSvg("mdi:close")}</span>
                <span class="title"></span>
                <div class="actions"><slot name="headerActionItems"></slot></div>
              </div>
              <div class="body"><slot></slot></div>
            </div>
          `;
        }
        this._sync();
      }
      set headerTitle(val) {
        this._headerTitle = val;
        this._sync();
      }
      get headerTitle() {
        return this._headerTitle;
      }
      _sync() {
        const el = this.shadowRoot?.querySelector(".title");
        if (el) el.textContent = this._headerTitle || "";
      }
    }
  );
}

// Visual ha-form renderer that reads the real schema, data, and computeLabel from switcher-boiler-card-editor.
if (!customElements.get("ha-form")) {
  customElements.define(
    "ha-form",
    class extends HTMLElement {
      set hass(val) {
        this._hass = val;
        this._render();
      }
      get hass() {
        return this._hass;
      }
      set data(val) {
        this._data = val;
        this._render();
      }
      get data() {
        return this._data;
      }
      set schema(val) {
        this._schema = val;
        this._render();
      }
      get schema() {
        return this._schema;
      }
      set computeLabel(val) {
        this._computeLabel = val;
        this._render();
      }
      get computeLabel() {
        return this._computeLabel;
      }
      set computeHelper(val) {
        this._computeHelper = val;
        this._render();
      }

      _formatValue(field, rawValue) {
        if (!rawValue) return "";
        if (field.selector?.entity && this._hass?.states?.[rawValue]) {
          return this._hass.states[rawValue].attributes?.friendly_name || rawValue;
        }
        if (field.selector?.select && !field.selector.select.multiple) {
          const opt = (field.selector.select.options || []).find((o) => o.value === rawValue);
          return opt ? opt.label : String(rawValue);
        }
        return String(rawValue);
      }

      _renderField(field) {
        if (field.type === "grid" && Array.isArray(field.schema)) {
          return `<div class="grid-row">${field.schema.map((sub) => this._renderField(sub)).join("")}</div>`;
        }
        const label = this._computeLabel ? this._computeLabel(field) : field.name;
        const val = this._data?.[field.name];
        const sel = field.selector || {};

        if (sel.boolean !== undefined) {
          const checked = Boolean(val);
          return `
            <div class="switch-row">
              <span class="switch-label">${label}</span>
              <span class="ha-switch ${checked ? "on" : ""}">
                <span class="ha-switch-thumb"></span>
              </span>
            </div>
          `;
        }

        if (sel.number !== undefined) {
          const min = sel.number.min ?? 0;
          const max = sel.number.max ?? 100;
          const numVal = Number(val ?? min);
          const pct = max > min ? Math.max(0, Math.min(100, ((numVal - min) / (max - min)) * 100)) : 0;
          return `
            <div class="slider-field">
              <div class="slider-header">
                <span class="slider-label">${label}</span>
                <span class="slider-value">${numVal}</span>
              </div>
              <div class="slider-track">
                <div class="slider-fill" style="width:${pct}%"></div>
                <div class="slider-thumb" style="left:${pct}%"></div>
              </div>
            </div>
          `;
        }

        if (sel.entity_name !== undefined) {
          const parts =
            typeof val === "string"
              ? val
                ? [{ type: "text", text: val }]
                : []
              : Array.isArray(val)
                ? val
                : val
                  ? [val]
                  : [{ type: "entity" }];
          const partLabels = { entity: "Entity", device: "Device", area: "Area", floor: "Floor" };
          const chips = parts
            .map((part) => {
              const text = part.type === "text" ? `"${part.text}"` : partLabels[part.type] || part.type;
              return `
                <span class="reorder-chip">
                  <span class="chip-drag">${renderMdiSvg("mdi:drag-horizontal-variant")}</span>
                  <span class="chip-text">${text}</span>
                  <span class="chip-x">${renderMdiSvg("mdi:close")}</span>
                </span>
              `;
            })
            .join("");
          return `
            <div class="external-label-field">
              <div class="external-label">${label}</div>
              <div class="reorder-box">
                ${chips}
                <span class="add-chip">${renderMdiSvg("mdi:plus")}<span>Add</span></span>
              </div>
            </div>
          `;
        }

        if (sel.select?.multiple) {
          const options = sel.select.options || [];
          const selected = Array.isArray(val) ? val : [];
          const helper = this._computeHelper?.(field);
          const chips = selected
            .map((key) => {
              const opt = options.find((o) => o.value === key);
              const text = opt ? opt.label : key;
              return `
                <span class="reorder-chip">
                  <span class="chip-drag">${renderMdiSvg("mdi:drag-horizontal-variant")}</span>
                  <span class="chip-text">${text}</span>
                  <span class="chip-x">${renderMdiSvg("mdi:close")}</span>
                </span>
              `;
            })
            .join("");
          return `
            <div class="external-label-field">
              <div class="external-label">${label}</div>
              <div class="reorder-box">
                ${chips}
                <span class="add-chip">${renderMdiSvg("mdi:plus")}<span>Add</span></span>
              </div>
              ${helper ? `<div class="external-helper">${helper}</div>` : ""}
            </div>
          `;
        }

        const displayVal = this._formatValue(field, val);
        if (sel.entity !== undefined && field.name === "entity") {
          return `
            <div class="external-label-field">
              <div class="external-label">${label}</div>
              <div class="filled-field entity-field">
                <span class="field-leading">${renderMdiSvg("mdi:light-switch")}</span>
                <div class="field-body">
                  <div class="field-value">${displayVal}</div>
                </div>
                <span class="field-clear">${renderMdiSvg("mdi:close")}</span>
                <span class="field-triangle">${renderMdiSvg("mdi:menu-down")}</span>
              </div>
            </div>
          `;
        }

        let leading = "";
        if (sel.icon !== undefined) {
          leading = `<span class="field-leading">${renderMdiSvg(val || "mdi:waves")}</span>`;
        } else if (sel.ui_color !== undefined) {
          const colorDot = val === "red" || !val ? "#f44336" : val;
          leading = `<span class="color-dot" style="background:${colorDot}"></span>`;
        }

        const hasDropdown = Boolean(sel.entity || sel.select || sel.ui_color || sel.icon);
        const clearBtn =
          displayVal && (sel.entity || sel.icon)
            ? `<span class="field-clear">${renderMdiSvg("mdi:close")}</span>`
            : "";
        const trailing = hasDropdown
          ? `<span class="field-triangle">${renderMdiSvg("mdi:menu-down")}</span>`
          : "";

        return `
          <div class="filled-field">
            ${leading}
            <div class="field-body">
              <div class="field-label">${label}</div>
              <div class="field-value">${displayVal || (sel.ui_color ? "Red" : "")}</div>
            </div>
            ${clearBtn}${trailing}
          </div>
        `;
      }

      _render() {
        if (!this._schema) return;
        if (!this.shadowRoot) {
          this.attachShadow({ mode: "open" });
        }
        const fieldsHtml = this._schema.map((f) => this._renderField(f)).join("");
        this.shadowRoot.innerHTML = `
          <style>
            :host { display: block; font-family: var(--ha-font-family-body, Roboto, sans-serif); }
            .form-stack { display: flex; flex-direction: column; gap: 14px; }
            .grid-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
            .filled-field {
              display: flex;
              align-items: center;
              gap: 10px;
              min-height: 52px;
              padding: 7px 12px;
              background: var(--ha-form-field-bg, #f5f5f5);
              border-bottom: 1px solid var(--ha-form-field-border, rgba(0, 0, 0, 0.38));
              border-radius: 4px 4px 0 0;
            }
            .field-leading {
              display: inline-flex;
              width: 22px;
              height: 22px;
              color: var(--editor-icon-color, #5f6368);
              flex: 0 0 auto;
            }
            .field-leading svg { width: 100%; height: 100%; }
            .color-dot {
              width: 20px;
              height: 20px;
              border-radius: 50%;
              flex: 0 0 auto;
            }
            .field-body {
              flex: 1;
              min-width: 0;
              display: flex;
              flex-direction: column;
              gap: 2px;
            }
            .field-label {
              font-size: 11px;
              color: var(--secondary-text-color, #727272);
              line-height: 1.2;
            }
            .field-value {
              font-size: 14px;
              color: var(--primary-text-color, #212121);
              line-height: 1.3;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .field-clear, .field-triangle {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              width: 18px;
              height: 18px;
              color: var(--editor-icon-color, #5f6368);
              flex: 0 0 auto;
            }
            .field-clear svg, .field-triangle svg { width: 100%; height: 100%; }
            .external-label-field {
              display: flex;
              flex-direction: column;
              gap: 8px;
            }
            .external-helper { font-size: 12px; opacity: 0.7; padding-top: 4px; }
            .external-label {
              font-size: 14px;
              font-weight: 500;
              color: var(--primary-text-color, #212121);
              line-height: 1.3;
            }
            .reorder-box {
              display: flex;
              flex-wrap: wrap;
              align-items: center;
              gap: 8px;
              min-height: 52px;
              padding: 10px 12px;
              background: var(--ha-form-field-bg, #f5f5f5);
              border-bottom: 1px solid var(--ha-form-field-border, rgba(0, 0, 0, 0.38));
              border-radius: 4px 4px 0 0;
            }
            .reorder-chip {
              display: inline-flex;
              align-items: center;
              gap: 6px;
              height: 30px;
              padding: 0 10px;
              border-radius: 15px;
              background: var(--ha-form-chip-bg, #dcdcdc);
              font-size: 13px;
              color: var(--primary-text-color, #212121);
            }
            .chip-drag, .chip-x {
              display: inline-flex;
              width: 15px;
              height: 15px;
              color: var(--ha-form-chip-icon, #424242);
            }
            .chip-drag svg, .chip-x svg { width: 100%; height: 100%; }
            .add-chip {
              display: inline-flex;
              align-items: center;
              gap: 4px;
              height: 30px;
              padding: 0 12px 0 10px;
              border-radius: 15px;
              background: var(--ha-form-add-bg, #e1f5fe);
              color: var(--ha-form-add-color, #0288d1);
              font-size: 13px;
              font-weight: 500;
            }
            .add-chip svg { width: 16px; height: 16px; }
            .switch-row {
              display: flex;
              align-items: center;
              justify-content: space-between;
              padding: 4px 2px;
            }
            .switch-label {
              font-size: 14px;
              color: var(--primary-text-color, #212121);
            }
            .ha-switch {
              position: relative;
              width: 44px;
              height: 24px;
              border-radius: 12px;
              background: var(--ha-form-switch-off-bg, #bdbdbd);
              display: inline-block;
            }
            .ha-switch.on {
              background: rgba(3, 169, 244, 0.5);
            }
            .ha-switch-thumb {
              position: absolute;
              top: 2px;
              left: 2px;
              width: 20px;
              height: 20px;
              border-radius: 50%;
              background: var(--ha-form-switch-thumb-bg, #ffffff);
              box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
            }
            .ha-switch.on .ha-switch-thumb {
              left: 22px;
              background: #03a9f4;
            }
            .slider-field {
              display: flex;
              flex-direction: column;
              gap: 8px;
              padding: 4px 2px;
            }
            .slider-header {
              display: flex;
              justify-content: space-between;
              font-size: 13px;
              color: var(--primary-text-color, #212121);
            }
            .slider-value {
              color: var(--secondary-text-color, #727272);
              font-variant-numeric: tabular-nums;
            }
            .slider-track {
              position: relative;
              height: 4px;
              border-radius: 2px;
              background: var(--ha-form-slider-track-bg, #d7eefa);
            }
            .slider-fill {
              position: absolute;
              inset: 0 auto 0 0;
              border-radius: 2px;
              background: #03a9f4;
            }
            .slider-thumb {
              position: absolute;
              top: 50%;
              width: 14px;
              height: 14px;
              border-radius: 50%;
              background: #03a9f4;
              transform: translate(-50%, -50%);
            }
          </style>
          <div class="form-stack">${fieldsHtml}</div>
        `;
      }
    }
  );
}

window.loadCardHelpers = async () => ({
  createCardElement: async () => document.createElement("div"),
  createCardFeatureElement: async () => document.createElement("div"),
});

const LOCALIZATIONS = {
  "component.switch.entity_component._.state.on": "On",
  "component.switch.entity_component._.state.off": "Off",
  "component.sensor.entity_component.current.name": "Current",
  "component.sensor.entity_component.power.name": "Power",
  "component.sensor.entity_component.temperature.name": "Temperature",
  "ui.panel.lovelace.editor.card.tile.color": "Color",
  "ui.panel.lovelace.editor.card.tile.content": "Content",
  "ui.panel.lovelace.editor.card.tile.state_content": "State content",
  "ui.panel.lovelace.editor.card.config.optional": "optional",
  "ui.panel.lovelace.editor.card.generic.entity": "Entity",
  "ui.panel.lovelace.editor.card.generic.name": "Name",
  "ui.panel.lovelace.editor.card.generic.icon": "Icon",
  "ui.dialogs.more_info_control.history": "History",
  "ui.dialogs.more_info_control.settings": "Settings",
  "ui.dialogs.more_info_control.related": "Related",
  "ui.dialogs.more_info_control.info": "Info",
  "ui.common.menu": "Menu",
};

function makeEntity(entityId, state, attributes = {}) {
  const now = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  return {
    entity_id: entityId,
    state,
    attributes,
    last_changed: now,
    last_updated: now,
    context: { id: "screenshot-mock", parent_id: null, user_id: null },
  };
}

function createMockStates() {
  const shutdownIso = new Date(Date.now() + 25 * 60 * 1000).toISOString();
  return {
    "switch.switcher_boiler": makeEntity("switch.switcher_boiler", "on", {
      friendly_name: "Switcher Boiler",
      icon: "mdi:waves",
    }),
    "sensor.switcher_boiler_shutdown_time": makeEntity(
      "sensor.switcher_boiler_shutdown_time",
      shutdownIso,
      { friendly_name: "Switcher Shutdown Time", device_class: "timestamp" }
    ),
    "sensor.switcher_boiler_auto_off": makeEntity(
      "sensor.switcher_boiler_auto_off",
      "300",
      {
        friendly_name: "Switcher Auto-off",
        device_class: "duration",
        unit_of_measurement: "min",
      }
    ),
    "sensor.switcher_boiler_power_consumption": makeEntity(
      "sensor.switcher_boiler_power_consumption",
      "2560",
      {
        friendly_name: "Switcher Power",
        device_class: "power",
        unit_of_measurement: "W",
      }
    ),
    "sensor.switcher_boiler_electric_current": makeEntity(
      "sensor.switcher_boiler_electric_current",
      "11.8",
      {
        friendly_name: "Switcher Current",
        device_class: "current",
        unit_of_measurement: "A",
      }
    ),
    "sensor.boiler_temperature": makeEntity("sensor.boiler_temperature", "58.5", {
      friendly_name: "Boiler Water Temperature",
      unit_of_measurement: "°C",
      device_class: "temperature",
    }),
  };
}

function createSharedConfig() {
  return {
    type: "custom:switcher-boiler-card",
    entity: "switch.switcher_boiler",
    primary: "Boiler",
    icon: "mdi:waves",
    shutdown_time: "sensor.switcher_boiler_shutdown_time",
    shutdown_time_format: "short",
    auto_off: "sensor.switcher_boiler_auto_off",
    auto_off_time_format: "short",
    current: "sensor.switcher_boiler_electric_current",
    power: "sensor.switcher_boiler_power_consumption",
    icon_sensor: "sensor.boiler_temperature",
    on_secondary: [
      { type: "sensor", sensor: "shutdown_time" },
      { type: "sensor", sensor: "current" },
    ],
    off_secondary: [{ type: "state" }],
    color_thresholds: true,
    cold_threshold: 20,
    hot_threshold: 50,
    temp_resolution: 1,
    timer_values: ["15", "30", "45", "60"],
    show_buttons: true,
  };
}

let activeDarkMode = false;

function createMockHass(states, darkMode = activeDarkMode) {
  return {
    states,
    themes: { darkMode },
    user: { is_admin: true },
    locale: { language: "en" },
    localize: (key) => LOCALIZATIONS[key] ?? "",
    formatEntityState: (stateObj) => {
      if (!stateObj) return "";
      if (stateObj.entity_id.startsWith("switch.")) {
        return stateObj.state === "on" ? "On" : "Off";
      }
      const num = Number(stateObj.state);
      const unit = stateObj.attributes?.unit_of_measurement;
      if (Number.isFinite(num) && unit) {
        const formatted = new Intl.NumberFormat("en-US").format(num);
        return `${formatted} ${unit}`;
      }
      return stateObj.state;
    },
    callService: async () => {},
  };
}

window.__screenshots = {
  setTheme(theme) {
    activeDarkMode = theme === "dark";
    if (activeDarkMode) {
      document.documentElement.dataset.theme = "dark";
    } else {
      delete document.documentElement.dataset.theme;
    }
  },

  async mountCard() {
    const stage = document.getElementById("stage");
    stage.className = "mode-card";
    stage.innerHTML = "";

    const hass = createMockHass(createMockStates());
    const card = document.createElement("switcher-boiler-card");
    card.hass = hass;
    card.setConfig(createSharedConfig());
    stage.appendChild(card);

    await customElements.whenDefined("switcher-boiler-card");
    await card.updateComplete;
    return card;
  },

  async mountEditor() {
    const stage = document.getElementById("stage");
    stage.className = "mode-editor";
    stage.innerHTML = `
      <div class="ha-editor-dialog" id="editor-capture">
        <div class="ha-editor-header">
          <ha-icon icon="mdi:close"></ha-icon>
          <span class="ha-editor-header-title">Switcher Boiler card configuration</span>
          <ha-icon icon="mdi:help-circle-outline"></ha-icon>
        </div>
        <div class="ha-editor-body">
          <div class="ha-editor-left">
            <div class="ha-editor-tabs">
              <div class="ha-editor-tab active">Config</div>
              <div class="ha-editor-tab">Visibility</div>
              <div class="ha-editor-tab">Layout</div>
            </div>
            <div class="ha-editor-form-wrap" id="editor-mount"></div>
          </div>
          <div class="ha-editor-right">
            <div class="ha-editor-preview" id="preview-mount"></div>
          </div>
        </div>
        <div class="ha-editor-footer">
          <span class="ha-btn-text">Show code editor</span>
          <div class="ha-editor-footer-actions">
            <span class="ha-btn-text">Cancel</span>
            <span class="ha-btn-pill">Save</span>
          </div>
        </div>
      </div>
    `;

    const hass = createMockHass(createMockStates());
    const config = createSharedConfig();

    const editor = document.createElement("switcher-boiler-card-editor");
    editor.hass = hass;
    editor.setConfig(config);
    document.getElementById("editor-mount").appendChild(editor);

    const preview = document.createElement("switcher-boiler-card");
    preview.hass = hass;
    preview.setConfig(config);
    document.getElementById("preview-mount").appendChild(preview);

    await Promise.all([
      customElements.whenDefined("switcher-boiler-card-editor"),
      customElements.whenDefined("switcher-boiler-card"),
    ]);
    await editor.updateComplete;
    await preview.updateComplete;

    // Open the Content expansion panel as requested
    const contentPanel = editor.shadowRoot?.querySelector(
      'ha-expansion-panel[data-section="content"]'
    );
    if (contentPanel) {
      contentPanel.expanded = true;
    }
    await editor.updateComplete;
  },

  async mountPopup() {
    const stage = document.getElementById("stage");
    stage.className = "mode-popup";
    stage.innerHTML = "";

    const hass = createMockHass(createMockStates());
    const dialog = document.createElement("switcher-boiler-more-info-dialog");
    dialog.hass = hass;
    dialog.config = createSharedConfig();
    dialog.open = true;
    dialog.timerValue = "15";
    dialog.now = Date.now();
    stage.appendChild(dialog);

    await customElements.whenDefined("switcher-boiler-more-info-dialog");
    await dialog.updateComplete;
    return dialog;
  },
};
