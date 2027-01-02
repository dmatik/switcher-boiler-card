import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SwitcherBoilerCard } from "../../src/card";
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

describe("SwitcherBoilerCard", () => {
  beforeAll(() => {
    registerStubHaElements();
    if (!customElements.get("switcher-boiler-card")) {
      customElements.define("switcher-boiler-card", SwitcherBoilerCard);
    }
    if (!customElements.get("switcher-boiler-more-info-dialog")) {
      customElements.define(
        "switcher-boiler-more-info-dialog",
        SwitcherBoilerMoreInfoDialog
      );
    }
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  async function mountCard(
    configOverrides: Record<string, unknown> = {},
    hassOptions: Parameters<typeof createMockHass>[0] = {}
  ) {
    const card = document.createElement(
      "switcher-boiler-card"
    ) as SwitcherBoilerCard;
    card.hass = createMockHass(hassOptions);
    card.setConfig(createMockConfig(configOverrides));
    document.body.appendChild(card);
    await card.updateComplete;
    return card;
  }

  describe("config validation & static metadata", () => {
    it("throws if entity is missing", () => {
      const card = new SwitcherBoilerCard();
      expect(() =>
        card.setConfig({ type: "custom:switcher-boiler-card" })
      ).toThrow("You need to define an entity");
    });

    it("throws if hot_threshold <= cold_threshold", () => {
      const card = new SwitcherBoilerCard();
      expect(() =>
        card.setConfig(
          createMockConfig({ cold_threshold: 50, hot_threshold: 50 })
        )
      ).toThrow("Cold Threshold must be lower then Hot Threshold");

      expect(() =>
        card.setConfig(
          createMockConfig({ cold_threshold: 60, hot_threshold: 40 })
        )
      ).toThrow("Cold Threshold must be lower then Hot Threshold");
    });

    it("throws on invalid temp_resolution and accepts 0, 1, 2", () => {
      const card = new SwitcherBoilerCard();
      for (const invalid of [-1, 3, "abc"]) {
        expect(() =>
          card.setConfig(createMockConfig({ temp_resolution: invalid }))
        ).toThrow("Temperature Resolution must be a number and only 0, 1, or 2");
      }

      for (const valid of [0, 1, 2, "1", ""]) {
        expect(() =>
          card.setConfig(createMockConfig({ temp_resolution: valid }))
        ).not.toThrow();
      }
    });

    it("initializes timerValue from timer_values[0] or defaults to 15", () => {
      const card = new SwitcherBoilerCard();
      card.setConfig(createMockConfig({ timer_values: ["30", "45"] }));
      expect(card.timerValue).toBe("30");

      card.setConfig(createMockConfig());
      expect(card.timerValue).toBe("15");
    });

    it("renders a composed name using hass.formatEntityName", async () => {
      const name = [{ type: "device" }, { type: "entity" }];
      const formatEntityName = vi.fn().mockReturnValue("Kitchen Boiler");
      const card = await mountCard({ name }, { formatEntityName });

      expect(card.shadowRoot!.querySelector("#name")!.textContent).toBe(
        "Kitchen Boiler"
      );
      expect(formatEntityName).toHaveBeenCalledWith(
        expect.objectContaining({ entity_id: DEFAULT_ENTITY_ID }),
        name
      );
    });

    it("falls back to the entity friendly name for an entity-only name without a formatter", async () => {
      const card = await mountCard({ name: { type: "entity" } });

      expect(card.shadowRoot!.querySelector("#name")!.textContent).toBe(
        "Switcher Boiler"
      );
    });

    it("exposes expected stub config, card size, grid options, and editor element", () => {
      expect(SwitcherBoilerCard.getStubConfig()).toMatchObject({
        type: "custom:switcher-boiler-card",
        primary: [{ type: "name", name: "entity" }],
        shutdown_time: "",
        shutdown_time_format: "short",
        auto_off: "",
        auto_off_time_format: "short",
        current: "",
        power: "",
        on_secondary: [{ type: "state" }],
        off_secondary: [{ type: "state" }],
        cold_threshold: 20,
        hot_threshold: 50,
        temp_resolution: 1,
        show_buttons: true,
      });

      const editorEl = SwitcherBoilerCard.getConfigElement();
      expect(editorEl.tagName.toLowerCase()).toBe("switcher-boiler-card-editor");

      const card = new SwitcherBoilerCard();
      expect(card.getCardSize()).toBe(2);
      expect(card.getGridOptions()).toEqual({
        columns: 6,
        rows: 2,
        min_columns: 6,
        min_rows: 2,
      });

      card.setConfig(createMockConfig({ show_buttons: false }));
      expect(card.getCardSize()).toBe(1);
      expect(card.getGridOptions()).toEqual({
        columns: 6,
        rows: 1,
        min_columns: 6,
        min_rows: 1,
      });
    });
  });

  describe("rendering & display state", () => {
    it("renders hui-warning when entity does not exist in hass.states", async () => {
      const card = await mountCard(
        { entity: "switch.missing_boiler" },
        { states: { "switch.missing_boiler": undefined } }
      );
      const warning = card.shadowRoot!.querySelector("hui-warning");
      expect(warning).not.toBeNull();
      expect(warning!.textContent).toContain("Entity not found: switch.missing_boiler");
    });

    it("renders OFF state with Off fallback when off_state_content is omitted or empty", async () => {
      const card = await mountCard({
        power: DEFAULT_POWER_ENTITY,
        current: DEFAULT_CURRENT_ENTITY,
      });

      const haCard = card.shadowRoot!.querySelector("ha-card")!;
      expect(haCard.classList.contains("active")).toBe(false);
      expect(card.shadowRoot!.querySelector("#name")!.textContent).toBe("Boiler");
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("Off");

      card.setConfig(
        createMockConfig({
          power: DEFAULT_POWER_ENTITY,
          off_state_content: [],
        })
      );
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("Off");
    });

    it("renders simple On/Off state when 'state' is included alone or combined with sensors", async () => {
      const card = await mountCard(
        {
          power: DEFAULT_POWER_ENTITY,
          auto_off: DEFAULT_AUTO_OFF_ENTITY,
          on_state_content: ["state", "power"],
          off_state_content: ["auto_off", "state"],
        },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "off"),
            [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "300", {
              unit_of_measurement: "min",
            }),
            [DEFAULT_POWER_ENTITY]: makeEntity(DEFAULT_POWER_ENTITY, "2500", {
              unit_of_measurement: "W",
            }),
          },
        }
      );

      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "5:00 • Off"
      );

      card.hass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
          [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "300", {
            unit_of_measurement: "min",
          }),
          [DEFAULT_POWER_ENTITY]: makeEntity(DEFAULT_POWER_ENTITY, "2500", {
            unit_of_measurement: "W",
          }),
        },
      });
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "On • 2500W"
      );

      card.setConfig(
        createMockConfig({
          on_state_content: "state",
          off_state_content: "state",
        })
      );
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("On");
    });

    it("renders OFF state with ordered off_state_content items (auto_off, current, temperature)", async () => {
      const card = await mountCard({
        auto_off: DEFAULT_AUTO_OFF_ENTITY,
        current: DEFAULT_CURRENT_ENTITY,
        power: DEFAULT_POWER_ENTITY,
        icon_sensor: DEFAULT_TEMP_ENTITY,
        off_state_content: ["auto_off", "temperature", "current"],
      });

      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "5:00 • 42.5°C • 0A"
      );
    });

    it("renders ON state with ordered on_state_content items", async () => {
      const card = await mountCard(
        {
          shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
          power: DEFAULT_POWER_ENTITY,
          current: DEFAULT_CURRENT_ENTITY,
          auto_off: DEFAULT_AUTO_OFF_ENTITY,
          on_state_content: ["shutdown_time", "power", "current"],
        },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
            [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
              DEFAULT_SHUTDOWN_TIME_ENTITY,
              "00:14:30"
            ),
            [DEFAULT_POWER_ENTITY]: makeEntity(DEFAULT_POWER_ENTITY, "2500", {
              unit_of_measurement: "W",
            }),
            [DEFAULT_CURRENT_ENTITY]: makeEntity(DEFAULT_CURRENT_ENTITY, "11.2", {
              unit_of_measurement: "A",
            }),
          },
        }
      );

      const haCard = card.shadowRoot!.querySelector("ha-card")!;
      expect(haCard.classList.contains("active")).toBe(true);
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "00:14:30 • 2500W • 11.2A"
      );
    });

    it("falls back to localized On when ON with empty on_state_content or unavailable sensors", async () => {
      const card = await mountCard(
        {
          power: DEFAULT_POWER_ENTITY,
          on_state_content: ["power"],
        },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
            [DEFAULT_POWER_ENTITY]: makeEntity(DEFAULT_POWER_ENTITY, "unavailable"),
          },
        }
      );

      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("On");

      card.setConfig(createMockConfig({ power: DEFAULT_POWER_ENTITY }));
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("On");
    });

    it("formats auto_off using auto_off_time_format (short, hh:mm, and minutes) and unit_of_measurement", async () => {
      // Default short format: 300 min -> "5:00"
      const card = await mountCard({
        auto_off: DEFAULT_AUTO_OFF_ENTITY,
        off_state_content: ["auto_off"],
      });
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "5:00"
      );

      // Under 1 hour in Hebrew -> "45 דק׳"
      card.hass = createMockHass({
        language: "he",
        states: {
          [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "45", {
            unit_of_measurement: "min",
          }),
        },
      });
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "45 דק׳"
      );

      // Seconds unit under 1 minute -> "45 sec", zero -> "--"
      card.hass = createMockHass({
        states: {
          [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "45", {
            unit_of_measurement: "s",
          }),
        },
      });
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "45 sec"
      );

      card.hass = createMockHass({
        states: {
          [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "0", {
            unit_of_measurement: "min",
          }),
        },
      });
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("--");

      // hh:mm format -> "05:00" for 5h, "00:00" for 0
      card.setConfig(
        createMockConfig({
          auto_off: DEFAULT_AUTO_OFF_ENTITY,
          auto_off_time_format: "hh:mm",
          off_state_content: ["auto_off"],
        })
      );
      card.hass = createMockHass({
        states: {
          [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "5", {
            unit_of_measurement: "h",
          }),
        },
      });
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "05:00"
      );

      card.hass = createMockHass({
        states: {
          [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "0", {
            unit_of_measurement: "min",
          }),
        },
      });
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "00:00"
      );

      // minutes format -> "300 min"
      card.setConfig(
        createMockConfig({
          auto_off: DEFAULT_AUTO_OFF_ENTITY,
          auto_off_time_format: "minutes",
          off_state_content: ["auto_off"],
        })
      );
      card.hass = createMockHass({
        states: {
          [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "300", {
            unit_of_measurement: "min",
          }),
        },
      });
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "300 min"
      );
    });

    it("hides button group and uses 1-row sizing when show_buttons is false, while keeping more-info dialog on tap", async () => {
      const card = await mountCard({ show_buttons: false });

      expect(
        card.shadowRoot!.querySelector("ha-control-button-group")
      ).toBeNull();
      expect(card.getCardSize()).toBe(1);
      expect(card.getGridOptions()).toEqual({
        columns: 6,
        rows: 1,
        min_columns: 6,
        min_rows: 1,
      });

      card.shadowRoot!.querySelector("ha-tile-container")!.dispatchEvent(
        new CustomEvent("action", { detail: { action: "tap" } })
      );
      await card.updateComplete;
      expect(
        card.shadowRoot!.querySelector("switcher-boiler-more-info-dialog")
      ).not.toBeNull();
    });
  });

  describe("timestamp shutdown_time formatting and live countdown", () => {
    it("formats short and hh:mm:ss timestamps accurately and ticks every second", async () => {
      vi.useFakeTimers();
      const baseNow = new Date("2026-01-01T12:00:00.000Z").getTime();
      vi.setSystemTime(baseNow);

      const targetIso = new Date(baseNow + 3905 * 1000).toISOString(); // 1h 5m 5s
      const card = await mountCard(
        {
          shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
          shutdown_time_format: "short",
          on_state_content: ["shutdown_time"],
        },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
            [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
              DEFAULT_SHUTDOWN_TIME_ENTITY,
              targetIso,
              { device_class: "timestamp" }
            ),
          },
        }
      );

      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("1:05");

      // Switch to hh:mm:ss format
      card.setConfig(
        createMockConfig({
          shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
          shutdown_time_format: "hh:mm:ss",
          on_state_content: ["shutdown_time"],
        })
      );
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "01:05:05"
      );

      // Advance 5 seconds -> live interval ticks
      await vi.advanceTimersByTimeAsync(5000);
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe(
        "01:05:00"
      );

      // Disconnecting stops interval without errors
      card.remove();
      await vi.advanceTimersByTimeAsync(5000);
    });

    it("formats under-hour, final-minute, and expired short timestamps", async () => {
      vi.useFakeTimers();
      const baseNow = new Date("2026-01-01T12:00:00.000Z").getTime();
      vi.setSystemTime(baseNow);

      const card = await mountCard(
        {
          shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
          shutdown_time_format: "short",
          on_state_content: ["shutdown_time"],
        },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
            [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
              DEFAULT_SHUTDOWN_TIME_ENTITY,
              new Date(baseNow + 45 * 1000).toISOString(),
              { device_class: "timestamp" }
            ),
          },
        }
      );

      expect(card.shadowRoot!.querySelector("#state")!.textContent).toContain(
        "45"
      );

      // Expired / unknown -> "--"
      card.hass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
          [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
            DEFAULT_SHUTDOWN_TIME_ENTITY,
            "unknown",
            { device_class: "timestamp" }
          ),
        },
      });
      await card.updateComplete;
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("--");
    });
  });

  describe("colors, icon sensor, and thresholds", () => {
    it("applies configured tile colors when ON and none when OFF", async () => {
      const card = await mountCard({ color: "blue" });
      const haCardOff = card.shadowRoot!.querySelector("ha-card") as HTMLElement;
      expect(haCardOff.style.getPropertyValue("--tile-color")).toBe("");

      card.hass = createMockHass({
        states: { [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on") },
      });
      await card.updateComplete;
      expect(haCardOff.style.getPropertyValue("--tile-color")).toBe(
        "var(--blue-color)"
      );

      card.setConfig(createMockConfig({ color: "#123456" }));
      await card.updateComplete;
      expect(haCardOff.style.getPropertyValue("--tile-color")).toBe("#123456");

      card.setConfig(createMockConfig({ color: "state" }));
      await card.updateComplete;
      expect(haCardOff.style.getPropertyValue("--tile-color")).toContain(
        "--state-switch-on-color"
      );
    });

    it("renders icon_sensor with temp_resolution and color_thresholds", async () => {
      const card = await mountCard(
        {
          icon_sensor: DEFAULT_TEMP_ENTITY,
          temp_resolution: 2,
          color_thresholds: true,
          cold_threshold: 25,
          hot_threshold: 55,
        },
        {
          states: {
            [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "20.456"),
          },
        }
      );

      const iconText = card.shadowRoot!.querySelector(".icon-sensor")!;
      expect(iconText.classList.contains("resolution-2")).toBe(true);
      expect(iconText.textContent).toBe("20.46°");

      const tileIcon = card.shadowRoot!.querySelector(
        "ha-tile-icon"
      ) as HTMLElement;
      expect(tileIcon.style.getPropertyValue("--tile-icon-color")).toBe(
        "var(--blue-color, #2196f3)"
      );

      // Warm range
      card.hass = createMockHass({
        states: {
          [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "40"),
        },
      });
      await card.updateComplete;
      expect(tileIcon.style.getPropertyValue("--tile-icon-color")).toBe(
        "var(--orange-color, #ff6f22)"
      );

      // Hot range
      card.hass = createMockHass({
        states: {
          [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "65"),
        },
      });
      await card.updateComplete;
      expect(tileIcon.style.getPropertyValue("--tile-icon-color")).toBe(
        "var(--red-color, #f44336)"
      );
    });
  });

  describe("primary and secondary information", () => {
    const text = (card: SwitcherBoilerCard, selector: string) =>
      card.shadowRoot!.querySelector(selector)?.textContent?.trim();
    const onState = () => ({
      [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on", {
        friendly_name: "Switcher Boiler",
      }),
    });

    it("shows any content on either line", async () => {
      const card = await mountCard(
        {
          name: undefined,
          power: DEFAULT_POWER_ENTITY,
          auto_off: DEFAULT_AUTO_OFF_ENTITY,
          primary: [
            { type: "sensor", sensor: "power" },
            { type: "sensor", sensor: "auto_off" },
          ],
          off_secondary: [{ type: "text", text: "Hot water" }],
        },
        {}
      );

      expect(text(card, "#name")).toBe("0W • 5:00");
      expect(text(card, "#state")).toBe("Hot water");
    });

    it("picks the secondary line by switch state", async () => {
      const config = {
        on_secondary: [{ type: "text", text: "Heating" }],
        off_secondary: [{ type: "text", text: "Idle" }],
      };
      expect(text(await mountCard(config), "#state")).toBe("Idle");
      expect(
        text(await mountCard(config, { states: onState() }), "#state")
      ).toBe("Heating");
    });

    it("ticks a countdown shown in the primary line", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));
      const card = await mountCard({
        name: undefined,
        shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
        shutdown_time_format: "hh:mm:ss",
        primary: [{ type: "sensor", sensor: "shutdown_time" }],
      }, {
        states: {
          [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
            DEFAULT_SHUTDOWN_TIME_ENTITY,
            "2026-01-01T12:01:00.000Z",
            { device_class: "timestamp" }
          ),
        },
      });

      expect(text(card, "#name")).toBe("00:01:00");
      vi.advanceTimersByTime(1000);
      await card.updateComplete;
      expect(text(card, "#name")).toBe("00:00:59");
    });

    it("drops the slot of a hidden line and keeps the card labelled", async () => {
      const card = await mountCard({
        name: undefined,
        primary: [],
        off_secondary: false,
      });

      expect(card.shadowRoot!.querySelector('[slot="primary"]')).toBeNull();
      expect(card.shadowRoot!.querySelector('[slot="secondary"]')).toBeNull();
      expect(
        card.shadowRoot!.querySelector("ha-card")!.getAttribute("aria-label")
      ).toBe("Switcher Boiler");
    });

    it("falls back when a configured line resolves to nothing", async () => {
      const card = await mountCard({
        name: undefined,
        primary: [{ type: "sensor", sensor: "power" }],
        off_secondary: [{ type: "sensor", sensor: "current" }],
      });

      expect(text(card, "#name")).toBe("Switcher Boiler");
      expect(text(card, "#state")).toBe("Off");
    });

    it("keeps primary text and shows only Unavailable as secondary", async () => {
      const card = await mountCard(
        {
          name: undefined,
          power: DEFAULT_POWER_ENTITY,
          primary: [
            { type: "text", text: "Boiler" },
            { type: "state" },
            { type: "sensor", sensor: "power" },
          ],
          off_secondary: [{ type: "text", text: "Idle" }],
        },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "unavailable", {
              friendly_name: "Switcher Boiler",
            }),
          },
        }
      );

      expect(text(card, "#name")).toBe("Boiler • unavailable");
      expect(text(card, "#state")).toBe("unavailable");
    });

    it("titles the more-info dialog from a name-only primary line", async () => {
      const titleFor = async (primary: unknown) => {
        const dialog = document.createElement(
          "switcher-boiler-more-info-dialog"
        ) as SwitcherBoilerMoreInfoDialog;
        dialog.hass = createMockHass();
        dialog.config = createMockConfig({ name: undefined, primary });
        dialog.open = true;
        document.body.appendChild(dialog);
        await dialog.updateComplete;
        return (
          dialog.shadowRoot!.querySelector("ha-dialog") as unknown as {
            headerTitle: string;
          }
        ).headerTitle;
      };

      expect(await titleFor([{ type: "text", text: "Hot water" }])).toBe(
        "Hot water"
      );
      expect(await titleFor([{ type: "state" }])).toBe("Switcher Boiler");
    });
  });

  describe("user actions & service calls", () => {
    it("calls homeassistant.toggle when power button is clicked", async () => {
      const callService = vi.fn().mockResolvedValue(undefined);
      const card = await mountCard({}, { callService });

      const powerBtn = card.shadowRoot!.querySelector(
        "ha-control-button.power"
      ) as HTMLElement;
      powerBtn.click();

      expect(callService).toHaveBeenCalledTimes(1);
      expect(callService).toHaveBeenCalledWith("homeassistant", "toggle", {
        entity_id: DEFAULT_ENTITY_ID,
      });
    });

    it("cycles timer values (deduped, filtered, sorted) and calls switcher_kis.turn_on_with_timer", async () => {
      const callService = vi.fn().mockResolvedValue(undefined);
      const card = await mountCard(
        { timer_values: ["45", "15", "45", "200", "0", "30"] },
        { callService }
      );

      const buttons = card.shadowRoot!.querySelectorAll("ha-control-button");
      const timerBtn = buttons[1] as HTMLElement;
      const cycleBtn = buttons[2] as HTMLElement;

      expect(cycleBtn.textContent?.trim()).toBe("15");

      cycleBtn.click();
      await card.updateComplete;
      expect(cycleBtn.textContent?.trim()).toBe("30");

      timerBtn.click();
      expect(callService).toHaveBeenCalledWith(
        "switcher_kis",
        "turn_on_with_timer",
        {
          entity_id: DEFAULT_ENTITY_ID,
          timer_minutes: "30",
        }
      );
    });

    it("opens custom more-info dialog on card tap and dispatches hass-more-info on icon tap with icon_sensor", async () => {
      const card = await mountCard({ icon_sensor: DEFAULT_TEMP_ENTITY });
      const events: Array<{ entityId: string; view?: string }> = [];
      card.addEventListener("hass-more-info", (e: Event) => {
        events.push((e as CustomEvent).detail);
      });

      const container = card.shadowRoot!.querySelector("ha-tile-container")!;
      container.dispatchEvent(
        new CustomEvent("action", { detail: { action: "hold" } })
      );
      expect(
        card.shadowRoot!.querySelector("switcher-boiler-more-info-dialog")
      ).toBeNull();
      expect(events).toHaveLength(0);

      // Card tap opens custom more-info dialog without firing hass-more-info
      container.dispatchEvent(
        new CustomEvent("action", { detail: { action: "tap" } })
      );
      await card.updateComplete;
      const dialog = card.shadowRoot!.querySelector(
        "switcher-boiler-more-info-dialog"
      ) as SwitcherBoilerMoreInfoDialog;
      expect(dialog).not.toBeNull();
      expect(dialog.open).toBe(true);
      expect(events).toHaveLength(0);

      // Clicking History inside custom dialog closes it and fires native hass-more-info
      dialog.dispatchEvent(
        new CustomEvent("open-native-more-info", {
          bubbles: true,
          composed: true,
          detail: { entityId: DEFAULT_ENTITY_ID, view: "history" },
        })
      );
      await card.updateComplete;
      expect(
        card.shadowRoot!.querySelector("switcher-boiler-more-info-dialog")
      ).toBeNull();
      expect(events).toEqual([{ entityId: DEFAULT_ENTITY_ID, view: "history" }]);

      // Icon tap with icon_sensor still fires native hass-more-info for icon_sensor
      const tileIcon = card.shadowRoot!.querySelector("ha-tile-icon")!;
      tileIcon.dispatchEvent(
        new CustomEvent("action", { detail: { action: "tap" } })
      );
      expect(events).toEqual([
        { entityId: DEFAULT_ENTITY_ID, view: "history" },
        { entityId: DEFAULT_TEMP_ENTITY },
      ]);
    });

    it("returns to custom more-info dialog when back chevron is clicked in native History/Settings subview", async () => {
      const haRootEl = document.createElement("home-assistant");
      const haShadow = haRootEl.attachShadow({ mode: "open" });
      const nativeMoreInfo = document.createElement("ha-more-info-dialog") as HTMLElement & {
        closeDialog: ReturnType<typeof vi.fn>;
      };
      nativeMoreInfo.closeDialog = vi.fn();
      const nativeShadow = nativeMoreInfo.attachShadow({ mode: "open" });
      const backBtn = document.createElement("ha-icon-button-prev");
      const nativeBackSpy = vi.fn();
      backBtn.addEventListener("click", nativeBackSpy);
      nativeShadow.appendChild(backBtn);
      haShadow.appendChild(nativeMoreInfo);
      document.body.appendChild(haRootEl);

      const card = await mountCard();
      card.shadowRoot!.querySelector("ha-tile-container")!.dispatchEvent(
        new CustomEvent("action", { detail: { action: "tap" } })
      );
      await card.updateComplete;

      const dialog = card.shadowRoot!.querySelector(
        "switcher-boiler-more-info-dialog"
      )!;
      dialog.dispatchEvent(
        new CustomEvent("open-native-more-info", {
          bubbles: true,
          composed: true,
          detail: { entityId: DEFAULT_ENTITY_ID, view: "history" },
        })
      );
      await card.updateComplete;
      expect(
        card.shadowRoot!.querySelector("switcher-boiler-more-info-dialog")
      ).toBeNull();

      // Click back chevron inside HA's ha-more-info-dialog
      backBtn.click();
      await card.updateComplete;

      // Native _goBack listener was stopped, closeDialog was called, and our popup reopened
      expect(nativeBackSpy).not.toHaveBeenCalled();
      expect(nativeMoreInfo.closeDialog).toHaveBeenCalledTimes(1);
      expect(
        card.shadowRoot!.querySelector("switcher-boiler-more-info-dialog")
      ).not.toBeNull();
    });

    it("detaches subview back watcher when native more-info dialog closes normally", async () => {
      const nativeMoreInfo = document.createElement("ha-more-info-dialog") as HTMLElement & {
        closeDialog: ReturnType<typeof vi.fn>;
      };
      nativeMoreInfo.closeDialog = vi.fn();
      const nativeShadow = nativeMoreInfo.attachShadow({ mode: "open" });
      const backBtn = document.createElement("ha-icon-button-prev");
      const nativeBackSpy = vi.fn();
      backBtn.addEventListener("click", nativeBackSpy);
      nativeShadow.appendChild(backBtn);
      document.body.appendChild(nativeMoreInfo);

      const card = await mountCard();
      card.shadowRoot!.querySelector("ha-tile-container")!.dispatchEvent(
        new CustomEvent("action", { detail: { action: "tap" } })
      );
      await card.updateComplete;

      card.shadowRoot!
        .querySelector("switcher-boiler-more-info-dialog")!
        .dispatchEvent(
          new CustomEvent("open-native-more-info", {
            bubbles: true,
            composed: true,
            detail: { entityId: DEFAULT_ENTITY_ID, view: "settings" },
          })
        );
      await card.updateComplete;

      // Dismiss native dialog normally
      nativeMoreInfo.dispatchEvent(new CustomEvent("closed"));
      backBtn.click();
      await card.updateComplete;

      expect(nativeBackSpy).toHaveBeenCalledTimes(1);
      expect(
        card.shadowRoot!.querySelector("switcher-boiler-more-info-dialog")
      ).toBeNull();
    });

    it("reopens custom more-info dialog when closing a sensor more-info opened from the list", async () => {
      const nativeMoreInfo = document.createElement("ha-more-info-dialog");
      nativeMoreInfo.attachShadow({ mode: "open" });
      document.body.appendChild(nativeMoreInfo);

      const card = await mountCard({ power: DEFAULT_POWER_ENTITY });
      card.shadowRoot!.querySelector("ha-tile-container")!.dispatchEvent(
        new CustomEvent("action", { detail: { action: "tap" } })
      );
      await card.updateComplete;

      card.shadowRoot!
        .querySelector("switcher-boiler-more-info-dialog")!
        .dispatchEvent(
          new CustomEvent("open-native-more-info", {
            bubbles: true,
            composed: true,
            detail: { entityId: DEFAULT_POWER_ENTITY },
          })
        );
      await card.updateComplete;
      expect(
        card.shadowRoot!.querySelector("switcher-boiler-more-info-dialog")
      ).toBeNull();

      // Close sensor's native more-info dialog -> custom popup reopens
      nativeMoreInfo.dispatchEvent(new CustomEvent("closed"));
      await card.updateComplete;

      expect(
        card.shadowRoot!.querySelector("switcher-boiler-more-info-dialog")
      ).not.toBeNull();
    });
  });

  describe("HIGH severity hardening", () => {
    it("falls back to default timerValue for empty, non-array, or invalid timer_values", async () => {
      const callService = vi.fn().mockResolvedValue(undefined);
      for (const badTimerValues of [[], "30", ["999", "0", "15.5", "abc"]]) {
        const card = await mountCard(
          { timer_values: badTimerValues },
          { callService }
        );
        expect(card.timerValue).toBe("15");
        const buttons = card.shadowRoot!.querySelectorAll("ha-control-button");
        (buttons[1] as HTMLElement).click();
        expect(callService).toHaveBeenLastCalledWith(
          "switcher_kis",
          "turn_on_with_timer",
          { entity_id: DEFAULT_ENTITY_ID, timer_minutes: "15" }
        );
        card.remove();
      }
    });

    it("renders unavailable/unknown state with disabled controls and blocks service calls", async () => {
      for (const state of ["unavailable", "unknown"] as const) {
        const callService = vi.fn().mockResolvedValue(undefined);
        const card = await mountCard(
          {},
          {
            states: {
              [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, state, {
                friendly_name: "Boiler",
              }),
            },
            callService,
          }
        );

        const haCard = card.shadowRoot!.querySelector("ha-card") as HTMLElement;
        expect(haCard.style.getPropertyValue("--tile-color")).toBe(
          "var(--state-unavailable-color)"
        );
        expect(
          card.shadowRoot!.querySelector("#state")?.textContent?.trim()
        ).toBe(state);

        const buttons = card.shadowRoot!.querySelectorAll(
          "ha-control-button"
        ) as NodeListOf<HTMLElement & { disabled?: boolean }>;
        expect(buttons).toHaveLength(3);
        buttons.forEach((btn) => {
          expect(btn.disabled).toBe(true);
          btn.click();
        });
        expect(callService).not.toHaveBeenCalled();
        card.remove();
      }
    });

    it("handles string on_state_content without crashing", async () => {
      const card = await mountCard(
        { on_state_content: "power", power: DEFAULT_POWER_ENTITY },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
          },
        }
      );

      expect(
        card.shadowRoot!.querySelector("#state")?.textContent?.trim()
      ).toBe("0W");
    });

    it("refreshes _now immediately when transitioning from OFF to ON with timestamp shutdown_time", async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
        const card = await mountCard(
          {
            shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
            on_state_content: ["shutdown_time"],
          },
          {
            states: {
              [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "off"),
              [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
                DEFAULT_SHUTDOWN_TIME_ENTITY,
                "2026-01-01T12:00:00Z",
                { device_class: "timestamp" }
              ),
            },
          }
        );

        // Advance 2 hours while OFF (tick timer is stopped)
        vi.setSystemTime(new Date("2026-01-01T14:00:00Z"));
        card.hass = createMockHass({
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
            [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
              DEFAULT_SHUTDOWN_TIME_ENTITY,
              "2026-01-01T14:15:00Z",
              { device_class: "timestamp" }
            ),
          },
        });
        await card.updateComplete;

        expect(
          card.shadowRoot!.querySelector("#state")?.textContent?.trim()
        ).toBe("15 min");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("MEDIUM severity hardening", () => {
    it("validates one-sided thresholds, rejects booleans, and does not mutate config on error", () => {
      const card = new SwitcherBoilerCard();
      const validConfig = createMockConfig({ cold_threshold: 15, hot_threshold: 45 });
      card.setConfig(validConfig);

      expect(() =>
        card.setConfig(createMockConfig({ cold_threshold: 60 }))
      ).toThrow("Cold Threshold must be lower then Hot Threshold");
      expect(() =>
        card.setConfig(createMockConfig({ hot_threshold: 10 }))
      ).toThrow("Cold Threshold must be lower then Hot Threshold");
      expect(() =>
        card.setConfig(createMockConfig({ cold_threshold: true }))
      ).toThrow("Threshold must be a finite number");
      expect(() =>
        card.setConfig(createMockConfig({ temp_resolution: true }))
      ).toThrow("Temperature Resolution must be a number and only 0, 1, or 2");

      // Previous valid config remains intact after failed setConfig
      expect(card.config.cold_threshold).toBe(15);
      expect(card.config.hot_threshold).toBe(45);
    });

    it("supports 0 threshold and normalizes string/empty temp_resolution", async () => {
      const card = await mountCard(
        {
          icon_sensor: DEFAULT_TEMP_ENTITY,
          color_thresholds: true,
          cold_threshold: 0,
          hot_threshold: 50,
          temp_resolution: "0",
        },
        {
          states: {
            [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "0"),
          },
        }
      );

      const iconEl = card.shadowRoot!.querySelector("ha-tile-icon") as HTMLElement;
      expect(iconEl.style.getPropertyValue("--tile-icon-color")).toContain("blue");
      const sensorSpan = card.shadowRoot!.querySelector(".icon-sensor")!;
      expect(sensorSpan.classList.contains("resolution-0")).toBe(true);
    });

    it("selects a switch entity in getStubConfig when hass or entities are provided", () => {
      const hass = createMockHass();
      expect(SwitcherBoilerCard.getStubConfig(hass).entity).toBe(
        DEFAULT_ENTITY_ID
      );
      expect(
        SwitcherBoilerCard.getStubConfig(undefined, [
          "sensor.temp",
          "switch.other_plug",
          "switch.my_boiler",
        ]).entity
      ).toBe("switch.my_boiler");
    });

    it("pre-populates enabled switcher_kis sensors in getStubConfig only when a switcher_kis switch is preselected", () => {
      const hass = createMockHass({
        states: {
          [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
            DEFAULT_SHUTDOWN_TIME_ENTITY,
            "2026-01-01T13:00:00Z",
            { device_class: "timestamp" }
          ),
        },
        entities: {
          [DEFAULT_ENTITY_ID]: {
            entity_id: DEFAULT_ENTITY_ID,
            device_id: "dev-1",
            platform: "switcher_kis",
          },
          [DEFAULT_SHUTDOWN_TIME_ENTITY]: {
            entity_id: DEFAULT_SHUTDOWN_TIME_ENTITY,
            device_id: "dev-1",
            platform: "switcher_kis",
            translation_key: "shutdown_time",
            disabled_by: null,
          },
          [DEFAULT_AUTO_OFF_ENTITY]: {
            entity_id: DEFAULT_AUTO_OFF_ENTITY,
            device_id: "dev-1",
            platform: "switcher_kis",
            translation_key: "auto_off",
            disabled_by: "integration",
          },
          [DEFAULT_CURRENT_ENTITY]: {
            entity_id: DEFAULT_CURRENT_ENTITY,
            device_id: "dev-1",
            platform: "switcher_kis",
            translation_key: "electric_current",
            disabled_by: null,
          },
          [DEFAULT_POWER_ENTITY]: {
            entity_id: DEFAULT_POWER_ENTITY,
            device_id: "dev-1",
            platform: "switcher_kis",
            translation_key: "power_consumption",
            disabled_by: null,
          },
          [DEFAULT_TEMP_ENTITY]: {
            entity_id: DEFAULT_TEMP_ENTITY,
            device_id: "dev-1",
            platform: "switcher_kis",
            translation_key: "temperature",
            disabled_by: null,
          },
        },
      });

      const stub = SwitcherBoilerCard.getStubConfig(hass);
      expect(stub).toMatchObject({
        entity: DEFAULT_ENTITY_ID,
        shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
        auto_off: "",
        current: DEFAULT_CURRENT_ENTITY,
        power: DEFAULT_POWER_ENTITY,
        icon_sensor: "",
      });

      const noSwitchHass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: undefined,
        },
        entities: {
          [DEFAULT_POWER_ENTITY]: {
            entity_id: DEFAULT_POWER_ENTITY,
            device_id: "dev-1",
            platform: "switcher_kis",
            disabled_by: null,
          },
        },
      });
      const emptyStub = SwitcherBoilerCard.getStubConfig(noSwitchHass);
      expect(emptyStub.entity).toBe("");
      expect(emptyStub.power).toBe("");
      const stubCard = new SwitcherBoilerCard();
      expect(() => stubCard.setConfig(emptyStub)).toThrow(
        "You need to define an entity"
      );
    });

    it("finds the boiler in entitiesFallback when the unused list has no switch", () => {
      const hass = createMockHass({
        states: {
          "sensor.temp": makeEntity("sensor.temp", "20"),
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
        },
        entities: {
          [DEFAULT_ENTITY_ID]: {
            entity_id: DEFAULT_ENTITY_ID,
            device_id: "dev-1",
            platform: "switcher_kis",
            disabled_by: null,
          },
        },
      });
      const stub = SwitcherBoilerCard.getStubConfig(
        hass,
        ["sensor.temp"],
        [DEFAULT_ENTITY_ID]
      );
      expect(stub.entity).toBe(DEFAULT_ENTITY_ID);
    });

    it("prefers a boiler in entitiesFallback over an unrelated unused switch", () => {
      const hass = createMockHass({
        states: {
          "switch.other_plug": makeEntity("switch.other_plug", "off"),
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
        },
        entities: {
          [DEFAULT_ENTITY_ID]: {
            entity_id: DEFAULT_ENTITY_ID,
            device_id: "dev-1",
            platform: "switcher_kis",
            disabled_by: null,
          },
        },
      });
      const stub = SwitcherBoilerCard.getStubConfig(
        hass,
        ["switch.other_plug"],
        [DEFAULT_ENTITY_ID]
      );
      expect(stub.entity).toBe(DEFAULT_ENTITY_ID);
    });

    it("finds an unavailable boiler through hass.states when it is in neither list", () => {
      const hass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "unavailable"),
        },
        entities: {
          [DEFAULT_ENTITY_ID]: {
            entity_id: DEFAULT_ENTITY_ID,
            device_id: "dev-1",
            platform: "switcher_kis",
            disabled_by: null,
          },
        },
      });
      expect(SwitcherBoilerCard.getStubConfig(hass, [], []).entity).toBe(
        DEFAULT_ENTITY_ID
      );
    });

    it("selects the unused boiler when another boiler is already on the dashboard", () => {
      const used = "switch.switcher_used";
      const hass = createMockHass({
        states: {
          [used]: makeEntity(used, "on"),
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "off"),
        },
        entities: {
          [used]: { entity_id: used, device_id: "dev-2", platform: "switcher_kis", disabled_by: null },
          [DEFAULT_ENTITY_ID]: {
            entity_id: DEFAULT_ENTITY_ID,
            device_id: "dev-1",
            platform: "switcher_kis",
            disabled_by: null,
          },
        },
      });
      expect(
        SwitcherBoilerCard.getStubConfig(hass, [DEFAULT_ENTITY_ID], [used]).entity
      ).toBe(DEFAULT_ENTITY_ID);
    });

    it("does not attach native more-info watcher if card disconnects before microtask", async () => {
      const nativeMoreInfo = document.createElement("ha-more-info-dialog");
      nativeMoreInfo.attachShadow({ mode: "open" });
      const addSpy = vi.spyOn(nativeMoreInfo, "addEventListener");
      document.body.appendChild(nativeMoreInfo);

      const card = await mountCard();
      card.shadowRoot!.querySelector("ha-tile-container")!.dispatchEvent(
        new CustomEvent("action", { detail: { action: "tap" } })
      );
      await card.updateComplete;

      card.shadowRoot!
        .querySelector("switcher-boiler-more-info-dialog")!
        .dispatchEvent(
          new CustomEvent("open-native-more-info", {
            bubbles: true,
            composed: true,
            detail: { entityId: DEFAULT_POWER_ENTITY },
          })
        );
      card.remove();
      await Promise.resolve();
      await new Promise((r) => setTimeout(r, 20));

      expect(addSpy).not.toHaveBeenCalled();
    });

    it("falls back to dispatching null entityId when closeDialog is unavailable", async () => {
      const nativeMoreInfo = document.createElement("ha-more-info-dialog");
      const nativeShadow = nativeMoreInfo.attachShadow({ mode: "open" });
      const backBtn = document.createElement("ha-icon-button-prev");
      nativeShadow.appendChild(backBtn);
      document.body.appendChild(nativeMoreInfo);

      const card = await mountCard();
      const dispatched: Array<{ entityId: string | null; view?: string }> = [];
      card.addEventListener("hass-more-info", (e: Event) => {
        dispatched.push((e as CustomEvent).detail);
      });

      card.shadowRoot!.querySelector("ha-tile-container")!.dispatchEvent(
        new CustomEvent("action", { detail: { action: "tap" } })
      );
      await card.updateComplete;

      card.shadowRoot!
        .querySelector("switcher-boiler-more-info-dialog")!
        .dispatchEvent(
          new CustomEvent("open-native-more-info", {
            bubbles: true,
            composed: true,
            detail: { entityId: DEFAULT_ENTITY_ID, view: "history" },
          })
        );
      await card.updateComplete;

      backBtn.click();
      await card.updateComplete;

      expect(dispatched).toContainEqual({ entityId: null });
    });

    it("guards rapid double-clicks while callService is pending and handles rejections", async () => {
      let rejectFn!: (err: Error) => void;
      const callService = vi.fn().mockImplementation(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectFn = reject;
          })
      );
      const card = await mountCard({}, { callService });
      const powerBtn = card.shadowRoot!.querySelectorAll(
        "ha-control-button"
      )[0] as HTMLElement;

      powerBtn.click();
      powerBtn.click();
      expect(callService).toHaveBeenCalledTimes(1);

      rejectFn(new Error("network"));
      await Promise.resolve();
      await Promise.resolve();

      // Next click works after rejection settles
      powerBtn.click();
      expect(callService).toHaveBeenCalledTimes(2);
    });

    it("localizes control button labels and uses icon_sensor friendly_name for icon label", async () => {
      const card = await mountCard(
        { icon_sensor: DEFAULT_TEMP_ENTITY },
        {
          language: "he",
          states: {
            [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "42", {
              friendly_name: "חיישן טמפרטורה",
            }),
          },
          localize: () => "",
        }
      );

      const iconEl = card.shadowRoot!.querySelector(
        "ha-tile-icon"
      ) as HTMLElement & { accessibleLabel: string };
      expect(iconEl.accessibleLabel).toBe("חיישן טמפרטורה: 42.0°");

      const buttons = card.shadowRoot!.querySelectorAll(
        "ha-control-button"
      ) as NodeListOf<HTMLElement & { label: string }>;
      expect(buttons[0].label).toBe("הפעל");
      expect(buttons[1].label).toBe("הפעל ל-15 דק׳");
      expect(buttons[2].label).toBe("טיימר: 15 דק׳");
    });
  });

  describe("LOW severity hardening", () => {
    it("ignores empty or non-finite auto_off, icon_sensor, and unavailable shutdown_time values", async () => {
      const card = await mountCard(
        {
          auto_off: DEFAULT_AUTO_OFF_ENTITY,
          icon_sensor: DEFAULT_TEMP_ENTITY,
          shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
          off_state_content: ["shutdown_time", "auto_off"],
        },
        {
          states: {
            [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "   "),
            [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "Infinity"),
            [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
              DEFAULT_SHUTDOWN_TIME_ENTITY,
              "unavailable"
            ),
          },
        }
      );

      expect(card.shadowRoot!.querySelector(".icon-sensor")).toBeNull();
      expect(
        card.shadowRoot!.querySelector("#state")?.textContent?.trim()
      ).toBe("Off");
    });

    it("rejects unsafe CSS color payloads in computeTileColor", async () => {
      const card = await mountCard(
        { color: "var(--x, url(https://evil.example))" },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
          },
        }
      );

      const haCard = card.shadowRoot!.querySelector("ha-card") as HTMLElement;
      expect(haCard.style.getPropertyValue("--tile-color")).toBe(
        "var(--red-color, #f44336)"
      );
    });

    it("wraps each state content item in <bdi> to isolate mixed Hebrew/English bidi text", async () => {
      const card = await mountCard(
        {
          current: DEFAULT_CURRENT_ENTITY,
          auto_off: DEFAULT_AUTO_OFF_ENTITY,
          power: DEFAULT_POWER_ENTITY,
          on_state_content: ["current", "auto_off", "power"],
        },
        {
          language: "he",
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
            [DEFAULT_CURRENT_ENTITY]: makeEntity(
              DEFAULT_CURRENT_ENTITY,
              "10.87",
              { unit_of_measurement: "A" }
            ),
            [DEFAULT_AUTO_OFF_ENTITY]: makeEntity(DEFAULT_AUTO_OFF_ENTITY, "30"),
            [DEFAULT_POWER_ENTITY]: makeEntity(DEFAULT_POWER_ENTITY, "2500", {
              unit_of_measurement: "W",
            }),
          },
        }
      );

      const stateEl = card.shadowRoot!.querySelector("#state")!;
      const bdis = Array.from(stateEl.querySelectorAll("bdi")).map(
        (el) => el.textContent
      );
      expect(bdis).toEqual(["10.87A", "30 דק׳", "2500W"]);
      expect(stateEl.textContent).toBe("10.87A • 30 דק׳ • 2500W");
    });

    it("strips trailing decimal zeros from current sensor reading (11.20 -> 11.2A, 11.00 -> 11A)", async () => {
      const card = await mountCard(
        {
          current: DEFAULT_CURRENT_ENTITY,
          on_state_content: ["current"],
        },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
            [DEFAULT_CURRENT_ENTITY]: makeEntity(
              DEFAULT_CURRENT_ENTITY,
              "11.20",
              { unit_of_measurement: "A" }
            ),
          },
        }
      );
      expect(
        card.shadowRoot!.querySelector("#state")?.textContent?.trim()
      ).toBe("11.2A");

      card.hass = createMockHass({
        states: {
          [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "on"),
          [DEFAULT_CURRENT_ENTITY]: makeEntity(
            DEFAULT_CURRENT_ENTITY,
            "11.00",
            { unit_of_measurement: "A" }
          ),
        },
      });
      await card.updateComplete;
      expect(
        card.shadowRoot!.querySelector("#state")?.textContent?.trim()
      ).toBe("11A");
    });

    it("does not start tick interval when shutdown_time is unknown/expired or after card removal", async () => {
      vi.useFakeTimers();
      const setIntervalSpy = vi.spyOn(window, "setInterval");
      try {
        vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
        const card = await mountCard(
          {
            shutdown_time: DEFAULT_SHUTDOWN_TIME_ENTITY,
          },
          {
            states: {
              [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
                DEFAULT_SHUTDOWN_TIME_ENTITY,
                "unknown",
                { device_class: "timestamp" }
              ),
            },
          }
        );

        expect(setIntervalSpy).not.toHaveBeenCalled();

        // Expired timestamp should also not start the interval
        card.hass = createMockHass({
          states: {
            [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
              DEFAULT_SHUTDOWN_TIME_ENTITY,
              "2026-01-01T11:59:00Z",
              { device_class: "timestamp" }
            ),
          },
        });
        await card.updateComplete;
        expect(setIntervalSpy).not.toHaveBeenCalled();

        // Future timestamp starts the interval
        card.hass = createMockHass({
          states: {
            [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
              DEFAULT_SHUTDOWN_TIME_ENTITY,
              "2026-01-01T12:05:00Z",
              { device_class: "timestamp" }
            ),
          },
        });
        await card.updateComplete;
        expect(setIntervalSpy).toHaveBeenCalledTimes(1);

        // Detach card and push another hass update -> must not restart interval
        setIntervalSpy.mockClear();
        card.remove();
        card.hass = createMockHass({
          states: {
            [DEFAULT_SHUTDOWN_TIME_ENTITY]: makeEntity(
              DEFAULT_SHUTDOWN_TIME_ENTITY,
              "2026-01-01T12:10:00Z",
              { device_class: "timestamp" }
            ),
          },
        });
        await card.updateComplete;
        expect(setIntervalSpy).not.toHaveBeenCalled();
      } finally {
        setIntervalSpy.mockRestore();
        vi.useRealTimers();
      }
    });

    it("ignores Object.prototype entity IDs and non-string states without throwing", async () => {
      const card = await mountCard(
        {
          auto_off: "toString",
          power: "constructor",
          icon_sensor: DEFAULT_TEMP_ENTITY,
          off_state_content: ["auto_off", "power"],
        },
        {
          states: {
            [DEFAULT_TEMP_ENTITY]: makeEntity(
              DEFAULT_TEMP_ENTITY,
              null as unknown as string
            ),
          },
        }
      );

      expect(card.shadowRoot!.querySelector(".icon-sensor")).toBeNull();
      expect(
        card.shadowRoot!.querySelector("#state")?.textContent?.trim()
      ).toBe("Off");
    });

    it("rejects booleans and arrays in timer_values normalization", async () => {
      const card = await mountCard({
        timer_values: [true, false, null, [30], "45"] as unknown as string[],
      });
      expect(card.timerValue).toBe("45");

      const fallbackCard = await mountCard({
        timer_values: [true, false, null, [30]] as unknown as string[],
      });
      expect(fallbackCard.timerValue).toBe("15");
    });

    it("blocks concurrent power and timer service calls for the same entity", async () => {
      let resolveFn!: () => void;
      const callService = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveFn = resolve;
          })
      );
      const card = await mountCard({}, { callService });
      const buttons = card.shadowRoot!.querySelectorAll(
        "ha-control-button"
      ) as NodeListOf<HTMLElement>;

      buttons[0].click();
      buttons[1].click();
      expect(callService).toHaveBeenCalledTimes(1);
      expect(callService).toHaveBeenCalledWith("homeassistant", "toggle", {
        entity_id: DEFAULT_ENTITY_ID,
      });

      resolveFn();
      await Promise.resolve();
      await Promise.resolve();

      buttons[1].click();
      expect(callService).toHaveBeenCalledTimes(2);
      expect(callService).toHaveBeenLastCalledWith(
        "switcher_kis",
        "turn_on_with_timer",
        { entity_id: DEFAULT_ENTITY_ID, timer_minutes: "15" }
      );
    });

    it("ignores bubbling closed events from child elements inside ha-more-info-dialog", async () => {
      const nativeMoreInfo = document.createElement("ha-more-info-dialog");
      nativeMoreInfo.attachShadow({ mode: "open" });
      const childEl = document.createElement("div");
      nativeMoreInfo.appendChild(childEl);
      document.body.appendChild(nativeMoreInfo);

      try {
        const card = await mountCard();
        card.shadowRoot!.querySelector("ha-tile-container")?.dispatchEvent(
          new CustomEvent("action", { detail: { action: "tap" } })
        );
        await card.updateComplete;
        const dialog = card.shadowRoot!.querySelector(
          "switcher-boiler-more-info-dialog"
        ) as HTMLElement & { open: boolean };

        dialog.dispatchEvent(
          new CustomEvent("open-native-more-info", {
            bubbles: true,
            composed: true,
            detail: { entityId: DEFAULT_POWER_ENTITY },
          })
        );
        await Promise.resolve();
        await card.updateComplete;
        expect(card["_moreInfoOpen"]).toBe(false);

        // Bubbling closed event from a child inside ha-more-info-dialog must be ignored
        childEl.dispatchEvent(new CustomEvent("closed", { bubbles: true }));
        expect(card["_moreInfoOpen"]).toBe(false);

        // Real closed event on ha-more-info-dialog reopens the boiler popup
        nativeMoreInfo.dispatchEvent(new CustomEvent("closed", { bubbles: true }));
        expect(card["_moreInfoOpen"]).toBe(true);
      } finally {
        nativeMoreInfo.remove();
      }
    });

    it("does not hijack Close (slot=headerNavigationIcon) in native more-info dialog", async () => {
      const nativeMoreInfo = document.createElement("ha-more-info-dialog") as HTMLElement & {
        closeDialog?: () => void;
      };
      const shadow = nativeMoreInfo.attachShadow({ mode: "open" });
      const closeBtn = document.createElement("ha-icon-button");
      closeBtn.setAttribute("slot", "headerNavigationIcon");
      shadow.appendChild(closeBtn);
      const closeDialog = vi.fn();
      nativeMoreInfo.closeDialog = closeDialog;
      document.body.appendChild(nativeMoreInfo);

      try {
        const card = await mountCard();
        card.shadowRoot!.querySelector("ha-tile-container")?.dispatchEvent(
          new CustomEvent("action", { detail: { action: "tap" } })
        );
        await card.updateComplete;
        const dialog = card.shadowRoot!.querySelector(
          "switcher-boiler-more-info-dialog"
        ) as HTMLElement;

        dialog.dispatchEvent(
          new CustomEvent("open-native-more-info", {
            bubbles: true,
            composed: true,
            detail: { entityId: DEFAULT_ENTITY_ID, view: "history" },
          })
        );
        await Promise.resolve();
        await card.updateComplete;

        closeBtn.click();
        expect(closeDialog).not.toHaveBeenCalled();
        expect(card["_moreInfoOpen"]).toBe(false);
      } finally {
        nativeMoreInfo.remove();
      }
    });

    it("cleanly stops retrying when ha-more-info-dialog is missing after 2000ms", async () => {
      let nowMs = 1000;
      const perfSpy = vi
        .spyOn(performance, "now")
        .mockImplementation(() => nowMs);
      let nextFrame: FrameRequestCallback | undefined;
      const rafSpy = vi
        .spyOn(window, "requestAnimationFrame")
        .mockImplementation((cb) => {
          nextFrame = cb;
          return 1;
        });

      try {
        const card = await mountCard();
        card.shadowRoot!.querySelector("ha-tile-container")?.dispatchEvent(
          new CustomEvent("action", { detail: { action: "tap" } })
        );
        await card.updateComplete;
        const dialog = card.shadowRoot!.querySelector(
          "switcher-boiler-more-info-dialog"
        ) as HTMLElement;

        dialog.dispatchEvent(
          new CustomEvent("open-native-more-info", {
            bubbles: true,
            composed: true,
            detail: { entityId: DEFAULT_ENTITY_ID, view: "history" },
          })
        );
        await Promise.resolve();

        expect(nextFrame).toBeDefined();
        nowMs = 3001;
        const cb = nextFrame!;
        nextFrame = undefined;
        cb(nowMs);

        expect(card["_cleanupMoreInfoWatcher"]).toBeUndefined();
      } finally {
        rafSpy.mockRestore();
        perfSpy.mockRestore();
      }
    });

    it("normalizes empty-string thresholds and ignores whitespace-only sensor readings", async () => {
      const card = await mountCard(
        {
          icon_sensor: DEFAULT_TEMP_ENTITY,
          color_thresholds: true,
          cold_threshold: "" as unknown as number,
          hot_threshold: "" as unknown as number,
          power: DEFAULT_POWER_ENTITY,
          off_state_content: ["power"],
        },
        {
          states: {
            [DEFAULT_TEMP_ENTITY]: makeEntity(DEFAULT_TEMP_ENTITY, "18", {
              friendly_name: "Boiler Temp",
              unit_of_measurement: "°C",
            }),
            [DEFAULT_POWER_ENTITY]: makeEntity(DEFAULT_POWER_ENTITY, "   ", {
              unit_of_measurement: "W",
            }),
          },
        }
      );

      expect(card.config.cold_threshold).toBe(20);
      expect(card.config.hot_threshold).toBe(50);

      const iconEl = card.shadowRoot!.querySelector(
        "ha-tile-icon"
      ) as HTMLElement & { accessibleLabel: string };
      expect(iconEl.style.getPropertyValue("--tile-icon-color")).toBe(
        "var(--blue-color, #2196f3)"
      );
      expect(iconEl.accessibleLabel).toBe("Boiler Temp: 18.0°C");
      expect(
        card.shadowRoot!.querySelector("#state")?.textContent?.trim()
      ).toBe("Off");
    });

    it("prioritizes platform === 'switcher_kis' in getStubConfig even for renamed switches", () => {
      const hass = createMockHass({
        states: {
          "switch.unrelated_plug": makeEntity("switch.unrelated_plug", "off"),
          "switch.water_heater": makeEntity("switch.water_heater", "off"),
        },
        entities: {
          "switch.unrelated_plug": {
            entity_id: "switch.unrelated_plug",
            device_id: "dev-other",
            platform: "tplink",
            disabled_by: null,
          },
          "switch.water_heater": {
            entity_id: "switch.water_heater",
            device_id: "dev-boiler",
            platform: "switcher_kis",
            disabled_by: null,
          },
        },
      });

      const stub = SwitcherBoilerCard.getStubConfig(hass);
      expect(stub.entity).toBe("switch.water_heater");
    });

    it("releases service lock after 10s safety timeout if callService promise hangs", async () => {
      vi.useFakeTimers();
      try {
        const callService = vi.fn(() => new Promise<void>(() => {}));
        const card = await mountCard({}, { callService });
        const powerBtn = card.shadowRoot!.querySelectorAll(
          "ha-control-button"
        )[0] as HTMLElement;

        powerBtn.click();
        powerBtn.click();
        expect(callService).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(10_000);
        powerBtn.click();
        expect(callService).toHaveBeenCalledTimes(2);
      } finally {
        vi.useRealTimers();
      }
    });

    it("ignores composed closed events from nested elements inside ha-more-info-dialog shadowRoot", async () => {
      const nativeMoreInfo = document.createElement("ha-more-info-dialog");
      const shadow = nativeMoreInfo.attachShadow({ mode: "open" });
      const nestedPicker = document.createElement("div");
      shadow.appendChild(nestedPicker);
      document.body.appendChild(nativeMoreInfo);

      try {
        const card = await mountCard();
        card.shadowRoot!.querySelector("ha-tile-container")?.dispatchEvent(
          new CustomEvent("action", { detail: { action: "tap" } })
        );
        await card.updateComplete;
        const dialog = card.shadowRoot!.querySelector(
          "switcher-boiler-more-info-dialog"
        ) as HTMLElement;

        dialog.dispatchEvent(
          new CustomEvent("open-native-more-info", {
            bubbles: true,
            composed: true,
            detail: { entityId: DEFAULT_POWER_ENTITY },
          })
        );
        await Promise.resolve();
        await card.updateComplete;
        expect(card["_moreInfoOpen"]).toBe(false);

        nestedPicker.dispatchEvent(
          new CustomEvent("closed", { bubbles: true, composed: true })
        );
        expect(card["_moreInfoOpen"]).toBe(false);
      } finally {
        nativeMoreInfo.remove();
      }
    });

    it("does not let a late-settling timed-out service call clear a newer lock", async () => {
      vi.useFakeTimers();
      try {
        let resolveFirst!: () => void;
        let resolveSecond!: () => void;
        const callService = vi
          .fn()
          .mockImplementationOnce(
            () =>
              new Promise<void>((resolve) => {
                resolveFirst = resolve;
              })
          )
          .mockImplementationOnce(
            () =>
              new Promise<void>((resolve) => {
                resolveSecond = resolve;
              })
          );
        const card = await mountCard({}, { callService });
        const buttons = card.shadowRoot!.querySelectorAll(
          "ha-control-button"
        ) as NodeListOf<HTMLElement>;

        // P1 starts and times out after 10s
        buttons[0].click();
        await vi.advanceTimersByTimeAsync(10_000);

        // P2 starts and holds the lock
        buttons[1].click();
        expect(callService).toHaveBeenCalledTimes(2);

        // P1 finally settles while P2 is still pending -> must NOT clear P2's lock
        resolveFirst();
        await Promise.resolve();
        await Promise.resolve();

        buttons[0].click();
        expect(callService).toHaveBeenCalledTimes(2);

        // Once P2 settles, lock is released
        resolveSecond();
        await Promise.resolve();
        await Promise.resolve();

        buttons[0].click();
        expect(callService).toHaveBeenCalledTimes(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it("resets _moreInfoOpen on disconnect, blocks timer cycle when unavailable, and treats whitespace thresholds as empty", async () => {
      const card = await mountCard(
        {
          cold_threshold: "   " as unknown as number,
          hot_threshold: "   " as unknown as number,
          temp_resolution: "   " as unknown as number,
        },
        {
          states: {
            [DEFAULT_ENTITY_ID]: makeEntity(DEFAULT_ENTITY_ID, "unavailable"),
          },
        }
      );

      expect(card.config.cold_threshold).toBe(20);
      expect(card.config.hot_threshold).toBe(50);
      expect(card.config.temp_resolution).toBe(1);

      const timerValueBtn = card.shadowRoot!.querySelectorAll(
        "ha-control-button"
      )[2] as HTMLElement;
      timerValueBtn.click();
      expect(card.timerValue).toBe("15");

      card["_moreInfoOpen"] = true;
      card.remove();
      expect(card["_moreInfoOpen"]).toBe(false);
    });
  });
});
