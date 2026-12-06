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
  "ui.panel.lovelace.editor.card.tile.state_content": "State content",
  "ui.panel.lovelace.editor.card.config.optional": "Optional",
  "ui.panel.lovelace.editor.card.generic.entity": "Entity",
  "ui.panel.lovelace.editor.card.generic.name": "Name",
  "ui.panel.lovelace.editor.card.generic.icon": "Icon",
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
  mountEditor(config = {}) {
    const stage = document.getElementById("stage");
    stage.innerHTML = "";
    this.configChangedEvents = [];

    const editor = document.createElement("switcher-boiler-card-editor");
    editor.hass = {
      states: {},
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
