import { expect, test } from "@playwright/test";

test.describe("switcher-boiler-card E2E (Mock HA Harness)", () => {
  test("registers custom elements and window.customCards without console/page errors", async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/tests/e2e/harness/index.html");

    const registered = await page.evaluate(() => ({
      card: Boolean(customElements.get("switcher-boiler-card")),
      editor: Boolean(customElements.get("switcher-boiler-card-editor")),
      dialog: Boolean(customElements.get("switcher-boiler-more-info-dialog")),
      customCards: (window.customCards || []).map((c) => c.type),
    }));

    expect(registered.card).toBe(true);
    expect(registered.editor).toBe(true);
    expect(registered.dialog).toBe(true);
    expect(registered.customCards).toContain("switcher-boiler-card");
    expect(errors).toEqual([]);
  });

  test("toggles mocked boiler ON/OFF and updates card state, active class, and --tile-color", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      window.__e2e.mountCard({
        auto_off: "sensor.switcher_boiler_auto_off",
        power: "sensor.switcher_boiler_power_consumption",
        current: "sensor.switcher_boiler_electric_current",
        on_state_content: ["power", "current"],
        off_state_content: ["auto_off", "current"],
      });
    });

    const card = page.locator("switcher-boiler-card");
    await expect(card.locator("#name")).toHaveText("Boiler");
    await expect(card.locator("#state")).toHaveText("5:00 • 0A");
    await expect(card.locator("ha-card")).not.toHaveClass(/active/);

    // Click power button -> toggles ON in mock HA controller
    await card.locator("ha-control-button.power").click();

    await expect(card.locator("ha-card")).toHaveClass(/active/);
    await expect(card.locator("#state")).toHaveText("2500W • 0A");

    const tileColor = await card
      .locator("ha-card")
      .evaluate((el) => el.style.getPropertyValue("--tile-color"));
    expect(tileColor).toBe("var(--red-color, #f44336)");

    const calls = await page.evaluate(() => window.__e2e.serviceCalls);
    expect(calls).toEqual([
      {
        domain: "homeassistant",
        service: "toggle",
        serviceData: { entity_id: "switch.switcher_boiler" },
      },
    ]);
  });

  test("cycles timer values and starts boiler with timer_minutes", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      window.__e2e.mountCard({
        shutdown_time: "sensor.switcher_boiler_remaining_time",
        shutdown_time_format: "short",
        on_state_content: ["shutdown_time"],
        timer_values: ["15", "30", "60"],
      });
    });

    const card = page.locator("switcher-boiler-card");
    const timerBtn = card.locator("ha-control-button").nth(1);
    const cycleBtn = card.locator("ha-control-button.timer-value");

    await expect(cycleBtn).toHaveText("15");
    await cycleBtn.click();
    await expect(cycleBtn).toHaveText("30");

    await timerBtn.click();
    await expect(card.locator("ha-card")).toHaveClass(/active/);
    await expect(card.locator("#state")).toContainText("30");

    const calls = await page.evaluate(() => window.__e2e.serviceCalls);
    expect(calls).toEqual([
      {
        domain: "switcher_kis",
        service: "turn_on_with_timer",
        serviceData: {
          entity_id: "switch.switcher_boiler",
          timer_minutes: "30",
        },
      },
    ]);
  });

  test("renders icon_sensor temperature and updates threshold color across cold/warm/hot", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      window.__e2e.__ctrl = window.__e2e.mountCard({
        icon_sensor: "sensor.boiler_temperature",
        temp_resolution: 1,
        color_thresholds: true,
        cold_threshold: 25,
        hot_threshold: 55,
      });
    });

    const card = page.locator("switcher-boiler-card");
    const iconSensor = card.locator(".icon-sensor");
    const tileIcon = card.locator("ha-tile-icon");

    await expect(iconSensor).toHaveText("42.5°");
    expect(
      await tileIcon.evaluate((el) => el.style.getPropertyValue("--tile-icon-color"))
    ).toBe("var(--orange-color, #ff6f22)");

    // Cold
    await page.evaluate(() => {
      window.__e2e.__ctrl.updateEntity("sensor.boiler_temperature", "18.2");
    });
    await expect(iconSensor).toHaveText("18.2°");
    expect(
      await tileIcon.evaluate((el) => el.style.getPropertyValue("--tile-icon-color"))
    ).toBe("var(--blue-color, #2196f3)");

    // Hot
    await page.evaluate(() => {
      window.__e2e.__ctrl.updateEntity("sensor.boiler_temperature", "62.0");
    });
    await expect(iconSensor).toHaveText("62.0°");
    expect(
      await tileIcon.evaluate((el) => el.style.getPropertyValue("--tile-icon-color"))
    ).toBe("var(--red-color, #f44336)");
  });

  test("renders hui-warning for missing entity and handles custom more-info popup + icon_sensor tap", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      window.__e2e.mountCard({ entity: "switch.does_not_exist" });
    });

    await expect(page.locator("switcher-boiler-card hui-warning")).toContainText(
      "Entity not found: switch.does_not_exist"
    );

    // Mount valid card with populated sensors and dispatch action events
    await page.evaluate(async () => {
      window.__e2e.mountCard({
        power: "sensor.switcher_boiler_power_consumption",
        auto_off: "sensor.switcher_boiler_auto_off",
        icon_sensor: "sensor.boiler_temperature",
        timer_values: ["15", "30", "45"],
      });
      const card = document.querySelector("switcher-boiler-card");
      await card.updateComplete;
      // Icon tap with icon_sensor dispatches native hass-more-info for temperature sensor
      card.shadowRoot
        .querySelector("ha-tile-icon")
        .dispatchEvent(new CustomEvent("action", { detail: { action: "tap" } }));
      // Card tap opens custom more-info dialog
      card.shadowRoot
        .querySelector("ha-tile-container")
        .dispatchEvent(new CustomEvent("action", { detail: { action: "tap" } }));
    });

    const card = page.locator("switcher-boiler-card");
    const dialog = card.locator("switcher-boiler-more-info-dialog");
    await expect(dialog.locator(".dialog-content")).toBeVisible();
    await expect(dialog.locator(".state-value")).toHaveText("Off");
    await expect(dialog.locator(".boiler-visual")).toBeVisible();
    await expect(dialog.locator(".boiler-top-accent")).toHaveCount(1);
    await expect(dialog.locator(".boiler-temp-value")).toHaveText("42.5");
    await expect(dialog.locator(".boiler-temp-unit")).toHaveText("°C");
    await expect(dialog.locator(".boiler-heater")).not.toHaveClass(/heating/);
    await expect(dialog.locator(".boiler-bubbles")).toHaveCount(0);
    await expect(dialog.locator(".sensor-chip")).toHaveCount(2);
    await expect(dialog.locator(".sensor-chip .sensor-chip-value").nth(0)).toHaveText(
      "5:00"
    );

    // Cycle timer and toggle boiler inside custom popup
    await dialog.locator("ha-control-button.timer-value").click();
    await expect(dialog.locator("ha-control-button.timer-value")).toHaveText("30");
    await expect(card.locator("ha-control-button.timer-value").first()).toHaveText("30");

    await dialog.locator("ha-control-button.power").click();
    await expect(dialog.locator(".state-value")).toHaveText("On");
    await expect(dialog.locator(".boiler-heater")).toHaveClass(/heating/);
    await expect(dialog.locator(".boiler-bubbles")).toHaveCount(1);

    // Click sensor chip -> closes custom dialog and emits native hass-more-info
    await dialog.locator(".sensor-chip").nth(1).click();
    await expect(dialog).toHaveCount(0);

    const events = await page.evaluate(() => window.__e2e.moreInfoEvents);
    expect(events).toEqual([
      { entityId: "sensor.boiler_temperature" },
      { entityId: "sensor.switcher_boiler_power_consumption" },
    ]);
  });

  test("renders 1-row tile mode when show_buttons is false and opens more-info dialog on tap", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    const sizing = await page.evaluate(() => {
      window.__e2e.mountCard({ show_buttons: false });
      const el = document.querySelector("switcher-boiler-card");
      return {
        cardSize: el.getCardSize(),
        gridOptions: el.getGridOptions(),
      };
    });

    expect(sizing.cardSize).toBe(1);
    expect(sizing.gridOptions).toEqual({
      columns: 6,
      rows: 1,
      min_columns: 6,
      min_rows: 1,
    });

    const card = page.locator("switcher-boiler-card");
    await expect(card.locator("#name")).toHaveText("Boiler");
    await expect(card.locator("ha-control-button-group")).toHaveCount(0);

    await page.evaluate(() => {
      document
        .querySelector("switcher-boiler-card")
        .shadowRoot.querySelector("ha-tile-container")
        .dispatchEvent(new CustomEvent("action", { detail: { action: "tap" } }));
    });

    const dialog = card.locator("switcher-boiler-more-info-dialog");
    await expect(dialog.locator(".dialog-content")).toBeVisible();
    await dialog.locator("ha-control-button.power").click();
    await expect(card.locator("ha-card")).toHaveClass(/active/);
  });

  test("editor renders collapsed Sensors and Content panels and emits config-changed", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(async () => {
      window.__e2e.mountEditor({ timer_values: ["15", "30"] });
    });

    const editor = page.locator("switcher-boiler-card-editor");
    const sensorsPanel = editor.locator('ha-expansion-panel[data-section="sensors"]');
    const contentPanel = editor.locator('ha-expansion-panel[data-section="content"]');

    await expect(sensorsPanel).not.toHaveAttribute("expanded", "");
    await expect(contentPanel).not.toHaveAttribute("expanded", "");

    const checkbox90 = editor.locator('input[type="checkbox"][value="90"]');
    await expect(checkbox90).toBeHidden();

    // Expand Content section to reveal timer checkboxes
    await contentPanel.locator(".summary").click();
    await expect(contentPanel).toHaveAttribute("expanded", "");
    await expect(checkbox90).toBeVisible();

    await checkbox90.check();

    const events = await page.evaluate(() => window.__e2e.configChangedEvents);
    expect(events).toHaveLength(1);
    expect(events[0].config.timer_values).toEqual(["15", "30", "90"]);
  });

  test("editor auto-populates enabled switcher_kis sensors when entity changes without overriding existing fields or icon_sensor", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(async () => {
      window.__e2e.mountEditor(
        {
          entity: "switch.old_boiler",
          power: "sensor.custom_power",
        },
        {
          states: {
            "switch.switcher_guest": {
              entity_id: "switch.switcher_guest",
              state: "off",
              attributes: {},
            },
            "sensor.switcher_guest_shutdown_time": {
              entity_id: "sensor.switcher_guest_shutdown_time",
              state: "2026-01-01T13:00:00Z",
              attributes: { device_class: "timestamp" },
            },
            "sensor.switcher_guest_auto_off": {
              entity_id: "sensor.switcher_guest_auto_off",
              state: "120",
              attributes: { device_class: "duration" },
            },
            "sensor.switcher_guest_electric_current": {
              entity_id: "sensor.switcher_guest_electric_current",
              state: "10",
              attributes: { device_class: "current" },
            },
            "sensor.switcher_guest_power_consumption": {
              entity_id: "sensor.switcher_guest_power_consumption",
              state: "2200",
              attributes: { device_class: "power" },
            },
            "sensor.switcher_guest_temperature": {
              entity_id: "sensor.switcher_guest_temperature",
              state: "45",
              attributes: { device_class: "temperature" },
            },
          },
          entities: {
            "switch.switcher_guest": {
              entity_id: "switch.switcher_guest",
              device_id: "dev-guest",
              platform: "switcher_kis",
            },
            "sensor.switcher_guest_shutdown_time": {
              entity_id: "sensor.switcher_guest_shutdown_time",
              device_id: "dev-guest",
              platform: "switcher_kis",
              translation_key: "shutdown_time",
              disabled_by: null,
            },
            "sensor.switcher_guest_auto_off": {
              entity_id: "sensor.switcher_guest_auto_off",
              device_id: "dev-guest",
              platform: "switcher_kis",
              translation_key: "auto_off",
              disabled_by: "integration",
            },
            "sensor.switcher_guest_electric_current": {
              entity_id: "sensor.switcher_guest_electric_current",
              device_id: "dev-guest",
              platform: "switcher_kis",
              translation_key: "electric_current",
              disabled_by: null,
            },
            "sensor.switcher_guest_power_consumption": {
              entity_id: "sensor.switcher_guest_power_consumption",
              device_id: "dev-guest",
              platform: "switcher_kis",
              translation_key: "power_consumption",
              disabled_by: null,
            },
            "sensor.switcher_guest_temperature": {
              entity_id: "sensor.switcher_guest_temperature",
              device_id: "dev-guest",
              platform: "switcher_kis",
              translation_key: "temperature",
              disabled_by: null,
            },
          },
        }
      );

      const editor = document.querySelector("switcher-boiler-card-editor");
      await editor.updateComplete;
      const entityForm = editor.shadowRoot.querySelector(
        'ha-form[data-section="entity"]'
      );
      entityForm.dispatchEvent(
        new CustomEvent("value-changed", {
          detail: {
            value: {
              ...editor._config,
              entity: "switch.switcher_guest",
            },
          },
        })
      );
    });

    const events = await page.evaluate(() => window.__e2e.configChangedEvents);
    expect(events).toHaveLength(1);
    expect(events[0].config).toMatchObject({
      entity: "switch.switcher_guest",
      shutdown_time: "sensor.switcher_guest_shutdown_time",
      current: "sensor.switcher_guest_electric_current",
      power: "sensor.custom_power",
    });
    expect(events[0].config.auto_off).toBeUndefined();
    expect(events[0].config.icon_sensor).toBeUndefined();
  });

  test("hides boiler bubbles animation when prefers-reduced-motion is reduce", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(async () => {
      window.__e2e.mountCard({ icon_sensor: "sensor.boiler_temperature" });
      const card = document.querySelector("switcher-boiler-card") as HTMLElement & {
        updateComplete: Promise<boolean>;
      };
      await card.updateComplete;
      card.shadowRoot!
        .querySelector("ha-tile-container")!
        .dispatchEvent(new CustomEvent("action", { detail: { action: "tap" } }));
    });

    const card = page.locator("switcher-boiler-card");

    const dialog = card.locator("switcher-boiler-more-info-dialog");
    await expect(dialog.locator(".dialog-content")).toBeVisible();

    await dialog.locator("ha-control-button.power").click();
    await expect(dialog.locator(".state-value")).toHaveText("On");
    await expect(dialog.locator(".boiler-bubbles")).toBeHidden();
  });

  test("renders a composed name in the tile", async ({ page }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      window.__e2e.mountCard({
        name: [{ type: "entity" }, { type: "text", text: "(Kitchen)" }],
      });
    });

    const card = page.locator("switcher-boiler-card");
    await expect(card.locator("#name")).toHaveText("Switcher Boiler (Kitchen)");
  });

  test("renders an old and a new config the same way side by side", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      const shared = {
        auto_off: "sensor.switcher_boiler_auto_off",
        current: "sensor.switcher_boiler_electric_current",
      };
      window.__e2e.mountCard({
        ...shared,
        off_state_content: ["auto_off", "current"],
      });
      const stage = document.getElementById("stage")!;
      const oldCard = stage.firstElementChild as any;
      const newCard = document.createElement("switcher-boiler-card") as any;
      newCard.hass = oldCard.hass;
      newCard.setConfig({
        ...shared,
        type: "custom:switcher-boiler-card",
        entity: "switch.switcher_boiler",
        primary: "Boiler",
        off_secondary: [
          { type: "sensor", sensor: "auto_off" },
          { type: "sensor", sensor: "current" },
        ],
      });
      stage.appendChild(newCard);
    });

    const cards = page.locator("switcher-boiler-card");
    await expect(cards).toHaveCount(2);
    for (const card of await cards.all()) {
      await expect(card.locator("#name")).toHaveText("Boiler");
      await expect(card.locator("#state")).toHaveText("5:00 • 0A");
    }
  });

  test("editor saves an old config with the new keys on the first edit", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      window.__e2e.mountEditor({
        name: "Boiler",
        off_state_content: ["state"],
      });
    });

    expect(await page.evaluate(() => window.__e2e.configChangedEvents)).toEqual(
      []
    );

    await page
      .locator("switcher-boiler-card-editor")
      .locator('ha-expansion-panel[data-section="content"] ha-form')
      .first()
      .evaluate((form: any) => {
        form.dispatchEvent(
          new CustomEvent("value-changed", {
            detail: {
              value: {
                ...form.data,
                on_secondary: ["___state___", "Heating"],
              },
            },
          })
        );
      });

    const events = await page.evaluate(() => window.__e2e.configChangedEvents);
    expect(events[0].config).toMatchObject({
      primary: "Boiler",
      on_secondary: [{ type: "state" }, { type: "text", text: "Heating" }],
      off_secondary: [{ type: "state" }],
    });
    expect(events[0].config).not.toHaveProperty("name");
    expect(events[0].config).not.toHaveProperty("off_state_content");
  });
});
