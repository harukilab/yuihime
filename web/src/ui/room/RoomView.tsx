import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { X, Home, Coins, ArrowRightLeft, RefreshCw, Loader2, SlidersHorizontal, MapPin } from 'lucide-react';
import {
  HOTSPOTS,
  ROOMS,
  ROOM_COLS,
  ROOM_ROWS,
  ROOM_FLOORS,
  WORLD_ACTIONS,
  actionsForHotspot,
  furnitureForRoom,
  type FloorId,
  type HotspotId,
  type RoomId,
  type WorldActionId,
  type WorldSnapshot
} from '@shared/include/world';
import { socketService } from '@web/core/socket';
import { fetchWorldState, sendWorldCommand, sendWorldTransfer } from '@web/services/worldApi';

const Room3D = lazy(() => import('./Room3D'));

const ROOM_MODE_KEY = 'yuihime_room_mode';

interface RoomViewProps {
  onClose: () => void;
}

const WALK_MS = 450;

function formatRemaining(endsAt: number | null): string {
  if (!endsAt) return '';
  const ms = endsAt - Date.now();
  if (ms <= 0) return '';
  const total = Math.ceil(ms / 1000);
  if (total >= 3600) {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const NEED_BARS: Array<{ key: 'energy' | 'hunger' | 'thirst' | 'hygiene' | 'bladder'; label: string; good: boolean }> = [
  { key: 'energy', label: 'Energy', good: true },
  { key: 'hunger', label: 'Hunger', good: false },
  { key: 'thirst', label: 'Thirst', good: false },
  { key: 'hygiene', label: 'Hygiene', good: true },
  { key: 'bladder', label: 'Bladder', good: false }
];

const FLOORS: FloorId[] = [1, 2];

/** Painted 2D room backgrounds. CSS backdrops remain the fallback if one fails. */
const ROOM_BACKGROUNDS: Record<RoomId, string> = {
  studio: '/sprites/yui_room_bg.webp',
  bathroom: '/sprites/yui_room_bg_bathroom.webp',
  lounge: '/sprites/yui_room_bg_lounge.webp',
  pantry: '/sprites/yui_room_bg_pantry.webp',
  bedroom: '/sprites/yui_room_bg_bedroom.webp',
  balcony: '/sprites/yui_room_bg_balcony.webp'
};

/** 2D backdrop for the rooms that have no sprite background. */
function backdropStyle(room: RoomId): React.CSSProperties {
  switch (room) {
    case 'bathroom':
      return {
        backgroundColor: '#101b21',
        backgroundImage:
          'linear-gradient(45deg, rgba(140,200,220,0.16) 25%, transparent 25%, transparent 75%, rgba(140,200,220,0.16) 75%), linear-gradient(45deg, rgba(140,200,220,0.16) 25%, transparent 25%, transparent 75%, rgba(140,200,220,0.16) 75%)',
        backgroundSize: '56px 56px',
        backgroundPosition: '0 0, 28px 28px'
      };
    case 'lounge':
      return {
        backgroundColor: '#221820',
        backgroundImage:
          'linear-gradient(120deg, rgba(255,170,190,0.09) 25%, transparent 25%, transparent 50%, rgba(255,170,190,0.09) 50%, rgba(255,170,190,0.09) 75%, transparent 75%), radial-gradient(circle at 50% 38%, rgba(255,205,225,0.12), transparent 62%)',
        backgroundSize: '48px 48px, 100% 100%'
      };
    case 'pantry':
      return {
        backgroundColor: '#efe6d4',
        backgroundImage:
          'linear-gradient(45deg, rgba(170,140,100,0.14) 25%, transparent 25%, transparent 75%, rgba(170,140,100,0.14) 75%), linear-gradient(45deg, rgba(170,140,100,0.14) 25%, transparent 25%, transparent 75%, rgba(170,140,100,0.14) 75%)',
        backgroundSize: '48px 48px',
        backgroundPosition: '0 0, 24px 24px'
      };
    case 'bedroom':
      return {
        backgroundColor: '#241c2a',
        backgroundImage:
          'radial-gradient(circle at 30% 22%, rgba(210,170,210,0.16), transparent 55%), linear-gradient(120deg, rgba(190,160,220,0.08) 25%, transparent 25%, transparent 50%, rgba(190,160,220,0.08) 50%, rgba(190,160,220,0.08) 75%, transparent 75%)',
        backgroundSize: '100% 100%, 46px 46px'
      };
    case 'balcony':
      return {
        backgroundColor: '#141e24',
        backgroundImage:
          'radial-gradient(circle at 72% 16%, rgba(255,232,190,0.22), transparent 26%), radial-gradient(circle at 22% 30%, rgba(200,225,255,0.10), transparent 34%), linear-gradient(180deg, #1b2a34 0%, #2a3540 55%, #34352f 100%)'
      };
    default:
      return {
        backgroundImage:
          'linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)',
        backgroundSize: `${100 / ROOM_COLS}% ${100 / ROOM_ROWS}%`
      };
  }
}

export const RoomView: React.FC<RoomViewProps> = ({ onClose }) => {
  const [snap, setSnap] = useState<WorldSnapshot | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pos, setPos] = useState({ x: 6, y: 3 });
  const [menu, setMenu] = useState<HotspotId | null>(null);
  const [amount, setAmount] = useState('10');
  const [busy, setBusy] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [spriteOk, setSpriteOk] = useState(true);
  const [bgFailed, setBgFailed] = useState<Partial<Record<RoomId, boolean>>>({});
  const [viewRoom, setViewRoomState] = useState<RoomId>('studio');
  const [viewFloor, setViewFloor] = useState<FloorId>(1);
  const [sceneBox, setSceneBox] = useState({ w: 0, h: 0 });
  const [, tick] = useState(0);
  const [hasWebgl] = useState(() => {
    try {
      const canvas = document.createElement('canvas');
      return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch {
      return false;
    }
  });
  const [mode, setMode] = useState<'2d' | '3d'>(() => {
    try {
      return localStorage.getItem(ROOM_MODE_KEY) === '3d' && hasWebgl ? '3d' : '2d';
    } catch {
      return '2d';
    }
  });
  const walkTimer = useRef<number | null>(null);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const viewRoomRef = useRef<RoomId>('studio');
  const lastYuiRoom = useRef<RoomId | null>(null);

  const setViewRoom = (next: RoomId) => {
    viewRoomRef.current = next;
    setViewRoomState(next);
    setViewFloor(ROOMS[next].floor);
  };

  const yuiRoom = snap?.yui.room ?? 'studio';
  const isHere = viewRoom === yuiRoom;

  useEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      const scale = Math.min(width / ROOM_COLS, height / ROOM_ROWS);
      setSceneBox({ w: Math.floor(scale * ROOM_COLS), h: Math.floor(scale * ROOM_ROWS) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading, snap?.enabled]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const next = await fetchWorldState();
        if (alive) setSnap(next);
      } catch (err: any) {
        if (alive) setError(err?.message || 'Failed to load room.');
      } finally {
        if (alive) setLoading(false);
      }
    };
    void load();
    const unsub = socketService.on('world_update', (data: WorldSnapshot) => {
      if (alive && data) setSnap(data);
    });
    const poll = window.setInterval(load, 20000);
    const clock = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => {
      alive = false;
      unsub();
      window.clearInterval(poll);
      window.clearInterval(clock);
      if (walkTimer.current) window.clearTimeout(walkTimer.current);
    };
  }, []);

  // Follow Yui when the user is watching her current room. If they browsed
  // to another room, keep their view until they jump back.
  useEffect(() => {
    const next = snap?.yui.room;
    if (!next) return;
    const prev = lastYuiRoom.current;
    lastYuiRoom.current = next;
    if (prev === null || viewRoomRef.current === prev) setViewRoom(next);
  }, [snap?.yui.room]);

  const pathKey = useMemo(() => (snap ? JSON.stringify(snap.yui.path) : ''), [snap]);

  useEffect(() => {
    if (!snap) return;
    if (walkTimer.current) window.clearTimeout(walkTimer.current);
    const path = snap.yui.path;
    setPos({ x: snap.yui.x, y: snap.yui.y });
    if (path.length === 0) return;
    let index = 0;
    const step = () => {
      if (index >= path.length) return;
      const tile = path[index++];
      setPos({ x: tile.x, y: tile.y });
      walkTimer.current = window.setTimeout(step, WALK_MS);
    };
    walkTimer.current = window.setTimeout(step, 40);
    return () => {
      if (walkTimer.current) window.clearTimeout(walkTimer.current);
    };
  }, [snap?.version, snap?.yui.activity, pathKey]);

  useEffect(() => {
    setMenu(null);
  }, [snap?.yui.room, viewRoom]);

  const run = async (task: () => Promise<{ ok: boolean; error?: string; snapshot?: WorldSnapshot }>) => {
    setBusy(true);
    setError('');
    try {
      const result = await task();
      if (!result.ok) setError(result.error || 'Action failed.');
      else if (result.snapshot) setSnap(result.snapshot);
    } catch (err: any) {
      setError(err?.message || 'Request failed.');
    } finally {
      setBusy(false);
    }
  };

  const command = (action: WorldActionId) => {
    setMenu(null);
    void run(() => sendWorldCommand(action));
  };

  const changeMode = (next: '2d' | '3d') => {
    setMode(next);
    try {
      localStorage.setItem(ROOM_MODE_KEY, next);
    } catch {
      /* storage may be unavailable */
    }
  };

  const selectFloor = (floor: FloorId) => {
    setViewFloor(floor);
    const target = ROOMS[yuiRoom].floor === floor ? yuiRoom : ROOM_FLOORS[floor][0];
    setViewRoom(target);
  };

  // Page Up/Down switch floors, matching the floor shortcuts in the 3D view.
  useEffect(() => {
    if (!snap?.enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      if (event.key === 'PageUp') {
        event.preventDefault();
        selectFloor(2);
      } else if (event.key === 'PageDown') {
        event.preventDefault();
        selectFloor(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap?.enabled, yuiRoom, viewFloor]);

  const transfer = (from: 'user' | 'yui', to: 'user' | 'yui') => {
    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) {
      setError('Amount must be a positive whole number of AC.');
      return;
    }
    void run(() => sendWorldTransfer(from, to, value));
  };

  const enableRoom = async () => {
    setEnabling(true);
    setError('');
    try {
      const currentRes = await fetch('/api/settings');
      const current = currentRes.ok ? await currentRes.json() : {};
      const section = { ...(current?.['virtual-room'] || {}), enableWorld: true };
      const saveRes = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 'virtual-room': section })
      });
      if (!saveRes.ok) throw new Error(`Enable failed (${saveRes.status}).`);
      const next = await fetchWorldState();
      setSnap(next);
    } catch (err: any) {
      setError(err?.message || 'Failed to enable the room.');
    } finally {
      setEnabling(false);
    }
  };

  const needs = snap?.needs;
  const roomFurniture = useMemo(() => furnitureForRoom(viewRoom), [viewRoom]);
  const roomBgOk = !bgFailed[viewRoom];
  const activityLabel = snap
    ? snap.yui.activity === 'idle'
      ? 'Idle'
      : WORLD_ACTIONS[snap.yui.activity]?.label || snap.yui.activity
    : '';
  const menuLabel = menu
    ? menu === 'center'
      ? ROOMS[viewRoom].label
      : HOTSPOTS[menu as keyof typeof HOTSPOTS]?.label
    : '';
  const localClock = new Date(Date.now() + (snap?.timezoneOffsetHours ?? 0) * 3600000);
  const clockHour = localClock.getUTCHours();
  const clockMinute = localClock.getUTCMinutes();
  const clockText = `${String(clockHour).padStart(2, '0')}:${String(clockMinute).padStart(2, '0')}`;
  const phaseIcon =
    clockHour >= 6 && clockHour < 11 ? '🌅' : clockHour >= 11 && clockHour < 17 ? '☀️' : clockHour >= 17 && clockHour < 21 ? '🌇' : '🌙';

  return (
    <div className="absolute inset-0 z-[70] bg-[#08080c] flex flex-col animate-in fade-in duration-200">
      <div className="shrink-0 h-11 px-3 flex items-center justify-between border-b border-white/5">
        <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold min-w-0">
          <Home size={15} className="shrink-0" />
          <span className="truncate">{snap?.enabled ? ROOMS[viewRoom].label : 'Virtual Room'}</span>
          <span className="text-[9px] uppercase tracking-widest text-amber-500/70 border border-amber-500/30 rounded px-1.5 py-0.5 shrink-0">beta</span>
        </div>
        <div className="flex items-center gap-1">
          {snap?.enabled && (
            <div className="flex items-center mr-1 rounded-lg border border-white/10 overflow-hidden text-[11px]">
              {(['2d', '3d'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={m === '3d' && !hasWebgl}
                  onClick={() => changeMode(m)}
                  title={m === '3d' && !hasWebgl ? 'WebGL is not available on this device' : `Switch to ${m.toUpperCase()} view`}
                  className={`px-2 py-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    mode === m ? 'bg-amber-500/20 text-amber-200' : 'text-zinc-400 hover:bg-white/5'
                  }`}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          )}
          {snap?.enabled && (
            <button
              type="button"
              onClick={() => void run(async () => ({ ok: true, snapshot: await fetchWorldState() }))}
              className="p-2 rounded-lg hover:bg-white/10 text-zinc-400"
              title="Refresh"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
            </button>
          )}
          {snap?.enabled && (
            <button
              type="button"
              onClick={() => setDetailsOpen((v) => !v)}
              className={`p-2 rounded-lg transition-colors ${detailsOpen ? 'bg-white/10 text-amber-300' : 'hover:bg-white/10 text-zinc-400'}`}
              title="Needs & wallet"
            >
              <SlidersHorizontal size={15} />
            </button>
          )}
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-white/10 text-zinc-300" title="Close">
            <X size={16} />
          </button>
        </div>
      </div>

      {snap?.enabled && (
        <div className="shrink-0 px-2.5 py-1.5 flex items-center gap-1.5 border-b border-white/5 bg-black/20 overflow-x-auto">
          <div className="flex items-center rounded-lg border border-white/10 overflow-hidden text-[11px] shrink-0">
            {FLOORS.map((floor) => (
              <button
                key={floor}
                type="button"
                onClick={() => selectFloor(floor)}
                title={`Floor ${floor} · ${ROOM_FLOORS[floor].length} rooms (Page ${floor === 2 ? 'Up' : 'Down'})`}
                className={`px-2.5 py-1 transition-colors ${
                  viewFloor === floor ? 'bg-amber-500/20 text-amber-200' : 'text-zinc-400 hover:bg-white/5'
                }`}
              >
                {floor}F · {ROOM_FLOORS[floor].length}
              </button>
            ))}
          </div>
          <span className="w-px h-4 bg-white/10 shrink-0" />
          {ROOM_FLOORS[viewFloor].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewRoom(id)}
              title={ROOMS[id].description}
              className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                viewRoom === id
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-100'
                  : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:bg-white/[0.07]'
              }`}
            >
              {yuiRoom === id && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
              {ROOMS[id].label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-zinc-400 text-sm">Loading room…</div>
      ) : !snap || !snap.enabled ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-zinc-300">The virtual room is currently off.</p>
          <p className="text-sm text-zinc-500">Enable it here, or in Settings → Modules → Virtual Room.</p>
          <button
            type="button"
            onClick={() => void enableRoom()}
            disabled={enabling}
            className="mt-1 px-4 py-2 rounded-xl text-sm font-semibold bg-amber-500/15 border border-amber-500/40 text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 flex items-center gap-2"
          >
            {enabling ? <Loader2 size={15} className="animate-spin" /> : <Home size={15} />}
            {enabling ? 'Enabling…' : 'Enable Virtual Room'}
          </button>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      ) : (
        <div className="flex-1 min-h-0 relative">
          <div ref={sceneRef} className="absolute inset-0 p-2 md:p-4 flex items-center justify-center">
            <div
              className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#14141c] shadow-inner"
              style={{
                width: sceneBox.w ? `${sceneBox.w}px` : '100%',
                height: sceneBox.h ? `${sceneBox.h}px` : '100%'
              }}
            >
              {mode === '3d' ? (
                <Suspense
                  fallback={
                    <div className="absolute inset-0 flex items-center justify-center text-xs text-zinc-400">
                      <Loader2 size={16} className="animate-spin mr-2" /> Loading 3D room…
                    </div>
                  }
                >
                  <Room3D
                    key={viewRoom}
                    viewRoom={viewRoom}
                    snapshot={snap}
                    selected={menu}
                    onSelect={(id) => setMenu(isHere ? id : null)}
                  />
                </Suspense>
              ) : (
                <>
                  {roomBgOk ? (
                    <img
                      key={viewRoom}
                      src={ROOM_BACKGROUNDS[viewRoom]}
                      alt=""
                      aria-hidden
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                      onError={() => setBgFailed((prev) => ({ ...prev, [viewRoom]: true }))}
                    />
                  ) : (
                    <div className="absolute inset-0" style={backdropStyle(viewRoom)} />
                  )}

                  {/* Soft vignette keeps the chips readable */}
                  <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.35))]" />
                </>
              )}

              {/* Top-left status chips */}
              <div className="absolute top-2 left-2 z-20 flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-full text-[11px] bg-black/55 border border-white/10 text-zinc-200 backdrop-blur-md">
                  {activityLabel}
                  {snap.yui.activityEndsAt ? ` · ${formatRemaining(snap.yui.activityEndsAt)}` : ''}
                </span>
                {!isHere && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] bg-black/55 border border-white/10 text-zinc-300 backdrop-blur-md">
                    {ROOMS[yuiRoom].label}
                  </span>
                )}
                {snap.meta.rentDue && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] bg-red-500/10 border border-red-500/30 text-red-300 backdrop-blur-md">
                    Rent due
                  </span>
                )}
              </div>

              {/* Top-right wallet chip */}
              <div className="absolute top-2 right-2 z-20 flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-black/55 border border-amber-500/25 text-amber-200 backdrop-blur-md">
                <Coins size={12} /> {snap.wallets.yui} AC
              </div>

              {/* Live clock + weather */}
              <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-full text-[11px] bg-black/55 border border-white/10 text-zinc-200 backdrop-blur-md tabular-nums">
                  {phaseIcon} {clockText}
                </span>
                {snap.weather && (
                  <span
                    className="px-2.5 py-1 rounded-full text-[11px] bg-black/55 border border-white/10 text-zinc-200 backdrop-blur-md"
                    title={`${snap.weather.label} · updated ${new Date(snap.weather.updatedAt).toLocaleTimeString()}`}
                  >
                    {snap.weather.icon} {snap.weather.tempC}°C
                  </span>
                )}
              </div>

              {mode === '2d' && (
                <>
                  {/* Furniture: icon only */}
                  {roomFurniture.map((item) => {
                    const hotspot = item.id as HotspotId;
                    const active = menu === hotspot;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        disabled={!isHere}
                        onClick={() => setMenu(active ? null : hotspot)}
                        className={`group absolute rounded-xl border flex items-center justify-center transition-all ${
                          active
                            ? 'border-amber-300/70 bg-amber-300/10 shadow-[0_0_18px_rgba(245,158,11,0.3)]'
                            : isHere
                              ? 'border-transparent hover:bg-white/[0.04] hover:border-white/15'
                              : 'border-transparent cursor-default'
                        }`}
                        style={{
                          left: `${(item.anchor.x / ROOM_COLS) * 100}%`,
                          top: `${(item.anchor.y / ROOM_ROWS) * 100}%`,
                          width: `${(item.footprint.w / ROOM_COLS) * 100}%`,
                          height: `${(item.footprint.h / ROOM_ROWS) * 100}%`
                        }}
                        title={isHere ? item.label : `${item.label} · she is in the ${ROOMS[yuiRoom].label}`}
                      >
                        {!roomBgOk && (
                          <span className="text-2xl md:text-4xl leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">{item.icon}</span>
                        )}
                        <span
                          className={`absolute bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-md text-[9px] font-medium bg-black/60 text-amber-100 border border-white/10 backdrop-blur-sm whitespace-nowrap transition-opacity ${
                            active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                    );
                  })}

                  {/* Yui sprite */}
                  {isHere && (() => {
                    const sleepingBedId = snap.yui.activity === 'sleep' && (snap.yui.hotspot === 'bed' || snap.yui.hotspot === 'bedroom_bed')
                      ? (snap.yui.hotspot as 'bed' | 'bedroom_bed')
                      : null;
                    if (sleepingBedId) {
                      const bed = HOTSPOTS[sleepingBedId];
                      const blanket = sleepingBedId === 'bed'
                        ? 'linear-gradient(180deg, rgba(244,170,196,0.94) 0%, rgba(210,120,155,0.94) 100%)'
                        : 'linear-gradient(180deg, rgba(196,164,188,0.94) 0%, rgba(150,112,145,0.94) 100%)';
                      return (
                        <div
                          className="absolute pointer-events-none z-10"
                          style={{
                            left: `${(bed.anchor.x / ROOM_COLS) * 100}%`,
                            top: `${(bed.anchor.y / ROOM_ROWS) * 100}%`,
                            width: `${(bed.footprint.w / ROOM_COLS) * 100}%`,
                            height: `${(bed.footprint.h / ROOM_ROWS) * 100}%`
                          }}
                        >
                          {/* pillow */}
                          <div
                            className="absolute rounded-xl border border-white/20"
                            style={{ left: '22%', width: '56%', top: '14%', height: '24%', background: 'rgba(255,250,245,0.96)' }}
                          />
                          {/* sleeping head peeking out */}
                          {spriteOk ? (
                            <div className="absolute overflow-hidden" style={{ left: '30%', width: '40%', top: '0%', height: '42%' }}>
                              <img
                                src="/sprites/yui_room_original.webp"
                                alt="Character sleeping"
                                className="w-full"
                                style={{ objectFit: 'cover', objectPosition: 'center 6%', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.35))' }}
                                onError={() => setSpriteOk(false)}
                              />
                            </div>
                          ) : (
                            <div className="absolute" style={{ left: '40%', top: '6%', fontSize: '18px' }}>😴</div>
                          )}
                          {/* blanket */}
                          <div
                            className="absolute rounded-t-2xl rounded-b-lg border border-white/10"
                            style={{
                              left: '6%',
                              right: '6%',
                              bottom: '6%',
                              height: '52%',
                              background: blanket,
                              boxShadow: '0 -2px 10px rgba(0,0,0,0.18)'
                            }}
                          />
                          <div
                            className="absolute rounded-full"
                            style={{ left: '16%', right: '16%', bottom: '50%', height: '8%', background: 'rgba(255,235,242,0.45)' }}
                          />
                          <div className="absolute animate-pulse text-sm md:text-base" style={{ right: '8%', top: '0%' }}>💤</div>
                        </div>
                      );
                    }
                    return (
                      <div
                        className="absolute transition-all duration-300 pointer-events-none z-10"
                        style={{
                          left: `${((pos.x + 0.5) / ROOM_COLS) * 100}%`,
                          top: `${((pos.y + 0.95) / ROOM_ROWS) * 100}%`,
                          width: `${(1.4 / ROOM_COLS) * 100}%`,
                          height: `${(1.9 / ROOM_ROWS) * 100}%`,
                          transform: 'translate(-50%, -100%)'
                        }}
                      >
                        {spriteOk ? (
                          <img
                            src="/sprites/yui_room_original.webp"
                            alt="Character"
                            className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                            onError={() => setSpriteOk(false)}
                          />
                        ) : (
                          <div className="w-full h-full flex items-end justify-center text-2xl md:text-4xl">🧍‍♀️</div>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}

              {/* Action bar */}
              {menu && isHere && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-16px)] flex flex-wrap items-center justify-center gap-1.5 px-2 py-1.5 rounded-2xl bg-black/75 border border-white/10 backdrop-blur-xl shadow-xl">
                  <span className="px-2 text-[10px] uppercase tracking-widest text-amber-300/80 whitespace-nowrap">
                    {menuLabel}
                  </span>
                  {actionsForHotspot(menu).map((action) => (
                    <button
                      type="button"
                      key={action.id}
                      onClick={() => command(action.id)}
                      disabled={busy}
                      className="px-2.5 py-1.5 rounded-xl text-xs bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-50 whitespace-nowrap"
                    >
                      {action.icon} {action.label}
                    </button>
                  ))}
                  {snap.yui.activity === 'sleep' && (
                    <button
                      type="button"
                      onClick={() => command('wake')}
                      disabled={busy}
                      className="px-2.5 py-1.5 rounded-xl text-xs bg-pink-500/20 border border-pink-400/40 text-pink-100 hover:bg-pink-500/30 disabled:opacity-50 whitespace-nowrap"
                    >
                      ⏰ Wake up
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMenu(null)}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/5"
                    title="Close"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              {!isHere ? (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-2 rounded-full text-[11px] bg-black/75 border border-white/10 backdrop-blur-xl shadow-lg whitespace-nowrap">
                  <MapPin size={13} className="text-amber-300" />
                  <span className="text-zinc-300">
                    She is in the <strong className="text-zinc-100">{ROOMS[yuiRoom].label}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewRoom(yuiRoom)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/20 border border-amber-400/40 text-amber-100 hover:bg-amber-500/30"
                  >
                    View
                  </button>
                </div>
              ) : !menu && snap.yui.activity === 'sleep' ? (
                <button
                  type="button"
                  onClick={() => command('wake')}
                  disabled={busy}
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full text-xs font-semibold bg-pink-500/30 border border-pink-300/60 text-pink-50 backdrop-blur-xl shadow-lg hover:bg-pink-500/40 disabled:opacity-50"
                >
                  ⏰ Wake up
                </button>
              ) : !menu ? (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 text-[10px] text-zinc-500 pointer-events-none">
                  Tap a piece of furniture to interact
                </div>
              ) : null}
            </div>
          </div>

          {/* Details sheet */}
          {detailsOpen && (
            <div className="absolute top-0 right-0 bottom-0 w-72 max-w-[85vw] z-40 border-l border-white/10 bg-[#0b0b10]/95 backdrop-blur-xl p-4 overflow-y-auto">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase tracking-widest text-zinc-500">Details</span>
                <button type="button" onClick={() => setDetailsOpen(false)} className="p-1 rounded text-zinc-500 hover:text-zinc-200">
                  <X size={14} />
                </button>
              </div>

              <div className="flex items-center gap-2 mb-4 text-xs">
                <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-200">
                  <Coins size={12} /> Her {snap.wallets.yui}
                </span>
                <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
                  <Coins size={12} /> You {snap.wallets.user}
                </span>
              </div>

              <div className="mb-4">
                <div className="text-[10px] uppercase tracking-widest text-zinc-500 mb-2">Needs</div>
                <div className="flex flex-col gap-2">
                  {needs &&
                    NEED_BARS.map((bar) => {
                      const raw = Math.round(needs[bar.key]);
                      const bad = bar.good ? 100 - raw : raw;
                      const color = bad >= 70 ? 'bg-red-500' : bad >= 40 ? 'bg-amber-400' : 'bg-emerald-400';
                      return (
                        <div key={bar.key} className="flex items-center gap-2 text-[11px]">
                          <span className="w-14 text-zinc-400">{bar.label}</span>
                          <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div className={`h-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, raw))}%` }} />
                          </div>
                          <span className="w-8 text-right text-zinc-400">{raw}%</span>
                        </div>
                      );
                    })}
                </div>
              </div>

              <div className="mb-4">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-zinc-500 mb-2">
                  <ArrowRightLeft size={12} /> Transfer AC
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="w-20 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-sm text-zinc-200"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => transfer('user', 'yui')}
                    className="flex-1 px-2 py-1.5 rounded-lg text-xs bg-amber-500/15 border border-amber-500/30 text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
                  >
                    You → Her
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => transfer('yui', 'user')}
                  className="mt-2 w-full px-2 py-1.5 rounded-lg text-xs bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-50"
                >
                  Her → You
                </button>
              </div>

              <div className="text-[11px] text-zinc-500 space-y-1">
                <div>Daily rent: {snap.dailyRent} AC</div>
                {snap.meta.lastEvent && (
                  <div className="pt-1 border-t border-white/5">
                    {snap.meta.lastEvent.type}: {snap.meta.lastEvent.message}
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-3 py-1.5 rounded-lg text-xs bg-red-950/90 border border-red-500/30 text-red-300">
              {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
