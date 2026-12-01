import { cpSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const frontend = new URL("../frontend/", import.meta.url);
const frontendRequire = createRequire(new URL("package.json", frontend));
const target = new URL("public/excalidraw/", frontend);
const excalidraw = dirname(frontendRequire.resolve("@excalidraw/excalidraw"));

mkdirSync(target, { recursive: true });
cpSync(join(excalidraw, "fonts"), new URL("fonts/", target), { recursive: true });
cpSync(frontendRequire.resolve("pdfjs-dist/build/pdf.worker.min.mjs"), new URL("public/pdf.worker.min.mjs", frontend));
