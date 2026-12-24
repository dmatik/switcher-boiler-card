// Lightweight Home Assistant frontend stub & 100% in-memory Switcher mock controller.
// No real Switcher device or Home Assistant backend is ever contacted.

function defineStub(tag, renderHtml) {
  if (customElements.get(tag)) return;
  customElements.define(
    tag,
    class extends HTMLElement {
      connectedCallback() {
        if (renderHtml && !this.shadowRoot) {
          const shadow = this.attachShadow({ mode: "open" });
          shadow.innerHTML = renderHtml;
        }
      }
    }
  );
}

defineStub(
  "ha-card",
  `<style>:host { display: block; border-radius: 12px; background: #fff; padding: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.08); }</style><slot></slot>`
);
defineStub(
  "ha-tile-container",
  `<div class="container"><slot name="icon"></slot><slot name="info"></slot><slot name="features"></slot></div>`
);
defineStub("ha-tile-icon", `<slot name="icon"></slot><slot></slot>`);
defineStub("ha-tile-info", `<slot name="primary"></slot><slot name="secondary"></slot>`);
defineStub(
  "ha-control-button-group",
  `<style>:host { display: flex; gap: 12px; margin-top: 8px; }</style><slot></slot>`
);
defineStub(
  "ha-control-button",
  `<style>:host { display: inline-flex; align-items: center; justify-content: center; flex: 1; height: 42px; cursor: pointer; background: var(--control-button-background-color, #eee); color: var(--control-button-icon-color, #212121); border-radius: 12px; }</style><slot></slot>`
);
defineStub("ha-state-icon", `<slot></slot>`);
defineStub("ha-icon", `<slot></slot>`);
defineStub("ha-form", `<div class="ha-form-stub"></div>`);
defineStub("hui-warning", `<div class="warning" style="color: #b71c1c;"><slot></slot></div>`);
defineStub("ha-icon-button", `<button type="button" style="background:none;border:none;cursor:pointer;padding:4px;"><slot></slot></button>`);
defineStub("ha-dropdown", `<div class="dropdown"><slot name="trigger"></slot><div class="menu"><slot></slot></div></div>`);
defineStub("ha-dropdown-item", `<div class="dropdown-item"><slot></slot></div>`);
defineStub("ha-relative-time", `<span class="relative-time">just now</span>`);

