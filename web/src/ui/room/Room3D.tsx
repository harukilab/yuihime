import { useEffect, useRef } from 'react';
import * as THREE from '../../../vendor/three/three.module.min.js';
import {
  HOTSPOTS,
  IDLE_TILES,
  ROOM_COLS,
  ROOM_ROWS,
  type HotspotId,
  type RoomId,
  type WorldSnapshot
} from '@shared/include/world';

interface Room3DProps {
  snapshot: WorldSnapshot;
  selected: HotspotId | null;
  onSelect: (id: HotspotId | null) => void;
  /** Room to render. Defaults to the room Yui is in. */
  viewRoom?: RoomId;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function makeTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function woodTexture() {
  return makeTexture(512, 512, (ctx) => {
    const colors = ['#a97645', '#9e6c3d', '#b17c4a', '#a5723f'];
    const plank = 46;
    ctx.fillStyle = '#9c6a3b';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row * plank < 512; row++) {
      const y = row * plank;
      ctx.fillStyle = colors[row % colors.length];
      ctx.fillRect(0, y, 512, plank - 2);
      ctx.fillStyle = 'rgba(58,34,18,0.35)';
      ctx.fillRect(0, y + plank - 2, 512, 2);
      const offset = (row % 2) * 128;
      for (let x = offset; x < 512; x += 256) {
        ctx.fillRect(x, y, 2, plank - 2);
      }
      ctx.strokeStyle = 'rgba(90,55,30,0.10)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        const gy = y + 6 + i * 6;
        for (let x = 0; x <= 512; x += 32) {
          const wobble = Math.sin((x + row * 40) * 0.03) * 1.5;
          if (x === 0) ctx.moveTo(x, gy + wobble);
          else ctx.lineTo(x, gy + wobble);
        }
        ctx.stroke();
      }
    }
  });
}

function tatamiTexture() {
  return makeTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#b9c79a';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(92,112,62,0.28)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 256; x += 5) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120,140,88,0.22)';
    for (let y = 0; y < 256; y += 18) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  });
}

function tileTexture() {
  return makeTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#dfe9ee';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(150,168,180,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) ctx.fillRect(x + 4, y + 4, 56, 8);
    }
  });
}

function carpetTexture() {
  return makeTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#8a5d6b';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,210,225,0.10)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 256; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(60,30,40,0.18)';
    for (let y = 0; y < 256; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  });
}

