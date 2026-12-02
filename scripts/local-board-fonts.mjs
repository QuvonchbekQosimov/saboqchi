import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The bundled editor always appends its CDN fallback, even when local fonts are configured.
export function useLocalFontFallback(directory, assetPath) {
  const fallback = /\x60https:\/\/esm\.sh\/[^\r\n]*?\/dist\/prod\/\x60/;
  const local = `new URL(${JSON.stringify(assetPath)},globalThis.location?.origin||"http://localhost/").href`;
  for (const entry of readdirSync(directory)) {
    if (!entry.endsWith(".js")) continue;
    const file = join(directory, entry);
    const contents = readFileSync(file, "utf8");
    if (fallback.test(contents)) writeFileSync(file, contents.replace(fallback, local));
  }
}
