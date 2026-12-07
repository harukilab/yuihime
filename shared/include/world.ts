/**
 * Pure virtual-room schema shared by the daemon and the web UI.
 *
 * No Node.js or DOM imports here: this module is bundled into both the
 * server (`dist/server.cjs`) and the browser (`dist/web`). Keep it free of
 * side effects so the room layout, action catalog and pathfinding stay
 * identical on both sides.
 */

export const ROOM_COLS = 12;
export const ROOM_ROWS = 8;
export const TILE_PX = 56;
export const WORLD_CURRENCY = 'AC' as const;

export type RoomId = 'studio' | 'bathroom' | 'lounge' | 'pantry' | 'bedroom' | 'balcony';
export const ROOM_IDS: RoomId[] = ['studio', 'bathroom', 'lounge', 'pantry', 'bedroom', 'balcony'];

export type FloorId = 1 | 2;

export type Facing = 'down' | 'left' | 'right' | 'up';
export type HotspotId =
  | 'bed'
  | 'desk'
  | 'fridge'
  | 'window'
  | 'sofa'
  | 'bathdoor'
  | 'kitchen'
  | 'tv'
  | 'bookshelf'
  | 'shower'
  | 'toilet'
  | 'bathtub'
  | 'bath_door'
  | 'lounge_entrance'
  | 'lounge_door'
  | 'lounge_sofa'
  | 'lounge_tv'
  | 'lounge_shelf'
  | 'lounge_window'
  | 'pantry_entrance'
  | 'stairs_up'
  | 'pantry_door'
  | 'pantry_fridge'
  | 'pantry_counter'
  | 'stairs_down'
  | 'bedroom_bed'
  | 'wardrobe'
  | 'bedroom_window'
  | 'balcony_door'
  | 'balcony_exit'
  | 'railing'
  | 'hammock'
  | 'planter'
  | 'center';
export type HotspotKey = Exclude<HotspotId, 'center'>;
export type NeedId = 'energy' | 'hunger' | 'thirst' | 'hygiene' | 'bladder';

export type WorldActionId =
  | 'idle'
  | 'sleep'
  | 'wake'
  | 'eat'
  | 'drink'
  | 'work'
  | 'shower'
  | 'toilet'
  | 'rest'
  | 'play'
  | 'gaze_window'
  | 'buy_food'
  | 'read'
  | 'watch_tv'
  | 'cook'
  | 'bathe'
  | 'nap'
  | 'dress_up'
  | 'stargaze'
  | 'water_plants'
  | 'brush_teeth'
  | 'wash_face'
  | 'snack'
  | 'make_coffee'
  | 'meditate'
  | 'journal'
  | 'study'
  | 'make_bed'
  | 'tidy_up'
  | 'goto_bathroom'
  | 'goto_lounge'
  | 'goto_studio'
  | 'goto_pantry'
  | 'goto_bedroom'
  | 'goto_balcony';

export interface TilePos {
  x: number;
  y: number;
}

export interface HotspotDef {
  id: HotspotKey;
  room: RoomId;
  label: string;
  icon: string;
  /** Tile where Yui stands while using this hotspot. */
  tile: TilePos;
  /** Top-left tile of the furniture footprint. */
  anchor: TilePos;
  footprint: { w: number; h: number };
  facing: Facing;
  actions: WorldActionId[];
}

export interface RoomDef {
  id: RoomId;
  label: string;
  description: string;
  floor: FloorId;
}

export const ROOMS: Record<RoomId, RoomDef> = {
  studio: {
    id: 'studio',
    label: 'Studio Apartment',
    description: 'Cozy main room with the bed, desk, kitchen and living area.',
    floor: 1
  },
  bathroom: {
    id: 'bathroom',
    label: 'Bathroom',
    description: 'A small tiled bathroom with a shower, toilet and bathtub.',
    floor: 1
  },
  lounge: {
    id: 'lounge',
    label: 'Lounge',
    description: 'A warm carpeted living room with a sofa, TV, bookshelf and a window.',
    floor: 1
  },
  pantry: {
    id: 'pantry',
    label: 'Pantry & Kitchen',
    description: 'A tidy pantry with a fridge, counter and cooking corner.',
    floor: 1
  },
  bedroom: {
    id: 'bedroom',
    label: 'Bedroom',
    description: 'A quiet upstairs bedroom with a big bed, wardrobe and a balcony door.',
    floor: 2
  },
  balcony: {
    id: 'balcony',
    label: 'Balcony',
    description: 'An open-air balcony with a railing, a hammock and potted plants.',
    floor: 2
  }
};

/**
 * Rooms grouped by floor, derived from ROOMS so the 2D and 3D views always see
 * the same set and the per-floor counts can never drift.
 */
export const ROOM_FLOORS: Record<FloorId, RoomId[]> = {
  1: ROOM_IDS.filter((id) => ROOMS[id].floor === 1),
  2: ROOM_IDS.filter((id) => ROOMS[id].floor === 2)
};

