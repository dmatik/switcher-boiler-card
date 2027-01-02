import { describe, expect, it, vi } from "vitest";
import {
  computeCardName,
  isHiddenLine,
  migrateCardConfig,
  partToToken,
  resolveLine,
  tokenToPart,
} from "../../src/entity-content";
import type { ContentPart } from "../../src/types";
import {
  createMockHass,
  DEFAULT_ENTITY_ID,
} from "../mocks/switcher-mock";

const base = { type: "custom:switcher-boiler-card", entity: DEFAULT_ENTITY_ID };

describe("migrateCardConfig", () => {
  it.each([
    ["a string", "Boiler", "Boiler"],
    ["a single part", { type: "area" }, [{ type: "name", name: "area" }]],
    [
      "a list",
      [{ type: "device" }, { type: "text", text: "Hot" }],
      [
        { type: "name", name: "device" },
        { type: "text", text: "Hot" },
      ],
    ],
    ["a number", 5, "5"],
  ])("maps name given as %s to primary", (_label, name, primary) => {
    const migrated = migrateCardConfig({ ...base, name });
    expect(migrated.primary).toEqual(primary);
    expect(migrated).not.toHaveProperty("name");
  });

  it.each([undefined, null, "", []])(
    "leaves primary unset when name is %j",
    (name) => {
      const migrated = migrateCardConfig({ ...base, name });
      expect(migrated).not.toHaveProperty("primary");
      expect(migrated).not.toHaveProperty("name");
    }
  );

  it("maps on/off_state_content to on/off_secondary", () => {
    const migrated = migrateCardConfig({
      ...base,
      on_state_content: ["shutdown_time", "state", "temperature"],
      off_state_content: "auto_off",
    });

    expect(migrated.on_secondary).toEqual([
      { type: "sensor", sensor: "shutdown_time" },
      { type: "state" },
      { type: "sensor", sensor: "temperature" },
    ]);
    expect(migrated.off_secondary).toEqual([
      { type: "sensor", sensor: "auto_off" },
    ]);
    expect(migrated).not.toHaveProperty("on_state_content");
    expect(migrated).not.toHaveProperty("off_state_content");
  });

  it.each([[[]], [""], [null], [["bogus"]]])(
    "shows the state for old content %j",
    (content) => {
      expect(
        migrateCardConfig({ ...base, on_state_content: content }).on_secondary
      ).toEqual([{ type: "state" }]);
    }
  );

  it("prefers the new keys and does not mutate the input", () => {
    const input = {
      ...base,
      name: "Old",
      primary: "New",
      on_state_content: ["power"],
      on_secondary: [],
    };
    const copy = structuredClone(input);

    const migrated = migrateCardConfig(input);

    expect(migrated.primary).toBe("New");
    expect(migrated.on_secondary).toEqual([]);
    expect(migrated).not.toHaveProperty("off_secondary");
    expect(input).toEqual(copy);
  });
});

describe("resolveLine", () => {
  const hass = createMockHass();
  const stateObj = hass.states[DEFAULT_ENTITY_ID];
  const values: Record<string, string | null> = {
    state: "On",
    power: "500W",
    current: "2A",
    auto_off: null,
  };
  const formatValue = (part: ContentPart) =>
    values[part.type === "sensor" ? part.sensor : part.type] ?? null;
  const render = (content: any, localHass = hass) =>
    resolveLine(content, {
      hass: localHass,
      stateObj,
      formatValue,
      defaultParts: [{ type: "state" }],
    })
      .map((segment) => segment.separator + segment.value)
      .join("");

  it("uses the default parts when content is unset", () => {
    expect(render(undefined)).toBe("On");
  });

  it("returns a string as literal text", () => {
    expect(render("state")).toBe("state");
  });

  it("joins values with a dot and drops parts with no value", () => {
    expect(
      render([
        { type: "state" },
        { type: "sensor", sensor: "auto_off" },
        { type: "sensor", sensor: "power" },
      ])
    ).toBe("On • 500W");
  });

  it("joins text and values the way Home Assistant does", () => {
    expect(
      render([
        { type: "text", text: "Power:" },
        { type: "sensor", sensor: "power" },
      ])
    ).toBe("Power: 500W");
    expect(
      render([
        { type: "sensor", sensor: "power" },
        { type: "text", text: "left" },
      ])
    ).toBe("500W • left");
    expect(
      render([
        { type: "text", text: "(" },
        { type: "sensor", sensor: "current" },
        { type: "text", text: ")" },
      ])
    ).toBe("(2A)");
  });

  it("formats name-only lines with one formatEntityName call", () => {
    const formatEntityName = vi.fn().mockReturnValue("Kitchen Hot water");
    const named = createMockHass({ formatEntityName });

    expect(
      render(
        [
          { type: "name", name: "area" },
          { type: "text", text: "Hot water" },
        ],
        named
      )
    ).toBe("Kitchen Hot water");
    expect(formatEntityName).toHaveBeenCalledWith(stateObj, [
      { type: "area" },
      { type: "text", text: "Hot water" },
    ]);
  });

  it("resolves nothing for a name the entity does not have", () => {
    const named = createMockHass({ formatEntityName: () => "" });
    expect(render([{ type: "name", name: "area" }], named)).toBe("");
  });

  it("skips an entity name that repeats the device name in a mixed line", () => {
    const named = createMockHass({ formatEntityName: () => "Boiler" });
    expect(
      render(
        [
          { type: "name", name: "device" },
          { type: "name", name: "entity" },
          { type: "state" },
        ],
        named
      )
    ).toBe("Boiler • On");
  });

  it("ignores malformed parts", () => {
    expect(render([null, "x", { type: "nope" }, { type: "state" }])).toBe("On");
  });
});

describe("isHiddenLine", () => {
  it("treats false, empty string and empty list as hidden", () => {
    expect([false, "", []].map((v) => isHiddenLine(v as any))).toEqual([
      true,
      true,
      true,
    ]);
    expect(isHiddenLine(undefined)).toBe(false);
    expect(isHiddenLine("x")).toBe(false);
  });
});

describe("computeCardName", () => {
  const hass = createMockHass();
  const stateObj = hass.states[DEFAULT_ENTITY_ID];

  it("uses a primary line made of names and text", () => {
    expect(computeCardName(hass, stateObj, "My boiler")).toBe("My boiler");
    expect(
      computeCardName(hass, stateObj, [{ type: "text", text: "Hot water" }])
    ).toBe("Hot water");
  });

  it.each([
    undefined,
    false,
    [],
    [{ type: "state" }],
    [{ type: "sensor", sensor: "power" }],
  ])("uses the friendly name for primary %j", (primary) => {
    expect(computeCardName(hass, stateObj, primary as any)).toBe(
      "Switcher Boiler"
    );
  });
});

describe("editor tokens", () => {
  it("round-trips every part type", () => {
    const parts: ContentPart[] = [
      { type: "name", name: "floor" },
      { type: "state" },
      { type: "sensor", sensor: "power" },
      { type: "text", text: "state" },
    ];
    expect(parts.map(partToToken).map(tokenToPart)).toEqual(parts);
  });
});
