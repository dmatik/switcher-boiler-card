import { describe, expect, it } from "vitest";
import en from "../../src/translations/en.json";
import he from "../../src/translations/he.json";
import ru from "../../src/translations/ru.json";
import {
  localizeField,
  localizeTimerAction,
  withOptional,
  type LocalizeKey,
} from "../../src/localize";
import { createMockHass } from "../mocks/switcher-mock";

describe("localization", () => {
  describe("translation JSON files", () => {
    const languages = { en, he, ru } as const;
    const enKeys = Object.keys(en).sort();

    it.each(Object.entries(languages))(
      "%s.json has the exact same non-empty keys as en.json",
      (_lang, translations) => {
        expect(Object.keys(translations).sort()).toEqual(enKeys);
        for (const [key, value] of Object.entries(translations)) {
          expect(typeof value, `key "${key}" should be a string`).toBe("string");
          expect(value.trim().length, `key "${key}" should be non-empty`).toBeGreaterThan(0);
        }
      }
    );

    it.each(Object.entries(languages))(
      "%s.json preserves {duration} placeholder in timer keys",
      (_lang, translations) => {
        expect(translations.turn_on_timer).toContain("{duration}");
        expect(translations.timer_label).toContain("{duration}");
      }
    );
  });

  describe("localizeField", () => {
    it("falls back to English when hass is undefined or language is unsupported", () => {
      expect(localizeField(undefined, "shutdown_time")).toBe("Shutdown time");

      const frHass = createMockHass({ language: "fr", localize: () => "" });
      expect(localizeField(frHass, "shutdown_time")).toBe("Shutdown time");
      expect(localizeField(frHass, "icon_sensor")).toBe("Icon Sensor");
    });

    it("normalizes regional language tags (e.g. ru-RU, he-IL, en-GB)", () => {
      const ruHass = createMockHass({ language: "ru-RU", localize: () => "" });
      expect(localizeField(ruHass, "icon_sensor")).toBe(ru.icon_sensor);

      const heHass = createMockHass({ language: "he-IL", localize: () => "" });
      expect(localizeField(heHass, "icon_sensor")).toBe(he.icon_sensor);

      const enHass = createMockHass({ language: "en-GB", localize: () => "" });
      expect(localizeField(enHass, "icon_sensor")).toBe(en.icon_sensor);
    });

    it("returns Russian translations for all keys when HA keys are absent", () => {
      const ruHass = createMockHass({ language: "ru", localize: () => "" });
      for (const key of Object.keys(ru) as LocalizeKey[]) {
        expect(localizeField(ruHass, key)).toBe(ru[key]);
      }
    });

    it("prefers HA built-in localization when available for standard keys", () => {
      const hass = createMockHass({
        language: "ru",
        localize: (key: string) =>
          key === "component.sensor.entity_component.power.name"
            ? "HA Мощность"
            : "",
      });
      expect(localizeField(hass, "power")).toBe("HA Мощность");
    });

    it("ignores HA localize when it returns the key itself", () => {
      const hass = createMockHass({
        language: "ru",
        localize: (key: string) => key,
      });
      expect(localizeField(hass, "power")).toBe(ru.power);
    });

    it("prefers local translations for overridden keys in Hebrew and Russian", () => {
      const heHass = createMockHass({
        language: "he",
        localize: (key: string) => `HA:${key}`,
      });
      expect(localizeField(heHass, "shutdown_time")).toBe(he.shutdown_time);
      expect(localizeField(heHass, "auto_off")).toBe(he.auto_off);
      expect(localizeField(heHass, "current")).toBe(he.current);
      expect(localizeField(heHass, "power")).toBe(
        "HA:component.sensor.entity_component.power.name"
      );

      const ruHass = createMockHass({
        language: "ru",
        localize: (key: string) => `HA:${key}`,
      });
      expect(localizeField(ruHass, "shutdown_time")).toBe(ru.shutdown_time);
      expect(localizeField(ruHass, "auto_off")).toBe(ru.auto_off);
      expect(localizeField(ruHass, "current")).toBe(
        "HA:component.sensor.entity_component.current.name"
      );
    });

    it.each([
      ["he", he],
      ["ru", ru],
    ])(
      "keeps local %s line labels when HA only has English for them",
      (language, translations) => {
        const hass = createMockHass({
          language,
          localize: () => "English from HA",
        });
        for (const key of [
          "primary",
          "on_secondary",
          "off_secondary",
          "name_entity",
          "name_device",
          "name_area",
          "name_floor",
        ] as LocalizeKey[]) {
          expect(localizeField(hass, key)).toBe(translations[key]);
        }
      }
    );

    it("builds the secondary labels from HA when both parts exist", () => {
      const hass = createMockHass({
        language: "de",
        localize: (key: string) => {
          const map: Record<string, string> = {
            "ui.panel.lovelace.editor.card.tile.secondary": "Вторая",
            "component.switch.entity_component._.state.on": "Вкл",
            "component.switch.entity_component._.state.off": "Выкл",
          };
          return map[key] ?? "";
        },
      });
      expect(localizeField(hass, "on_secondary")).toBe("Вторая - Вкл");
      expect(localizeField(hass, "off_secondary")).toBe("Вторая - Выкл");
    });

    it("falls back to local secondary labels on Home Assistant without them", () => {
      const hass = createMockHass({
        language: "ru",
        localize: (key: string) =>
          key === "component.switch.entity_component._.state.on" ? "Вкл" : "",
      });
      expect(localizeField(hass, "on_secondary")).toBe(ru.on_secondary);
      expect(localizeField(hass, "off_secondary")).toBe(ru.off_secondary);
    });
  });

  describe("localizeTimerAction", () => {
    it("substitutes {duration} in en, he, and ru", () => {
      const enHass = createMockHass({ language: "en" });
      expect(localizeTimerAction(enHass, "turn_on_timer", "15 min")).toBe(
        "Turn on for 15 min"
      );
      expect(localizeTimerAction(enHass, "timer_label", "15 min")).toBe(
        "Timer: 15 min"
      );

      const heHass = createMockHass({ language: "he" });
      expect(localizeTimerAction(heHass, "turn_on_timer", "15 דק׳")).toBe(
        "הפעל ל-15 דק׳"
      );
      expect(localizeTimerAction(heHass, "timer_label", "15 דק׳")).toBe(
        "טיימר: 15 דק׳"
      );

      const ruHass = createMockHass({ language: "ru" });
      expect(localizeTimerAction(ruHass, "turn_on_timer", "15 мин")).toBe(
        "Включить на 15 мин"
      );
      expect(localizeTimerAction(ruHass, "timer_label", "15 мин")).toBe(
        "Таймер: 15 мин"
      );
    });
  });

  describe("withOptional", () => {
    it("appends localized Optional suffix or falls back to Optional", () => {
      const ruHass = createMockHass({
        language: "ru",
        localize: (key: string) =>
          key === "ui.panel.lovelace.editor.card.config.optional"
            ? "Необязательно"
            : "",
      });
      expect(withOptional(ruHass, "Мощность")).toBe("Мощность (Необязательно)");

      const emptyHass = createMockHass({ localize: () => "" });
      expect(withOptional(emptyHass, "Power")).toBe("Power (Optional)");
    });
  });

  describe("prototype key safety", () => {
    it("falls back to English when hass.locale.language is an Object.prototype key", () => {
      for (const protoLang of ["toString", "constructor"]) {
        const protoHass = createMockHass({
          language: protoLang,
          localize: () => "",
        });
        expect(localizeField(protoHass, "power")).toBe("Power");
        expect(localizeTimerAction(protoHass, "turn_on_timer", "15 min")).toBe(
          "Turn on for 15 min"
        );
      }
    });
  });
});
