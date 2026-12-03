import {
  type BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  Shape,
  SphereGeometry,
  Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** The four answer colours, in the order used everywhere else: triangle, diamond, circle, square. */
export const ANSWER_COLORS = ['#e11d48', '#0284c7', '#fbbf24', '#059669'];
const PAWN_COLORS = [...ANSWER_COLORS, '#8b5cf6', '#f97316', '#ec4899', '#14b8a6'];

export const plastic = (color: string) =>
  new MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });

export function shadowed<T extends BufferGeometry>(geometry: T, material: MeshStandardMaterial): Mesh<T> {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function extruded(points: [number, number][]): ExtrudeGeometry {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const geometry = new ExtrudeGeometry(shape, { depth: 0.5, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 8, curveSegments: 1 });
  geometry.center();
  return geometry;
}

/** The answer shapes as solid toy blocks, each about two units across. */
export const solidGeometries = (): BufferGeometry[] => [
  extruded([[-0.85, -0.65], [0.85, -0.65], [0, 0.85]]),
  extruded([[0, -0.95], [0.85, 0], [0, 0.95], [-0.85, 0]]),
  new SphereGeometry(0.98, 48, 32),
  new RoundedBoxGeometry(1.65, 1.65, 1.65, 6, 0.2),
];

/** Makes game pieces: people have round heads, bots have square ones with an antenna. */
export function pawnFactory() {
  const profile: [number, number][] = [
    [0, 0], [0.4, 0], [0.45, 0.04], [0.45, 0.14], [0.4, 0.2], [0.28, 0.32], [0.2, 0.55], [0.17, 0.72], [0.26, 0.77], [0.26, 0.82], [0, 0.86],
  ];
  const body = new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 28);
  const round = new SphereGeometry(0.28, 28, 20);
  const square = new RoundedBoxGeometry(0.54, 0.44, 0.46, 4, 0.09);
  const stalk = new CylinderGeometry(0.02, 0.02, 0.2, 8);
  const dot = new SphereGeometry(0.055, 12, 10);
  const colors = PAWN_COLORS.map(plastic);
  const dark = plastic('#10162a');
  const glow = new MeshPhysicalMaterial({ color: '#a5f3fc', emissive: '#22d3ee', emissiveIntensity: 1.4 });

  return (colorIndex: number, bot: boolean): Group => {
    const color = colors[colorIndex % colors.length]!;
    const pawn = new Group();
    pawn.add(shadowed(body, color));
    const head = shadowed(bot ? square : round, color);
    head.position.y = bot ? 1.04 : 1.07;
    pawn.add(head);
    if (bot) {
      const antenna = new Mesh(stalk, dark);
      antenna.position.y = 1.34;
      const tip = new Mesh(dot, glow);
      tip.position.y = 1.46;
      pawn.add(antenna, tip);
    }
    for (const side of [-1, 1]) {
      const eye = new Mesh(dot, bot ? glow : dark);
      eye.scale.setScalar(bot ? 1 : 0.75);
      eye.position.set(side * (bot ? 0.12 : 0.1), bot ? 1.06 : 1.1, bot ? 0.22 : 0.25);
      pawn.add(eye);
    }
    return pawn;
  };
}

/** The same player keeps the same colour in every scene. */
export function colorFor(id: string): number {
  let hash = 0;
  for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return hash % PAWN_COLORS.length;
}
