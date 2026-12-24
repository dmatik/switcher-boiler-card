import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SwitcherBoilerMoreInfoDialog } from "../../src/more-info-dialog";
import {
  createMockConfig,
  createMockHass,
  DEFAULT_AUTO_OFF_ENTITY,
  DEFAULT_CURRENT_ENTITY,
  DEFAULT_ENTITY_ID,
  DEFAULT_POWER_ENTITY,
  DEFAULT_SHUTDOWN_TIME_ENTITY,
  DEFAULT_TEMP_ENTITY,
  makeEntity,
  registerStubHaElements,
} from "../mocks/switcher-mock";

describe("SwitcherBoilerMoreInfoDialog", () => {
  beforeAll(() => {
    registerStubHaElements();
    if (!customElements.get("switcher-boiler-more-info-dialog")) {
      customElements.define(
        "switcher-boiler-more-info-dialog",
        SwitcherBoilerMoreInfoDialog
      );
    }
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  async function mountDialog(
    configOverrides: Record<string, unknown> = {},
    hassOptions: Parameters<typeof createMockHass>[0] = {},
    props: Partial<{ open: boolean; timerValue: string; now: number }> = {}
  ) {
    const dialog = document.createElement(
      "switcher-boiler-more-info-dialog"
    ) as SwitcherBoilerMoreInfoDialog;
    dialog.hass = createMockHass(hassOptions);
    dialog.config = createMockConfig(configOverrides);
    dialog.open = props.open ?? true;
    dialog.timerValue = props.timerValue ?? "15";
    dialog.now = props.now ?? Date.now();
    document.body.appendChild(dialog);
    await dialog.updateComplete;
    return dialog;
  }

  it("renders nothing when open is false", async () => {
    const dialog = await mountDialog({}, {}, { open: false });
    expect(dialog.shadowRoot!.children.length).toBe(0);
  });

  it("uses ha-dialog fallback when ha-adaptive-dialog is not defined, and ha-adaptive-dialog when defined", async () => {
    const fallbackDialog = await mountDialog();
    expect(fallbackDialog.shadowRoot!.querySelector("ha-dialog")).not.toBeNull();
    expect(fallbackDialog.shadowRoot!.querySelector("ha-adaptive-dialog")).toBeNull();

    // Register ha-adaptive-dialog dynamically
    customElements.define(
      "ha-adaptive-dialog",
      class extends HTMLElement {
        [key: string]: any;
      }
    );
    const adaptiveDialog = await mountDialog();
    expect(
      adaptiveDialog.shadowRoot!.querySelector("ha-adaptive-dialog")
    ).not.toBeNull();
  });

  it("renders HA-style header title, History, Settings, and overflow menu items", async () => {
    const dialog = await mountDialog();
    const nativeEvents: Array<{ entityId: string; view?: string }> = [];
    dialog.addEventListener("open-native-more-info", (e: Event) => {
      nativeEvents.push((e as CustomEvent).detail);
    });

    const dialogShell = dialog.shadowRoot!.querySelector(
      "ha-adaptive-dialog, ha-dialog"
    ) as any;
    expect(dialogShell.headerTitle).toBe("Boiler");

    const actionButtons = dialog.shadowRoot!.querySelectorAll(
      'ha-icon-button[slot="headerActionItems"]'
    );
    expect(actionButtons).toHaveLength(2); // History + Settings

    // Click History
    (actionButtons[0] as HTMLElement).click();
    // Click Settings
    (actionButtons[1] as HTMLElement).click();

    // Select Related and Info from overflow menu
    const dropdown = dialog.shadowRoot!.querySelector("ha-dropdown")!;
    dropdown.dispatchEvent(
      new CustomEvent("wa-select", { detail: { item: { value: "related" } } })
    );
    dropdown.dispatchEvent(
      new CustomEvent("wa-select", { detail: { item: { value: "info" } } })
    );

    expect(nativeEvents).toEqual([
      { entityId: DEFAULT_ENTITY_ID, view: "history" },
      { entityId: DEFAULT_ENTITY_ID, view: "settings" },
      { entityId: DEFAULT_ENTITY_ID, view: "related" },
      { entityId: DEFAULT_ENTITY_ID, view: "info" },
    ]);
  });

  it("orders body sections as State Header -> Boiler Visual -> Populated Sensor Chips -> 3 Controls", async () => {
    const dialog = await mountDialog({
      power: DEFAULT_POWER_ENTITY,
      current: DEFAULT_CURRENT_ENTITY,
    });

    const content = dialog.shadowRoot!.querySelector(".dialog-content")!;
    const children = Array.from(content.children).map((el) => el.className);
    expect(children).toEqual([
      "state-header",
      "boiler-visual",
      "sensors-grid",
      "controls-section",
    ]);
  });

  it("renders only populated sensor chips with HA formatting and opens sensor native more-info on click", async () => {
    const now = new Date("2026-01-01T12:00:00.000Z").getTime();
    const targetIso = new Date(now + 900 * 1000).toISOString(); // 15 min

    const dialog = await mountDialog(
      {
        shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
        shutdown_time_format: "short",
        auto_off: DEFAULT_AUTO_OFF_ENTITY,
        power: DEFAULT_POWER_ENTITY,
        // current omitted intentionally
        icon_sensor: DEFAULT_TEMP_ENTITY,
      },
      {
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
          [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
            DEFAULT_SHUTDOWN_TIME_ENTITY,
            targetIso,
            { friendly_name: "Shutdown Time", device_class: "timestamp" }
          ),
          [DEFAULT_POWER_ENTITY]: makeEntity(DEFAULT_POWER_ENTITY, "2500", {
            friendly_name: "Power Consumption",
            unit_of_measurement: "W",
          }),
        },
      },
      { now }
    );

    const chips = dialog.shadowRoot!.querySelectorAll(".sensor-chip");
    expect(chips).toHaveLength(3);

    const names = Array.from(chips).map(
      (r) => r.querySelector(".sensor-chip-label")!.textContent
    );
    const values = Array.from(chips).map(
      (r) => r.querySelector(".sensor-chip-value")!.textContent
    );

    expect(dialog.shadowRoot!.querySelector(".state-value")!.textContent).toBe(
      "On"
    );
    expect(
      dialog.shadowRoot!.querySelector(".boiler-temp-value")!.textContent
    ).toBe("42.5");
    expect(
      dialog.shadowRoot!.querySelector(".boiler-temp-unit")!.textContent
    ).toBe("°C");
    expect(names).toEqual(["Shutdown time", "Auto-off", "Power"]);
    expect(values).toEqual(["15 min", "5:00", "2500W"]);

    const nativeEvents: Array<{ entityId: string }> = [];
    dialog.addEventListener("open-native-more-info", (e: Event) => {
      nativeEvents.push((e as CustomEvent).detail);
    });

    (chips[2] as HTMLElement).click();
    expect(nativeEvents).toEqual([{ entityId: DEFAULT_POWER_ENTITY }]);

    // Clicking temperature inside boiler opens temperature sensor native more-info
    const tempBtn = dialog.shadowRoot!.querySelector(
      ".boiler-temp-button"
    ) as HTMLElement;
    tempBtn.click();
    expect(nativeEvents).toEqual([
      { entityId: DEFAULT_POWER_ENTITY },
      { entityId: DEFAULT_TEMP_ENTITY },
    ]);
  });

  it("keeps boiler water cold-blue and shows translucent orange/red accent above water by temperature thresholds", async () => {
    const dialog = await mountDialog({
      cold_threshold: 25,
      hot_threshold: 55,
    });

    const boilerVisual = () =>
      dialog.shadowRoot!.querySelector(".boiler-visual") as HTMLElement;
    const topAccent = () =>
      dialog.shadowRoot!.querySelector(".boiler-top-accent");

    // No icon_sensor -> cold base and no top accent, no center temperature readout
    expect(boilerVisual().style.getPropertyValue("--boiler-water-color")).toBe(
      "var(--blue-color, #2196f3)"
    );
    expect(
      boilerVisual().style.getPropertyValue("--boiler-accent-color")
    ).toBe("");
    expect(topAccent()).toBeNull();
    expect(dialog.shadowRoot!.querySelector(".boiler-temp-button")).toBeNull();

    // Cold reading -> no top accent
    dialog.config = createMockConfig({
      icon_sensor: DEFAULT_TEMP_ENTITY,
      cold_threshold: 25,
      hot_threshold: 55,
      temp_resolution: 0,
    });
    dialog.hass = createMockHass({
      states: {
        [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "20.4", {
          unit_of_measurement: "°C",
        }),
      },
    });
    await dialog.updateComplete;
    expect(boilerVisual().style.getPropertyValue("--boiler-water-color")).toBe(
      "var(--blue-color, #2196f3)"
    );
    expect(
      boilerVisual().style.getPropertyValue("--boiler-accent-color")
    ).toBe("");
    expect(topAccent()).toBeNull();
    expect(
      dialog.shadowRoot!.querySelector(".boiler-temp-value")?.textContent
    ).toBe("20");

    // Warm reading -> water stays cold blue, translucent top accent is orange
    dialog.hass = createMockHass({
      states: {
        [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "40", {
          unit_of_measurement: "°C",
        }),
      },
    });
    await dialog.updateComplete;
    expect(boilerVisual().style.getPropertyValue("--boiler-water-color")).toBe(
      "var(--blue-color, #2196f3)"
    );
    expect(
      boilerVisual().style.getPropertyValue("--boiler-accent-color")
    ).toBe("var(--orange-color, #ff6f22)");
    expect(topAccent()).not.toBeNull();

    // Hot reading -> water stays cold blue, translucent top accent is red
    dialog.hass = createMockHass({
      states: {
        [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "62.3", {
          unit_of_measurement: "°C",
        }),
      },
    });
    await dialog.updateComplete;
    expect(boilerVisual().style.getPropertyValue("--boiler-water-color")).toBe(
      "var(--blue-color, #2196f3)"
    );
    expect(
      boilerVisual().style.getPropertyValue("--boiler-accent-color")
    ).toBe("var(--red-color, #f44336)");
    expect(topAccent()).not.toBeNull();
  });

  it("plays a one-time water bubble animation only on Off -> On transition while open", async () => {
    vi.useFakeTimers();
    try {
      // Opening an already-on boiler must NOT trigger bubbles
      const alreadyOnDialog = await mountDialog(
        {},
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
          },
        }
      );
      expect(
        alreadyOnDialog.shadowRoot!.querySelector(".boiler-bubbles")
      ).toBeNull();

      // Opening an off boiler -> no bubbles initially
      const dialog = await mountDialog();
      expect(dialog.shadowRoot!.querySelector(".boiler-bubbles")).toBeNull();

      // Off -> On transition while open -> plays bubbles
      dialog.hass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
        },
      });
      await dialog.updateComplete;
      const bubbles = dialog.shadowRoot!.querySelector(".boiler-bubbles");
      expect(bubbles).not.toBeNull();
      expect(bubbles!.querySelectorAll(".boiler-bubble").length).toBeGreaterThan(
        0
      );

      // Clears automatically after the one-time burst duration
      await vi.advanceTimersByTimeAsync(2400);
      await dialog.updateComplete;
      expect(dialog.shadowRoot!.querySelector(".boiler-bubbles")).toBeNull();

      // Turning Off then On again replays the one-time burst, and turning Off mid-burst stops it
      dialog.hass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "off"),
        },
      });
      await dialog.updateComplete;

      dialog.hass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
        },
      });
      await dialog.updateComplete;
      expect(dialog.shadowRoot!.querySelector(".boiler-bubbles")).not.toBeNull();

      dialog.hass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "off"),
        },
      });
      await dialog.updateComplete;
      expect(dialog.shadowRoot!.querySelector(".boiler-bubbles")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("activates heating element class only when boiler is on and available", async () => {
    const dialog = await mountDialog();
    const heater = () =>
      dialog.shadowRoot!.querySelector(".boiler-heater") as SVGElement;

    expect(heater().classList.contains("heating")).toBe(false);
    const glowFilter = dialog.shadowRoot!.querySelector(
      "filter#boiler-heater-glow"
    );
    expect(glowFilter).not.toBeNull();
    expect(glowFilter?.getAttribute("filterUnits")).toBe("userSpaceOnUse");
    expect(glowFilter?.querySelector("feGaussianBlur")).not.toBeNull();
    const glowPath = dialog.shadowRoot!.querySelector(".boiler-heater-glow");
    expect(glowPath?.getAttribute("filter")).toBe("url(#boiler-heater-glow)");

    dialog.hass = createMockHass({
      states: {
        [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
      },
    });
    await dialog.updateComplete;
    expect(heater().classList.contains("heating")).toBe(true);

    dialog.hass = createMockHass({
      states: {
        [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "unavailable"),
      },
    });
    await dialog.updateComplete;
    expect(heater().classList.contains("heating")).toBe(false);
  });

  it("renders 3 control buttons and triggers toggle, timer, and cycle events", async () => {
    const callService = vi.fn().mockResolvedValue(undefined);
    const dialog = await mountDialog(
      {},
      { callService },
      { timerValue: "30" }
    );

    let cycled = 0;
    dialog.addEventListener("timer-value-cycle", () => {
      cycled += 1;
    });

    const buttons = dialog.shadowRoot!.querySelectorAll("ha-control-button");
    expect(buttons).toHaveLength(3);
    expect(buttons[2].textContent?.trim()).toBe("30");

    (buttons[0] as HTMLElement).click();
    expect(callService).toHaveBeenCalledWith("homeassistant", "toggle", {
      entity_id: DEFAULT_ENTITY_ID,
    });
    await Promise.resolve();

    (buttons[1] as HTMLElement).click();
    expect(callService).toHaveBeenCalledWith(
      "switcher_kis",
      "turn_on_with_timer",
      {
        entity_id: DEFAULT_ENTITY_ID,
        timer_minutes: "30",
      }
    );

    (buttons[2] as HTMLElement).click();
    expect(cycled).toBe(1);
  });

  it("uses 'זרם' for current label in Hebrew even if HA returns a mistranslation", async () => {
    const dialog = await mountDialog(
      { current: DEFAULT_CURRENT_ENTITY },
      {
        language: "he",
        localize: (key: string) =>
          key === "component.sensor.entity_component.current.name"
            ? "נוכחי"
            : "",
      }
    );

    const chip = dialog.shadowRoot!.querySelector(".sensor-chip")!;
    expect(chip.querySelector(".sensor-chip-label")!.textContent).toBe("זרם");
  });

  it("uses Hebrew fallbacks for shutdown_time and auto_off even if HA falls back to English", async () => {
    const dialog = await mountDialog(
      {
        shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
        auto_off: DEFAULT_AUTO_OFF_ENTITY,
      },
      {
        language: "he",
        localize: (key: string) => {
          if (key === "component.switcher_kis.entity.sensor.shutdown_time.name") {
            return "Shutdown time";
          }
          if (key === "component.switcher_kis.entity.sensor.auto_off.name") {
            return "Auto-off";
          }
          return "";
        },
      }
    );

    const names = Array.from(
      dialog.shadowRoot!.querySelectorAll(".sensor-chip .sensor-chip-label")
    ).map((el) => el.textContent);
    expect(names).toEqual(["זמן כיבוי", "כיבוי אוטומטי"]);
  });

  it("hides Settings button for non-admin users", async () => {
    const dialog = await mountDialog(
      {},
      {
        // @ts-expect-error mock non-admin user
        states: {},
      }
    );
    dialog.hass = {
      ...dialog.hass,
      user: { is_admin: false },
    };
    await dialog.updateComplete;

    const actionButtons = dialog.shadowRoot!.querySelectorAll(
      'ha-icon-button[slot="headerActionItems"]'
    );
    expect(actionButtons).toHaveLength(1); // Only History
  });

  it("renders sensor chips as buttons inside list items without role=listitem on button", async () => {
    const dialog = await mountDialog({ power: DEFAULT_POWER_ENTITY });
    const list = dialog.shadowRoot!.querySelector("ul.sensors-grid");
    expect(list).not.toBeNull();
    const chipBtn = list!.querySelector("li.sensor-chip-item > button.sensor-chip");
    expect(chipBtn).not.toBeNull();
    expect(chipBtn!.getAttribute("role")).toBeNull();
  });

  it("uses a composed name as the dialog title", async () => {
    const dialog = await mountDialog(
      { name: [{ type: "area" }, { type: "entity" }] },
      {
        formatEntityName: vi.fn().mockReturnValue("Garage Boiler"),
      }
    );

    const dialogShell = dialog.shadowRoot!.querySelector(
      "ha-adaptive-dialog, ha-dialog"
    ) as any;
    expect(dialogShell.headerTitle).toBe("Garage Boiler");
  });

  it("disables controls and blocks service calls when entity is unavailable", async () => {
    const callService = vi.fn().mockResolvedValue(undefined);
    const dialog = await mountDialog(
      {},
      {
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "unavailable", {
            friendly_name: "Boiler",
          }),
        },
        callService,
        formatEntityState: undefined,
      }
    );

    expect(
      dialog.shadowRoot!.querySelector(".state-value")?.textContent?.trim()
    ).toBe("unavailable");

    const buttons = dialog.shadowRoot!.querySelectorAll(
      "ha-control-button"
    ) as NodeListOf<HTMLElement & { disabled?: boolean }>;
    expect(buttons).toHaveLength(3);
    buttons.forEach((btn) => {
      expect(btn.disabled).toBe(true);
      btn.click();
    });
    expect(callService).not.toHaveBeenCalled();
  });

  it("sets aria-label on temperature button and localizes control button labels in Hebrew", async () => {
    const dialog = await mountDialog(
      { icon_sensor: DEFAULT_TEMP_ENTITY },
      {
        language: "he",
        states: {
          [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "42", {
            friendly_name: "טמפרטורת דוד",
          }),
        },
        localize: () => "",
      }
    );

    const tempBtn = dialog.shadowRoot!.querySelector(".boiler-temp-button");
    expect(tempBtn?.getAttribute("aria-label")).toBe("טמפרטורת דוד: 42.0°");

    const buttons = dialog.shadowRoot!.querySelectorAll(
      "ha-control-button"
    ) as NodeListOf<HTMLElement & { label: string }>;
    expect(buttons[0].label).toBe("הפעל");
    expect(buttons[1].label).toBe("הפעל ל-15 דק׳");
    expect(buttons[2].label).toBe("טיימר: 15 דק׳");
  });

  it("formats auto_off in the popup using auto_off_time_format (defaults to short when omitted)", async () => {
    const dialog = await mountDialog(
      {
        auto_off: DEFAULT_AUTO_OFF_ENTITY,
      },
      {
        states: {
          [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "300", {
            friendly_name: "Auto-off",
            device_class: "duration",
            unit_of_measurement: "min",
          }),
        },
      }
    );

    expect(
      dialog.shadowRoot!.querySelector(".sensor-chip .sensor-chip-value")?.textContent
    ).toBe("5:00");

    dialog.config = createMockConfig({
      auto_off: DEFAULT_AUTO_OFF_ENTITY,
      auto_off_time_format: "hh:mm",
    });
    await dialog.updateComplete;

    expect(
      dialog.shadowRoot!.querySelector(".sensor-chip .sensor-chip-value")?.textContent
    ).toBe("05:00");

    dialog.config = createMockConfig({
      auto_off: DEFAULT_AUTO_OFF_ENTITY,
      auto_off_time_format: "minutes",
    });
    await dialog.updateComplete;

    expect(
      dialog.shadowRoot!.querySelector(".sensor-chip .sensor-chip-value")?.textContent
    ).toBe("300 min");

    dialog.config = createMockConfig({
      auto_off: DEFAULT_AUTO_OFF_ENTITY,
      auto_off_time_format: "short",
    });
    dialog.hass = createMockHass({
      states: {
        [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "45", {
          friendly_name: "Auto-off",
          device_class: "duration",
          unit_of_measurement: "min",
        }),
      },
    });
    await dialog.updateComplete;

    expect(
      dialog.shadowRoot!.querySelector(".sensor-chip .sensor-chip-value")?.textContent
    ).toBe("45 min");
  });

  it("strips trailing decimal zeros from current sensor value in the popup", async () => {
    const dialog = await mountDialog(
      { current: DEFAULT_CURRENT_ENTITY },
      {
        states: {
          [DEFAULT_CURRENT_ENTITY]: makeEntity(
            DEFAULT_CURRENT_ENTITY,
            "11.20",
            { unit_of_measurement: "A" }
          ),
        },
      }
    );
    dialog.hass = {
      ...dialog.hass,
      formatEntityState: (stateObj) =>
        `${stateObj.state} ${stateObj.attributes?.unit_of_measurement ?? ""}`.trim(),
    };
    await dialog.updateComplete;

    expect(
      dialog.shadowRoot!.querySelector(".sensor-chip .sensor-chip-value")?.textContent
    ).toBe("11.2 A");
  });

  it("ignores Object.prototype entity IDs and non-string states without throwing", async () => {
    const dialog = await mountDialog(
      {
        icon_sensor: "toString",
        auto_off: "constructor",
        current: DEFAULT_CURRENT_ENTITY,
      },
      {
        states: {
          [DEFAULT_CURRENT_ENTITY]: makeEntity(
            DEFAULT_CURRENT_ENTITY,
            null as unknown as string
          ),
        },
      }
    );

    expect(dialog.shadowRoot!.querySelector(".boiler-temp-button")).toBeNull();
    expect(dialog.shadowRoot!.querySelector(".sensors-grid")).not.toBeNull();
  });

  it("ignores bubbling closed events from child elements", async () => {
    const dialog = await mountDialog();
    let closedCount = 0;
    dialog.addEventListener("switcher-dialog-closed", () => {
      closedCount += 1;
    });

    const hostDialog = dialog.shadowRoot!.querySelector("ha-adaptive-dialog, ha-dialog")!;
    const child = document.createElement("div");
    hostDialog.appendChild(child);

    child.dispatchEvent(new CustomEvent("closed", { bubbles: true }));
    expect(closedCount).toBe(0);

    hostDialog.dispatchEvent(new CustomEvent("closed", { bubbles: true }));
    expect(closedCount).toBe(1);
  });

  it("deduplicates concurrent service calls in the popup while pending", async () => {
    let resolveFn!: () => void;
    const callService = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveFn = resolve;
        })
    );
    const dialog = await mountDialog({}, { callService });
    const buttons = dialog.shadowRoot!.querySelectorAll(
      "ha-control-button"
    ) as NodeListOf<HTMLElement>;

    buttons[0].click();
    buttons[0].click();
    buttons[1].click();
    expect(callService).toHaveBeenCalledTimes(1);

    resolveFn();
    await Promise.resolve();
    await Promise.resolve();

    buttons[1].click();
    expect(callService).toHaveBeenCalledTimes(2);
  });

  it("preserves locale thousands separators while stripping trailing decimal zeros", async () => {
    const cases: Array<[string, string]> = [
      ["1,000 mA", "1,000 mA"],
      ["1.000 mA", "1.000 mA"],
      ["1.000,50 mA", "1.000,5 mA"],
      ["1,000.50 mA", "1,000.5 mA"],
      ["1.000,00 mA", "1.000 mA"],
      ["11.20 A", "11.2 A"],
      ["11.00 A", "11 A"],
    ];

    for (const [formatted, expected] of cases) {
      const dialog = await mountDialog(
        { current: DEFAULT_CURRENT_ENTITY },
        {
          states: {
            [DEFAULT_CURRENT_ENTITY]: makeEntity(DEFAULT_CURRENT_ENTITY, "1000", {
              unit_of_measurement: "mA",
            }),
          },
        }
      );
      dialog.hass = {
        ...dialog.hass,
        formatEntityState: () => formatted,
      };
      await dialog.updateComplete;
      expect(
        dialog.shadowRoot!.querySelector(".sensor-chip .sensor-chip-value")?.textContent
      ).toBe(expected);
      dialog.remove();
    }
  });

  it("clears bubble timer and state on close and disconnect mid-burst", async () => {
    vi.useFakeTimers();
    try {
      const dialog = await mountDialog(
        {},
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "off"),
          },
        }
      );

      dialog.hass = {
        ...dialog.hass,
        states: {
          ...dialog.hass.states,
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
        },
      };
      await dialog.updateComplete;
      expect(dialog.shadowRoot!.querySelector(".boiler-bubbles")).not.toBeNull();

      // Closing mid-burst clears bubbles
      dialog.open = false;
      await dialog.updateComplete;
      expect(dialog["_bubbling"]).toBe(false);

      // Reopen and trigger burst, then disconnect mid-burst
      dialog.hass = {
        ...dialog.hass,
        states: {
          ...dialog.hass.states,
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "off"),
        },
      };
      dialog.open = true;
      await dialog.updateComplete;

      dialog.hass = {
        ...dialog.hass,
        states: {
          ...dialog.hass.states,
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
        },
      };
      await dialog.updateComplete;
      expect(dialog["_bubbling"]).toBe(true);

      dialog.remove();
      expect(dialog["_bubbling"]).toBe(false);
      expect(dialog["_wasHeating"]).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("adds title, wraps chip value in <bdi>, and localizes unavailable shutdown_time", async () => {
    const dialog = await mountDialog(
      { shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY },
      {
        states: {
          [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
            DEFAULT_SHUTDOWN_TIME_ENTITY,
            "unavailable"
          ),
        },
      }
    );
    dialog.hass = {
      ...dialog.hass,
      formatEntityState: (stateObj) =>
        stateObj.state === "unavailable" ? "לא זמין" : stateObj.state,
    };
    await dialog.updateComplete;

    const chip = dialog.shadowRoot!.querySelector(".sensor-chip");
    const valueEl = dialog.shadowRoot!.querySelector(".sensor-chip-value");
    expect(chip?.getAttribute("title")).toBe("Shutdown time: לא זמין");
    expect(valueEl?.querySelector("bdi")?.textContent).toBe("לא זמין");
  });

  it("handles exact threshold boundaries, unavailable icon_sensor, and empty-string thresholds", async () => {
    const dialog = await mountDialog(
      {
        icon_sensor: DEFAULT_TEMP_ENTITY,
        cold_threshold: 25,
        hot_threshold: 55,
      },
      {
        states: {
          [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "25", {
            unit_of_measurement: "°C",
          }),
        },
      }
    );

    const boilerVisual = () =>
      dialog.shadowRoot!.querySelector(".boiler-visual") as HTMLElement;
    const topAccent = () =>
      dialog.shadowRoot!.querySelector(".boiler-top-accent");

    // value === cold_threshold -> cold, no top accent
    expect(topAccent()).toBeNull();
    expect(boilerVisual().style.getPropertyValue("--boiler-accent-color")).toBe(
      ""
    );

    // value === hot_threshold -> warm/orange accent
    dialog.hass = createMockHass({
      states: {
        [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "55", {
          unit_of_measurement: "°C",
        }),
      },
    });
    await dialog.updateComplete;
    expect(topAccent()).not.toBeNull();
    expect(boilerVisual().style.getPropertyValue("--boiler-accent-color")).toBe(
      "var(--orange-color, #ff6f22)"
    );

    // unavailable icon_sensor -> no top accent
    dialog.hass = createMockHass({
      states: {
        [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "unavailable"),
      },
    });
    await dialog.updateComplete;
    expect(topAccent()).toBeNull();

    // empty-string thresholds fall back to defaults (20/50), so 18°C is cold
    dialog.config = createMockConfig({
      icon_sensor: DEFAULT_TEMP_ENTITY,
      cold_threshold: "" as unknown as number,
      hot_threshold: "" as unknown as number,
    });
    dialog.hass = createMockHass({
      states: {
        [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "18", {
          unit_of_measurement: "°C",
        }),
      },
    });
    await dialog.updateComplete;
    expect(topAccent()).toBeNull();
  });

  it("mutes boiler visual and blocks timer cycling when boiler entity is unavailable", async () => {
    const dialog = await mountDialog(
      { icon_sensor: DEFAULT_TEMP_ENTITY },
      {
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "unavailable"),
          [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "60"),
        },
      }
    );

    const visual = dialog.shadowRoot!.querySelector(".boiler-visual") as HTMLElement;
    expect(visual.classList.contains("unavailable")).toBe(true);
    expect(visual.style.getPropertyValue("--boiler-water-color")).toBe(
      "var(--state-unavailable-color, #9e9e9e)"
    );
    expect(dialog.shadowRoot!.querySelector(".boiler-top-accent")).toBeNull();

    let cycled = 0;
    dialog.addEventListener("timer-value-cycle", () => {
      cycled += 1;
    });
    const timerBtn = dialog.shadowRoot!.querySelector(
      "ha-control-button.timer-value"
    ) as HTMLElement;
    timerBtn.click();
    expect(cycled).toBe(0);
  });

  it("applies dark-theme class to boiler visual only when hass.themes.darkMode is true", async () => {
    const dialog = await mountDialog({}, { themes: { darkMode: false } });
    const visual = () =>
      dialog.shadowRoot!.querySelector(".boiler-visual") as HTMLElement;

    expect(visual().classList.contains("dark-theme")).toBe(false);

    dialog.hass = createMockHass({ themes: { darkMode: true } });
    await dialog.updateComplete;
    expect(visual().classList.contains("dark-theme")).toBe(true);
  });
});