export const HOTSPOTS: Record<HotspotKey, HotspotDef> = {
  // --- Studio apartment ---
  bed: {
    id: 'bed',
    room: 'studio',
    label: 'Bed',
    icon: '🛏️',
    tile: { x: 3, y: 3 },
    anchor: { x: 2, y: 1 },
    footprint: { w: 3, h: 2 },
    facing: 'up',
    actions: ['sleep', 'make_bed']
  },
  desk: {
    id: 'desk',
    room: 'studio',
    label: 'Desk',
    icon: '💻',
    tile: { x: 9, y: 3 },
    anchor: { x: 8, y: 1 },
    footprint: { w: 2, h: 2 },
    facing: 'up',
    actions: ['work', 'journal', 'study']
  },
  fridge: {
    id: 'fridge',
    room: 'studio',
    label: 'Fridge',
    icon: '🧊',
    tile: { x: 9, y: 4 },
    anchor: { x: 10, y: 3 },
    footprint: { w: 2, h: 3 },
    facing: 'right',
    actions: ['eat', 'drink', 'buy_food', 'snack']
  },
  window: {
    id: 'window',
    room: 'studio',
    label: 'Window',
    icon: '🪟',
    tile: { x: 5, y: 1 },
    anchor: { x: 4, y: 0 },
    footprint: { w: 3, h: 1 },
    facing: 'up',
    actions: ['gaze_window']
  },
  sofa: {
    id: 'sofa',
    room: 'studio',
    label: 'Sofa',
    icon: '🛋️',
    tile: { x: 5, y: 5 },
    anchor: { x: 4, y: 4 },
    footprint: { w: 4, h: 2 },
    facing: 'up',
    actions: ['rest', 'play', 'meditate', 'tidy_up']
  },
  kitchen: {
    id: 'kitchen',
    room: 'studio',
    label: 'Kitchen',
    icon: '🍳',
    tile: { x: 6, y: 6 },
    anchor: { x: 6, y: 7 },
    footprint: { w: 3, h: 1 },
    facing: 'down',
    actions: ['cook', 'make_coffee']
  },
  tv: {
    id: 'tv',
    room: 'studio',
    label: 'TV',
    icon: '📺',
    tile: { x: 9, y: 6 },
    anchor: { x: 10, y: 6 },
    footprint: { w: 2, h: 1 },
    facing: 'right',
    actions: ['watch_tv']
  },
  bookshelf: {
    id: 'bookshelf',
    room: 'studio',
    label: 'Bookshelf',
    icon: '📚',
    tile: { x: 7, y: 2 },
    anchor: { x: 7, y: 0 },
    footprint: { w: 1, h: 2 },
    facing: 'up',
    actions: ['read', 'study']
  },
  bathdoor: {
    id: 'bathdoor',
    room: 'studio',
    label: 'Bathroom door',
    icon: '🚪',
    tile: { x: 1, y: 6 },
    anchor: { x: 0, y: 1 },
    footprint: { w: 1, h: 4 },
    facing: 'left',
    actions: ['goto_bathroom']
  },
  lounge_entrance: {
    id: 'lounge_entrance',
    room: 'studio',
    label: 'Lounge door',
    icon: '🚪',
    tile: { x: 10, y: 7 },
    anchor: { x: 11, y: 7 },
    footprint: { w: 1, h: 1 },
    facing: 'right',
    actions: ['goto_lounge']
  },

  // --- Bathroom ---
  shower: {
    id: 'shower',
    room: 'bathroom',
    label: 'Shower',
    icon: '🚿',
    tile: { x: 2, y: 3 },
    anchor: { x: 1, y: 1 },
    footprint: { w: 2, h: 2 },
    facing: 'up',
    actions: ['shower', 'brush_teeth', 'wash_face']
  },
  toilet: {
    id: 'toilet',
    room: 'bathroom',
    label: 'Toilet',
    icon: '🚻',
    tile: { x: 5, y: 3 },
    anchor: { x: 5, y: 1 },
    footprint: { w: 1, h: 2 },
    facing: 'up',
    actions: ['toilet']
  },
  bathtub: {
    id: 'bathtub',
    room: 'bathroom',
    label: 'Bathtub',
    icon: '🛁',
    tile: { x: 9, y: 5 },
    anchor: { x: 9, y: 3 },
    footprint: { w: 3, h: 2 },
    facing: 'up',
    actions: ['bathe']
  },
  bath_door: {
    id: 'bath_door',
    room: 'bathroom',
    label: 'Back to studio',
    icon: '🚪',
    tile: { x: 1, y: 6 },
    anchor: { x: 0, y: 5 },
    footprint: { w: 1, h: 3 },
    facing: 'left',
    actions: ['goto_studio']
  },

  // --- Lounge ---
  lounge_door: {
    id: 'lounge_door',
    room: 'lounge',
    label: 'Back to studio',
    icon: '🚪',
    tile: { x: 10, y: 7 },
    anchor: { x: 11, y: 7 },
    footprint: { w: 1, h: 1 },
    facing: 'right',
    actions: ['goto_studio']
  },
  lounge_sofa: {
    id: 'lounge_sofa',
    room: 'lounge',
    label: 'Sofa',
    icon: '🛋️',
    tile: { x: 4, y: 6 },
    anchor: { x: 2, y: 4 },
    footprint: { w: 4, h: 2 },
    facing: 'up',
    actions: ['rest', 'play', 'meditate', 'tidy_up']
  },
  lounge_tv: {
    id: 'lounge_tv',
    room: 'lounge',
    label: 'TV',
    icon: '📺',
    tile: { x: 7, y: 4 },
    anchor: { x: 7, y: 3 },
    footprint: { w: 2, h: 1 },
    facing: 'up',
    actions: ['watch_tv']
  },
  lounge_shelf: {
    id: 'lounge_shelf',
    room: 'lounge',
    label: 'Bookshelf',
    icon: '📚',
    tile: { x: 1, y: 2 },
    anchor: { x: 0, y: 1 },
    footprint: { w: 1, h: 3 },
    facing: 'left',
    actions: ['read', 'study']
  },
  lounge_window: {
    id: 'lounge_window',
    room: 'lounge',
    label: 'Window',
    icon: '🪟',
    tile: { x: 4, y: 1 },
    anchor: { x: 3, y: 0 },
    footprint: { w: 3, h: 1 },
    facing: 'up',
    actions: ['gaze_window']
  },
  pantry_entrance: {
    id: 'pantry_entrance',
    room: 'lounge',
    label: 'Pantry door',
    icon: '🚪',
    tile: { x: 1, y: 6 },
    anchor: { x: 0, y: 6 },
    footprint: { w: 1, h: 2 },
    facing: 'left',
    actions: ['goto_pantry']
  },
  stairs_up: {
    id: 'stairs_up',
    room: 'lounge',
    label: 'Stairs upstairs',
    icon: '🪜',
    tile: { x: 10, y: 2 },
    anchor: { x: 11, y: 1 },
    footprint: { w: 1, h: 2 },
    facing: 'right',
    actions: ['goto_bedroom']
  },

  // --- Pantry & kitchen ---
  pantry_door: {
    id: 'pantry_door',
    room: 'pantry',
    label: 'Back to lounge',
    icon: '🚪',
    tile: { x: 1, y: 6 },
    anchor: { x: 0, y: 6 },
    footprint: { w: 1, h: 2 },
    facing: 'left',
    actions: ['goto_lounge']
  },
  pantry_fridge: {
    id: 'pantry_fridge',
    room: 'pantry',
    label: 'Fridge',
    icon: '🧊',
    tile: { x: 9, y: 2 },
    anchor: { x: 10, y: 1 },
    footprint: { w: 2, h: 3 },
    facing: 'right',
    actions: ['eat', 'drink', 'buy_food', 'snack']
  },
  pantry_counter: {
    id: 'pantry_counter',
    room: 'pantry',
    label: 'Cooking counter',
    icon: '🍳',
    tile: { x: 6, y: 2 },
    anchor: { x: 5, y: 1 },
    footprint: { w: 4, h: 1 },
    facing: 'up',
    actions: ['cook', 'make_coffee']
  },

  // --- Bedroom (floor 2) ---
  stairs_down: {
    id: 'stairs_down',
    room: 'bedroom',
    label: 'Stairs downstairs',
    icon: '🪜',
    tile: { x: 10, y: 2 },
    anchor: { x: 11, y: 1 },
    footprint: { w: 1, h: 2 },
    facing: 'right',
    actions: ['goto_lounge']
  },
  bedroom_bed: {
    id: 'bedroom_bed',
    room: 'bedroom',
    label: 'Double bed',
    icon: '🛏️',
    tile: { x: 3, y: 3 },
    anchor: { x: 2, y: 1 },
    footprint: { w: 3, h: 2 },
    facing: 'up',
    actions: ['sleep', 'make_bed']
  },
  wardrobe: {
    id: 'wardrobe',
    room: 'bedroom',
    label: 'Wardrobe',
    icon: '🧥',
    tile: { x: 8, y: 3 },
    anchor: { x: 8, y: 1 },
    footprint: { w: 2, h: 2 },
    facing: 'up',
    actions: ['dress_up']
  },
  bedroom_window: {
    id: 'bedroom_window',
    room: 'bedroom',
    label: 'Bedroom window',
    icon: '🪟',
    tile: { x: 5, y: 1 },
    anchor: { x: 4, y: 0 },
    footprint: { w: 3, h: 1 },
    facing: 'up',
    actions: ['gaze_window']
  },
  balcony_door: {
    id: 'balcony_door',
    room: 'bedroom',
    label: 'Balcony door',
    icon: '🚪',
    tile: { x: 1, y: 5 },
    anchor: { x: 0, y: 5 },
    footprint: { w: 1, h: 2 },
    facing: 'left',
    actions: ['goto_balcony']
  },

  // --- Balcony (floor 2) ---
  balcony_exit: {
    id: 'balcony_exit',
    room: 'balcony',
    label: 'Back to bedroom',
    icon: '🚪',
    tile: { x: 1, y: 5 },
    anchor: { x: 0, y: 5 },
    footprint: { w: 1, h: 2 },
    facing: 'left',
    actions: ['goto_bedroom']
  },
  railing: {
    id: 'railing',
    room: 'balcony',
    label: 'Railing',
    icon: '🌌',
    tile: { x: 4, y: 1 },
    anchor: { x: 2, y: 0 },
    footprint: { w: 6, h: 1 },
    facing: 'up',
    actions: ['gaze_window', 'stargaze']
  },
  hammock: {
    id: 'hammock',
    room: 'balcony',
    label: 'Hammock',
    icon: '🛌',
    tile: { x: 9, y: 5 },
    anchor: { x: 8, y: 3 },
    footprint: { w: 3, h: 2 },
    facing: 'up',
    actions: ['nap', 'rest']
  },
  planter: {
    id: 'planter',
    room: 'balcony',
    label: 'Planters',
    icon: '🪴',
    tile: { x: 2, y: 3 },
    anchor: { x: 1, y: 2 },
    footprint: { w: 1, h: 3 },
    facing: 'left',
    actions: ['water_plants']
  }
};

