import {
  DirectionalLight,
  type Material,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  type Texture,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface Stage {
  scene: Scene;
  camera: PerspectiveCamera;
  light: DirectionalLight;
  /** True when the visitor asked for less motion: show the end state, don't animate towards it. */
  still: boolean;
}

export interface SceneParts<T> {
  update?: (data: T) => void;
  /** Advance the animation. `t` is seconds since mounting, `dt` since the last frame. */
  frame: (t: number, dt: number) => void;
  /** Place the camera for this width / height. */
  fit: (aspect: number) => void;
  dispose?: () => void;
}

export interface Mounted<T> {
  update: (data: T) => void;
  dispose: () => void;
}

export type SceneBuilder<T> = (stage: Stage) => SceneParts<T>;

/** Render a scene into `el` until disposed. Throws if WebGL is unavailable. */
export function mountScene<T>(el: HTMLElement, build: SceneBuilder<T>): Mounted<T> {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  el.append(renderer.domElement);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.4;

  const light = new DirectionalLight('#fff4e6', 1.9);
  light.position.set(-4, 9, 6);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = 0.03;
  light.shadow.radius = 5;
  scene.add(light);

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const stage: Stage = { scene, camera: new PerspectiveCamera(32, 1, 0.1, 200), light, still: motion.matches };
  const parts = build(stage);

  let raf = 0;
  let last = 0;
  let t = 0;
  let onScreen = true;

  const draw = (dt: number) => {
    t += dt;
    parts.frame(t, dt);
    renderer.render(scene, stage.camera);
  };
  const loop = (ms: number) => {
    raf = requestAnimationFrame(loop);
    // Cap the step so returning to the tab doesn't jump the animation.
    draw(Math.min((ms - last) / 1000, 0.05));
    last = ms;
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (stage.still) draw(0);
    else if (onScreen && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };

  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = el;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    stage.camera.aspect = w / h;
    parts.fit(w / h);
    stage.camera.updateProjectionMatrix();
    draw(0);
  });
  const visible = new IntersectionObserver(([entry]) => {
    onScreen = !!entry?.isIntersecting;
    sync();
  });
  const onMotion = () => {
    stage.still = motion.matches;
    sync();
  };
  resize.observe(el);
  visible.observe(el);
  motion.addEventListener('change', onMotion);
  document.addEventListener('visibilitychange', sync);

  return {
    update(data) {
      parts.update?.(data);
      if (stage.still) draw(0);
    },
    dispose() {
      cancelAnimationFrame(raf);
      parts.dispose?.();
      resize.disconnect();
      visible.disconnect();
      motion.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', sync);
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        for (const m of ([] as Material[]).concat(o.material)) {
          (m as Material & { map?: Texture | null }).map?.dispose();
          m.dispose();
        }
      });
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

/** Move `from` towards `to`, at the same speed whatever the frame rate. */
export const ease = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
