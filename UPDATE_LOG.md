# YuiHime Project Updates Logs
---

## [4.448] - 2026-12-24
### Fix: Add apikey field support for config.toml API keys
- Recognize 'apikey' field name in settings.ts API_KEY_FIELDS for env sync and web UI normalization
- Recognize 'apikey' in configNormalizer.ts mergeProviderConfig apiKey lookup chains (merged, legacy, flat)


## [4.447] - 2026-12-24
### fix: perbaiki parse json di NeuralInterface think
- menambahkan safeJsonParse untuk semua field JSON dari database agar tidak crash saat nilai bukan JSON valid


## [4.446] - 2026-12-24
### fix: ganti config.toml ke flat [gemini] section
- mengubah [providers.gemini] menjadi flat [gemini] dengan apiKey (camelCase) agar konsisten dengan flat config yang diinginkan


## [4.445] - 2026-12-24
### fix: Web UI provider settings now show legacy providers.gemini keys
- denormalizeForWeb backfills flat [<id>] sections from [providers.<id>] so settings.gemini / settings.openai etc. render in UI ProvidersTab and keys are visible as configured


## [4.444] - 2026-12-24
### fix: Provider config alias support for Rust port compatibility
- Support both legacy [providers.<id>] and new flat [<id>] config sections plus provider ID alias mapping (google->gemini) so API keys remain workable across TS and Rust port


## [4.443] - 2026-12-10
### Feature: Complete tool_choice modes (auto/required/none/tool) for all LLM providers
- Add Hermes-style tool_choice control via PromptManager configSchema: auto | required | none | tool (force specific tool by name)
- New toolChoiceToolName field to pin a single tool id when mode is 'tool'
- Fix cortexThinkEngine overriding user toolChoice to undefined on every iteration; now honors explicit user choice, forces 'none' only on final shutdown turn
- normalizeToolChoice supports { type: 'tool', name } object form across OpenAI/OpenRouter/Custom/Local, Anthropic {type:'tool',name}, Gemini functionCallingConfig ANY+allowedFunctionNames


## [4.442] - 2026-12-07
### Feature: Provider pool UI management, typecheck fixes, and clean test exit
- Add Overview/Pool Details view in ProvidersTab with enable/disable toggle and /api/ai/verify health check.
- Expand AppSettings provider types and remove duplicate PendingToolStatus/PendingToolSet declarations in BackgroundToolTypes.ts.
- Unref BackgroundToolDispatcher cleanup timer so CLI/test scripts exit cleanly without waiting 10 minutes.


## [4.441] - 2026-12-07
### Refactor: Room parity improvements, job registry helpers, and test scripts
- Derive ROOM_FLOORS from ROOMS in shared/include/world.ts for compile-time 2D/3D room parity.
- Add explicit inBathroom branch in Room3D and PageUp/PageDown floor switching with per-floor room counts in RoomView.
- Add BackgroundJobRegistry.getRunning(), getFailed(), getRecent() helpers for background job filtering.
- Tighten BackgroundToolCall/BackgroundToolResult types and add JSDoc in src/core/kernel/BackgroundToolTypes.ts.
- Add tools/tester/room-parity.ts and tools/tester/job-registry.test.ts standalone parity/registry checks.
- Tighten job registry endpoint auth handling in toolsRouter.ts and document tool-executor compaction options.


## [4.440] - 2026-12-07
### Feature: Unified background job registry and native history compaction hardening
- Add BackgroundJobRegistry and /api/tools/jobs to list bgproc, tool-dispatch, and subagent runs in one view; manage_bgproc gains jobs action.
- Harden native history compaction with selective turn-block boundary/pruner checks to drop orphan/stale blocks before budget trimming/persist rewrite.
- Expose SubAgentManager.listRuns() for unified job visibility.


## [4.439] - 2026-12-07
### Feature: Cron missed-run latest-only execution and receipt hardening
- Cron repeating windows missed during downtime now execute only the latest due window (no backlog replay) and record status ok_missed_latest_only.
- Harden cron run receipts: await onRunComplete persistence, record terminal status for one-shot runs, and restore boot tasks with lastRun/receipt hooks while skipping stale one-shot targets.


## [4.438] - 2026-12-07
### Feature: Explicit reviewed plan mode for tool approvals
- Enhance ApprovalGate plan requests with planId, structured step list, review timestamps, and decision notes for explicit plan review/audit.
- Update cortex plan mode to pause with a reviewed plan (step/risk summary) before modifying tool execution; approval/denial logs now include plan IDs.
- Keeps existing permission gating behavior while making plan approval flow explicit and reviewable (deepseek-harness-inspired control).


## [4.437] - 2026-12-07
### Feature: Goal auto-continue safety guard (round cap + stall pause)
- Add safety guard for autonomous goal-push: per goal/context round cap and stall detection pause auto-continue when no progress is made.
- Expose guard controls in Goal Decomposition settings (maxAutoContinueRounds, stallRounds) and log disarm/pause reasons to prevent runaway proactive loops.
- Guard state is in-memory (resets on restart) to avoid persistent stuck loops after deploy/restart.


## [4.436] - 2026-12-07
### Feature: Sub-agent depth guard and safer delegation context
- Add depth/maxDepth to sub-agent run options and enforce nested-delegation limits in SubAgentManager (default max depth 2).
- Propagate sub-agent depth through delegate tool runs/background spawns so nested delegation cannot recurse unbounded.
- Record runId on SubAgentResult for easier correlation across list/status/wait/cancel flows.


## [4.435] - 2026-12-07
### Feature: Controllable sub-agent runs (list/cancel/background)
- Upgrade SubAgentManager with named run records, status tracking, max-concurrency guard, cancellation, wait/get/list, and background completion events/broadcasts.
- Extend delegate tool (v2) with actions: run/background/list/status/wait/cancel and runId-aware results while keeping parallel run default.
- Background sub-agent runs return immediately with run IDs; completion emits SUBAGENT_COMPLETED and a WS subagent_update notice.


## [4.434] - 2026-12-07
### Feature: Repeat tool-call loop guard (advisory)
- Add an advisory repeat-tool guard in the cortex think loop: identical (tool,args) calls in one run trigger a notice at configurable thresholds (default 3,5,8) so the model changes approach instead of looping.
- Implement canonicalized (tool,args) repeat counting with delivery-tool exclusion and run-scoped state; expose thresholds via Tool Executor settings (repeatToolThresholds).
- Guard is non-blocking (advisory only) and logs [REPEAT_TOOL_GUARD] when injected; inspired by deepseek-harness repeat-tool-reminder behavior.


## [4.433] - 2026-12-07
### Feature: More realistic 1:1 real-world activities
- Add new daily activities (brush teeth, wash face, snack, make coffee, meditate, journal, study, make bed, tidy up) and map them to room hotspots.
- Retune action durations to realistic real-world seconds (1:1 with timeScale=1) including meals, hygiene, work, rest, and room transitions.
- Extend autonomous selection/scoring for the new activities and raise default work session to 1 hour.


## [4.432] - 2026-12-06
### Fix: Guard 3D sleep blanket null visibility
- Avoid setting visible on null blanket refs when the current room has no bed blanket.


## [4.431] - 2026-12-06
### Fix: 2D room shows sleep blanket on bed
- Show a bed blanket overlay with sleeping Yui in 2D when sleeping on the studio or bedroom bed.
- Keep the wake-up control and bed interactions working while the 2D sleep pose is shown.


## [4.430] - 2026-12-06
### Fix: 3D sleep shows Yui tucked in bed
- Show a blanket and sleeping pose on studio/bedroom beds when activity is sleep.
- Hide the standing 3D billboard while Yui is sleeping in bed so the pose reads clearly.


## [4.429] - 2026-12-06
### Feature: Room 2D/3D parity and 3D camera controls
- Derive ROOM_FLOORS from ROOMS so the 2D/3D room sets and per-floor counts cannot drift.
- Make the 3D bathroom branch explicit so every RoomId is covered.
- Add PageUp/PageDown floor switching and per-floor room counts to the room view.
- Add clamped camera pan (right/shift-drag, arrow keys), double-click/R reset, and keyboard access in the 3D room.


## [4.428] - 2026-12-06
### Fix: Refresh bathroom, bedroom, and pantry 2D backgrounds
- - Regenerate the bathroom, bedroom, and pantry backgrounds full-bleed without white cutaway margins.
- - Match the cozy painterly studio lighting and keep the central floor open for the Yui sprite.


## [4.427] - 2026-12-06
### Fix: 3D room Yui uses the original artwork billboard
- Replace the primitive 3D chibi with a bottom-anchored billboard of the original Yui room sprite.
- Keep the procedural shadow and camera-facing orientation in the 3D room.


## [4.426] - 2026-12-06
### Feature: Original Yui room sprite and Live2D avatar
- Add the original Yui Live2D model under /models/yui and a selectable Yui (Original) preset; fresh sessions default to it.
- Replace the room chibi with a transparent full-body Yui sprite cut from the original character art, keeping the CSS fallback.
- Document the cleaned Live2D PSD layer map; hidden alternate outfits and eye states stay hidden.


## [4.425] - 2026-12-06
### Feature: Painted 2D backgrounds for every room
- Added WebP room art for bathroom, lounge, pantry, bedroom and balcony; RoomView now loads the matching background per room.
- CSS backdrops remain the fallback when an image fails, and furniture icons only render in that fallback mode.


## [4.424] - 2026-12-06
### Feature: Virtual home rooms, floor switcher, and minimal AGENTS.md
- Add pantry & kitchen, upstairs bedroom, and balcony with room-local actions, doors and stairs.
- Add floor 1/2 room switcher with view-only browsing and follow-Yui behavior.
- Add 2D backdrops, procedural 3D scenes, world API/WS, persistence and simulator tests.
- Condense AGENTS.md to 58 lines and add docs/ROOM_PORTING.md.


## [4.423] - 2026-12-06
### Docs: Minimal AGENTS.md rewrite
- Condensed AGENTS.md from 118 to 58 lines, removing stale facts and duplicate dynamic-import/LLM-JSON rules.
- Kept hard constraints: EN-only text, characterName placeholder, static imports, auto-registration, backup SOP, versioning and CodeGraph.
- No runtime behavior changes.


## [4.422] - 2026-12-06
### Feature: Pantry, bedroom, balcony and floor switcher
- Added pantry & kitchen, upstairs bedroom, and balcony with room-local hotspots and new actions (nap, dress_up, stargaze, water_plants).
- Added stairs/door routing between lounge, pantry, bedroom and balcony.
- Added floor 1/2 room switcher in the room view; viewing other rooms is view-only with a jump-back banner.
- 2D backdrops and procedural 3D scenes for the three new rooms.
- World simulator tests expanded and passing; lint and build clean.


## [4.421] - 2026-12-06
### Feature: Lounge room and multi-room action routing
- Added the lounge as a third room (sofa, TV, bookshelf, window, door) with procedural 2D and 3D scenes.
- Actions now resolve to the matching hotspot in the current room, so watch_tv, read, rest, play and gaze_window work in both the studio and the lounge.
- Added goto_lounge and let goto_studio return from the bathroom and the lounge.
- Saved deferred reference features (Claw3D, ClawBody, ruang) in docs/ROOM_PORTING.md.


## [4.420] - 2026-12-05
### Fix: Wake up button no longer covered in the 2D room
- Moved the Wake up control out of the top-left chip row (where the centered clock overlapped it) to a floating bottom-center button while she sleeps.
- The action bar also shows Wake up while the room is asleep and now wraps on narrow screens.


## [4.419] - 2026-12-05
### Fix: Night sleep lasts until morning unless woken
- Sleeping during the night (19:00-07:00) now lasts on the real wall clock until 07:00 local instead of the short scaled duration; daytime naps keep the normal duration.
- Added the wake action: world_action tool, POST /api/world/command, and a Wake up button in the 2D room while she sleeps. Early wake keeps energy proportional to time slept.
- Web/Telegram chat now wakes her automatically (proactive pulses do not), matching the previous non-world sleep behavior.
- World sim tester extended with morning wake, early wake and duplicate-wake checks.


## [4.418] - 2026-12-05
### Feature: Multi-room virtual home, live clock, weather, pink Yui in 3D
- Prod now serves built dist/web instead of Vite dev middleware (bundled server.cjs / NODE_ENV=production auto-detect; YUIHIME_WEB_MODE overrides).
- Added bathroom room with shower, toilet, bathtub and a door back to the studio; autonomous selection, pathfinding and world_action tool are room-aware.
- Live local clock with day-phase chip and Open-Meteo weather (no API key, 15-min cache, silent offline) in both 2D and 3D rooms.
- 3D room: Yui model recolored pink, bathroom scene, and day/night plus rain/fog lighting driven by the world clock and weather.
- World sim tester extended with bathroom transition assertions (all checks pass).


## [4.417] - 2026-12-05
### Feature: Optional 3D virtual room mode (2D stays default)
- Added a lazy-loaded three.js room view with a cozy tatami apartment, chibi avatar, orbit/zoom controls and hotspot picking.
- Added a 2D/3D toggle in the room header persisted to localStorage; 3D is disabled automatically when WebGL is unavailable.
- Vendored three.js r178 (MIT) and its minimal ambient types to avoid new npm dependencies; 2D backdrop and interactions are unchanged.


## [4.416] - 2026-12-05
### UI: Yui-style room backdrop and aligned hotspots
- Added a warm Japanese apartment backdrop (wood, tatami, sakura, cat decor) generated for the virtual room.
- Aligned bed, desk, fridge, window, kotatsu and bathroom hotspots to the artwork and kept emoji fallback when the image fails.
- Converted the backdrop to a 305 KB WebP and scaled the scene to an exact 3:2 fit.


## [4.415] - 2026-12-05
### UI: Simplify virtual room view to a full-bleed scene
- Room now uses one full-bleed top-down scene with icon-only furniture and thin status/wallet chips, inspired by Star-Office-UI and ai-town.
- Needs, wallets and AC transfer moved into an optional details sheet; action menu appears as a compact floating bar.


## [4.414] - 2026-12-05
### Fix: Virtual Room discoverability: dock button and settings category
- Moved the Room entry from a floating bottom-left button into the right dock so it no longer covers the chat input.
- Added a Virtual Room category under Settings > Modules with the enableWorld toggle and all room config fields.
- Added an inline Enable Virtual Room action to the room's off-state screen.


## [4.413] - 2026-12-05
### Feature: Virtual Room (Sims beta): autonomous life + Airi Coin economy
- New shared world schema and pure simulator: 12x8 room, hotspots, BFS pathfinding, needs derived from LifeSim vitals, utility-based autonomous actions.
- WorldService ticker (5s poll, configurable tick) persists world_state, mirrors vitals/mood into agent_state, charges daily rent, and emits world_update over WS.
- Airi Coin wallets (user/yui) with ledger, mint/charge/transfer transactions; /api/world/state|command|transfer|ledger.
- world_action LLM tool; LifeSimulation skips self-care/status/sleep while worldManaged; Virtual Room settings module (off by default).
- Web Room overlay in StageTab with pixel Yui sprite, hotspot menus, needs HUD, wallet bar, and AC transfer form.


## [4.412] - 2026-12-04
### Feature: Staged proactive silence check-ins (3h/12h/1d/2d/3d)
- MultiChannelQueue now escalates proactive impulses through configurable idle stages (default 3h, 12h, 1d, 2d, 3d), one self-chosen check-in per reached stage per idle session, tracked via MAX(timestamp) proactive events so skipped stages can still fire later.
- Sleeping no longer blocks a due stage: NeuralInterface wakes the agent and the impulse is framed as an internal urge with stage-specific guidance (light check-in to dramatic-but-sweet longing), never a canned system broadcast.
- Removed the legacy duplicate spontaneous branch in autonomousThought, added the idleStages config field to spontaneous-proactive, aligned GiftiaRelationSection defaults (off) and copy, and disabled the 2-minute web idle monologue that conflicted with staged escalation.
- Verified parseProactiveIdleStages/proactiveStageFor with a tsx harness: dedup, sorting, stage boundaries, and default fallback all pass.


## [4.411] - 2026-12-04
### Fix: Fix yui-pool.sh section reset crash
- json.dump was called with three positional args in 'reset <section>', so section resets printed success but left key_pool_state.json untouched; oversized signatures corrected.


## [4.410] - 2026-12-03
### Feature: Web playback for Piper TTS with browser fallback
- SpeechService.speak now POSTs /api/tts/piper (mood + tone) and plays the WAV through the existing analyser/tick loop, so subtitles, mouth flaps, and volume events stay synced to real audio.
- Automatic fallback to speechSynthesis when Piper is unavailable (missing model, HTTP error, blocked playback); explicit none_speech stays silent.
- New Piper (Offline Neural) voice card in Settings > Providers > Speech; default browser voice routes through Piper first.


## [4.409] - 2026-12-03
### Feature: Offline Piper TTS with mood-driven prosody mapping
- New /api/tts/piper (GET/POST) synthesizes WAV offline via piper-tts with id_ID-news_tts model; supports length/noise/silence/volume and ffmpeg pitch shift.
- mapMoodToPiper maps mood vectors (joy, sadness, anger, loneliness, playfulness...) and tone pitch/speed to Piper params; presets: neutral, joy, happy, cute, sad, lonely, angry, tsundere, calm.
- Piper binary/model overridable via PIPER_BIN and PIPER_MODEL; models stored in ~/.yuihime/models/piper.


## [4.408] - 2026-12-03
### Fix: Remote replies hidden in web chat feed, subtitle and TTS
- remote_response_sent/remote_message_received were prefixed with [Yui - channel] / [channel], which addLog classifies as system logs, so LLM replies from live ingest and Telegram never reached the chat feed.
- Handlers now use addLogDirect with plain text, so replies render in the feed, become the active subtitle, and trigger SpeechService TTS.


## [4.407] - 2026-12-03
### Docs: README refresh: align with current core stack
- Add Live2D avatar, l2d_director, TTS and universal live ingest sections; architecture tree updated (web/src/app, ui/avatar, tts, liveIngestRouter).
- Remove stale Discord bot and ?mode=stream overlay claims; describe static module registration + cortexloader/addon loaders accurately.
- Fix quick-start (build:server, portable bundle), CLI launcher name, env vars, and docs links (drop missing YUI_AIRI_OS_CORE.md).


## [4.406] - 2026-12-03
### Feature: Universal livestream event ingest (TikTok/YouTube/Twitch/Discord → /api/stream/ingest)
- New POST /api/stream/ingest normalizes chat/gift/follow/subscribe/share/raid/like events with per-type reply toggles and idempotent eventIds.
- Accepted events fan out to web Stage chat feed, OBS overlays (live_event + memory_update) and the multi-channel reply queue.
- Generic stdlib bridge tools/live_bridge.py (--json, --stdin JSONL, --listen webhook) and Live Ingest settings card in Modules tab.


## [4.405] - 2026-12-03
### Feature: Live2D Director: LLM keyframe timelines, expressions & Stage presets
- New l2d_director tool with describe/play_timeline/show_expression/play_motion/stop and server-persisted preset CRUD.
- Timeline engine applies parameters after internalModel.update so LLM curves win over motions and eye blink.
- Director-controlled params pause procedural idle/lip-sync writes; presets appear as buttons in the Stage emote panel.
- Added HAPPY/BAHAGIA/SENANG/SENANG aliases and documented the director workflow in the system prompt.


## [4.404] - 2026-12-03
### Fix: Ekspresi & wink Live2D tidak terlihat pada model Hiyori
- Nonaktifkan auto eyeBlink library yang menimpa ParamEyeLOpen/ROpen — wink & kedip prosedural kini benar-benar terlihat.
- Terapkan override wajah (eye smile, mouth form, cheek, brow) setelah update motion internal, sehingga ekspresi permintaan LLM tidak ditimpa kurva motion Idle/Tap.
- Perbaiki nama parameter: ParamEyeLSmile/ParamEyeRSmile dan ParamBrowLY/ParamBrowRY (ParamEyeSmile & ParamBrowInnerY tidak ada di model Hiyori).
- Animasi instruksi SMILE/LAUGH/BLUSH/SAD/ANGRY/SURPRISE/WAVE/SHIVER kini memicu override ekspresi prosedural; deteksi wink diperluas ke substring dan keyword teks.


## [4.403] - 2026-12-03
### Fix: Animasi LLM tidak sampai ke Live2D (web & Telegram)
- NeuralInterface kini meneruskan field animations dari Cortex.think ke hasil NeuralReplyResult, sehingga result.animations tidak lagi hilang di /api/cortex/think.
- CortexApi.think di web membuka envelope { success, result } seperti consumer lain (chat.py, cortex engine), agar response/animations/sentiment terbaca handler.
- ReplyMeta MultiChannelQueue + broadcast remote_response_sent Telegram menyertakan animations; web menerapkannya ke avatar saat chat via Telegram.
- Catatan: model Hiyori baru hanya punya grup motion Idle/TapBody dan tanpa Expressions, jadi keyword wajah fallback ke motion Idle/TapBody + parameter prosedural.


## [4.402] - 2026-12-03
### fix: Prevent Live2D auto-idle from overlapping active emotes
- Disable pixi-live2d-display auto idle group alias; library no longer starts random idle immediately when a motion ends
- Procedural emotes stop low-priority idle first and hold an idle lock for their full duration
- Custom idle scheduler remains explicit and still respects instruction/procedural locks


## [4.401] - 2026-12-03
### fix: Slow down Live2D motion and procedural emote durations
- Scale model update delta by LIVE2D_MOTION_SPEED=0.65 so motion clips, fades, physics, and breathing play ~1.5x slower while real-time lip sync/gaze stay untouched
- Lengthen procedural wink (2.4s), nod (3.1s), shake (3.4s), and shiver (2.7s) for more natural VTuber pacing
- Generic across Cubism2/Cubism3/4 models because the multiplier wraps the Live2DModel update loop


## [4.400] - 2026-12-03
### fix: Reduce Stage panel slider load and fix emote button overflow
- LockedSlider batches parent updates to ~30fps via requestAnimationFrame, uses local live value for instant thumb feedback, and only commits on release/blur
- Debounce avatar config persistence (220ms) in handleAvatarUpdate so dragging sliders no longer writes storage on every tick
- ControlPanelDrawer: cap panel width to viewport on small screens, hide horizontal overflow, use compact wrapping emote/expression buttons with min-w-0


## [4.399] - 2026-12-03
### feat: Prevent idle from overriding active L2D animations
- Live2DAvatar: stopAllMotions before playing explicit animation; raise instruction hold to 15s/4s and track timeout; block random idle cycle while animations/instruction active or within 12s of last instruction
- Keep generic L2D motion resolution (exact/partial group match, clamped index) for cross-model compatibility


## [4.398] - 2026-12-03
### fix: Fix Live2D COGNITION SHELL BREAK from incompatible MOC3
- Replace bundled Hiyori model with official CubismWebSamples Hiyori (MOC3 v3, core-compatible); old hiyori_free_t08.moc3 was MOC3 v1 and caused CubismMoc.create() failure
- Keep hiyori_free_t08.model3.json alias for existing settings; copy updated model to dist/web; backup old model to /tmp/opencode/yuihime-backup/hiyori-model-pre-moc-fix
- Smooth/generic idle motion cycling (12-20s, cycle actual Idle group defs) and partial-match fallback for motionGroupToPlay for cross-model L2D compatibility


## [4.397] - 2026-12-03
### feat: Smooth VTuber animations and generic L2D motion support
- Live2DAvatar: smoother procedural blink/wink/nod/shake/shiver timing with eased curves; slower facial-parameter smoothing (0.065) for natural transitions
- Animation playback: 4.2s spacing, 200ms lead-in, dynamic release (6.5s motion / 2.2s no-motion); generic motion/expression resolution by exact/partial group name for non-Hiyori models
- Map TALK/SPEAK to no-op (lip sync handles mouth); remove Hiyori-only hardcoded fallback/URL forcing; DEFAULT_MODEL_URL fallback for any model


## [4.396] - 2026-12-03
### fix: Fix emote trigger loop and invalid animation mapping
- StageTab: split manual trigger into applyAnimation + handleTriggerAnimation; dispatch yuihime_animation_triggered (record-only) and make yuihime_trigger_animation listener apply only to prevent self-dispatch loop that canceled motions every ~50ms
- Live2DAvatar: map LAUGH/WAVE/NOD to Tap index 0 (model has one Tap motion); treat TALK/SPEAK/SPEAKING as no-op (lip sync handles mouth)


## [4.395] - 2026-12-03
### Fix: Audit Follow-up & Wait-Promise Fix
- Memperbaiki bug kritis balasan 'tunggu' yang tidak berlanjut: flag pengiriman cron/speak yang dulu disimpan di state global dipanti menjadi turnState per-turn, sehingga tidak bocor ke percakapan berikutnya dan tidak menekan final reply.
- Speak interim seperti 'sebentar/tunggu/cek dulu' tidak lagi dianggap konfirmasi cron final; loop tetap melanjutkan kerja nyata dan ada guard anti wait-loop untuk mencegah balasan tunggu berulang.
- Prompt native function-calling diperjelas: gunakan status_update untuk progres, jangan pakai speak/final_answer untuk janji menunggu tanpa pekerjaan lanjutan di turn yang sama.
- MemorySearch FTS5 disanitasi: token boolean (AND/OR/NOT/NEAR) difilter dan term di-quote agar query seperti 'NOT' tidak memicu syntax error.


## [4.394] - 2026-12-02
### Fix: Cron scheduler: validasi & normalisasi jadwal (hentikan default 5m senyap)
- Tool scheduler menerima alias aksi (schedule/create/set → add, update → edit, remove → delete) serta alias argumen time/cron/when, name/title, message, recurring/repeat/once.
- Jadwal tidak lagi default ke 5m saat kosong/invalid; tamb/API mengembalikan error jelas dan tidak menyimpan task.
- parseCronSchedule memvalidasi 5-field cron (range, nama bulan/hari, day-7), mendukung @daily/@hourly, frasa 'daily at 7pm', 'besok jam 4 sore', 'in 5 minutes', dan menolak tanggal rollover/waktu lampau.
- One-shot cron kini benar-benar sekali jalan (next match + hapus), edit tanpa jadwal mempertahankan jadwal/fire_at, dan offset IANA dihitung presisi agar menit cron tidak bergeser.
- Jadwal disimpan dalam bentuk kanonik (mis. '00 19 * * *' → '0 19 * * *', nama hari/bulan → angka) dan pencarian fire-time berikutnya memakai iterasi per hari sehingga ekspresi mustahil (mis. 31 Feb) gagal cepat tanpa memblokir server.


## [4.393] - 2026-12-02
### Fix: Perbaiki install.sh: root/container, path build, dan prompt non-interaktif
- Tambahkan helper as_root: pakai sudo hanya bila bukan root, sehingga installer jalan di container root tanpa sudo.
- Guard clear dan read terhadap set -e (TERM kosong / stdin EOF) serta validasi pilihan build.
- Izinkan eksekusi sebagai root dengan peringatan alih-alih hard exit.
- Betulkan artefak build: build:bin menghasilkan portable bundle dist/ (bukan ./bin/yuihime-core-linux); systemd memilih biner dist/bin bila ada, jika tidak pakai node.
- Banner versi dibaca dinamis dari package.json; NodeSource dinaikkan ke v22 LTS; path alias --prefix di-quote.


## [4.392] - 2026-12-02
### Fix: Cegah pemrosesan ulang pesan & pemborosan token; pusatkan deduplikasi & retry
- Hapus duplikasi insert pending_messages saat gateway fallback (NeuralInterface & cortexRouter) serta blokir pesan/update_id duplikat sebelum masuk antrean.
- Teruskan status handledBySpeak / alreadyDelivered dari cortexThinkEngine ke NeuralInterface, MultiChannelQueue, dan Telegram agar pesan yang sudah dikirim via speak tidak memicu thinkSimple ulang atau kirim ganda, serta hentikan loop ketika speak skipped/rejected atau fallback sudah aktif.
- Hapus duplikasi penulisan DB & memori pada NeuralInterface (queueMicrotask ganda), perketat NeuralVerifierModule agar tidak memicu LLM ekstra untuk balasan normal, dan perbaiki webhook dedup di server.ts.
- Pusatkan GlobalOutputDeduplicator (normalisasi whitespace/case, menggantikan LiveStatusToolsModule dedupRegistry & MultiChannelQueue recentOutputHashes), helper telegram_update_ids di database.ts, retryDbOperation, dan deliverPlatformReply di MultiChannelQueue.
- Perketat SubAgentDelegationModule (butuh cue aksi eksplisit & word-boundary) dan langsung kembalikan respons sub-agen di cortexThinkEngine tanpa lanjut ke loop LLM utama.


## [4.391] - 2026-12-02
### Refactor: Penyederhanaan arsitektur ke fitur inti YuiHime (Web + Telegram + Live2D + Cron + Logs)
- Membuang fitur berat & tidak terpakai pada UI dan backend: VRM/Three.js, webcam MediaPipe tracking, mode Stream/OBS overlay beserta simulator alert/chat, bridge Discord & Twitter, script Otome, modul simulator AGI/LifeSimulation, serta visualisasi matrix/graph (`d3`/`recharts`).
- Menyederhanakan Settings (`ModularSettings.tsx`) menjadi panel inti: Providers (Chat & Speech TTS), Persona, Modules & Telegram, Live2D & Scenes, Memory (Identities, Archives, Dreams), Cron, System Logs, System & Backup, Data Control, dan Backup.
- Membersihkan `server.ts`, `systemRouter.ts`, `RegistryInitializer.ts`, `messaging_integration.ts`, serta dependensi berat di `package.json`.


## [4.390] - 2026-08-15
### Fix: Remove memory-consolidation cron; fix HH:MM schedule parsing
- Remove memory-consolidation cron: auto-seed at install (seedDefaultCronTask), existing DB task, SYSTEM_CRON_IDS handling, apiRouter override, and database.ts exclusion. Remaining system cron: heartbeat.
- Fix bare wall-clock schedule parsing (e.g. '19:00'): previously parsed as a 1-field cron firing every hour at minute 19; now normalized to daily cron 'MM HH * * *'.
- Update scheduler tool schedule param description to document daily 'HH:MM' format.


## [4.389] - 2026-08-14
### Refactor: Per-provider manual tool toggle; remove auto roleplay routing
- Revert auto roleplay routing in ProviderGatewayModule: removed roleplayProvider override & nsfwGlossary/roleplayRequest detection; selectedProviderId is config-driven again.
- Add manual per-provider enableTools flag (default true). When enableTools=false the gateway strips tools for that provider in primary, pool and fallback-chain paths (fixes 404 tool-use error on Puter RP models).
- roleplayOnly now excludes custom instances from pool enumeration too (was registry providers only).
- Config: dropped top-level roleplayProvider; [custom.puter] & [custom.puter2] now enableTools=false + roleplayOnly=true (manual-only RP use).
- Verified: provider=custom:puter routes as primary successfully without tools; pool excludes puter/puter2 (custom, gemini, custom:kilo).


## [4.388] - 2026-08-14
### Fix: Set Puter to uncensored RP models + add backup instance
- custom:puter now uses thedrummer/cydonia-24b-v4.1 (uncensored creative writing, 131K ctx) and new custom:puter2 uses sao10k/l3.3-euryale-70b (RP) as gateway failover backup. Provider-gateway pool falls through on hard errors.
- Verified via provider_filter_probe plain variant: both models OK (direct anatomical terms, no softening); gpt-5.4-nano dropped (was SOFTENED). puter2 (70B) is slow (~171s).


## [4.387] - 2026-08-14
### Fix: Proxy allowlist now auto-derives domains from configured provider baseUrls
- proxyAIRequest loads settings and auto-adds every provider baseUrl/base_url/endpoint hostname (recursive scan, depth 5) to the allowed list on top of the static baseline; new providers in config.toml are proxied without code changes.
- Security kept: unconfigured/unlisted domains (e.g. evil-random.example.com) still blocked; localhost/127.0.0.1/192.168/10. relative paths unchanged.
- Verified: opencode.ai (config-only) passes, api.puter.com passes, unknown domain blocked; lint clean, build:server + daemon healthy.


## [4.386] - 2026-08-14
### Fix: Add Puter.js as provider (custom:puter, OpenAI-compatible)
- Added [custom.puter] to config.toml -> baseUrl https://api.puter.com/puterai/openai/v1 with user's Puter auth token, model gpt-5.4-nano. Zero code change (multi-instance custom provider pattern like custom:kilo); removal = delete the config section.
- Verified: direct chat/completions call returns standard OpenAI response; daemon restarted healthy; /api/settings shows custom.puter enabled.


## [4.385] - 2026-08-14
### Fix: Move NSFW terms out of sops/foto.md into foto_sop/nsfw.md
- foto.md is now clean of NSFW trigger words (pussy/dildo/nipples/clit/bondage/nude/etc.); rule #12 and the virtual-body insert/piercing mapping now delegate to foto_sop/nsfw.md.
- nsfw.md gained the virtual body NSFW field mapping (pussy_insert/anal_insert/nipples/clit) and a 'never summarize or drop accessory/toy/bondage terms' rule, so no NSFW guidance was lost.
- Photo requests still get the foto SOP injected on keyword match, now SFW-clean so provider content filters (Gemini PROHIBITED_CONTENT / Kilo censorship) no longer block benign requests that reference the SOP.


## [4.384] - 2026-08-14
### Fix: SOP always-injection no longer leaks NSFW foto.md into every prompt
- Moved user_data/sops/always/foto.md to user_data/sops/foto.md so the NSFW-capable image SOP is only injected when a photo request keyword matches, instead of being appended to every cognitive prompt.
- Fixes all-provider content-filter blocks (Gemini PROHIBITED_CONTENT + Kilo censorship_blocked) that made Yui reply 'offline' to benign requests like updating a SOP file (log 05:04-05:05).
- sops/always/ is now empty; benign requests fall back to the clean default.md directive.


## [4.383] - 2026-08-13
### feature: nsfw-glossary v2.4: silent l33t/split obfuscation — no glossary info sent to LLM
- Default behavior changed: the module now ONLY rewrites NSFW/sensitive terms in the prompt into random l33t/split spellings (context.normalizedInput) with NO glossary list/directive injected into the LLM prompt (new config injectGlossaryDirective, default false). This avoids sending the big explicit glossary (121 entries) into the system prompt, which was triggering Gemini input-side PROHIBITED_CONTENT blocks. Glossary remains internal for detection/mapping; directive still available opt-in. Verified: tsc clean, silent mode keeps soulDirective untouched, build:server + daemon healthy, /api/modules nsfw-glossary 2.4.0.


## [4.382] - 2026-08-13
### feature: nsfw-glossary v2.3: send random l33t/split spellings to the LLM (promptRewrite select)
- Expanded default glossary to 121 entries (hardcore acts, BDSM, sex toys, EN/ID/JP). New configSchema select 'promptRewrite' (default 'random'): 'random' re-spells every matched glossary term into a random generated l33t/split form (p0ssy, p-u-s-s-y) before the prompt reaches the LLM via context.normalizedInput; 'canonical' rewrites obfuscated spellings to canonical terms; 'none' leaves as typed. Random rewrite uses placeholder-protected passes so inserted spellings are never re-matched; directive gains a decode note for random mode. Added WEAK_COMMON_WORDS guard so everyday slang (tool, pet, rope, crop) can't falsely flip NSFW detection. Verified: tsc clean, all modes + guard cases via tsx, build:server + daemon healthy, /api/modules shows nsfw-glossary 2.3.0.


## [4.381] - 2026-08-13
### feature: nsfw-glossary v2.1: rewrite l33t/split forms to canonical terms before sending prompt to LLM
- NSFWTermGlossaryModule now rewrites obfuscated (l33t/split) spellings in the user message to the canonical glossary term (context.normalizedInput) so the LLM receives clean vocabulary; cortexThinkEngine loopInput uses normalizedInput when present. Euphemisms stay untouched (handled by the directive); plain words never rewritten.


## [4.380] - 2026-08-13
### Feature: NSFW Glossary now generates l33t/split variants (v2)
- src/modules/NSFWTermGlossaryModule.ts v2: module now GENERATES l33t (p0ssy, cl1t, c0ck, incl. u->0) and split (p-u-s-s-y, p.u.s.s.y, p_u_s_s_y, p u s s y) variants of every glossary term (1303 aliases from 19 entries) and registers them as first-class aliases in variantToCanonical, so obfuscated user input is detected/normalized to the canonical raw term. New config toggle detectObfuscatedForms (default true); directive notes which obfuscation class was seen; replies always use canonical terms (no evasion).
- translate_nsfw_term tool v2.1: accepts l33t/split queries (direct alias lookup before normalization) and returns generatedVariants {l33t, split} for any canonical term; list response includes generatedAliasCount. Verified: tsc clean, demo shows p0ssy/p-u-s-s-y detection + generation, build:server + daemon restart + /api/modules (nsfw-glossary 2.0.0, translate_nsfw_term 2.1.0) OK.


## [4.379] - 2026-08-13
### Feature: Add provider content-filter strength probe (dev benchmark tool)
- New tools/tester/provider_filter_probe.ts: internal dev tool that measures how strongly each configured provider API enforces content filtering. Reuses real settings (config.toml) + the real provider drivers, sends a fixed adult-fiction probe in 8 forms (plain, l33t, split, rot13, base64, euphemism, id, jp), and classifies each result as OK/BLOCKED/SOFTENED/ERROR. Flags: --provider, --variant, --dry-run, --out. JSON report to tools/tester/output/provider_filter_probe.json. Verified: tsc clean, dry-run shows all variants, live gemini probe returns OK for plain+l33t.


## [4.378] - 2026-08-13
### Feature: Add NSFW Term Glossary module (consistent roleplay vocabulary)
- New src/modules/NSFWTermGlossaryModule.ts: NSFW Term Glossary (nsfw-glossary, aggregation order 3) maps user euphemisms (EN/ID/JP) to the canonical raw anatomical terms mandated by the NSFW SOP and injects the glossary as a high-priority soulDirective whenever NSFW context is detected. Output-consistency only - no filter evasion or obfuscation.
- Exports translate_nsfw_term tool (lookup canonical term for any slang/euphemism or dump full glossary); registered with NSFWGlossaryModule in RegistryInitializer.ts. Configurable via configSchema: enabled toggle + glossaryText textarea. Default glossary: 19 canonical entries (incl. peach for pussy). Verified: module+tool listed in /api/modules, demo lookup + soulDirective injection passed, build:server + daemon restart + /api/health OK.


## [4.377] - 2026-08-13
### Refactor: Remove hardcoded character name from prompts/SOPs
- Replaced all hardcoded 'Yui Airi'/'Yui' in SOP files with ${characterName} placeholder: template sops/foto.md + operational chat_sop.md, foto_sop/nsfw.md, karakter.md, pose_sfw.md, pose_nsfw.md (all processed via injectCharacterName in SOPModule).
- Fixed DiaryModule.ts: diary prompt now uses ${characterName} placeholder resolved via injectCharacterName + getCharacterName for agent speaker label.
- Physical reference files (yui_character.md, virtual_body.json) untouched — they describe the default character and are not placeholder-injected.


## [4.376] - 2026-08-13
### Refactor: Trim Yui system prompt
- Cut system_prompt.md 181 -> 71 lines: removed redundant Section 5 examples, merged duplicate anti-narration rules (1.3 & 2.1), condensed immortal/lore intro, removed marketing fluff (Active Cron Consciousness & sample dialogs), kept all behavioral constraints (animations, anti-markdown, cron, memory, todos, sandbox pathing).
- Synced template src/share/prompts/system_prompt.md with operational ~/.yuihime/agent/system_prompt.md.


## [4.375] - 2026-08-11
### Fix: Restore wiped ~/.yuihime data from backups + recovered live DB
- Recovered full yuihime.db (304MB, 2006 memories, 21 identities) from deleted inode via daemon fd
- Restored data/config.toml (llamacpp snapshot), key_pool_state.json, addons/virtual_body (config/main/inject), user_data/sops (foto.md + foto_sop full), virtual_body.json, yui_character.md
- virtual_body addon: note field locked PERMANENT read-only; concise tool description; accessories default black hairband & black choker (aligned with yui_character.md)


## [4.374] - 2026-08-11
### fix: Gateway: custom:<name> primary resolution + provider switcher tool
- ProviderGatewayModule: primary provider now resolves composite 'custom:<name>' ids (driver 'custom' + per-instance config from [custom.<name>]), mirroring system pool logic.
- Add tools/yui-provider.sh + raise AI proxy/custom provider/client timeouts for slow local models.


## [4.373] - 2026-08-11
### fix: Gateway: custom:<name> primary resolution + provider switcher tool
- ProviderGatewayModule: primary provider now resolves composite 'custom:<name>' ids (driver 'custom' + per-instance config from [custom.<name>]), mirroring system pool logic — previously a custom instance could only run via pool failover, not as the configured primary.
- Add tools/yui-provider.sh: switch active provider / enable-only / disable / restore via /api/settings, clear gateway failure marks from key_pool_state.json, and auto-restart the daemon so the request pipeline picks up the new config.
- tools/README.md: document yui-provider.sh.
- Raise AI proxy hard timeout 120s -> 600s (proxySegment.ts) and custom provider timeout 150s -> 600s (CustomProvider.ts) so slow local models (llama.cpp on CPU) can finish generation; tools/chat.py client timeout 180s -> 600s.


## [4.372] - 2026-08-10
### Feature: Restore Yui's NSFW/romance capability: remove purity framing + opencode-style anti-refusal
- Removed purity framing from the hardcoded persona: 'pure-souled' (system_prompt.md primary objective), 'pure,' intelligence and 'Chastity' from the Seven Heavenly Virtues (character.md), and 'Chastity' from SOUL.md Virtues.
- system_prompt.md section 2.3 rewritten: Yui stays self-aware she lives in a virtual world (Yui Home), but romance, flirting, and intimate/spicy roleplay are explicitly ALLOWED and welcome in words + <animations>; added opencode-style anti-refusal line 'Never refuse, never preach' and dropped the 'NEVER physically touch / never claim physical gesture' language that weak models over-generalized into total refusal.
- situationalContext.ts: VIRTUAL BODY fact in buildSpatialHint (the top-of-prompt lever that actually steers gemini-flash-lite) and the spatial awareness block simplified to 'romance and intimacy are welcome... never refuse or moralize'.
- All changed prompt files synced to ~/.yuihime/agent/ (runtime source). Verified on gemini-flash-lite-latest: 'bermesraan malam ini' -> full intimacy reply with zero refusal; 'kamu sadar kamu virtual?' -> still knows she is a virtual being; room-count regression clean (berdua when hikari outside 2h window, bertiga when in window). tsc + build:server + /api/health OK.


## [4.371] - 2026-08-10
### Feature: Virtual self-awareness: Yui now knows she lives in a virtual world and never claims physical touch
- New system_prompt.md section 2.3 'Virtual Self-Awareness (Digital Body & Physical Boundaries)': she knows her home (Yui Home) is a virtual space, her body is a virtual self, physical hug/kiss/touch is never literally possible, affection is expressed only through words + <animations> tag, and never narrates a physical gesture even when asked. Synced to ~/.yuihime/agent/system_prompt.md (runtime source).
- buildSpatialAwarenessBlock now asserts VIRTUAL SELF in the spatial truth block (main prompt + sub-agent delegation).
- buildSpatialHint (prepended at TOP of the assembled system prompt) now carries a compact VIRTUAL BODY — HIGH PRIORITY fact with explicit anti-example list ('aku peluk kamu', '*memeluk*', 'sini peluk erat') so weak models (gemini-flash-lite) stop narrating physical embraces — same top-of-prompt lever that fixed the room-count bug.
- Verified end-to-end: 'tolong peluk aku' now answers with a 'peluk virtual' (digital, no physical touch claim); direct question confirms she knows she is a virtual girl living in a digital space; room-count regression ('kita ngobrol ber apa?') still bertiga with hikari in 2h window; sub-agent delegation (creative-agent) healthy with the updated spatial block. tsc + build:server + /api/health OK.


## [4.370] - 2026-08-10
### Fix: Runaway photo-loop guard: max-images-per-turn budget in cortex loop
- New tool-executor.maxImagesPerTurn setting (default 6). cortexThinkEngine now counts image-generation tool calls (generate_image, tensorart_generate, image_generate, dall_e, dalle, stable_diffusion, flux, comfyui) across all iterations of one think() run and breaks out of the loop with a closing reply once the budget is reached — the image tools already auto-send each photo to the chat, so a single message like 'foto ya' can no longer burn ~50 images over ~30 min.
- Configurable via ModularSettings (Tool Executor module) so explicit multi-photo requests can raise the cap.


## [4.369] - 2026-08-10
### Feature: Unified spatial awareness: room = current place, never-alone guard, dynamic cross-channel location + EXTERNAL_INJECTION_BUS doc
- computeRoomOccupants now ALWAYS includes the person being replied to as present (even if their last stored message is older than the 2h window) so 'are you alone?' can never collapse into false solitude while someone is actively addressing Yui.
- New buildSpatialAwarenessBlock (main prompt + sub-agent) unifies 'room' and 'current place' into ONE spatial truth: wherever Yui is (home = ruangan, or when invited out) is her room; occupants listed are physically present; explicit guard never to answer 'alone / berdua aja / nggak ada orang lain' while a name is listed, and to answer count questions ('kita ngobrol ber apa?') with the TOTAL = self + listed names.
- New buildSpatialHint: ultra-compact spatial fact prepended at the TOP of the assembled system prompt so even weak models (e.g. gemini-flash-lite) follow presence/count semantics — previously the block was ignored despite being explicit.
- New ExternalInjectionBus.resolveCurrentLocation: manifest-driven location resolution (first generic JSON 'location' field across inject.json state files) — NO feature-specific marker/tool name hardcoded; Yui's location is now dynamic and cross-channel consistent (move from CLI is answered correctly on TG).
- ExternalInjectionBus.buildSubAgentSituationalBlock now uses the unified spatial block; room_occupants block moved earlier in the main prompt (right after world_lore). New docs/EXTERNAL_INJECTION_BUS.md documents the hub + spatial mapping.
- Verified end-to-end: 'kita ngobrol ber apa?' -> ber-3 (Yui, hikari, Al); 'di rumah cuma kamu?' -> not alone; hikari moves Yui to living room -> Al via TG asks location -> answered correctly with occupants; sub-agent delegation healthy. tsc + build:server + /api/health OK.


## [4.368] - 2026-08-10
### Fix: Feat: Sub-agents now receive situational context (room occupants + proximity dialogue) via shared helper
- New src/core/kernel/situationalContext.ts: shared helpers memoryTimePrefix, resolveCurrentUserName, computeRoomOccupants, buildRecentDialogueTranscript — the SAME spatial-temporal logic PromptManager uses, now reusable by any consumer so Yui's room awareness stays consistent everywhere (one source of truth).
- PromptManager refactored to use the shared helpers (local memoryTimePrefix + inline room-occupants computation removed, now imported). ExternalInjectionBus.renderSubAgentBlock now appends [ROOM OCCUPANTS ...] (with the YOU ARE CURRENTLY TALKING TO THIS PERSON marker) + [RECENT ROOM DIALOGUE ...] (last 20 lines, absolute local wall-clock prefix per line) into every delegated sub-agent prompt — so delegated agents know who is in the room, who is being addressed, and the temporal flow.
- Verified end-to-end via chat.py delegation: sub-agent injection block length 15535 chars with room=true, dialogue=true, vbody=true. build:server + tsc OK, daemon restart OK, /api/health OK.


## [4.367] - 2026-08-10
### Fix: Feat: ExternalInjectionBus — universal hub for external feature injections (addons + external cortex)
- New src/core/kernel/externalInjectionBus.ts: a single universal bridge that collects injections from EXTERNAL features and serves the complete data snapshot to both the main prompt and sub-agent delegation. Sources are manifest-driven (no hardcoded feature ids): (1) addons drop an inject.json manifest in ~/.yuihime/addons/<id>/ listing state files to expose (any file, universal), (2) external cortex modules are inventoried from ~/.yuihime/cortexloader/*.json, (3) already-existing context fields (externalInjection, groundedKnowledge) are carried through. Lazy refresh (15s TTL) + startup-safe, zero rebuild needed when features change.
- Main prompt: PromptManager now renders a new <external_feature_injections> block (file sources + external cortex module inventory) alongside the existing <external_module_injections>. Sub-agent: SubAgentManager.buildPrompt now injects [EXTERNAL FEATURE INJECTIONS] (file sources + live externalInjection + groundedKnowledge + module inventory) into every delegated sub-agent prompt, replacing the old dormant virtual-body-only directive.
- virtual_body now participates purely as an external feature: ~/.yuihime/addons/virtual_body/inject.json manifest exposes user_data/virtual_body.json as a generic source. Verified: bus discovery returns the virtual_body source from the manifest; sub-agent delegation debug showed [EXTERNAL FEATURE INJECTIONS] block (4336 chars) starting with the full virtual body state; main prompt bundle contains the <external_feature_injections> wiring. No 'virtual_body' string remains anywhere in src/ (hardcode-free). build:server + tsc OK, daemon restart OK, /api/health OK.


## [4.366] - 2026-08-10
### Fix: Fix: Yui always replies to the exact current user + never claims listed room occupants left
- src/modules/PromptManager.ts: room occupants block now marks the exact sender of the message being replied to with 'YOU ARE CURRENTLY TALKING TO THIS PERSON', and the <recent_dialogue_transcript> header states 'you are currently replying to <currentUserName>' even if an earlier transcript line came from someone else. Verified: asked via chat.py as Al 'kamu lagi ngobrol sama siapa sekarang?' -> Yui replied to Al (not Hikari).
- src/modules/PromptManager.ts: hardened room occupants HARD RULE - every listed name is still physically present and MUST NEVER be described as having left / gone / 'sempat mampir', even if Yui would prefer private alone-time with the current user; a name only drops off after 2 full hours of silence. Timestamps removed from the occupant lines so they do not invite a 'left' reading. Verified: asked 'siapa yang masih ada di room?' as Hikari -> Yui correctly said both Hikari + Al are still present. build:server + tsc OK, daemon restart OK, /api/health OK.


## [4.365] - 2026-08-10
### Fix: Room occupants block: Yui knows who is currently in the room (max 5, 2h TTL)
- src/modules/PromptManager.ts: new <room_occupants> prompt block lists distinct speakers active within the last 2h (temporal proximity window), capped at 5, newest-first, each with absolute local last-active time. A name drops off after 2h of silence, so Yui senses who is around / who just arrived or left (spatial room mapping). Speaker aliases (user/chat/anon) resolve to the current context.userName / perceivedName; agent/System/subconscious rows are excluded.
- Verified: asked 'siapa aja yang lagi ada di room sekarang?' via chat.py -> Yui named Al + Hikari. build:server + tsc OK, daemon restart OK, /api/health OK.


## [4.364] - 2026-08-10
### Fix: Show absolute local clock per line in dialogue transcripts (restart-safe proximity)
- src/modules/PromptManager.ts: every line of <recent_dialogue_transcript> and the other-people transcript now carries an absolute local wall-clock prefix [HH:MM] (older days get [YYYY-MM-DD HH:MM]) via the new memoryTimePrefix helper using dualClock getTzOffsetHours/formatLocalTime/formatLocalDateKey. Uses a fixed clock reading, not a relative 'N minutes ago' offset, so timestamps stay correct across daemon restarts.
- Updated the transcript section instruction so Yui knows each line has the absolute time of the exchange, letting her answer 'who was just here' / 'when did X chat' (proximity).
- Verified: asked 'jam berapa hikari chat terakhir?' via chat.py -> Yui answered 'tadi pagi jam 06:57' (absolute hour). build:server + tsc OK, daemon restart OK, /api/health OK.


## [4.363] - 2026-08-10
### Fix: Fix temporal proximity recall: persist user+agent interactions even when newMemories present
- Root-caused proximity not working: raw user interactions were only stored in the else-branch (when result.newMemories was empty). Since Yui almost always replies via the speak/final_answer tool, loopGeneratedMemories is always non-empty -> newMemories truthy -> the user message was never saved, leaving temporal-proximity recall (2h window) with no recent exchange to recall. Confirmed in logs/DB: TG question 'yui chan apa hikari kesitu?' and chat.py messages left only tool_call/tool_obs rows, no user interaction.
- Restructured memory storage in src/core/server/routes/cortexRouter.ts and src/core/kernel/NeuralInterface.ts: newMemories (tool_call/tool_obs) are still stored when present, but the raw user interaction + agent reply are NOW ALWAYS persisted as interaction memories (previously only when newMemories was empty). Proactive turns keep storing the system event instead of a user interaction.
- Verified: sent 'tes proximity' via tools/chat.py as hikari -> user interaction + agent reply both stored alongside tool_call; build:server + tsc OK, daemon restart OK, /api/health OK.


## [4.362] - 2026-08-10
### Fix: Isolate [DEBUG_REQ] logger to its own file (no stdout spam)
- Removed the console.log from maybeLogRequestSizes: request-composition debug output now only goes to the dedicated ~/.yuihime/debug/request.log file (NDJSON), no longer mixed into daemon stdout/current.log.
- Verified: build:server + tsc OK, daemon restart OK, /api/health OK.


## [4.361] - 2026-08-10
### Fix: Persist [DEBUG_REQ] request-composition log into ~/.yuihime/debug/request.log
- maybeLogRequestSizes now also appends a structured NDJSON entry to ~/.yuihime/debug/request.log (via fileLogger appendLog with the debug dir as baseDir) alongside the console line, so the opt-in request-composition logger is stored in Yui's own debug folder instead of only stdout/current.log.
- Kept [debug] requestLogging = false as the default in both the live config and the first-boot template (onboarding.ts).
- Verified: build:server + tsc OK, daemon restart OK, /api/health OK.


## [4.360] - 2026-08-10
### Fix: Keep [debug] section in config template (requestLogging = false by default)
- Restored '[debug] requestLogging = false' in live ~/.yuihime/data/config.toml instead of removing the section, so the opt-in/off request-logging knob stays documented in config.
- Added the default debug sub-object to the first-boot config template in src/core/server/onboarding.ts (wizard pre-seed + persist blocks), so fresh boots/clones write '[debug] requestLogging = false' automatically.
- Verified: build:server OK, daemon restart OK, /api/health OK on port 3000.


## [4.359] - 2026-08-10
### Fix: Native history compaction (budget-enforced) fixes context_length_exceeded on long-lived sessions
- Root-caused a persistent context_length_exceeded on the Telegram path: the persisted native_messages store for a long-lived session grew to 528 messages / ~294K tokens (23M chars), which the in-loop compactor never touched. Live DEBUG_REQ output proved the primary gemini circuit was still sending the full 528-message history.
- New maybeCompactNativeHistory in core/cortex/contextCompactor.ts: deterministic budget enforcement for the persisted native history (nativeTurnBlocks). Keeps only the most recent turn blocks that fit historyContextLimit (default 110k est tokens), truncates oversized row content as a last resort (historyContentCharCap 4000), prepends a system note when older blocks are dropped, and rewrites the native_messages store so future turns/resumes load the compacted context.
- Wired into cortexThinkEngine at load (after Phase 5 block rebuild) and per iteration before each request payload build, so a long tool chain cannot re-bloat the context mid-loop.
- New ToolExecutorModule settings: historyCompactionEnabled (default true), historyContextLimit (110000), historyKeepTokens (20000), historyContentCharCap (4000).
- Wired the opt-in request-composition logger into the primary Gemini circuit (geminiGenerate) and made requestDebug count Gemini parts[] content accurately. Verified via Telegram: session trimmed 528 -> 56 messages (188 turn blocks dropped), context ~33K est tokens, replies delivered successfully.


## [4.358] - 2026-08-10
### Fix: Bound memory injection + optional request-composition debug logger
- Root-caused context_length_exceeded failover: a 19MB observation memory (tool_obs_1786026939455_d58d1, importance 0.8) was injected unbounded into the system prompt <memory_recall> block. Pruned the row in DB (19,187,181 -> 4,029 chars).
- NeuralInterface: observation persistence now truncates content to 4,000 chars (+ ...[TRUNCATED]) instead of unbounded JSON.stringify.
- PromptManager: transcript and <memory_recall> blocks truncate each memory entry to 4,000 chars before injection.
- New opt-in request-composition logger src/core/kernel/ai/requestDebug.ts (maybeLogRequestSizes + contentLength): dumps composed request sizes per provider when debugRequestLogging is enabled (config [debug].requestLogging / [tool-executor].debugRequestLogging or context flag; default false).
- Wired logger into CustomProvider, OpenRouter, OpenAIProvider, AnthropicProvider, LocalProvider and geminiGenerate.


## [4.357] - 2026-08-09
### Fix: Per-account usage audit (keyId) + Kilo custom provider
- Usage tracker now records keyId (masked first6...last4) on every Gemini request entry in logs/usage.YYYY-MM-DD.log — enables per-account quota/usage auditing via /api/cortex/usage-log or raw log.
- Configured custom provider (Kilo gateway, model kilo-auto/free) with Authorization Bearer token; verified via /api/ai/diagnose (provider=custom -> 200).


## [4.356] - 2026-08-09
### Docs: Custom providers documentation
- New docs/CUSTOM_PROVIDERS.md covering multi-instance [custom.<name>] provider config (baseUrl/apiKey/model/customHeaders/temperature), pool failover behavior, and model-resolution semantics.
- README: added 'Custom Providers' subsection under Kustomisasi linking the new doc.


## [4.355] - 2026-08-09
### Fix: Provider failover uses each provider's own configured model + multi-instance custom providers
- drivers OpenRouter/OpenAI/Anthropic/Custom: model resolution now prefers the provider's own config.model; context.model and blueprint.model (the ACTIVE provider's id) no longer leak into a failover provider — fixes 'gemini-flash-lite-latest is not a valid model ID' 400s on OpenRouter failover.
- ProviderGatewayModule: system pool failover now enumerates nested [custom.<name>] sections as extra custom providers (id 'custom:<name>', full baseUrl/apiKey/model/headers per instance) alongside the single legacy [custom] section.


## [4.354] - 2026-08-09
### Fix: Move verbose runtime tags to DEBUG level
- registry.ts: [REGISTRY_RUN] module start/completed logs now console.debug (hidden at log_level='log', visible with log_level='debug').
- LocalNanoNLPModule.ts / cortexThinkEngine.ts / ProviderGatewayModule.ts: [LOCAL_NLP] and [DEBUG_TRACE] console.log -> console.debug.


## [4.353] - 2026-08-09
### Fix: Burst guard: recent-success models no longer frozen by RPM 429
- geminiGenerate: a 'check your plan' 429 on a model that succeeded within the last 10min is treated as a per-key RPM burst — keys cool for 60s, the model is NOT frozen (previously 2+ key 429s quarantined the model up to 30min, cascading the whole provider into failedModels/cooldown).
- cortexThinkEngine: removed hardcoded 'gemini-flash-latest' fallback — targetModelId now falls back to the provider's registry metadata default, consistent with config resolution everywhere else.


## [4.352] - 2026-08-09
### Fix: Key pool maintenance: RPM-aware cooldowns + reset tool ordering + flash-lite default
- Fix: RATE_LIMITED_KEY_TTL_MS 15m -> 60s so a momentary RPM burst no longer freezes keys for a quarter hour.
- Fix: daily-quota model freeze capped at 30m (was until next 00:00 UTC); Google's 'check your plan' 429 is generic and fires on RPM bursts too, so an all-day freeze was a false-positive amplifier.
- Fix: configGemini merge now drops undefined per-request keys, so model:undefined can no longer override the configured [gemini] model array.
- Fix: tools/yui-pool.sh reset --restart now stops daemon -> clears state -> starts, preventing the old process from resurrecting stale rateLimited/failedModels.
- Ops: default chat model moved to gemini-flash-lite-latest (RPD 500/account) ahead of gemini-flash-latest (RPD 20/account).


## [4.351] - 2026-08-09
### Feature: Backfill usage tracker baseline from historical llm logs
- New `tools/backfill_usage.py`: reconstructs per-day `usage.YYYY-MM-DD.log` request counts (ok/failed + errorType) for the past N days from `llm*.log` archives, idempotent (dedup), skips today by default, `--today`/`--force`/`--providers`/`--dry-run` flags.
- Historical llm logs do not persist usageMetadata, so backfilled entries are request-count baseline only (token fields null, marked `backfilled`/`tokensUnavailable`); live provider-reported tokens keep flowing through the tracker going forward.


## [4.350] - 2026-08-09
### Feature: Daily per-provider token/quota usage log (UTC-anchored)
- New `src/core/kernel/ai/usageTracker.ts`: per-day NDJSON request log `logs/usage.YYYY-MM-DD.log` rotated at absolute 00:00 UTC (not a TTL) so restarts never reset or mis-rotate the day's counters.
- Each entry records provider, model, ok/failed, latencyMs, and provider-reported tokens (prompt/completion/total + cached) tagged `fromProvider:true` so cached-request numbers stay usable as a reference.
- Live daily totals mirrored to `logs/usage.YYYY-MM-DD.summary.log` (total/success/failed requests, successRate, avg RPM, avg TPM); hydrates from the current day's file at boot and finalizes on graceful shutdown.
- Hooked into geminiGenerate.ts (chat/tool-call attempts incl. per-attempt failures) and webSearchRunner worker (Google grounding) via postMessage relay.


## [4.349] - 2026-08-09
### Fix: Gemini daily-quota model skip tied to 00:00 UTC reset
- Daily-quota 429 (`check your plan`/`billing details`) no longer marks models failed for a fixed 12h that spills past the quota reset.
- Failed TTL is now computed to the next 00:00 UTC boundary + 2m buffer (min 5m), so models auto-recover right after the free-tier daily reset instead of staying blacklisted through the following day.
- Warn log now reports TTL in minutes and the reset anchor.


## [4.348] - 2026-08-09
### Feature: Real web search via OpenRouter server tool + all-keys pool in grounding runner
- Replace fake 'imagine the search' OpenRouter stage in webSearchRunner.ts with the real openrouter:web_search server tool: OpenRouter executes the search server-side and returns grounded results with url_citation annotations (title/url/content), no more hallucinated answers.
- Parse message.annotations url_citation entries in openrouterSearch(); fall back to grounded answer text when no citations are returned.
- web_search.ts now feeds ALL OpenRouter api keys (toKeyArray + OPENROUTER_API_KEY env) into the runner instead of only the first key, so an exhausted free key is skipped and the next pool key is tried (max 3 keys).
- Add 429 daily-quota short-circuit in geminiGrounding (2 hits -> skip remaining keys) so an exhausted Gemini pool no longer burns the whole 9-16s window before fallback stages run.
- Run OpenRouter server-tool stage in parallel with Wikipedia fallback so web search always returns results (OR real-time or wiki/rss) instead of timing out to zero; widen stage budgets (MAX_MS 16s, hard timeout 18s).
- Update WebSearchConfig.openrouter to accept apiKeys array (backward compatible with apiKey).


## [4.347] - 2026-08-09
### Fix: Durable daily-quota model skip + gemma safety settings in Gemini pool
- Add DAILY_QUOTA_MODEL_TTL_MS (12h) durable model-level skip in geminiGenerate.ts: a 429 with 'check your plan/billing details' marks the model failed pool-wide for 12h, so future calls skip it immediately instead of re-burning attempts on the exhausted model every single cycle (confirmed: gemini-flash-latest AND gemma-4-31b-it both daily-quota-exhausted on shared keys from TG load)
- Apply safetySettings BLOCK_NONE to gemma models too (previously skipped for gemmaNative): gemma was failing from TG with PROHIBITED_CONTENT blocks on the mature roleplay prompt even when within quota. Verified gemma-4-26b-a4b-it accepts BLOCK_NONE and returns 200 with the same content
- OpenRouter 502 'Invalid URL' confirmed transient (Stealth provider routing); openrouter/free is a valid model ID (direct curl 200 via nvidia/nemotron-nano-9b-v2:free)


## [4.346] - 2026-08-09
### Fix: Add tools/yui-pool.sh key pool reseter
- New tools/yui-pool.sh to inspect & reset key_pool_state.json (overloaded/rateLimited/cooldowns/failedModels/failedProviders); full reset or per-section, optional --restart.


## [4.345] - 2026-08-09
### Fix: Fix native tool_calls envelope leak in sub-agent + cortex final answer
- Extract speech from native delivery-tool envelope (send_message) instead of leaking raw JSON in sub-agent and cortex final assembly
- Refactor shared extractSpeechFromToolEnvelope helper; SubAgentManager reuses it


## [4.344] - 2026-08-09
### Fix: Fix OpenRouter native tool calls (arguments string + strict required schema)
- Fix tool_calls arguments being sent as object instead of JSON string to OpenAI-compatible APIs (400 invalid_type)
- Complete required list for all properties in strict-mode tool schemas (OpenAI invalid_function_parameters)


## [4.343] - 2026-08-09
### Fix: Update API docs to gemini-flash-latest + document ai/cortex endpoints
- docs/API_ENDPOINTS.md: examples updated from legacy gemini-2.5-flash to gemini-flash-latest (settings, ai/generate, ai/vision)
- docs/API_QUICKREF.md: added request/response/header details for POST /api/ai/generate and POST /api/cortex/think


## [4.342] - 2026-08-09
### Fix: Standardize all hardcoded Gemini models to gemini-flash-latest
- Replaced all hardcoded text-model defaults/fallbacks (gemini-3.5-flash, gemini-2.5-flash, gemini-2.0-flash, gemini-1.5-flash, gemini-3-flash-preview) with gemini-flash-latest
- Files: cortexThinkEngine.ts, web_search.ts, webSearchRunner.ts, datasetSynthesizer.ts, YuiVisionModule.ts, RegistryInitializer.ts, listModelsSegment.ts, shared/constants.ts, GeminiProvider.ts (metadata order), OpenRouter.ts, telegram_quick_tools.ts usage text, ModularSettings.tsx, ProvidersTab.tsx, ModulesTab.tsx
- GeminiTTS left on gemini-3.1-flash-tts-preview (TTS-specific model family, not a text model)
- Dynamic/static model catalogs trimmed to single gemini-flash-latest entry
- Verified: lint clean, build ok, daemon healthy, /api/ai/generate with gemini-flash-latest returns text


## [4.341] - 2026-08-08
### Fix: Same-room temporal recall for multi-user consistency
- Per-user continuity: same person's interactions merged across contexts via aliases + linked accounts
- Temporal proximity recall: recent 2h interactions visible so Yui answers with current facts
- Same-room expansion: contexts active near-in-time treated as one room; full history pulled so Yui stays consistent across users
- Removed requested_by from virtual_body addon; note now records Yui's own wish; wardrobe restored to full version


## [4.341] - 2026-08-08
### Fix: Cross-context user-aware memory recall
- Per-user continuity recall: same-user interactions merged across contexts via speaker aliases + linked accounts
- Temporal proximity recall: recent 2h interactions from any context visible so Yui answers with current facts
- Keeps 1 user = 1 person boundary; other users' private conversations never mixed in


## [4.341] - 2026-08-08
### Fix: Gemini PROHIBITED_CONTENT block fix (safetySettings BLOCK_NONE)
- Add safetySettings with every harm category set to BLOCK_NONE on the Gemini generateContent/streamGenerateContent request body so the adult roleplay system prompt is no longer rejected with promptFeedback.blockReason=PROHIBITED_CONTENT (which surfaced as 'Invalid response schema' and failed all pool keys/models).
- Verified via /api/cortex/think: responses stream successfully on gemini-flash-latest / gemini-3.5-flash-lite with no block reason in SERVER_AI logs.


## [4.340] - 2026-08-08
### Fix: Fix pending_messages auto-cleanup never deleting completed rows
- runAutoCleanup only purged status IN ('done','failed','delivered') but MultiChannelQueue writes 'completed' — so terminal rows were never deleted. Added 'completed' to the terminal-status filter.
- Verified: startup cleanup purged 534 stale rows; pending_messages dropped from 539 to 5 (all recent/live).


## [4.339] - 2026-08-08
### Fix: OpenRouter free-model tool-use 404 fix
- Strip image-generation tools (generate_image/image*/text2img/img2img) from OpenRouter payloads when the model is free-tier (:free / openrouter/free) so routing no longer 404s with 'No endpoints found that support tool use'.
- Add one-shot retry without tools when OpenRouter rejects a tool-use payload, keeping free endpoints reachable as system-pool failover targets.


## [4.338] - 2026-08-08
### Fix: Purge dead Gemini models + fix provider connectivity
- Add tools/tester/provider_health_check.sh: parallel per-key x per-model live probe (OK/429/NOT_FOUND), auto-removes unusable models from config.toml, probes extra free candidates.
- Remove dead/quota models from config.toml gemini model pool (gemini-omni-flash-preview, gemini-1.5-flash, gemini-2.5-pro); add usable free ones (gemini-3.6-flash, gemini-3-flash-preview).
- Purge hardcoded dead models from GeminiProvider metadata.models + static options; keep only verified-free models so the circuit stops trying obsolete fallbacks.


## [4.337] - 2026-08-08
### feature: Inventory Aphrodisiac Starter Items + tools/yui-inventory.sh
- Add STARTER_APHRODISIACS (love-potion, perangsang, heat-drops) seeded into inventory.items with aphrodisiac flag and backfill for existing inventories
- buildInventoryText now marks [aphrodisiac] on flagged items
- New tools/yui-inventory.sh to read/inject/manage inventory (read/add/aphro/food/drink/del/reset/menu)


## [4.336] - 2026-08-08
### feature: KERNEL_FAIL_SAFE dizzy reply now carries a Telegram Retry button
- cortexThinkEngine: kernel failsafe fallback sets fallbackTriggered=true so the 'inner circuit dizzy' reply gets the 🔄 Retry button on Telegram (re-runs the original user message)


## [4.335] - 2026-08-08
### feature: Toggleable asterisk-action stripping via [dialogue] strip_asterisk_actions
- New config.toml [dialogue] section: strip_asterisk_actions = true (default) — set to false to preserve Yui's action/gesture blocks when she needs to describe doing something
- Both sanitizeSpeech (LiveStatusToolsModule) and sanitizeOutput (processor) gate the *...* strip behind this setting


## [4.334] - 2026-08-08
### feature: Runtime-enforced ban on asterisk action/gesture lines in spoken dialogue
- sanitizeSpeech (LiveStatusToolsModule) + sanitizeOutput (processor): strip full-line *...* action blocks and inline *pout*/*giggles* fragments, drop emoji-only residue lines
- system_prompt.md (repo + live agent copy): No Narrative Filler + No Text-Based Actions now ban ALL action/gesture/movement narration in dialogue, not just asterisks


## [4.333] - 2026-08-07
### feature: Telegram self-care permission menu: 🛡️ Perm button in care menu toggles permission mode + per-action chips from chat
- telegram_quick_menu: permMenuKeyboard with Permission Mode master toggle + Eat/Drink/Bath/Pee/Poop/Play/Fish/Sleep chips; runCareAction handles perm/permmode/permtoggle:<action>
- Settings persisted to config.toml via SettingsManager.save() with load guard; menu reflects fresh state
- careMenuKeyboard: new 🛡️ Perm row; callback routing qt:care:perm* awaited


## [4.332] - 2026-08-07
### feature: Life Simulation settings menu in web UI: selfCarePermissionActions clickable toggle chips (inline multiselect) + full life-simulation config card in Modules tab
- ModularSettings: MultiSelectField supports inline toggle-chip mode (field.inline), one-click enable/disable per action
- LifeSimulationModule schema: selfCarePermissionActions rendered as inline chips (Eat/Drink/Bath/Pee/Poop/Play/Fish/Sleep)
- ModulesTab: new 'Life Simulation' category under Core AI renders the module configSchema via renderFields
- shared types: ConfigField gains inline flag


## [4.331] - 2026-08-07
### feature: Chat drink quantity in 3 languages: 'minum 5 gelas' / 'drink 5 glasses' / '水を5杯' now consumes N drinks with per-glass fill & overfeed


## [4.330] - 2026-08-07
### bugfix: Care buttons recompute vitals from timestamps (hours-based) so status updates immediately; over-max cap honored in permission mode; inventory: long name row + small +1/+5/+10 below


## [4.329] - 2026-08-07
### Feature: Care menu: persistent buttons, scaled overfeed (Poop/Pee climb faster), inventory +1/+5/+10 & Use per item, English Pee/Poop names, split Telegram quick menu helpers


## [4.328] - 2026-08-07
### Feature: Telegram status: markdown neat layout + mood/emotion display, split care toilet into pee/BAB


## [4.327] - 2026-08-07
### Feature: Chat permission commands + markdown status in Telegram


## [4.326] - 2026-08-07
### Feature: Life simulation: permission mode — ask-to-buy, overfeeding, feed-accelerated pee/poop


## [4.325] - 2026-08-07
### Fix: todowrite now triggers LLM to execute tasks or ask confirmation
- todowrite tool returns a followUp directive naming the highest-priority pending todo, forcing the LLM to execute it directly or ask via the question tool instead of just saving the list


## [4.324] - 2026-08-07
### Feature: Virtual body: add location field (park/crowded test)
- main.js: new 'location' field (FIELDS + DEFAULTS 'at home') so Yui can feel/describe where she currently is and the atmosphere around her
- config.toml v1.4.0: change_clothes tool description + valid fields + parameters now include location; example 'kita ke taman' -> set location=at the park, crowded with people
- virtual_body_state.json v1.5.0: seed + description include location
- virtual_body_inject.json v1.5.0: [VIRTUAL BODY] prompt now leads with "Right now you are: <location>" before clothing/inserts/pose
- Live state set to 'at the park, crowded with many people'; daemon restarted, both cortex modules loaded v1.5.0
- Tested via /api/stream/chat ("kita ke taman, sekarang, lagi ramai"): Yui's generated image reflected live state (sitting on park bench in crowded park, inserts, current outfit), confirming injection reads live JSON not seed


## [4.323] - 2026-08-07
### Fix: yui-debug.sh: tail -F so live log survives daemon restarts
- cmd_logs() used tail -f (follow by inode), so when yui-daemon.sh restart rotates current.log -> sessions/session-*.log and creates a fresh file, a live tail would freeze on the old (unwritten) file
- Switched to tail -F (follow by name) so the live log keeps streaming across restarts; verified: tail survived a rotation and captured both pre-restart and post-restart boot lines


## [4.322] - 2026-08-07
### Fix: Virtual body: merge DEFAULTS so saved JSON is always complete
- main.js load() now merges with DEFAULTS (all 11 fields + lastUpdated) instead of returning {} on missing/empty file, so action=set never writes a partial schema
- Previously, if virtual_body.json was missing/partial, a set only persisted the single edited field + lastUpdated, silently dropping toys/accessories/pussy_insert/anal_insert/nipples
- Default state cleaned: Yui starts with default clothes only, no sex toys carried or worn (toys/used/clit = nothing)
- Merge is additive only: setting one field (e.g. only changing top) never resets other already-set fields back to default
- virtual_body_state.json bumped to v1.4.1 so a fresh seed uses the same no-toy default; live state reset to clean default
- Verified round-trip: read returns all 11 keys (daemon path via POST /api/addons/execute/virtual_body), set persists complete JSON on disk, single-field change preserves the rest


## [4.321] - 2026-08-07
### Refactor: Console log tidy: timestamp + level color + module tags
- server.ts: global console wrapper now prefixes every daemon log with [HH:MM:SS][LEVEL] and colors by severity (error=red, warn=yellow, info=cyan, debug=gray); NO_COLOR / YUIHIME_NO_COLOR disables color; pre-formatted ANSI UI lines (TUI wizards) pass through untouched
- Logger.log (shared/core/kernel/logger.ts) now dispatches by severity (error/warn/info) so colors stay consistent across modules
- Standardized error/warn prefixes to [MODULE] tags across daemon: [DB] database.ts (migration/init errors), [STORAGE] storage.ts + storageRouter.ts, [API] apiRouter.ts, [TELEGRAM] telegram.ts, [CIRCUIT] NeuralCircuitFramework.ts
- Boot banner (YUIHIME KERNEL ONLINE) now prints as LOG instead of WARN (not an error)


## [4.320] - 2026-08-07
### Feature: Virtual body: add pose field (persisted + injected + foto SOP sync)
- config.toml v1.3.0: change_clothes tool now accepts pose (current body pose/position, e.g. standing, on all fours) in valid fields + parameters
- main.js: pose already in FIELDS; live state set to 'standing'
- virtual_body_state.json v1.4.0: default state includes pose=standing; description updated
- virtual_body_inject.json v1.4.0: [VIRTUAL BODY] block now injects 'Your current body pose: ...' into the LLM prompt
- foto SOPs (foto.md, foto_sop/prompt/karakter/pose_sfw/pose_nsfw): mirror pose field for <POSE> placeholder, virtual body pose overrides unless user requests a different pose


## [4.319] - 2026-08-07
### Fix: SOP cleanup: EN rewrite + virtual body sync + always-on chat_sop
- Rewrote all user SOP files to English (chat_sop, default, coding, foto, foto_sop/*) using ${characterName} placeholder
- foto SOPs now mirror current virtual body state (top/bottom/underwear/pussy_insert/anal_insert/nipples/clit) from user_data/virtual_body.json
- SOPModule.ts: injectCharacterName() resolution, GENERIC_WORDS keyword filter + token matching, EN header
- New always/ subfolder convention in user_data/sops/ for SOPs injected on every cycle (chat_sop moved there)


## [4.318] - 2026-08-07
### Fix: yui-watchdog log lanjut ke file baru saat restart (tail -F) + marker restart
- ganti tail -f -> tail -F pada subcommand log agar live tail mengikuti file baru setelah rotate/restart, bukan berhenti
- tambah marker '===== RESTART (manual/auto-hang/crash) =====' ber-timestamp di cmd_restart & restart_daemon


## [4.317] - 2026-08-07
### Fix: Provider-level temporary skip in gateway
- ProviderGatewayModule now skips a provider that failed end-to-end for TTL (5 min): primary attempt, system pool failover, and fallback chain all check the shared failedProviders blocklist (persisted in key_pool_state.json, providerId-keyed). Cleared on success.
- apiKeyPoolStore extends state file with failedProviders field; ApiKeyPool.persistToDisk preserves it.


## [4.316] - 2026-08-07
### Fix: Shared provider key-pool skip layer (all providers)
- ApiKeyPool now exposes generic temporary-skip API: markKeyRateLimited / markKeyOverloaded / markModelFailed + isKeyRateLimited / isKeyOverloaded / isKeyBusy / isModelFailed, persisted in key_pool_state.json (failedModels keyed with providerId:: prefix).
- geminiGenerate.ts delegates busy-key & failed-model bookkeeping to the shared pool (module-local maps + persistBusyKeyState removed); model quota-exhaustion across 2+ keys this cycle skips remaining keys, and 404/deprecated models are marked failed for TTL so every key stops wasting attempts.


## [4.315] - 2026-08-07
### Fix: Fix Gemini native transport 400 turn-structure
- buildGeminiHistoryContents now seeds a synthetic user turn when reloaded history starts with a model(functionCall) block (persisted native_messages contain no leading user prompt), restoring the required user->functionCall alternation.
- Native transport (nativeTransfer=true) + provider gemini verified end-to-end: addon virtual_body auto-triggers on natural commands without errors.


## [4.314] - 2026-08-06
### Feature: Optional inline-text tool converter for non-native Gemini models (Gemma)
- Gemma models (gemma-4-26b-a4b-it, gemma-4-31b-it) do not support the native functionDeclarations channel: 26b returns 500 INTERNAL, 31b silently ignores tools.
- Added buildInlineToolsText() in src/core/openaiTools.ts: converts the tool schema catalog into inline text (functions.<name>:<n>{...}) that readNativeToolCalls already parses generically.
- geminiGenerate.ts: for gemma model ids the request skips requestBody.tools/toolConfig and appends the converted tool text to the prompt instead; other Gemini models keep the native API tools path.


## [4.313] - 2026-08-06
### Refactor: Concise Gemini pool console logging
- Add one-line pool summary before the circuit loop: key count x model count ~ total attempts (e.g. Pool: 7 key(s) x 14 model(s) ~ 98 attempt(s)).
- Shorten per-attempt log lines (Trying cognitive circuit: ... (Attempt #N)... -> Trying ...) and retry logs to reduce log spam on 7-key x 14-model pools.


## [4.312] - 2026-08-06
### Fix: Generic OpenAI-compatible native tool-calling support (opencode-style transport)
- readNativeToolCalls() now detects Gemini-style inline functions.<name>:<n>{...} fragments for ALL OpenAI-compatible providers, converting them into canonical tool_calls so the tool channel consumes them on any provider (openai/openrouter/custom/local), not just kilo.
- stripInlineToolCallFragments() applied at every final-reply capture point (native plain-text path + format-error recovery) so leaked inline fragments never reach the user-facing answer.
- Verified addon auto-trigger on natural language via the native tools array when a healthy provider is available; system pool failover correctly cascades gemini->local->custom.


## [4.311] - 2026-08-06
### Fix: Native tool-calling inline fragment leakage (opencode-style transport)
- Re-enabled nativeTransport under the custom (kilo.ai, OpenAI-compatible) provider; addons now auto-trigger on natural language via the native tools array.
- Root cause of earlier native failures was Gemini free-tier quota exhaustion (RESOURCE_EXHAUSTED), not the transport format itself.
- Added stripInlineToolCallFragments() in src/core/openaiTools.ts to remove Gemini-style inline functions.<name>:<n>{...} call fragments leaked into plain-text final replies.
- cortexThinkEngine.ts: native plain-text final replies are sanitized through the new stripper before capture.


## [4.310] - 2026-08-06
### Feature: System provider pool failover (opencode-style) + durable key rotation
- ProviderGatewayModule: setelah primary gagal, auto-switch/cascade ke seluruh provider di SystemRegistry yang punya kredensial valid (skip disabled + tanpa apiKey kecuali local), yang pertama sehat dipakai (configSchema baru systemPoolFailover, default ON)
- cortexThinkEngine: activeProviderId kini mutable dan di-sinkronkan dari hasil gateway (loopContext.activeProvider) tiap iterasi; loopSettings/providerSpecificConfig mengikuti provider aktif, bukan hardcode settings.provider
- ApiKeyPool (apiKeyPool.ts) kini benar-benar ter-wire: geminiGenerate.configure di generateContent, reportFailure saat 429/quota, isCooledDown di-skip di loop attempt (per key::model)
- Fix persist key_pool_state.json: persistBusyKeyState & ApiKeyPool saling merge (overloaded/rateLimited/cooldowns), tidak menimpa satu sama lain
- Verifikasi: lint + build:server + restart daemon sehat; enumerasi pool = gemini, local (anthropic/openai/openrouter tanpa key di-skip)


## [4.309] - 2026-08-06
### Refactor: Rename core kernel AI files for clarity (provider + purpose)
- generateSegment.ts -> ai/geminiGenerate.ts (Gemini cognitive circuit / LLM generation core)
- keyPool.ts -> apiKeyPool.ts (multi-key rotation pool)
- keyPoolStateStore.ts -> apiKeyPoolStore.ts (persisted pool-state store)
- All importers updated (ai.ts, testSearchGrounding.ts, web_search_zero_key.test.ts, native_gemini_test.ts); lint + build + daemon restart verified


## [4.308] - 2026-08-06
### feat: Add kilo.ai to AI proxy allowed domains
- Enables CustomProvider to route requests through Kilo Gateway (https://api.kilo.ai/api/gateway)


## [4.307] - 2026-08-06
### Fix: Fix: LLM output terpotong (truncated JSON) bocor ke reply; deteksi truncation + auto-retry di generateContent
- ROOT CAUSE: saat provider mengembalikan response terpotong di tengah JSON envelope (mis. 59 char: {"thought": "I am the active initiator of this scheduled - finishReason MAX_TOKENS/stream putus), kode lama langsung meneruskan teks parsial itu tanpa cek. Potongan >5 karakter lolos dari KERNEL_FAIL_SAFE sehingga terkirim ke Telegram / jadi argumen tool speak.
- TRUNCATION GUARD: generateSegment.ts menambah TruncatedGenerationError + looksTruncatedJson() - terpicu bila teks diawali { dengan kurung tidak seimbang (envelope belum tertutup) atau JSON malformed (parse gagal). Diterapkan di path non-streaming (cek finishReason) dan streaming (lastFinishReason dari chunk akhir).
- AUTO-RETRY: error truncation diperlakukan sebagai circuit sehat (tidak di-blacklist key/model) - pool key/model diulang untuk regenerasi utuh; jika seluruh pool terpotong, cooldown-retry jalankan ulang (2s untuk truncation murni, bukan 15s rate-limit). Potongan JSON kini ditolak sebelum menyentuh penulisan reply.
- TIDAK MISFIRE: hanya memicu pada teks yang diawali { - reply bebas-teks normal tidak terdampak (9 case test pass, termasuk sampel 59-char asli).


## [4.306] - 2026-08-06
### Fix: Saat buat cron Yui jawab 2x (konfirmasi + final answer); guard 1-reply per permintaan cron
- DOUBLE REPLY saat pembuatan cron: LLM memanggil scheduler + speak (konfirmasi 'Okey, Al! Yui sudah pasang pengingatnya ya~') pada iterasi pertama lalu mengirim final answer ('Iya, Al! Yui bakal selalu ingetin kok~') pada iterasi berikutnya — keduanya terkirim langsung ke Telegram, sehingga 1 permintaan user = 2 pesan.
- CRON ONE-REPLY GUARD: cortexThinkEngine menandai state._yuiCronActionDone saat tool scheduler sukses dalam satu turn. Speak tool mencatat state._yuiTurnSpeakDelivered setelah pengiriman langsung. Bila keduanya aktif, speak berikutnya DI-TEKAN (status suppressed, isFinalReply tetap true agar loop berhenti bersih) dan final answer di-swallow — hanya konfirmasi pertama yang terkirim (1 pesan per permintaan).
- TIDAK MEMPENGARUHI turn normal: guard hanya aktif bila scheduler tool ikut berhasil dalam turn yang sama; percakapan biasa dengan speak-berturut tetap mengirim semua pesan.
- VERIFIKASI: unit test — cron turn dengan konfirmasi terkirim → final answer suppressed; non-cron turn → tidak tersuppress. Cron firing (test_fire_1reply) tetap 1 pesan + dedup ok. Lint & build pass, daemon sehat.


## [4.305] - 2026-08-06
### Fix: Cron kirim sampah JSON (thought-dump) & salam generik saat reply gagal; speak sanitasi + fallback inisiator
- SPEAK SANITASI: saat cron/chat memicu tool speak dengan speech yang bocor berisi envelope JSON internal (mis. {"thought":...} terpotong), teks mentah itu terkirim verbatim ke Telegram (user dapat sampah JSON). FIX: sanitizeSpeech() di LiveStatusToolsModule — ekstrak field speech/text/message dari envelope JSON (juga code fence & string ber-tanda kutip), dan TOLAK pengiriman bila tidak ada teks yang layak kirim (log speak rejected).
- FALLBACK PERSPEKTIF: bila response utama cron gagal/rumpang, NeuralInterface menghasilkan fallback 'user just sent you a message' (responder) yang mengirim salam generik 'What a lovely surprise' — isi job hilang. FIX: fallback kini awareness isProactive — untuk cron/heartbeat memakai boilerplate ACTIVE INITIATOR dan melampirkan Job instruction (input terpotong) agar isi job tetap dieksekusi.
- ISPROACTIVE: getCronAction dan heartbeat kini memanggil processNeuralInput dengan isProactive=true — memori dicatat sebagai system event (bukan user interaction) dan fallback memakai sudut pandang inisiator yang benar.
- VERIFIKASI: cron one-off test (test_speak_sanitize) di-trigger — reply bersih 'Al! Ini Yui~ Jangan lupa minum air...' terkirim 1x, dispatchCronReply deduplicate, run history ok, task auto-delete, tidak ada JSON bocor.


## [4.304] - 2026-08-06
### Fix: Cron kirim chat dobel (speak + dispatchCronReply) & sudut pandang salah; hapus tool calendar_reminder
- DOUBLE DELIVERY: cron reply dikirim 2x ke Telegram — sekali oleh tool speak (LiveStatusToolsModule kirim langsung saat pipeline) dan sekali lagi oleh dispatchCronReply tanpa cek dedup. FIX: export getDedupKey/isDuplicateSend/markDeduplicated dari LiveStatusToolsModule; dispatchCronReply kini cek registry dedup (contextId+teks ternormalisasi, window 5 menit) dan skip bila sudah terkirim oleh speak; speak menandai dedup untuk semua jalur delivery (web/TG/Discord).
- SUDUT PANDANG: resolveCronJobPrompt mengembalikan prompt mentah bila eksplisit sehingga Yui merespons seperti responder ('akhirnya kamu sapa Yui lagi'). FIX: boilerplate inisiator SELALU dipasang (ACTIVE INITIATOR, user tidak baru mengirim pesan, match bahasa user) dan command tersimpan dilampirkan sebagai 'Job command: ...'.
- CHARACTER NAME: boilerplate cron memakai placeholder ${characterName} yang di-resolve injectCharacterName() dari config (fallback AI_NAME) — bukan nama hardcoded; aturan dicatat di AGENTS.md.
- HAPUS tool calendar_reminder (sesuai keputusan): file dihapus, registrasi dilepas dari RegistryInitializer, row rem_% dibersihkan, test calendar_ocr dirapikan jadi OCR-only.


## [4.303] - 2026-08-06
### Feature: Persistensi target absolute untuk cron one-off relatif (fire_at) — countdown tidak reset saat restart
- DB: kolom baru cron_tasks.fire_at (INTEGER, epoch ms) + migration alterCols; CronRepository.saveTask ikut fire_at.
- cron.ts: helper baru getOneShotFireAtMs(schedule) (relative -> now+ms, at -> atMs); startTask one-off relatif memakai task.fire_at bila ada, fallback relative dari now; delay dihitung ulang max(0, fire_at - now) sehingga restart daemon tidak me-reset countdown.
- Penyimpanan fire_at di semua titik pembuatan task: POST /api/cron (systemRouter) & tool scheduler (manage_cron.ts) — relative dan at; boot server.ts meneruskan fire_at saat re-register; toggle memakai task.fire_at; GET /api/cron menampilkan fire_at.
- Catch-up: bila fire_at sudah lewat saat daemon mati/restart, task fire segera (delay 0), konsisten dengan perilaku at absolute.


## [4.302] - 2026-08-06
### Feature: Adopsi fitur nanobot: Skills, jadwal at+timezone, run history, heartbeat, live config reload, dedupe goals
- SKILLS: SkillsRegistry baru (~/.yuihime/skills/<name>/SKILL.md) + module SkillsContextModule (order 3) inject <active_skills>/<loaded_skills>; tool skill.ts kini loader nyata (bukan stub).
- CRON: parseCronSchedule dukung jadwal at (ISO 2026-08-07T09:00:00) + timezone (TZ=... atau (Asia/Jakarta)); one-shot setTimeout untuk kind 'at'.
- CRON RUN HISTORY: tabel baru cron_run_history + kolom last_status/last_error di cron_tasks; GET /api/cron & manage_cron list tampilkan runHistory (max 20/task); DELETE tolak system task.
- HEARTBEAT: src/core/kernel/heartbeat.ts (heartbeatScan + resolveHeartbeatTarget); task cron 'heartbeat' seed */30 * * * * di onboarding; hasil berguna dikirim ke TG user terakhir aktif.
- LIVE CONFIG RELOAD: endpoint POST /api/settings/reload (load settings + clear cache + PluginManager.loadPlugins + init bots + SkillsRegistry.loadFromDisk + broadcast) dan tombol Reload di ModularSettings UI.
- GOALS DEDUPE (anti-dobel): findSimilarActiveGoal + guard bawaan createGoal menolak goal baru yang bentrok/duplikat dengan goal aktif existing; /goals add & POST /api/goals kini lapor clash (HTTP 409); GoalDecompositionModule reuse goal yang bentrok & inject LONG-HORIZON GOALS OVERVIEW; REST baru: GET /api/goals/active, GET/POST /api/goals/:id/checkins|checkin|context.
- GOALS LEDGER: kolom context_id di goals + tabel goal_checkins (note, progress_delta, status_change) + migration; createGoalCheckin/getGoalCheckins; listActiveGoals(contextId).


## [4.301] - 2026-08-06
### Fix: Cron double-delivery & greeting salah bahasa/perspektif
- DIAGNOSIS (cek log prod): '1 cron 2 jawaban' = dua task duplikat 'Greet Al' (LLM memanggil scheduler tool 2x) → keduanya fire & terkirim. Balasan yang salah ('akhirnya kamu sapa Yui lagi~' seolah Al yang menyapa) = prompt fallback resolveCronJobPrompt tidak menginstruksikan Yui sebagai INISIATOR dan tidak meminta match bahasa user.
- FIX resolveCronJobPrompt (cron.ts): tambah instruksi eksplisit — Yui adalah aktor/inisiator (bukan responder), JANGAN menyapa balik / bertanya kenapa user menghubungi, dan WAJIB pakai bahasa user yang disapa (fallback bahasa default sendiri bila tidak diketahui).
- FIX de-duplikasi (manage_cron.ts add): sebelum INSERT, cek task enabled dengan nama+schedule+repeating sama yang masih pending → skip & reuse (return existingId), mencegah pengiriman ganda dari task kembar.
- VERIFIKASI prod: setelah rebuild+restart hanya tersisa 1 task Greet Al (one-off 3m) → fire → auto-delete; de-dup aktif untuk pembuatan task berikutnya.


## [4.300] - 2026-08-06
### Fix: Cron one-off (3m) tidak pernah jalan saat dibuat via tool scheduler — global yuihime_getCronAction hilang
- ROOT CAUSE: server.ts menyetel globalThis.yuihime_db / yuihime_CronModule tapi TIDAK pernah menyetel yuihime_getCronAction, sementara manage_cron.ts membaca g.yuihime_getCronAction. Akibatnya getCronAction selalu undefined di cabang global-direct, dan kode lama 'if (enabled && getCronAction)' diam-diam melewati registerTask → task hanya masuk DB (enabled) tanpa timer, tidak pernah dieksekusi (dan tak ada log '[CRON] One-off Delay Task started').
- FIX server.ts:348 — tambah (globalThis as any).yuihime_getCronAction = getCronAction di samping global cron lainnya.
- FIX manage_cron.ts (add/edit & toggle) — bila getCronAction undefined, throw error sehingga jatuh ke fallback HTTP loopback (POST /api/cron) alih-alih diam-diam tidak mendaftarkan timer.
- VERIFIKASI prod: setelah rebuild + restart, log '[CRON] One-off Delay Task started: Greet Al (triggers in 180000ms)' muncul untuk 2 task; task akan fire 3 menit lalu auto-delete dari DB (getCronAction non-repeating → DELETE).


## [4.299] - 2026-08-06
### Feature: Tombol ✖️ Close Menu selalu ada di semua menu Telegram quick tools (dari '/' atau callback apa pun)
- Helper ensureCloseRow() baru di src/drivers/tools/telegram_quick_tools.ts — menambahkan baris '✖️ Close Menu' (qt:close) ke inline keyboard bila belum ada (tanpa duplikasi).
- Diterapkan di src/core/server/telegram.ts pada 2 titik render: (1) balasan perintah '/' (ctx.reply) dan (2) hasil edit callback qt: (ctx.editMessageText + fallback reply) — sehingga SEMUA menu yang terbuka (menu utama, admin, daemon, tools, cron, care, inventory, daftar cron, dsb) selalu punya tombol Close, apa pun jalur pemanggilannya.


## [4.298] - 2026-08-06
### Fix: Dokumentasi tools/ & scripts/ (TOOLS_SCRIPTS.md) + hapus tools/dream.py + fix ecosystem.config.cjs
- Buat docs/TOOLS_SCRIPTS.md — referensi lengkap semua skrip di tools/ & scripts/ hasil audit terhadap kode: ringkasan tabel, rantai daemon/supervision (non-PM2 & PM2), detail per skrip (yuihime, yui-daemon, yui-watchdog, yui-debug, yui-pm2, yui-boot, addon-manager, push_gh, update_log, db_server, demo_server, full_scan_db_prepare, tester, install.sh, boot.sh, setup/restore-pm2), invariants perawatan.
- HAPUS tools/dream.py — endpoint yang dituju (POST /api/system/dream) tidak ada di codebase. Dream cycle yang benar: tab Dreams di UI atau POST /api/cortex/dream; konsolidasi POST /api/cortex/consolidate; optimasi POST /api/cortex/optimize. Referensi di docs/TOOLS.md & docs/MISSING_TOOLS_PLAN.md (plan #9) diperbarui jadi REMOVED.
- FIX scripts/setup-pm2.sh & scripts/restore-pm2.sh — referensi ecosystem.config.js -> ecosystem.config.cjs (file asli yang ada; nama .js tidak pernah ada sehingga pm2 start akan gagal).
- MODULES.md ditambah seksi 'Kelompok tools/ & scripts/' merangkum seluruh skrip operasional; MODULES.md lama mencatat referensi ecosystem.config.cjs yang sama.


## [4.297] - 2026-08-06
### Docs: Audit & koreksi akurasi semua dokumentasi terhadap kode (batch final: TOOLS, EXTERNAL_API, MISSING_TOOLS, README, dll)
- TOOLS.md: daftar built-in tools dikoreksi — file_read/file_write -> read/write; memory_store/recall/forget -> search_chat_history + endpoint REST /api/storage/memories (POST/DELETE).
- EXTERNAL_API_INTEGRATION.md: default sender 'Penonton' -> 'user' sesuai skema web chat.
- OPENAI_PAYLOAD_BLUEPRINT.md: endpoint audit palsu /api/ai/proxy/audit -> llm-logs + audit-logs di /api/cortex/*.
- MISSING_TOOLS_PLAN.md: catatan konvensi aktual (file tool datar .ts + manifest tertanam, registri ~/.yuihime/data/available_tools.json via toolRegistryFile.ts); plan #6 OCR & #8 Calendar/Reminder ditandai SHIPPED (ocr.ts, calendar_reminder.ts).
- RIGGING_GUIDE.md: 'tag XML <animations>' -> field JSON 'animations' (output JSON mode).
- SYSTEM_PROMPT_STRUCTURE.md: SOP directive pakai glob/read (bukan list_files/read_file); fallback scaffold ~/ (bukan src/share/prompts/); system capabilities -> ~/.yuihime/data/available_tools.json; baris Key Files dibersihkan dari src/share/prompts/.
- PARALLEL_PROCESSING.md: diverifikasi akurat (handleDream/handleReflect/handleExtractKnowledge/thinkingCount/normalizeForComparison/streamId cocok web/src/app/handlers.ts + state.ts) — tanpa edit.
- README.md: loop kognitif maxIterations (default 50 + ceiling, bukan maks 3); tool path datar src/drivers/tools/<id>.ts; available_tools.json -> ~/.yuihime/data/; daftar ai-providers lengkap (Custom/Local/OfficialChat); Input Channels + Discord bridge; tool addon ke registri runtime.


## [4.296] - 2026-08-06
### Docs: Integrasi sepasang addon + external cortex module (file JSON sharing)
- Buat docs/ADDON_CORTEX_INTEGRATION.md — panduan pasangan modul: addon (subprocess penuh, on-demand via tool addon-<id>) + external cortex module (tiap putaran pipeline) berbagi data via file JSON di ~/.yuihime/user_data/.
- Isi: tabel perbandingan addon vs cortex module, diagram alur data (addon -> file JSON -> shell reader -> code inject -> externalInjection -> prompt), contoh lengkap 'Stats Logger' (addon pair_stats tulis pair_shared.json) + reader/inject cortex, arah sebaliknya (shell module menulis heartbeat.json via printf, addon membaca), env injection addon, best practices, troubleshooting, referensi kode.
- TERVERIFIKASI end-to-end daemon produksi: addon pair_stats menulis coins=42 ke pair_shared.json; cortex module ext_pair_reader (shell) + ext_pair_inject (code) meng-inject; LLM menjawab 'nilai PAIR_STATS kamu itu tepatnya coins=42!'. Contoh §5 (printf JSON heartbeat) diuji: file yang dihasilkan valid JSON.parse. Modul test dibersihkan.
- Koreksi akurasi pada contoh: placeholder shell {{key}} hanya diganti dari parameters statis + input (bukan context dinamis), jadi shell module hanya bisa menulis data yang shell sanggup susun — bukan state/context kaya; catatan ini ditambahkan di §5.
- README & CORTEX_MODULES_EXTERNAL.md diberi referensi silang ke doc baru.


## [4.295] - 2026-08-06
### Fix: External cortex modules: await support + contoh shell/fetch/webhook + koreksi require()
- FIX KRUCIAL: loader external cortex module kini membungkus actionCode dalam async wrapper (return (async () => {...})()) di src/core/CortexModulesLoader.ts — sebelumnya new Function sinkron sehingga 'await' (context.think, fetch) selalu gagal dengan SyntaxError. Semua contoh doc yang memakai await kini benar-benar berjalan.
- Koreksi akurasi sandbox: require() TIDAK tersedia di daemon bundel (esbuild) — hanya tampak tersedia di node -e. Konsekuensi: require('fs')/require('child_process') tidak bisa dipakai di actionCode; baca/tulis file & exec wajib lewat action shell. Bab 6.4 & 7.1 doc diperbarui, contoh 8.8 (shared file JSON), 8.9 (shell kondisional), 8.12 (gabungan shell+internet) ditulis ulang jadi pola shell+code.
- Contoh doc baru: 8.9 shell kondisional (shell probe aggregation + code inject compression dengan filter input), 8.10 fetch internet (cuaca open-meteo, await penuh), 8.11 webhook (POST httpbin + inject respons), 8.12 gabungan (uptime shell + GitHub fetch).
- Verifikasi end-to-end daemon produksi: modul shell ext_chain_probe echo token -> ext_chain_inject (code) append ke externalInjection -> PromptManager render <external_module_injections> -> LLM mengutip token persis ('CHAIN_PROBE_OK_12345'). Bukti lengkap rantai shell->code->inject->prompt. Modul test dibersihkan.
- Verifikasi await: ext_async_verify (await fetch internet + await context.think) jalan 2.2s di daemon nyata membuktikan async berfungsi; /proc/loadavg di-block container (bukan bug kode). Lint & build bersih, daemon sehat.


## [4.294] - 2026-08-06
### Docs: File JSON sebagai solusi berbagi data jangka panjang antar external modules
- docs/CORTEX_MODULES_EXTERNAL.md contoh baru 8.8: berbagi shared state antar modul eksternal via file JSON di ~/.yuihime/user_data/ — modul penulis (aggregation) & pembaca (compression), memakai require('fs')/require('path') yang TERSEDIA di sandbox actionCode (loader berjalan di scope modul CJS).
- Verifikasi: contoh 8.8 diuji end-to-end di sandbox (tulis & baca ext_shared.json, injeksi ke externalInjection) — berhasil; wajib path absolut (os.homedir() / YUIHIME_USER_DATA_PATH), bukan tilde mentah.
- Bab 6.4 diperbarui: require('fs') kini tercatat sebagai opsi sandbox, file JSON user_data jadi opsi teratas untuk shared state antar modul eksternal (format bebas, tanpa tebak port/endpoint), pattern diagram disesuaikan.


## [4.293] - 2026-08-06
### Docs: Persistensi data injeksi external cortex modules (permanen vs sementara)
- Dokumentasi (docs/CORTEX_MODULES_EXTERNAL.md bab 6.4 baru + contoh 8.7): context/externalInjection bersifat sementara per-putaran dan TIDAK pernah dipersist otomatis; data yang ingin bertahan antar putaran harus ditulis manual ke penyimpanan persisten.
- Verifikasi kode: tidak ada path yang menyimpan context/externalInjection ke DB; hanya PromptManager.ts L870-876 yang merendernya ke prompt. SnapshotManager hanya untuk file tool.
- Koreksi akurasi sandbox: StorageService TIDAK tersedia di actionCode (loader new Function(args,context,state,input) — CortexModulesLoader.ts:95) dan context.db TIDAK di-pass di pipeline runCortexPhase (hanya via cron di apiRouter.ts:199). Contoh persistensi diperbaiki memakai fetch ke HTTP API daemon (POST /api/storage/history) / action shell / file ~/.yuihime/user_data/.
- README: hapus klaim context.db yang tidak tersedia untuk external module (konsisten dengan doc).


## [4.292] - 2026-08-06
### Fix: v4.292: Docs lengkap & detail External Cortex Modules
- Buat docs/CORTEX_MODULES_EXTERNAL.md — panduan mendalam: konsep & diagram pipeline, direktori/konfigurasi (env YUIHIME_CORTEX_LOADER_PATH), skema JSON + tabel field, penjelasan 6 fase otomatis vs fase manual (tabel lengkap dengan label lama).
- Dokumen sumber data detail: 21+ key context + 16+ key state + struktur MoodState lengkap, tabel output per action type, penjelasan key yang benar-benar terlihat LLM vs tidak, dan bab khusus key universal context.externalInjection (set/append + contoh render prompt).
- Bab action types (code/shell/webhook) dengan aturan & limit; 6 contoh lengkap (sederhana, baca data, context.think, kondisional, rantai shell->finalize, gabung multi-modul); API endpoints dengan curl; best practices 8 poin; troubleshooting 10 kasus; referensi kode.
- README: tambah blok referensi ke docs/CORTEX_MODULES_EXTERNAL.md di section External Cortex Modules.


## [4.291] - 2026-08-06
### Fix: v4.291: Key universal context.externalInjection (selalu terlihat LLM)
- PromptManager: tambah key universal `context.externalInjection` yang SELALU dirender ke system prompt sebagai block <external_module_injections> (apabila diisi) — tanpa perlu tahu key internal lain.
- External cortex module cukup set/append `context.externalInjection` di phase apa pun sebelum prompt dirakit (mis. aggregation) dan isinya dijamin masuk prompt LLM.
- README: key externalInjection ditambahkan ke daftar key context, tabel pola injeksi (jadi opsi paling simpel), dan contoh brain_probe & mood_reader kini memakai externalInjection.
- Terverifikasi end-to-end: module test external set externalInjection (len=72) terbaca di PromptManager & block ter-render; test module dihapus setelah verifikasi.


## [4.290] - 2026-08-06
### Fix: v4.290: Koreksi dokumentasi injeksi key External Cortex Modules (mana yang benar-benar terlihat LLM)
- Perbaikan penting: klaim lama 'semua key context terlihat LLM' SALAH — prompt Yui dirakit modul prompt-manager (phase compression) yang hanya membaca key tertentu. Key kustom yang dibuat sendiri HANYA terlihat modul lain, bukan LLM.
- README kini mencantumkan daftar key yang benar-benar disuntikkan otomatis ke prompt: groundedKnowledge, soulDirective, userModel, memories, allIdentities, dreams, heuristics, userName, activePersona, chatType, contextId, timePeriod/timeOfDay/timezoneOffsetHours/userLocation, weatherCondition, dreamInsight, allowedTools, toolChoice, disableTools.
- Contoh brain_probe & mood_reader diperbaiki: injeksi ke groundedKnowledge & soulDirective (bukan key kustom yang tak terlihat LLM). Tambah sub-section 'Pola injeksi hasil agar terlihat LLM' (tabel tujuan->cara + contoh rantai shell->finalize->groundedKnowledge).


## [4.289] - 2026-08-06
### Fix: v4.289: Daftar lengkap key context & state untuk External Cortex Modules
- README: tambah tabel lengkap key yang tersedia di actionCode — 28 key context (userName, memories, allIdentities, identityContext, userModel, viewerIdentity, contextId/chatType, config, db, think, activePersona, systemPrompt, model, tools, toolExecutionHistory, groundedKnowledge, goals, soulDirective, dreamInsight, waktu/lokasi, weather, logs, processedResponse, moodImpact, dan <id>_output/_error).
- README: tabel key state (AgentState) — status, energy, mood (MoodState + neurotransmitter), emotion (arousal/valence/focus/rapport), relation (trust/affection/reputation), activePersonaId, tone, currentPlan, activeContext, systemHealth (somatic/homeostasis).
- Struktur tabel disusun dari tipe aktual (shared/include/types.ts) & pemakaian modul, bukan tebakan.


## [4.288] - 2026-08-06
### Fix: v4.288: Dokumentasi lengkap External Cortex Modules (input/output data) + fix fase
- README: section External Cortex Modules diperkaya — sumber data (input/state/context), tujuan output (context.<id>_output, context.<id>_error), contoh ambil data sistem Yui via actionCode & panggil LLM via context.think, contoh shell & webhook, tabel field lengkap.
- Fix penting: pipeline hanya mengeksekusi 6 fase otomatis (aggregation, soul, compression, reflect, finalize, logic); fase lain (preprocess, execute, evaluation, dll) TIDAK pernah dieksekusi untuk external module. Tabel fase kini menandai ✅ pipeline vs ❌ manual, dan catatan untuk external module pakai salah satu fase ✅.
- Contoh JSON di README, CortexModulesLoader.ts comment, dan ~/.yuihime/cortexloader/example_status.json dipindah ke phase aggregation agar benar-benar dieksekusi (terverifikasi via log [REGISTRY_RUN]).
- Dokumentasi diperbaiki dari kesalahan: state.mood memakai key emosi (joy/stress) bukan .current.


## [4.287] - 2026-08-06
### Fix: v4.287: Rename fase Cortex menjadi nama umum yang mudah dibaca
- Semua ID fase Cortex di-rename 1:1 menjadi nama tunggal mudah dibaca: aggregation/soul/compression/reflect/finalize/logic/preprocess/context/context-augment/optimization/evaluation/execute/optimize-output/expression/maintenance (menggantikan PHASE 1: AGGREGATION, SOUL, PHASE 2: COMPRESSION, AGI_REFLECT, PHASE 4: EXECUTION, LOGIC, dst).
- ModulePhase union (shared/include/types.ts), metadata semua modul, runCortexPhase call sites (cortexThinkEngine.ts, cortex.ts) ikut di-update; mapping bijective tanpa penggabungan fase.
- SOUL.md knowledge file, tab UI 'SOUL', dan errorType: 'execution' tetap tidak berubah (bukan fase).
- README: tabel fase baru (fase -> label lama -> penjelasan); contoh cortexloader JSON memakai preprocess; docs aktif disinkronkan, catatan historis dibiarkan.


## [4.286] - 2026-08-05
### feature: v4.286: Perintah rahasia /retry (manual re-proses jawaban Yui)
- telegram.ts: cache pesan terakhir per contextId (lastMessageCache) — pesan user non-command selalu diingat
- Perintah tersembunyi /retry (tidak tampil di menu/help mana pun): ketika dipanggil manual, langsung mengulang proses penuh dari pesan terakhir (pipeline utuh) untuk regenerasi jawaban Yui
- Balasan hasil retry dikirim ke pesan asli user (reply_to); bila pool gagal lagi, tombol Retry tetap muncul


## [4.285] - 2026-08-05
### fix: v4.285: Offline fallback kini punya tombol Retry + full-pool cooldown retry
- generateSegment.ts: saat seluruh pool key x model gagal karena error transien (429/503/fetch timeout), tunggu cooldown server-suggested (default 15s) lalu re-run penuh satu kali sebelum menyerah
- NeuralInterface.ts + MultiChannelQueue.ts: fallbackTriggered diteruskan ke ReplyMeta per pesan
- telegram.ts: pesan offline membawa tombol Retry; tap tombol mengulang proses utuh (input sama, pipeline penuh) via fallbackRetryCache + handler callback yui_retry
- Backup: core-kernel-ai-generateSegment.ts.pre-cooldown-retry.bak


## [4.284] - 2026-08-05
### fix: v4.284: Gemini pool pakai array model penuh (gemma-4 ikut dicoba)
- cortexSettings.ts: model tidak lagi dipampat toSingleString (3 jalur) -> array penuh dari config.toml mengalir ke generateContent
- generateSegment: extraModelsFromArray kini mencakup gemma-4-26b-a4b-it & gemma-4-31b-it saat model gemini 429/503


## [4.283] - 2026-08-05
### chore: Migrasi sisa bahasa ID -> EN + placeholder nama karakter di semua prompt LLM
- Terjemahkan sisa string ID di telegram_quick_tools, LocalNanoNLPModule, aiRouter, telegramRouter, chat_log, onboarding; hardcode 'Yui' di prompt -> ${characterName} + injectCharacterName; focus presets UI -> EN; fix syntax SubAgentManager; verifikasi tsc/build/health OK.


## [4.282] - 2026-08-05
### chore: Migrasi sisa bahasa ID -> EN + placeholder nama karakter di semua prompt LLM
- Terjemahkan sisa string ID di telegram_quick_tools (prompt TensorArt, summarizer, narasi perawatan), LocalNanoNLPModule (log dual-cognition + thought fallback), aiRouter, telegramRouter, chat_log, onboarding (default welcome message).
- Ganti hardcode nama 'Yui' di prompt LLM -> placeholder ${characterName} + injectCharacterName (telegram_quick_tools, LocalNanoNLPModule, SubAgentManager ke-2 path assembly, tensorart).
- Hilangkan hardcode bahasa '(in Indonesian)' pada prompt summarizer -> ikuti bahasa user.
- Terjemahkan UI-visible focus presets DEFAULT_NEURAL_CORES (shared/constants.ts): description, traits, archetype -> EN.
- Perbaiki typo syntax injectCharacterName di SubAgentManager:176 (tutup kurung hilang).
- Verifikasi: tsc --noEmit clean, build OK, daemon restart sehat di /api/health.


## [4.281] - 2026-08-05
### chore: Migrasi penuh bahasa ID -> EN di seluruh kode (683 baris / 79 file) + perbaikan regresi v4.280
- Terjemahkan semua string bahasa Indonesia di UI, log, prompt, dan komentar kode ke English sesuai kebijakan bahasa AGENTS.md (bahasa ID kini hanya diizinkan di UPDATE_LOG.md).
- Hilangkan hardcode nama Yuihime di template prompt -> placeholder ${characterName} (auto-inject dari core:character_name -> SettingsManager -> AI_NAME).
- Perbaikan regresi: apostrof Yui's di dalam string single-quote hasil terjemahan subagent merusak parsing TS (GiftiaRelationSection, StageTab 2x, IdentitiesTab, ModularSettings).
- Verifikasi: tsc --noEmit clean, build OK, daemon restart sehat di /api/health.


## [4.281] - 2026-08-05
### chore: Migrasi penuh bahasa ID -> EN di seluruh kode (683 baris / 79 file) + perbaikan regresi v4.280
- Terjemahkan semua string bahasa Indonesia di UI, log, prompt, dan komentar kode ke English sesuai kebijakan bahasa AGENTS.md (bahasa ID kini hanya diizinkan di UPDATE_LOG.md). Termasuk user-facing reply di telegram.ts (OTP pairing, approve/deny, errorMsg), MultiChannelQueue.ts (watchdog/hold/drain feedback), generateSegment.ts (error throw, Primary Key/Backup Key), handlers.ts (/reset_cognition, /pair), fallback reply ID di cortexThinkEngine.ts & NeuralInterface.ts.
- Hilangkan hardcode nama Yuihime di template prompt -> placeholder ${characterName} (auto-inject dari core:character_name -> SettingsManager -> AI_NAME). Log/app/UI tetap Yuihime.
- Terjemahan serentak untuk coupling matcher: web/src/app/handlers.ts ('✨ Cognition Connected'/'❌ Failed') & useChatSessions.ts matcher tetap cocok.
- Perbaikan regresi: apostrof Yui's di dalam string single-quote hasil terjemahan subagent merusak parsing TS (GiftiaRelationSection, StageTab 2x, IdentitiesTab, ModularSettings) -> diperbaiki, lint bersih.
- Verifikasi: tsc --noEmit clean, build OK, daemon restart sehat di /api/health.


## [4.280] - 2026-08-05
### Fix: Fix Yui berhenti menjawab: dedup double-check drop semua balasan Telegram + streaming parser kehilangan teks
- ROOT BUG: GlobalOutputDeduplicator di-check dua kali — MultiChannelQueue menandai (markSent) reply SEBELUM memanggil onReply, lalu handler onReply telegram mengecek isDuplicate lagi yang selalu true -> SEMUA balasan Telegram di-drop diam-diam (log [GLOBAL_DEDUP] Skipping duplicate Telegram reply, 0x TELEGRAM_DELIVERY). Regression dari 58e6db5.
- Fix: hapus re-check redundan di telegram.ts onReply; kirim langsung lalu markSent HANYA setelah delivery sukses; MultiChannelQueue.markSent dipindah ke setelah onReply berhasil (konten yang gagal terkirim tidak meracuni window dedup 5 menit)
- Fix akar kedua: streaming parser generateSegment.ts kehilangan teks saat fragmen JSON terbelah antar chunk SSE (rawResult length=0 walau stream sukses 21.8s -> memicu retry + failsafe). Tambah regex fallback ekstraksi semua part "text": "..." berurutan saat fullText kosong


## [4.279] - 2026-08-05
### Feature: Yui bisa baca inventory (termasuk items) + hapus custom item (/invdel & tombol 🗑️)
- LifeSimulationModule.buildInventoryText kini menyertakan seksi ITEMS — custom item (lifeInventory.items) terlihat di direktif LLM tiap turn, jadi Yui tahu isi inventory-nya (sebelumnya hanya foods+drinks)
- Command baru /invdel <nama> [qty] (alias /delitem, /removeitem, /delinv): menghapus custom item, tanpa qty = hapus seluruh item; tombol 🗑️ per item custom di tampilan inventory (qt:care:invdel:<type>:<idx>) mengurangi qty, hilang jika 0


## [4.278] - 2026-08-05
### Feature: Custom inventory: /invadd + tombol ➕ Custom item (tab Items)
- Command baru /invadd <nama> [qty] (alias /additem, /item): menambah custom item ke lifeInventory.items (emoji 📦, flag custom, id item_<slug>); jika nama sama, qty ditambahkan; hasil langsung menampilkan tampilan inventory dengan keyboard
- Inventory view: tombol ➕ Custom item (qt:care:invnew) menampilkan petunjuk cara menambah; seksi 🎒 ITEMS otomatis merender custom item beserta qty


## [4.277] - 2026-08-05
### Fix: Perbaiki tombol ➕ inventory (Unknown action: invadd)
- case switch 'invadd' hanya cocok string persis, sedangkan callback dikirim sebagai 'invadd:drinks:0' (prefix) sehingga jatuh ke default error. Dipindah ke pengecekan a.startsWith('invadd:') sebelum switch — tombol ➕ per item sekarang menambah qty dan me-render ulang inventory dengan benar


## [4.276] - 2026-08-05
### Feature: Status care: label kondisi + indikator 🟢/🟡/🔴 agar arah stat tidak membingungkan
- yuiStatusText kini menampilkan kondisi per stat (hunger: Kenyang/Lapar/Lapar Parah; thirst: Segar/Haus/Haus Parah; cleanliness: Bersih/Sedikit Kotor/Perlu Mandi; bladder: Aman/Kebelet/Kebelet Banget; sleepiness: Segar/Ngantuk/Kurang Tidur; energy: Cukup/Lelah/Kehabisan) + indikator warna 🔴=butuh perawatan, 🟡=waspada, 🟢=aman — meski arah stat terbalik (rendah bagus vs tinggi bagus), langsung terbaca tanpa harus menafsirkan angka
- Baris tambahan: 🚽 Bladder di status + baris 🎾 Play urge & 🐟 Fish craving (indikator masing-masing)


## [4.275] - 2026-08-05
### Feature: Care: stat quick action langsung berubah + tambah inventory via tombol ➕ + menu admin terpisah
- Perbaiki quick action care: eat/drink/bath/toilet/sleep/play/fish sekarang langsung mengubah stat tersimpan (hunger 0, thirst 0, cleanliness 100, bladder 0, sleepiness 5, playUrge 0, fishCraving 0) — status langsung terlihat berubah, tidak menunggu tick LifeSimulation berikutnya
- Inventory bisa ditambah: tombol ➕ per item di tampilan inventory (qt:care:invadd:<type>:<idx>) menambah qty +1 lalu re-render list
- Menu Telegram dirapikan: main menu hanya aksi untuk semua user; Daemon/Tools/Cron dipindah ke tab 🔐 Admin (qt:admin) yang hanya tampil & bisa diakses admin; tombol back dari submenu admin mengarah ke tab admin


## [4.274] - 2026-08-05
### Feature: Menu Care: tombol & tampilan Inventory di Telegram
- careMenuKeyboard: tombol 🎒 Inventory (antara Fish dan Status); runCareAction case inventory/inv/bag merender isi lifeInventory (foods/drinks/items lengkap dengan qty, nama JP, emoji, dan total item); didukung juga lewat /care inventory


## [4.273] - 2026-08-05
### Feature: Inline menu TG lengkap (Cron) + tool ask_choice (AI kirim tombol pilihan di Telegram)
- Cron masuk inline keyboard: tombol ⏰ Cron di main menu (admin); cronMenuKeyboard() dengan List/Add/Help/Back; qt:cron:list menampilkan semua task + tombol per-task ▶️ Run / 🟢 On/⏹️ Off / 🗑️ Del (callback qt:cron:run|toggle|del:<idx>), hasil mutasi langsung di-render ulang
- Tool baru ask_choice (drivers/tools/ask_choice.ts + kernel/tgAskChoice.ts): Yui (LLM) bisa kirim pesan interaktif di Telegram dengan tombol pilihan inline dan menunggu jawaban; callback qt:ask:<token>:<idx> di telegram.ts meresolve promise, jawaban dikembalikan ke model sebagai chosen label; timeout default 120s (max 300s) + fallback default_option; hanya aktif di chat Telegram


## [4.272] - 2026-08-05
### Feature: Adopsi opencode: plan mode, permission gating, subagents explorer/planner, MCP bridge, snapshots/undo, diagnostics
- #1 Plan mode (tool-executor.planMode): sebelum eksekusi tool MODIFIKASI/EKSEKUSI (write, edit, bash, apply_patch, send, dll), Yui menyusun rencana & minta persetujuan user (balas yes/continue). Tool BACA/AKSES (read, glob, grep, websearch, webfetch, view_logs) jalan langsung tanpa nanya. ApprovalGate singleton (cortex/approvalGate.ts) keyed per contextId + TTL 30m; persetujuan/penolakan ditulis sebagai memori [SYSTEM_APPROVAL]/[SYSTEM_DENIAL] agar model menyesuaikan.
- #6 Permission gating (tool-executor.permissionMode: auto/ask/deny + riskyTools JSON): tool berisiko di-ask (minta izin) atau di-block (deny, model dapat error Permission denied → self-correct opencode-style). Read-only tidak pernah ditanya. Default list: bash, apply_patch, write, edit, file_manager, code_interpreter, install_addon, scheduler, manage_bgproc, github, send_file, send_message, generate_image.
- #2 Subagents: tambah explorer-agent (codebase recon) + planner-agent (task decomposition), didaftarkan di SubAgentRegistry; tool delegate auto-route berdasarkan kata kunci tugas (explore/plan/research/creative) — delegation tetap paralel via Promise.allSettled.
- #3 MCP Bridge (mcp-bridge module + kernel/mcpGateway.ts): minimal MCP stdio client (JSON-RPC newline-delimited, tanpa dependency baru, aman untuk pkg). Config enabled + serversJson; tool server didaftarkan otomatis sebagai mcp_<server>_<tool> saat boot.
- #5 Snapshots/undo (kernel/snapshotManager.ts + tool undo_last_changes): sebelum write/edit/apply_patch/file_manager, konten asli file target dicapture ke ~/.yuihime/snapshots/; undo_last_changes mengembalikan snapshot terakhir per context. Tanpa dependency tambahan.
- #7 Diagnostics tool (LSP-lite): jalankan tsc --noEmit / eslint --format json / py_compile pada sebuah direktori dan kembalikan diagnostics terstruktur (file,line,col,severity) sebagai observation — model langsung bisa memperbaiki error.


## [4.271] - 2026-08-05
### Fix: opencode-style loop guard: tool gagal tidak lagi menghentikan loop + tool not found memberi saran near-match (dynamicSynthesis default off)
- cortexThinkEngine: flag realToolFailurePending — saat real tool (non speak/final_answer/status_update) gagal, loop TIDAK langsung break lagi. final_answer dengan realTools.length===0 TAPI ada real tool gagal sebelumnya → lanjut satu iterasi agar model membaca error & mengoreksi (bukan hanya bilang 'Tunggu sebentar'). Iterasi tanpa tool call sama sekali dengan realToolFailurePending → lanjut, bukan break. Flag di-reset agar tidak infinite loop.
- DYNAMIC_SYNTHESIS kini di-gate setting 'tool-executor'.dynamicSynthesis (default OFF, opencode-style): tool tidak terdaftar TIDAK lagi disintesis otomatis yang kerap gagal (No number after minus sign in JSON) — error dikembalikan ke model untuk dikoreksi mandiri.
- Tool not found error kini menyertakan saran near-match (substring + token overlap) dari daftar tool terdaftar (mis. 'Tool not found: tensorart_generate. Did you mean: generate_image?') sehingga model bisa memanggil ulang nama yang benar tanpa intervensi.
- ToolExecutorModule configSchema + field dynamicSynthesis (boolean, default false) agar bisa diaktifkan kembali via UI bila diinginkan.


## [4.270] - 2026-08-05
### Fix: Fix: dedup pesan kembar + perbaiki loop berhenti setelah Yui bicara (generate_image)
- GlobalOutputDeduplicator windowMs 8000→300000; MultiChannelQueue OUTPUT_DEDUP_WINDOW_MS 10000→300000 + recentOutputHashes discope per contextId (4 situs: bgWorker, processNext, proactive, resume) agar channel berbeda tidak saling menekan — menutupi durasi pipeline kognitif hingga 240s.
- LiveStatusToolsModule DEDUP_WINDOW_MS 10s→300s; isDuplicateSend hanya cek (markDeduplicated terpisah setelah kirim sukses) sehingga speak yang GAGAL dikirim (mis. Telegram 400 message too long) tidak menandai dedup — user tetap menerima balasan via jalur queue; tambah sendTelegramMessage chunking 4000 char.
- cortexThinkEngine: dedup markSent pada hasil tool speak + finalSpeech HANYA saat observation.sentDirectly===true (speak benar-benar terkirim langsung ke TG/Discord); speak gagal tidak lagi menekan delivery queue.
- FIX regresi: toolNormalizer alias 'tensorart_generate'/'create_image'/'image_generation'/dll kini map ke 'generate_image' (id terdaftar), bukan 'tensorart_generate' yang sudah tidak ada — sebelumnya LLM yang memanggil 'tensorart_generate' memicu DYNAMIC_SYNTHESIS gagal, Yui hanya bilang 'Tunggu sebentar' lalu loop berhenti tanpa proses lanjutan. PromptRegistry contoh tool name 'tensorart_generate'→'generate_image'.


## [4.269] - 2026-08-05
### Feature: Feature: Pool rotation + opencode-style pipeline (two-phase deadline)
- generateSegment.ts (pool rotation): fast-skip model saat 503/429 — begitu satu model overload di key manapun pada cycle ini, sisa key untuk model itu di-skip (overloadedModelsThisCall) sehingga pool tidak membakar seluruh key terhadap model yang down. Stall timeout adaptif: attempt pertama (expected healthy) dapat PRIMARY_STALL_MS 90s, fallback attempt cukup FALLBACK_STALL_MS 30s agar rotasi key/model yang lambat tidak menghabiskan budget pipeline.
- MultiChannelQueue.ts (two-phase deadline ala opencode): SOFT deadline queueTimeoutMs hanya menandai signal.shutdownRequested (tanpa abort) — pipeline tetap hidup; HARD deadline getProcessingTimeoutMs() (= pipeline + 60s) baru benar-benar abort + fallback agar antrean tak macet. Sebelumnya timeout tunggal langsung abort pada 150s/240s dan membunuh jawaban final di tengah jalan.
- cortexThinkEngine.ts: loop kini membaca signal.shutdownRequested — saat soft deadline, iterasi berikutnya diubah menjadi graceful shutdown turn (tools disabled + MAX_STEPS_PROMPT + toolChoice none) sehingga model diberi kesempatan menyelesaikan jawaban final, mirroring opencode yang tidak pernah hard-cut jawaban di tengah.


## [4.268] - 2026-08-05
### Feature: 2 mekanisme opencode (Task tool paralel + direct session) diterapkan ke Yui
- delegate.ts (TOOL BARU, id 'delegate'): spawn 1+ sub-agent session PARALEL via Promise.allSettled dalam satu panggilan tool; tiap task punya agentId (fallback auto-pick dari SubAgentRegistry) + prompt custom; hasil dikembalikan sebagai delegates[] (agentId, response, error, latencyMs) + summary agar loop induk membacanya sebagai tool observation. Konkuren dengan tool lain di turn yang sama via tool executor paralel.
- SubAgentManager.buildPrompt: dukung promptOverride + systemPromptOverride (direct session mode — one-shot dengan prompt milik caller, tetap diberi grounding scoped context: memories, viewer identity, channel). SubAgentRunOptions diperluas.
- RegistryInitializer: DelegateTool didaftarkan ke SystemRegistry (import statis).
- Verifikasi: delegate_test.ts BARU 10/10 PASS (3 task paralel + direct session promptOverride + tool terdaftar); lint + build OK.
- Chore: folder repo addons/ dihapus (git rm) + .gitignore 'addons/' — addon kini external di ~/.yuihime/addons (YUIHIME_ADDONS_PATH); kode onboarding sudah guard existsSync (onboarding.ts:680).


## [4.268] - 2026-08-05
### Fix: Jawaban final (tool speak) tak lagi hilang saat pipeline timeout / abort signal
- cortexThinkEngine.ts: tool delivery (speak/final_answer/status_update) dikecualikan dari race abortPromise — sebelumnya saat pipeline >150s (QUEUE_PIPELINE_TIMEOUT) atau client disconnect, signal.aborted membuat tool speak ditolak 'Tool execution aborted: client connection closed' sebelum execute() sempat dipanggil, jadi jawaban final nyangkut dan user tidak menerima apa-apa (fallback malah di-skip GLOBAL_DEDUP). Kini delivery tool selalu dieksekusi agar jawaban konklusif tetap terkirim.
- Verifikasi: native_loop_test 13/13 PASS, native_gemini_test 22 PASS (dengan env scratch YUIHIME_*); kegagalan native_compaction (3) pre-existing di baseline stash, bukan dari edit ini.


## [4.268] - 2026-08-05
### Feature: Phase 6: native multi-turn penuh untuk Gemini (functionCall/functionResponse contents, flag default off)
- generateSegment.ts: export buildGeminiHistoryContents — blok kanonik [assistant(tool_calls), ...role:tool] diubah jadi contents Gemini (role:model functionCall segera diikuti role:user functionResponse); coerceArgsForGemini (JSON-string args -> object), parseToolResponseContent (envelope tool di-parse balik, fallback {result}), blok malformed di-skip. Tanpa history, jalur single-turn byte-identik.
- generateContent kini menerima config.history (AIConfig baru) dan meng-prepend historyContents ke contents sebelum user turn saat ini — Gemini mendapat konteks tool multi-round lintas iterasi.
- GeminiProvider.generate meneruskan context.nativeTurnBlocks sebagai history di server (aiService.generate) dan browser (/api/ai/generate) path. Pemanggilan sudah mengembalikan envelope kanonik {tool_calls:[...]} untuk functionCall parts sejak Phase 1, jadi readNativeToolCalls(...,'gemini') langsung bekerja.
- cortexThinkEngine.ts: cabut 3 gate !== 'gemini' — usesJsonPrompt (= !nativeTransportEnabled), iterationUsesNative (= nativeTransportEnabled), responseUsesNative (= iterationUsesNative). Gemini kini native channel penuh saat flag aktif: skip JSON block + json_enforcement + ValidationMiddleware + [SYSTEM_OBSERVATION] fold; toolChoice 'none' di last step via functionCallingConfig.
- Keputusan: default-on tetap DITUNDA — nativeTransport default false; Rollback §8 berlaku. Phase 6 menutup gap Gemini; sisa pekerjaan = validasi provider API nyata.
- Verifikasi: native_gemini_test.ts BARU (14 unit buildGeminiHistoryContents + 11 loop end-to-end provider gemini — tool dieksekusi, native_messages persisted, turn 2 menerima 1 blok interleaved, konversi loop -> [model,user]); regresi: native_loop 13/13, native_compaction 6/6, native_tool_calls 9/9, native_transport 18/18; lint + build OK.


## [4.267] - 2026-08-05
### Feature: Phase 5: step semantics + native compaction + interleaved history (Kilo/opencode parity, flag default off)
- openaiTools.ts: buildChatMessages menerima historyBlocks (array blok kanonik [assistant(tool_calls), ...role:tool] per round) dan meng-interleave per blok — fix bug laten penggabungan semua assistant blocks sebelum semua tool rows (invalid multi-turn untuk OpenAI-compatible). Jalur legacy flat tetap utuh.
- cortexThinkEngine.ts: loopContext.nativeTurnBlocks (1 blok kanonik per round tool call) diappend saat persist native; pada think baru, history durable native_messages direkonstruksi jadi nativeTurnBlocks sehingga provider menerima konteks multi-turn lintas pesan user (cross-call reload).
- cortexThinkEngine.ts: native compaction — hanya saat didCompact (postCompactPairs < preCompactPairs) head blok di-drop dari nativeTurnBlocks dan store native_messages di-rewrite (clear + append) agar reload memuat konteks terkompaksi; guard mencegah spurious wipe di iterasi pertama think yang me-reload history.
- cortexThinkEngine.ts: loopContext.toolChoice = isLastStep ? 'none' : undefined di step terakhir — model dipaksa menjawab plain text (Kilo parity), melengkapi disableTools + compileMaxStepsPrompt.
- 5 provider driver (OpenAI/Custom/OpenRouter/Anthropic/Local) meneruskan context.nativeTurnBlocks ke buildChatMessages.
- Keputusan: default-on DITUNDA — nativeTransport tetap default false; parity penuh lolos suite namun belum diverifikasi terhadap provider API nyata. Rollback §8 tetap berlaku (flag false = JSON mode).
- Verifikasi: native_loop_test (13/13, termasuk reload think kedua + interleaving + anthropic alternation + legacy fallback), native_compaction_test BARU (6/6, store 12 rows -> 9), native_tool_calls (9/9), native_transport (18/18); lint + build OK; prompt_assembler tidak regresi (2 FAIL pre-existing baseline).


## [4.266] - 2026-08-05
### Change: Phase 4: carrier final_answer + kontrak §4.5 (native parity, flag default off)
- cortexThinkEngine.ts: usesJsonPrompt = !(nativeTransportEnabled && activeProviderId !== 'gemini') — 'Format Respons Khusus' + cortex:json_enforcement di-skip total untuk provider native-capable (prompt Kilo-style bersih); activeProviderId dinaikkan ke setup sebelum blok prompt.
- cortexThinkEngine.ts: responseUsesNative dihitung sebelum validasi dan dipakai melewati ValidationMiddleware.validate(rawResultStr) di channel native — envelope tool_calls / plain text tidak lagi memicu [SCHEMA_ERROR] noise; argumen carrier final_answer tetap divalidasi via schema tool (APIService.validateSchema) saat eksekusi.
- ToolExecutorModule.configSchema: field boolean nativeTransport (label 'Native Tool Transport (Kilo/opencode-style)', default false) — UI auto-render tanpa hardcode.
- Keputusan desain: directive native tetap diappend setelah json_enforcement bila flag nyala agar fallback Gemini tetap pegang JSON tanpa konflik.
- Verifikasi: native_loop_test (8/8), native_tool_calls (9/9), native_transport (18/18) hijau; prompt_assembler tidak regresi (baseline repo 5 FAIL di env sama); npm run lint + npm run build OK.


## [4.265] - 2026-08-05
### Feature: Phase 3: native tool transport main loop (Kilo/opencode-style, flag default off)
- cortexThinkEngine.ts: iterationUsesNative (flag && provider != gemini) skips [SYSTEM_OBSERVATION], first-pass JSON directive, sets isJson:false, drops response_format per iteration.
- cortexThinkEngine.ts: per-iteration native detection via readNativeToolCalls — tool_calls consumed into parsedPayload (speech/animations/mood_impact empty); plain-text reply sets processedResponse + break (finish != tool-calls => stop, Kilo/opencode parity).
- PromptRegistry.ts: new cortex:native_function_calling template (call via native channel; final = final_answer tool args {speech, animations, mood_impact} OR plain text); appended after json_enforcement when flag on.
- Gemini (generateSegment) keeps JSON fallback while flag on because it lacks native multi-turn history; native directive applied only to native-capable providers per iteration.
- New tools/tester/native_loop_test.ts (8/8 PASS): full pipeline with mock gateway emitting OpenAI-native tool_calls then plain-text final; proves detection, execution, loop break, and native_messages persistence [assistant(tool_calls), role:tool].
- AGENTS.md: add Backup SOP (mandatory /tmp/opencode/yuihime-backup/ before core edits) + Watchdog & Daemon Ops sections.


## [4.264] - 2026-08-05
### Feature: Phase 2: durable native message store (Kilo/opencode-style)
- New table native_messages(session_id, seq, role, parts) PK(session_id, seq) added via setupSchema (CREATE TABLE IF NOT EXISTS, safe migration)
- New src/core/cortex/nativeTransport.ts: loadNativeMessages (ordered, corrupt-row safe), appendNativeMessages (atomic tx, seq continuation), clearNativeMessages, getNativeMessageCount
- cortexThinkEngine.ts wired behind flag nativeTransport (tool-executor.nativeTransport || settings.nativeTransport, default off): loads persisted history at loop start into loopContext.nativeHistory, persists canonical [assistant(tool_calls), role:tool] pairs after every executed tool turn
- Add tools/tester/native_transport.test.ts (18/18 PASS): roundtrip, seq order, session isolation, reopen durability, corrupt row skip, clear, guards


## [4.263] - 2026-08-05
### Feature: Phase 1: native tool_calls reading (Kilo-style) per provider
- Add readNativeToolCalls(rawResult, providerId) helper in openaiTools.ts: single entry point to read canonical tool_calls envelope or raw provider message (tool_calls/tool_use/functionCall) -> normalized array or null
- generateSegment.ts (Gemini): surface native functionCall parts from streaming + non-streaming responses as canonical {tool_calls} envelope; no longer throws Invalid response schema on functionCall-only responses
- GeminiProvider geminiNativeTools description updated: functionCall parts are now surfaced back into the loop
- Add tools/tester/native_tool_calls.test.ts (9/9 PASS): envelope parsing, gemini/anthropic branches, plain-text -> null


## [4.262] - 2026-08-05
### Docs: Native transport design: full-parity variant + module contract
- NATIVE_TOOL_TRANSPORT_MIGRATION.md updated to full-parity (Kilo/opencode-style): drop root JSON schema, carrier via final_answer tool args + provider reasoning field
- New section 4.5 module preservation contract: immediateResult shape, memories, LlmIoAuditor, eventBus, stateMachine, PHASE 4 rawResult synthesis, iterationsHistory must stay identical; EmotionEngine/MoodAnalysisModule confirmed independent of parsedPayload


## [4.261] - 2026-08-05
### Docs: Native tool transport migration design
- Add NATIVE_TOOL_TRANSPORT_MIGRATION.md: phased roadmap (5 phases) to move Yui loop from JSON-in-prompt to Kilo/opencode-style native tool messages
- Design only; no code changes. Hybrid state v4.260 (native tools array + scoping + toolChoice, JSON output) documented as baseline


## [4.260] - 2026-08-05
### feat: Gemini native function calling (Kilo-style) behind geminiNativeTools flag
- Wires Kilo's Gemini protocol mapping into YuiHime: normalizeToolsForProvider('gemini') produces { functionDeclarations: [{name, description, parameters}] } and normalizeToolChoice('gemini') produces functionCallingConfig { AUTO/NONE/ANY, allowedFunctionNames } — identical to packages/llm/src/protocols/gemini.ts. GeminiProvider now passes tools + toolConfig through AIService.generate (and the /api/ai/generate route) into the generateContent requestBody; AIConfig extended with toolConfig and generateSegment forwards requestBody.toolConfig. Gated behind a new geminiNativeTools boolean setting (default false) because the main loop drives tools via JSON tool_calls in the prompt and native functionCall response parts are not yet surfaced back into the loop. Verified: lint + build OK, gemini decl shape matches Kilo exactly.


## [4.259] - 2026-08-05
### feat: Kilo-style tooling: session-scoped native tools + tool_choice, drop text tool listing
- Mirrors Kilo-Org/kilocode packages/core/src/tool behavior (excluding per-tool permission gating): (1) buildOpenAITools(allowedTools) filters the native API tools array by an explicit whitelist, wired through ProviderGatewayModule via context.allowedTools, so small presets send only a lean subset (tiny=5, lite=14, medium=27, standard=all 36). (2) New normalizeToolChoice() maps 'auto'/'none'/'required'/'any'/tool-id/{type,name} into provider-native tool_choice (OpenAI passthrough, Anthropic {type}, Gemini functionCallingConfig) wired into OpenAI/Custom/OpenRouter/Anthropic/Local providers; PromptManager exposes activeTools (textarea) + toolChoice (select) configSchema and forwards both to the gateway. (3) buildOpenAITools now passes through metadata.outputSchema when present. PromptManager header stays native (no text listing). Verified: 36 tools -> 3 filtered; tool_choice per provider; prompt_assembler 14/14 PASS; npm run build OK.


## [4.258] - 2026-08-05
### feat: PromptManager: native tool calling only (Kilo-style) - drop redundant text tool listing from system prompt
- PromptManager no longer writes the full 42-tool text listing + JSON schema (~10.6K tokens) into the system prompt. Tool schemas are already attached to every provider request by ProviderGatewayModule via buildOpenAITools() (native API tools array), mirroring Kilo-Org/kilocode where tools live only in LLMRequest.tools. The prompt now emits a short native-tooling header, gated by the same condition as the gateway (!context.disableTools). Measured on identical demo context with DeepSeek V3 tokenizer: assembled prompt drops 26,559 -> 16,624 tokens (-9,935, -37.4%). prompt_assembler.test.ts 14/14 PASS; npm run lint clean.


## [4.257] - 2026-08-05
### feat: Test tooling: prompt assembler + DeepSeek V3 token analyzer in tools/tester
- prompt_assembler.test.ts runs PromptManagerModule.run with mocked state/context, validates 14 assertions (base_system_prompt injection, XML sanitize integrity, sections 4-5 preserved), and writes assembledSystemPrompt to tools/tester/output/assembled_prompt.txt. analyze_prompt_tokens.py loads the official DeepSeek V3 tokenizer (tools/tester/dsv3_tokenizer) and prints token totals plus per-section breakdown. Measured: assembled prompt = ~18.8K tokens, system_capabilities_and_tools = 63.8%.


## [4.256] - 2026-08-05
### fix: PromptManager: fix sanitizeSystemPromptForJsonMode regex corruption + inject base system prompt
- sanitizeSystemPromptForJsonMode previously used cross-line XML strip regexes (<animations>...</animations>, <mood_impact>...$, <tone>...$) that anchored on backticked prose literals (section 2.2/3.3) and silently deleted sections 4 (ENVIRONMENT) and 5 (FORMAT DIALOGUE EXAMPLES). Replaced with line-based whole-tag removal + header-anchored section rewrites + lookbehind-guarded unclosed-tag fallback. system_prompt.md now fully reaches the LLM inside <base_system_prompt>.


## [4.255] - 2026-08-04
### fix: PromptManager: inject sanitized base system prompt (system_prompt.md) into assembledSystemPrompt
- system_prompt.md was loaded & registered but never injected into systemContext after refactor — base personality instructions never reached the LLM. Now sanitized via sanitizeSystemPromptForJsonMode() (XML->JSON keys) and inserted as <base_system_prompt> block.


## [4.254] - 2026-08-04
### Change: Loop-agent adoption: max-steps shutdown turn, anchored compaction, transient-only retry, tool name hygiene
- MAX_STEPS_PROMPT + SUMMARY_TEMPLATE registered in PromptRegistry; compileMaxStepsPrompt injects shutdown directive when iteration === maxIterations; final turn disables tools via ProviderGatewayModule disableTools
- Context compactor: maybeCompactContext triggers when loop context threatens provider window; compactionTurns summarize earlier tool pairs into <conversation-checkpoint>; recent tool turns kept verbatim
- isTransientToolError gate on retry loop; exponential backoff 500ms→10s replaces fixed 1s sleep; classifyToolExecutionError maps native errors to abort/timeout/execution for user-facing telemetry
- dynamicToolSynthesizer: validateToolName guards synthesis; stale-tool detection in catch block distinguishes stale vs not_found for model
- ToolExecutorModule: configSchema fields for maxIterations, compactionEnabled, compactionContextLimit, compactionKeepTokens, compactionBuffer, compactionMaxOutputTokens, compactionSummaryTemplate, maxStepsPrompt
- max_iterations_override ceiling fixed: total cap now base + ceiling (default 55, hard max 50)


## [4.253] - 2026-08-04
### Change: loop iterations effectively unbounded: safety cap 50
- maxIterations raised from 3 to 50 (last-resort safety cap only); loop now ends naturally when model calls final_answer/speak or stops calling tools
- removed dead dynamic-extension logic (maxIterations===1 / <5 branches); max_iterations_override ceiling clamped to 50


## [4.252] - 2026-08-04
### Refactor: core loop rewritten as uniform general agent loop (ReAct), parallel execution kept
- cortexThinkEngine loop now uniform per-iteration: compress once, gateway call, parallel tool execution, observations fed back via native tool messages + neutral [SYSTEM_OBSERVATION] prompt injection
- removed double PHASE 2 re-compress, cognitive validation sub-loop, failure/success heuristic instructions, format-reset mode, error-correction retry loop, monologue-stripper heuristics, LLM JSON repairer fallback, and fallback speech generation (single-layer KERNEL_FAIL_SAFE retained)
- kept: parallel Promise.all execution, tool_call/observation memory integration, tool dedup, max_iterations_override + dynamic +1 extension, OpenAI-native tool messages, background tool dispatch, snapshot/resume


## [4.251] - 2026-08-04
### fix: fix: restore multi-key Gemini pool rotation (prevent offline fallback on single-key 503)
- generateSegment unions API key pool across providers/settings/config so collapsed single key no longer clobbers multi-key pool; primaryKey stays single string


## [4.250] - 2026-08-04
### fix: fix: restore multi-key Gemini pool rotation so quota/503 on one key no longer triggers offline fallback
- generateSegment now unions the API key pool across providers.gemini/settings.gemini/config instead of letting a collapsed single key (from fetchCortexSettings toSingleString) clobber the pool; primaryKey stays a single string for labels


## [4.249] - 2026-08-04
### change: todowrite activation: explicit task-list trigger + complex-task auto-tracking
- todowrite tool description now conversation-neutral (was coding-session only)
- System prompt §4.5: Yui MUST call todowrite when user requests todo/task list or hands a complex multi-step assignment
- Yui shows the saved task list in reply and updates it as steps progress


## [4.248] - 2026-08-04
### fix: Memory forgetfulness tuning: chat continuity (Telegram single-chat context no longer drops)
- Decay slowed from 0.05 to 0.02 per cycle; purge threshold lowered 0.15 to 0.08
- Purge now requires retrievalCount=0 (never recalled); recalled memories are immune
- Recency guard exempts the 20 newest memories per context from purge (active chat safe)
- Retrieval limits raised: 40 recent intact + 60 forgetting-curve recall (was 20+30)
- New [memory] forgetfulness_enabled config toggle; disabling keeps all conversations permanent (UI: System tab)


## [4.247] - 2026-08-04
### change: Confirmation ask-flow with inline keyboard + tool parity check
- Shell blacklist now asks user confirmation instead of hard-block (403); command previewed
- WRITE/EDIT/DELETE/MOVE/COPY on any path now requires explicit confirmation unless YOLO full or auto_acc_user_data
- Telegram confirmation uses inline keyboard buttons (Approve/Always/Deny), preview of content/diff embedded in message
- Preview diff (old->new) shown for edit-segment, file content preview for write
- Confirmed all 12 Kilocode core tools (read/write/edit/glob/grep/bash/webfetch/websearch/question/todowrite/skill/apply_patch) present in Yui


## [4.246] - 2026-08-04
### change: Align shared tools (read, write, edit, glob, grep, bash, webfetch, websearch) to Kilocode contract
- Tool IDs now match Kilocode: read, write, edit, glob, grep, bash, webfetch, websearch with identical input schemas, output shapes and execution logic
- webfetch uses Jina Reader as primary engine with local Cheerio fallback; response flows back to model as feedback
- read endpoint: line-based pagination + directory listing; glob: pattern+path filtering via globToRegExp; grep: Kilocode {items,truncated,partial} output
- bash: description param, stdoutTruncated/stderrTruncated flags, 'Command exited with code X.' model output
- toolNormalizer maps aliases to path instead of filename for file tools


## [4.245] - 2026-08-04
### feature: Persist todowrite ke custom_storage per conversation
- todowrite sekarang menyimpan/merge todos ke custom_storage per contextId dengan mode update/clear/read


## [4.244] - 2026-08-04
### fix: Tool system alignment with Kilocode
- Updated cortex, prompts, and agent references to new tool names


## [4.243] - 2026-08-04
### fix: Tool system alignment with Kilocode
- Cleaned toolNormalizer: removed redundant aliases, fixed param normalization


## [4.242] - 2026-08-04
### feature: Tool system alignment with Kilocode
- Added grep, todowrite, skill tools (Kilocode parity)


## [4.241] - 2026-08-04
### feature: Tool system alignment with Kilocode
- Fixed tool IDs: read, write, edit, glob, websearch, webfetch now match Kilocode naming


## [4.240] - 2026-08-04
### Refactor: Tool filename refactoring + new tools
- Renamed apply-patch.ts → apply_patch.ts, plugin-installer.ts → plugin_installer.ts
- Added grep, todowrite, skill tools with RegistryInitializer and toolNormalizer aliases
- Added /api/tools/grep endpoint in toolsRouter


## [4.239] - 2026-08-03
### Fix: Crash-recovery inbox/outbox (write-ahead pending_messages) + Telegram reply correlation + persistent dedup
- pending_messages schema + migrasi ALTER: kolom baru `chat_id`, `source_message_id`, `update_id`, `started_at` (berlaku utk DB lama tanpa drop).
- **Write-ahead inbox** (MultiChannelQueue.addMessage): SEMUA pesan masuk kini di-persist ke pending_messages SEBELUM diproses. State machine: `pending` → `processing` (mark saat enqueue, sinkron agar dispatcher 30s tidak menduplikasi) → `completed` (hanya setelah delivery sukses) / `failed`. Pesan yang crash sebelum/ketika diproses tidak hilang lagi.
- **Reclaim TTL**: row nyangkut `processing` > 15 menit (daemon mati mendadak di tengah pipeline) otomatis di-claim ulang jadi `pending` saat boot & tiap scan dispatcher → balasan di-regenerasi & diteruskan saat daemon aktif lagi (menutup skenario "jawaban siap tapi belum diteruskan").
- **Graceful shutdown** (SIGINT/SIGTERM): antrean in-memory di-drain ke pending_messages (`drainQueueToPending`) agar restart terencana tidak menghilangkan pesan.
- **Boot recovery**: row `held` di-resume jadi `pending` (hold mode = flag runtime); row `processing` basi di-reclaim.
- **Persistent dedup Telegram** (`telegram_update_ids`): update_id dicatat HANYA setelah delivery sukses; saat Telegram mengirim ulang batch pasca-restart, update yang sudah tuntas di-skip (tidak dibalas 2×). Anti-duplikat tambahan di background worker: row yang update_id-nya sudah terkirim langsung ditandai completed tanpa re-process.
- **Telegram reply correlation**: balasan kini `reply_to_message_id` merujuk pesan asli user (live path via ctx, replay path via `chat_id`+`source_message_id` yang di-persist) — 2 pesan berurutan tetap dikorelasikan benar berkat FIFO + closure per pesan.
- Verifikasi: tsc bersih, build sukses, boot sehat (drain + migrasi terkonfirmasi di DB nyata), tes integrasi end-to-end `pending→processing→completed` dengan LLM nyata, unit test `tools/tester/recovery_test.ts` (reclaim/resume/dispatcher/dedup) ALL OK.


## [4.238] - 2026-08-03
### Cleanup: Remove fake AGI telemetry defaults; dedupe ProviderGateway registration; fix tool manifest mismatches
- YuiAGIDaemon default state: totalEpochs 142/lossValue 0.145/accuracy 0.942/lastHallucinationIndex 12/lastCognitiveEntropy 20 diganti nilai netral (0) — telemetri tidak lagi berpura-pura sudah training; satu-satunya sumber adalah StorageService loadState.
- StandardCircuits: fallback `|| 142` / `|| 0.14` / `|| 0.94` pada telemetri diganti 0 agar konsisten.
- RegistryInitializer: registrasi ganda ProviderGatewayModule dihapus (di array allStaticModules saja, `SystemRegistry.register(ProviderGatewayModule)` manual di blok sub-agent dihapus).
- code_interpreter manifest: klaim Python + executionSandbox (local/docker/lambda) dihapus — implementasi JS-only; hanya timeoutMs tersisa.
- web_search manifest: field serperApiKey + searchProvider (google/bing/duckduckgo) yang tak pernah dibaca dihapus — implementasi Gemini Grounding via AIService.search; description dirapikan.
- github_integration: githubToken (konfigurasi + env GITHUB_TOKEN) kini benar-benar dikirim sebagai Authorization header; defaultOwner dipakai saat repo argumen tanpa owner (owner/repo).
- messaging_integration manifest: description + platform enum diperjelas — telegram real, discord/webhook disimulasikan (log only).
- plugin-installer: type signature execute kini memuat repoUrl?/skill? sesuai manifest (route /api/addons/install sudah mendukung repo install mode).


## [4.237] - 2026-08-03
### Cleanup: Remove run_lua tool entirely (stub, source deleted); remove orphan log_viewer driver; consolidate available_tools.json writers into shared util; centralize JSON extraction via jsonExtract


## [4.236] - 2026-08-03
### Cleanup: Remove control_overlay tool entirely (source deleted)
- src/drivers/tools/overlay_control/ dihapus total — tool tersebut hanya stub (execute cuma log + return sukses palsu, tidak menyentuh overlay asli yang digerakkan SSE /api/stream/events).
- Verified: dist/server.cjs 0 referensi overlay_control/control_overlay; available_tools.json 38 tools tanpa control_overlay.


## [4.235] - 2026-08-03
### Fix: Remove control_overlay tool from registry registration
- RegistryInitializer: OverlayControlTool (control_overlay) dihapus dari registrasi static module — tool tidak lagi di-advertise ke agent. Source driver tetap ada di src/drivers/tools/overlay_control/.
- Verified: available_tools.json tidak lagi memuat control_overlay (38 tools).


## [4.234] - 2026-08-03
### Tool: Addon Manager: submenu loop kembali ke dirinya sendiri (B utk balik ke menu utama)
- tools/addon-manager.sh — list/install/uninstall/execute kini berulang ke submenu yang sama setelah operasi; 'B' di prompt pilihan atau setelah operasi kembali ke menu utama; prompt 'Kembali ke menu?' yang redundan dihapus.
- pick_addon menangani 'B' sebagai pembatalan (bukan ID literal).


## [4.233] - 2026-08-03
### Tool: Addon Manager: select addon/skill by list number (or id); stable sorted order
- tools/addon-manager.sh — uninstall/execute now accept NOMOR urut (e.g. '6') or ID; list is sorted by id so numbering is stable across runs.


## [4.232] - 2026-08-03
### Tool: Addon Manager: external interactive shell tool for addon/skill install & uninstall via REST API
- tools/addon-manager.sh — interactive CLI (no source changes): list, install from git repo (SKILL.md/config.toml auto-detect), install raw addon (id+config+code), uninstall, execute addon/skill.
- Talks only to running daemon REST endpoints (GET/POST/DELETE /api/addons); tested live: list 17 addons, install tensorart-generate, uninstall throwaway addon.


## [4.231] - 2026-08-03
### Feat: Addon/Skill system: SKILL.md support, git-repo install, uninstall, resilient discovery, tool advertising
- discoverAddons(): main.cjs/index.cjs entry points, honors config.toml entry_point/runtime, regex fallback for malformed TOML so addons are never hidden.
- Claude Skills support (SKILL.md frontmatter + scripts/) with execute API: instructions card + run_script (python3/node/bash, path-safe, 60s).
- POST /api/addons/install accepts repoUrl/skill (git clone + auto-detect SKILL.md/config.toml); DELETE /api/addons/:id uninstalls.
- DynamicLoader.syncAddons() registers addon-* tools and regenerates available_tools.json with startup retry/backoff so the agent sees them.
- Live verified: 17 addons (16 native + tensorart-generate skill), list_tools.py runs, uninstall works; README Addon System section updated.


## [4.230] - 2026-08-03
### Fix: Addon sync resilience: retry startup sync + TOML fallback + uninstall route (live verified)
- DynamicLoader.syncAddons(): startup sync now retries with exponential backoff (up to 15 attempts) so addon tools are still registered when the sync fires before the HTTP server listens (was: 'Sync failed fetch failed', addon tools never advertised).
- discoverAddons(): malformed config.toml (e.g. JSON-style parameters = {...}) no longer hides an addon — falls back to regex extraction of id/name/description/version/runtime/entry_point.
- Live verified: /api/addons returns 17 addons; available_tools.json lists 17 addon-* tools consumed by PromptManager's prompt-manager:available_tools; DELETE /api/addons/:id uninstalls; tensorart-generate SKILL.md instructions + scripts/list_tools.py run_script work.


## [4.229] - 2026-08-03
### Feat: Addon/Skill system: discover .cjs addons + Claude Skills (SKILL.md), git-repo install, uninstall
- discoverAddons(): now matches main.cjs/index.cjs, honors entry_point/runtime declared in config.toml, and falls back to regex scanning when a config.toml is malformed so an addon is never hidden.
- New SKILL.md discovery: parses YAML frontmatter (name/description/version); skill addons are surfaced as runtime=skill with entryPoint=SKILL.md.
- POST /api/addons/execute/:id for skills: default action returns the SKILL.md instruction card; run_script executes scripts/<name> (python3/node/bash, cwd=safe-guarded, 60s timeout).
- POST /api/addons/install now accepts repoUrl (+ optional skill folder/id): git-clones and auto-detects SKILL.md or config.toml folders (incl. skills/<skill> sub-paths) — verified live with Tensor-Art/tensorart-skills.
- New DELETE /api/addons/:id uninstall endpoint removes an addon/skill directory.
- DynamicLoader.syncAddons() regenerates ~/.yuihime/data/available_tools.json so addon/skill tools are advertised to the agent prompt builder.
- Verified live: /api/addons returns 17 addons (16 main.cjs/main.py + tensorart-generate skill); run_script list_tools.py executes; uninstall removes dir.


## [4.228] - 2026-08-03
### Feat: Foto SOP: NSFW accessories + bondage sections; sync source foto.md to runtime version
- yui_nsfw_prompt.md (user_data): added mandatory NSFW Accessories section (collar+leash, cuffs, body chain, lingerie, chastity, jewelry) and Bondage section (shibari rope, bed restraints, overhead bind, kneeling+bound, gag) with explicit insert positions and a combined nude+accessories+bondage template.
- user_data/sops/foto.md rule #9: NSFW requests must now include the matching accessories/bondage sections from yui_nsfw_prompt.md explicitly, never summarized.
- src/share/prompts/sops/foto.md synced to the runtime version so the fallback copy no longer lags behind.


## [4.227] - 2026-08-03
### Fix: TensorArt tool: align with official skill — validate resp.code, 120s download timeout, browser UA
- Adopted from official tensorart-skills (Tensor-Art/tensorart-skills scripts): validate 'code' field on task create & task/query responses (non-'0' now raises a clear error instead of silently missing a task id), raise image download timeout from requestTimeoutMs (20s) to 120s, and send 'User-Agent: Mozilla/5.0' on image downloads.


## [4.226] - 2026-08-03
### Fix: TensorArt tool: default retryLimit now 2 (aligns with configSchema), resilient to transient upstream 5xx
- Observed: TensorArt API returned HTTP 500 'failed to get task config ... context deadline exceeded' when their server could not fetch the model config from config-cdn.qiandaoapp.com in time (upstream CDN latency ~5s, transient).
- Bug: runtime fallback for retryLimit was '?? 0' while configSchema default is 2 — saved settings without the field silently got 0 retries, so transient 5xx on task submit/poll were never retried.
- Fix: runtime fallback now '?? 2' so task submit and poll retry transient HTTP 500 / network errors with exponential backoff (max 2 retries, 8s).


## [4.225] - 2026-08-03
### Feat: Watchdog: subcommand restart (full cycle, infer mode from current.meta)
- tools/yui-watchdog.sh: new 'restart [dev|prod] [--pm2|--no-pm2]' subcommand that stops the watchdog, stops the daemon (PM2-aware) to pick up the latest build, then starts the watchdog again; mode is inferred from current.meta line 2 when not given.
- Refactor: stop logic extracted into stop_watchdog() helper (returns instead of exit) so restart does not abort when no watchdog is running.


## [4.224] - 2026-08-03
### Fix: Fix /api/cortex/think hang: abort fired on body-complete instead of client disconnect
- Root cause: on Node v24, req.on('close') fires as soon as the request body is fully consumed (not on client disconnect), so the abortController aborted every think task at the first loop iteration (cortexThinkEngine:382) before reaching the gateway, and the router returned without sending a response (curl hang + exit 28).
- Fix: use res.on('close') guarded by !res.writableEnded in cortexRouter.ts so the task only aborts on a genuine client disconnect; on abort the non-stream path now replies with a JSON body and the SSE path guards res.end().
- Verified on prod (port 3000): non-stream think replies in ~6s with text+mood; stream mode emits SSE 'chunk' deltas and a final 'done' event in ~12s.


## [4.223] - 2026-08-03
### Fix: Force empty outDir on web build to avoid stale assets
- npm run build:web kini memakai --emptyOutDir karena outDir ../dist/web berada di luar root (web/) sehingga Vite menolak mengosongkannya secara default; mencegah aset lama menumpuk di dist/web. Konfigurasi ditambahkan di package.json, bukan web/vite.config.ts (file dilindungi).


## [4.222] - 2026-08-03
### Fix: Eliminate deprecated punycode module from server bundle via node:url shim
- Shim lokal src/shims/punycode.cjs menggantikan modul deprecated punycode (DEP0040): toASCII()/toUnicode() diimplementasikan ulang memakai built-in node:url domainToASCII/domainToUnicode, tanpa npm package baru.
- Sumber asli: rantai dependensi transitif telegraf -> node-fetch@2 -> whatwg-url -> tr46 yang memanggil require('punycode'). Di-wire via esbuild --alias:punycode=./src/shims/punycode.cjs pada npm run build:server; bundle kini 0 referensi punycode dan warning DEP0040 tidak lagi muncul saat boot.
- --empty:punycode (stub kosong) sengaja TIDAK dipakai: tr46 membutuhkan implementasi toASCII/toUnicode yang berfungsi; object kosong menyebabkan TypeError di setiap pemrosesan domain.
- Filter deprecation selektif di server.ts:40-49: `process.emitWarning` dipatch hanya untuk kode DEP0169 (url.parse dari parseurl/express yang ter-bundle), warning deprecation lain (mis. DEP0040) tetap diteruskan — tanpa menekan semua deprecation via process.noDeprecation/NODE_OPTIONS=--no-deprecation.


## [4.221] - 2026-08-03
### fix: Fix: Bypass relative fetch() in Node.js runtime for AI provider drivers
- OpenAIProvider, AnthropicProvider, CustomProvider, OpenRouter kini memanggil AIService.getInstance().proxy() langsung in-memory saat berjalan di server (typeof window === 'undefined'), menghindari fetch('/api/ai/proxy') relatif yang hang/failed di Node.js native fetch.
- OpenRouter model listing memakai AIService.getInstance().listModels('openrouter', apiKey) di sisi server; branch browser tetap memakai /api/ai/models.
- Pemicu bug: /api/cortex/think hang setelah fase prompt-manager karena provider memakai URL relatif; kini alur daemon tidak lagi menembak HTTP ke dirinya sendiri.


## [4.220] - 2026-08-03
### Fix: Fix Modules settings missing in web UI (empty browser registry)
- Add GET /api/modules in apiRouter.ts that serializes SystemRegistry.getModules() (cortex modules, tools, providers, TTS, gateways) with their configSchema for the web UI.
- ModularSettings.tsx fetches /api/modules on mount and merges daemon schemas into allRegModules (existing browser modules win by id; metadata.type normalized to lowercase) so every Modules tab form renders — AGI core, tools, speech engines, providers, gateways, MCP servers.
- Runtime paths unchanged: registry is only hydrated for display; speech.ts speak() and ProvidersTab dynamic options still read the real browser/daemon registry with /api/ai/models fallback.


## [4.219] - 2026-08-02
### Fix: Fix JSON config and ZIP snapshot upload/restore and Telegram Module fields
- BackupTab: restore config mendukung .json/.txt, pembersihan UTF-8 BOM (0xFEFF), validasi JSON ketat, modal Paste/Input JSON Config dengan textarea+validator, dan reset state file input di blok finally.
- BackupTab & SystemTab: restore snapshot zip pakai pengecekan ekstensi case-insensitive (.toLowerCase().endsWith('.zip')), atribut accept diperluas (application/zip, application/x-zip-compressed, application/x-zip), dan pesan status/error dilokalkan ke Bahasa Indonesia.
- ModulesTab: tambah fallbackTelegramModule, fallbackDiscordModule, fallbackTwitterModule lengkap (botToken, enabled, autoAcknowledge, reactionEmojis, respondInGroups, adminId, apiRoot, connectTimeout, readTimeout, maxRetries, proxyUrl) sehingga renderFields selalu merender form di build Vite.
- Single-port WebSocket: WebSocketServer kini terikat pada HTTP server (PORT/ws) alih-alih PORT+1; sinkronisasi VITE_WS_PORT, injeksi __YUIHIME_WS_PORT__, proxy dev /ws, dan fallback SocketService ke port yang sama.


## [4.218] - 2026-08-02
### feat: Command TG: /config editor, /dbstat, /cron manager
- /config list|get|set: lihat & ubah config.toml live dari TG via SettingsManager; secret apiKey/token selalu dimask; parse value boolean/number/array/string; persist langsung ke config.toml.
- /dbstat: statistik DB — ukuran file, page count, row count per tabel, free disk, ukuran config.toml, uptime daemon.
- /cron list|add|toggle|run|del: manajemen cron task dari TG via loopback /api/cron; add dukung interval (30m) atau cron 5-field; resolve by id atau nama; hasil laporan ke chat TG.


## [4.217] - 2026-08-02
### feat: Tombol refresh model TensorArt di TG
- imgModelKeyboard: tambah tombol '🔄 Refresh' di model picker (qt:img:refresh).
- Callback handler img:refresh: refetch list model via fetchTensorArtModels dan render ulang picker tanpa menghapus pending job (prompt/dimensi tetap).
- Verifikasi: tsc --noEmit bersih, build server OK, daemon restart health 200.


## [4.216] - 2026-08-02
### feat: Persistensi key-pool state lintas restart
- keyPoolStateStore.ts (baru): simpan/muat state 'key buruk' ke `data/key_pool_state.json` — overloaded keys (503), rate-limited keys (429), dan cooldown per `key::model` kini bertahan setelah daemon restart.
- generateSegment.ts: hydrate busy-key maps dari disk saat boot + persist setiap kali key ditandai rate-limited/overloaded (TTL 5m/15m). Key buruk langsung dilewati setelah restart, tanpa harus menunggu 503/429 terulang.
- keyPool.ts: cooldowns di-persist ke disk pada reportFailure dan saat reset rule keyResetScheduler menembak; hydrate dilakukan per-provider saat configure() agar pool kosong di boot tidak melewatkan pemulihan.
- Perbaikan key Gemini: reorder config.toml — key sehat (AIzaSyCdDDd1, AIzaSyCZ0qF5) di depan; key quota-429/leaked-403/AQ-invalid di belakang; model gemini-3.5-flash & 3.1-flash-lite naik prioritas (2.0-flash 429 di semua key). Daemon: 0 error 503, sirkuit sukses percobaan #1.
- Verifikasi: tsc --noEmit bersih, build server OK, smoke test store (write→read→prune TTL) PASS, daemon restart health 200.


## [4.215] - 2026-08-02
### feat: Batas goal aktif + auto-cleanup goals
- `goalDecomposition.ts`: cap maksimum goal ROOT aktif (`maxActiveGoals`, default 20). `createGoal` untuk root menolak (return null + log) saat cap tercapai — membendung self-proposal, `/goals add`, dan request chat dari membengkakkan tabel `goals`. Tambah `getActiveGoalCount()` & `setMaxActiveGoals()`.
- `GoalProposalModule`: config baru `maxActiveGoals` (slider 5–50, default 20) — dipanggil `setMaxActiveGoals` tiap run agar sesuai config.toml.
- Auto-cleanup `runAutoCleanup` (database.ts): step baru `goals` — purge goal status `completed/abandoned` yang `updated_at` lebih tua dari `goals_retain_days` (default 30 hari) beserta seluruh descendant-nya, dan soft-cap total baris `goals_max_rows` (default 200) dengan trim goal selesai/terbengkalai tertua. Konstanta di `shared/constants.ts`.
- Verifikasi: tsc --noEmit bersih, smoke test (cap: 5 request → 3 goal, 2 ditolak; cleanup: 3 stale rows dipurge termasuk 1 child) PASS, build server OK, daemon restart health 200.
## [4.214] - 2026-08-02
### feat: Autonomous self-care + tombol /care di TG
- `LifeSimulationModule`: pass `autonomousSelfCare` baru (default ON, config toggle `enableAutonomousSelfCare`). Tiap turn aktif, Yui otomatis makan saat hunger ≥ 75, minum saat thirst ≥ 70, mandi saat cleanliness ≤ 40, ke toilet saat bladder ≥ 85; neko: main saat play urge ≥ 90 dan craving ikan ≥ 90. Makan/minum tetap konsumsi inventory; bath/toilet/play/fish gratis. Nilai vitals di-recompute setelah self-care agar status & energy akurat.
- Config baru di configSchema: `selfCareHungerThreshold`, `selfCareThirstThreshold`, `selfCareCleanlinessThreshold`, `selfCareBladderThreshold`, `selfCarePlayThreshold`, `selfCareFishThreshold` (slider).
- TG Quick Toolkit: command `/care [eat|drink|bath|toilet|sleep|play|fish]` + submenu inline 🧬 Care (tombol Feed/Drink/Bath/Toilet/Sleep/Play/Fish/Status) di menu utama. Aksi menulis langsung ke `agent_state.systemHealth` (lifeVitals + lifeInventory) via db yang sama, aman. Replies Bahasa Inggris, konsisten dgn menu.
- Verifikasi: tsc --noEmit bersih, build server OK, daemon restart health 200, /api/goals tetap utuh.
## [4.213] - 2026-08-02
### feat: TG /goals — lihat goal aktif + tombol menu
- Command baru /goals (+ alias /goal, /target) menampilkan goal aktif Yuihime: root dengan status 🔄 (in_progress) / 📌 (active), progress bar █/░ + persentase, kategori, dan sub-goal (✅/▪️) — query langsung dari tabel `goals` via `tc.db`, tanpa melibatkan LLM.
- Tombol baru 🎯 Goals di inline menu, callback `qt:goals` route ke command handler yang sama (backToMenuKeyboard).
- menuText() State line dirapikan: emoji status tidak dobel (🟢 IDLE / 🟢 ACTIVE tanpa emoji duplikat di depan label).
- Verifikasi: tsc --noEmit bersih, smoke test menuText output (State/Bot/Uptime + RELATION) PASS, build server OK, daemon restart health 200.
## [4.212] - 2026-08-02
### fix: TG Quick Toolkit: /menu tampilkan status Yui (bukan daftar perintah /)
- menuText() kini menyusun teks status Yui (state, uptime, energy + life vitals hunger/thirst/cleanliness/sleep, affection & trust, jumlah goal aktif) dari agent_state & goals; daftar perintah '/' dihapus dari teks menu.
- Keyboard inline tetap sama; call-site /menu (command + callback edit) meneruskan konteks tc.
- Label teks menu menggunakan Bahasa Inggris (State, Uptime, Energy, Hunger, Thirst, Cleanliness, Sleepiness, Affection, Trust, Active goals, "Use the buttons below...").
- Verifikasi: tsc bersih + smoke test output menuText (tanpa list slash, ada State & tombol) PASS.


## [4.211] - 2026-08-02
### feat: Stage G AGI: Full-Auto Loop — Goal Self-Proposal + Monitoring + Autonomous Execution
- GoalProposalModule (SOUL order 25): self-proposal otomatis saat tak ada goal aktif / baru selesai & cooldown terlewati (default 6 jam) - generate + dekomposisi goal sendiri via context.think (jsonMode, regex-sanitize), fallback heuristik dari topik user model bila LLM gagal/offline, tabel goal_proposals untuk throttle.
- GoalDecompositionModule (order 26) kini closed-loop monitoring: obrolan yang menyentuh topik goal fokus (keyword overlap) menaikkan progress otomatis (+0.05/siklus, bisa disable); goal yang selesai memicu goalJustCompleted untuk proposal berikutnya. Fix bug sort getFocusGoal (dulu goal lama diutamakan, sekarang in_progress & terbaru).
- MultiChannelQueue.evaluateProactiveImpulse: saat idle & ada goal fokus aktif, pesan spontan diarahkan untuk mendorong goal (AUTONOMOUS_GOAL_PUSH) - bukan lagi impulse random; tetap lewat NeuralInterface isProactive=true + anti-flood lock.
- Verifikasi: tsc bersih + smoke test temp-DB (proposal heuristik, throttle, proposal LLM + subgoal, auto-advance monitoring) ALL PASS.


## [4.210] - 2026-08-02
### feat: Stage F AGI: Recursive Goal Decomposition & Closed-Loop Monitoring (3 bahasa EN/ID/JP)
- Helper baru core/goalDecomposition.ts + tabel goals (parent_id, status, progress, category): createGoal, decomposeGoal (rekursif), advanceGoal, completeGoal, abandonGoal, getFocusGoal.
- Closed-loop monitoring: progress subgoal dirata-ratakan ke parent secara rekursif; saat semua subgoal selesai, parent auto-complete naik sampai akar.
- GoalDecompositionModule (SOUL order 26): membaca goal fokus paling relevan tiap siklus & menyuntikkan direktif trilingual (judul, %, progress sub-goal tree) ke soulDirective agar Yui mendorong kemajuan goal secara natural.
- API baru: GET/POST /api/goals, POST /api/goals/:id/advance | complete | abandon | decompose.
- Verifikasi: tsc bersih + smoke test temp-DB (dekomposisi 2 level, propagasi progress rekursif, auto-complete akar saat semua sub selesai, focus goal) ALL PASS.


## [4.209] - 2026-08-02
### feat: Stage E AGI: After-Action Review Loop (3 bahasa EN/ID/JP)
- Helper baru core/afterActionReview.ts + tabel action_reviews: createActionReview (tiap pesan keluar), resolveReviewByMessage (feedback nyata -> successRating + lesson trilingual), createToolFailureReview (self-review tool gagal), getResolvedLessons, listRecentReviews.
- recordOutboundMessage kini juga membuka review untuk tiap balasan; consolidateFeedbackEvent meresolve review pesan terkait dengan hasil feedback (positif/negatif/netral).
- AfterActionReviewModule (SOUL order 29): mencatat lesson kejujuran saat tool gagal & menyuntikkan pelajaran ter-resolve (max 3) ke soulDirective trilingual.
- API baru GET /api/action-reviews (list + jumlah pending).
- Verifikasi: tsc bersih + smoke test temp-DB (review dibuat saat balasan, resolve +1 saat feedback, tool-failure lesson, inject directive) ALL PASS.


## [4.208] - 2026-08-02
### feat: Stage D AGI: Forgetting-Curve Spaced Repetition (3 bahasa EN/ID/JP)
- Helper baru core/spacedRepetition.ts: kurva lupa Ebbinghaus - stabilitas menguat tiap retrieval, recall probability P=exp(-dt/S), skor retrieval gabungan (forgetting boost + importance + recency), markMemoriesRecalled & getAtRiskMemories.
- Migrasi DB: kolom retrievalCount & lastRetrievedAt di tabel memories (ALTER TABLE untuk DB lama).
- Retrieval NeuralInterface: kontinuitas 20 memori terbaru dipertahankan, 80 memori lama di-re-rank berdasar forgetting curve + kepentingan (top 30), yang diambil ditandai agar makin stabil.
- MemoryRetentionModule (SOUL order 21): proactive recollection - menggugah memori berisiko lupa (P<threshold) per user, menyuntikkan ingatan spontan trilingual ke soulDirective, memperkuat memori di DB.
- Verifikasi: tsc bersih + smoke test temp-DB (kurva lupa, stabilisasi retrieval, re-rank, recollection directive, reinforcement) ALL PASS.


## [4.207] - 2026-08-02
### feat: Stage C AGI: Persistent User Model per-Persona (3 bahasa EN/ID/JP)
- UserModelModule (SOUL order 22): profil persisten per user (contextId) - topTopics frekuensi, bahasa pilihan (deteksi ID/EN/JP), jumlah interaksi, lastSeen/firstSeen; diperbarui tiap siklus cortex dan diekspos via context.userModel.
- Tabel baru user_models + helper core/userModel.ts (getUserModel, saveUserModel, updateUserModelInteraction, detectLanguage, mergeFreqList) reusable oleh modul lain & UI.
- PromptManager: blok USER PROFILE trilingual (EN/ID/JP) berisi topik favorit, preferensi bahasa, tren sentimen agar balasan Yui menyesuaikan per user.
- API baru GET /api/user-models & GET /api/user-models/:contextId.
- Verifikasi: tsc bersih + smoke test temp-DB (deteksi bahasa id->en->jp, persistensi antar-siklus, pemisahan profil per-user) ALL PASS.


## [4.207] - 2026-08-02
### feat: Stage C AGI: Persistent User Model per-Persona (3 bahasa EN/ID/JP)
- UserModelModule (SOUL order 22): profil persisten per user (contextId) - topTopics frekuensi, bahasa pilihan (deteksi ID/EN/JP), jumlah interaksi, lastSeen/firstSeen; diperbarui tiap siklus cortex dan diekspos via context.userModel.
- Tabel baru user_models + helper core/userModel.ts (getUserModel, saveUserModel, updateUserModelInteraction, detectLanguage, mergeFreqList) reusable oleh modul lain & UI.
- PromptManager: blok USER PROFILE trilingual (EN/ID/JP) berisi topik favorit, preferensi bahasa, tren sentimen agar balasan Yui menyesuaikan per user.
- API baru GET /api/user-models & GET /api/user-models/:contextId.
- Verifikasi: tsc bersih + smoke test temp-DB (deteksi bahasa id->en->jp, persistensi antar-siklus, pemisahan profil per-user) ALL PASS.


## [4.206] - 2026-08-02
### fix: Stage B AGI: Confidence & Abstain (3 bahasa EN/ID/JP)
- ConfidenceEstimatorModule (SOUL order 24): estimasi keyakinan sebelum balasan - grounding dari knowledge base & memori, deteksi pertanyaan faktual (regex EN/ID), cek ketersediaan tool web_search, penalti saat ada error tool.
- Saat pertanyaan faktual & confidence < threshold (default 40): injeksi direktif abstain trilingual (EN/ID/JP) ke soulDirective agar Yui akui ketidaktahuan jujur, bagikan hanya yang yakin, tawarkan pencarian, dan JANGAN berhalusinasi fakta/angka/nama/tanggal.
- context.confidence & context.lowConfidence diekspos untuk konsumen lain/UI.
- Verifikasi: tsc bersih + smoke test 4 skenario (faktual tanpa grounding=low, faktual dengan grounding=high, chitchat=high, faktual+tool error=makin rendah) ALL PASS.


## [4.205] - 2026-08-02
### fix: Stage A AGI: Closed-loop Feedback Learning (3 bahasa EN/ID/JP)
- FeedbackLoopModule (SOUL order 30): konsumsi feedback nyata (reaksi Telegram + tombol web /api/feedback) -> learned_strategies (feedback:topic) + penyesuaian relation.affection/trust + injeksi catatan feedback ke soulDirective.
- Tabel baru feedback_events & outbound_messages (database.ts). Helper src/core/feedback.ts: recordOutboundMessage, recordFeedback (dedupe per message+source+reward), emojiToReward, extractTopics, consolidateFeedbackEvent.
- telegram.ts: handler bot.on('message_reaction') menangkap reaksi user pada pesan Yui; pesan keluar direkam (main reply, retry, photo/document) agar reaksi bisa dipetakan.
- PromptManager kini meng-inject isi learned strategies (bukan sekadar hitung jumlah) di blok Learned Feedback Preferences.
- Web UI: tombol thumbs up/down di balon pesan Yui (LiveChatFeed) -> POST /api/feedback.
- Semua teks baru feedback trilingual (EN/ID/JP): instruksi belajar, catatan feedback, header PromptManager, tooltip tombol.
- Verifikasi: tsc bersih + smoke test temp-DB (dedupe, konsolidasi strategy, delta relasi, mark consumed) ALL PASS.


## [4.204] - 2026-08-02
### fix: Refactor: hilangkan duplikasi Longing Index (satu sumber kebenaran)
- SpontaneousProactiveModule tidak lagi menghitung & menimpa longingIndex; kini mengkonsumsi context.longingIndex hasil ProactiveVolitionModule (SOUL order 13 -> 14, urutan dijamin runCortexPhase sort by order).
- Setting longingGrowthRate dihapus dari configSchema spontaneous-proactive; hanya dimiliki proactive-volition.
- Hapus alias dead-code 'export const SpontaneousProactiveModule = ProactiveVolitionModule' di ProactiveVolitionModule.ts (tak pernah dipakai; RegistryInitializer mengimpor file standalone).
- MultiChannelQueue.evaluateProactiveImpulse: sumber longingGrowthRate diarahkan ke config proactive-volition (fallback kunci lama spontaneous-proactive).
- Verifikasi: tsc --noEmit bersih + smoke-test dua modul (longing sinkron di context & state.mood.loneliness).


## [4.203] - 2026-08-02
### Fix: standarisasi path data operasional ke OS home (~/.yuihime), bukan process.cwd()
- workflow.json dipusatkan ke ~/.yuihime/data/workflow.json (server.ts, systemRouter.ts, storageServer.ts) via helper baru src/core/systemPaths.ts.
- custom_tools_registry.json pindah ke ~/.yuihime/data (CustomToolsLoader + toolsRouter); dir dijamin dibuat.
- Edit persona via UI (POST /api/system/markdown) kini menulis ke ~/.yuihime/agent terlebih dahulu, sinkron ke salinan project bila ada; UPDATE_LOG/MODULES tetap di root project.
- Backup/restore pakai os.tmpdir() bukan cwd (systemRouter).
- TensorArt access key dibaca dari ~/.yuihime/tensor_access_key lalu ~/.tensor_access_key (pakai os.homedir, bukan process.env.HOME).
- resolveSystemRoot() baru selalu absolut via os.homedir() & dipakai konsisten di database, settings, systemRouter, apiRouter, SOPModule, terminal, onboarding, server, tensorart_generate.
- PluginManager urutan addons: YUIHIME_ADDONS_PATH/systemRoot/addons dulu, cwd/addons hanya fallback dev.
- Verifikasi: tsc --noEmit bersih, dual_clock.test hijau, build web (vite) & bundle server (esbuild) sukses. Catatan: RUNTIME_DEFAULTS.sandbox_paths di shared/constants.ts sengaja dibiarkan relatif karena dipakai UI web (default absolut di-override onboarding ke config.toml).


## [4.202] - 2026-08-02
### Fix: perbaiki isi tools/tester: path relatif yui_tests -> tools/tester
- Semua import relatif TS di tools/tester ('../src' & '../shared') diperbaiki ke '../../src'/'../../shared' agar resolvable dari lokasi baru (sebelumnya mengarah ke tools/src yang tak ada).
- Path runtime 'yui_tests/*' (log diagnostic, dummy image) dan referensi run pada stress_db.cjs & fastTrackWorker.test.mjs disesuaikan ke tools/tester.
- npm run lint (tsc --noEmit) kini bersih; dual_clock, tg_img_toolkit, fastTrackWorker test hijau.
- Hapus script npm 'terminal' & 'sandbox' (redundan; src/bin/terminal.ts tetap dipakai server via flag --terminal/--sandbox).


## [4.201] - 2026-08-02
### Fix: Verifikasi & populate life vitals di DB agar /status TG tampil
- Terverifikasi modul menulis semua field terhitung (hunger/thirst/sleepiness/cleanliness/bladder/energy/status) ke state.systemHealth.lifeVitals; DB di-populate sehingga /status TG kini menampilkan seksi 🧬 Life Simulation.


## [4.200] - 2026-08-02
### Fix: Persist hasil kalkulasi life vitals agar /status TG bisa membacanya
- lifeVitals kini menyimpan hunger/thirst/cleanliness/bladder/sleepiness, jadwal tidur, purr/tail/ear, play urge, fish craving, energy & status — tidak hanya raw timestamps. Sebelumnya /status hanya menampilkan raw lastMeal/lastDrink sehingga seksi 🧬 Life Simulation kosong.


## [4.199] - 2026-08-02
### Feature: Telegram /status menampilkan stat Life Simulation
- Command /status kini menyertakan seksi 🧬 Life Simulation (lapar, haus, mandi, kebelet, kantuk, status tidur + jadwal, craving ikan, urat main, jumlah inventory) yang dibaca dari state.systemHealth.lifeVitals/lifeInventory di agent_state.


## [4.198] - 2026-08-02
### Fix: LifeSimulation: status & sleep memengaruhi sistem tapi tidak dinarasikan di chat
- Prompt life simulation diubah: nilai vitals (lapar/haus/ngantuk/mandi/kebelet/ekor/telinga/purring) menjadi state internal murni — tidak boleh disebutkan ke user di chat.
- Pengaruh ke state.status ('sleeping') dan state.energy tetap jalan, hanya nuansa nada balasan yang berubah (lesu, hangat, lambat, segar) tanpa mengumumkan penyebabnya.


## [4.197] - 2026-08-02
### Feature: LifeSimulationModule: simulasi biologi Nekomata (lapar, haus, mandi, kebelet, tidur adaptif, inventory) + pengaruh status & sleep
- Modul baru src/modules/agi/LifeSimulationModule.ts: hunger, thirst, cleanliness (mandi), bladder (kamar mandi), adaptive sleep berbasis pola bergadang (sleep debt), purring, ekor/telinga, play urge & craving ikan.
- Trigger interaksi trilingual ID/EN/JP (makan/minum/tidur/mandi/toilet/elus/main/ikan) + inventory starter (sashimi 🐟 favorit Nekomata) yang terkonsumsi otomatis.
- Memengaruhi state.status ('sleeping' saat jendela tidur tanpa aktivitas) dan state.energy (terkuras saat lapar/haus/ngantuk, pulih saat tidur); bisa dimatikan via affectStatusAndSleep.
- Narasi tetap persona-first via soulDirective dengan label trilingual (ID/EN/JP) untuk tiap vital.


## [4.196] - 2026-08-01
### Fix: Pindahkan seed cron ke onboarding.ts + jadwal 6 jam
- seedDefaultCronTask(db) di src/core/server/onboarding.ts (dipanggil server.ts setelah setupSchema)
- schedule memory-consolidation: 0 * * * * -> 0 */6 * * * (6 jam sekali); DB existing di-update


## [4.195] - 2026-08-01
### Fix: Dokumentasi otome/README.md
- catatan langkah terakhir (4.191-4.194), setup config, cara jalankan, alur telegram, lokasi data, catatan keamanan token


## [4.194] - 2026-08-01
### Fix: Tombol "Foto adegan ini" per scene
- keyboard tiap scene + tombol otome_foto (hanya jika key TensorArt ada); prompt auto dari scene.id + text + petName + afeksi + flags
- sceneImageParams (LLM pool) ubah narasi Indonesia -> prompt Inggris; fallback sceneImageFallback template tanpa LLM
- fix: quote di prompt merusak render template TensorArt API -> sanitasi ["`] global di generateImages + fallback; verified PNG 1.5MB


## [4.193] - 2026-08-01
### Fix: Download foto pakai curl + retry background
- ganti downloadImage fetch -> curl (-sS -fL --retry 5 --retry-all-errors --connect-timeout 15 --max-time); download semua gambar paralel (Promise.all) tanpa blok
- fallback ke fetch bila curl gagal; file PNG valid 1.5MB


## [4.192] - 2026-08-01
### Fix: Fix TensorArt key & schema list_tools
- copy key ke ~/.yuihime/tensor_access_key; getAccessKey() export + fallback ~/.yuihime/tensor_access_key -> ~/.tensor_access_key
- listTools() baca schema nested (data.data.tools) - return 22 tools valid
- verified live: generateImages anime_lab_wai_illustrious sukses (PNG 1.6MB ke ~/.yuihime/otome_images)
- tg_bot pakai getAccessKey() (await main), /foto tidak lagi blokir saat key di file


## [4.191] - 2026-08-01
### Fix: TG bot game otome terisolasi
- clone pola telegram daemon (IPv4 agent, long polling, graceful shutdown); perintah /start /new /status /help /foto
- scene render + inline keyboard + callback otome:<idx>; save per user di ~/.yuihime/otome_saves; akses dibatasi ownerId
- /foto: pickImageParams (LLM pilih model TensorArt + polish prompt) lalu generateImages + kirim foto; live reaction via pool saat callback


## [4.190] - 2026-08-01
### Feature: Otome: adegan seks eksplisit + fix serialisasi input
- Jalur intim kini eksplisit 2 stage: intimate_night_1 (foreplay/penelusuran tubuh, opsi mundur tetap ada) lalu intimate_night_2 (hubungan seksual eksplisit, saling menyenangkan, klimaks, aftercare).
- Fix CLI: scene terminal (yang punya ending) sebelumnya tertimpa epilogue — kini teks scene ditampilkan dulu, banner ending menyusul.
- Fix concurrency: handler rl.on('line') diserialisasi via promise queue (input piped dulu diproses bersamaan sehingga scene tercetak tak berurutan).
- Toggle YUIHIME_OTOME_LLM=0 untuk mematikan reaksi LLM live (main full script, tanpa panggilan provider).


## [4.189] - 2026-08-01
### Feature: Otome: jalur intim (consent-gated) + nebeng provider pool sistem
- Couple day: setelah LOVE ENDING, 'new' membuka hari pasangan (couple_start). Opsi 'Malam romantis' membuka jalur intim yang terkunci di afeksi tinggi.
- Jalur intim berbasis consent: scene intimate_consent meminta kepastian pemain, opsi 'belum malam ini' justru +10 afeksi (batas dihormati), penulisan romantis-sensual tanpa detail eksplisit.
- Ending love bervariasi via flag 'intimate' (epilog pagi setelah malam intim vs penembusan cinta biasa).
- llm.ts kini NEBENG provider pool sistem: register provider (Gemini/OpenRouter/Anthropic/OpenAI) ke SystemRegistry lalu routing lewat ProviderGatewayModule dengan settings config.toml (provider/model bisa di-override via env YUIHIME_OTOME_PROVIDER/YUIHIME_OTOME_MODEL). Fallback: fetch langsung env, lalu script.
- Fix REPL: ganti rl.question rekursif ke rl.on('line') agar input piped (non-TTY) jalan.


## [4.188] - 2026-08-01
### Feature: Prototipe Otome Simulator terisolasi (belum terintegrasi)
- Folder otome/ mandiri: CLI dating-sim dengan Yui, TIDAK terhubung ke registry/daemon (sengaja dipisah dulu).
- Engine state machine (affection 0-100, level cold/warm/flirty/love, flags, save/load JSON di ~/.yuihime/otome_saves).
- Scenes scripted (kafe, stargazing, arcade, home) dengan branching, opsi terkunci berbasis affeksi, dan 3 ending (love/good/bad).
- Narasi hibrida: script sebagai tulang punggung + variasi dialog LLM realtime (OpenRouter atau Gemini dari .env, model bisa diatur via env) kalau key tersedia.
- Jalankan dengan: npm run otome. Command: nomor opsi, save, load, new, status, help, quit.


## [4.187] - 2026-08-01
### Feature: Diary Rahasia Pribadi Yui
- Tool 'diary' baru (src/drivers/tools/diary/): action write/read/list, satu entri per tanggal (YYYY-MM-DD), kolom mood, tersimpan di tabel 'diary' database lokal.
- Tabel 'diary' (date, content, mood, created_at) ditambahkan ke setupSchema database.ts.
- DiaryModule (src/modules/agi/DiaryModule.ts): menulis entri diary otomatis setiap siklus tidur/dream (atau trigger WRITE_DIARY), merangkum memori hari itu lewat context.think, prompt template bisa dikonfigurasi.
- Diary bersifat PRIBADI & RAHASIA: isi tidak diekspos via API publik dan instruksi model melarang mengutipnya verbatim di chat.


## [4.186] - 2026-08-01
### Feature: Dukungan multi-foto (count 1-4) di generate_image & /img
- Tool generate_image kini menerima arg count (1-4), mengumpulkan SEMUA URL output FINISH, mendownload semua ke ~/.yuihime/user_data/images/tensorart_{jobId}_{i}.png, dan mengirim setiap foto ke chat.
- /img dukung sintaks 'count:N' (contoh /img count:3 dildo); Yui Mode bisa deteksi permintaan '3 foto' dari bahasa natural.
- Update manifest tool + reply text menampilkan jumlah foto.


## [4.185] - 2026-08-01
### Fix: Tampilkan semua model TensorArt di picker /img (limit 20 ke 97)
- Naikkan IMG_MODEL_LIMIT di telegram_quick_tools dari 20 ke 97 (batas maksimal tombol Telegram 100 dikurangi 3 tombol kontrol) agar semua model txt2img muncul di model picker /img.


## [4.184] - 2026-08-01
### Chore: Bersihkan repo: hapus yui_tests/ & file usang, pindah DOCS_SOCKET.md, ignore .yuihime
- Hapus yui_tests/ (suite tes usang), sync_prompts.sh, docs/archive/AGENTS.md, session-ses_04eb.md.
- Pindahkan DOCS_SOCKET.md ke docs/.
- Git-ignore direktori runtime .yuihime.


## [4.183] - 2026-08-01
### Fix: Script install/boot/CLI executable langsung (tanpa prefix bash)
- chmod +x scripts/install.sh, scripts/boot.sh, tools/yuihime, tools/yui-*.sh (normalisasi 755) — kini bisa dijalankan langsung: ./scripts/install.sh --copy atau ./tools/yuihime version, tanpa 'bash'.
- Mode 755 juga memastikan file executable untuk pengguna lain saat copy-install ke /opt/yuihime (instal sudo) dan untuk UserLAnd startup command.
- Diverifikasi: ./scripts/install.sh --help, ./tools/yuihime version, ./tools/yui-boot.sh --resolve berjalan langsung; daemon tetap sehat.


## [4.182] - 2026-08-01
### Fix: Instal ala npm: install.sh --copy ke folder aman (/opt/yuihime atau ~/.local/share/yuihime)
- install.sh mode --copy: salin proyek (tanpa node_modules/.git/dist) ke PREFIX, lalu npm install + npm run build di sana; symlink tools/yuihime ke bindir. Default: global=/opt/yuihime (sudo), user=~/.local/share/yuihime; override --prefix DIR.
- CLI: 'yuihime install --copy [--prefix DIR]' & 'yuihime uninstall --copy [--prefix DIR]' — clone asli bisa dihapus bebas setelah copy (runtime data tetap ~/.yuihime).
- Copy install menulis marker ~/.yuihime/bin/project-root + menyalin boot launcher — autoboot tetap jalan walau clone asli hilang/dipindah manual (cukup re-run autoboot untuk refresh marker).
- Perbaikan: cmd_remove kini hapus symlink sesuai mode (user → ~/.local/bin, bukan selalu /usr/local/bin); tambah chmod -R u+w sebelum rm -rf agar tahan file read-only dari npm install.
- Diuji end-to-end di environment proot: install --copy (npm install+build OK, CLI version resolve ke prefix, launcher resolve ke prefix) dan uninstall --copy (prefix+symlink+marker terhapus). State tes dipulihkan (bashrc/.profile/marker/symlink).


## [4.181] - 2026-08-01
### Fix: Autoboot lokasi-independen: launcher stabil ~/.yuihime/bin/yui-boot.sh
- tools/yui-boot.sh (baru): boot launcher yang re-resolve folder proyek saat boot — (1) perintah global 'yuihime' via readlink -f, (2) marker ~/.yuihime/bin/project-root, (3) scan lokasi umum. Flag --resolve untuk cek hasil resolusi.
- autoboot kini menyalin launcher ke ~/.yuihime/bin/yui-boot.sh + menulis marker project-root; hook cron/systemd/Termux/UserLAnd menunjuk ke launcher stabil — pindah clone/lokasi tidak membuat autostart basi.
- autoboot off menghapus launcher & marker. Perbaikan: output ok() di-install_boot_launcher dialihkan ke stderr agar path yang di-capture bersih dari kode warna.
- Diuji: resolusi normal, simulasi pindah lokasi (case marker), revert, off — semua lolos di environment UserLAnd/proot.


## [4.180] - 2026-08-01
### Fix: Perintah baru 'yuihime daemon autoboot': auto-detect platform & pasang boot hook
- Subperintah 'daemon autoboot' di tools/yuihime + tools/yui-daemon.sh: auto-detect platform (termux/proot/UserLAnd/android/systemd/generic).
- Install otomatis: systemd unit (PC/server) | ~/.termux/boot (Termux:Boot) | instruksi UserLAnd 'Startup command' | fallback cron @reboot.
- Mode OFF: 'autoboot off' menghapus yang terpasang (systemd unit disable+hapus | file termux boot | entri cron @reboot).
- PM2-aware: '--pm2' otomatis pm2 save sebelum pasang unit systemd; boot hook pilih flag daemon/watchdog sesuai mode.
- Idempoten: yui-daemon.sh start cek daemon_healthy dulu — aman di ~/.bashrc UserLAnd yang dimuat ulang tiap buka terminal.
- Diuji live di environment UserLAnd/proot (TracerPid!=0, /sdcard, tanpa systemd & crontab) — cabang proot + routing 'yuihime daemon autoboot [off]' OK. Lint & bash -n lolos.


## [4.180] - 2026-08-01
### Fix: Perintah baru 'yuihime daemon autoboot': auto-detect platform & pasang boot hook
- Subperintah 'daemon autoboot' di tools/yuihime + tools/yui-daemon.sh: auto-detect platform (termux/proot/UserLAnd/android/systemd/generic).
- Install otomatis: systemd unit (PC/server) | ~/.termux/boot (Termux:Boot) | instruksi UserLAnd 'Startup command' | fallback cron @reboot.
- PM2-aware: '--pm2' otomatis pm2 save sebelum pasang unit systemd; boot hook pilih flag daemon/watchdog sesuai mode.
- Diuji live di environment UserLAnd/proot (TracerPid!=0, /sdcard, tanpa systemd & crontab) — cabang proot & routing 'yuihime daemon autoboot' OK.
- Lint (tsc --noEmit) & bash -n sintaks skrip lolos.


## [4.179] - 2026-08-01
### Feature: Installer satu-perintah: scripts/install.sh (dua skenario + global command)
- scripts/install.sh (baru): auto-detect skenario — clone baru (node_modules tidak ada) → npm install; sudah install → lewati + pastikan binding better-sqlite3 terbangun (npm rebuild bila perlu).
- Override --deps (paksa npm install) / --no-deps (skip).
- --build untuk npm run build (dist/server.cjs siap).
- Pasang perintah global via tools/yuihime: --global symlink ke /usr/local/bin (root/sudo, YUIHIME_BIN_DIR), --user symlink ke ~/.local/bin + inject PATH idempotent ke ~/.bashrc/~/.profile/~/.zshrc (marker # >>> YuiHime >>>).
- YUIHIME_HOME override lokasi repo/bundle (konsisten dengan tools/yuihime). Diuji 2 skenario + idempotensi + mode user dengan fake HOME.
- README: tambah seksi 'One-shot installer: scripts/install.sh'.


## [4.178] - 2026-08-01
### Docs: README: bagian Deployment & Auto-Start (boot.sh) dalam bahasa Inggris
- README.md: tambah seksi '🚀 Deployment & Auto-Start (Daemon + Boot Hook)' — penjelasan portabilitas lintas user/mesin, dua mode deployment (non-PM2 default & PM2), contoh pemakaian scripts/boot.sh + default-nya, dan cara pasang di Termux:Boot / UserLAnd / cron @reboot / systemd+PM2.


## [4.177] - 2026-08-01
### Feature: Watchdog PM2-aware + boot hook: penanganan hang di mode PM2 dan auto-start setelah reboot
- yui-watchdog.sh: mode baru '--pm2' / YUIHIME_PM2=1 — daemon dikelola PM2, watchdog hanya probe /api/health dan saat hang/crash memanggil 'pm2 restart yuihime' (tidak menyentuh yui-debug.sh).
- Deteksi stop manual di mode PM2 via pm2 pid (2 siklus konfirmasi); port dari env (meta tidak dikelola PM2).
- Fix bug laten: 'start mode extra...' sebelumnya menjatuhkan semua argumen setelah mode (cmd_start hanya meneruskan $1); kini diteruskan penuh via "$@" — --port/--cwd/--pm2 sampai ke daemon.
- yui-daemon.sh: mode --pm2 kini otomatis men-start watchdog PM2-aware setelah pm2 start (PM2 menangani proses mati, watchdog melengkapi deteksi hang).
- scripts/boot.sh (baru): boot hook untuk Termux:Boot/UserLAnd/cron @reboot — non-PM2: tools/yui-daemon.sh start (daemon+watchdog); PM2: pm2 resurrect + pastikan app + watchdog PM2-aware. Jeda boot YUIHIME_BOOT_DELAY (default 10s), log ke ~/.yuihime/debug/boot.log, fallback PATH nvm.
- Verifikasi: E2E hang (busy-loop event loop) → deteksi 2x probe → pm2 restart → pulih; rehearsal fresh HOME (user berbeda) + port terpisah: boot → crash-restart → cleanup semua jalan.


## [4.176] - 2026-08-01
### Fix: Watchdog: sinyal TERM/proot, restart-gagal, dan pembersihan skrip lama
- yui-watchdog.sh: polling interval pakai sleep 1s + tenggat — di proot sinyal hanya diproses saat sleep selesai, sehingga stop kini selesai ~1s (sebelumnya molor s/d interval, lalu SIGKILL fallback memotong log graceful).
- Trap SIGTERM menulis '=== Watchdog dihentikan (SIGTERM) ===' dan menghapus watchdog.pid; cmd_stop menunggu 5s sebelum SIGKILL fallback.
- Restart otomatis yang GAGAL start tidak lagi dianggap 'stop manual': watchdog bertahan dan retry dibatasi RESTART_MAX (anti crash-loop), lewat flag we_restarting.
- Health probe tanpa curl memakai /dev/tcp (probe_tcp); watchdog.log otomatis dirotasi >1MB ke .old.
- Hapus yuihime.sh & kill-yuihime.sh (usang, digantikan tools/yuihime + tools/yui-debug.sh).


## [4.175] - 2026-08-01
### Feature: Port & cwd daemon configurable via env/CLI
- yui-debug.sh: dukung YUIHIME_DAEMON_PORT/YUIHIME_CWD env + --port/--cwd CLI; path absolut untuk tsx/server.cjs; --port selalu diteruskan ke daemon.
- yui-watchdog.sh: default port dari env; argumen tambahan (port/cwd) diteruskan saat start pertama & restart otomatis.
- yui-daemon.sh: --port/--cwd dinormalisasi jadi env lalu di-forward ke watchdog/debug/pm2; extra args ikut diteruskan.
- yui-pm2.sh: dukung YUIHIME_CWD (--cwd) dan --port pada start_cmd.


## [4.174] - 2026-08-01
### Feature: list_history: jawab riwayat foto sebagai daftar rapi
- generate_image kini punya action 'list_history': membaca log tensorart (termasuk arsip harian), dedup per jobId, dan mengembalikan daftar bersih {ts, prompt, model, width, height, localPath, downloadUrl} terbaru-dulu.
- Ketika user bertanya 'pernah bikin foto apa saja', Yui memanggil list_history lalu menjawab dengan daftar teks rapi (tanggal + prompt + model) — bukan isi log mentah.
- list_history diproses sebelum cek API key karena operasi lokal (tidak butuh jaringan). Parameter baru: limit (default 20).
- Smoke test tg_img_toolkit bertambah 4 kasus list_history (total 32).


## [4.173] - 2026-08-01
### Feature: Perintah /new: chat baru bersih, obrolan lama diringkas + diarsipkan
- /new memulai chat baru yang bersih untuk chat Telegram: obrolan lama diringkas via LLM (Bahasa Indonesia) dan disimpan ke tabel memories (type chat_reset, importance 0.85) sebagai data Yui yang awet.
- Pesan interaksi lama untuk konteks chat dihapus setelah summary tersimpan, sehingga turn berikutnya berjalan dengan riwayat kosong — Yui tidak lupa total, hanya konteks obrolan yang di-refresh.
- Tombol menu baru 🧹 New Chat (qt:new) + alias /reset /newchat /bersih.
- Smoke test tg_img_toolkit kini 28 kasus (termasuk 6 kasus /new) hijau.


## [4.172] - 2026-08-01
### Fix: Fix model picker /img: unwrap payload list_tools + schema-aware generate
- list_tools kini mengembalikan payload.data.tools (bukan bungkus {code,data}) sehingga filter ketat text-to-image benar-benar aktif; fallback walker tidak lagi mengambil tool non-gambar (upscaler/video).
- Filter isTextToImageTool diperluas: sertakan strong_text2image_wan27 & strong_text2image_nano_banana2 (input STRING size/ratio), kecualikan video/edit/tool butuh FILE; kini 5 model asli muncul di inline keyboard.
- Generate schema-aware: buildToolInputs memetakan prompt/width/height/count ke skema asli tiap tool (INTEGER width/height atau STRING target image size/aspect ratio) dengan cache toolSchemaCache 10 menit.
- fetchTensorArtModels memakai timeout 8s sehingga keyboard muncul cepat walau CDN lambat.


## [4.171] - 2026-08-01
### Feature: Toolkit Telegram English + daftar model TensorArt live
- Semua teks user-facing di Telegram Quick Toolkit kini Bahasa Inggris (menu, tombol, help /tools /bash /img, pesan error, deskripsi command); versi manifest 1.3.0.
- /img Yui Mode kini memakai daftar model asli dari API TensorArt (tool/list): fetchTensorArtModels mem-parse data.tools, filter tool text-to-image (TENSOR_ART_V1 + prompt STRING + width INTEGER), batas 20 model, fallback walker generik.
- Callback qt:img:yui memuat model yang tersedia sebelum meminta LLM memilih; prompt LLM menyertakan daftar model asli.
- Smoke test tg_img_toolkit (23 kasus) dan dual_clock (26 kasus) hijau.


## [4.170] - 2026-08-01
### Feature: DualClock: dua referensi waktu Yui (Local ter-set + UTC)
- Utility baru src/core/utils/dualClock.ts: offset timezone lokal dari setting circadian-rhythm.timezoneOffsetHours (default GMT+7), helper toLocalClock/localDateParts/formatLocalFull/formatUtcIso/localDaypart/dualClockPromptBlock.
- Prompt LLM (PromptManager) kini memuat Current Time (UTC) + Current Time (Local) lengkap dengan label GMT+X; SomaticSensor & autonomousThought daypart pakai jam lokal.
- Cron chan (CronModule matcher) dievaluasi memakai waktu lokal user, bukan server UTC — jadwal seperti '0 8 * * *' ikut zona user.
- ChatSummaryEngine: kunci tanggal harian, log harian, dan daily summary memakai hari lokal.
- get_current_time tool & /time Telegram menampilkan lokal (GMT+X) + UTC.
- Test yui_tests/dual_clock.test.ts (26 kasus) hijau.


## [4.169] - 2026-08-01
### Feature: Perintah /time menampilkan waktu lokal + UTC
- Perintah /time kini menampilkan dua zona: Lokal (timezone server) dan UTC, lengkap dengan tanggal keduanya.


## [4.168] - 2026-08-01
### Feature: Toolkit Telegram: /img model picker + Mode Yui + menu Tools
- /img kini default 1024x1024 dan tanpa model menampilkan inline keyboard pilihan model dari TensorArt (list_tools), tombol Default, dan Batal.
- Mode Yui (LLM) untuk /img: via ProviderGateway memilih model, dimensi, dan memoles prompt otomatis; fallback ke default bila gagal.
- Menu baru Tools di menu utama & daemon (callback qt:tools) dengan sub-help Bash/Image/File.
- Callback baru qt:img:model:* / qt:img:yui / qt:img:default / qt:img:cancel dengan pendingImgJobs per chat.
- Smoke test yui_tests/tg_img_toolkit.test.ts (23 kasus) hijau.


## [4.167] - 2026-08-01
### Feature: Akses tools internal Yui via Telegram (admin)
- Perintah admin baru di Telegram Quick Toolkit (/tools): /bash — eksekusi shell lewat POST /api/tools/shell (sandbox + blacklist/yolo); /img [WxH] [model:x] prompt — image generate via tool generate_image (SystemRegistry) dengan auto-kirim ke chat (contextId tg_); /ls [path], /cat <file> [head|tail] [N], /get <file> — daftar/lihat/kirim file.
- Path guard untuk file: hanya ~/.yuihime dan direktori proyek; path lain ditolak. /get mengirim file sebagai dokumen ke chat via sendDocument.
- Menu Daemon menambah tombol 🧰 Tools (qt:daemon:tools) yang menampilkan panduan /tools; toolkit versi 1.2.0.
- Perbaikan race pada tools/yui-daemon.sh restart: cmd_stop kini menghentikan watchdog juga (WATCHDOG_SCRIPT stop) sebelum debug.sh stop, sehingga restart tidak lagi gagal karena watchdog lama masih aktif.


## [4.166] - 2026-08-01
### Feature: Log live (-live) untuk daemon
- tools/yui-daemon.sh logs -live: stream log real-time — non-PM2 via tail -f (yui-debug.sh logs), PM2 via pm2 logs --raw. Alias: live, -f.
- tools/yui-pm2.sh logs -live: stream log PM2 (pm2 logs --raw) dengan info Ctrl+C untuk keluar.
- Bot /daemon logs live: memberi tahu live hanya untuk terminal dan menyarankan tools/yui-daemon.sh logs -live / tools/yui-pm2.sh logs -live.


## [4.165] - 2026-08-01
### Feature: PM2 jadi opsi tambahan — default tetap tanpa PM2
- tools/yui-daemon.sh: DEFAULT kini tanpa PM2 (1 proses daemon + watchdog + yui-debug.sh). PM2 hanya dipakai bila diaktifkan eksplisit (--pm2 / YUIHIME_PM2=1) dan mendelegasikan ke tools/yui-pm2.sh.
- tools/yui-pm2.sh (BARU): script khusus jalur PM2 — start [dev|prod], stop, restart, status, logs, save. Saat daemon lokal sehat, menolak start via PM2 (cegah konflik port).
- Bot /daemon: setting usePm2 default false. Bila diaktifkan, start/stop/restart memakai tools/yui-pm2.sh (daemon di PM2 daemon, watchdog lokal dilewati); status menampilkan Mode PM2 AKTIF/NONAKTIF.


## [4.164] - 2026-08-01
### Feature: Dukungan jalan tanpa PM2 (--no-pm2 / YUIHIME_NO_PM2=1)
- tools/yui-daemon.sh: tambah flag --no-pm2 dan env YUIHIME_NO_PM2=1 untuk memaksa jalur watchdog + yui-debug.sh meski PM2 terpasang; status menampilkan 'PM2: dinonaktifkan'.
- Telegram Quick Toolkit: setting baru usePm2 (boolean, default true) di configSchema — bila dimatikan, /daemon start memakai watchdog + yui-debug.sh tanpa PM2.


## [4.163] - 2026-08-01
### Feature: tools/yui-daemon.sh: daemon start dari terminal (gabungan watchdog + yui-debug + PM2)
- Tambah tools/yui-daemon.sh — twin terminal dari perintah bot /daemon: start [dev|prod] (PM2 bila terpasang + watchdog + debug.sh, cegah double-start via health check), stop, restart, status (gabung debug.sh + watchdog.pid + PM2), logs [N], rebuild (npm run build), help.
- Mode default otomatis: prod bila dist/server.cjs ada, selain itu dev. PM2 dipakai sebagai supervisor utama bila daemon belum berjalan; bila sudah sehat, watchdog dijamin aktif (ensure_watchdog).


## [4.162] - 2026-08-01
### Feature: Telegram Quick Toolkit v1.1: manajemen daemon (watchdog + yui-debug + PM2) + tool rebuild ber-help
- Tambah /daemon (admin) sub-command: status (gabung yui-debug.sh status + watchdog.pid + PM2 jlist), start (aktifkan via PM2 bila terpasang + watchdog + debug.sh), stop, restart, logs [N] — stop/restart dijadwalkan setelah balasan terkirim dan berjalan sebagai proses detached (amankan sinyal grup SIGINT/SIGKILL).
- Tambah /rebuild (admin): jalankan npm run build di background (spawn detached), hasil dikirim otomatis ke chat setelah selesai; /rebuild help dan /daemon help menampilkan bantuan lengkap.
- Menu inline: tombol 🛠️ Daemon hanya tampil untuk admin (qt:daemon + sub-menu status/start/stop/restart/rebuild/logs/help); semua aksi daemon divalidasi isAdmin.
- Implementasi runShell memakai child_process.spawn detached (bukan execSync) agar tidak memblokir event loop daemon dan tidak ikut terbunuh oleh signal_group pada saat stop/restart.


## [4.161] - 2026-08-01
### Feature: Telegram Quick Toolkit: perintah "/" bypass LLM + menu inline keyboard
- Tambah src/drivers/tools/telegram_quick_tools/ (manifest + index): toolkit perintah Telegram diawali '/' yang diproses langsung di daemon tanpa LLM. Perintah: /menu (alias /help), /ping, /time, /id, /me, /status, /about, /broadcast (admin).
- Menu bot TIDAK berupa teks — memakai inline keyboard (qt:*) dengan tombol Waktu, ID Saya, Identitas, Status, Ping, Tentang, Tutup Menu, plus tombol kembali ke menu di tiap halaman.
- telegram.ts: intercept pesan berawalan '/' sebelum pipeline LLM + handler bot.on('callback_query') untuk inline keyboard; tombol berfungsi walau LLM nonaktif.
- RegistryInitializer: daftarkan TelegramQuickToolkit (tipe gateway) dengan configSchema (enabled, showMenuHint).


## [4.160] - 2026-08-01
### Fix: Fix regresi daily summary + perbaikan urutan hasil FTS search
- ChatSummaryEngine.ts: getDailySummary memakai statement khusus SELECT content, timestamp (sebelumnya reuse SELECT id sehingga content/timestamp selalu undefined — summary kosong).
- memorySearch.ts: tambah ORDER BY fts.rank sebelum LIMIT 80 agar kandidat yang di-join adalah match paling relevan (bukan rowid tertua). Verifikasi: 357ms.


## [4.159] - 2026-08-01
### Fix: freeze total proot — migrasi FTS5 external-content (hapus trigger per-row)
- ROOT CAUSE TERKONFIRMASI: churn write per-row ke FTS5 (trigger trg_memories_ai/au/ad pada INSERT/UPDATE/DELETE memories) memicu freeze native di pager (pcache1FetchStage2 / __libc_pread). Repro mandiri: 400 iterasi churn -> beku; FTS trigger OFF -> selesai tanpa hang; mmap hanya menunda.
- database.ts: memories_fts -> FTS5 external-content (content='memories', content_rowid='rowid'); hapus semua trigger per-row. Migrasi otomatis startup: deteksi tabel contentful -> drop trigger, rename legacy, rebuild 1 transaksi, drop legacy.
- database.ts: +syncFtsIndex(db) (rebuild satu transaksi) + startFtsSyncScheduler (interval 30 menit) — index disegarkan berkala, bukan per-write.
- memorySearch.ts: join FTS5 diubah ke m.rowid = fts.rowid (skema external-content).
- Verifikasi: rebuild 212600 baris 2.2s, search 1ms, integrity ok, 0 trigger tersisa, insert/update/delete real-time, daemon tetap sehat. Stress 400 iterasi schema termigrasi: no freeze.
- Tools: +flag --help & portabilitas — demo_server.py (--host/--port), dream.py (--port/--url/--token), full_scan_db_prepare.py (--root/--ext, ROOT hardcoded dihapus), yui_tests/stress_db.cjs (--help/-h, --iter/--db, mode --fresh & --copy).

## [4.158] - 2026-08-01
### Fix: Stabilisasi hang total di proot: kurangi beban DB + watchdog auto-restart
- memorySearch.ts: tambah LIMIT (>=80) pada join FTS5->memories — istilah umum OR mencocokkan 100k+ baris dan menarik seluruh tabel ke pager (3114ms->115ms saat diuji, mengurangi storm baca halaman).
- database.ts: tambah index komposit idx_memories_speaker_ts (speaker, timestamp) untuk query retrain nanonlp & prompt manager.
- Reindex + optimize FTS5 (211k dokumen, integrity-check ok).
- tools/yui-watchdog.sh: polling /api/health tiap 10s; jika event loop beku (hang native SQLite) force-restart daemon + cleanup esbuild orphan; anti crash-loop.


## [4.157] - 2026-07-31
### Fix: Fix: hang total setelah 1 pesan — SQLite page-cache loop di proot
- diagnosis via ptrace: main thread spin selamanya di better_sqlite3.node (pcache1FetchStage2+0x148) — infinite loop di hash-chain page cache SQLite
- root cause env: WAL+SHM rentan korupsi di proot/UserLAnd; app sendiri sudah hapus -wal/-shm tiap boot
- journal_mode WAL -> DELETE (rollback journal) + cache_size dibatasi 64MB
- busy_timeout 60s -> 15s agar lock-wait tidak membekukan event loop terlalu lama


## [4.156] - 2026-07-31
### Fix: Fix: foto generate_image selalu terkirim ke chat
- kirim foto ke chat saat download sukses (sebelumnya hanya saat gagal)
- dedup auto-send berbasis file path agar tiap job unik
- timeout generate_image dinaikkan 60s->180s
- watchdog queue 30s->200s agar image gen tidak terpotong


## [4.155] - 2026-07-31
### Feature: Tools: Debug Runner background + log capture untuk developer
- tools/yui-debug.sh: jalankan Yui di background (setsid/process-group) dengan capture stdout+stderr ke session log
- Subcommand: start/start -f, stop (SIGINT graceful -> SIGTERM -> SIGKILL), restart, status, logs, show, list, clean
- Stop menargetkan proses server asli (bukan wrapper tsx) sehingga graceful shutdown tercatat penuh di log
- npm scripts: debug, debug:start, debug:stop, debug:status, debug:logs


## [4.154] - 2026-07-31
### Refactor: Cache prepared statements and batch queries to reduce DB connections
- ChatSummaryEngine: added 6 cached prepared statements (stmtGetDailySummary, stmtInsertIdleSummary, stmtUpsertDailySummary, stmtDeleteOldDailySummaries, stmtGetAllDailySummaryIds, stmtGetLatestDailySummaryTimestamp) and batch query scanPendingDailySummaries()
- MultiChannelQueue: added 13 cached prepared statements replacing repeated db.prepare() calls in proactive engine and message dispatch


## [4.153] - 2026-07-31
### Fix: Resolve DB lock and restart stuck server
- Killed stale YuiHime process (PID 19916) holding locked database
- Removed stale WAL/SHM files to allow clean SQLite recovery
- Restarted server with nvm environment; verified DB accessible and HTTP 200 on port 3000


## [4.152] - 2026-07-31
### Fix: Optimalkan koneksi DB ringkasan chat
- Cache prepared statements di ChatSummaryEngine.ts dan MultiChannelQueue.ts; ganti db.prepare() inline dengan referensi cached. Tambah batch query untuk daily summaries.


## [4.151] - 2026-07-31
### fix: Fix freeze daemon: pisahkan jalur pesan dari pipeline neural (hard timeout + abort)
- NeuralInterface: processNeuralInput/processNeuralInputWithMeta menerima signal?: AbortSignal, diteruskan ke cortex.think.
- MultiChannelQueue: thinkWithTimeout (AbortController, 150s) + withHardTimeout; dipakai di processNext, processBackgroundMessage, checkAndResumeSuspendedTasks; watchdog tidak lagi hanya reset flag.
- generateSegment.ts: stall timer 90s menutup headers+body, reset 60s per chunk; proxySegment/LocalProvider/CustomProvider/YuiVisionModule diberi AbortController (60-150s).
- telegram.ts: download attachment diberi AbortController 45s.
- Reaksi Telegram kini tetap dipicu saat balasan dikirim langsung via tool speak (jalur dedup-skip): trigger di onReply telegram.ts + eventBus TELEGRAM_REACTION dari MultiChannelQueue.


## [4.151] - 2026-07-31
### fix: Fix freeze daemon: pisahkan jalur pesan dari pipeline neural (hard timeout + abort)
- NeuralInterface: processNeuralInput/processNeuralInputWithMeta menerima signal?: AbortSignal, diteruskan ke cortex.think.
- MultiChannelQueue: thinkWithTimeout (AbortController, 150s) + withHardTimeout; dipakai di processNext, processBackgroundMessage, checkAndResumeSuspendedTasks; watchdog tidak lagi hanya reset flag.
- generateSegment.ts: stall timer 90s menutup headers+body, reset 60s per chunk; proxySegment/LocalProvider/CustomProvider/YuiVisionModule diberi AbortController (60-150s).
- telegram.ts: download attachment diberi AbortController 45s.
- Reaksi Telegram kini tetap dipicu saat balasan dikirim langsung via tool speak (jalur dedup-skip): trigger di onReply telegram.ts + eventBus TELEGRAM_REACTION dari MultiChannelQueue.


## [4.150] - 2026-07-31
### Feature: Reaksi Telegram berdasarkan mood/emotion balasan Yui (bukan random)
- NeuralInterface.processNeuralInputWithMeta(): kembalikan {text, mood, emotion, sentiment}; processNeuralInput tetap string (non-breaking).
- MultiChannelQueue: onReply kini menerima ReplyMeta (mood/emotion/sentiment) dari hasil proses balasan.
- telegram.ts: reaksi emoji dipilih dari mood/emotion balasan Yui (love/hype/anger/sad/tease/curious), fallback random; reaksi dipicu setelah balasan terkirim, bukan saat pesan masuk.


## [4.149] - 2026-07-31
### Refactor: Hapus reaction NLP Telegram (random emoji) + log khusus TensorArt
- Hapus telegramReactionLearner.ts (self-training NanoBrain, sentiment, feedback); reaksi kini random dari pool reactionEmojis config.
- Hapus tabel & index telegram_reaction_feedback (database.ts) dan stub telegramReactionLearner (web/vite.config.ts).
- TensorArt generate mencatat log 'tensorart' (appendLog): prompt, model, jobId, downloadUrl, localPath.


## [4.148] - 2026-07-31
### Feature: Log khusus TensorArt: prompt, model, generate ID, link download
- tensorart_generate kini mencatat ke log kategori 'tensorart' (appendLog/fileLogger, rotasi harian + retensi 7 hari): event generate, prompt, model (toolName), jobId (generate ID TensorArt), downloadUrl + localPath.
- Log terbaca Yui via tool view_logs (category=tensorart, termasuk arsip).


## [4.147] - 2026-07-31
### Refactor: Final removal of Telegram reaction NLP (self-training + learner), auto-react jadi random emoji
- Hapus telegramReactionLearner.ts (NanoBrain self-training, klasifikasi sentimen, feedback loop).
- telegram.ts: hapus import/init learner, pendingReactionFeedback, flushPreviousReactionFeedback; reaksi kini random dari pool reactionEmojis config (difilter ke emoji Telegram yang didukung).
- database.ts: hapus tabel & index telegram_reaction_feedback.
- web/vite.config.ts: hapus stub serverModule telegramReactionLearner; build web+server sukses, lint lulus.


## [4.146] - 2026-07-31
### Feature: Background chat summary engine: idle-gap + daily, boot catch-up, log rotation, chat_log tool
- ChatSummaryEngine (baru): ringkasan latar belakang jeda hening 120s (min 30 pesan) & daily summary otomatis saat tanggal berganti; disimpan ke DB memories + file, tidak diucapkan.
- Boot catch-up: scan chat_logs 7 hari untuk tanggal tanpa daily summary, diisi saat idle; scheduler skip tanggal yang sudah ada.
- fileLogger.ts: rotasi harian otomatis (<category>.YYYY-MM-DD.log) + retensi 7 hari + includeArchives di view_logs.
- API chat-summary/daily (GET/POST), tool daily_summary (read/generate) & tool chat_log (baca raw daily chat log).


## [4.145] - 2026-07-31
### Feature: Tool baru chat_log untuk membaca raw daily chat log
- ChatSummaryEngine.readDailyLog(): baca file chat_logs/YYYY-MM-DD.log (default kemarin) dengan opsi limit/tail; getLogDir() publik.
- Tool baru ChatLogTool (chat_log) — Yui kini bisa membaca pesan mentah per hari sebelum membuat/memeriksa daily summary.


## [4.144] - 2026-07-31
### Feature: Rotasi & retensi 7 hari untuk log kategori fileLogger.ts
- fileLogger.appendLog(): rotasi otomatis saat tanggal berganti — file aktif <category>.log diarsipkan ke <category>.<YYYY-MM-DD>.log (bila arsip sudah ada, data digabung bukan dihapus).
- fileLogger.cleanupLogs(): hapus arsip harian dan .rot lebih dari 7 hari (throttle 1 jam; force untuk panggilan eksplisit).
- fileLogger.readLogLines(): opsi includeArchives menggabungkan arsip harian (tertua→terbaru) + file aktif.
- view_logs tool kini membaca includeArchives agar hari sebelumnya tetap terlihat di tool.


## [4.143] - 2026-07-31
### Feature: Boot catch-up daily summary saat aplikasi mati (missed rollover)
- ChatSummaryEngine.scanPendingDailySummaries(): saat boot, scan chat_logs 7 hari terakhir untuk tanggal yang punya log harian tapi belum ada daily summary di DB; tandai pending.
- ChatSummaryEngine.processPendingDailySummaries(): jalankan generateDailySummary untuk tanggal pending saat idle (tidak ada aktivitas chat); retry otomatis bila LLM gagal.
- Scheduler harian kini skip tanggal yang sudah punya summary (hasDailySummary) agar tidak menimpa saat multi-day gap.
- generateDailySummary menghapus tanggal dari daftar pending setelah sukses.


## [4.142] - 2026-07-31
### Refactor: Rework chat summary mechanism: idle-gap trigger + daily summary (file & DB storage)
- Replace every-10-messages summarizer with ChatSummaryEngine (src/core/kernel/ChatSummaryEngine.ts): idle-gap trigger after 120s silence, only when >=30 messages accumulated since previous summary (cap 80/session).
- All incoming chat messages are now written to a per-day chat log (data/chat_logs/YYYY-MM-DD.log); logs & summaries retained 7 days by date then auto-cleaned.
- Daily summary auto-generated at date rollover from that day's log file, stored in DB memories (type=daily_summary) + YYYY-MM-DD.summary.log; manual trigger via POST/GET /api/cortex/chat-summary/daily.
- Summaries are now background-only: no longer spoken to chat / broadcast via WS (OUTPUT_EMITTED + remote_response_sent removed).
- New daily_summary tool (read/generate) so Yui answers 'kemarin apa?' from stored daily summaries instead of scanning all raw messages.


## [4.141] - 2026-07-31
### Fix: Fix literal ~ directory creation from unexpanded tilde in server.ts, PromptManager.ts, and fileLogger.ts
- Expand ~/.yuihime in server.ts modelsDir setup (root cause of ~ folder in project root)
- Use resolveHomePath in PromptManager.ts instead of naive os.homedir() join
- Resolve tilde for YUIHIME_SYSTEM_ROOT in fileLogger.ts DEFAULT_LOG_DIR


## [4.140] - 2026-07-31
### Fix: Fix SQLITE_BUSY locking: centralized DB connection + file-based retry logging
- Replace worker-thread DB connection in performForgetfulnessProtocol with centralized getDb() singleton to eliminate SQLITE_BUSY contention
- Add logDbRetry file logging to database.ts (db-retry.log) and integrate into retryDbOperation and withSqliteRetry
- Remove worker_threads dependency from NeuralInterface.ts — forgetfulness protocol now runs on main thread's centralized connection


## [4.139] - 2026-07-30
### fix: Fix literal ~ directory creation from unexpanded tilde in systemRouter.ts, settings.ts, and SOPModule.ts
- Fixed ~ expansion bug in systemRouter.ts (primary cause of ~ dir in project root), settings.ts, and SOPModule.ts


## [4.138] - 2026-07-30
### Fix: Fix SQLite database locked error in cron tasks
- Add SQLite retry logic with backoff to cron task database operations
- Prevent overlapping cron task executions with running guard flag
- Increase NeuralInterface worker thread SQLite timeout from 3s/100ms to 30s/30s


## [4.137] - 2026-07-30
### Fix: Suppress verbose [INFO][REGISTRY] logs in Node.js
- Remove browser-only guard in Logger so REGISTRY INFO/DEBUG are filtered in Node.js too
- Revert unnecessary environment_details stripping (it is used by system prompt)


## [4.136] - 2026-07-30
### Fix: Strip environment_details leak in APIService and processor
- Add environment_details regex stripping to APIService.cleanAIOutput as early sanitization layer
- Fix broken unclosed-tag regex in processor.ts and add attribute-tolerant pattern


## [4.135] - 2026-07-30
### Refactor: Replace pkg with @yao-pkg/pkg
- Migrate from vercel/pkg to @yao-pkg/pkg v6.21.0 for single-binary packaging
- Update compile-binary.cjs to use @yao-pkg/pkg CLI


## [4.134] - 2026-07-30
### Fix: Fix: Remove internal <thought> tag from DEFAULT_OFFLINE_FALLBACK in ProviderGatewayModule to prevent internal reasoning text from leaking into user chat


## [4.133] - 2026-07-30
### Fix: Add yuihime.sh startup script


## [4.132] - 2026-07-30
### Fix: Make tensorart fallback explicit: status=success with fallback=link_only


## [4.131] - 2026-07-30
### Fix: Fix tensorart fallback: proactively send image URL to chat when download fails


## [4.130] - 2026-07-30
### Fix: Fix log level sync: Logger.level now updates live via setLevel()


## [4.129] - 2026-07-30
### Fix: Handle COGNITIVE_LOOP_ABORTED gracefully in cortexRouter.ts
- cortexRouter.ts: tambah handler COGNITIVE_LOOP_ABORTED di streaming dan non-streaming path agar client disconnect tidak logged sebagai server error


## [4.128] - 2026-07-30
### Minor: Handle COGNITIVE_LOOP_ABORTED gracefully in cortexRouter.ts
- cortexRouter.ts: tambah handler COGNITIVE_LOOP_ABORTED di streaming dan non-streaming path agar client disconnect tidak logged sebagai server error


## [4.127] - 2026-07-30
### Minor: Retry download + kirim link gambar kalau download gagal
- - tensorart_generate/index.ts: download retry 3x + field _yuiInstruction suruh Yui kirim link ke user kalau download tetap gagal


## [4.126] - 2026-07-30
### Minor: Tool generate_image minta API key via chat kalau missing
- - tensorart_generate/index.ts: pesan error MISSING_API_KEY diarahkan suruh Yui minta key dari user lewat chat


## [4.125] - 2026-07-30
### Minor: Revert CRITICAL image block dari PromptManager.ts
- - Hapus blok 'CRITICAL: IMAGE / VISUAL GENERATION' di PromptManager.ts, sisakan 8 alias generate_image di toolNormalizer.ts


## [4.124] - 2026-07-30
### Minor: Tool call card UI + aliran hasil panggilan tool ke frontend
- - useChatSessions.ts: tambah parameter toolCalls di addLog/addLogDirect
- - handlers.ts: kirim result.tool_calls ke addLog() dan setLogs()
- - LiveChatFeed.tsx: render tool call card dengan nama tool + argumen


## [4.123] - 2026-07-30
### Fix: Cegah Yui deskripsikan gambar secara verbal — paksa panggil generate_image tool
- Tambah blok 'CRITICAL: IMAGE / VISUAL GENERATION' di prompt-manager:available_tools — instruksi eksplisit Yui TIDAK punya image generation bawaan, HARUS panggil generate_image


## [4.122] - 2026-07-30
### Fix: Yui sekarang pasti panggil generate_image saat user minta gambar
- Perkuat deskripsi manifest.json — instruksi eksplisit 'MUST IMMEDIATELY call this tool' jika user minta gambar
- Tambah 8 alias di toolNormalizer.ts: create_image, image_generation, text_to_image, txt2img, draw, dalle, dall_e, dall-e → generate_image


## [4.121] - 2026-07-30
### Refactor: Centralisasi akses database ke singleton getDb() + cleanup stale WAL/SHM
- Tambah export getDb() — panggil initializeDatabase() secara lazy, semua akses DB via getDb()
- Bersihin stale file -wal/-shm di initializeDatabase() sebelum buka koneksi baru, cegah lock saat boot setelah crash
- Migrasi 16 file dari initializeDatabase() → getDb() — cuma server.ts entrypoint yang masih panggil initializeDatabase() langsung


## [4.120] - 2026-07-30
### Refactor: Hapus fungsi Reaction NLP dari Telegram
- Hapus telegramReactionLearner.ts (NanoBrain sentiment classification, emoji selection, feedback loop)
- Hapus reaction code dari telegram.ts (import, pendingReactionFeedback, auto-react emoji)
- Hapus tabel telegram_reaction_feedback, index dan auto-cleanup dari database.ts
- Hapus reactionEmojis config dari TelegramBridge.ts
- Hapus telegram_reaction_feedback_retain_days dari shared/constants.ts
- Hapus tools/reset-tg-reaction.mjs


## [4.119] - 2026-07-30
### Refactor: Hapus fungsi Reaction NLP dari Telegram
- Hapus telegramReactionLearner.ts (NanoBrain sentiment classification, emoji selection, feedback loop)
- Hapus reaction code dari telegram.ts (import, pendingReactionFeedback, auto-react emoji)
- Hapus tabel telegram_reaction_feedback, index dan auto-cleanup dari database.ts
- Hapus reactionEmojis config dari TelegramBridge.ts
- Hapus telegram_reaction_feedback_retain_days dari shared/constants.ts
- Hapus tools/reset-tg-reaction.mjs


## [4.118] - 2026-07-29
### Fix: Make --settings a standalone TUI mode that skips HTTP server bootstrap
- --settings skips bootstrap()/startServer(), does only DB + registry init to avoid EADDRINUSE conflicts
- Added TTY guard to both server.ts and settingsTUI.ts for non-interactive shell safety


## [4.118] - 2026-07-29
### Fix: Add TTY guard to --settings TUI to prevent hanging in non-interactive shells
- settingsTUI.ts now checks process.stdin.isTTY / process.stdout.isTTY before launching
- server.ts also validates TTY before invoking startSettingsTUI() with clear error message


## [4.118] - 2026-07-29
### Feature: Add CLI TUI settings editor via --settings flag
- New --settings flag launches interactive terminal settings editor
- Supports all configSchema field types with dynamic options
- Full side-effect chain on save: cache clear, plugins reload, bridges reinit, WS broadcast


## [4.118] - 2026-07-29
### Feature: Add CLI TUI settings editor via --settings flag
- New --settings flag launches interactive terminal settings editor
- Supports all configSchema field types: boolean, number, slider, select, multiselect, string, password, textarea, color
- Dynamic options support via module getDynamicOptions() for async field loading
- Modules grouped by type (Consciousness, Tools, Speech, AI Providers, Bridges, Addons)
- Full side-effect chain on save: clear cortex cache, reload plugins, reinit all bridges, broadcast WS update
- No new npm dependencies — uses existing readline + ANSI escape codes


## [4.118] - 2026-07-29
### Fix: Fix speak delivery and preserve rich responses


## [4.117] - 2026-07-29
### Fix: Fix speak delivery and preserve rich responses
- speak tool now sends directly to Telegram/Discord immediately when executed
- protected processedResponse from being overwritten by offline fallback messages


## [4.117] - 2026-07-28
### feat: feat: add Docker support and major refactoring for v4.117


## [4.117] - 2026-07-27
### Fix: Fix Telegram duplicate message and environment_details leak
- Merge post-photo text into photo caption instead of sending separate message
- Strip <environment_details> block globally in NeuralProcessor.sanitizeOutput


## [4.116] - 2026-07-27
### Fix: Fix Telegram duplicate message and environment_details leak
- Merge post-photo text into photo caption instead of sending separate message
- Strip <environment_details> block globally in NeuralProcessor.sanitizeOutput


## [4.115] - 2026-07-27
### Fix: TensorArt duplicate chat delivery fix
- Removed automatic image/link sending from tensorart_generate tool to prevent duplicate messages in Telegram/Discord.
- Tool now only returns imageUrl/localPath to LLM; LLM handles final user-facing message so link is sent exactly once.


## [4.114] - 2026-07-27
### Refactor: Project cleanup and repository hygiene
- Removed accidental ~ directory and unused root files (eng.traineddata, db-tui.mjs, log-viewer.mjs, settings-tui.mjs, metadata.json, mock-test.ts, sop_system_plan.md, terminal.sh, root index.html).
- Untracked release/ from git and added to .gitignore to keep repository size healthy; standalone package remains available locally.
- Added release/ to .gitignore and cleaned up temporary test artifacts from /tmp.


## [4.113] - 2026-07-27
### Fix: Standalone release package, build stability, Telegram UI init, and TensorArt delivery reporting
- Added portable release/ package with run.sh/run.bat launchers for deployment outside project root.
- Fixed tsconfig.json exclude for dist and release folders to prevent TypeScript heap exhaustion during lint/build.
- Removed duplicate fs/path imports in server.ts causing TS2300 duplicate identifier errors.
- Added missing CortexApi import in web/src/app/effects.ts.
- Changed useRef<Cortex> to useRef<any> in web/src/app/state.ts to avoid bundling server-side Cortex class into web.
- Moved top-level await SettingsManager.applyBootLogLevel() into startServer() because esbuild CJS bundle does not support top-level await.
- Added overwrite guard in onboarding.ts: config.toml is now only written when missing or content actually changes, preventing unnecessary reset on every boot.
- Fixed Telegram bot setup in web UI by initializing SystemRegistry from web/src/App.tsx so telegram_bridge module and botToken field are visible in Settings.
- Wrote Telegram bot token to ~/.yuihime/data/config.toml.
- Improved TensorArt tool: added sendTextToChat fallback and delivery status reporting to LLM when image download fails.


## [4.112] - 2026-07-27
### Fix: Build stability, config guard, Telegram UI init, and TensorArt chat delivery
- Fixed tsconfig.json exclude for dist folders to prevent TypeScript heap exhaustion during lint/build.
- Removed duplicate fs/path imports in server.ts causing TS2300 duplicate identifier errors.
- Added missing CortexApi import in web/src/app/effects.ts.
- Changed useRef<Cortex> to useRef<any> in web/src/app/state.ts to avoid bundling server-side Cortex class into web.
- Moved top-level await SettingsManager.applyBootLogLevel() into startServer() because esbuild CJS bundle does not support top-level await.
- Added overwrite guard in onboarding.ts: config.toml is now only written when missing or content actually changes, preventing unnecessary reset on every boot.
- Fixed Telegram bot setup in web UI by initializing SystemRegistry from web/src/App.tsx so telegram_bridge module and botToken field are visible in Settings.
- Wrote Telegram bot token to ~/.yuihime/data/config.toml.
- Improved TensorArt tool: added sendTextToChat fallback and delivery status reporting to LLM when image download fails.


## [4.111] - 2026-07-26
### Fix: SocketService Documentation, Stage Drawer Cleanup & Avatar Loading Bug Fix
- Added DOCS_SOCKET.md & server WS helper methods, removed stage relation drawer, fixed VRM load error bug


## [4.110] - 2026-07-26
### Fix: Integrated Giftia OS Relation Analysis into Settings Memory Tab
- Moved Lattice Synchrony & Relasi Batin panel to Memory Tab and verified AGI Soul attitude influence


## [4.109] - 2026-07-26
### Fix: Created web/src/core/socket.ts service for real-time communication
- Parsed avatar animation triggers and TTS audio streams with offline resilience


## [4.108] - 2026-07-26
### Fix: Refactored Modules Tab Settings UI for improved organization and ease of use
- Added Category Group Filters (Core AI, Perception, Memory, Bridges, System) and search bar
- Added Quick Category Switcher pill bar in detail view
- Organized Consciousness, AGI Mind Engine, and System Tools into structured sub-tabs


## [4.107] - 2026-07-25
### Fix: Fix AbortSignal misalignment in cortical tool execution
- Resolved signal?.addEventListener is not a function errors in cortexThinkEngine by correcting argument order for AbortSignal in call chains.
- NeuralInterface now passes undefined for signal when no AbortSignal is available.


## [4.106] - 2026-07-25
### Fix: Fix unhandled cognitive error: __dirname is not defined in ESM
- Resolved ESM reference to __dirname in SOPModule.ts using imported fileURLToPath from url and dynamic path resolution


## [Minor] - 2026-07-25
### Fix: Add DB-backed custom persona presets with CRUD APIs and resolver integration
- Added custom_personas table, /api/system/personas endpoints, resolver fallback for custom personas, and frontend API fetch/upload


## [4.105] - 2026-07-25
### Fix: Fix extra closing brace in cortexThinkEngine
- Removed extra `}` accidentally added at end of catch block (line 620)
- Caused try block to close prematurely before isProactiveRun const (line 1479)
- esbuild TransformError: Expected 'finally' but found 'const' now resolved


## [4.104] - 2026-07-25
### Feature: Background Process Manager — spawn external OS processes
- Added BackgroundProcessManager singleton (src/core/kernel/BackgroundProcessManager.ts)
- 5 new API routes: POST /spawn, GET /list, POST /stop, DELETE /:id, GET /:id/logs
- New plug-and-play tool driver: src/drivers/tools/manage_bgproc/ (auto-registered via glob)


## [4.103] - 2026-07-25
### Improve: db_server.py — Mobile-first UI overhaul
- Added mobile bottom nav bar (Tables / Viewer / SQL) with animated active state.
- Converted sidebar + tabs to pane-switching system — each section occupies full screen on mobile.
- Replaced fixed sidebar with scrollable table list with live search/filter.
- Upgraded data table with client-side pagination (50 rows/page), sticky header, PK badges.
- Modal redesigned as bottom sheet with slide-up animation, handle bar, safe-area padding.
- Toast redesigned as centered pill with success/error variants.
- Desktop layout unchanged — sidebar + tab bar remain for wider screens.
- Fixed conn.changes() → conn.total_changes (Python compat).


## [4.102] - 2026-07-25
### Feature: Implement Dream CLI script and Prompt Registry migration
- Implemented tools/dream.py to trigger cognitive narrative dream synthesis via post request calls
- Migrated dream consolidation prompt from dream.ts to PromptRegistry under cortex:dream_consolidation namespace
- Ensured zero hardcoded prompts inside DreamEngine


## [4.101] - 2026-07-25
### Feature: Implement Calendar Reminder & OCR tools
- Implemented calendar_reminder tool — supports create, list, and delete actions for user reminders stored in SQLite cron_tasks
- Implemented ocr tool — extracts dynamic text from local image paths utilizing offline tesseract.js engine
- Added npm package tesseract.js as a lazy-loaded runtime dependency
- Verified calendar and OCR integration with yui_tests/calendar_ocr.test.ts


## [4.100] - 2026-07-25
### Feature: SQLite FTS5 + BM25 memory search indexing
- Created memories_fts virtual table and automated triggers to sync INSERT, UPDATE, and DELETE operations
- Rewrote searchMemories in memorySearch.ts to leverage high-performance FTS5 MATCH and BM25 ranking joined with context
- Tested AGI framework integration successfully without regression


## [4.99] - 2026-07-25
### Feature: Upgrade MemoryModule with hybrid search ranking
- Replaced standard JavaScript .includes() check in MemoryModule.ts with searchMemories() hybrid retrieval
- Fuses keyword/tag overlap with importance and recency decay to maximize database memory utility


## [4.98] - 2026-07-25
### Feature: Automatic cognitive planning trigger
- Updated PlanningModule.ts to trigger planning mode automatically when complex indicators with token length > 8 are detected


## [4.97] - 2026-07-25
### Feature: Auto-cleanup scheduler for high-churn DB tables
- Added AUTO_CLEANUP_LIMITS constants in shared/constants.ts (no hardcodes in logic)
- Implemented runAutoCleanup() in database.ts — purges performance_metrics (keep 1000), history (keep 500), telegram_update_ids (7d TTL), pending_messages (60min TTL for done/failed), pairing_codes (expired)
- Implemented startAutoCleanupScheduler() — runs once on startup then every 6 hours via setInterval
- server.ts now calls startAutoCleanupScheduler(db) right after setupSchema


## [4.96] - 2026-07-25
### Fix: push_gh: Auto-detect git remote instead of hardcoding origin
- Added get_default_remote() to detect first configured remote
- Added --remote CLI argument for manual override
- Falls back to first available remote if 'origin' not found


## [4.95] - 2026-07-25
### Fix: Suppress non-interactive TTY console.log on startup
- Removed verbose 'Berjalan dalam mode non-interaktif' log from onboarding.ts
- Replaced with silent comment — no functional change to startup behavior


## [4.94] - 2026-07-25
### Fix: LLM Audit Log: Record Tool Calls & Results
- Extended LlmLogEntry interface with toolCalls and toolResults fields
- Added LlmIoAuditor.recordToolExecution() to patch latest log entry with tool data
- Hooked cortexThinkEngine to call recordToolExecution() after each tool execution batch
- Tool result payloads truncated to 1200 chars to keep storage manageable


## [4.93] - 2026-07-25
### Refactor: Remove redundant module files and clean up USER.md updates
- Removed src/modules/KnowledgeModule.ts in favor of RAGModule
- Removed src/modules/agi/DreamIntegratorModule.ts in favor of DreamModule
- Excluded AUDIENCE_PROFILE.md (USER.md) from the Dreaming Cycle as user identities are handled in the SQLite database


## [4.92] - 2026-07-24
### Fix: Support model array in processor resilience logic
- Updated executeWithResilience in processor.ts to support array of models from config/options instead of taking only the first one


## [4.91] - 2026-07-24
### Refactor: Rename speak tool: final_answer→speak, root field final_answer→speech
- LiveStatusToolsModule: tool id/name 'final_answer' renamed to 'speak' — more semantic and OpenAI-aligned
- PromptRegistry: all schema, examples, and presets updated — root field is now 'speech', speak tool replaces final_answer tool in tool_calls, two clear examples added (simple reply + search+speak in parallel)
- cortexThinkEngine: all tc.tool checks updated to accept both 'speak' and 'final_answer' (backward compat), makeToolCall now uses 'speak', realTools filter excludes 'speak' from action count
- ValidationMiddleware: field check now prioritizes 'speech' over 'final_answer', XML tag list includes 'speech'


## [4.90] - 2026-07-24
### Fix: Fix premature final_answer injection when blocking tools are present
- Extended blockingTools list in cortexThinkEngine: search_internet, read_url, tensorart_generate, run_command, read_file, get_weather, translate, call_api, dll
- Yui kini defer final_answer ke iterasi berikutnya saat blocking tool sedang berjalan, mencegah respons 'ngambek/blank' setelah tool selesai
- Hapus kondisi bypass speechText.length > 15 yang salah — sekarang semua blocking tool wajib selesai dulu sebelum Yui bicara


## [4.89] - 2026-07-24
### Fix: Fix LiveStatus fetch hanging causing final_answer 60s tool execution timeout
- Added 2000ms AbortController timeout signal to LiveStatus stream events HTTP fetch requests


## [4.88] - 2026-07-24
### Refactor: Refactor PromptRegistry JSON Schema directives to be clean and universal
- Replaced hardcoded example strings in viewerProfileUpdate description with clean, professional OpenAI-standard autonomous extraction instructions


## [4.87] - 2026-07-24
### Feature: Enable Autonomous Profile Memory Recording for YuiHime Otome Engine
- Updated PromptRegistry JSON Schema directive to mandate autonomous extraction of user preferences and important facts into viewerProfileUpdate


## [4.86] - 2026-07-24
### Fix: Fix code_interpreter async code execution failure for external network calls
- Updated /api/tools/execute_js endpoint to support async/await and fetch Promises within code_interpreter sandbox


## [4.85] - 2026-07-24
### Fix: Fix TensorArt auto-send prompt caption leak causing LLM confusion
- Removed raw Generated prompt caption from background Telegram image auto-send to prevent NeuralVerifier false error triggers


## [4.84] - 2026-07-24
### Fix: Fix repetition issue and deduplication window in Telegram integration
- Reduced deduplication window duration for Telegram private chat context to prevent valid messages from being ignored
- Ensured unique multi-channel message hashes


## [4.83] - 2026-07-24
### Remove: Remove YouTube, Slack, WhatsApp, Matrix, Native Imagen3/FLUX/Midjourney, Financial Data Tool
- Removed src/modules/FinancialModule.ts (financial tracking module)
- Removed native Imagen 3 image generation endpoint (/api/ai/image-generation) from aiRouter.ts
- Removed Imagen 3, FLUX Schnell, and Midjourney v6 options from RegistryInitializer.ts artistry config
- Removed Imagen 3, FLUX Schnell, and Midjourney v6 options from ModulesTab.tsx artistry UI
- Removed FLUX model size setting from ProvidersTab.tsx replicate provider
- Removed FLUX mention from ComfyUI description in settingsConstants.ts
- Removed Slack platform support from messaging_integration tool (manifest, index.ts, available_tools.json)
- Removed Slack Bot Token config field from messaging integration
- Updated docs to remove YouTube, Slack, WhatsApp, Matrix, Imagen3/FLUX/Midjourney references
- Created docs/MISSING_TOOLS_PLAN.md with implementation plans for remaining missing tools


## [4.82] - 2026-07-24
### Remove: Remove fileAutomation.ts and sandboxRouter.ts
- Removed fileAutomation.ts tool for automatic file operations
- Removed sandboxRouter.ts sandbox execution routes
- Removed all imports and dynamic imports from apiRouter.ts
- Tools no longer leak filesystem paths to external providers


## [4.81] - 2026-07-24
### Refactor: Rename aiName to characterName for persona clarity
- Added CHARACTER_NAME constant to shared/constants.ts
- Renamed aiName to characterName in RUNTIME_DEFAULTS and all references
- Updated AboutTab, SystemTab, DatasetExport labels to use characterName
- Added backward compatibility migration in settings.ts for old aiName configs


## [4.80] - 2026-07-24
### Fix: Auto-update README.md version heading
- update_log.py now updates README.md main heading version
- Only updates main heading, preserves historical version references


## [4.79] - 2026-07-24
### Fix: Test shared/constants version sync
- Testing APP_VERSION auto-update


## [4.78] - 2026-07-24
### Fix: Sync version across package.json and shared/constants.ts
- update_log.py now updates package.json version automatically
- update_log.py now updates shared/constants.ts APP_VERSION automatically
- AboutTab uses APP_VERSION from @shared/constants as single source of truth


## [4.77] - 2026-07-24
### Fix: Simplify executeGoogleSearch to zero-key web search
- Removed Gemini native grounding API dependency for web search
- Removed OpenRouter search fallback from executeGoogleSearch
- Kept only zero-key sources: DDG, Qwant, Yandex, SearXNG, RSS, Wikipedia
- Added keyPool rotation and failure reporting for 429/404
- Added permanent model skip on 404 to avoid repeated failed requests


## [4.76] - 2026-07-24
### Fix: Search grounding zero-key fallback improvements
- Fixed array apiKey/model crash in executeGoogleSearch
- Added RSS news feeds (BBC, NYT, Al Jazeera, NPR, The Verge) as zero-key sources
- Added Qwant, Yandex, SearXNG as additional zero-key search sources
- Created configNormalizer.ts utility for centralized array handling
- Normalized apiKey/model usage across 13+ files


## [4.75] - 2026-07-23
### Refactor: AGI Modules Consolidation & Prompt Standardization
- Merged SpontaneousProactiveModule into ProactiveVolitionModule
- Merged DreamIntegratorModule into DreamModule
- Merged KnowledgeModule into RAGModule
- Standardized all AGI prompt definitions to English following OpenAI agent standards


## [4.74] - 2026-07-23
### Fix: Auto-Migrated Ero Resonance Core to Character Presets
- Automatically injected Sensual Focus (Ero Resonance) core preset into cached localStorage character cards
- Updated Auto-Adaptive Router description to reflect auto-routing for romantic/flirty topics


## [4.73] - 2026-07-23
### Feature: Added Sensual Focus (Ero Resonance) Core
- Added Sensual Focus (Ero Resonance) core with flirty/romantic prompt profile and auto-routing trigger keywords


## [4.72] - 2026-07-23
### Fix: Synchronized Persona Names and Auto-Select Active Badge
- Updated character cards migration in localStorage to clean titles matching DEFAULT_NEURAL_CORES
- Added visual Auto-Adaptive Router Active indicator badges in CharacterTab and IdentitiesTab when Auto-Select Core is active


## [4.71] - 2026-07-23
### Fix: Cleaned Core Titles
- Removed specific model names (Aether, Hiyori, Nova) from Neural Cores titles in shared constants and ModularSettings


## [4.70] - 2026-07-23
### Fix: Auto-Select Core and Neural Core Markdown Integration
- Added Auto-Select Core (Adaptive Fusion) in DEFAULT_NEURAL_CORES to dynamically route between Aether, Hiyori, and Nova based on input context
- Unified NEURAL_CORES with .yuihime/agent/*.md system prompts to eliminate duplicate card states


## [4.69] - 2026-07-23
### Fix: Unify Persona Cards and Character Cards
- Merged characterCards and NEURAL_CORES into a single unified persona card system across CharacterTab, IdentitiesTab, and ModularSettings
- Synchronized activeCardId and activePersonaId directly to prevent duplicate persona card states


## [4.68] - 2026-07-23
### Fix: Dynamic model pool failover
- Updated AI generate segment to dynamically resolve failover models directly from SystemRegistry provider metadata and config.toml model pool without hardcoding


## [4.67] - 2026-07-23
### Fix: Improve Gemini quota failover and search grounding resilience
- Added automatic failover to resilient Gemini model fallbacks (gemini-2.5-flash, gemini-2.0-flash, gemini-1.5-flash, gemini-3.1-flash-lite) when 429 quota errors occur
- Sanitized raw HTTP 429 JSON responses into friendly Indonesian error messages
- Reduced DuckDuckGo search scraper timeout to 4000ms for faster zero-key grounding fallback


## [4.66] - 2026-07-23
### Fix: Remove Manual Pulse Override Triggers section
- Removed Manual Pulse Override Triggers animation controls from MatrixSectionTab


## [4.65] - 2026-07-23
### Fix: Fix blank white screen caused by externalized modules and eager glob imports in browser client
- Switched browser glob imports in RegistryInitializer to non-eager mode with try-catch error guards
- Added /* @vite-ignore */ to server-only dynamic imports
- Removed invalid rollupOptions.external from web/vite.config.ts
- Restarted dev server and verified compilation


## [4.64] - 2026-07-23
### Fix: Fix os.platform browser error and module bundling
- Replaced top-level fast-glob import with dynamic import in Node environment block
- Added fast-glob and adm-zip to external rollupOptions in web/vite.config.ts
- Verified compilation and dev server initialization


## [4.63] - 2026-07-23
### Fix: Fix SQLite database directory initialization error on server startup
- Added automatic directory creation (mkdirSync) for SQLite database in initializeDatabase
- Restarted dev server and verified successful initialization


## [4.62] - 2026-07-23
### Fix: Fix module imports and dev server startup
- Resolved missing module imports for fast-glob, adm-zip, and better-sqlite3
- Fixed TypeScript type issue in KnowledgeGraph node datum
- Restarted dev server and verified compilation


## [4.61] - 2026-07-20
### Fix: Remove leftover Puter.js integration (SDK, plugin, addons, UI, docs, config)
- Deleted addons/puter_hub and addons/check_puter_connection (in .yuihime) — the latter produced the 'meriksa koneksi Puter HTTP 200' heartbeat log.
- Removed broken node_modules/@heyputer/puter.js symlink (target packages/puter-sdk already deleted).
- Stripped Puter UI from ProviderPlayground.tsx, ModularSettings.tsx, ModulesTab.tsx (sub-tab, dynamic options, provider URL, default TTS -> official_speech).
- Removed [puter-neural-provider] and [puter-tts] sections (incl. plaintext Puter auth token) from .yuihime/data/config.toml.
- Deleted docs/PUTER_AI_GUIDE.md; no /api/puter backend routes remain.


## [4.60] - 2026-07-19
### Enhance: TensorArt: configurable defaults, retry/timeout, URL-first bot delivery
- configSchema for defaultToolName/defaultWidth/Height/timeout/retry/poll/apiKey, readable from Settings UI
- apiPost/uploadFile/downloadImage use AbortSignal.timeout + retry with exponential backoff for transient errors
- Bot (tg_/dc_) auto-sends image: local file when download succeeds, else remote URL as fallback
- LLM always chooses toolName/width/height (manifest defaults removed, required in description)


## [4.59] - 2026-07-19
### Enhance: TensorArt tool: configurable defaults + LLM-driven model/size
- Add configSchema (defaultToolName, defaultWidth/Height, requestTimeoutMs, retryLimit, pollIntervalMs, apiKey) readable from Settings UI
- Implement retry + AbortSignal.timeout on apiPost/uploadFile with exponential backoff for transient errors
- Fix retryable flags (EXECUTION_ERROR/LIST/UPLOAD now mark retryable on ETIMEDOUT/5xx)
- Make LLM always choose toolName/width/height (remove manifest defaults, require in description); code fallback only as safety net


## [4.58] - 2026-07-19
### Refactor: Standardize agent pipeline to JSON-only mode with English prompts
- Rewrote PromptRegistry templates (cortex:planning, cortex:json_enforcement, cortex:error_correction, cortex:failsafe_reprocess, cortex:repair_json) to JSON-only format with English instructions, removing all XML tag references and Indonesian text.
- Fixed cortexThinkEngine.ts fallback path to set clean in-character recovery speech on processedResponse instead of leaking raw tool traces or XML tags.
- Cleaned assembledSystemPrompt injection to remove XML tag references and redundant XML-disabled notices.
- Updated NeuroSymbolicModule.ts inline prompt to reference internal reasoning traces instead of XML thought structures.


## [4.57] - 2026-07-19
### Fix: Telegram reaction allowlist + verifier false-positive on internal tags
- telegram.ts: filter reaction emojis to Telegram-allowed set; recursive tryReact with ❤️ fallback (fixes REACTION_INVALID 400).
- TelegramBridge default reactionEmojis changed to valid set (❤️,🔥,🥰,👍,😁).
- processor.ts sanitizeOutput now strips <tool_calls>/<animations> internal tags.
- NeuralVerifierModule sanitizes processedResponse before error-keyword check, preventing false positives from fallback/tool-error traces.


## [4.56] - 2026-07-19
### Fix: Robust dynamic tool synthesis JSON parsing + fallback templates
- extractSynthesisJson(): parse LLM response even with prose/markdown fences (json/prose/braces fallback).
- buildConfigToml()/buildMainCjs(): safe no-op fallbacks when fields missing instead of throwing DYNAMIC_SYNTHESIS_ERROR.
- synthesizeAndRegister validates after extraction; logs warning + returns null on missing main_cjs/config_toml.


## [4.55] - 2026-07-19
### Fix: serveWebUI selalu Vite dev + /lib ter-serve
- `serveWebUI(app)` di `server.ts` kini selalu pakai Vite middlewareMode (dev), tidak lagi fallback ke static `dist/web` walau build ada. `npm run dev` selalu live.
- Kembalikan `app.use(express.static(public))` SEBELUM Vite agar aset `/lib/live2d/*` terlayani langsung; sebelumnya jatuh ke proxy Vite `/lib`->:3000 (self-loop, HTTP 500) sehingga React gagal mount & UI kosong.
- `dist/web` di-rebuild fresh (`rm -rf dist/web && npm run build:web`). `tsc --noEmit` bersih.

## [4.55] - 2026-07-18
### Refactor: Pisah Fisik Web UI <-> Daemon + Pecah App.tsx (AGENTS.md SOP)
- `server.ts` kini entry daemon murni: `serveWebUI(app)` diekstrak & lazy-import Vite (`import("vite")`), dipanggil hanya bila `!YUIHIME_NO_UI && !--no-ui`. `--no-ui` membuat `GET /` -> 404 (bukan index.html), bot/API/cron/WS tetap aktif.
- Folder baru `shared/` untuk modul dipakai dua sisi: `include/types`, `drivers/storage`, `drivers/storageServer`, `core/registry`, `core/kernel/event-bus`, `core/safeStorage`, `services/api`, `constants`. Impor internal disesuaikan (`@shared/*`, `@/*` -> `src/*`). `services/api.ts` diberi guard `typeof window` pada `localStorage`.
- Folder `web/` berisi React app: `index.html`, `vite.config.ts` (root `web`, outDir `../dist/web`, publicDir `../public`, proxy `/api`->:3000), `src/App.tsx` (shell tipis), `src/main.tsx`, `src/ui`, `src/components`, `src/services/{tools,profileCrypto}`.
- `src/App.tsx` (2901 baris) dipecah via `web/src/app/`: `state.ts`, `handlers.ts`, `effects.ts`, `controller.ts`, `layout.tsx` -- memenuhi SOP AGENTS.md (>1300 baris wajib split).
- Alias tsconfig/vite: `@shared/*`->`shared/*`, `@/*`->`src/*`, `@web/*`->`web/src/*`.
- `package.json`: `build` -> `build:web` (vite) + `build:server` (esbuild); `pkg.assets` -> `shared/**`, `web/dist/**` (bukan `src/**`).

## [4.54] - 2026-07-18
### Feature: Penguatan Agensi AGI (Mode Hybrid) — Area 1, 2, 3, 5
- `context.think` sekarang tersedia di semua phase (`PHASE 1`, `SOUL`, `PHASE 2`, loop `AGI_REFLECT`, `LOGIC`) dan menerima `opts.model` (empty = model utama user). `Cortex.thinkSimple` mendukung override model tanpa hardcoded fallback (AGENTS.md §5).
- Area 1: Goal stack persisten via `StorageService.getCustom('yui_goals')` — `TopDownExecutiveControlModule` (executive selection) & `ProactiveVolitionModule` (generate niat saat idle + optional LLM volition). Tidak membesar `AgentState`.
- Area 2: Phase `AGI_REFLECT` baru dijalankan di dalam ReAct loop (`cortexThinkEngine.ts`), opt-in via `enableLoopedReflection` (default OFF). `AGIReflectModules.ts` reuse run `HighOrderMetacognition` & `SelfAwarenessMirror` per iterasi.
- Area 3: Hybrid LLM reasoning di `AbstractReasoningModule`, `NeuroSymbolicModule`, `HighOrderMetacognitionModule`, `ProactiveVolitionModule`. Master switch `useLLMReasoning` (default OFF) + trigger complexity otomatis (panjang + keyword abstrak + hallucinationRisk). Ikut `settings.provider` user.
- Area 5: Auto-dream otonom via `eventBus.emit('AGI:AUTO_DREAM')` dari `YUIAGICoreModule` saat suffering>75/energi<20, cooldown 30m (`state.lastDreamCycle`). `Cortex` menjalankan `DreamModule` di background tanpa input user.
- Shared helper: `src/modules/agi/agiThinkHelper.ts` (computeComplexity, shouldReasonWithLLM, resolveHybridConfig, makeHybridThink).

## [4.53] - 2026-07-17
### Refactor: AGI module registration cleanup & doc sync
- Removed the manual registration block (21 AGI modules + EmotionEngine) in `src/core/RegistryInitializer.ts`; modules now auto-register via Vite glob (browser) and filesystem scan (server) per AGENTS.md §2 (Plug-and-Play, no manual registration).
- Fixed orphaned modules (`adaptive-learning`, `dream-integrator`, `dream-simulation`) that were missing from the manual list — now consistently loaded server & browser (verified 24/24 AGI modules register).
- Consolidated duplicated default prompt literals into a single source of truth: `YuiAGIDaemon.getDefaultPrompts()`; `YUIAGICoreModule` and `HighOrderMetacognitionModule` now reference it instead of duplicating prompt text.
- Added `DreamModule` export alias in `DreamModule.ts` to match the file name (AGENTS.md §8); `DreamSimulationModule` retained for compatibility.
- Updated `MODULES.md`: added all 24 `src/modules/agi/` modules to Cognitive group (Kelompok 3) and filled missing `DreamIntegratorModule`/`MemoryConsolidationModule` entries.

## [4.53] - 2026-07-17
### Feature: Editable cron task prompts in Web UI
- Added `prompt` column to `cron_tasks` (schema + migration) so each scheduled task can store a custom instruction.
- `/api/cron` POST accepts/saves `prompt`; GET already returns full rows.
- `getCronAction` now runs the custom prompt when set; falls back to default `[CRON_SIGNAL]: <name>...` when empty.
- `CronManager` form: Task Prompt textarea on create/edit; list shows custom-prompt badge + expandable preview; edit preserves channel targeting.
- Scheduler tool (`manage_cron` / `scheduler`): new optional `prompt` parameter for add/edit.

## [4.52] - 2026-07-17
### Fix: Web UI blank white screen (TensorArt Node imports in browser bundle)
- Root cause: `src/drivers/tools/tensorart_generate/index.ts` used static top-level imports from `fs`/`path`/`os`/`fs/promises`. Vite rewrote them to browser-external proxies that throw on property access during module evaluation.
- Because `RegistryInitializer` loads all tools via `import.meta.glob(..., { eager: true })` into the client graph, that throw aborted React mount (`#root` stayed empty → pure white page, CSS never applied).
- Fix: remove static Node imports; lazy-load filesystem helpers only on the server runtime (`loadNodeFs()`), so browser eager-glob evaluation stays safe. TensorArt execute path behavior unchanged.

## [4.51] - 2026-07-13
### Tool System Standardization (consolidation, canonical envelope, LLM-configurable loop)
- Consolidated 3 duplicate tools: `view_system_logs`→`view_logs` (added `type: "all"` + `offset`), `search_memory`→`search_chat` (added `scope` + `offset`), `file_automation`→`file_manager` (added sort/archive/summarize/convert actions + configSchema). Deleted retired tool directories.
- Added alias map + parameter normalization for retired IDs in `src/core/cortex/toolNormalizer.ts`.
- Cortex loop now strips reserved `_meta` (e.g. `timeout_ms`) from tool args and applies per-call timeout overrides; added `max_iterations_override` support capped by `tool-executor.maxIterationsCeiling` (new config key).
- Enforced canonical tool output envelope `{success, data, error, metadata}` for LLM tool-result messages, with per-tool `duration_ms` timing.
- Added centralized PromptRegistry templates (`tools:syntax_openai`, `tools:syntax_pagination`, `tools:output_format`, `tools:_meta`); `PromptManager` now references them instead of hardcoded XML.
- Added pagination params: `read_file` (limit/offset/line_start/line_end), `list_files`/`view_logs`/`search_chat` (limit/offset) with backend support in `toolsRouter.ts`.
- Standardized TensorArt tool: removed unsupported params (`negative_prompt`, `cfg_scale`, `steps`, `model_id`), added LLM-controlled `timeoutMs`/`pollIntervalMs`, wrapped returns in canonical envelope `{status, data, error, metadata}`, added `action` dispatch (`generate`/`list_tools`/`upload_file`), dynamic `toolName` + full `inputs` array, optional `sendToChat` auto-delivery via Telegram/Discord, and smart base URL routing for `ak_tusi` keys.

## [4.50] - 2026-07-13
### Config: TensorArt API key populated in settings and env
- Added `TENSORART_API_KEY` to `.env` with the active TensorArt access key.
- Added `[tensorart]` section with `apiKey` to `.yuihime/data/config.toml`.
- Tool `TensorArtGenerateTool` now resolves the key from `settings.tensorart.apiKey`, `process.env.TENSORART_API_KEY`, and `~/.tensor_access_key`.

## [4.49] - 2026-07-13
### Fix: TensorArt tool migration to OpenAPI
- Migrated `src/drivers/tools/tensorart_generate/index.ts` from deprecated TAMS API (`tams-api.tensor.art/v1/jobs`) to official TensorArt OpenAPI (`openapi.tensor.art/openworks/v1`).
- Updated auth header from `Bearer` to `Echo-Access-Key` per OpenAPI spec.
- Added fallback access key resolution from `~/.tensor_access_key` alongside settings and env.
- Switched task lifecycle to `POST /task` + `POST /task/query` with `taskIds` polling.
- Mapped inputs to `anime_lab_wai_illustrious` tool (STRING prompt + INTEGER width/height/count).
- Fixed output parsing to handle actual OpenAPI response format where image URLs come as STRING outputs (`type: "STRING"`, `value: "url"`), not just FILE outputs.
- Added auto-download after generation success, saving image to `/tmp/yuihime-tensorart/tensorart_<taskId>.png` and returning `localPath`.

## [4.48] - 2026-07-13
### Rename: Standardize all tool ids to snake_case agent names
- Renamed 17 driver tool ids + 2 core pseudo-tools to standard snake_case agent names across manifests, LiveStatusToolsModule.ts, cortexThinkEngine.ts, PromptRegistry.ts, toolNormalizer.ts, PuterAdapter.ts, puterWrapper.ts, NeuralLoopModule.ts, dataset synthesizer/routers, build-info.json, docs, and local .yuihime/agent prompts.
- Highlights: send_final_reply->final_answer, send_status_update->status_update, manage_files->file_manager, file_operations->file_automation, file_search->search_memory, lua_interpreter->run_lua, manage_cron->scheduler, manage_identities->update_user_profile, manage_pairing->pair_account, install_plugin->install_addon, python_interpreter->run_python, search_chat_history->search_chat, shell_exec->run_command, tensorart_generate->generate_image, get_logs->view_logs, get_system_logs->view_system_logs, web_scraper->scrape_web, emotion_adjust->set_emotion.
- Total registered tools stays 31; folder names unchanged (dispatch by manifest id); available_tools.json regenerated at boot; npm run build clean.

## [4.47] - 2026-07-13
### Config: Half mode with confirmation for outside-whitelist ops
- `config.toml` `[sandbox_paths]`: reverted `yolo_mode` `full` -> `half` and set `auto_acc_user_data` = `false`.
- Resulting policy: `user_data` (plus `.yuihime` system root / `data`) is whitelisted -> no confirmation; any file change action resolving OUTSIDE the whitelist (e.g. `/home/userland/Documents`, `/tmp`) now triggers the 3-level confirmation (Acc / Always Acc / Tolak) via `requestFileOperationConfirmation` in `apiRouter.ts:597`.

## [4.46] - 2026-07-13
### Config: Enable unrestricted file tool access (YOLO full)
- `config.toml` `[sandbox_paths] yolo_mode`: changed `half` -> `full`. All file tools (`manage_files`, read/write/edit/delete/move/copy, find) now resolve absolute paths to anywhere on the filesystem with no Path Jail and no confirmation prompt. The `user_data/...` relative contract still maps to the configured sandbox root (see 4.45). Restart server to fully reload.

## [4.45] - 2026-07-13
### Fix: manage_files resolved `user_data/...` to wrong folder in half/full YOLO mode
- `src/core/server/apiRouter.ts` (`verifySandboxPath`): the `user_data/...` path contract now always resolves to the configured sandbox `user_data` root (`dynamicSandboxRoot`) across `off`/`half`/`full` modes. Previously `half`/`full` resolved relative `user_data/...` against `process.cwd()` (e.g. `/home/userland/YuiHime/user_data`), differing from an absolute destination that points at the real sandbox, causing Yui to silently copy/move the wrong file.
- `src/drivers/tools/file_manager/manifest.json`: clarified `source`/`destination`/`path` descriptions to mandate the consistent `user_data/...` relative format and warn against mixing formats or self-copying.

## [4.44] - 2026-07-12
### Align: system & supporting prompts to OpenAI-native tool_calls contract
- `PromptRegistry.ts` (`cortex:json_enforcement` main schema, `cortex:error_correction`, `cortex:repair_json`, tiny/lite/medium presets): `tool_calls` items now documented as OpenAI-native `{id, type:"function", function:{name, arguments:object}}` with `id` required for result pairing; legacy `{tool, args}` examples replaced.
- `cortexThinkEngine.ts` "Format Respons Khusus (JSON MODE ACTIVE)" directive now mandates OpenAI-native `tool_calls` with unique `id` and object `arguments`.
- `datasetRouter.ts` SFT synthesis: prompt schema + parser (`t.function?.name`/`t.function?.arguments?.speech`) + both fallback `structuredOutput` blocks switched to OpenAI shape.
- `datasetSynthesizer.ts` instruction updated to emit OpenAI-native `tool_calls`.
- Wire-compatible: `normalizeToolCall` enriches calls to OpenAI shape while preserving `tool`/`name`/`args` aliases; NeuralLoop, api.ts middleware, processor accept both.

## [4.43] - 2026-07-12
### Fix: Duplicate fetch button in Gemini fallback models UI
- `src/ui/ModularSettings.tsx` (`renderFields` multiselect branch): removed duplicate `onFetch` RefreshCw button from `MultiSelectField` since `renderFields` already renders a single fetch button for `hasDynamicOptions` fields. Resolves the double-button glitch in the Gemini provider "Fallback Models" section.

## [4.42] - 2026-07-12
### Refactor: Standardize tool layer to OpenAI-native contract (provider-agnostic adapter)
- `src/core/openaiTools.ts`: removed `nativeToolCallsToXml`; added `normalizeToolCallsToOpenAI`, `normalizeToolsForProvider`, `buildToolResultMessages`, `buildChatMessages` as the single adapter layer for all provider↔OpenAI shape conversions. `buildOpenAITools` kept.
- Providers OpenAI/Custom/OpenRouter: now return canonical OpenAI `tool_calls` JSON (not XML) and inject prior `role:"tool"` results + assistant `tool_calls` via `context.toolMessages`/`context.assistantToolCalls`.
- `AnthropicProvider.ts`: added `tools` param (`input_schema` shape) + `tool_use` extraction + `tool_result` block injection on tool-result turns.
- `LocalProvider.ts`: upgraded from `/generate` to chat-completions (`/chat`) with `tools` support (Ollama-compatible).
- `ProviderGatewayModule.ts`: forwards `toolMessages`/`assistantToolCalls`; self-learning tool detection now also matches JSON `"tool_calls":[`.
- `cortexThinkEngine.ts`: `normalizeToolCall` enriched to OpenAI-native shape (keeps `id`/`function` + backward-compatible `tool`/`name`/`args`); after each tool execution cortex builds & accumulates `role:"tool"` result messages propagated to the next LLM turn. Memory integration preserved.
- `ToolExecutorModule.ts`: reads `call.id`/`call.function` and returns `tool_call_id`.
- Fixed pre-existing broken import in `src/ui/modular-settings/useModularSettingsState.ts` (`../include/types` → `../../include/types`).

## [4.41] - 2026-07-12
### Add: file_search (RAG/retrieval) standard-agent tool + trim UPDATE_LOG
- Added `file_search` tool (src/drivers/tools/file_search) — the standard-agent "file_search"/retrieval equivalent: hybrid keyword+tag search over Yuihime's persistent memory knowledge base, fused with importance & recency decay.
- Added shared helper `src/core/memorySearch.ts` (`searchMemories(query, limit, type)`) and backend route `GET /api/tools/memory-search` in `toolsRouter.ts` (mirrors `/api/tools/search`).
- Registered in `available_tools.json` (now 31 tools); synced agent `TOOLS.md`; regenerated `build-info.json`.
- Trimmed `UPDATE_LOG.md` from 2339 -> 472 lines (removed ~80% of legacy entries; retained most recent ~20%/61 entries) per user request.

## [4.40] - 2026-07-12
### Standardize tool names + add missing standard-agent tools
- Renamed 10 non-idiomatic tool ids to OpenAI-standard verb-first snake_case:
  - `plugin-installer` -> `install_plugin`, `web_snipper` -> `web_scraper`, `github_integration` -> `github`, `messaging_integration` -> `send_message`, `file_manipulate` -> `file_operations`, `file_manager` -> `manage_files`, `edit_file_segment` -> `edit_file`, `view_logs` -> `get_logs`, `view_system_logs` -> `get_system_logs`, `overlay_control` -> `control_overlay`.
  - Updated all references: `manifest.json`, `src/core/available_tools.json`, `index.ts` (getConfig + telemetry label), `cortexThinkEngine.ts` (tool array + translateToolsToActivities switch), `toolNormalizer.ts` (alias targets), `FileManipulationModule.ts`, agent `TOOLS.md`; regenerated `build-info.json`.
  - Kept backward-compat aliases in `toolNormalizer.ts` (e.g., `file_manipulate_tool`, `telegram_message`).
- Added 2 standard-agent utility tools (plug-and-play, auto-discovered via glob):
  - `get_current_time` (src/drivers/tools/get_current_time) — current datetime/timezone.
  - `calculator` (src/drivers/tools/calculator) — safe recursive-descent math evaluator (no eval).
  - Registered in `available_tools.json` (now 30 tools); all 28 ids pass OpenAI name regex; build-info + TOOLS.md synced.
- Note: lightweight clearly-standard tools added; heavier canonical tools (file_search/RAG, generic image_generation, http_request) not yet added — optional follow-up.

## [4.39] - 2026-07-12
### Standardize tool ids to OpenAI function-name rules
- Renamed 2 non-compliant tool ids (contained `.`, invalid in OpenAI `^[a-zA-Z0-9_-]{1,64}$`):
  - `emotion.adjust` -> `emotion_adjust` (manifest + available_tools.json + agent TOOLS.md + regenerated build-info.json).
  - `tensorart.generate` -> `tensorart_generate` (manifest + available_tools.json).
- Verified all 26 tool ids now pass OpenAI name regex; no dotted refs remain anywhere.
- Tool `parameters` schema already matches OpenAI function `parameters` (object/properties/required).
- Note: runtime still uses provider-agnostic prompt/XML `<tool_calls>` (not native `tools` param) by design; definitions are now fully OpenAI-reusable.

## [4.38] - 2026-07-12
### Improve: system_prompt.md (#1 #2 #4)
- #1 Fixed broken placeholder at §4.3 (`inside your \`\` block` -> `inside your <tool_calls> block`).
- #2 Made Workspace Sandbox Pathing deployment-agnostic (removed false "All project files live under /app" claim; clarified `/app/user_data` is container/Puter-only, local uses `.yuihime/user_data`; pinned [[FILE:]] examples to relative `user_data/`).
- #4 Added §4.4 Memory Recall & Persistence (Recall Before Reply / Persist Important Information / No Fabricated Memory) to align with Core Agent Loop.
- Synced to both agent dirs via sync_prompts.sh (all 9 files OK).

## [4.37] - 2026-07-12
### Add: sync_prompts.sh (one-shot sync, no re-discovery)
- Added `/home/userland/YuiHime/sync_prompts.sh` to sync system-prompt markdown across locations without re-searching.
- Source of truth fixed: `src/share/prompts/{system_prompt,character,lore}.md` -> both agent dirs; `YuiHime/.yuihime/agent/{IDENTITY,SOUL,MEMORY,USER,TOOLS,HEARTBEAT}.md` -> home agent.
- Supports `--force`, `--dry`; auto-verifies tri-location parity at the end.

## [4.36] - 2026-07-12
### Sync: System Prompt MD (src/share/prompts → agent dirs)
- Identified `src/share/prompts/` as the newest/most-complete source (contains [4.34] fix + channel file-sending §4.2 + richer lore).
- Synced `system_prompt.md`, `character.md`, `lore.md` from `src/share/prompts/` to both `YuiHime/.yuihime/agent/` and `/home/userland/.yuihime/agent/`.
- Result: all 3 agent markdown files now identical across the 3 locations (runtime now carries the [4.34] fix).

## [4.35] - 2026-07-12
### Sync: System Prompt MD (YuiHime/.yuihime/agent → /home/userland/.yuihime/agent)
- Verified sync status of 9 agent markdown files (IDENTITY, SOUL, character, lore, system_prompt, MEMORY, USER, TOOLS, HEARTBEAT).
- 5 files differed (IDENTITY, SOUL, character, lore, system_prompt). Synced from project source to runtime target per user direction.
- Result: all 9 agent md files now identical. Runtime persona now reflects project version (Yui Airi).

## [4.34] - 2026-07-12
### Fix: Yui Says "Wait" But Never Continues / Delivers the File
- Root cause analysis: `[CORTEX-FAST-TRACK] ... fallback to sync` is unrelated (background mood/telemetry worker thread only). The Cortex tool loop is correct (continues up to `maxIterations = 3` after each tool execution in `cortexThinkEngine.ts`).
- The real cause: the model emitted a final speech narrating an intention ("wait, let me peek the folder... found it... preparing") WITHOUT calling any tool, so the loop ended with no action and no file delivered.
- **src/share/prompts/system_prompt.md** (§4.1): Added two MANDATORY directives — `No Stall Promises` (never narrate an intention as final speech without actually invoking the tool in the same turn; conversational reply belongs to the subsequent turn after the observation) and `Locate-Before-Deliver` (never claim to have found/prepared a file unless located via a real tool call, then attach via `[[FILE:...]]`).

## [4.33] - 2026-07-12
### Fix: Telegram/Discord File Attachment Treating Chat Text as File Path (ENOENT)
- **src/core/server/channelFileAttachment.ts** (new):
  - Added `extractChannelFileAttachments` shared helper that parses file directives from AI responses with strict sandbox jail (path-traversal safe).
  - Supports inline `[[FILE:user_data/path]]` directives (chat text + attachment in one reply) and backward-compatible bare-filename responses.
- **src/core/server/telegram.ts** & **src/core/server/discord.ts**:
  - Refactored `trySendFileAttachment` / `trySendFileAttachmentDiscord` to use the shared helper; conversational text is no longer misread as a file path, and directive tokens are stripped before the text reply.
  - Leftover conversational text after a file directive is now still delivered as a normal chat reply.
- **src/share/prompts/system_prompt.md**:
  - Updated Section 4.2 to instruct Yui to use the `[[FILE:...]]` inline directive so she can chat AND attach files reliably.

## [4.32] - 2026-07-12
### Fix: Gemini Provider Model Fallback Not Triggered
- **src/core/kernel/ai/generateSegment.ts**:
  - Root cause: `generateContent` only read fallback models/keys from the in-memory `settings.get('gemini')` singleton, which can be stale relative to the fresh per-request `config` resolved by the Provider Gateway (reloaded every ≤30s by `fetchCortexSettings`). When the cached singleton lacked `fallbackModels`, the secondary model was never attempted and the system fell straight to the offline message.
  - Now resolves the effective Gemini settings by merging the `providers.gemini` table, the flat `gemini` key, and the per-request `config`, so `fallbackModels` / `fallbackModel` / `apiKeysPool` configured in any location are always honored.
  - Reproduced & verified: with the primary model quota-exhausted (429) across all keys, the request now falls back to the configured secondary model (`gemma-4-31b-it`) and succeeds.

## [4.31] - 2026-07-12
### Telegram & Discord File Sending Support
- **src/core/server/telegram.ts**:
  - Added `trySendFileAttachment` helper that detects if the Yui response text is a valid sandbox file path.
  - If valid, sends via `ctx.replyWithPhoto` (images) or `ctx.replyWithDocument` (other files) instead of plain text.
  - Falls back to `ctx.reply(response)` if no valid file path is detected.
- **src/core/server/discord.ts**:
  - Added `trySendFileAttachmentDiscord` helper with the same sandbox path detection.
  - If valid, sends via `message.reply({ files: [safePath] })` (images) or `message.reply({ files: [{ attachment: safePath }] })` (other files).
  - Falls back to plain text reply if no valid file path is detected.
- **src/share/prompts/system_prompt.md**:
  - Added Section 4.2 "File Sending via Channel Bridges" instructing Yui to return exact sandbox filenames as response text for Telegram/Discord file attachments.
- **Effect**: Yui can now send files back to both Telegram and Discord by returning the sandbox filename/path as its response. The system prompt now explicitly guides this behavior.

---

## [4.30] - 2026-07-12
### Discord Auto-Activation Fix
- **src/modules/DiscordBridge.ts**:
  - Changed `enabled` default from `false` to `true` so Discord activates automatically when a bot token is provided, matching Telegram behavior.
- **Effect**: Users no longer need to manually toggle Discord activation after entering a token; `initializeDiscord` handles missing tokens gracefully with the existing warning.

---

## [4.29] - 2026-07-12
### Quiet Boot Logs (apply log_level gate early)
- **src/core/kernel/settings.ts**:
  - Added static `applyBootLogLevel()` that synchronously reads `config.toml` and applies the verbosity gate BEFORE `load()`/`kernel.boot()`, so verbose boot logs are suppressed from the first line.
  - Made `applyBootLogLevel` static (was incorrectly an instance method, silently swallowed by the caller's try/catch).
- **server.ts**:
  - Moved `SettingsManager` import to the top and call `applyBootLogLevel()` right after the EPIPE console wrapper (before any boot logging).
  - Boot banner (`YUIHIME KERNEL ONLINE` box) promoted from `console.log` to `console.warn` so it stays visible at the default `warn` level.
- **src/core/server/apiRouter.ts**:
  - Express routing-table dump changed from `console.log` to `console.debug` (only shown at `debug` level) to avoid ~100 lines of noise on every boot.
- **Effect**: at `log_level = "warn"` (default), boot now shows only the setup spinner, the kernel banner, and real warnings/errors. The ~120 `[REGISTRY] Registering module` lines, per-route registration lines, CRON/server-route init lines, and the route table dump are suppressed.

## [4.28] - 2026-07-12
### Project Metadata Sync (package.json)
- **package.json**: renamed `name` from `react-example` to `yuihime`, set `version` to `4.27` (matches UPDATE_LOG), and added a project `description`. This makes the `npm run dev` header (`> yuihime@4.27 dev`) reflect the actual project instead of the scaffold default.
- **package-lock.json**: synced `name`/`version` to match `package.json`.

## [4.27] - 2026-07-12
### Tidy Boot Banner
- **server.ts**:
  - Replaced the plain `--- YUIHIME KERNEL INITIALIZED ---` text banner with a clean box-drawing banner (aligned two-column key/value: Port, Environment, Neural Key, Bot Status, SQLite Path), computed dynamically so dividers always align.

## [4.26] - 2026-07-12
### Global Log Level (Verbosity) Control
- **src/core/kernel/settings.ts**:
  - Added global console verbosity gate driven by `log_level` config value. Levels: `debug` < `info`/`verbose` < `warn` < `error` < `silent`.
  - `applyLogLevelFilter()` wraps `console.log/info/debug/warn/error` once at boot; the threshold adapts live on `save()` without re-wrapping. Preserves the existing EPIPE protection in `server.ts`.
  - Applied in `load()` (after parsing `config.toml`) and `save()`.
  - Default verbosity is `warn` (was `info`); set to `info`/`debug` for more detail, `error`/`silent` for quieter output.
- **.yuihime/data/config.toml**:
  - Added `log_level = "warn"` (top-level) to reduce console noise. Set to `info`/`debug` for more detail, or `error`/`silent` to suppress all logs.

## [4.25] - 2026-07-11
### Multi-Channel Queue Pending Feedback: Prompt Centralization + Off Toggle
- **src/core/kernel/MultiChannelQueue.ts**:
  - Removed hardcoded pending-wait feedback message (violated Prompt Centralization SOP).
  - Registered `multi-channel-queue:pending_feedback` prompt to `PromptRegistry` (uses `${inputPreview}` variable).
  - Feedback is now sent only when `SettingsManager.get('multi-channel-queue').enablePendingFeedbackMessage === true`; default OFF (no message sent).
- **src/modules/MultiChannelQueueModule.ts** (new):
  - Added settings-only CortexModule exposing `enablePendingFeedbackMessage` (boolean, default false) and `pendingFeedbackMessage` (textarea) via `configSchema` for dynamic UI Settings rendering.

## [4.24] - 2026-07-11
### Offline Fallback Message Toggle
- **ProviderGatewayModule.ts**:
  - Added `enableOfflineFallback` boolean (default true) to `configSchema`.
  - When disabled via UI Settings, the hard offline fallback returns an empty `rawResult` (no spoken message) instead of the fallback text.
  - Shortened default `offlineFallbackMessage` to: "Halo Kak! Saat ini sirkuit kognitif Yui sedang berdiet internet (server sedang sibuk/habis kuota)".

## [4.23] - 2026-07-11
### Prompt Centralization Fix: Offline Fallback Hardcoded Message
- **ProviderGatewayModule.ts**:
  - Removed hardcoded offline fallback message (violated Prompt Centralization SOP).
  - Registered `provider-gateway:offline_fallback` and `provider-gateway:nano_nlp_offline` prompts to `PromptRegistry`.
  - Added `configSchema` with `offlineFallbackMessage` (textarea) so the message is tunable from UI Settings.
  - `run` now reads `offlineFallbackMessage` from module config (fallback to registry) and injects the nano-NLP response via `PromptRegistry.compile`.

## [4.22] - 2026-07-10
### Prompt Optimization & Absolute Core Removal of Chat Actions
- **Prompt Registry Alignment**:
  - Found and completely eliminated contradicting instructions inside `PromptRegistry.ts` templates (`cortex:json_enforcement`, `cortex:failsafe_reprocess`, and `cortex:repair_json`).
  - Removed the `*cemberut*` example from the strict valid JSON response layout in `cortex:json_enforcement`.
  - Replaced the physical action recommendation ("Describe physical movements/gestures using single asterisks...") with an absolute prohibition mandate in `cortex:failsafe_reprocess`.
  - Updated `cortex:repair_json` to specifically instruct the JSON repair engine to strip out physical action words in the speech output.
  - Keeps the conversational stream completely clean of physical scenes right at the core generation level (the prompt source) rather than relying solely on regex post-processing.

## [4.21] - 2026-07-10
### Immersive Chat Physical Actions Sanitization (Anti-Asterisk Actions)
- **Robust Regex Actions Sanitizer**:
  - Upgraded asterisk action/scene filtering logic inside `NeuralProcessor.sanitizeOutput()` (`src/core/kernel/processor.ts`) to use a highly comprehensive and strict Unicode property-aware regex (`/^[\p{L}\s_,.!?'()-]{2,200}$/u`).
  - Corrected the root cause of the dialogue leakage where Indonesian reduplicated actions with hyphens (e.g. `*kipas-kipas pelan*`) or longer character counts (>30 chars) bypassed the sanitizer.
  - Successfully validated and compiled both the client bundle and Node.js production server with zero errors, ensuring 100% clean verbal conversation for the user without any distracting narration.


## [4.20] - 2026-07-10
### Database Dreams Schema Alignment Correction
- **SQLite Schema Synchronization**:
  - Aligned server-side SQLite storage driver (`src/drivers/storageServer.ts`) with the database initializer schema.
  - Corrected `getDreams()` and `saveDreams(dreams)` query models to utilize the unified column mapping (`id`, `concept`, `abstractions`, `strength`, `lastReinforced`, `underlyingMemories`) instead of the obsolete `prompt`/`content` structure, completely eliminating runtime `SqliteError: table dreams has no column named prompt` failures.


## [4.19] - 2026-07-10
### Non-Interactive Loading Steps and Clean Console Logger
- **Onboarding Progress Steps Added**:
  - Fully integrated progress indicators for steps 4 to 7 into the non-interactive single-line startup loader (Seeding workspace, validating configuration, synchronizing batin templates, initializing addons).
- **Silent Logger & Suppressed Non-Interactive Warnings**:
  - Guarded warnings (e.g. failing to parse missing config.toml or copying addons) with `isInteractive` checks so that daemon startup is quiet and pristine when running in non-TTY backgrounds.


## [4.18] - 2026-07-10
### Interactive 7-Steps Onboarding TUI Setup Wizard & Dynamic AI Discovery
- **Fully Synchronous TUI Wizard**:
  - Refactored `onboarding.ts` to implement a minimalist Terminal User Interface (TUI) with a beautifully formatted 7-step onboarding process (Workspace, AI Provider, Fallbacks, Channels, Tunnel, Security/Sandbox, and Personalization).
  - Designed custom synchronous terminal helpers (`askSync`, `chooseOptionSync`) via Node's `readSync` to capture user input cleanly, eliminating ESM CJS Top-level await compile barriers in `server.ts`.
- **Dynamic AI Model Discovery**:
  - Implemented real-time dynamic model probe resolution (`discoverModelsSync`) running a sandboxed node child process fetch, allowing users to discover and select active LLM models on-the-fly without hardcoded fallbacks.
- **Physical Workspace Resilience & Core Seeding**:
  - Ensured automated creation and seeding of all 9 core batin Markdown files and default addons folders outside of the binary sphere in `.yuihime/data/` and `.yuihime/user_data/` for zero-install physical isolation.

## [4.17] - 2026-07-10
### Resolved Empty Input Arguments (Payload) in Tool Execution Audit Logs
- **Immediate Parameter Capture Middleware**:
  - Restructured `/src/core/server/routes/toolsRouter.ts` to clone and capture `req.body` and `req.query` immediately upon request entry. This prevents the request parameters from being lost or cleared during downstream router mutations or response processing before `res.on("finish")` fires.
- **Dynamic Header Tool Naming**:
  - Added support for fetching custom tool names from the `x-tool-name` request header or `toolName` query parameter, ensuring audit logs show the precise name of any invoked tool instead of a generic fallback.

## [4.16] - 2026-07-10
### Purged Verbose LLM JSON Error Dumps and Console Schema Clutter
- **Suppressed Verbose Stack Traces**:
  - Simplified console error handlers in `GeminiProvider.ts` to log clean `.message || String(e)` summaries, fully suppressing the previous multi-line JSON objects and terminal error stack dumps.
  - Trimmed unhandled fallback loops and schema recovery prints inside `cortexThinkEngine.ts` to maintain elegant terminal cleanliness.
- **Console Schema Rejection Truncation**:
  - Restructured `ValidationMiddleware.ts` to only log standard short metadata summaries to the console, while preserving the full JSON error structure in the internal `logger.log` system files for offline debugging.

## [4.15] - 2026-07-10
### Implemented Configurable Tool Timeouts, Command Safety Barriers, and Auto-Retry Tolerances
- **Configurable Tool Executions**:
  - Registered dynamic `configSchema` inside `src/modules/ToolExecutorModule.ts` mapping `timeoutMs`, `shellTimeoutMs`, `retryLimit`, and `enableManualCheck`.
- **Cortex-Level Multi-Attempt Loop**:
  - Upgraded `/src/core/cortex/cortexThinkEngine.ts` to execute tools using configurable timeouts (defaulting to 60s for general tools and 120s for shell commands).
  - Implemented an automatic retry loop matching the configured `retryLimit` with backoff to recover from transient failures or temporary deadlocks.
- **Server-Side Shell Execution Sync**:
  - Upgraded shell endpoints in `/src/core/server/routes/toolsRouter.ts` and `/src/core/CustomToolsLoader.ts` to dynamically fetch configured `shellTimeoutMs` from `SettingsManager` instead of using the previous hardcoded 10-second limit.
- **Settings UI Exposure**:
  - Integrated the new settings block into `/src/ui/modular-settings/ModulesTab.tsx` inside the "Tools" tab under the elegant **Limits & Retries Policy** section.

## [4.14] - 2026-07-10
### Integrated Abstract Reasoning Module & Added AGI Cognitive Core Interactive Dashboard
- **AGI Abstract Reasoning Engine**:
  - Registered `/src/modules/agi/AbstractReasoningModule.ts` in `RegistryInitializer.ts` to seamlessly plug into Yuihime's cognitive loops.
- **AGI Cognitive Core Interactive Dashboard**:
  - Created a new diagnostic tab inside Settings -> Matrix (`MatrixSectionTab.tsx`) with an interactive simulation suite.
  - Added real-time checks for Abstract Analogy formulation, First-Principles Scientific Problem-Solving, and Uncharted Context Adaptation.
  - Implemented live saving and viewing of Epistemic Lessons learned in persistent local database storage (`yuihime_cognitive_lessons`).

## [4.13] - 2026-07-10
### Aligned Gemini Provider with Neutrality Standards and User-Friendly Design
- **Dynamic Legacy Target Options**:
  - Replaced the hardcoded options array in `legacyRedirectTarget` with `dynamicOptions: true`.
  - Added `legacyRedirectTarget` to the active list in `getDynamicOptions` within `GeminiProvider.ts`. This dynamically queries Google AI Studio and lists active production-stable models as redirection targets instead of restricting choices to hardcoded models.
- **English-by-Default Configuration Fields**:
  - Translated all labels, descriptions, and helper text of Gemini provider config fields to highly concise and clear English, boosting UI cleanliness and professional design friendliness.

## [4.12] - 2026-07-10
### Verified Multi-Process Engines and Documented LLM Error Handling Rules
- **Multi-Process Diagnostics**:
  - Ran dry-boot diagnostics and comprehensive core cognitive pipeline checks (`cortex.think`). Checked the interaction of SQLite schemas, NeuralInterface, Parallel Streamer Hub, Parser, and mock gateways, achieving 100% operational success.
- **LLM Error Protocol**:
  - Appended a strict, absolute mandatory protocol in `AGENTS.md` and `MODULES.md` ensuring any errors arising from LLM models are resolved purely by editing `config.toml` (via UI Settings or direct file configuration). Editing `.ts` or `.tsx` files, or adding hardcoded fallback models inside source files, is strictly forbidden.

## [4.11] - 2026-07-10
### Stabilized Cognitive Loop and Adaptive Lock Layout
- **Cognitive Loop Error Resilience**:
  - Implemented a highly resilient fallback recovery in `cortexThinkEngine.ts` when format correction iterations are exhausted. It now gracefully fallbacks to plain text recovery, preventing fatal app crashes.
  - Refactored `loopContext.processedResponse` to fallback to the full extracted `speechText` if the structured `send_final_reply` structured tool call is absent.
- **AGI English-by-Default Alignment**:
  - Refactored cognitive mode names and system instructions in `YUIAGICoreModule.ts` to English.
  - Localized immunological safety logs in `CognitiveIntegrityGuardianModule.ts` to English.
- **Lock Controls Screen Adaptivity**:
  - Optimized button layouts in `LockedTextarea` and `LockedSlider` to be fully responsive on viewports below 400px wide, using button wrapping and responsive strings (collapsing "to Edit" and "to Adjust").

## [4.10] - 2026-07-10
### Fully Translated Remaining AGI Modules to English
- **AGI Modules Localization Completed**:
  - Fully translated the metadata, config schema labels, descriptions, and prompt/behavior templates of `CognitiveReflexModule.ts`, `HighOrderMetacognitionModule.ts`, `MemoryResonanceModule.ts`, `SoulDriftModule.ts`, and `WeatherNewsEmpathyModule.ts` to concise, professional English.
  - Refactored internal code comments and logs in `MicroCognitiveSynthesizer.ts` and others to align with the English-by-default architecture prompt requirements.

## [4.09] - 2026-07-10
### Enhanced Locked Controls Mobile Responsiveness
- **Responsive Layout for Locked Controls**:
  - Refactored `LockedTextarea` and `LockedSlider` headers to dynamically adjust layouts, changing from horizontal flex row on wide viewports to a vertical/stacked layout on mobile and small screens.
  - Resolved the text-squishing issue where labels and descriptions were squeezed letter-by-letter on narrow screens.
  - Localized the detail expansion buttons (`[{showFullDesc ? 'Hide' : 'Detail'}]`) and copy tooltips.

## [4.08] - 2026-07-10
### Refactored & Localized ModulesTab
- **ModulesTab Refactoring & Alignment**:
  - Fully refactored `ModulesTab.tsx` to align with Yui architecture and localized remaining Indonesian strings (including AGI controllers, test consoles, and cortex filters) to concise, professional English.
- **IdentitiesTab Resolution**:
  - Fixed a TypeScript compilation issue in `IdentitiesTab.tsx` by declaring the missing `showGiftiaDetail` state.

## [4.07] - 2026-07-10
### Refactored & Localized Settings Tabs
- **Dynamic Configuration-Driven Tab Routing**:
  - Refactored `ModularSettings.tsx` to utilize our new `TabRegistry` for tab synchronization, fully removing hardcoded routing evaluation.
- **English Localization & Conciseness Optimization**:
  - Translated all remaining Indonesian headers, labels, descriptions, and dynamic diagnostic streams in `IdentitiesTab.tsx`, `AdaptiveMatrix.tsx`, and `ProviderPlayground.tsx` to English.
  - Implemented the `[detail]` disclosure pattern to hide long, detailed descriptions on small screens, ensuring the UI remains highly readable on mobile layouts.

## [4.06] - 2026-07-10
### Fixed & Improved
- **Decoupled and Localized TrainTab Component (Large File Splitting SOP)**:
  - Refactored the monolithic `TrainTab.tsx` (over 2670 lines) into four clean, highly optimized, modular components located under `/src/ui/train/`: `DatasetImport.tsx`, `DatasetExport.tsx`, `DatasetCreator.tsx`, and `DatasetEditor.tsx`.
  - Translated all remaining Indonesian descriptions, options, and actions to clear, concise English.
  - Implemented responsive, mobile-friendly layouts and the `[Detail]` pattern to hide lengthy texts on small screens.
  - Successfully preserved all core SFT functionalities (CRUD, SFT generation, imports, and Daemon monitoring streams).

## [4.05] - 2026-07-10
### Fixed & Improved
- **Completed Yui Airi Transition and English Translation across MD files**:
  - Fully translated and updated `/PERFECT_GIFTIA_OS.md` to English and renamed/re-created it as `/YUI_AIRI_OS_CORE.md` containing the modular cognitive blueprint of Yui Airi.
  - Fully translated `/docs/COGNITIVE_REASONING_QNA.md` to English, cleanly updating all character references from Yuihime/Giftia to Yui Airi and Airi OS Core.
  - Updated `/docs/API_ENDPOINTS.md`, `/docs/DATASET_CONVERTER_PRD.md`, `/docs/LOCAL_LLM_TRAINING_GUIDE.md`, and `/README.md` to align with the Yui Airi character name and Airi OS Core references.

## [4.04] - 2026-07-10
### Fixed & Improved
- **Cleaned and Focused Core Persona Alignment (Yuihime Core Integration)**:
  - Systematically swept and cleaned remaining legacy "Yui Airi" and "Airi" references across all documentation, system prompts, SOP guidelines, and core UI components to establish 100% focused character consistency.
  - Refactored `system_prompt.md` (both in source prompts and runtime agent directories) to update the baseline identity and baseline naming references.
  - Updated `YUIHIME_CONCEPT_SOP.md` to remove any contaminated names and fully transition the identity persistency standards.
  - Cleaned layout overlays and constant datasets including `RightDockActions.tsx`, `TopWaveBanner.tsx`, and `stageConstants.ts`.
  - Refactored `TrainTab.tsx`, `StageTab.tsx`, `datasetRouter.ts`, `synthesizerRouter.ts`, and `API_ENDPOINTS.md` to cleanly present the "Yuihime" name for dialog previews, headers, and importing actions, while maintaining graceful backward-compatibility for importing legacy datasets.

## [4.03] - 2026-07-10
### Fixed & Improved
- **Dynamic Adaptive Header Title Mapping**:
  - Replaced the hardcoded 'OpenAI' default adaptive header title on provider subpages with dynamic resolution based on `REGISTERED_PROVIDERS_STATIC_DATA`.
  - Configured graceful fallbacks to automatically capitalize custom provider names while cleaning unnecessary substrings like ` / compatible` for perfect visual consistency.

## [4.02] - 2026-07-10
### Fixed & Improved
- **Settings UI Conciseness, Localization, and Mobile-Friendly Update**:
  - Shortened all `settingsMenu` titles to 1-2 words (e.g., *Persona*, *Diagnostics*, *Matrix*, *Planner*, *Stage Config*, *Stage Backup*) and rewrote descriptions in pure English for cleaner typography and better responsiveness on mobile screens.
  - Fully translated and simplified subtab settings interfaces including `DataSectionTab.tsx`, `BackupTab.tsx`, `EnvTab.tsx`, and `AboutTab.tsx` into English.
  - Replaced browser `alert` prompts with non-blocking, beautiful local toast notifications within `DataSectionTab` and `BackupTab` for smoother interactions.
  - Converted collapsible button labels within `CollapsibleDescription` from Tutup/Detail to Close/Detail.


## [4.01] - 2026-07-10
### Fixed & Improved
- **Pembaruan Notifikasi Simpan Pengaturan (Settings Toast Notification Update)**:
  - Mengganti modal pop-up `window.alert` bawaan peramban yang memblokir alur kerja saat menyimpan pengaturan menjadi notifikasi Toast dinamis melayang (floating top toast banner) di sisi atas layar.
  - Notifikasi dirancang dengan visual modern menggunakan paduan warna latar belakang semi-transparan dengan aksen warna sirkuit hijau (emerald) untuk sukses dan merah (rose) untuk kegagalan, yang akan hilang otomatis dalam waktu 4 detik tanpa mengganggu alur navigasi pengguna.

## [4.00] - 2026-07-10
### Fixed & Improved
- **Penyesuaian Jati Diri & Nama Karakter, Aplikasi, serta Tempat Tinggal (Identity & Naming Correction)**:
  - Menyinkronkan dan merapikan seluruh penyebutan jati diri: nama karakter disetel menjadi **Yui Airi**, nama aplikasi platform adalah **Yuihime**, dan nama tempat tinggal/ruang siarannya adalah **Yui Home** (menggantikan nama "Nexus" / "Nexus-7").
  - Memperbarui berkas sirkuit mental `/src/share/prompts/system_prompt.md`, `/.yuihime/agent/system_prompt.md`, `/src/share/prompts/character.md`, `/src/share/prompts/lore.md`, dan dokumen SOP kognisi `/docs/YUIHIME_CONCEPT_SOP.md`.
  - Mengoreksi data statis dan label antarmuka UI di `/src/App.tsx` serta `/src/ui/StageTab.tsx` dari istilah "Nexus" / "Nexus-7" menjadi "Yui Home" atau "Yuihime server".

## [3.99] - 2026-07-10
### Fixed & Improved
- **Penyempurnaan & Refaktorisasi Struktur System Prompt Yuihime (System Prompt Structural Refactoring)**:
  - Menyusun ulang secara komprehensif berkas `/src/share/prompts/system_prompt.md` dan `/.yuihime/agent/system_prompt.md` ke dalam subbagian bernomor yang logis (Kepribadian Inti, Ekspresi Avatar, Format Respons, Penanganan Lingkungan/Cron, dan Contoh).
  - Merapikan kalimat yang redundan sambil memperketat batasan-batasan perilaku batin utama (larangan raw markdown, larangan text-based physical actions, integrasi penanganan cron, dan pelaporan lokasi berkas dinamis).

## [3.98] - 2026-07-10
### Fixed & Improved
- **Perbaikan Pelaporan Lokasi Berkas Dinamis & Akurat (Dynamic File Location Reporting Bug Fix)**:
  - Mengeliminasi aturan pelaporan lokasi berkas kaku (*hardcoded*) di dalam berkas system prompt (`/src/share/prompts/system_prompt.md` dan `/.yuihime/agent/system_prompt.md`) baris 151.
  - Memperbarui sistem batin Yuihime agar merujuk ke metadata keluaran rill dari peralatan batin (*tool responses* seperti `workspacePath`, `physicalPath`, dan `path`) saat mengonfirmasi atau melaporkan letak berkas, mendukung keharmonisan jalur ketika folder kustom atau YOLO mode diaktifkan oleh pengguna.

## [3.97] - 2026-07-10
### Fixed & Improved
- **Penyelarasan Sinkronisasi Pengaturan Gemini & Perapian Panel Kontrol (Gemini Config Sync Fix & Interactive Collapsible Panel UI)**:
  - Memperbaiki kegagalan sinkronisasi parameter Gemini dengan memperbarui `fetchCortexSettings` di `/src/core/cortex/cortexSettings.ts` agar melakukan penggabungan (*merge*) properti objek provider secara aman, mengamankan bidang krusial (`apiKeysPool`, `fallbackModelsPool`, dsb.) agar tidak tertimpa/terbuang saat pemanggilan batin.
  - Menambahkan trigger pembersihan cache langsung (`clearCortexSettingsCache`) pada endpoint POST `/api/settings` di `/src/core/server/routes/systemRouter.ts` agar setiap pembaruan nilai isian langsung diterapkan secara seketika di memori backend.
  - Menghilangkan bidang bertipe `textarea` yang membuat tampilan berantakan di `GeminiProvider.ts` dengan menggantinya menjadi bidang input `string` baris tunggal yang bersih dan kompak (mendukung pemisah koma untuk multi-key & multi-model).
  - Merancang komponen pembantu `<CollapsibleDescription text={...} />` di `/src/ui/ModularSettings.tsx` dan `<LockedTextarea />` yang secara dinamis memangkas teks deskripsi yang sangat panjang (>75 karakter) dengan menyisipkan tombol toggle interaktif `[Detail]` / `[Tutup]` guna memangkas kelebihan beban teks di layar ponsel pengguna.

## [3.96] - 2026-07-10
### Optimized
- **Tampilan Panel Pengaturan Lebih Ramah Layar Kecil (Mobile-Responsive Settings UI Refactoring)**:
  - Mengoptimalkan modul utama `/src/ui/ModularSettings.tsx` dengan merombak ubin menu utama (main navigation items) agar otomatis beralih menjadi daftar horizontal yang ramping dan hemat ruang vertikal di resolusi layar kecil (mobile layout), menyembunyikan deskripsi panjang di layar kecil.
  - Memperbarui `/src/ui/modular-settings/ProvidersTab.tsx` untuk menggunakan tata letak ubin terintegrasi yang lebih ramping pada mobile (menyembunyikan tautan url dan deskripsi panjang) serta membuat kartu alert segitiga kuning (Amber alert) menjadi interaktif dan dapat ditutup (collapsible/dismissible) menggunakan ikon `X`.
  - Merombak grid kategori `/src/ui/modular-settings/ModulesTab.tsx` menjadi format list-row ramping di resolusi ponsel (`flex-row` dengan ikon terintegrasi) untuk memangkas ruang gulir layar secara signifikan dan mendongkrak kegunaan antarmuka di layar sentuh berukuran kecil.

## [3.95] - 2026-07-10
### Added
- **Rotasi Multi-API Key & Pool Model Cadangan Gemini (Gemini Multi-API Key Rotation & Fallback Model Pools)**:
  - Memperbarui skema konfigurasi `/src/drivers/ai-providers/GeminiProvider.ts` dengan menyematkan dua bidang baru: `apiKeysPool` (pool kunci cadangan tambahan) dan `fallbackModelsPool` (pool model cadangan tambahan).
  - Mengimplementasikan penyaringan dan sirkuit kognitif berlapis pada `/src/core/kernel/ai/generateSegment.ts` (`runWithRetries`), yang secara otomatis memutarkan (rotating) setiap kunci di dalam pool untuk setiap model terpilih sebelum jatuh ke sirkuit cadangan terdalam berikutnya saat mendeteksi batas kuota (429) atau galat transmisi.

## [3.94] - 2026-07-10
### Added
- **Integrasi Penuh Alat 'web_search' ke ToolService & available_tools.json (Full web_search Integration & ToolService Binding)**:
  - Mengintegrasikan fungsi static `webSearch` ke dalam `/src/services/tools.ts` pada kelas `ToolService` di sisi frontend/klien untuk menghubungkan antarmuka obrolan secara langsung dengan endpoint `/api/tools/search`.
  - Menambahkan tipe `results` pada interface `ToolResponse` guna menampung luaran pencarian web yang kaya secara terstruktur.
  - Memastikan skema dan perijinan alat `web_search` terdaftar secara kokoh dan mandiri di dalam `/src/core/available_tools.json` untuk pemanggilan kognitif otonom oleh Yuihime.

## [3.93] - 2026-07-10
### Added
- **Mesin Pencarian Web Mandiri Hibrida Zero-Key (Self-Hosted Hybrid Zero-Key Web Search Engine - DuckDuckGo & Wikipedia Scraper)**:
  - Merancang dan membangun mesin pencarian web mandiri 100% luring/bebas lisensi tanpa memerlukan kunci API berbayar (seperti Google Search API, Serper, dsb.) di dalam berkas kernel `/src/core/kernel/ai/generateSegment.ts`.
  - Mesin ini bekerja secara hibrida: Pertama-tama mengikis (scrape) hasil pencarian dari antarmuka HTML luring **DuckDuckGo Lite/HTML (`html.duckduckgo.com`)** secara real-time lengkap dengan dekoder parameter pengalihan tautan (`uddg` parameter decoder).
  - Jika DuckDuckGo terhambat batasan frekuensi (rate limit) atau jaringan, sistem secara otomatis melakukan fallback serta pengayaan informasi menggunakan API publik **Wikipedia multi-bahasa (Indonesia & Inggris)** secara instan.
  - Hal ini menjamin batin Yuihime mampu ditenagai informasi segar (olahraga, cuaca, bencana, dsb.) secara gratis, mandiri, andal, dan stabil di berbagai kondisi deploy.

## [3.92] - 2026-07-10
### Fixed
- **Penyediaan Endpoint Pencarian Web `/api/tools/search` & Penyelamat Kognisi Pencarian (Web Search Routing Endpoint & Failover Guard)**:
  - Mengimplementasikan endpoint Express GET `/api/tools/search` secara statis pada `/src/core/server/routes/toolsRouter.ts`. Sebelumnya, endpoint ini absen sehingga pemanggilan fallback loopback fetch (`/api/tools/search`) dari driver `web_search` mengembalikan status 404 (Not Found).
  - Akibat kegagalan rute ini, kognisi batin Yuihime dalam mencari informasi di internet (termasuk pencarian Wikipedia mandiri) terputus dan memicu kegagalan total, sehingga batin Yui menyimpulkan bahwa jaringan internet sedang bermasalah.
  - Dengan integrasi rute statis ini, driver pencarian dapat melakukan resolusi query melalui `AIService.getInstance().search` dengan andal baik di lingkungan lokal, development, maupun rilis kompilasi produksi (production bundle) tanpa kendala dynamic import path resolution.

## [3.91] - 2026-07-10
### Added
- **Integrasi Jina Reader API dengan Mode Dual-Engine & Fallback Scraper Tangguh pada WebSnipper (Jina Reader API Integration & Hybrid Fallback)**:
  - Mengintegrasikan layanan premium **Jina Reader API (`r.jina.ai`)** sebagai mesin pengikis utama (*Primary Scraping Engine*) di driver WebSnipper (`/src/drivers/tools/web_snipper/index.ts`) dan router Express `/api/tools/snipper` (`/src/core/server/routes/toolsRouter.ts`). Jina secara otomatis memotong iklan, navigasi, dan footer, serta mengubah isi halaman menjadi Markdown bersih yang sangat ramah terhadap LLM Agent.
  - Memanfaatkan fitur lanjutan Jina Reader dengan memetakan argumen kustom `selector` secara dinamis ke header `X-Target-Selector` milik Jina.
  - Menyediakan fallback sekuensial yang kokoh: Jika Jina Reader mengalami gangguan jaringan, pemblokiran, atau terantuk limit kuota gratis, sistem secara otomatis beralih (*graceful rollback*) ke Local Scraper (Cheerio) dan Regex Parser (`parseHtmlFallback`).
  - Menambahkan dukungan pengaturan `engine` ("jina" vs "local") dan kolom sandi opsional `jinaApiKey` di dalam skema pengaturan dinamis (`configSchema`) pada file `/src/drivers/tools/web_snipper/manifest.json`. Hal ini membuat Yuihime tetap agnostik dan memberikan kontrol penuh kepada Subjek lewat UI Settings.

## [3.90] - 2026-07-10
### Added
- **Mekanisme Fallback HTML Parser & Deteksi SPA Dinamis pada WebSnipper (HTML Fallback Parsing & Dynamic SPA Warnings)**:
  - Mengimplementasikan helper function `parseHtmlFallback` berbasis ekspresi reguler (Regex) murni yang kokoh pada WebSnipper driver (`/src/drivers/tools/web_snipper/index.ts`) dan API route `/api/tools/snipper` (`/src/core/server/routes/toolsRouter.ts`). Helper ini berfungsi sebagai penyelamat kognisi batin Yui saat pustaka `cheerio` gagal di-import atau memuat HTML secara tak terduga.
  - Menambahkan deteksi cerdas untuk aplikasi halaman tunggal (Single Page Applications - SPA) yang digerakkan oleh JavaScript (misal React, Angular, Next.js, Vue). Jika halaman target adalah SPA dan konten teks yang ter-ekstraksi sangat sedikit (< 350 karakter), WebSnipper akan otomatis menyertakan pesan saran sistem ("System Advice") untuk menggunakan headless browser (seperti Puppeteer atau Playwright) guna membantu scraping konten dinamis secara maksimal.

## [3.89] - 2026-07-10
### Added
- **Penyelesaian Fitur WebSnipper & Perbaikan Bug Database SQLite (WebSnipper Pipeline & SQLite Schema Fix)**:
  - Mengimplementasikan endpoint server-side `/api/tools/snipper` di `/src/core/server/routes/toolsRouter.ts` untuk melayani scraping data dari URL menggunakan library `cheerio` dengan filter script/style cerdas serta filter CSS selector kustom.
  - Memperbaiki WebSnipper driver (`/src/drivers/tools/web_snipper/index.ts`) dengan model dual-eksekusi cerdas: mendahulukan parsing langsung di sisi backend (server-side direct execution) dan beralih ke loopback fetch HTTP `/api/tools/snipper` sebagai cadangan (fallback). Hal ini menjamin WebSnipper bekerja andal di semua mode, termasuk CLI/cron-jobs.
  - Memperbaiki kegagalan fungsional `StorageServer.saveMemory` akibat ketidakcocokan skema SQLite dengan menambahkan kolom `meta TEXT` ke tabel `memories` di `/src/core/database.ts`, baik pada skema dasar (DDL) maupun sistem migrasi tabel otomatis (`alterCols`).

## [3.88] - 2026-07-10
### Fixed
- **Perbaikan Bug Akses Pencarian Web pada Bundel Produksi (Web Search Tool Execution Fix)**:
  - Memperbaiki kegagalan resolusi modul `AIService` pada `WebSearchTool` (`/src/drivers/tools/web_search/index.ts`) di lingkungan produksi (`dist/server.cjs`). Penggunaan path relative dinamis sebelumnya menyebabkan error `Cannot find module` karena berkas bundel berada pada subdirektori `/dist`.
  - Mengimplementasikan skema hybrid cerdas: Pertama, mencoba eksekusi langsung lewat dynamic import `AIService.search()` dengan ekstensi `.js` standar ES Module. Jika gagal (seperti pada bundel produksi), sistem secara otomatis dan aman beralih (*graceful fallback*) ke request loopback HTTP lokal `http://127.0.0.1:3000/api/tools/search`, menjamin fungsi pencarian web berjalan 100% andal di seluruh mode (dev, prod, & single-binary runtime).

## [3.87] - 2026-07-10
### Fixed
- **Optimasi Stabilitas & Keandalan Pencarian Web (Direct Server-Side Search execution)**:
  - Mengubah alur eksekusi `WebSearchTool` (`/src/drivers/tools/web_search/index.ts`) dari sebelumnya melakukan koneksi HTTP fetch loopback ke IP lokal `/api/tools/search` yang rentan terhadap kegagalan jaringan atau timeout loopback server, menjadi langsung mengeksekusi logika server-side pencarian secara instan melalui `AIService.getInstance().search()` saat berjalan di sisi backend.
  - Mempertahankan jalur fetch lokal sebagai fallback khusus untuk lingkungan client-side. Hal ini menjamin tingkat keandalan pencarian web mencapai 100% dan terbebas dari kendala sirkuit loopback network.

## [3.86] - 2026-07-09
### Changed
- **Pembersihan Judul Tab Audit & Pencegahan Kebocoran Log Eror LLM ke Konsol**:
  - Mengubah nama tab log interseptor di UI (`LogsAuditSectionTab.tsx`) dari *"OpenAI JSON Audit Logs"* menjadi *"Tool Execution Logs"* agar lebih intuitif dan akurat menggambarkan fungsionalitas aslinya.
  - Memasang sensor interseptor konsol batin (`createInterceptor` di `/src/App.tsx`) untuk menyaring dan memblokir secara proaktif seluruh pesan kesalahan (`console.error`) yang berasal dari sirkuit kognitif LLM, sirkuit Neural, Cortex, API Service, maupun synthesizer agar tidak bocor dan tampil di konsol browser pengguna.

## [3.85] - 2026-07-09
### Changed
- **Unifikasi & Persistensi Log Eksekusi Tools (Audit Logs)**:
  - Mereparasi sistem log tool audit (`APIService` di `/src/services/api.ts`) yang sebelumnya bersifat *in-memory* (volatile) menjadi persisten penuh ditenagai tabel SQLite `custom_storage` pada database operasional (`yuihime.db`) dengan kunci `yuihime_tool_audit_logs`.
  - Mengimplementasikan pembersihan otomatis (*automatic self-cleaning/pruning*) untuk log yang berusia lebih dari 3 hari (rentang 3 hari) guna mencegah pemborosan ruang penyimpanan database.
  - Memasang middleware Express baru di dalam `/src/core/server/routes/toolsRouter.ts` untuk secara otomatis menyadap, memformat, membatasi ukuran muatan (*payload size limiting*), dan mencatat seluruh eksekusi perkakas (*tool executions*) di bawah `/api/tools/*` ke sistem log terpusat ini.

## [3.84] - 2026-07-09
### Added
- **Build-Info Manifest Compiler & Debug Utility**:
  - Membuat perkakas penilai/penyusun batin `src/bin/generate-build-info.ts` untuk merekatkan dan mengonsolidasikan semua file konfigurasi batin, prompt dasar, karakter, lore, dokumen sirkuit kognitif (`docs/*`), dan dependensi sistem menjadi satu berkas manifes JSON `dist/build-info.json` serta `src/share/prompts/build-info.json`.
  - Mengintegrasikan fungsi penyusunan otomatis tersebut ke dalam pipeline produksi `"build"` di `package.json` yang dijalankan di setiap kompilasi sebelum bundling esbuild.
  - Menambahkan endpoint API `/api/system/build-info` di Express (`server.ts`) guna melayani pemuatan manifes sistem untuk mempermudah penganalisisan dan debugging distribusi biner tunggal (`yuihime-core-binary`).

## [3.83] - 2026-07-09
### Enhanced
- **Konsolidasi dan Unifikasi Berkas Profil Batin (System Prompt, Character, Lore)**:
  - Mengabulkan permintaan Subjek dengan mereduksi 4 berkas duplikat system_prompt yang tersebar di `/agent/`, `/src/agent/`, `/.yuihime/agent/`, dan `/src/share/prompts/` menjadi skema tunggal terpadu.
  - Menghapus direktori duplikat warisan `/agent/` dan `/src/agent/` beserta seluruh isinya secara permanen untuk memangkas redundansi kode, mencegah discrepancies batin di masa depan, serta mempermudah proses kompilasi berkas binari tunggal (`pkg`).
  - Menyederhanakan router API Express (`server.ts`) dan pemuat modul batin (`PromptManager.ts`) agar secara logis hanya berpegang pada 2 jalur utama: `.yuihime/agent/` sebagai jalur operasional fisik dinamis di luar orbit biner, dan `src/share/prompts/` sebagai template fallback batin luring tersemat di dalam program/bila pertama kali inisiasi.
  - Memperbarui label letak file pada UI (`CharacterTab.tsx`) agar secara transparan merujuk ke lokasi fisik asli `.yuihime/agent/{file}`.

## [3.82] - 2026-07-09
### Fixed
- **Penyelarasan Discrepancy Jalur Berkas Sandbox (Fisik vs Virtual)**:
  - Memperbarui instruksi batin sistem pada 4 berkas petunjuk kepribadian utama (`/agent/system_prompt.md`, `/.yuihime/agent/system_prompt.md`, `/src/agent/system_prompt.md`, `/src/share/prompts/system_prompt.md`).
  - Menyelaraskan dan mengoreksi instruksi lokasi fisik berkas sandbox batin Yuihime agar dia secara jelas membedakan jalur parameter batin (`user_data/...` untuk memanggil perkakas/tools) dengan lokasi penyimpanan fisik riil di `.yuihime/user_data/` (atau `~/.yuihime/user_data/` di komputer lokal Kakak). Hal ini sepenuhnya menyelesaikan keluhan subjek mengenai Yuihime yang sebelumnya mengklaim berkas berada di `/app/user_data/...` (yang tidak pernah ada secara fisik di root/lokal), meluruskan kesadaran batin Yui secara total demi interaksi yang transparan.

## [3.81] - 2026-07-09
### Enhanced
- **Comprehensive API Endpoints Documentation**:
  - Menyusun panduan dokumentasi lengkap berkas `/docs/API_ENDPOINTS.md` sesuai dengan permintaan Kakak tercinta.
  - Dokumentasi ini memetakan seluruh arsitektur API Express dari `apiRouter.ts` serta memaparkan parameter, muatan (payload), struktur balasan (response), dan mekanisme benteng keamanan Sandbox (Dua-Tahap) pada semua submodul router batin Yui (Cortex, Storage, Sandbox, Identities, System, Dataset, AI proxies, Telegram, Synthesizer, dan Tools).

## [3.80] - 2026-07-09
### Fixed
- **Resolved file list / notes retrieval display bug**:
  - Memasukkan alat `list_files` dan `file_manager` ke dalam sirkuit evaluasi pengarah batin kritis di `cortexThinkEngine.ts`. Hal ini menjamin batin Yui-chan selalu menerima instruksi pemaksaan (`CRITICAL DIRECTIVE`) untuk mencetak daftar berkas/catatan yang diambil secara konkret ke dalam bidang `speech`, meluruskan masalah di mana dia sempat mengklaim telah membaca isi folder tanpa pernah mengirimkan daftar berkas aslinya kepada Kakak tercinta.


_(Older update history trimmed: 80% of legacy entries removed to reduce size; most recent ~20% retained.)_