export interface FurnitureDef {
  id: HotspotKey;
  room: RoomId;
  label: string;
  icon: string;
  anchor: TilePos;
  footprint: { w: number; h: number };
  kind: string;
}

export const FURNITURE: FurnitureDef[] = Object.values(HOTSPOTS).map((h) => ({
  id: h.id,
  room: h.room,
  label: h.label,
  icon: h.icon,
  anchor: h.anchor,
  footprint: h.footprint,
  kind: h.id
}));

export function furnitureForRoom(room: RoomId): FurnitureDef[] {
  return FURNITURE.filter((item) => item.room === room);
}

export function hotspotsForRoom(room: RoomId): HotspotDef[] {
  return Object.values(HOTSPOTS).filter((spot) => spot.room === room);
}

export const IDLE_TILES: Record<RoomId, TilePos> = {
  studio: { x: 6, y: 3 },
  bathroom: { x: 5, y: 5 },
  lounge: { x: 6, y: 6 },
  pantry: { x: 5, y: 5 },
  bedroom: { x: 6, y: 5 },
  balcony: { x: 5, y: 5 }
};

export const IDLE_TILE: TilePos = IDLE_TILES.studio;

export interface WorldActionDef {
  id: WorldActionId;
  label: string;
  hotspot: HotspotId;
  durationSec: number;
  icon: string;
  /** Applied on completion. Hunger/thirst/bladder are 0..100 "how bad"; energy/hygiene are 0..100 "how good". */
  needDeltas: Partial<Record<NeedId, number>>;
  moodDeltas?: Record<string, number>;
  /** How this action touches the wallet, resolved against config by WorldService. */
  wallet?: 'earn_wage' | 'buy_food';
  /** Eat/cook requires at least one food item in the pantry. */
  requiresFood?: boolean;
  /** Door actions move Yui to another room on completion. */
  goto?: RoomId;
  description: string;
}

