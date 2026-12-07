# AGENTS.md

This file provides guidance to the AI agent when working with code in this repository.

## Language policy (read first)
- UI text, code, identifiers, comments, `console.log` and LLM prompts are **English only**.
- Indonesian is allowed **only** in `UPDATE_LOG.md`.
- Replies to the user follow their language (EN default, JP/ID when they use it). Never hardcode the character name ("Yui"/"Yuihime") in prompts, cron boilerplate or user-facing strings: use `${characterName}` and resolve it with `injectCharacterName()` from `src/core/kernel/characterName.ts`.

## Architecture boundaries
- `server.ts` is the daemon (Express + WS); `web/` is a separate Vite React app built to `dist/web`. `shared/` (`@shared/*`) is the only cross-boundary layer.
- `web/src/**` must never import backend modules (`src/core/**`, `src/drivers/**`, `shared/drivers/**`, Node builtins); talk to the daemon only through REST or WebSocket.
- Core services and agent definitions must be **statically imported** from `server.ts` / `src/core/RegistryInitializer.ts`. Dynamic `import()` of `./cortex.js`, `database.js`, agent definitions or `fast-glob` patterns causes `ERR_MODULE_NOT_FOUND` in the bundled `dist/server.cjs`. In Vite-consumed files, also use static Node builtin imports (browser stubs come from `serverModuleStubPlugin` in `web/vite.config.ts`).
- Do not try to modify `web/vite.config.ts` unless absolutely necessary.
- Modules auto-register through `src/core/RegistryInitializer.ts`. Never add manual registration; add standalone driver/provider/module files instead.
- Treat `server.ts`, `web/src/app/layout.tsx`, and `src/core/kernel/` as infrastructure; do not put feature logic there.

## Commands
- `npm run dev` — runs `tsx server.ts` (daemon; in dev it serves the web UI via Vite middleware). `npm run dev:web` runs Vite standalone.
- `npm run build` — web, then server. Use `npm run build:server` for daemon-only changes; any change under `web/` or `shared/` needs the full build.
- `npm run lint` — `tsc --noEmit`.
- Tests in `tools/tester/` are standalone tsx scripts (`npx tsx tools/tester/<file>.ts`); there is no test framework. `tools/tester/` is gitignored (local scratch tests).
- Deploy after every change: `npm run build 2>&1 | tail -3 && tools/yui-daemon.sh restart 2>&1 | tail -3 && curl -s http://127.0.0.1:3000/api/health; echo`
- `python3 tools/update_log.py --type ... --title ... --bullet ...` bumps `package.json`, `shared/constants.ts`, `README.md` and prepends `UPDATE_LOG.md`. Run it for every change, then rebuild/restart so the version is live.
- `python3 tools/push_gh.py` updates logs and commits/pushes (usage in `tools/README.md`).

## Code rules
- Extract LLM JSON with `raw.match(/\{[\s\S]*\}/)` before `JSON.parse()`.
- All generation goes through `ProviderGatewayModule`; modules use `context.think`, never a provider's `generate`.
- Module settings come from `configSchema` (auto-rendered); do not hardcode them in `ModularSettings.tsx`.
- Register prompts with `PromptRegistry` (`register`/`compile`), expose prompt text as a `textarea` in `configSchema`, and always provide a fallback. Internal instructions stay in English.
- Split files over 1300 lines. `src/core/cortex/cortexThinkEngine.ts` is a known exception; do not split it without a refactoring plan.
- `StandardizedProcessor` is exported as `NeuralProcessor` from `src/core/kernel/processor.ts`.
- When a user reports a bug, start a fresh todo list instead of reusing older tasks.

## Repo etiquette
- Before editing core files, back them up to `/tmp/opencode/yuihime-backup/` as `<dir>-<file>.pre-<theme>.bak`. Backups capture the state before that phase's edits; never delete earlier-phase backups without user approval.
- `UPDATE_LOG.md` is huge: read only lines 1–15 (at most 1–35 for review).
- Version is `Major.Minor` in `package.json` and `UPDATE_LOG.md`; `update_log.py` bumps minor, use major for architecture refactors (reset minor to 0).
- Update `MODULES.md` when adding/changing modules, and keep feature docs (e.g. `docs/ROOM_PORTING.md`) in sync.

## Setup & config
- Data and config live in `~/.yuihime/` (`data/config.toml`, override `$YUIHIME_CONFIG`); defaults live in `shared/constants.ts`. Path aliases: `@/*`→`src/*`, `@shared/*`→`shared/*`, `@web/*`→`web/src/*`.
- `better-sqlite3` is native: run `npm install` after a fresh checkout or ARM move.
- Daemon lifecycle: `tools/yui-daemon.sh start|stop|restart|status|logs [N]`; a watchdog probes `/api/health`. When touching shutdown/signal code, handle `EADDRINUSE` and SIGINT/SIGTERM so no daemon keeps holding the port.
- Web UI serving can be disabled with `--no-ui` / `YUIHIME_NO_UI=1`; dev serves `web/` via Vite middleware, prod serves `dist/web`.
- Before using tools or the REST API, check `tools/README.md` and `docs/API_QUICKREF.md`. Read/write Yui state with `tools/yui-data.sh` (schema in `tools/yui-data.md`) instead of editing the DB directly.

<!-- CODEGRAPH_START -->
## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.

OpenCode puts the MCP server's key in front of each tool's name, so it lists this tool as `codegraph_codegraph_explore` where other agents list `codegraph_explore`; if the server is registered under another key, that key replaces the first `codegraph_`.
<!-- CODEGRAPH_END -->
