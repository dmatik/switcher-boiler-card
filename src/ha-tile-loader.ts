const REQUIRED_TILE_ELEMENTS = [
  "ha-tile-container",
  "ha-tile-icon",
  "ha-tile-info",
  "ha-control-button-group",
  "ha-control-button",
] as const;

let loadPromise: Promise<void> | undefined;

export function areTileElementsLoaded(): boolean {
  return REQUIRED_TILE_ELEMENTS.every((tag) => Boolean(customElements.get(tag)));
}

/**
 * Home Assistant lazy-loads `hui-tile-card` and card feature chunks per view.
 * Triggering `loadCardHelpers()` ensures `<ha-tile-*>` and `<ha-control-button*>`
 * are defined even on views without core Tile cards.
 */
export function ensureTileElementsLoaded(): Promise<void> {
  if (areTileElementsLoaded()) {
    return Promise.resolve();
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    const loadSequence = async () => {
      try {
        const loadCardHelpers = (window as unknown as {
          loadCardHelpers?: () => Promise<{
            createCardElement?: (config: unknown) => unknown;
            createCardFeatureElement?: (config: unknown) => unknown;
          }>;
        }).loadCardHelpers;

        if (loadCardHelpers) {
          const helpers = await loadCardHelpers();
          await Promise.all([
            Promise.resolve()
              .then(() =>
                helpers?.createCardElement?.({ type: "tile", entity: "sun.sun" })
              )
              .catch(() => undefined),
            Promise.resolve()
              .then(() =>
                helpers?.createCardFeatureElement?.({
                  type: "cover-open-close",
                })
              )
              .catch(() => undefined),
          ]);
        }
      } catch {
        // Fall through to customElements.whenDefined
      }

      await Promise.all(
        REQUIRED_TILE_ELEMENTS.map((tag) =>
          customElements.whenDefined(tag).catch(() => undefined)
        )
      );
    };

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => {
      timeoutId = setTimeout(resolve, 3000);
    });
    try {
      await Promise.race([loadSequence(), timeout]);
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
      if (!areTileElementsLoaded()) {
        loadPromise = undefined;
      }
    }
  })();

  return loadPromise;
}
