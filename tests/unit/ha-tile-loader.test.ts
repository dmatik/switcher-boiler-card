import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TILE_TAGS = [
  "ha-tile-container",
  "ha-tile-icon",
  "ha-tile-info",
  "ha-control-button-group",
  "ha-control-button",
] as const;

describe("ha-tile-loader", () => {
  beforeEach(() => {
    vi.resetModules();
    delete (window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("areTileElementsLoaded returns false when elements are not registered", async () => {
    vi.spyOn(customElements, "get").mockReturnValue(undefined);
    const { areTileElementsLoaded } = await import("../../src/ha-tile-loader");
    expect(areTileElementsLoaded()).toBe(false);
  });

  it("areTileElementsLoaded returns true when all required elements are defined", async () => {
    vi.spyOn(customElements, "get").mockImplementation((tag) =>
      (TILE_TAGS as readonly string[]).includes(tag)
        ? (class extends HTMLElement {} as CustomElementConstructor)
        : undefined
    );
    const { areTileElementsLoaded } = await import("../../src/ha-tile-loader");
    expect(areTileElementsLoaded()).toBe(true);
  });

  it("ensureTileElementsLoaded resolves immediately when already loaded", async () => {
    vi.spyOn(customElements, "get").mockReturnValue(
      class extends HTMLElement {} as CustomElementConstructor
    );
    const loadCardHelpers = vi.fn();
    (window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers =
      loadCardHelpers;

    const { ensureTileElementsLoaded } = await import(
      "../../src/ha-tile-loader"
    );
    await ensureTileElementsLoaded();
    expect(loadCardHelpers).not.toHaveBeenCalled();
  });

  it("ensureTileElementsLoaded calls loadCardHelpers and deduplicates concurrent calls", async () => {
    vi.spyOn(customElements, "get").mockReturnValue(undefined);
    vi.spyOn(customElements, "whenDefined").mockResolvedValue(
      class extends HTMLElement {} as CustomElementConstructor
    );

    const createCardElement = vi.fn().mockResolvedValue(undefined);
    const createCardFeatureElement = vi.fn().mockResolvedValue(undefined);
    const loadCardHelpers = vi.fn().mockResolvedValue({
      createCardElement,
      createCardFeatureElement,
    });
    (window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers =
      loadCardHelpers;

    const { ensureTileElementsLoaded } = await import(
      "../../src/ha-tile-loader"
    );

    const p1 = ensureTileElementsLoaded();
    const p2 = ensureTileElementsLoaded();
    expect(p1).toBe(p2);
    await Promise.all([p1, p2]);

    expect(loadCardHelpers).toHaveBeenCalledTimes(1);
    expect(createCardElement).toHaveBeenCalledWith({
      type: "tile",
      entity: "sun.sun",
    });
    expect(createCardFeatureElement).toHaveBeenCalledWith({
      type: "cover-open-close",
    });
  });

  it("ensureTileElementsLoaded resolves via 3s timeout guard when elements never register", async () => {
    vi.useFakeTimers();
    vi.spyOn(customElements, "get").mockReturnValue(undefined);
    vi.spyOn(customElements, "whenDefined").mockReturnValue(
      new Promise(() => {}) // never resolves
    );
    (window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers = vi
      .fn()
      .mockRejectedValue(new Error("helpers unavailable"));

    const { ensureTileElementsLoaded } = await import(
      "../../src/ha-tile-loader"
    );

    let resolved = false;
    const promise = ensureTileElementsLoaded().then(() => {
      resolved = true;
    });

    await vi.advanceTimersByTimeAsync(2999);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await promise;
    expect(resolved).toBe(true);
  });

  it("ensureTileElementsLoaded resolves via 3s timeout when loadCardHelpers hangs", async () => {
    vi.useFakeTimers();
    vi.spyOn(customElements, "get").mockReturnValue(undefined);
    vi.spyOn(customElements, "whenDefined").mockReturnValue(
      new Promise(() => {})
    );
    (window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers = vi
      .fn()
      .mockReturnValue(new Promise(() => {}));

    const { ensureTileElementsLoaded } = await import(
      "../../src/ha-tile-loader"
    );

    let resolved = false;
    const promise = ensureTileElementsLoaded().then(() => {
      resolved = true;
    });

    await vi.advanceTimersByTimeAsync(2999);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await promise;
    expect(resolved).toBe(true);
  });
});