function windowTexture() {
  return makeTexture(512, 320, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, '#ffe3bd');
    sky.addColorStop(0.45, '#ffc4cf');
    sky.addColorStop(1, '#f49ab6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 320);

    const glow = ctx.createRadialGradient(330, 96, 10, 330, 96, 150);
    glow.addColorStop(0, 'rgba(255,246,220,0.95)');
    glow.addColorStop(1, 'rgba(255,246,220,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 320);

    const blossom = (cx: number, cy: number, r: number) => {
      const shades = ['#ffd7e4', '#ffc0d4', '#ffaec7', '#fff0f5'];
      for (let i = 0; i < 7; i++) {
        const a = (Math.PI * 2 * i) / 7;
        ctx.fillStyle = shades[i % shades.length];
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe9f0';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    };

    ctx.strokeStyle = '#6b4430';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 70);
    ctx.bezierCurveTo(120, 110, 220, 60, 360, 96);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(260, 80);
    ctx.bezierCurveTo(280, 130, 320, 160, 360, 180);
    ctx.stroke();

    const clusters: Array<[number, number, number]> = [
      [70, 70, 18], [110, 96, 22], [160, 64, 16], [210, 92, 24],
      [300, 112, 20], [360, 92, 26], [420, 70, 18], [470, 104, 22],
      [250, 150, 18], [330, 160, 16], [400, 170, 20]
    ];
    clusters.forEach(([x, y, r]) => blossom(x, y, r));

    ctx.fillStyle = 'rgba(120,86,66,0.55)';
    ctx.fillRect(0, 292, 512, 28);
  });
}

function artTexture() {
  return makeTexture(256, 320, (ctx) => {
    const bg = ctx.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0, '#3a2c4a');
    bg.addColorStop(1, '#7a4b63');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#ffe0ec';
    ctx.beginPath();
    ctx.arc(176, 92, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2c1e2d';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(10, 270);
    ctx.bezierCurveTo(70, 210, 130, 250, 200, 170);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? '#ffb7cd' : '#ffd6e3';
      ctx.beginPath();
      ctx.arc(50 + i * 20, 220 - i * 12 + Math.sin(i) * 14, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export default function Room3D({ snapshot, selected, onSelect, viewRoom }: Room3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const snapRef = useRef(snapshot);
  const selectedRef = useRef(selected);
  const selectRef = useRef(onSelect);
  snapRef.current = snapshot;
  selectedRef.current = selected;
  selectRef.current = onSelect;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a0a10');
    scene.fog = new THREE.Fog('#0a0a10', 20, 34);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    const target = new THREE.Vector3(0, 0.75, 0.3);
    let azimuth = 0.55;
    let elevation = 0.72;
    let radius = 14.5;
    // Pan is clamped around the room so the camera cannot drift into the void.
    let panX = 0;
    let panZ = 0;
    const PAN_LIMIT_X = 3.2;
    const PAN_LIMIT_Z = 2.2;

    const applyCamera = () => {
      const focusX = target.x + panX;
      const focusZ = target.z + panZ;
      camera.position.set(
        focusX + Math.sin(azimuth) * Math.cos(elevation) * radius,
        target.y + Math.sin(elevation) * radius,
        focusZ + Math.cos(azimuth) * Math.cos(elevation) * radius
      );
      camera.lookAt(focusX, target.y, focusZ);
    };
    const resetView = () => {
      azimuth = 0.55;
      elevation = 0.72;
      radius = 14.5;
      panX = 0;
      panZ = 0;
      applyCamera();
    };
    applyCamera();

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute(
      'aria-label',
      '3D room. Drag to rotate, right-drag or shift-drag to pan, scroll to zoom, arrow keys pan, R resets.'
    );
    mount.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffe7c8, 0x2a1a12, 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffd3a3, 1.7);
    sun.position.set(2.5, 7.5, 4.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 22;
    sun.shadow.bias = -0.0006;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xff9d7a, 0.32);
    fill.position.set(-5, 3, 6);
    scene.add(fill);

    const mat = (color: string, extra: Record<string, any> = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...extra });

    const M = {
      wood: mat('#8a5a33', { roughness: 0.85 }),
      woodLight: mat('#b07c49', { roughness: 0.8 }),
      dark: mat('#4c3322', { roughness: 0.85 }),
      cream: mat('#f6ead7', { roughness: 0.9 }),
      white: mat('#fffaf0', { roughness: 0.95 }),
      rose: mat('#c97b86', { roughness: 0.9 }),
      roseDeep: mat('#a85a6a', { roughness: 0.9 }),
      sage: mat('#93a578', { roughness: 0.95 }),
      sageDeep: mat('#6f8259', { roughness: 0.95 }),
      skin: mat('#ffe3cc', { roughness: 0.95 }),
      hair: mat('#f7a8c4', { roughness: 0.58 }),
      dress: mat('#ffc9dc', { roughness: 0.85 }),
      gold: mat('#e8b84b', { roughness: 0.35, metalness: 0.5 }),
      black: mat('#3a2f2b', { roughness: 0.6 }),
      leaf: mat('#5f8a55', { roughness: 0.95 }),
      pot: mat('#9b6b4a', { roughness: 0.9 }),
      metal: mat('#cfd3d6', { roughness: 0.35, metalness: 0.6 })
    };

    const addBox = (
      parent: any,
      material: any,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      shadow = true
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      parent.add(mesh);
      return mesh;
    };

    const addCylinder = (
      parent: any,
      material: any,
      radiusTop: number,
      radiusBottom: number,
      height: number,
      x: number,
      y: number,
      z: number,
      segments = 24
    ) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const addSphere = (parent: any, material: any, radius: number, x: number, y: number, z: number, seg = 20) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, seg, seg), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const room = viewRoom ?? snapshot.yui.room;
    const yuiHere = snapshot.yui.room === room;
    const inStudio = room === 'studio';
    const inBathroom = room === 'bathroom';
    const inLounge = room === 'lounge';
    const inPantry = room === 'pantry';
    const inBedroom = room === 'bedroom';
    const inBalcony = room === 'balcony';

    // Floor: wood in the studio/bedroom, carpet in the lounge, tiles in
    // the bathroom/pantry, and a wooden deck on the balcony.
    const floorTex =
      inLounge ? carpetTexture() : inStudio || inBedroom || inBalcony ? woodTexture() : tileTexture();
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(inBalcony ? 6 : inStudio ? 3 : 4, inBalcony ? 4 : inStudio ? 2 : 3);
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(ROOM_COLS, 0.24, ROOM_ROWS),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: inLounge ? 0.95 : inBalcony ? 0.9 : inBedroom ? 0.8 : inPantry ? 0.6 : inStudio ? 0.75 : 0.42
      })
    );
    floor.position.y = -0.12;
    floor.receiveShadow = true;
    scene.add(floor);

    if (inStudio) {
      const tatamiTex = tatamiTexture();
      tatamiTex.wrapS = tatamiTex.wrapT = THREE.RepeatWrapping;
      tatamiTex.repeat.set(3, 2);
      const rugBorder = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 0.03, 4.6),
        mat('#6d7d54', { roughness: 0.95 })
      );
      rugBorder.position.set(0, 0.012, 1.05);
      rugBorder.receiveShadow = true;
      scene.add(rugBorder);
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 0.04, 4.2),
        new THREE.MeshStandardMaterial({ map: tatamiTex, roughness: 0.95 })
      );
      rug.position.set(0, 0.035, 1.05);
      rug.receiveShadow = true;
      scene.add(rug);
    }

    // Walls (the balcony is open-air)
    if (!inBalcony) {
      const backWall = inStudio ? '#f4e7d3' : inLounge ? '#f3e3e4' : inPantry ? '#f1ead9' : inBedroom ? '#efe4ea' : '#e6f0f3';
      const sideWall = inStudio ? '#efdfc8' : inLounge ? '#e9d2d6' : inPantry ? '#e9e0ca' : inBedroom ? '#e5d6df' : '#d9e6ea';
      addBox(scene, mat(backWall, { roughness: 0.95 }), ROOM_COLS, 3, 0.24, 0, 1.5, -ROOM_ROWS / 2 - 0.12);
      addBox(scene, mat(sideWall, { roughness: 0.95 }), 0.24, 3, ROOM_ROWS, -ROOM_COLS / 2 - 0.12, 1.5, 0);
      addBox(scene, M.dark, ROOM_COLS, 0.16, 0.05, 0, 0.08, -ROOM_ROWS / 2 + 0.02);
      addBox(scene, M.dark, 0.05, 0.16, ROOM_ROWS, -ROOM_COLS / 2 + 0.02, 0.08, 0);
    }

    // Hotspot layout helpers (shared by both rooms)
    const layout = (id: Exclude<HotspotId, 'center'>) => {
      const h = HOTSPOTS[id];
      return {
        x: h.anchor.x + h.footprint.w / 2 - ROOM_COLS / 2,
        z: h.anchor.y + h.footprint.h / 2 - ROOM_ROWS / 2,
        w: h.footprint.w,
        d: h.footprint.h
      };
    };

    const groups: Partial<Record<HotspotId, any>> = {};
    const hotspotGroup = (id: HotspotId) => {
      const group = new THREE.Group();
      group.userData.hotspot = id;
      scene.add(group);
      groups[id] = group;
      return group;
    };
    let blanketStudio: any = null;
    let blanketBedroom: any = null;

    let lanternA: any = null;
    let lanternB: any = null;

    if (inStudio) {

    // Window on the back wall
    const windowGroup = new THREE.Group();
    windowGroup.position.set(-0.5, 1.65, -3.96);
    scene.add(windowGroup);
    const view = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.72),
      new THREE.MeshBasicMaterial({ map: windowTexture() })
    );
    view.position.z = -0.03;
    windowGroup.add(view);
    addBox(windowGroup, M.dark, 3.5, 0.1, 0.12, 0, 0.94, 0, false);
    addBox(windowGroup, M.dark, 3.5, 0.1, 0.12, 0, -0.94, 0, false);
    addBox(windowGroup, M.dark, 0.1, 1.98, 0.12, -1.7, 0, 0, false);
    addBox(windowGroup, M.dark, 0.1, 1.98, 0.12, 1.7, 0, 0, false);
    addBox(windowGroup, M.dark, 0.07, 1.8, 0.1, 0, 0, 0, false);
    addBox(windowGroup, M.dark, 3.3, 0.06, 0.1, 0, 0.3, 0, false);
    addBox(windowGroup, M.dark, 3.3, 0.06, 0.1, 0, -0.34, 0, false);

    // Wall art
    const art = artTexture();
    const artFrame = new THREE.Group();
    artFrame.position.set(-4.4, 1.95, -3.97);
    scene.add(artFrame);
    addBox(artFrame, M.dark, 0.95, 1.25, 0.06, 0, 0, 0, false);
    const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshBasicMaterial({ map: art }));
    artPlane.position.z = 0.04;
    artFrame.add(artPlane);

    const art2 = new THREE.Group();
    art2.position.set(-5.97, 1.85, 1.6);
    art2.rotation.y = Math.PI / 2;
    scene.add(art2);
    addBox(art2, M.dark, 0.85, 1.1, 0.06, 0, 0, 0, false);
    const artPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.95), new THREE.MeshBasicMaterial({ map: art }));
    artPlane2.position.z = 0.04;
    art2.add(artPlane2);

    // Bed
    const bedPos = layout('bed');
    const bed = hotspotGroup('bed');
    bed.position.set(bedPos.x, 0, bedPos.z);
    addBox(bed, M.wood, 3, 0.45, 2, 0, 0.23, 0);
    addBox(bed, M.cream, 2.86, 0.28, 1.86, 0, 0.53, 0.02);
    addBox(bed, M.rose, 2.58, 0.1, 1.18, 0, 0.7, 0.3);
    addBox(bed, M.roseDeep, 2.58, 0.02, 0.22, 0, 0.755, 0.72);
    addBox(bed, M.white, 0.72, 0.16, 0.42, -0.65, 0.74, -0.62);
    addBox(bed, M.white, 0.72, 0.16, 0.42, 0.65, 0.74, -0.62);
    addBox(bed, M.dark, 3, 0.85, 0.12, 0, 0.85, -0.99);
    const catPlush = addSphere(bed, M.cream, 0.16, 0, 0.86, -0.5, 14);
    addSphere(bed, M.cream, 0.055, -0.1, 1.0, -0.5, 10);
    addSphere(bed, M.cream, 0.055, 0.1, 1.0, -0.5, 10);
    catPlush.scale.set(1.25, 0.9, 1);
    // Blanket pulled over Yui when she sleeps here.
    blanketStudio = new THREE.Group();
    blanketStudio.visible = false;
    bed.add(blanketStudio);
    addBox(blanketStudio, M.rose, 2.45, 0.16, 1.35, 0, 0.84, 0.28);
    addBox(blanketStudio, M.roseDeep, 2.45, 0.03, 0.18, 0, 0.93, 0.86);
    // Small sleeping head peeking above the pillow.
    addSphere(blanketStudio, M.skin, 0.2, 0, 0.9, -0.38, 14);
    addSphere(blanketStudio, M.hair, 0.21, 0, 0.93, -0.44, 14).scale.set(1, 0.72, 1);

    // Desk
    const deskPos = layout('desk');
    const desk = hotspotGroup('desk');
    desk.position.set(deskPos.x, 0, deskPos.z);
    addBox(desk, M.woodLight, 2, 0.1, 1, 0, 0.78, 0);
    [-0.92, 0.92].forEach((x) => {
      [-0.4, 0.4].forEach((z) => addBox(desk, M.dark, 0.08, 0.78, 0.08, x, 0.39, z));
    });
    addBox(desk, M.dark, 0.14, 0.32, 0.14, 0, 0.99, -0.18);
    addBox(desk, M.black, 0.92, 0.56, 0.06, 0, 1.32, -0.2);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.46), new THREE.MeshBasicMaterial({ color: '#ffc6dc' }));
    screen.position.set(0, 1.32, -0.165);
    desk.add(screen);
    addBox(desk, M.white, 0.62, 0.035, 0.2, 0, 0.85, 0.16, false);
    addBox(desk, M.cream, 0.12, 0.04, 0.18, 0.45, 0.84, 0.16, false);
    addCylinder(desk, M.white, 0.07, 0.06, 0.12, -0.7, 0.89, 0.2, 16);
    // chair
    addBox(desk, M.roseDeep, 0.52, 0.09, 0.52, 0, 0.5, 0.62);
    addBox(desk, M.roseDeep, 0.52, 0.46, 0.09, 0, 0.74, 0.9);
    addCylinder(desk, M.metal, 0.05, 0.05, 0.4, 0, 0.28, 0.62, 10);
    addCylinder(desk, M.metal, 0.32, 0.36, 0.05, 0, 0.06, 0.62, 18);

    // Fridge
    const fridgePos = layout('fridge');
    const fridge = hotspotGroup('fridge');
    fridge.position.set(fridgePos.x, 0, fridgePos.z);
    addBox(fridge, mat('#f2eee4', { roughness: 0.7 }), 1.3, 1.85, 1.3, 0, 0.93, 0);
    addBox(fridge, M.metal, 1.32, 0.02, 1.32, 0, 1.18, 0, false);
    addBox(fridge, M.metal, 0.05, 0.28, 0.05, -0.52, 1.42, 0.66, false);
    addBox(fridge, M.metal, 0.05, 0.28, 0.05, -0.52, 0.92, 0.66, false);
    addBox(fridge, M.rose, 0.16, 0.16, 0.02, 0.25, 1.5, 0.66, false);
    addBox(fridge, M.gold, 0.13, 0.13, 0.02, 0.05, 1.32, 0.66, false);

    // Kotatsu
    const kotatsuPos = layout('sofa');
    const kotatsu = hotspotGroup('sofa');
    kotatsu.position.set(kotatsuPos.x, 0, kotatsuPos.z);
    addCylinder(kotatsu, M.rose, 1.5, 1.72, 0.5, 0, 0.25, 0, 36);
    addCylinder(kotatsu, M.wood, 1.12, 1.12, 0.12, 0, 0.6, 0, 32);
    addCylinder(kotatsu, M.white, 0.16, 0.13, 0.14, 0.45, 0.72, -0.2, 16);
    addCylinder(kotatsu, M.white, 0.06, 0.06, 0.12, 0.72, 0.71, -0.2, 10);
    addCylinder(kotatsu, M.white, 0.09, 0.07, 0.1, -0.32, 0.7, 0.15, 14);
    addSphere(kotatsu, M.rose, 0.05, 0.05, 0.68, 0.35, 10);
    const cushionSpecs: Array<[number, number, string]> = [
      [-1.35, -0.9, '#93a578'],
      [1.35, -0.9, '#c97b86'],
      [-1.35, 0.95, '#c97b86'],
      [1.35, 0.95, '#93a578']
    ];
    cushionSpecs.forEach(([x, z, color]) => {
      const cushion = addBox(kotatsu, mat(color, { roughness: 0.95 }), 0.85, 0.12, 0.85, x, 0.07, z);
      cushion.rotation.y = 0.15 * Math.sign(x);
    });

    // Bathroom door on the left wall
    const bathPos = layout('bathdoor');
    const bath = hotspotGroup('bathdoor');
    bath.position.set(-5.92, 0, bathPos.z);
    addBox(bath, M.dark, 0.08, 2.3, 1.7, 0, 1.15, 0);
    const door = addBox(bath, mat('#d9b98f', { roughness: 0.85 }), 0.06, 2.1, 1.5, 0.06, 1.05, 0);
    for (let i = -1; i <= 1; i++) {
      addBox(bath, M.dark, 0.02, 2.0, 0.03, 0.1, 1.05, i * 0.5, false);
      addBox(bath, M.dark, 0.02, 0.03, 1.5, 0.1, 1.05 + i * 0.6, 0, false);
    }
    door.receiveShadow = true;
    const noren = new THREE.Group();
    noren.position.set(0.11, 1.55, 0);
    bath.add(noren);
    [-0.5, 0, 0.5].forEach((z) => addBox(noren, M.roseDeep, 0.03, 0.85, 0.46, 0, 0, z, false));
    const bathLight = new THREE.PointLight(0xffb86b, 3.2, 3.2, 2);
    bathLight.position.set(0.5, 1.4, 0);
    bath.add(bathLight);

    // Lounge door on the right wall
    const loungePos = layout('lounge_entrance');
    const loungeDoor = hotspotGroup('lounge_entrance');
    loungeDoor.position.set(5.92, 0, loungePos.z);
    addBox(loungeDoor, M.dark, 0.08, 2.3, 1.7, 0, 1.15, 0);
    addBox(loungeDoor, mat('#c99a6a', { roughness: 0.85 }), 0.06, 2.1, 1.5, -0.06, 1.05, 0);
    const loungeDoorLight = new THREE.PointLight(0xffb86b, 2.6, 3.2, 2);
    loungeDoorLight.position.set(-0.5, 1.4, 0);
    loungeDoor.add(loungeDoorLight);

    // Plants
    const plant = (x: number, z: number, scale = 1) => {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.scale.setScalar(scale);
      scene.add(group);
      addCylinder(group, M.pot, 0.2, 0.26, 0.34, 0, 0.17, 0, 18);
      addCylinder(group, M.leaf, 0.035, 0.045, 0.5, 0, 0.55, 0, 8);
      addSphere(group, M.leaf, 0.22, 0, 0.82, 0, 14);
      addSphere(group, M.leaf, 0.16, 0.18, 0.7, 0.08, 12);
      addSphere(group, M.leaf, 0.15, -0.16, 0.72, -0.06, 12);
      addSphere(group, M.leaf, 0.13, 0.02, 0.62, 0.18, 12);
    };
    plant(-5.45, -3.35, 1);
    plant(5.45, -3.3, 1.05);
    plant(-5.45, 3.35, 0.95);
    plant(5.5, 3.4, 1);

    // Lanterns
    const lantern = (x: number, z: number) => {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      scene.add(group);
      addCylinder(group, M.dark, 0.06, 0.08, 1.0, 0, 0.5, 0, 10);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.42, 0.34),
        new THREE.MeshStandardMaterial({
          color: '#ffd79a',
          emissive: '#ffb15a',
          emissiveIntensity: 1.15,
          roughness: 0.4
        })
      );
      glass.position.y = 1.2;
      glass.castShadow = false;
      group.add(glass);
      addBox(group, M.dark, 0.42, 0.05, 0.42, 0, 1.44, 0, false);
      addBox(group, M.dark, 0.42, 0.05, 0.42, 0, 0.96, 0, false);
      const light = new THREE.PointLight(0xffb45d, 8, 5, 2);
      light.position.set(0, 1.2, 0);
      group.add(light);
      return { light, glass };
    };
    lanternA = lantern(-4.7, 2.5);
    lanternB = lantern(4.9, 2.3);

    // Cat bed
    const catBed = new THREE.Group();
    catBed.position.set(4.6, 0, 3.1);
    scene.add(catBed);
    const catRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.11, 10, 28), M.rose);
    catRing.rotation.x = -Math.PI / 2;
    catRing.position.y = 0.12;
    catRing.castShadow = true;
    catBed.add(catRing);
    addCylinder(catBed, M.cream, 0.32, 0.32, 0.08, 0, 0.05, 0, 20);
    const cat = new THREE.Group();
    cat.position.set(0, 0.18, 0);
    catBed.add(cat);
    const catBody = addSphere(cat, mat('#f0c48a', { roughness: 0.9 }), 0.18, 0, 0, 0, 14);
    catBody.scale.set(1.5, 0.8, 1);
    addSphere(cat, mat('#f0c48a', { roughness: 0.9 }), 0.1, 0.2, 0.06, 0, 12);
    addSphere(cat, M.cream, 0.035, 0.16, 0.13, 0.04, 8);
    addSphere(cat, M.cream, 0.035, 0.25, 0.13, 0.04, 8);
    } else if (inLounge) {
      // --- Lounge ---
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(5.4, 0.04, 3.6),
        mat('#8d5f6d', { roughness: 0.98 })
      );
      rug.position.set(-0.4, 0.03, 0.9);
      rug.receiveShadow = true;
      scene.add(rug);

      // Door back to the studio (right wall)
      const doorPos = layout('lounge_door');
      const doorG = hotspotGroup('lounge_door');
      doorG.position.set(5.92, 0, doorPos.z);
      addBox(doorG, M.dark, 0.08, 2.3, 1.7, 0, 1.15, 0);
      addBox(doorG, mat('#c99a6a', { roughness: 0.85 }), 0.06, 2.1, 1.5, -0.06, 1.05, 0);
      const doorLight = new THREE.PointLight(0xffb86b, 2.8, 3, 2);
      doorLight.position.set(-0.55, 1.4, 0);
      doorG.add(doorLight);

      // Window on the back wall
      const winPos = layout('lounge_window');
      const win = new THREE.Group();
      win.position.set(winPos.x, 1.65, -3.96);
      scene.add(win);
      const view = new THREE.Mesh(
        new THREE.PlaneGeometry(3.0, 1.6),
        new THREE.MeshBasicMaterial({ map: windowTexture() })
      );
      view.position.z = -0.03;
      win.add(view);
      addBox(win, M.dark, 3.3, 0.1, 0.12, 0, 0.88, 0, false);
      addBox(win, M.dark, 3.3, 0.1, 0.12, 0, -0.88, 0, false);
      addBox(win, M.dark, 0.1, 1.86, 0.12, -1.6, 0, 0, false);
      addBox(win, M.dark, 0.1, 1.86, 0.12, 1.6, 0, 0, false);
      addBox(win, M.dark, 0.07, 1.7, 0.1, 0, 0, 0, false);

      // Sofa
      const sofaPos = layout('lounge_sofa');
      const sofa = hotspotGroup('lounge_sofa');
      sofa.position.set(sofaPos.x, 0, sofaPos.z);
      addBox(sofa, M.wood, 4.1, 0.32, 2.1, 0, 0.16, 0);
      addBox(sofa, M.roseDeep, 4, 0.34, 2, 0, 0.45, 0);
      addBox(sofa, M.rose, 3.6, 0.24, 1.5, 0, 0.72, 0.12);
      addBox(sofa, M.roseDeep, 4, 0.72, 0.3, 0, 0.85, -0.85);
      addBox(sofa, M.roseDeep, 0.3, 0.66, 2, -1.85, 0.6, 0);
      addBox(sofa, M.roseDeep, 0.3, 0.66, 2, 1.85, 0.6, 0);
      addBox(sofa, M.cream, 1.0, 0.16, 0.62, -0.9, 0.86, -0.5);
      addBox(sofa, M.cream, 1.0, 0.16, 0.62, 0.9, 0.86, -0.5);

      // TV on a low stand
      const tvPos = layout('lounge_tv');
      const tv = hotspotGroup('lounge_tv');
      tv.position.set(tvPos.x, 0, tvPos.z);
      addBox(tv, M.wood, 2.3, 0.5, 0.9, 0, 0.25, 0);
      addBox(tv, M.black, 2.0, 1.16, 0.1, 0, 1.18, -0.1);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.86, 1.02),
        new THREE.MeshBasicMaterial({ color: '#ffd3e2' })
      );
      screen.position.set(0, 1.18, -0.04);
      tv.add(screen);
      addBox(tv, M.dark, 0.5, 0.05, 0.28, 0, 0.53, -0.1, false);

      // Bookshelf on the left wall
      const shelfPos = layout('lounge_shelf');
      const shelf = hotspotGroup('lounge_shelf');
      shelf.position.set(shelfPos.x, 0, shelfPos.z);
      addBox(shelf, M.wood, 1, 2.25, 3, 0, 1.12, 0);
      const bookColors = ['#c97b86', '#93a578', '#e8b84b', '#7a9fc4', '#b98a5f'];
      for (let row = 0; row < 3; row++) {
        addBox(shelf, M.dark, 0.92, 0.05, 2.9, 0.02, 0.55 + row * 0.62, 0, false);
        for (let i = 0; i < 7; i++) {
          addBox(
            shelf,
            mat(bookColors[(i + row) % bookColors.length], { roughness: 0.9 }),
            0.16,
            0.42,
            0.12,
            0.1,
            0.8 + row * 0.62,
            -1.25 + i * 0.4,
            false
          );
        }
      }

      // Floor lamp and plant
      const lamp = new THREE.Group();
      lamp.position.set(-4.6, 0, 3.2);
      scene.add(lamp);
      addCylinder(lamp, M.metal, 0.16, 0.22, 0.05, 0, 0.03, 0, 18);
      addCylinder(lamp, M.metal, 0.035, 0.035, 1.7, 0, 0.88, 0, 10);
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.42, 0.4, 20, 1, true),
        new THREE.MeshStandardMaterial({
          color: '#ffe7c2',
          emissive: '#ffb862',
          emissiveIntensity: 0.9,
          side: THREE.DoubleSide,
          roughness: 0.7
        })
      );
      shade.position.y = 1.85;
      lamp.add(shade);
      const lampLight = new THREE.PointLight(0xffbd72, 6, 6, 2);
      lampLight.position.set(0, 1.8, 0);
      lamp.add(lampLight);

      const plant = new THREE.Group();
      plant.position.set(4.8, 0, 3.4);
      scene.add(plant);
      addCylinder(plant, M.pot, 0.2, 0.26, 0.34, 0, 0.17, 0, 18);
      addCylinder(plant, M.leaf, 0.035, 0.045, 0.5, 0, 0.55, 0, 8);
      addSphere(plant, M.leaf, 0.22, 0, 0.82, 0, 14);
      addSphere(plant, M.leaf, 0.16, 0.18, 0.7, 0.08, 12);
      addSphere(plant, M.leaf, 0.15, -0.16, 0.72, -0.06, 12);
    } else if (inPantry) {
      // --- Pantry & kitchen ---
      const pend = new THREE.PointLight(0xffe0b0, 5.5, 9, 2);
      pend.position.set(0, 2.7, 0);
      scene.add(pend);

      const fridgePos = layout('pantry_fridge');
      const fridge = hotspotGroup('pantry_fridge');
      fridge.position.set(fridgePos.x, 0, fridgePos.z);
      addBox(fridge, mat('#efe9de', { roughness: 0.65 }), 1.6, 2.0, 2.2, 0, 1.0, 0);
      addBox(fridge, M.metal, 1.62, 0.03, 2.22, 0, 1.24, 0, false);
      addBox(fridge, M.metal, 0.05, 0.5, 0.05, -0.72, 1.68, 0.55, false);
      addBox(fridge, M.metal, 0.05, 0.3, 0.05, -0.72, 0.72, 0.55, false);
      addBox(fridge, M.rose, 0.2, 0.2, 0.02, 0.35, 1.62, 1.11, false);
      addBox(fridge, M.gold, 0.14, 0.14, 0.02, 0.1, 1.35, 1.11, false);

      const counterPos = layout('pantry_counter');
      const counter = hotspotGroup('pantry_counter');
      counter.position.set(counterPos.x, 0, counterPos.z);
      addBox(counter, M.woodLight, 4, 0.86, 1, 0, 0.43, 0);
      addBox(counter, M.cream, 4.1, 0.08, 1.08, 0, 0.9, 0);
      for (let i = 0; i < 4; i++) {
        addBox(counter, M.wood, 0.86, 0.62, 0.04, -1.5 + i, 0.42, 0.52, false);
        addBox(counter, M.gold, 0.16, 0.03, 0.03, -1.5 + i, 0.5, 0.55, false);
      }
      [-1.1, -0.5, 0.5, 1.1].forEach((x) =>
        addCylinder(counter, M.black, 0.16, 0.16, 0.03, x, 0.96, 0, 16)
      );
      addCylinder(counter, M.metal, 0.2, 0.17, 0.22, 0.5, 1.05, 0, 18);
      addCylinder(counter, M.metal, 0.03, 0.03, 0.3, 0.5, 1.25, 0, 8);
      addBox(counter, M.wood, 3.6, 0.06, 0.5, 0, 1.86, -0.28, false);
      ['#c97b86', '#93a578', '#e8b84b', '#7a9fc4'].forEach((color, i) =>
        addCylinder(counter, mat(color, { roughness: 0.6 }), 0.1, 0.1, 0.24, -1.2 + i * 0.8, 2.0, -0.28, 14)
      );

      const doorPos = layout('pantry_door');
      const doorG = hotspotGroup('pantry_door');
      doorG.position.set(-5.92, 0, doorPos.z);
      addBox(doorG, M.dark, 0.08, 2.3, 1.7, 0, 1.15, 0);
      addBox(doorG, mat('#d9b98f', { roughness: 0.85 }), 0.06, 2.1, 1.5, 0.06, 1.05, 0);
      const doorLight = new THREE.PointLight(0xffb86b, 2.8, 3, 2);
      doorLight.position.set(0.55, 1.4, 0);
      doorG.add(doorLight);

      const shelf = new THREE.Group();
      shelf.position.set(5.7, 0, 0.4);
      scene.add(shelf);
      addBox(shelf, M.wood, 0.5, 2.2, 2.6, 0, 1.1, 0);
      for (let row = 0; row < 3; row++) {
        addBox(shelf, M.dark, 0.46, 0.04, 2.5, 0.02, 0.6 + row * 0.6, 0, false);
        for (let i = 0; i < 5; i++) {
          addCylinder(shelf, mat(['#e8b84b', '#c97b86', '#93a578'][(i + row) % 3]), 0.09, 0.09, 0.22, 0.02, 0.78 + row * 0.6, -1.05 + i * 0.5, 12);
        }
      }
    } else if (inBedroom) {
      // --- Bedroom ---
      const rug = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.04, 3.4), mat('#7d6a8f', { roughness: 0.98 }));
      rug.position.set(-0.6, 0.03, 1.0);
      rug.receiveShadow = true;
      scene.add(rug);

      const bedPos = layout('bedroom_bed');
      const bed = hotspotGroup('bedroom_bed');
      bed.position.set(bedPos.x, 0, bedPos.z);
      addBox(bed, M.wood, 3, 0.48, 2, 0, 0.24, 0);
      addBox(bed, M.cream, 2.88, 0.3, 1.88, 0, 0.55, 0.02);
      addBox(bed, mat('#b98aa5', { roughness: 0.9 }), 2.64, 0.12, 1.3, 0, 0.73, 0.3);
      addBox(bed, mat('#8f6a86', { roughness: 0.9 }), 2.64, 0.03, 0.26, 0, 0.8, 0.72);
      addBox(bed, M.white, 0.76, 0.18, 0.44, -0.66, 0.76, -0.62);
      addBox(bed, M.white, 0.76, 0.18, 0.44, 0.66, 0.76, -0.62);
      addBox(bed, M.dark, 3, 0.9, 0.12, 0, 0.87, -0.99);
      // Blanket pulled over Yui when she sleeps here.
      blanketBedroom = new THREE.Group();
      blanketBedroom.visible = false;
      bed.add(blanketBedroom);
      addBox(blanketBedroom, mat('#b98aa5', { roughness: 0.9 }), 2.52, 0.17, 1.45, 0, 0.86, 0.28);
      addBox(blanketBedroom, mat('#8f6a86', { roughness: 0.9 }), 2.52, 0.03, 0.2, 0, 0.95, 0.9);
      addSphere(blanketBedroom, M.skin, 0.2, 0, 0.92, -0.38, 14);
      addSphere(blanketBedroom, M.hair, 0.21, 0, 0.95, -0.44, 14).scale.set(1, 0.72, 1);

      const wardrobePos = layout('wardrobe');
      const wardrobe = hotspotGroup('wardrobe');
      wardrobe.position.set(wardrobePos.x, 0, wardrobePos.z);
      addBox(wardrobe, M.wood, 2, 2.2, 1.6, 0, 1.1, 0);
      addBox(wardrobe, M.woodLight, 0.96, 2.1, 0.05, -0.5, 1.08, 0.81, false);
      addBox(wardrobe, M.woodLight, 0.96, 2.1, 0.05, 0.5, 1.08, 0.81, false);
      addBox(wardrobe, M.gold, 0.04, 0.24, 0.04, -0.08, 1.1, 0.85, false);
      addBox(wardrobe, M.gold, 0.04, 0.24, 0.04, 0.08, 1.1, 0.85, false);
      addBox(wardrobe, mat('#dbeef5', { roughness: 0.12, metalness: 0.6 }), 0.38, 1.5, 0.02, 0, 1.3, 0.84, false);

      const winPos = layout('bedroom_window');
      const win = new THREE.Group();
      win.position.set(winPos.x, 1.65, -3.96);
      scene.add(win);
      const view = new THREE.Mesh(
        new THREE.PlaneGeometry(3.0, 1.6),
        new THREE.MeshBasicMaterial({ map: windowTexture() })
      );
      view.position.z = -0.03;
      win.add(view);
      addBox(win, M.dark, 3.3, 0.1, 0.12, 0, 0.88, 0, false);
      addBox(win, M.dark, 3.3, 0.1, 0.12, 0, -0.88, 0, false);
      addBox(win, M.dark, 0.1, 1.86, 0.12, -1.6, 0, 0, false);
      addBox(win, M.dark, 0.1, 1.86, 0.12, 1.6, 0, 0, false);
      addBox(win, M.dark, 0.07, 1.7, 0.1, 0, 0, 0, false);
      addBox(scene, mat('#c7a9c2', { roughness: 0.95 }), 0.7, 1.95, 0.06, -2.55, 1.55, -3.9, false);
      addBox(scene, mat('#c7a9c2', { roughness: 0.95 }), 0.7, 1.95, 0.06, 2.55, 1.55, -3.9, false);

      const balconyPos = layout('balcony_door');
      const balconyDoor = hotspotGroup('balcony_door');
      balconyDoor.position.set(-5.92, 0, balconyPos.z);
      addBox(balconyDoor, M.dark, 0.08, 2.3, 1.7, 0, 1.15, 0);
      addBox(balconyDoor, mat('#c9a0b4', { roughness: 0.8 }), 0.06, 2.1, 1.5, 0.06, 1.05, 0);
      addBox(balconyDoor, mat('#dbeef5', { roughness: 0.12, metalness: 0.4 }), 0.02, 1.2, 0.9, 0.1, 1.35, 0, false);
      const balconyLight = new THREE.PointLight(0xffb86b, 2.6, 3, 2);
      balconyLight.position.set(0.55, 1.4, 0);
      balconyDoor.add(balconyLight);

      const stairsPos = layout('stairs_down');
      const stairs = hotspotGroup('stairs_down');
      stairs.position.set(5.92, 0, stairsPos.z);
      addBox(stairs, M.dark, 0.08, 2.3, 1.7, 0, 1.15, 0);
      addBox(stairs, M.wood, 0.06, 2.1, 1.5, -0.06, 1.05, 0);
      for (let i = 0; i < 3; i++) {
        addBox(stairs, M.woodLight, 0.5, 0.12, 0.9, -0.35, 0.06 + i * 0.12, 0, false);
      }

      const nightstand = new THREE.Group();
      nightstand.position.set(-4.4, 0, -2.4);
      scene.add(nightstand);
      addBox(nightstand, M.wood, 0.8, 0.55, 0.7, 0, 0.28, 0);
      addCylinder(nightstand, M.white, 0.16, 0.2, 0.26, 0, 0.72, 0, 16);
      const lampLight = new THREE.PointLight(0xffcf94, 3, 4, 2);
      lampLight.position.set(0, 1.0, 0);
      nightstand.add(lampLight);
    } else if (inBalcony) {
      // --- Balcony (open air, no walls) ---
      const railPos = layout('railing');
      const railing = hotspotGroup('railing');
      railing.position.set(railPos.x, 0, railPos.z);
      for (let i = -2.5; i <= 2.5; i += 1) {
        addCylinder(railing, M.metal, 0.045, 0.045, 1.05, i, 0.52, 0, 10);
      }
      addBox(railing, M.metal, 5.4, 0.08, 0.08, 0, 1.07, 0);
      addBox(railing, M.metal, 5.4, 0.035, 0.035, 0, 0.55, 0, false);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#ffe9c0',
        emissive: '#ffc46b',
        emissiveIntensity: 1.4,
        roughness: 0.4
      });
      for (let i = -2; i <= 2; i++) {
        addSphere(railing, bulbMat, 0.06, i, 1.2, 0, 10);
      }
      const stringLight = new THREE.PointLight(0xffc46b, 3.4, 7, 2);
      stringLight.position.set(0, 1.5, 0);
      railing.add(stringLight);

      const hammockPos = layout('hammock');
      const hammock = hotspotGroup('hammock');
      hammock.position.set(hammockPos.x, 0, hammockPos.z);
      [-1.3, 1.3].forEach((x) => {
        addCylinder(hammock, M.wood, 0.07, 0.09, 1.5, x, 0.75, 0, 10);
        addCylinder(hammock, M.wood, 0.16, 0.16, 0.05, x, 0.03, 0, 14);
      });
      addBox(hammock, mat('#d4928a', { roughness: 0.95 }), 2.5, 0.06, 0.9, 0, 0.9, 0);
      addBox(hammock, mat('#c9857d', { roughness: 0.95 }), 1.4, 0.05, 0.8, 0, 0.72, 0);
      addCylinder(hammock, M.cream, 0.14, 0.14, 0.28, 0.8, 0.88, 0.1, 14);

      const planterPos = layout('planter');
      const planter = hotspotGroup('planter');
      planter.position.set(planterPos.x, 0, planterPos.z);
      for (let i = 0; i < 3; i++) {
        const z = -0.9 + i * 0.9;
        addBox(planter, M.pot, 0.7, 0.45, 0.7, 0, 0.22, z);
        addCylinder(planter, M.leaf, 0.03, 0.04, 0.5, 0, 0.65, z, 8);
        addSphere(planter, M.leaf, 0.22, 0, 0.92, z, 12);
        addSphere(planter, M.leaf, 0.14, 0.12, 0.82, z + 0.1, 10);
      }

      const exitPos = layout('balcony_exit');
      const exit = hotspotGroup('balcony_exit');
      exit.position.set(-5.92, 0, exitPos.z);
      addBox(exit, M.dark, 0.1, 2.3, 1.7, 0, 1.15, 0);
      addBox(exit, mat('#c9a0b4', { roughness: 0.8 }), 0.07, 2.1, 1.5, 0.06, 1.05, 0);
      const exitLight = new THREE.PointLight(0xffb86b, 2.6, 3, 2);
      exitLight.position.set(0.6, 1.4, 0);
      exit.add(exitLight);

      const lantern = new THREE.Group();
      lantern.position.set(5.0, 0, 2.8);
      scene.add(lantern);
      addCylinder(lantern, M.dark, 0.05, 0.07, 0.9, 0, 0.45, 0, 10);
      addSphere(lantern, bulbMat, 0.18, 0, 1.0, 0, 16);
      const lanternLight = new THREE.PointLight(0xffb45d, 6, 5, 2);
      lanternLight.position.set(0, 1.0, 0);
      lantern.add(lanternLight);
    } else if (inBathroom) {
      // --- Bathroom ---
      const glass = new THREE.MeshStandardMaterial({
        color: '#cfe8ef',
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: 0.32
      });

      // Shower enclosure
      const showerPos = layout('shower');
      const shower = hotspotGroup('shower');
      shower.position.set(showerPos.x, 0, showerPos.z);
      addBox(shower, M.white, 2, 0.08, 2, 0, 0.04, 0);
      addBox(shower, glass, 1.96, 1.9, 0.05, 0, 1.0, -0.98, false);
      addBox(shower, glass, 0.05, 1.9, 1.96, -0.98, 1.0, 0, false);
      addCylinder(shower, M.metal, 0.035, 0.035, 1.1, 0, 1.9, -0.8, 10);
      addCylinder(shower, M.metal, 0.035, 0.035, 0.55, 0, 2.42, -0.55, 10).rotation.x = Math.PI / 2.4;
      addCylinder(shower, M.metal, 0.16, 0.12, 0.06, 0, 2.4, -0.32, 18);
      addBox(shower, M.roseDeep, 0.5, 0.02, 0.32, 0.4, 0.1, 0.55, false);
      const showerLight = new THREE.PointLight(0xbcd8ff, 2.2, 4, 2);
      showerLight.position.set(0, 2.3, 0);
      shower.add(showerLight);

      // Toilet
      const toiletPos = layout('toilet');
      const toiletG = hotspotGroup('toilet');
      toiletG.position.set(toiletPos.x, 0, toiletPos.z);
      addBox(toiletG, M.white, 0.62, 0.72, 0.28, 0, 0.36, -0.36);
      addCylinder(toiletG, M.white, 0.26, 0.3, 0.4, 0, 0.2, 0.14, 22);
      addCylinder(toiletG, M.white, 0.3, 0.28, 0.06, 0, 0.42, 0.14, 22);
      addBox(toiletG, M.metal, 0.16, 0.04, 0.03, 0.34, 0.55, -0.62, false);

      // Bathtub
      const tubPos = layout('bathtub');
      const tub = hotspotGroup('bathtub');
      tub.position.set(tubPos.x, 0, tubPos.z);
      addBox(tub, M.white, 2.9, 0.42, 1.7, 0, 0.21, 0);
      addBox(tub, mat('#bfe6f2', { roughness: 0.15 }), 2.6, 0.06, 1.42, 0, 0.4, 0, false);
      addCylinder(tub, M.metal, 0.04, 0.04, 0.4, -1.25, 0.62, 0, 10);
      addCylinder(tub, M.metal, 0.03, 0.03, 0.22, -1.14, 0.8, 0, 10);
      addBox(tub, M.cream, 0.5, 0.02, 0.3, 1.05, 0.44, 0.55, false);
      const tubLight = new THREE.PointLight(0xffc08a, 2.4, 4.5, 2);
      tubLight.position.set(0, 1.6, 0);
      tub.add(tubLight);

      // Door back to the studio (left wall)
      const doorPos = layout('bath_door');
      const doorG = hotspotGroup('bath_door');
      doorG.position.set(-5.92, 0, doorPos.z);
      addBox(doorG, M.dark, 0.08, 2.3, 1.7, 0, 1.15, 0);
      addBox(doorG, mat('#d9b98f', { roughness: 0.85 }), 0.06, 2.1, 1.5, 0.06, 1.05, 0);
      const doorLight = new THREE.PointLight(0xffb86b, 2.8, 3, 2);
      doorLight.position.set(0.55, 1.4, 0);
      doorG.add(doorLight);

      // Mirror + towel rack
      addBox(scene, M.metal, 1.1, 1.0, 0.05, -3.4, 2.0, -3.95, false);
      const mirror = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.88),
        new THREE.MeshStandardMaterial({ color: '#dbeef5', roughness: 0.08, metalness: 0.7 })
      );
      mirror.position.set(-3.4, 2.0, -3.9);
      scene.add(mirror);
      addBox(scene, M.metal, 1.4, 0.04, 0.04, 3.2, 1.6, -3.9, false);
      addBox(scene, M.rose, 0.42, 0.7, 0.04, 3.0, 1.24, -3.88, false);
      addBox(scene, M.cream, 0.42, 0.7, 0.04, 3.5, 1.24, -3.88, false);

      // Small bath mat
      addBox(scene, mat('#c9dbe2', { roughness: 0.95 }), 1.6, 0.03, 0.9, 0.6, 0.016, 2.4, false);
    }

    // Yui avatar: original artwork billboard, bottom-anchored on the tile.
    const yui = new THREE.Group();
    scene.add(yui);
    const yuiHeight = 1.55;
    const yuiWidth = yuiHeight * (686 / 1435);
    const yuiCanvas = document.createElement('canvas');
    yuiCanvas.width = 1;
    yuiCanvas.height = 1;
    const yuiTexture = new THREE.CanvasTexture(yuiCanvas);
    yuiTexture.colorSpace = THREE.SRGBColorSpace;
    yuiTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const yuiImage = new Image();
    yuiImage.onload = () => {
      yuiCanvas.width = yuiImage.naturalWidth;
      yuiCanvas.height = yuiImage.naturalHeight;
      const ctx = yuiCanvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, yuiCanvas.width, yuiCanvas.height);
      ctx.drawImage(yuiImage, 0, 0);
      yuiTexture.needsUpdate = true;
    };
    yuiImage.src = '/sprites/yui_room_original.webp';
    const yuiBillboard = new THREE.Mesh(
      new THREE.PlaneGeometry(yuiWidth, yuiHeight),
      new THREE.MeshBasicMaterial({
        map: yuiTexture,
        transparent: true,
        alphaTest: 0.5,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const yuiUp = new THREE.Vector3();
    const yuiHalfUp = new THREE.Vector3();
    const placeYuiBillboard = () => {
      yuiUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      yuiHalfUp.copy(yuiUp).multiplyScalar(yuiHeight / 2);
      yuiBillboard.position.set(-yuiHalfUp.x, yuiHalfUp.y + 0.02, -yuiHalfUp.z);
      yuiBillboard.quaternion.copy(camera.quaternion);
    };
    placeYuiBillboard();
    yui.add(yuiBillboard);
    const yuiShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
    );
    yuiShadow.rotation.x = -Math.PI / 2;
    yuiShadow.position.y = 0.012;
    yuiShadow.scale.set(1, 0.55, 1);
    yui.add(yuiShadow);

    const spawn = yuiHere ? { x: snapshot.yui.x, y: snapshot.yui.y } : IDLE_TILES[room];
    const startX = spawn.x + 0.5 - ROOM_COLS / 2;
    const startZ = spawn.y + 0.5 - ROOM_ROWS / 2;
    yui.position.set(startX, 0, startZ);
    yui.visible = yuiHere;

    // Selection ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.7, 40),
      new THREE.MeshBasicMaterial({
        color: '#ffc46b',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);

    // Picking
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const findHotspot = (clientX: number, clientY: number): HotspotId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const hit of hits) {
        let object: any = hit.object;
        while (object) {
          const id = object.userData?.hotspot;
          if (id) return id as HotspotId;
          object = object.parent;
        }
      }
      return null;
    };

    let dragging = false;
    let panning = false;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;
    let lastHover = 0;

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      panning = event.button === 2 || event.shiftKey;
      moved = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      renderer.domElement.style.cursor = panning ? 'move' : 'grabbing';
      try {
        renderer.domElement.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is best-effort.
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (dragging) {
        const dx = event.clientX - lastX;
        const dy = event.clientY - lastY;
        lastX = event.clientX;
        lastY = event.clientY;
        moved += Math.abs(dx) + Math.abs(dy);
        if (panning) {
          panX = clamp(panX - dx * 0.02, -PAN_LIMIT_X, PAN_LIMIT_X);
          panZ = clamp(panZ - dy * 0.02, -PAN_LIMIT_Z, PAN_LIMIT_Z);
        } else {
          azimuth = clamp(azimuth - dx * 0.005, -0.15, 1.0);
          elevation = clamp(elevation + dy * 0.004, 0.38, 1.08);
        }
        applyCamera();
        return;
      }
      const now = performance.now();
      if (now - lastHover < 70) return;
      lastHover = now;
      const id = findHotspot(event.clientX, event.clientY);
      renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      renderer.domElement.style.cursor = moved < 6 ? 'pointer' : 'grab';
      const wasPanning = panning;
      panning = false;
      if (!wasPanning && moved < 6) {
        const id = findHotspot(event.clientX, event.clientY);
        selectRef.current(id);
      }
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      radius = clamp(radius + event.deltaY * 0.012, 11, 19);
      applyCamera();
    };

    const onDoubleClick = () => resetView();
    const onContextMenu = (event: MouseEvent) => event.preventDefault();
    const onKeyDown = (event: KeyboardEvent) => {
      const step = 0.25;
      if (event.key === 'ArrowLeft') panX = clamp(panX - step, -PAN_LIMIT_X, PAN_LIMIT_X);
      else if (event.key === 'ArrowRight') panX = clamp(panX + step, -PAN_LIMIT_X, PAN_LIMIT_X);
      else if (event.key === 'ArrowUp') panZ = clamp(panZ - step, -PAN_LIMIT_Z, PAN_LIMIT_Z);
      else if (event.key === 'ArrowDown') panZ = clamp(panZ + step, -PAN_LIMIT_Z, PAN_LIMIT_Z);
      else if (event.key === 'r' || event.key === 'R' || event.key === '0') {
        event.preventDefault();
        resetView();
        return;
      } else return;
      event.preventDefault();
      applyCamera();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('keydown', onKeyDown);

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    let frame = 0;
    let curX = startX;
    let curZ = startZ;
    const clock = new THREE.Clock();
    const nightBg = new THREE.Color('#07070d');
    const dayBg = new THREE.Color('#221b26');
    const rainBg = new THREE.Color('#2c333b');
    const bg = new THREE.Color('#0a0a10');

    const animate = () => {
      frame = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const snap = snapRef.current;

      const tx = snap.yui.x + 0.5 - ROOM_COLS / 2;
      const tz = snap.yui.y + 0.5 - ROOM_ROWS / 2;
      const here = snap.yui.room === room;
      const sleeping = here && snap.yui.activity === 'sleep';
      const sleepOnStudioBed = sleeping && snap.yui.hotspot === 'bed' && inStudio;
      const sleepOnBedroomBed = sleeping && snap.yui.hotspot === 'bedroom_bed' && inBedroom;
      if (blanketStudio) blanketStudio.visible = sleepOnStudioBed;
      if (blanketBedroom) blanketBedroom.visible = sleepOnBedroomBed;
      yui.visible = here && !sleepOnStudioBed && !sleepOnBedroomBed;
      if (here) {
        const dx = tx - curX;
        const dz = tz - curZ;
        const distance = Math.hypot(dx, dz);
        if (distance > 0.01) {
          const step = Math.min(1, (dt * 3.6) / distance);
          curX += dx * step;
          curZ += dz * step;
        }
        const bob = snap.yui.activity === 'idle' ? Math.sin(t * 2.2) * 0.02 : Math.sin(t * 7) * 0.012;
        yui.position.set(curX, bob, curZ);
        placeYuiBillboard();
      }

      const sel = selectedRef.current;
      if (sel && sel !== 'center' && HOTSPOTS[sel] && HOTSPOTS[sel].room === room) {
        const spot = layout(sel);
        const scale = (Math.max(spot.w, spot.d) * 0.42 + 0.18) / 0.625;
        ring.position.set(spot.x, 0.055, spot.z);
        ring.scale.setScalar(scale);
        ring.visible = true;
        (ring.material as any).opacity = 0.55 + Math.sin(t * 3) * 0.18;
      } else {
        ring.visible = false;
      }

      // Day/night cycle + weather ambience
      const clockInfo = snap.clock;
      const liveHour = clockInfo
        ? (((clockInfo.hour + clockInfo.minute / 60 + (Date.now() - clockInfo.now) / 3600000) % 24) + 24) % 24
        : 12;
      const daylight = smoothstep(5, 7.5, liveHour) * (1 - smoothstep(17.5, 20, liveHour));
      const weatherCode = snap.weather?.code ?? -1;
      const isRain =
        (weatherCode >= 51 && weatherCode <= 67) ||
        (weatherCode >= 80 && weatherCode <= 82) ||
        (weatherCode >= 95 && weatherCode <= 99);
      const isFog = weatherCode === 45 || weatherCode === 48;
      const dim = (isRain ? 0.6 : 1) * (isFog ? 0.75 : 1);
      const ease = Math.min(1, dt * 1.6);
      sun.intensity += ((0.22 + daylight * 1.6) * dim - sun.intensity) * ease;
      hemi.intensity += (0.22 + daylight * 0.85 - hemi.intensity) * ease;
      fill.intensity += (0.1 + daylight * 0.28 - fill.intensity) * ease;
      bg.lerpColors(nightBg, isRain ? rainBg : dayBg, daylight);
      scene.background = bg;

      if (lanternA) lanternA.light.intensity = 7.5 + Math.sin(t * 3.1) * 0.8;
      if (lanternB) lanternB.light.intensity = 7.2 + Math.sin(t * 2.7 + 1.7) * 0.9;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('keydown', onKeyDown);
      scene.traverse((object: any) => {
        if (object.isMesh) {
          object.geometry?.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material: any) => {
            material?.map?.dispose();
            material?.dispose?.();
          });
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={mountRef} className="absolute inset-0" />;
}
