import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

function backendOrigin() {
  if (process.env.SABOQCHI_BACKEND_ORIGIN) return process.env.SABOQCHI_BACKEND_ORIGIN;
  for (const filename of [".env.local", ".env"]) {
    const file = new URL(`../${filename}`, import.meta.url);
    if (!existsSync(file)) continue;
    const origin = parseEnv(readFileSync(file, "utf8")).SABOQCHI_BACKEND_ORIGIN;
    if (origin) return origin;
  }
  return "http://127.0.0.1:8051";
}

const config: NextConfig = {
  distDir: process.env.SABOQCHI_DIST_DIR || ".next",
  turbopack: { root: fileURLToPath(new URL("../", import.meta.url)) },
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendOrigin()}/api/:path*` }];
  },
};

export default config;
