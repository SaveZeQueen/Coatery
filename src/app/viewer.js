// The 3D stage: lights, camera, gentle sway and model export.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { build } from './models.js';

export const LIGHTS = {
  studio: { name: 'Studio', key: 2.3, env: 0.62, at: [-3, 4.2, 5] },
  raking: { name: 'Raking light', key: 3.6, env: 0.3, at: [-6, 2.4, 1.6] },
  soft: { name: 'Soft daylight', key: 0.9, env: 1.15, at: [-1, 5, 5] },
  dusk: { name: 'Candlelight', key: 2.6, env: 0.25, at: [2.4, -1.4, 4], color: '#ffb469' },
};

/** One canvas and scene, shared by every page that shows a model. */
export class Viewer {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      // Ask for the fast graphics card on computers that have two.
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    }));
    r.setPixelRatio(Math.min(2, devicePixelRatio));
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.62;
    pm.dispose();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.camera.position.set(0, 0, 7);
    const key = (this.key = new THREE.DirectionalLight('#fff3df', 2.3));
    key.position.set(-3, 4.2, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 6;
    const fill = new THREE.DirectionalLight('#cfe0ff', 0.5);
    fill.position.set(4, -1, 3);
    // Enough light from behind to read the back when it is turned round.
    const rear = new THREE.DirectionalLight('#dfe6ff', 1.1);
    rear.position.set(2.5, 2, -5);
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.ShadowMaterial({ opacity: 0.3 }),
    );
    backdrop.position.z = -0.95;
    backdrop.receiveShadow = true;
    this.scene.add(key, fill, rear, backdrop);
    const c = (this.controls = new OrbitControls(this.camera, canvas));
    Object.assign(c, { enableDamping: true, enablePan: false, minDistance: 2.6, maxDistance: 13 });
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.swing = true;
    c.addEventListener('start', () => {
      this.swing = false;
    });
    canvas.addEventListener('dblclick', () => this.recentre());
    canvas.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[
        e.key
      ];
      if (!d) return;
      e.preventDefault();
      this.swing = false;
      this.stir();
      const s = new THREE.Spherical().setFromVector3(this.camera.position);
      s.theta += d[0];
      s.phi = Math.min(2.9, Math.max(0.2, s.phi + d[1]));
      this.camera.position.setFromSpherical(s);
    });
    this.eye = new ResizeObserver(() => this.resize());
    this.eye.observe(canvas.parentElement);
    this.resize();
    this.born = 0;
    this.shelf = new Map();
    this.queue = Promise.resolve();
  }
  /** Apply the per-browser quality and light settings. */
  tune({ pixels = 2, shadow = 2048, light = 'studio' }) {
    const L = LIGHTS[light] ?? LIGHTS.studio;
    const k = this.key;
    this.renderer.setPixelRatio(Math.min(pixels, 4, Math.max(1, pixels > 2 ? pixels : devicePixelRatio)));
    k.intensity = L.key;
    k.position.set(...L.at);
    k.color.set(L.color ?? '#fff3df');
    this.scene.environmentIntensity = L.env;
    k.castShadow = shadow > 0;
    if (shadow && k.shadow.mapSize.x !== shadow) {
      k.shadow.mapSize.set(shadow, shadow);
      k.shadow.map?.dispose();
      k.shadow.map = null;
    }
    this.resize();
  }
  /** Move the canvas to another part of the page. `zoom` lets the wheel zoom. */
  mount(box, zoom = true) {
    this.controls.enableZoom = zoom;
    this.canvas.style.touchAction = zoom ? 'none' : 'pan-y';
    if (this.canvas.parentElement === box) return;
    this.eye.disconnect();
    box.prepend(this.canvas);
    this.eye.observe(box);
    this.recentre();
    this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the whole model in view on narrow stages.
    this.camera.fov =
      w / h < 0.95 ? 2 * Math.atan(Math.tan(Math.PI / 12) * (0.95 / (w / h))) * (180 / Math.PI) : 30;
    this.camera.updateProjectionMatrix();
    this.draw();
  }
  recentre() {
    this.camera.position.set(0, 0, 7);
    this.controls.target.set(0, 0, 0);
    this.swing = true;
    this.stir();
  }
  /**
   * Fetch a finished model from the shelf, or build it. Recent models stay on
   * the shelf, so going back to one is instant. Builds run one at a time and
   * those nobody waits for any more are skipped.
   */
  fetch(key, design, choice, quality) {
    const had = this.shelf.get(key);
    const stale = () => key !== this.wanted && key !== this.hoped;
    if (had) {
      this.shelf.delete(key);
      this.shelf.set(key, had);
      return had;
    }
    const job = this.queue.then(async () => {
      const m = stale() ? null : await build(design, choice, quality, stale);
      if (!m) return null;
      await this.ready(m);
      return m;
    });
    this.queue = job.catch(() => {});
    this.shelf.set(key, job);
    job.then(
      (m) => {
        if (m) m.held = job;
      },
      () => {},
    );
    const drop = () => {
      if (this.shelf.get(key) === job) this.shelf.delete(key);
    };
    job.then((m) => (m ? this.trim((quality?.texture ?? 2048) > 2048 ? 3 : 9) : drop()), drop);
    return job;
  }
  /** Compile shaders and send textures over a few frames, not all in one. */
  async ready(m) {
    const maps = new Set();
    m.group.traverse((o) => {
      if (o.isMesh) for (const k of MAPS) if (o.material[k]) maps.add(o.material[k]);
    });
    await this.renderer.compileAsync(m.group, this.camera, this.scene).catch(() => {});
    for (const t of maps) {
      this.renderer.initTexture(t);
      await new Promise((ok) => setTimeout(ok));
    }
  }
  trim(keep) {
    for (const [key, job] of [...this.shelf].slice(0, Math.max(0, this.shelf.size - keep))) {
      job.then(
        (m) => {
          if (m && m !== this.model) dispose(m.group);
        },
        () => {},
      );
      this.shelf.delete(key);
    }
  }
  /** Build ahead of time, for a form the pointer is resting on. */
  warm(design, choice, quality) {
    this.hoped = keyOf(design, choice, quality);
    return this.fetch(this.hoped, design, choice, { ...quality }).catch(() => null);
  }
  /** Swap in a model. Later calls win if an earlier build is still running. */
  async show(design, choice, quality) {
    const key = (this.wanted = keyOf(design, choice, quality));
    // A build skipped earlier can finish empty just as it is wanted again.
    const next =
      (await this.fetch(key, design, choice, { ...quality })) ??
      (key === this.wanted && (await this.fetch(key, design, choice, { ...quality })));
    if (key !== this.wanted || !next) return false;
    if (next !== this.model) {
      const old = this.model;
      const was = this.pivot;
      was?.removeFromParent();
      if (old && ![...this.shelf.values()].includes(old.held)) dispose(old.group);
      this.model = next;
      this.pivot = new THREE.Group().add(next.group);
      this.scene.add(this.pivot);
      this.born = performance.now();
    }
    this.stir();
    this.pose(performance.now() / 1000);
    this.draw();
    return true;
  }
  pose(t) {
    if (!this.model) return;
    const still = this.still.matches;
    if (!still) this.model.update?.(t);
    const goal =
      still || !this.swing ? (this.swing ? -0.3 : this.pivot.rotation.y) : 0.42 * Math.sin(t * 0.5);
    // A new model settles into place instead of popping in.
    const a = still ? 1 : Math.min(1, (performance.now() - this.born) / 420);
    const ease = 1 - (1 - a) ** 3;
    this.pivot.rotation.y = goal;
    this.pivot.scale.setScalar(0.94 + 0.06 * ease);
    return a < 1;
  }
  draw() {
    this.renderer.render(this.scene, this.camera);
  }
  /** Something changed: draw for a little while even if nothing moves. */
  stir() {
    this.awake = performance.now() + 700;
  }
  set running(on) {
    if (on === this.on) return;
    this.on = on;
    this.stir();
    this.renderer.setAnimationLoop(
      on
        ? () => {
            const moved = this.controls.update();
            const entering = this.pose(performance.now() / 1000);
            // Nothing to redraw when the model stands still.
            if (
              moved ||
              entering ||
              (!this.still.matches && (this.swing || this.model?.update)) ||
              performance.now() < this.awake
            )
              this.draw();
          }
        : null,
    );
  }
  /** The current view as a PNG blob. */
  photo() {
    this.draw();
    return new Promise((ok, no) => this.canvas.toBlob((b) => (b ? ok(b) : no(new Error('No picture')))));
  }
  async glb() {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    // Bump maps are not part of glTF; the relief itself is real geometry.
    const buf = await new GLTFExporter().parseAsync(this.model.group, { binary: true });
    return new Blob([buf], { type: 'model/gltf-binary' });
  }
}
/** The same text for the same model, so it is built only once. */
const keyOf = (d, choice, quality) => JSON.stringify([d.seed, d.name, d.motto, d.blazon, choice, quality]);
const MAPS = ['map', 'bumpMap', 'metalnessMap', 'roughnessMap', 'emissiveMap'];
/** Free a model's memory on the GPU. */
function dispose(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const k of MAPS) {
      const t = o.material[k];
      if (t && !t.userData.shared) {
        t.dispose();
        if (t.image instanceof ImageBitmap) t.image.close();
      }
    }
    o.material.dispose();
  });
}
