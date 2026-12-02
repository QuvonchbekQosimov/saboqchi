// Excalidraw reads the asset origin while its module initializes.
if (typeof window !== "undefined") {
  Object.assign(window, { EXCALIDRAW_ASSET_PATH: "/excalidraw/" });
}
