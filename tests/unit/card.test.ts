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

    it("exposes expected stub config, card size, grid options, and editor element", () => {
      expect(SwitcherBoilerCard.getStubConfig()).toMatchObject({
        type: "custom:switcher-boiler-card",
        name: "Boiler",
        shutdown_time: "",
        shutdown_time_format: "short",
        auto_off: "",
        current: "",
        power: "",
        on_state_content: [],
        off_state_content: [],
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

    it("renders OFF state with Off fallback when off_state_content is empty", async () => {
      const card = await mountCard({
        power: DEFAULT_POWER_ENTITY,
        current: DEFAULT_CURRENT_ENTITY,
      });

      const haCard = card.shadowRoot!.querySelector("ha-card")!;
      expect(haCard.classList.contains("active")).toBe(false);
      expect(card.shadowRoot!.querySelector("#name")!.textContent).toBe("Boiler");
      expect(card.shadowRoot!.querySelector("#state")!.textContent).toBe("Off");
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
        "300 min • 42.5°C • 0A"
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

    it("formats auto_off in localized minutes unit", async () => {
      const card = await mountCard(
        {
          auto_off: DEFAULT_AUTO_OFF_ENTITY,
          off_state_content: ["auto_off"],
        },
        { language: "he" }
      );

      expect(card.shadowRoot!.querySelector("#state")!.textContent).toContain(
        "300"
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

      expect(cycleBtn.textContent?.trim()).toBe("45");

      // Next in sorted [15, 30, 45] wraps to 15
      cycleBtn.click();
      await card.updateComplete;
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
});
