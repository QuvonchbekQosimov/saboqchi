<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Saboqchi workspace

Run npm commands from the repository root. Next.js lives in `frontend/` and uses the root npm lockfile. Python runs from the repository root with `backend.app.main:app`. The installed Next.js guides resolve from the root `node_modules/next/dist/docs/`.

Next.js routes live in `frontend/src/app/`. See [architecture](docs/ARCHITECTURE.md) for the lesson modules, API boundaries, and local storage format.
