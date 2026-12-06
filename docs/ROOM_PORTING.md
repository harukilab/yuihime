# Virtual Room Porting Notes

Reference projects studied for the 2D/3D room: Claw3D, ClawBody, ruang. The room stays on YuiHime's existing stack (React + Vite, vanilla three.js, procedural geometry, no external model assets).

## Ported (phase 1)

- Multi-room house on the shared world schema (`shared/include/world.ts`).
- Lounge as the second living area, with its own sofa, TV, bookshelf, window and door.
- Room-scoped action resolution: an action can resolve to a hotspot in the current room (`resolveHotspotForRoom`), so `watch_tv`, `read`, `rest`, `play` and `gaze_window` work in both studio and lounge.
- Door actions move Yui between studio, bathroom and lounge.
- 2D per-room backgrounds and 3D lounge scene, both procedural.

## Ported (phase 2)

- Pantry & kitchen on floor 1: fridge (eat/drink/buy food), cooking counter, storage shelf, door from the lounge.
- Upstairs bedroom on floor 2: stairs from the lounge, double bed (sleep/wake), wardrobe (`dress_up`), window, balcony door.
- Balcony on floor 2: railing (`gaze_window`, `stargaze`), hammock (`nap`, `rest`), planters (`water_plants`), door back to the bedroom.
- Floors in the schema (`RoomDef.floor`, `ROOM_FLOORS`) and a ruang-style floor/room switcher in the room view.
- The switcher is view-only: browsing another room shows its furniture, while interactions and the Yui sprite stay disabled until you jump back to her room.

## Deferred (kept for later)

### ruang
- Game room props (ping-pong, arcade, carrom), Indonesian street-cart props.
- Layout that scales with crew size (not applicable while Yui is the only agent).
- Mission-control HUD (tasks, calendar, tokens, logs) — belongs to a future ops dashboard, not the room.

### Claw3D
- Office layout builder (`/office/builder` style editor).
- Multi-agent fleet management, standups, PR review, QA/log monitoring.
- Agent creation/settings/sessions/approvals surfaces.

### ClawBody
- VRM avatar rendering with `@pixiv/three-vrm`.
- Transparent always-on-top desktop overlay via Tauri.
- Emotion blend shapes, viseme lip sync, wake word, webcam vision.
- Custom VRM model import.

ClawBody is a desktop body for the agent, not a room; adopting it would be a separate avatar project and would compete with the current Live2D stage and the low-poly 3D chibi.

## Reuse rules

- Keep the room schema in `shared/include/world.ts` free of Node/DOM imports.
- Do not move existing studio furniture without migrating `world_state` (stored JSON) and layout tests.
- Prefer additive hotspots/actions over renaming; `worldRepository` only validates the room id.