export const WORLD_ACTIONS: Record<WorldActionId, WorldActionDef> = {
  idle: {
    id: 'idle',
    label: 'Idle',
    hotspot: 'center',
    durationSec: 0,
    icon: '💤',
    needDeltas: {},
    description: 'Stand still and wait.'
  },
  sleep: {
    id: 'sleep',
    label: 'Sleep',
    hotspot: 'bed',
    durationSec: 28800,
    icon: '😴',
    needDeltas: { energy: 80 },
    moodDeltas: { stress: -10, joy: 3 },
    description: 'Sleep in bed until morning (about 07:00) unless woken up early.'
  },
  wake: {
    id: 'wake',
    label: 'Wake up',
    hotspot: 'bed',
    durationSec: 0,
    icon: '⏰',
    needDeltas: {},
    description: 'Wake up from sleep. Keeps the energy recovered so far.'
  },
  eat: {
    id: 'eat',
    label: 'Eat',
    hotspot: 'fridge',
    durationSec: 1200,
    icon: '🍽️',
    needDeltas: { hunger: -55, bladder: 10 },
    moodDeltas: { joy: 5 },
    requiresFood: true,
    description: 'Eat a proper meal from the pantry.'
  },
  drink: {
    id: 'drink',
    label: 'Drink',
    hotspot: 'fridge',
    durationSec: 120,
    icon: '🥤',
    needDeltas: { thirst: -45, bladder: 15 },
    moodDeltas: { joy: 2 },
    description: 'Drink a glass of water.'
  },
  work: {
    id: 'work',
    label: 'Work',
    hotspot: 'desk',
    durationSec: 3600,
    icon: '💻',
    needDeltas: { energy: -10 },
    moodDeltas: { stress: 4, joy: 2 },
    wallet: 'earn_wage',
    description: 'Work at the desk to earn Airi Coin.'
  },
  shower: {
    id: 'shower',
    label: 'Shower',
    hotspot: 'shower',
    durationSec: 900,
    icon: '🚿',
    needDeltas: { hygiene: 100 },
    moodDeltas: { stress: -8 },
    description: 'Take a shower and freshen up.'
  },
  toilet: {
    id: 'toilet',
    label: 'Toilet',
    hotspot: 'toilet',
    durationSec: 300,
    icon: '🚻',
    needDeltas: { bladder: -100 },
    moodDeltas: { stress: -4 },
    description: 'Use the bathroom.'
  },
  rest: {
    id: 'rest',
    label: 'Rest',
    hotspot: 'sofa',
    durationSec: 1800,
    icon: '🛋️',
    needDeltas: { energy: 15 },
    moodDeltas: { stress: -12 },
    description: 'Relax on the sofa.'
  },
  play: {
    id: 'play',
    label: 'Play',
    hotspot: 'sofa',
    durationSec: 2700,
    icon: '🎮',
    needDeltas: { energy: -5 },
    moodDeltas: { stress: -15, joy: 10, playfulness: 8 },
    description: 'Play for a while to lift the mood.'
  },
  gaze_window: {
    id: 'gaze_window',
    label: 'Look outside',
    hotspot: 'window',
    durationSec: 600,
    icon: '🌤️',
    needDeltas: {},
    moodDeltas: { stress: -5, curiosity: 10 },
    description: 'Watch the world outside the window.'
  },
  buy_food: {
    id: 'buy_food',
    label: 'Buy food',
    hotspot: 'fridge',
    durationSec: 900,
    icon: '🛒',
    needDeltas: {},
    wallet: 'buy_food',
    description: 'Order groceries and restock the pantry.'
  },
  read: {
    id: 'read',
    label: 'Read',
    hotspot: 'bookshelf',
    durationSec: 2700,
    icon: '📚',
    needDeltas: {},
    moodDeltas: { stress: -6, curiosity: 8 },
    description: 'Read a book at the shelf.'
  },
  watch_tv: {
    id: 'watch_tv',
    label: 'Watch TV',
    hotspot: 'tv',
    durationSec: 3600,
    icon: '📺',
    needDeltas: { energy: -4 },
    moodDeltas: { stress: -10, joy: 8 },
    description: 'Wind down in front of the TV.'
  },
  cook: {
    id: 'cook',
    label: 'Cook',
    hotspot: 'kitchen',
    durationSec: 2400,
    icon: '🍳',
    needDeltas: { hunger: -35 },
    moodDeltas: { joy: 6 },
    requiresFood: true,
    description: 'Cook a warm meal at the kitchen counter.'
  },
  bathe: {
    id: 'bathe',
    label: 'Bathe',
    hotspot: 'bathtub',
    durationSec: 1800,
    icon: '🛁',
    needDeltas: { hygiene: 100, energy: 5 },
    moodDeltas: { stress: -14, joy: 4 },
    description: 'Soak in the bathtub to fully relax.'
  },
  nap: {
    id: 'nap',
    label: 'Nap',
    hotspot: 'hammock',
    durationSec: 1800,
    icon: '🛌',
    needDeltas: { energy: 25 },
    moodDeltas: { stress: -8, joy: 2 },
    description: 'Take a short nap in the hammock.'
  },
  dress_up: {
    id: 'dress_up',
    label: 'Dress up',
    hotspot: 'wardrobe',
    durationSec: 900,
    icon: '🧥',
    needDeltas: { energy: -2 },
    moodDeltas: { joy: 6, playfulness: 6, stress: -4 },
    description: 'Try on an outfit at the wardrobe.'
  },
  stargaze: {
    id: 'stargaze',
    label: 'Stargaze',
    hotspot: 'railing',
    durationSec: 1200,
    icon: '🌌',
    needDeltas: {},
    moodDeltas: { stress: -8, curiosity: 12 },
    description: 'Lean on the railing and watch the night sky.'
  },
  water_plants: {
    id: 'water_plants',
    label: 'Water plants',
    hotspot: 'planter',
    durationSec: 600,
    icon: '🪴',
    needDeltas: {},
    moodDeltas: { joy: 4, curiosity: 6, stress: -3 },
    description: 'Water the potted plants on the balcony.'
  },
  brush_teeth: {
    id: 'brush_teeth',
    label: 'Brush teeth',
    hotspot: 'shower',
    durationSec: 180,
    icon: '🪥',
    needDeltas: { hygiene: 8 },
    moodDeltas: { stress: -2 },
    description: 'Brush teeth at the bathroom sink.'
  },
  wash_face: {
    id: 'wash_face',
    label: 'Wash face',
    hotspot: 'shower',
    durationSec: 180,
    icon: '🧼',
    needDeltas: { hygiene: 10 },
    moodDeltas: { stress: -3 },
    description: 'Wash face and freshen up at the sink.'
  },
  snack: {
    id: 'snack',
    label: 'Snack',
    hotspot: 'fridge',
    durationSec: 600,
    icon: '🍪',
    needDeltas: { hunger: -20, thirst: -5 },
    moodDeltas: { joy: 4 },
    requiresFood: true,
    description: 'Grab a quick snack from the fridge.'
  },
  make_coffee: {
    id: 'make_coffee',
    label: 'Make coffee',
    hotspot: 'kitchen',
    durationSec: 600,
    icon: '☕',
    needDeltas: { thirst: -20, energy: 6 },
    moodDeltas: { joy: 3, stress: -2 },
    description: 'Brew a warm cup of coffee.'
  },
  meditate: {
    id: 'meditate',
    label: 'Meditate',
    hotspot: 'sofa',
    durationSec: 900,
    icon: '🧘',
    needDeltas: { energy: 5 },
    moodDeltas: { stress: -14, curiosity: 2 },
    description: 'Sit quietly and meditate to clear the mind.'
  },
  journal: {
    id: 'journal',
    label: 'Journal',
    hotspot: 'desk',
    durationSec: 1200,
    icon: '📓',
    needDeltas: { energy: -2 },
    moodDeltas: { stress: -6, curiosity: 4, joy: 2 },
    description: 'Write thoughts down in a journal at the desk.'
  },
  study: {
    id: 'study',
    label: 'Study',
    hotspot: 'desk',
    durationSec: 2700,
    icon: '📝',
    needDeltas: { energy: -8 },
    moodDeltas: { curiosity: 12, stress: 2 },
    description: 'Study and learn something new at the desk.'
  },
  make_bed: {
    id: 'make_bed',
    label: 'Make bed',
    hotspot: 'bed',
    durationSec: 300,
    icon: '🛏️',
    needDeltas: { energy: -2 },
    moodDeltas: { joy: 3, stress: -2 },
    description: 'Tidy up and make the bed.'
  },
  tidy_up: {
    id: 'tidy_up',
    label: 'Tidy up',
    hotspot: 'sofa',
    durationSec: 1200,
    icon: '🧹',
    needDeltas: { energy: -6 },
    moodDeltas: { stress: -5, joy: 3 },
    description: 'Tidy up the room a bit.'
  },
  goto_bathroom: {
    id: 'goto_bathroom',
    label: 'Go to bathroom',
    hotspot: 'bathdoor',
    durationSec: 15,
    icon: '🚪',
    needDeltas: {},
    goto: 'bathroom',
    description: 'Walk through the door into the bathroom.'
  },
  goto_lounge: {
    id: 'goto_lounge',
    label: 'Go to lounge',
    hotspot: 'lounge_entrance',
    durationSec: 15,
    icon: '🚪',
    needDeltas: {},
    goto: 'lounge',
    description: 'Walk through the door into the lounge.'
  },
  goto_studio: {
    id: 'goto_studio',
    label: 'Back to studio',
    hotspot: 'bath_door',
    durationSec: 15,
    icon: '🚪',
    needDeltas: {},
    goto: 'studio',
    description: 'Walk back into the studio apartment.'
  },
  goto_pantry: {
    id: 'goto_pantry',
    label: 'Go to pantry',
    hotspot: 'pantry_entrance',
    durationSec: 15,
    icon: '🚪',
    needDeltas: {},
    goto: 'pantry',
    description: 'Walk through the door into the pantry.'
  },
  goto_bedroom: {
    id: 'goto_bedroom',
    label: 'Go upstairs',
    hotspot: 'stairs_up',
    durationSec: 20,
    icon: '🪜',
    needDeltas: {},
    goto: 'bedroom',
    description: 'Climb the stairs to the upstairs bedroom.'
  },
  goto_balcony: {
    id: 'goto_balcony',
    label: 'Go to balcony',
    hotspot: 'balcony_door',
    durationSec: 15,
    icon: '🚪',
    needDeltas: {},
    goto: 'balcony',
    description: 'Step out onto the balcony.'
  }
};

