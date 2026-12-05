import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { SwitcherBoilerCardEditor } from "../../src/editor";
import {
  createMockConfig,
  createMockHass,
  DEFAULT_TEMP_ENTITY,
  DEFAULT_TIME_LEFT_ENTITY,
  registerStubHaElements,
} from "../mocks/switcher-mock";

describe("SwitcherBoilerCardEditor", () => {
  beforeAll(() => {
    registerStubHaElements();
    if (!customElements.get("switcher-boiler-card-editor")) {
      customElements.define(
        "switcher-boiler-card-editor",
        SwitcherBoilerCardEditor
      );
    }
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  async function mountEditor(configOverrides: Record<string, unknown> = {}) {
    const editor = document.createElement(
      "switcher-boiler-card-editor"
    ) as SwitcherBoilerCardEditor & { hass: unknown };
    editor.hass = createMockHass();
    editor.setConfig(createMockConfig(configOverrides));
    document.body.appendChild(editor);
    await editor.updateComplete;
    return editor;
  }

  it("setConfig defaults time_left_format to short and normalizes timer_values", () => {
    const editor = new SwitcherBoilerCardEditor();
    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      timer_values: ["60", "15", "60", "0", "200", 30],
    });

    expect(editor._config.time_left_format).toBe("short");
    expect(editor._config.timer_values).toEqual(["15", "30", "60"]);
  });

  it("setConfig uses default timer values when timer_values is omitted", () => {
    const editor = new SwitcherBoilerCardEditor();
    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      time_left_format: "hh:mm:ss",
    });

    expect(editor._config.time_left_format).toBe("hh:mm:ss");
    expect(editor._config.timer_values).toEqual(["15", "30", "45", "60"]);
  });

  it("filters ha-form schema based on time_left, icon_sensor, and color_thresholds", async () => {
    const editor = await mountEditor();
    const haForm = editor.shadowRoot!.querySelector("ha-form") as HTMLElement & {
      schema: Array<{ name: string; type?: string }>;
    };

    const baseNames = haForm.schema.map((f) => f.name);
    expect(baseNames).not.toContain("time_left_format");
    expect(baseNames).not.toContain("temp_resolution");
    expect(baseNames).not.toContain("color_thresholds");
    expect(baseNames).not.toContain("timer_values");
    expect(haForm.schema.some((f) => f.type === "grid")).toBe(false);

    // Enable time_left and icon_sensor (without color_thresholds)
    editor.setConfig(
      createMockConfig({
        time_left: DEFAULT_TIME_LEFT_ENTITY,
        icon_sensor: DEFAULT_TEMP_ENTITY,
        color_thresholds: false,
      })
    );
    await editor.updateComplete;

    const withSensors = haForm.schema.map((f) => f.name);
    expect(withSensors).toContain("time_left_format");
    expect(withSensors).toContain("temp_resolution");
    expect(withSensors).toContain("color_thresholds");
    expect(haForm.schema.some((f) => f.type === "grid")).toBe(false);

    // Enable color_thresholds as well -> threshold grid appears
    editor.setConfig(
      createMockConfig({
        icon_sensor: DEFAULT_TEMP_ENTITY,
        color_thresholds: true,
      })
    );
    await editor.updateComplete;
    expect(haForm.schema.some((f) => f.type === "grid")).toBe(true);
  });

  it("emits config-changed with sorted timer_values when checkboxes are toggled", async () => {
    const editor = await mountEditor({ timer_values: ["15", "30"] });
    const events: Array<{ config: Record<string, unknown> }> = [];
    editor.addEventListener("config-changed", (e: Event) => {
      events.push((e as CustomEvent).detail);
    });

    const checkbox90 = editor.shadowRoot!.querySelector(
      'input[type="checkbox"][value="90"]'
    ) as HTMLInputElement;
    checkbox90.checked = true;
    checkbox90.dispatchEvent(new Event("change"));

    expect(events).toHaveLength(1);
    expect(events[0].config.timer_values).toEqual(["15", "30", "90"]);

    // Home Assistant parent editor feeds config-changed back via setConfig
    editor.setConfig(events[0].config);
    await editor.updateComplete;

    // Unchecking "15" removes it
    const checkbox15 = editor.shadowRoot!.querySelector(
      'input[type="checkbox"][value="15"]'
    ) as HTMLInputElement;
    checkbox15.checked = false;
    checkbox15.dispatchEvent(new Event("change"));

    expect(events).toHaveLength(2);
    expect(events[1].config.timer_values).toEqual(["30", "90"]);
  });

  it("_computeLabelCallback returns custom and localized labels", async () => {
    const editor = await mountEditor();
    expect(editor._computeLabelCallback({ name: "time_left" })).toBe(
      "Time Left Sensor (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "time_left_format" })).toBe(
      "Time Left Format (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "sensor_1" })).toBe(
      "Sensor 1 - On state (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "sensor_2" })).toBe(
      "Sensor 2 - On and Off state (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "icon_sensor" })).toBe(
      "Icon Sensor (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "color_thresholds" })).toBe(
      "Color Thresholds (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "cold_threshold" })).toBe(
      "Cold Threshold"
    );
    expect(editor._computeLabelCallback({ name: "hot_threshold" })).toBe(
      "Hot Threshold"
    );
    expect(editor._computeLabelCallback({ name: "temp_resolution" })).toBe(
      "Temperature Resolution (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "color" })).toBe(
      "Color (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "name" })).toBe(
      "Name (Optional)"
    );
  });
});
