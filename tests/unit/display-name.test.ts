import { describe, expect, it, vi } from "vitest";
import type { EntityNameConfig } from "../../src/types";
import { computeDisplayName } from "../../src/utils";
import { createMockHass, makeEntity } from "../mocks/switcher-mock";

const stateObj = makeEntity("switch.switcher_boiler", "off", {
  friendly_name: "Switcher Boiler",
});

describe("computeDisplayName", () => {
  it("uses the friendly name when name is unset, empty or an empty list", () => {
    const hass = createMockHass();
    expect(computeDisplayName(hass, stateObj, undefined)).toBe("Switcher Boiler");
    expect(computeDisplayName(hass, stateObj, "")).toBe("Switcher Boiler");
    expect(computeDisplayName(hass, stateObj, [])).toBe("Switcher Boiler");
  });

  it("returns custom string names unchanged", () => {
    const formatEntityName = vi.fn();
    const hass = createMockHass({ formatEntityName });
    expect(computeDisplayName(hass, stateObj, "Living room")).toBe("Living room");
    expect(formatEntityName).not.toHaveBeenCalled();
  });

  it("delegates composed name lists to hass.formatEntityName", () => {
    const formatEntityName = vi.fn().mockReturnValue("Kitchen Boiler");
    const hass = createMockHass({ formatEntityName });
    const name = [{ type: "area" }, { type: "entity" }];

    expect(computeDisplayName(hass, stateObj, name)).toBe("Kitchen Boiler");
    expect(formatEntityName).toHaveBeenCalledWith(stateObj, name);
  });

  it("delegates a single composed item to hass.formatEntityName", () => {
    const formatEntityName = vi.fn().mockReturnValue("Switcher Boiler");
    const hass = createMockHass({ formatEntityName });

    expect(computeDisplayName(hass, stateObj, { type: "entity" })).toBe(
      "Switcher Boiler"
    );
  });

  it("joins text parts when the formatter returns nothing", () => {
    const hass = createMockHass({ formatEntityName: () => "" });
    expect(
      computeDisplayName(hass, stateObj, [
        { type: "area" },
        { type: "text", text: "Hot" },
        { type: "text", text: "water" },
      ])
    ).toBe("Hot water");
  });

  it("falls back to the friendly name when the formatter returns nothing and there is no text", () => {
    const hass = createMockHass({ formatEntityName: () => "" });
    expect(computeDisplayName(hass, stateObj, [{ type: "area" }])).toBe(
      "Switcher Boiler"
    );
  });

  it("works on Home Assistant versions without formatEntityName", () => {
    const hass = createMockHass();
    expect(computeDisplayName(hass, stateObj, [{ type: "entity" }])).toBe(
      "Switcher Boiler"
    );
  });

  it("returns Unknown Entity when there is no state object and no name", () => {
    const hass = createMockHass();
    expect(computeDisplayName(hass, undefined, undefined)).toBe("Unknown Entity");
  });

  it("stringifies non-object, non-string values", () => {
    const hass = createMockHass();
    expect(
      computeDisplayName(hass, stateObj, 42 as unknown as EntityNameConfig)
    ).toBe("42");
  });
});
