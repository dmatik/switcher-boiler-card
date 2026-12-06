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

  it("orders body sections as State Header -> Populated Sensors -> 3 Controls", async () => {
    const dialog = await mountDialog({
      power: DEFAULT_POWER_ENTITY,
      current: DEFAULT_CURRENT_ENTITY,
    });

    const content = dialog.shadowRoot!.querySelector(".dialog-content")!;
    const children = Array.from(content.children).map((el) => el.className);
    expect(children).toEqual([
      "state-header",
      "sensors-list",
      "controls-section",
    ]);
  });

  it("renders only populated sensors with HA formatting and opens sensor native more-info on click", async () => {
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

    const rows = dialog.shadowRoot!.querySelectorAll(".sensor-row");
    expect(rows).toHaveLength(3);

    const names = Array.from(rows).map(
      (r) => r.querySelector(".sensor-name")!.textContent
    );
    const values = Array.from(rows).map(
      (r) => r.querySelector(".sensor-value")!.textContent
    );

    expect(dialog.shadowRoot!.querySelector(".state-value")!.textContent).toBe(
      "On • 42.5°C"
    );
    expect(names).toEqual(["Shutdown time", "Auto-off", "Power"]);
    expect(values).toEqual(["15 min", "300 min", "2500W"]);

    const nativeEvents: Array<{ entityId: string }> = [];
    dialog.addEventListener("open-native-more-info", (e: Event) => {
      nativeEvents.push((e as CustomEvent).detail);
    });

    (rows[2] as HTMLElement).click();
    expect(nativeEvents).toEqual([{ entityId: DEFAULT_POWER_ENTITY }]);

    // Clicking temperature in state header opens temperature sensor native more-info
    const tempBtn = dialog.shadowRoot!.querySelector(
      ".state-temp-button"
    ) as HTMLElement;
    tempBtn.click();
    expect(nativeEvents).toEqual([
      { entityId: DEFAULT_POWER_ENTITY },
      { entityId: DEFAULT_TEMP_ENTITY },
    ]);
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

    const row = dialog.shadowRoot!.querySelector(".sensor-row")!;
    expect(row.querySelector(".sensor-name")!.textContent).toBe("זרם");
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
});