export const WORLD_ACTION_IDS = Object.keys(WORLD_ACTIONS) as WorldActionId[];

export const EATABLE_FOODS = [
  { id: 'sashimi', name: 'Fish Sashimi', en: 'Fish Sashimi', jp: 'お刺身', emoji: '🐟', qty: 1 },
  { id: 'toast', name: 'Buttered Toast', en: 'Buttered Toast', jp: 'トースト', emoji: '🍞', qty: 1 },
  { id: 'strawberry-cake', name: 'Strawberry Cake', en: 'Strawberry Cake', jp: 'イチゴケーキ', emoji: '🍰', qty: 1 }
];

export interface WorldNeeds {
  energy: number;
  hunger: number;
  thirst: number;
  hygiene: number;
  bladder: number;
  sleepiness: number;
}

export interface WorldWallets {
  user: number;
  yui: number;
  currency: typeof WORLD_CURRENCY;
}

export interface WorldYuiState {
  room: RoomId;
  x: number;
  y: number;
  facing: Facing;
  hotspot: HotspotId;
  activity: WorldActionId;
  activityStartedAt: number | null;
  activityEndsAt: number | null;
  path: TilePos[];
}

export interface WorldMeta {
  lastAction: WorldActionId | null;
  lastDecisionAt: number;
  lastRentDay: string | null;
  rentDue: boolean;
  lastEvent: { ts: number; type: string; message: string } | null;
  /** World-managed energy, persisted so sleep/wake survives restarts. */
  energy?: number;
  /** Snapshot of life-sim vitals written by the world tick. */
  vitals?: LifeVitalsLike;
}

