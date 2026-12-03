import { CylinderGeometry, Mesh, MeshStandardMaterial, Object3D, TorusGeometry } from 'three';
import { ANSWER_COLORS, plastic, shadowed, solidGeometries } from './pieces';
import { type SceneBuilder, type Stage, ease } from './runtime';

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
export const solids: SceneBuilder = (stage) => {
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
