import {
  CanvasTexture,
  CylinderGeometry,
  DynamicDrawUsage,
  type Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Color,
  DoubleSide,
  SRGBColorSpace,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ANSWER_COLORS, colorFor, pawnFactory, plastic, shadowed, solidGeometries } from './pieces';
import { type SceneBuilder, type Stage, ease } from './runtime';

export interface Piece {
  id: string;
  bot: boolean;
  connected: boolean;
}

function addFloor({ scene, light }: Stage, radius: number) {
  const floor = shadowed(new CylinderGeometry(radius, radius * 1.02, 0.5, 96), new MeshStandardMaterial({ color: '#4a3fa0', roughness: 0.85 }));
  floor.position.y = -0.25;
  const rim = new Mesh(new TorusGeometry(radius, 0.07, 12, 128), new MeshStandardMaterial({ color: '#8b5cf6', emissive: '#7c3aed', emissiveIntensity: 0.5 }));
  rim.rotation.x = Math.PI / 2;
  scene.add(floor, rim);
  const c = light.shadow.camera;
  c.left = c.bottom = -radius * 1.1;
  c.right = c.top = radius * 1.1;
  c.far = 40;
}

/** Home: the four answer shapes as toy blocks on a turntable, leaning towards the pointer. */
export const solids: SceneBuilder<Piece[]> = (stage) => {
  const { scene, camera } = stage;
  addFloor(stage, 3.7);
  const spin = new Object3D();
  scene.add(spin);
  const spots = [
    { x: -1.55, z: 0.9, y: 1.0 },
    { x: 1.5, z: 1.0, y: 1.22 },
    { x: 1.35, z: -1.5, y: 0.98 },
    { x: -1.4, z: -1.45, y: 0.83 },
  ];
  const blocks = solidGeometries().map((geometry, i) => {
    const mesh = shadowed(geometry, plastic(ANSWER_COLORS[i]!));
    mesh.position.set(spots[i]!.x, spots[i]!.y, spots[i]!.z);
    spin.add(mesh);
    return mesh;
  });

  const pointer = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  };
  addEventListener('pointermove', onMove, { passive: true });

  return {
    dispose: () => removeEventListener('pointermove', onMove),
    fit(aspect) {
      const d = aspect < 1.25 ? 17 / Math.max(aspect, 0.6) : 13.5;
      camera.position.set(0, d * 0.42, d * 0.9);
      camera.lookAt(0, 0.75, 0);
    },
    frame(t, dt) {
      spin.rotation.y = 0.2 + t * 0.22;
      scene.rotation.y = ease(scene.rotation.y, pointer.x * 0.25, 4, dt);
      scene.rotation.x = ease(scene.rotation.x, pointer.y * 0.06, 4, dt);
      blocks.forEach((b, i) => {
        // Blocks take turns hopping, like a piece being played.
        const beat = (t * 0.5 + i * 0.25) % 1;
        const hop = beat < 0.28 ? Math.sin((beat / 0.28) * Math.PI) : 0;
        b.position.y = spots[i]!.y + hop * 0.75;
        b.rotation.y = -spin.rotation.y * 0.6 + hop * 0.5;
      });
    },
  };
};

/** Lobby: one game piece per player, dropping onto the board as they join. */
export const crowd: SceneBuilder<Piece[]> = (stage) => {
  const { scene, camera } = stage;
  addFloor(stage, 5);
  const makePawn = pawnFactory();
  const pawns = new Map<string, { group: Group; x: number; z: number; y: number; vy: number; size: number }>();
  let scale = 1;

  return {
    update(pieces) {
      const ids = new Set(pieces.map((p) => p.id));
      for (const [id, pawn] of pawns) {
        if (ids.has(id)) continue;
        scene.remove(pawn.group);
        pawns.delete(id);
      }
      // Sunflower spacing fills the board evenly for any number of players.
      const gap = Math.min(1.25, 4.3 / Math.sqrt(Math.max(pieces.length, 1)));
      scale = Math.min(1.35, gap * 1.15);
      pieces.forEach((p, i) => {
        const r = gap * Math.sqrt(i + (pieces.length > 1 ? 0.5 : 0));
        const angle = i * 2.39996 + 0.6;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        let pawn = pawns.get(p.id);
        if (!pawn) {
          const group = makePawn(colorFor(p.id), p.bot);
          group.position.set(x, 0, z);
          pawn = { group, x, z, y: stage.still ? 0 : 5 + (i % 5) * 0.8, vy: 0, size: 1 };
          pawns.set(p.id, pawn);
          scene.add(group);
        }
        pawn.x = x;
        pawn.z = z;
        pawn.size = p.connected ? 1 : 0.6;
      });
    },
    fit(aspect) {
      const d = Math.max(15, 23 / aspect);
      camera.position.set(0, d * 0.5, d * 0.87);
      camera.lookAt(0, -0.1, 0);
    },
    frame(t, dt) {
      let i = 0;
      for (const p of pawns.values()) {
        if (p.y > 0 || p.vy !== 0) {
          p.vy -= 24 * dt;
          p.y += p.vy * dt;
          if (p.y <= 0) {
            p.y = 0;
            p.vy = p.vy < -2 ? -p.vy * 0.35 : 0;
          }
        }
        const g = p.group;
        const rate = stage.still ? Infinity : 6;
        g.position.x = stage.still ? p.x : ease(g.position.x, p.x, rate, dt);
        g.position.z = stage.still ? p.z : ease(g.position.z, p.z, rate, dt);
        g.position.y = p.y + Math.max(Math.sin(t * 2.4 + i * 1.7) - 0.75, 0) * 0.6;
        g.scale.setScalar(stage.still ? scale * p.size : ease(g.scale.x, scale * p.size, rate, dt));
        g.rotation.y = Math.sin(t * 0.8 + i) * 0.35;
        i++;
      }
    },
  };
};