export type DayPhase = 'morning' | 'afternoon' | 'evening' | 'night';

export interface WorldClock {
  now: number;
  hour: number;
  minute: number;
  dayPhase: DayPhase;
}

export interface WorldWeather {
  code: number;
  label: string;
  icon: string;
  tempC: number;
  isDay: boolean;
  updatedAt: number;
}

export interface WorldSnapshot {
  enabled: boolean;
  version: number;
  simAt: number;
  yui: WorldYuiState;
  meta: WorldMeta;
  needs: WorldNeeds;
  wallets: WorldWallets;
  dailyRent: number;
  timezoneOffsetHours: number;
  clock: WorldClock;
  weather: WorldWeather | null;
}

export interface WorldConfig {
  enableWorld: boolean;
  tickSeconds: number;
  autonomyEnabled: boolean;
  timeScale: number;
  startUserBalance: number;
  startAgentBalance: number;
  workWage: number;
  workDurationSec: number;
  foodPrice: number;
  dailyRent: number;
  decisionCooldownSec: number;
  allowLlmActions: boolean;
  timezoneOffsetHours: number;
  hungerRatePerHour: number;
  thirstRatePerHour: number;
  hygieneRatePerHour: number;
  bladderRatePerHour: number;
  weatherEnabled: boolean;
  weatherLatitude: number;
  weatherLongitude: number;
}

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  enableWorld: false,
  tickSeconds: 12,
  autonomyEnabled: true,
  timeScale: 1,
  startUserBalance: 500,
  startAgentBalance: 200,
  workWage: 30,
  workDurationSec: 3600,
  foodPrice: 10,
  dailyRent: 25,
  decisionCooldownSec: 60,
  allowLlmActions: true,
  timezoneOffsetHours: 7,
  hungerRatePerHour: 9,
  thirstRatePerHour: 16,
  hygieneRatePerHour: 4,
  bladderRatePerHour: 8,
  weatherEnabled: true,
  weatherLatitude: -6.2088,
  weatherLongitude: 106.8456
};

