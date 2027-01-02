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
  makeEntity,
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

  describe("primary and secondary information", () => {
    const LINES = ["primary", "on_secondary", "off_secondary"];
    type Form = HTMLElement & {
      data: Record<string, any>;
      schema: Array<Record<string, any>>;
    };

    const linesForm = (editor: SwitcherBoilerCardEditor) =>
      editor.shadowRoot!.querySelector(
        'ha-form[data-section="lines"]'
      ) as Form;

    function change(
      editor: SwitcherBoilerCardEditor,
      value: Record<string, unknown>
    ) {
      linesForm(editor).dispatchEvent(
        new CustomEvent("value-changed", {
          detail: { value: { ...linesForm(editor).data, ...value } },
        })
      );
    }

    async function mountWithEvents(overrides: Record<string, unknown>) {
      const editor = await mountEditor({ name: undefined, ...overrides });
      const events: Array<Record<string, any>> = [];
      editor.addEventListener("config-changed", (e) => {
        events.push((e as CustomEvent).detail.config);
      });
      return { editor, events };
    }

    it("offers the three lines as reorderable chips that accept free text", async () => {
      const { editor } = await mountWithEvents({
        power: DEFAULT_POWER_ENTITY,
      });
      const fields = linesForm(editor).schema.filter((f) =>
        LINES.includes(f.name)
      );

      expect(fields.map((f) => f.name)).toEqual(LINES);
      for (const field of fields) {
        expect(field.selector.select).toMatchObject({
          multiple: true,
          reorder: true,
          custom_value: true,
        });
        expect(
          field.selector.select.options.map((o: { value: string }) => o.value)
        ).toEqual([
          "___name:entity___",
          "___name:device___",
          "___name:area___",
          "___name:floor___",
          "___state___",
          "___sensor:power___",
        ]);
      }
    });

    it("shows default chips for unset lines without changing the config", async () => {
      const { editor, events } = await mountWithEvents({});

      expect(linesForm(editor).data).toMatchObject({
        primary: ["___name:entity___"],
        on_secondary: ["___state___"],
        off_secondary: ["___state___"],
      });
      expect(editor._config).not.toHaveProperty("primary");
      expect(events).toHaveLength(0);
    });

    it("defaults the primary chips to device and entity when they differ", async () => {
      const editor = await mountEditor({ name: undefined });
      editor.hass = createMockHass({
        formatEntityName: (_stateObj, name) =>
          (name as { type: string }).type === "device" ? "Boiler" : "Switch",
      });
      await editor.updateComplete;

      expect(linesForm(editor).data.primary).toEqual([
        "___name:device___",
        "___name:entity___",
      ]);
    });

    it("shows an old config as chips and saves it with the new keys", async () => {
      const { editor, events } = await mountWithEvents({
        name: "Boiler",
        power: DEFAULT_POWER_ENTITY,
        on_state_content: ["power"],
      });
      expect(linesForm(editor).data).toMatchObject({
        primary: ["Boiler"],
        on_secondary: ["___sensor:power___"],
      });

      change(editor, { icon: "mdi:fire" });

      expect(events[0]).toMatchObject({
        primary: "Boiler",
        on_secondary: [{ type: "sensor", sensor: "power" }],
        icon: "mdi:fire",
      });
      expect(events[0]).not.toHaveProperty("name");
      expect(events[0]).not.toHaveProperty("on_state_content");
    });

    it("keeps an untouched line exactly as it was stored", async () => {
      const primary = [{ type: "name", name: "parent_device" }];
      const { editor, events } = await mountWithEvents({
        primary,
        off_secondary: [{ type: "sensor", sensor: "power" }],
      });

      change(editor, { icon: "mdi:fire" });

      expect(events[0].primary).toEqual(primary);
      expect(events[0].off_secondary).toEqual([
        { type: "sensor", sensor: "power" },
      ]);
      expect(events[0]).not.toHaveProperty("on_secondary");
    });

    it("converts changed chips and free text to parts", async () => {
      const { editor, events } = await mountWithEvents({});

      change(editor, {
        primary: ["___name:area___", "Hot water"],
        on_secondary: [],
      });

      expect(events[0].primary).toEqual([
        { type: "name", name: "area" },
        { type: "text", text: "Hot water" },
      ]);
      expect(events[0].on_secondary).toEqual([]);
      expect(events[0]).not.toHaveProperty("off_secondary");
    });

    it("removes a cleared sensor from every line, restoring the default if it empties", async () => {
      const { editor, events } = await mountWithEvents({
        power: DEFAULT_POWER_ENTITY,
        icon_sensor: DEFAULT_TEMP_ENTITY,
        primary: [
          { type: "sensor", sensor: "power" },
          { type: "sensor", sensor: "temperature" },
        ],
        on_secondary: [{ type: "sensor", sensor: "power" }],
        off_secondary: [],
      });

      change(editor, { power: "" });

      expect(events[0].primary).toEqual([
        { type: "sensor", sensor: "temperature" },
      ]);
      expect(events[0]).not.toHaveProperty("on_secondary");
      expect(events[0].off_secondary).toEqual([]);
    });

    it("keeps the lines when a timer checkbox changes", async () => {
      const { editor, events } = await mountWithEvents({
        off_secondary: [{ type: "text", text: "Idle" }],
      });
      const checkbox = editor.shadowRoot!.querySelector(
        'input[type="checkbox"][value="90"]'
      ) as HTMLInputElement;
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event("change"));

      expect(events[0].off_secondary).toEqual([{ type: "text", text: "Idle" }]);
      expect(events[0]).not.toHaveProperty("primary");
    });
  });

  it("setConfig defaults shutdown_time_format and auto_off_time_format to short and normalizes timer_values", () => {
    const editor = new SwitcherBoilerCardEditor();
    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      timer_values: ["60", "15", "60", "0", "200", 30],
    });

    expect(editor._config.shutdown_time_format).toBe("short");
    expect(editor._config.auto_off_time_format).toBe("short");
    expect(editor._config.show_buttons).toBe(true);
    expect(editor._config.timer_values).toEqual(["15", "30", "60"]);
  });

  it("setConfig accepts a blank entity so a newly added card opens with an empty entity field", () => {
    const editor = new SwitcherBoilerCardEditor();
    expect(() =>
      editor.setConfig({ type: "custom:switcher-boiler-card", entity: "" })
    ).not.toThrow();
    expect(editor._config.entity).toBe("");
  });

  it("setConfig uses default timer values when timer_values is omitted and preserves show_buttons: false", () => {
    const editor = new SwitcherBoilerCardEditor();
    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      shutdown_time_format: "hh:mm:ss",
      auto_off_time_format: "hh:mm",
      show_buttons: false,
    });

    expect(editor._config.shutdown_time_format).toBe("hh:mm:ss");
    expect(editor._config.auto_off_time_format).toBe("hh:mm");
    expect(editor._config.show_buttons).toBe(false);
    expect(editor._config.timer_values).toEqual(["15", "30", "45", "60"]);
  });

  it("renders entity and the three lines outside sections, followed by collapsed Sensors and Content panels", async () => {
    const editor = await mountEditor();
    const configRoot = editor.shadowRoot!.querySelector(".card-config")!;
    const children = Array.from(configRoot.children).map((el) => ({
      tag: el.tagName.toLowerCase(),
      section: el.getAttribute("data-section"),
    }));

    expect(children).toEqual([
      { tag: "ha-form", section: "entity" },
      { tag: "ha-form", section: "lines" },
      { tag: "ha-expansion-panel", section: "sensors" },
      { tag: "ha-expansion-panel", section: "content" },
    ]);

    const entityForm = configRoot.querySelector(
      'ha-form[data-section="entity"]'
    ) as HTMLElement & { schema: Array<{ name: string }> };
    expect(entityForm.schema.map((f) => f.name)).toEqual(["entity"]);

    const linesForm = configRoot.querySelector(
      'ha-form[data-section="lines"]'
    ) as HTMLElement & { schema: Array<{ name: string }> };
    expect(linesForm.schema.map((f) => f.name)).toEqual([
      "primary",
      "on_secondary",
      "off_secondary",
    ]);

    const sensorsPanel = configRoot.querySelector(
      'ha-expansion-panel[data-section="sensors"]'
    ) as HTMLElement & { header: string; expanded?: boolean };
    expect(sensorsPanel.hasAttribute("outlined")).toBe(true);
    expect(sensorsPanel.header).toBe("Sensors");
    expect(Boolean(sensorsPanel.expanded)).toBe(false);

    const contentPanel = configRoot.querySelector(
      'ha-expansion-panel[data-section="content"]'
    ) as HTMLElement & { header: string; expanded?: boolean };
    expect(contentPanel.hasAttribute("outlined")).toBe(true);
    expect(contentPanel.header).toBe("Content");
    expect(Boolean(contentPanel.expanded)).toBe(false);
    expect(contentPanel.querySelector(".timer-values")).not.toBeNull();
  });

  it("enforces device_class filters on the 4 sensor selectors and places dynamic options in Content", async () => {
    const editor = await mountEditor();
    type SchemaForm = HTMLElement & {
      schema: Array<{
        name: string;
        type?: string;
        selector?: Record<string, any>;
      }>;
    };
    const byLineName = (name: string) =>
      (
        editor.shadowRoot!.querySelector(
          'ha-form[data-section="lines"]'
        ) as SchemaForm
      ).schema.find((f) => f.name === name);
    const sensorsForm = editor.shadowRoot!.querySelector(
      'ha-expansion-panel[data-section="sensors"] ha-form'
    ) as SchemaForm;
    const contentForm = editor.shadowRoot!.querySelector(
      'ha-expansion-panel[data-section="content"] ha-form'
    ) as SchemaForm;
    const buttonsForm = editor.shadowRoot!.querySelector(
      'ha-expansion-panel[data-section="content"] ha-form.show-buttons-form'
    ) as SchemaForm;

    const bySensorName = (name: string) =>
      sensorsForm.schema.find((f) => f.name === name);
    const byContentName = (name: string) =>
      contentForm.schema.find((f) => f.name === name);

    expect(sensorsForm.schema.map((f) => f.name)).toEqual([
      "shutdown_time",
      "auto_off",
      "current",
      "power",
      "icon_sensor",
    ]);
    expect(bySensorName("shutdown_time")?.selector).toEqual({
      entity: { domain: ["sensor"], device_class: ["timestamp"] },
    });
    expect(bySensorName("auto_off")?.selector).toEqual({
      entity: { domain: ["sensor"], device_class: ["duration"] },
    });
    expect(bySensorName("current")?.selector).toEqual({
      entity: { domain: ["sensor"], device_class: ["current"] },
    });
    expect(bySensorName("power")?.selector).toEqual({
      entity: { domain: ["sensor"], device_class: ["power"] },
    });
    expect(buttonsForm.schema).toEqual([
      { name: "show_buttons", selector: { boolean: {} } },
    ]);
    const contentChildren = Array.from(
      editor.shadowRoot!.querySelector(
        'ha-expansion-panel[data-section="content"] .panel-content'
      )!.children
    );
    expect(contentChildren.indexOf(buttonsForm)).toBeGreaterThan(
      contentChildren.indexOf(
        editor.shadowRoot!.querySelector(
          'ha-expansion-panel[data-section="content"] .timer-values'
        )!
      )
    );

    const baseContentNames = contentForm.schema.map((f) => f.name);
    expect(baseContentNames).toEqual([
      "icon",
      "color",
    ]);
    expect(contentForm.schema.some((f) => f.type === "grid")).toBe(false);

    // Populate shutdown_time, power, and icon_sensor -> state content & display fields appear in Content
    editor.setConfig(
      createMockConfig({
        shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
        power: DEFAULT_POWER_ENTITY,
        icon_sensor: DEFAULT_TEMP_ENTITY,
        color_thresholds: false,
      })
    );
    await editor.updateComplete;

    const withSensors = contentForm.schema.map((f) => f.name);
    expect(withSensors).toEqual([
      "icon",
      "color",
      "shutdown_time_format",
      "color_thresholds",
      "temp_resolution",
    ]);
    expect(contentForm.schema.some((f) => f.type === "grid")).toBe(false);
    expect(sensorsForm.schema.map((f) => f.name)).toEqual([
      "shutdown_time",
      "auto_off",
      "current",
      "power",
      "icon_sensor",
    ]);

    const onSelector = byLineName("on_secondary")?.selector?.select;
    expect(
      onSelector.options.map((o: { value: string }) => o.value).slice(4)
    ).toEqual([
      "___state___",
      "___sensor:shutdown_time___",
      "___sensor:power___",
      "___sensor:temperature___",
    ]);

    // Enable color_thresholds as well -> threshold grid appears in Content
    editor.setConfig(
      createMockConfig({
        icon_sensor: DEFAULT_TEMP_ENTITY,
        color_thresholds: true,
      })
    );
    await editor.updateComplete;
    expect(contentForm.schema.some((f) => f.type === "grid")).toBe(true);

    // Populate only auto_off (without shutdown_time) -> auto_off_time_format appears, shutdown_time_format does not
    editor.setConfig(
      createMockConfig({
        auto_off: DEFAULT_AUTO_OFF_ENTITY,
      })
    );
    await editor.updateComplete;
    const withAutoOffOnly = contentForm.schema.map((f) => f.name);
    expect(withAutoOffOnly).toContain("auto_off_time_format");
    expect(withAutoOffOnly).not.toContain("shutdown_time_format");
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
    expect(editor._computeLabelCallback({ name: "auto_off_time_format" })).toBe(
      "Auto-off time format (Optional)"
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
    expect(editor._computeLabelCallback({ name: "on_secondary" })).toBe(
      "Secondary information - On (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "off_secondary" })).toBe(
      "Secondary information - Off (Optional)"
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
    expect(editor._computeLabelCallback({ name: "primary" })).toBe(
      "Primary information (Optional)"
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
    expect(editor._computeLabelCallback({ name: "on_secondary" })).toBe(
      "מידע משני - פעיל (Optional)"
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
    const linesForm = editor.shadowRoot!.querySelector(
      'ha-form[data-section="lines"]'
    ) as unknown as { schema: Array<{ name: string; selector?: { select?: { options: Array<{ value: string; label: string }> } } }> };
    const onStateField = linesForm.schema.find(
      (f) => f.name === "on_secondary"
    );
    expect(onStateField?.selector?.select?.options[4]).toEqual({
      value: "___state___",
      label: "מצב",
    });
    expect(
      editor.shadowRoot!.querySelector(".timer-values-label")?.textContent?.trim()
    ).toBe("ערכי טיימר (דקות) (Optional)");
    expect(
      (
        editor.shadowRoot!.querySelector(
          'ha-expansion-panel[data-section="sensors"]'
        ) as HTMLElement & { header: string }
      ).header
    ).toBe("חיישנים");
    expect(
      (
        editor.shadowRoot!.querySelector(
          'ha-expansion-panel[data-section="content"]'
        ) as HTMLElement & { header: string }
      ).header
    ).toBe("תוכן");
  });

  it("re-renders when hass is assigned after setConfig", async () => {
    const editor = document.createElement(
      "switcher-boiler-card-editor"
    ) as SwitcherBoilerCardEditor;
    editor.setConfig(createMockConfig());
    document.body.appendChild(editor);
    await editor.updateComplete;

    expect(editor.shadowRoot!.querySelector(".card-config")).toBeNull();

    editor.hass = createMockHass();
    await editor.updateComplete;

    expect(editor.shadowRoot!.querySelector(".card-config")).not.toBeNull();
  });

  it("handles non-array and non-integer timer_values safely in setConfig", () => {
    const editor = new SwitcherBoilerCardEditor();
    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      timer_values: "30" as unknown as string[],
    });
    expect(editor._config.timer_values).toEqual(["15", "30", "45", "60"]);

    editor.setConfig({
      type: "custom:switcher-boiler-card",
      entity: "switch.switcher_boiler",
      timer_values: ["15.7", "30"],
    });
    expect(editor._config.timer_values).toEqual(["30"]);
    expect(editor._config.cold_threshold).toBe(20);
    expect(editor._config.hot_threshold).toBe(50);
    expect(editor._config.temp_resolution).toBe(1);
  });

  it("groups timer checkboxes with role=group and uses withOptional consistently", async () => {
    const editor = await mountEditor();
    const timerGroup = editor.shadowRoot!.querySelector(".timer-values");
    expect(timerGroup?.getAttribute("role")).toBe("group");
    expect(timerGroup?.getAttribute("aria-labelledby")).toBe(
      "timer-values-label"
    );

    (editor as unknown as { hass: unknown }).hass = createMockHass({
      localize: () => "",
    });
    expect(editor._computeLabelCallback({ name: "primary" })).toBe(
      "Primary information (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "color" })).toBe(
      "Color (Optional)"
    );
    expect(editor._computeLabelCallback({ name: "name" })).toBe(
      "name (Optional)"
    );
  });

  describe("auto-populating sensors when main entity changes", () => {
    const SWITCH_B = "switch.switcher_guest";
    const SHUTDOWN_B = "sensor.switcher_guest_shutdown_time";
    const AUTO_OFF_B = "sensor.switcher_guest_auto_off";
    const CURRENT_B = "sensor.switcher_guest_electric_current";
    const POWER_B = "sensor.switcher_guest_power_consumption";
    const TEMP_B = "sensor.switcher_guest_temperature";
    const OTHER_DEVICE_POWER = "sensor.switcher_other_power";
    const OTHER_PLATFORM_CURRENT = "sensor.mqtt_guest_current";

    function createRegistryHass(options: {
      disableAutoOff?: boolean;
      omitPowerState?: boolean;
      switchPlatform?: string;
      includeDuplicatePower?: boolean;
      omitDeviceId?: boolean;
    } = {}) {
      const states = {
        [SWITCH_B]: makeEntity(SWITCH_B, "off"),
        [SHUTDOWN_B]: makeEntity(SHUTDOWN_B, "2026-01-01T13:00:00Z", {
          device_class: "timestamp",
        }),
        [AUTO_OFF_B]: makeEntity(AUTO_OFF_B, "120", {
          device_class: "duration",
        }),
        [CURRENT_B]: makeEntity(CURRENT_B, "10", {
          device_class: "current",
        }),
        ...(options.omitPowerState
          ? {}
          : {
              [POWER_B]: makeEntity(POWER_B, "2200", {
                device_class: "power",
              }),
            }),
        ...(options.includeDuplicatePower
          ? {
              "sensor.switcher_guest_apparent_power": makeEntity(
                "sensor.switcher_guest_apparent_power",
                "2300",
                { device_class: "power" }
              ),
            }
          : {}),
        [TEMP_B]: makeEntity(TEMP_B, "48", {
          device_class: "temperature",
        }),
        [OTHER_DEVICE_POWER]: makeEntity(OTHER_DEVICE_POWER, "900", {
          device_class: "power",
        }),
        [OTHER_PLATFORM_CURRENT]: makeEntity(OTHER_PLATFORM_CURRENT, "4", {
          device_class: "current",
        }),
      };

      const entities = {
        [SWITCH_B]: {
          entity_id: SWITCH_B,
          device_id: options.omitDeviceId ? null : "dev-guest",
          platform: options.switchPlatform ?? "switcher_kis",
        },
        [SHUTDOWN_B]: {
          entity_id: SHUTDOWN_B,
          device_id: "dev-guest",
          platform: "switcher_kis",
          translation_key: "shutdown_time",
          disabled_by: null,
        },
        [AUTO_OFF_B]: {
          entity_id: AUTO_OFF_B,
          device_id: "dev-guest",
          platform: "switcher_kis",
          translation_key: "auto_off",
          disabled_by: options.disableAutoOff ? "integration" : null,
        },
        [CURRENT_B]: {
          entity_id: CURRENT_B,
          device_id: "dev-guest",
          platform: "switcher_kis",
          translation_key: "electric_current",
          disabled_by: null,
        },
        ...(options.includeDuplicatePower
          ? {
              "sensor.switcher_guest_apparent_power": {
                entity_id: "sensor.switcher_guest_apparent_power",
                device_id: "dev-guest",
                platform: "switcher_kis",
                translation_key: "apparent_power",
                disabled_by: null,
              },
            }
          : {}),
        [POWER_B]: {
          entity_id: POWER_B,
          device_id: "dev-guest",
          platform: "switcher_kis",
          translation_key: "power_consumption",
          disabled_by: null,
        },
        [TEMP_B]: {
          entity_id: TEMP_B,
          device_id: "dev-guest",
          platform: "switcher_kis",
          translation_key: "temperature",
          disabled_by: null,
        },
        [OTHER_DEVICE_POWER]: {
          entity_id: OTHER_DEVICE_POWER,
          device_id: "dev-other",
          platform: "switcher_kis",
          translation_key: "power_consumption",
          disabled_by: null,
        },
        [OTHER_PLATFORM_CURRENT]: {
          entity_id: OTHER_PLATFORM_CURRENT,
          device_id: "dev-guest",
          platform: "mqtt",
          disabled_by: null,
        },
      };

      return createMockHass({ states, entities });
    }

    function dispatchEntityChange(
      editor: SwitcherBoilerCardEditor,
      nextConfig: Record<string, unknown>
    ) {
      const entityForm = editor.shadowRoot!.querySelector(
        'ha-form[data-section="entity"]'
      )!;
      entityForm.dispatchEvent(
        new CustomEvent("value-changed", {
          detail: { value: nextConfig },
        })
      );
    }

    it("populates all 4 enabled switcher_kis sensors when entity changes and leaves icon_sensor untouched", async () => {
      const editor = await mountEditor({ entity: "switch.other" });
      editor.hass = createRegistryHass();

      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      dispatchEntityChange(editor, { ...editor._config, entity: SWITCH_B });

      expect(events).toHaveLength(1);
      expect(events[0].config.shutdown_time).toBe(SHUTDOWN_B);
      expect(events[0].config.auto_off).toBe(AUTO_OFF_B);
      expect(events[0].config.current).toBe(CURRENT_B);
      expect(events[0].config.power).toBe(POWER_B);
      expect(events[0].config.icon_sensor).toBeUndefined();
    });

    it("skips disabled sensors and sensors missing from hass.states", async () => {
      const editor = await mountEditor({ entity: "switch.other" });
      editor.hass = createRegistryHass({
        disableAutoOff: true,
        omitPowerState: true,
      });

      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      dispatchEntityChange(editor, { ...editor._config, entity: SWITCH_B });

      expect(events).toHaveLength(1);
      expect(events[0].config.shutdown_time).toBe(SHUTDOWN_B);
      expect(events[0].config.auto_off).toBeUndefined();
      expect(events[0].config.current).toBe(CURRENT_B);
      expect(events[0].config.power).toBeUndefined();
    });

    it("does not override already-populated sensor fields or icon_sensor", async () => {
      const editor = await mountEditor({
        entity: "switch.other",
        power: "sensor.custom_power",
        icon_sensor: "sensor.custom_temp",
      });
      editor.hass = createRegistryHass();

      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      dispatchEntityChange(editor, { ...editor._config, entity: SWITCH_B });

      expect(events).toHaveLength(1);
      expect(events[0].config.shutdown_time).toBe(SHUTDOWN_B);
      expect(events[0].config.auto_off).toBe(AUTO_OFF_B);
      expect(events[0].config.current).toBe(CURRENT_B);
      expect(events[0].config.power).toBe("sensor.custom_power");
      expect(events[0].config.icon_sensor).toBe("sensor.custom_temp");
    });

    it("ignores non-switcher_kis switches and switches without device_id", async () => {
      const editor = await mountEditor({ entity: "switch.other" });
      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      editor.hass = createRegistryHass({ switchPlatform: "mqtt" });
      dispatchEntityChange(editor, { ...editor._config, entity: SWITCH_B });
      expect(events[0].config.shutdown_time).toBeUndefined();

      editor.hass = createRegistryHass({ omitDeviceId: true });
      dispatchEntityChange(editor, { ...editor._config, entity: SWITCH_B });
      expect(events[1].config.shutdown_time).toBeUndefined();
    });

    it("does not re-populate when clearing a sensor or editing another field", async () => {
      const editor = await mountEditor({
        entity: SWITCH_B,
        power: POWER_B,
      });
      editor.hass = createRegistryHass();

      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      const sensorsForm = editor.shadowRoot!.querySelector(
        'ha-expansion-panel[data-section="sensors"] ha-form'
      )!;
      sensorsForm.dispatchEvent(
        new CustomEvent("value-changed", {
          detail: { value: { ...editor._config, power: "" } },
        })
      );

      expect(events).toHaveLength(1);
      expect(events[0].config.power).toBe("");
      expect(events[0].config.shutdown_time).toBeUndefined();
    });

    it("prefers switcher_kis translation_key when multiple sensors share a device_class", async () => {
      const editor = await mountEditor({ entity: "switch.other" });
      editor.hass = createRegistryHass({ includeDuplicatePower: true });

      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      dispatchEntityChange(editor, { ...editor._config, entity: SWITCH_B });

      expect(events[0].config.power).toBe(POWER_B);
    });

    it("handles missing hass.entities gracefully", async () => {
      const editor = await mountEditor({ entity: "switch.other" });
      editor.hass = createMockHass();

      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      dispatchEntityChange(editor, { ...editor._config, entity: SWITCH_B });

      expect(events).toHaveLength(1);
      expect(events[0].config.shutdown_time).toBeUndefined();
    });
  });

  describe("MEDIUM severity hardening", () => {
    it("constrains threshold slider bounds and clamps overlapping cold/hot thresholds", async () => {
      const editor = await mountEditor({
        icon_sensor: "sensor.boiler_temp",
        color_thresholds: true,
        cold_threshold: 20,
        hot_threshold: 50,
      });

      const schema = editor._getContentSchema();
      const grid = schema.find((s) => s.type === "grid") as {
        schema: Array<{ name: string; selector: { number: { min: number; max: number } } }>;
      };
      expect(grid.schema[0].selector.number.max).toBe(49);
      expect(grid.schema[1].selector.number.min).toBe(21);

      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      // Dragging cold_threshold >= hot_threshold clamps cold_threshold below hot_threshold
      editor._valueChanged(
        new CustomEvent("value-changed", {
          detail: {
            value: {
              ...editor._config,
              cold_threshold: 60,
              hot_threshold: 50,
            },
          },
        })
      );
      expect(events[0].config.cold_threshold).toBe(49);
      expect(events[0].config.hot_threshold).toBe(50);

      // Dragging hot_threshold <= cold_threshold clamps hot_threshold above cold_threshold
      editor._valueChanged(
        new CustomEvent("value-changed", {
          detail: {
            value: {
              ...editor._config,
              cold_threshold: 49,
              hot_threshold: 30,
            },
          },
        })
      );
      expect(events[1].config.cold_threshold).toBe(49);
      expect(events[1].config.hot_threshold).toBe(50);
    });

    it("rejects booleans and arrays in editor timer_values normalization", async () => {
      const editor = await mountEditor({
        timer_values: [true, false, null, [30]] as unknown as string[],
      });
      expect(editor._config.timer_values).toEqual(["15", "30", "45", "60"]);
    });

    it("normalizes empty-string thresholds, memoizes schemas, and keeps checkboxes synced", async () => {
      const editor = await mountEditor({
        icon_sensor: "sensor.boiler_temp",
        color_thresholds: true,
        cold_threshold: "" as unknown as number,
        hot_threshold: "" as unknown as number,
        temp_resolution: "" as unknown as number,
        timer_values: ["15"],
      });

      expect(editor._config.cold_threshold).toBe(20);
      expect(editor._config.hot_threshold).toBe(50);
      expect(editor._config.temp_resolution).toBe(1);

      // Memoized content schema returns identical reference across unrelated hass updates
      const schemaBefore = editor._getContentSchema();
      editor.hass = createMockHass({
        states: { "sensor.unrelated": makeEntity("sensor.unrelated", "123") },
      });
      await editor.updateComplete;
      expect(editor._getContentSchema()).toBe(schemaBefore);

      // Non-numeric thresholds do not produce NaN slider bounds
      editor._config = {
        ...editor._config,
        cold_threshold: "abc" as unknown as number,
        hot_threshold: "xyz" as unknown as number,
      };
      const safeSchema = editor._getContentSchema();
      const grid = safeSchema.find((s) => s.type === "grid") as {
        schema: Array<{ selector: { number: { min: number; max: number } } }>;
      };
      expect(Number.isFinite(grid.schema[0].selector.number.max)).toBe(true);
      expect(Number.isFinite(grid.schema[1].selector.number.min)).toBe(true);

      // Boundary 80/80 in _valueChanged never emits cold === hot
      const events: Array<{ config: Record<string, unknown> }> = [];
      editor.addEventListener("config-changed", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });
      editor._valueChanged(
        new CustomEvent("value-changed", {
          detail: {
            value: {
              ...editor._config,
              cold_threshold: 80,
              hot_threshold: 80,
            },
          },
        })
      );
      expect(events[0].config.cold_threshold).toBe(79);
      expect(events[0].config.hot_threshold).toBe(80);

      // Unchecking the last timer checkbox normalizes to defaults and updates .checked property
      editor.setConfig({
        ...editor._config,
        timer_values: ["15"],
      });
      await editor.updateComplete;
      const checkbox15 = editor.shadowRoot!.querySelector(
        'input[type="checkbox"][value="15"]'
      ) as HTMLInputElement;
      const checkbox30 = editor.shadowRoot!.querySelector(
        'input[type="checkbox"][value="30"]'
      ) as HTMLInputElement;
      expect(checkbox15.checked).toBe(true);
      expect(checkbox30.checked).toBe(false);

      checkbox15.checked = false;
      checkbox15.dispatchEvent(new Event("change", { bubbles: true }));
      expect(editor._config.timer_values).toEqual(["15", "30", "45", "60"]);
      await editor.updateComplete;
      expect(checkbox15.checked).toBe(true);
      expect(checkbox30.checked).toBe(true);

      // Whitespace-only, boolean, and array threshold values fall back to defaults
      editor.setConfig({
        entity: "switch.switcher_boiler",
        cold_threshold: "   " as unknown as number,
        hot_threshold: false as unknown as number,
        temp_resolution: [] as unknown as number,
      });
      expect(editor._config.cold_threshold).toBe(20);
      expect(editor._config.hot_threshold).toBe(50);
      expect(editor._config.temp_resolution).toBe(1);
    });
  });
});