/** The rank as printed on the front of a podium block. */
function numeral(rank: number): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const font = '900 210px "Rubik Variable", sans-serif';
  const paint = () => {
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(rank), 128, 138);
    texture.needsUpdate = true;
  };
  paint();
  void document.fonts.load(font).then(paint, () => {});
  return new Mesh(new PlaneGeometry(1.15, 1.15), new MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }));
}

const CONFETTI = 160;

/** Results: blocks rise in the order third, second, first, then the winner gets confetti. */
export const podium: SceneBuilder<Piece[]> = (stage) => {
  const { scene, camera, light } = stage;
  const c = light.shadow.camera;
  c.left = c.bottom = -6;
  c.right = c.top = 6;
  c.far = 40;
  const makePawn = pawnFactory();
  // By rank: gold in the middle, silver on the left, bronze on the right.
  const places = [
    { x: 0, height: 3, color: '#f5b301', delay: 1.5 },
    { x: -2.4, height: 2.15, color: '#93a3bd', delay: 0.8 },
    { x: 2.4, height: 1.5, color: '#c2703d', delay: 0.1 },
  ];
  const columns: { place: (typeof places)[number]; group: Object3D; pawn: Group }[] = [];

  const confetti = new InstancedMesh(new PlaneGeometry(0.13, 0.2), new MeshBasicMaterial({ side: DoubleSide }), CONFETTI);
  confetti.instanceMatrix.setUsage(DynamicDrawUsage);
  confetti.frustumCulled = false;
  const bits = Array.from({ length: CONFETTI }, (_, i) => {
    confetti.setColorAt(i, new Color(ANSWER_COLORS[i % 4]!));
    return { x: (Math.random() - 0.5) * 9, y: 7 + Math.random() * 7, z: (Math.random() - 0.5) * 4, speed: 1.3 + Math.random() * 1.4, turn: Math.random() * 6 };
  });
  confetti.visible = false;
  scene.add(confetti);
  const dummy = new Object3D();

  return {
    update(pieces) {
      if (columns.length) return;
      pieces.slice(0, 3).forEach((p, i) => {
        const place = places[i]!;
        const group = new Object3D();
        const block = shadowed(new RoundedBoxGeometry(2.2, place.height, 2, 5, 0.14), plastic(place.color));
        block.position.y = -place.height / 2;
        const number = numeral(i + 1);
        number.position.set(0, -0.78, 1.012);
        const pawn = makePawn(colorFor(p.id), p.bot);
        pawn.scale.setScalar(1.35);
        group.add(block, number, pawn);
        group.position.set(place.x, 0, 0);
        scene.add(group);
        columns.push({ place, group, pawn });
      });
    },
    fit(aspect) {
      // The three blocks always span the full width, so the names below line up with them.
      const halfFov = (camera.fov * Math.PI) / 360;
      camera.position.set(0, 3.6, 3.65 / (Math.tan(halfFov) * aspect) + 1);
      camera.lookAt(0, 2.45, 0);
    },
    frame(t, dt) {
      for (const { place, group, pawn } of columns) {
        const p = stage.still ? 1 : Math.min(Math.max((t - place.delay) / 0.7, 0), 1);
        // Overshoot slightly, then settle.
        const k = 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
        group.position.y = place.height * k - (p === 0 ? 2.2 : 0);
        group.visible = p > 0;
        const cheer = p === 1 && !stage.still ? Math.abs(Math.sin((t - place.delay) * (place.x === 0 ? 4 : 2.5))) : 0;
        pawn.position.y = cheer * (place.x === 0 ? 0.35 : 0.12);
        pawn.rotation.y = place.x === 0 ? Math.sin(t * 2) * 0.4 : -place.x * 0.1;
      }
      confetti.visible = !stage.still && t > 2.1 && t < 14;
      if (!confetti.visible) return;
      bits.forEach((b, i) => {
        b.y -= b.speed * dt;
        // Keep falling for a few seconds, then let the last pieces land.
        if (b.y < -1 && t < 8) b.y += 9;
        dummy.position.set(b.x + Math.sin(t * 1.5 + b.turn) * 0.3, b.y, b.z);
        dummy.rotation.set(t * 3 + b.turn, t * 2 + b.turn, 0);
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      });
      confetti.instanceMatrix.needsUpdate = true;
    },
  };
};
