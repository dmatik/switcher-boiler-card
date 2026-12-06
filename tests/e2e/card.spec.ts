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
      customCards: (window.customCards || []).map((c) => c.type),
    }));

    expect(registered.card).toBe(true);
    expect(registered.editor).toBe(true);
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
    await expect(card.locator("#state")).toHaveText("300 min • 0A");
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

  test("renders hui-warning for missing entity and dispatches hass-more-info on tap", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      window.__e2e.mountCard({ entity: "switch.does_not_exist" });
    });

    await expect(page.locator("switcher-boiler-card hui-warning")).toContainText(
      "Entity not found: switch.does_not_exist"
    );

    // Mount valid card with icon_sensor and dispatch action events
    await page.evaluate(async () => {
      window.__e2e.mountCard({ icon_sensor: "sensor.boiler_temperature" });
      const card = document.querySelector("switcher-boiler-card");
      await card.updateComplete;
      card.shadowRoot
        .querySelector("ha-tile-container")
        .dispatchEvent(new CustomEvent("action", { detail: { action: "tap" } }));
      card.shadowRoot
        .querySelector("ha-tile-icon")
        .dispatchEvent(new CustomEvent("action", { detail: { action: "tap" } }));
    });

    const events = await page.evaluate(() => window.__e2e.moreInfoEvents);
    expect(events).toEqual([
      { entityId: "switch.switcher_boiler" },
      { entityId: "sensor.boiler_temperature" },
    ]);
  });

  test("editor renders timer checkboxes and emits config-changed", async ({
    page,
  }) => {
    await page.goto("/tests/e2e/harness/index.html");
    await page.evaluate(() => {
      window.__e2e.mountEditor({ timer_values: ["15", "30"] });
    });

    const editor = page.locator("switcher-boiler-card-editor");
    const checkbox90 = editor.locator('input[type="checkbox"][value="90"]');
    await checkbox90.check();

    const events = await page.evaluate(() => window.__e2e.configChangedEvents);
    expect(events).toHaveLength(1);
    expect(events[0].config.timer_values).toEqual(["15", "30", "90"]);
  });
});
