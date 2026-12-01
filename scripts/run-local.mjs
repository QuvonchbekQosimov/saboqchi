import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const frontend = fileURLToPath(new URL("../frontend/", import.meta.url));
const frontendRequire = createRequire(new URL("../frontend/package.json", import.meta.url));
const bundledPython = fileURLToPath(new URL(
  process.platform === "win32" ? "../.venv/Scripts/python.exe" : "../.venv/bin/python",
  import.meta.url,
));
const python = process.env.SABOQCHI_PYTHON || (existsSync(bundledPython) ? bundledPython : "python");
const next = frontendRequire.resolve("next/dist/bin/next");
const [mode, ...args] = process.argv.slice(2);
const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}

function run(command, arguments_, name, cwd) {
  const child = spawn(command, arguments_, { cwd, stdio: "inherit", windowsHide: true });
  children.push(child);
  child.on("error", error => {
    console.error(`${name}: ${error.message}`);
    stop(1);
  });
  child.on("exit", code => stop(code ?? 1));
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

// A fresh FastAPI app database is ready before the frontend starts accepting requests.
run(python, ["-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8051"], "Python backend", root);
try {
  const deadline = Date.now() + 12000;
  while (!stopping) {
    if (Date.now() >= deadline) throw new Error("Python backend 8051-portda vaqtida ishga tushmadi.");
    const health = await fetch("http://127.0.0.1:8051/api/health", { signal: AbortSignal.timeout(750) }).catch(() => null);
    if (health?.ok && (await health.json().catch(() => null))?.backend === "python") break;
    await delay(150);
  }
  if (!stopping) run(process.execPath, [next, mode, "--hostname", "127.0.0.1", ...args], "Next.js", frontend);
} catch (error) {
  console.error(error.message);
  stop(1);
}
