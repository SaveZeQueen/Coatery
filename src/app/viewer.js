// The 3D stage: lights, camera, gentle sway and model export.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { build } from './models.js';

export const LIGHTS = { studio: { name: 'Studio', key: 2.3, env: 0.62, at: [-3, 4.2, 5] }, raking: { name: 'Raking light', key: 3.6, env: 0.3, at: [-6, 2.4, 1.6] }, soft: { name: 'Soft daylight', key: 0.9, env: 1.15, at: [-1, 5, 5] }, dusk: { name: 'Candlelight', key: 2.6, env: 0.25, at: [2.4, -1.4, 4], color: '#ffb469' } };

export class Viewer {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false }));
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
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 6;
    const fill = new THREE.DirectionalLight('#cfe0ff', 0.5);
    fill.position.set(4, -1, 3);
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.3 }));
    backdrop.position.z = -0.95; backdrop.receiveShadow = true;
    this.scene.add(key, fill, backdrop);
    const c = (this.controls = new OrbitControls(this.camera, canvas));
    Object.assign(c, { enableDamping: true, enablePan: false, minDistance: 2.6, maxDistance: 13 });
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.swing = true;
    c.addEventListener('start', () => { this.swing = false; });
    canvas.addEventListener('dblclick', () => this.recentre());
    canvas.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
      if (!d) return;
      e.preventDefault();
      this.swing = false;
      const s = new THREE.Spherical().setFromVector3(this.camera.position);
      s.theta += d[0]; s.phi = Math.min(2.9, Math.max(0.2, s.phi + d[1]));
      this.camera.position.setFromSpherical(s);
    });
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.job = 0;
  }
  /** Apply the per-browser quality and light settings. */
  tune({ pixels = 2, shadow = 2048, light = 'studio' }) {
    const L = LIGHTS[light] ?? LIGHTS.studio, k = this.key;
    this.renderer.setPixelRatio(Math.min(pixels, 4, Math.max(1, pixels > 2 ? pixels : devicePixelRatio)));
    k.intensity = L.key; k.position.set(...L.at); k.color.set(L.color ?? '#fff3df');
    this.scene.environmentIntensity = L.env;
    k.castShadow = shadow > 0;
    if (shadow && k.shadow.mapSize.x !== shadow) { k.shadow.mapSize.set(shadow, shadow); k.shadow.map?.dispose(); k.shadow.map = null; }
    this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the whole model in view on narrow stages.
    this.camera.fov = w / h < 0.95 ? 2 * Math.atan(Math.tan(Math.PI / 12) * (0.95 / (w / h))) * (180 / Math.PI) : 30;
    this.camera.updateProjectionMatrix();
    this.draw();
  }
  recentre() { this.camera.position.set(0, 0, 7); this.controls.target.set(0, 0, 0); this.swing = true; }
  /** Swap in a new model. Later calls win if an earlier build is still running. */
  async show(design, choice, quality) {
    const job = ++this.job, next = await build(design, choice, quality);
    if (job !== this.job) { dispose(next.group); return false; }
    // Compile shaders off the main thread, so the page never freezes.
    await this.renderer.compileAsync(next.group, this.camera, this.scene).catch(() => {});
    if (job !== this.job) { dispose(next.group); return false; }
    if (this.model) { this.pivot.removeFromParent(); dispose(this.model.group); }
    this.model = next;
    this.pivot = new THREE.Group().add(next.group);
    this.scene.add(this.pivot);
    this.pose(performance.now() / 1000);
    this.draw();
    return true;
  }
  pose(t) {
    if (!this.model) return;
    const still = this.still.matches;
    if (!still) this.model.update?.(t);
    const goal = still || !this.swing ? (this.swing ? -0.3 : this.pivot.rotation.y) : 0.42 * Math.sin(t * 0.5);
    this.pivot.rotation.y = goal;
  }
  draw() { this.renderer.render(this.scene, this.camera); }
  set running(on) {
    this.renderer.setAnimationLoop(on ? () => { this.controls.update(); this.pose(performance.now() / 1000); this.draw(); } : null);
  }
  /** The current view as a PNG blob. */
  photo() { this.draw(); return new Promise((ok, no) => this.canvas.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))))); }
  async glb() {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    // Bump maps are not part of glTF; the relief itself is real geometry.
    const buf = await new GLTFExporter().parseAsync(this.model.group, { binary: true });
    return new Blob([buf], { type: 'model/gltf-binary' });
  }
}
function dispose(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const k of ['map', 'bumpMap', 'metalnessMap', 'roughnessMap', 'emissiveMap']) o.material[k]?.dispose();
    o.material.dispose();
  });
}