if (!customElements.get("ha-expansion-panel")) {
  customElements.define(
    "ha-expansion-panel",
    class extends HTMLElement {
      connectedCallback() {
        if (!this.shadowRoot) {
          const shadow = this.attachShadow({ mode: "open" });
          shadow.innerHTML = `
            <style>
              :host { display: block; border: 1px solid #e0e0e0; border-radius: 8px; }
              .summary { display: flex; align-items: center; gap: 8px; padding: 12px 16px; cursor: pointer; font-weight: 500; }
              .header-text { flex: 1; }
              .body { display: none; padding: 0 16px 12px; }
              :host([expanded]) .body { display: block; }
            </style>
            <div class="summary" role="button" tabindex="0">
              <slot name="leading-icon"></slot>
              <span class="header-text"></span>
              <span class="chevron">▾</span>
            </div>
            <div class="body"><slot></slot></div>
          `;
          shadow.querySelector(".summary").addEventListener("click", () => {
            this.expanded = !this.expanded;
          });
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
        if (val) {
          this.setAttribute("expanded", "");
        } else {
          this.removeAttribute("expanded");
        }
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
              :host { display: block; position: fixed; inset: 0; background: rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; z-index: 100; }
              .dialog { background: #fff; border-radius: 16px; min-width: 320px; max-width: 480px; width: 90%; box-shadow: 0 8px 24px rgba(0,0,0,0.2); overflow: hidden; }
              .header { display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid #eee; gap: 8px; }
              .title { flex: 1; font-weight: 500; font-size: 18px; }
              .actions { display: flex; align-items: center; gap: 4px; }
              .body { padding: 16px; }
            </style>
            <div class="dialog" role="dialog">
              <div class="header">
                <button class="close-btn" type="button" aria-label="Close">✕</button>
                <span class="title"></span>
                <div class="actions"><slot name="headerActionItems"></slot></div>
              </div>
              <div class="body"><slot></slot></div>
            </div>
          `;
          shadow.querySelector(".close-btn").addEventListener("click", () => {
            this.dispatchEvent(new CustomEvent("closed", { bubbles: true, composed: true }));
          });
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
        const titleEl = this.shadowRoot?.querySelector(".title");
        if (titleEl) titleEl.textContent = this._headerTitle || "";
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
  "ui.panel.lovelace.editor.card.config.optional": "Optional",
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
  const now = new Date().toISOString();
  return {
    entity_id: entityId,
    state,
    attributes,
    last_changed: now,
    last_updated: now,
    context: { id: "e2e-mock", parent_id: null, user_id: null },
  };
}

window.__e2e = {
  serviceCalls: [],
  moreInfoEvents: [],
  configChangedEvents: [],
  mountCard(config = {}, stateOverrides = {}) {
    const stage = document.getElementById("stage");
    stage.innerHTML = "";
    this.serviceCalls = [];
    this.moreInfoEvents = [];

    const states = {
      "switch.switcher_boiler": makeEntity("switch.switcher_boiler", "off", {
        friendly_name: "Switcher Boiler",
        icon: "mdi:water-boiler",
      }),
      "sensor.switcher_boiler_remaining_time": makeEntity(
        "sensor.switcher_boiler_remaining_time",
        "unknown",
        { device_class: "timestamp" }
      ),
      "sensor.switcher_boiler_auto_off": makeEntity(
        "sensor.switcher_boiler_auto_off",
        "300",
        { device_class: "duration", unit_of_measurement: "min" }
      ),
      "sensor.switcher_boiler_power_consumption": makeEntity(
        "sensor.switcher_boiler_power_consumption",
        "0",
        { device_class: "power", unit_of_measurement: "W" }
      ),
      "sensor.switcher_boiler_electric_current": makeEntity(
        "sensor.switcher_boiler_electric_current",
        "0",
        { device_class: "current", unit_of_measurement: "A" }
      ),
      "sensor.boiler_temperature": makeEntity("sensor.boiler_temperature", "42.5", {
        unit_of_measurement: "°C",
        device_class: "temperature",
      }),
      ...stateOverrides,
    };

    const card = document.createElement("switcher-boiler-card");
    const pushHass = () => {
      card.hass = {
        states: { ...states },
        locale: { language: "en" },
        localize: (key) => LOCALIZATIONS[key] ?? "",
        formatEntityName: (stateObj, name) =>
          (Array.isArray(name) ? name : [name])
            .map((item) =>
              item.type === "text"
                ? item.text
                : item.type === "entity"
                  ? stateObj.attributes?.friendly_name ?? ""
                  : ""
            )
            .filter(Boolean)
            .join(" "),
        callService: async (domain, service, serviceData) => {
          this.serviceCalls.push({ domain, service, serviceData });
          if (domain === "homeassistant" && service === "toggle") {
            const id = serviceData.entity_id;
            const current = states[id]?.state === "on" ? "off" : "on";
            states[id] = makeEntity(id, current, states[id]?.attributes);
            states["sensor.switcher_boiler_power_consumption"] = makeEntity(
              "sensor.switcher_boiler_power_consumption",
              current === "on" ? "2500" : "0",
              { unit_of_measurement: "W" }
            );
            pushHass();
          } else if (domain === "switcher_kis" && service === "turn_on_with_timer") {
            const id = serviceData.entity_id;
            const mins = Number(serviceData.timer_minutes || 15);
            const targetIso = new Date(Date.now() + mins * 60 * 1000).toISOString();
            states[id] = makeEntity(id, "on", states[id]?.attributes);
            states["sensor.switcher_boiler_remaining_time"] = makeEntity(
              "sensor.switcher_boiler_remaining_time",
              targetIso,
              { device_class: "timestamp" }
            );
            pushHass();
          }
        },
      };
    };

    pushHass();
    card.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      name: "Boiler",
      ...config,
    });
    card.addEventListener("hass-more-info", (e) => {
      this.moreInfoEvents.push(e.detail);
    });
    stage.appendChild(card);

    return {
      updateEntity(entityId, state, attributes = {}) {
        states[entityId] = makeEntity(entityId, state, {
          ...(states[entityId]?.attributes || {}),
          ...attributes,
        });
        pushHass();
      },
    };
  },
  mountEditor(config = {}, hassOverrides = {}) {
    const stage = document.getElementById("stage");
    stage.innerHTML = "";
    this.configChangedEvents = [];

    const editor = document.createElement("switcher-boiler-card-editor");
    editor.hass = {
      states: hassOverrides.states ?? {},
      entities: hassOverrides.entities,
      locale: { language: "en" },
      localize: (key) => LOCALIZATIONS[key] ?? "",
      callService: async () => {},
    };
    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      ...config,
    });
    editor.addEventListener("config-changed", (e) => {
      this.configChangedEvents.push(e.detail);
    });
    stage.appendChild(editor);
  },
};
