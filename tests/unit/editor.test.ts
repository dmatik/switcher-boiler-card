import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { SwitcherBoilerCardEditor } from "../../src/editor";
import {
  createMockConfig,
  createMockHass,
  DEFAULT_AUTO_OFF_ENTITY,
  DEFAULT_CURRENT_ENTITY,
  DEFAULT_POWER_ENTITY,
  DEFAULT_SHUTDOWN_TIME_ENTITY,
  DEFAULT_TEMP_ENTITY,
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

  it("setConfig defaults shutdown_time_format to short and normalizes timer_values", () => {
    const editor = new SwitcherBoilerCardEditor();
    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      timer_values: ["60", "15", "60", "0", "200", 30],
    });

    expect(editor._config.shutdown_time_format).toBe("short");
    expect(editor._config.show_buttons).toBe(true);
    expect(editor._config.timer_values).toEqual(["15", "30", "60"]);
  });

  it("setConfig uses default timer values when timer_values is omitted and preserves show_buttons: false", () => {
    const editor = new SwitcherBoilerCardEditor();
    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      shutdown_time_format: "hh:mm:ss",
      show_buttons: false,
    });

    expect(editor._config.shutdown_time_format).toBe("hh:mm:ss");
    expect(editor._config.show_buttons).toBe(false);
    expect(editor._config.timer_values).toEqual(["15", "30", "45", "60"]);
  });

  it("enforces device_class filters on the 4 sensor selectors and filters dynamic schema fields", async () => {
    const editor = await mountEditor();
    const haForm = editor.shadowRoot!.querySelector("ha-form") as HTMLElement & {
      schema: Array<{
        name: string;
        type?: string;
        selector?: Record<string, any>;
      }>;
    };

    const byName = (name: string) =>
      haForm.schema.find((f) => f.name === name);

    expect(byName("shutdown_time")?.selector).toEqual({
      entity: { domain: ["sensor"], device_class: ["timestamp"] },
    });
    expect(byName("auto_off")?.selector).toEqual({
      entity: { domain: ["sensor"], device_class: ["duration"] },
    });
    expect(byName("current")?.selector).toEqual({
      entity: { domain: ["sensor"], device_class: ["current"] },
    });
    expect(byName("power")?.selector).toEqual({
      entity: { domain: ["sensor"], device_class: ["power"] },
    });
    expect(byName("show_buttons")?.selector).toEqual({ boolean: {} });

    const baseNames = haForm.schema.map((f) => f.name);
    expect(baseNames).not.toContain("shutdown_time_format");
    expect(baseNames).not.toContain("temp_resolution");
    expect(baseNames).not.toContain("color_thresholds");
    expect(baseNames).not.toContain("on_state_content");
    expect(baseNames).not.toContain("off_state_content");
    expect(baseNames).not.toContain("timer_values");
    expect(haForm.schema.some((f) => f.type === "grid")).toBe(false);

    // Populate shutdown_time, power, and icon_sensor -> state content fields appear with only populated options
    editor.setConfig(
      createMockConfig({
        shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
        power: DEFAULT_POWER_ENTITY,
        icon_sensor: DEFAULT_TEMP_ENTITY,
        color_thresholds: false,
      })
    );
    await editor.updateComplete;

    const withSensors = haForm.schema.map((f) => f.name);
    expect(withSensors).toContain("shutdown_time_format");
    expect(withSensors).toContain("temp_resolution");
    expect(withSensors).toContain("color_thresholds");
    expect(withSensors).toContain("on_state_content");
    expect(withSensors).toContain("off_state_content");
    expect(haForm.schema.some((f) => f.type === "grid")).toBe(false);

    const onSelector = byName("on_state_content")?.selector?.select;
    expect(onSelector).toMatchObject({
      multiple: true,
      reorder: true,
      mode: "dropdown",
    });
    expect(onSelector.options.map((o: { value: string }) => o.value)).toEqual([
      "shutdown_time",
      "power",
      "temperature",
    ]);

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

  it("prunes cleared sensors from on_state_content and off_state_content on value-changed", async () => {
    const editor = await mountEditor({
      shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
      auto_off: DEFAULT_AUTO_OFF_ENTITY,
      current: DEFAULT_CURRENT_ENTITY,
      on_state_content: ["shutdown_time", "current"],
      off_state_content: ["auto_off", "current"],
    });

    const events: Array<{ config: Record<string, unknown> }> = [];
    editor.addEventListener("config-changed", (e: Event) => {
      events.push((e as CustomEvent).detail);
    });

    const haForm = editor.shadowRoot!.querySelector("ha-form")!;
    haForm.dispatchEvent(
      new CustomEvent("value-changed", {
        detail: {
          value: {
            ...editor._config,
            current: "",
          },
        },
      })
    );

    expect(events).toHaveLength(1);
    expect(events[0].config.on_state_content).toEqual(["shutdown_time"]);
    expect(events[0].config.off_state_content).toEqual(["auto_off"]);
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
    expect(editor._computeLabelCallback({ name: "shutdown_time" })).toBe(
      "Shutdown time (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "shutdown_time_format" })).toBe(
      "Shutdown time format (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "auto_off" })).toBe(
      "Auto-off (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "current" })).toBe(
      "Current (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "power" })).toBe(
      "Power (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "on_state_content" })).toBe(
      "State content - On (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "off_state_content" })).toBe(
      "State content - Off (Optional)"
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
    expect(editor._computeLabelCallback({ name: "show_buttons" })).toBe(
      "Show buttons (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "entity" })).toBe("Entity");
    expect(editor._computeLabelCallback({ name: "name" })).toBe(
      "Name (Optional)"
    );
  });

  it("uses Hebrew fallback labels when HA locale is he and keys are absent", async () => {
    const editor = await mountEditor();
    (editor as unknown as { hass: unknown }).hass = createMockHass({
      language: "he",
      localize: () => "",
    });
    expect(editor._computeLabelCallback({ name: "shutdown_time" })).toBe(
      "זמן כיבוי (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "auto_off" })).toBe(
      "כיבוי אוטומטי (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "on_state_content" })).toBe(
      "תוכן המצב - פעיל (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "icon_sensor" })).toBe(
      "חיישן אייקון (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "color_thresholds" })).toBe(
      "ספי צבע (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "cold_threshold" })).toBe(
      "סף קור"
    );
    expect(editor._computeLabelCallback({ name: "hot_threshold" })).toBe(
      "סף חום"
    );
    expect(editor._computeLabelCallback({ name: "temp_resolution" })).toBe(
      "רזולוציית טמפרטורה (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "show_buttons" })).toBe(
      "הצג כפתורים (Optional)"
    );
    await editor.updateComplete;
    editor.requestUpdate();
    await editor.updateComplete;
    expect(
      editor.shadowRoot!.querySelector(".timer-values-label")?.textContent?.trim()
    ).toBe("ערכי טיימר (דקות) (Optional)");
  });
});