export interface LifeVitalsLike {
  energy?: number;
  lastMeal?: number;
  lastDrink?: number;
  lastBath?: number;
  lastPee?: number;
  lastSleepEnd?: number;
  sleepState?: string;
  asleepSince?: number;
  hungerOffset?: number;
  lastUpdated?: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function isInsideRoom(x: number, y: number): boolean {
  return x >= 0 && x < ROOM_COLS && y >= 1 && y < ROOM_ROWS;
}

export function isHotspotInRoom(hotspot: HotspotId, room: RoomId): boolean {
  if (hotspot === 'center') return true;
  return HOTSPOTS[hotspot]?.room === room;
}

/**
 * Resolve the hotspot an action uses in a given room. The action's primary
 * hotspot wins when it belongs to the room; otherwise the first local hotspot
 * that lists the action is used, so living-room actions work in both the
 * studio and the lounge.
 */
export function resolveHotspotForRoom(action: WorldActionId, room: RoomId): HotspotKey | null {
  const def = WORLD_ACTIONS[action];
  if (!def || def.hotspot === 'center') return null;
  if (HOTSPOTS[def.hotspot].room === room) return def.hotspot;
  const local = Object.values(HOTSPOTS).find(
    (spot) => spot.room === room && spot.actions.includes(action)
  );
  return local ? local.id : null;
}

export function actionsForRoom(room: RoomId): WorldActionId[] {
  return WORLD_ACTION_IDS.filter(
    (id) => id === 'idle' || resolveHotspotForRoom(id, room) !== null
  );
}

function buildBlockedTiles(room: RoomId): Set<string> {
  const blocked = new Set<string>();
  for (const furniture of FURNITURE) {
    if (furniture.room !== room) continue;
    for (let dx = 0; dx < furniture.footprint.w; dx++) {
      for (let dy = 0; dy < furniture.footprint.h; dy++) {
        blocked.add(`${furniture.anchor.x + dx},${furniture.anchor.y + dy}`);
      }
    }
  }
  return blocked;
}

const BLOCKED_BY_ROOM: Record<RoomId, Set<string>> = {
  studio: buildBlockedTiles('studio'),
  bathroom: buildBlockedTiles('bathroom'),
  lounge: buildBlockedTiles('lounge'),
  pantry: buildBlockedTiles('pantry'),
  bedroom: buildBlockedTiles('bedroom'),
  balcony: buildBlockedTiles('balcony')
};

export const BLOCKED_TILES = BLOCKED_BY_ROOM.studio;

export function blockedTilesForRoom(room: RoomId): Set<string> {
  return BLOCKED_BY_ROOM[room];
}

export function tileKey(pos: TilePos): string {
  return `${pos.x},${pos.y}`;
}

/** Breadth-first path over walkable tiles. Includes the destination, excludes the start. */
export function planPath(from: TilePos, to: TilePos, room: RoomId = 'studio'): TilePos[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  const blocked = BLOCKED_BY_ROOM[room];
  const queue: TilePos[] = [{ x: from.x, y: from.y }];
  const visited = new Set<string>([tileKey(from)]);
  const parent = new Map<string, TilePos | null>();
  parent.set(tileKey(from), null);

  while (queue.length > 0) {
    const current = queue.shift() as TilePos;
    if (current.x === to.x && current.y === to.y) break;
    const neighbours: TilePos[] = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 }
    ];
    for (const next of neighbours) {
      const key = tileKey(next);
      if (visited.has(key)) continue;
      if (!isInsideRoom(next.x, next.y)) continue;
      if (blocked.has(key) && !(next.x === to.x && next.y === to.y)) continue;
      visited.add(key);
      parent.set(key, current);
      queue.push(next);
    }
  }

  const destKey = tileKey(to);
  if (!parent.has(destKey)) return null;

  const reversed: TilePos[] = [];
  let cursor: TilePos | null = to;
  while (cursor && !(cursor.x === from.x && cursor.y === from.y)) {
    reversed.push(cursor);
    cursor = parent.get(tileKey(cursor)) || null;
  }
  return reversed.reverse();
}

export function localDayKey(now: number, tzOffsetHours: number): string {
  return new Date(now + tzOffsetHours * 3600000).toISOString().slice(0, 10);
}

export function dayPhaseFor(hour: number): DayPhase {
  if (hour < 6 || hour >= 21) return 'night';
  if (hour < 11) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export function makeWorldClock(now: number, tzOffsetHours: number): WorldClock {
  const local = new Date(now + tzOffsetHours * 3600000);
  const hour = local.getUTCHours();
  return { now, hour, minute: local.getUTCMinutes(), dayPhase: dayPhaseFor(hour) };
}

/** Local hour at which a night sleep naturally ends. */
export const SLEEP_WAKE_HOUR = 7;

export function isNightSleepHour(hour: number): boolean {
  return hour >= 19 || hour < SLEEP_WAKE_HOUR;
}

/** Timestamp of the next 07:00 local, used when Yui goes to sleep at night. */
export function nextMorningAt(now: number, tzOffsetHours: number): number {
  const tzMs = tzOffsetHours * 3600000;
  const shifted = now + tzMs;
  const wake = new Date(shifted);
  wake.setUTCHours(SLEEP_WAKE_HOUR, 0, 0, 0);
  let wakeShifted = wake.getTime();
  if (wakeShifted <= shifted) wakeShifted += 24 * 3600000;
  return wakeShifted - tzMs;
}

export function weatherLabel(code: number): string {
  if (code === 0) return 'Clear';
  if (code === 1 || code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code >= 95 && code <= 99) return 'Thunderstorm';
  return 'Cloudy';
}

export function weatherIcon(code: number, isDay = true): string {
  if (code === 0) return isDay ? '☀️' : '🌙';
  if (code === 1 || code === 2) return isDay ? '⛅' : '☁️';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if (code >= 51 && code <= 57) return '🌦️';
  if (code >= 61 && code <= 67) return '🌧️';
  if (code >= 71 && code <= 77) return '🌨️';
  if (code >= 80 && code <= 82) return '🌦️';
  if (code === 85 || code === 86) return '🌨️';
  if (code >= 95 && code <= 99) return '⛈️';
  return '☁️';
}

/**
 * Derive live needs from the existing life-simulation vitals timestamps.
 * Energy and hygiene are "higher is better"; hunger/thirst/bladder are
 * "higher is worse" (0 = satisfied).
 */
export function computeNeeds(
  now: number,
  vitals: LifeVitalsLike,
  energy: number,
  rates: { hungerRatePerHour: number; thirstRatePerHour: number; hygieneRatePerHour: number; bladderRatePerHour: number }
): WorldNeeds {
  const hourMs = 3600000;
  const lastMeal = vitals.lastMeal || now - 3 * hourMs;
  const lastDrink = vitals.lastDrink || now - 2 * hourMs;
  const lastBath = vitals.lastBath || now - 8 * hourMs;
  const lastPee = vitals.lastPee || now - 3 * hourMs;
  const metabolism = vitals.sleepState === 'asleep' ? 0.35 : 1;

  const hunger = clamp(((now - lastMeal) / hourMs) * rates.hungerRatePerHour * metabolism + (vitals.hungerOffset || 0), 0, 100);
  const thirst = clamp(((now - lastDrink) / hourMs) * rates.thirstRatePerHour * metabolism, 0, 100);
  const hygiene = clamp(100 - ((now - lastBath) / hourMs) * rates.hygieneRatePerHour * metabolism, 0, 100);
  const bladder = clamp(((now - lastPee) / hourMs) * rates.bladderRatePerHour, 0, 100);
  const safeEnergy = clamp(Number.isFinite(energy) ? energy : 80, 0, 100);

  return {
    energy: safeEnergy,
    hunger,
    thirst,
    hygiene,
    bladder,
    sleepiness: clamp(100 - safeEnergy, 0, 100)
  };
}

export function hotspotForAction(action: WorldActionId): HotspotId {
  return WORLD_ACTIONS[action]?.hotspot || 'center';
}

export function actionsForHotspot(hotspot: HotspotId): WorldActionDef[] {
  if (hotspot === 'center') return [WORLD_ACTIONS.idle];
  const def = HOTSPOTS[hotspot];
  if (!def) return [];
  return def.actions.map((id) => WORLD_ACTIONS[id]);
}

export function facingToward(from: TilePos, to: TilePos): Facing {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    if (dx > 0) return 'right';
    if (dx < 0) return 'left';
    return 'down';
  }
  return dy > 0 ? 'down' : 'up';
}
