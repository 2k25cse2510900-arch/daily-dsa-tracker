"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createThreeMock() {
  class Vector2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    set(x, y) { this.x = x; this.y = y; return this; }
  }
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    normalize() { return this; }
    crossVectors() { return this; }
    applyMatrix4() { return this; }
  }
  class Matrix4 {
    compose() { return this; }
    clone() { return new Matrix4(); }
  }
  class Color {
    constructor(hex = 0xffffff) { this.r = 1; this.g = 1; this.b = 1; this.setHex(hex); }
    setHex(hex) {
      this.r = ((hex >> 16) & 255) / 255;
      this.g = ((hex >> 8) & 255) / 255;
      this.b = (hex & 255) / 255;
      return this;
    }
    setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
    copy(c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }
    offsetHSL() { return this; }
    lerp(c, t) {
      this.r += (c.r - this.r) * t;
      this.g += (c.g - this.g) * t;
      this.b += (c.b - this.b) * t;
      return this;
    }
    clone() { return new Color().setRGB(this.r, this.g, this.b); }
  }
  class Object3D {
    constructor() {
      this.position = new Vector3();
      this.rotation = new Vector3();
      this.scale = new Vector3(1, 1, 1);
      this.matrix = new Matrix4();
      this.children = [];
      this.visible = true;
      this.userData = {};
    }
    add(...objs) { this.children.push(...objs); return this; }
    updateMatrix() {}
    updateMatrixWorld() {}
    lookAt() {}
  }
  class Group extends Object3D {}
  class Scene extends Object3D {
    constructor() { super(); this.background = null; this.fog = null; }
  }
  class PerspectiveCamera extends Object3D {
    constructor(fov = 30, aspect = 1, near = 0.5, far = 1600) {
      super();
      this.fov = fov;
      this.aspect = aspect;
      this.near = near;
      this.far = far;
      this.lookAtTarget = new Vector3();
      this.projectionUpdates = 0;
    }
    lookAt(x, y, z) { this.lookAtTarget.set(x, y, z); }
    updateProjectionMatrix() { this.projectionUpdates++; }
  }
  class Geometry {
    constructor() {
      this.attributes = {
        position: {
          count: 12,
          array: new Float32Array(36),
          getX: () => 0, getY: () => 0, getZ: () => 0,
          setXYZ: () => {}, setX: () => {}, setY: () => {}, setZ: () => {},
          needsUpdate: false,
        },
      };
    }
    setAttribute(name, attr) { this.attributes[name] = attr; }
    setIndex() {}
    computeVertexNormals() {}
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    scale() { return this; }
    translate() { return this; }
    dispose() {}
  }
  class Material {
    constructor(opts = {}) { Object.assign(this, opts); this.color = new Color(opts.color ?? 0xffffff); this.emissive = new Color(opts.emissive ?? 0x000000); }
    clone() { return new Material(this); }
    dispose() {}
  }
  class Mesh extends Object3D {
    constructor(geo, mat) { super(); this.geometry = geo || new Geometry(); this.material = mat || new Material(); }
  }
  class InstancedMesh extends Mesh {
    constructor(geo, mat, count) { super(geo, mat); this.count = count; this.instanceMatrix = { needsUpdate: false }; this.instanceColor = { needsUpdate: false }; }
    setMatrixAt() {}
    setColorAt() {}
  }
  class Light extends Object3D {
    constructor() {
      super();
      this.target = new Object3D();
      this.shadow = { mapSize: { set() {} }, camera: {} };
    }
  }
  class Texture {
    constructor() { this.needsUpdate = false; this.repeat = { set() {} }; this.offset = new Vector2(0, 0); }
    dispose() {}
  }
  class Plane {
    constructor(normal, constant) { this.normal = normal; this.constant = constant; }
  }
  class Raycaster {
    constructor() {
      this.ray = {
        intersectPlane: (_plane, out) => {
          out.set(0, 0, -270);
          return true;
        },
      };
    }
    setFromCamera() {}
    intersectObjects() { return []; }
    intersectObject() { return []; }
  }
  class CatmullRomCurve3 {
    constructor(pts) { this.pts = pts; }
    getPointAt(t) {
      const idx = Math.min(this.pts.length - 1, Math.floor(t * (this.pts.length - 1)));
      return (this.pts[idx] || new Vector3()).clone();
    }
    getTangentAt() { return new Vector3(0, 0, 1); }
    getPoints(n) {
      const out = [];
      for (let i = 0; i <= n; i++) out.push(this.getPointAt(i / Math.max(1, n)));
      return out;
    }
  }
  return {
    Vector2, Vector3, Matrix4, Color, Object3D, Group, Scene, PerspectiveCamera,
    Mesh, InstancedMesh, Plane, Raycaster, CatmullRomCurve3,
    DataTexture: Texture, CanvasTexture: Texture,
    FogExp2: class { constructor(c, d) { this.color = new Color(c); this.density = d; } },
    HemisphereLight: Light, DirectionalLight: Light, PointLight: Light,
    SphereGeometry: Geometry, BoxGeometry: Geometry, CylinderGeometry: Geometry,
    ConeGeometry: Geometry, CircleGeometry: Geometry, RingGeometry: Geometry,
    PlaneGeometry: Geometry, TorusGeometry: Geometry, OctahedronGeometry: Geometry,
    DodecahedronGeometry: Geometry, IcosahedronGeometry: Geometry, TubeGeometry: Geometry, BufferGeometry: Geometry,
    BufferAttribute: class { constructor(a) { this.array = a; this.needsUpdate = false; } setXYZ() {} },
    Float32BufferAttribute: class { constructor(a) { this.array = a; this.needsUpdate = false; } setXYZ() {} },
    MeshBasicMaterial: Material, MeshLambertMaterial: Material,
    MeshStandardMaterial: Material, MeshToonMaterial: Material,
    SpriteMaterial: Material, Sprite: Mesh,
    PointsMaterial: Material, Points: Mesh,
    MathUtils: { degToRad: (d) => (d * Math.PI) / 180, radToDeg: (r) => (r * 180) / Math.PI },
    DoubleSide: 2, AdditiveBlending: 2, NearestFilter: 1, RGBAFormat: 1,
    RepeatWrapping: 1, PCFSoftShadowMap: 1, ACESFilmicToneMapping: 1,
  };
}

function loadDsaWorldHarness({ width = 340, height = 600 } = {}) {
  const THREE = createThreeMock();
  const canvasListeners = new Map();
  const windowListeners = new Map();
  const docListeners = new Map();

  function makeEl(tag) {
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      children: [],
      parentNode: null,
      clientWidth: width,
      clientHeight: height,
      appendChild(child) { child.parentNode = el; el.children.push(child); return child; },
      removeChild(child) { el.children = el.children.filter(c => c !== child); child.parentNode = null; },
      contains(target) { return target === el || el.children.includes(target); },
      getBoundingClientRect() { return { left: 0, top: 0, width: el.clientWidth, height: el.clientHeight }; },
      addEventListener(type, fn) {
        if (!canvasListeners.has(type)) canvasListeners.set(type, []);
        canvasListeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        if (!canvasListeners.has(type)) return;
        canvasListeners.set(type, canvasListeners.get(type).filter(f => f !== fn));
      },
      getContext() {
        return new Proxy({
          createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
          strokeStyle: "", fillStyle: "", lineWidth: 1, font: "", textAlign: "", textBaseline: "",
        }, {
          get(target, prop) {
            if (prop in target) return target[prop];
            return () => {};
          },
        });
      },
    };
    return el;
  }

  const canvasEl = makeEl("canvas");
  let capturedCamera = null;
  THREE.WebGLRenderer = class {
    constructor() {
      this.domElement = canvasEl;
      this.shadowMap = {};
    }
    setPixelRatio() {}
    setSize(w, h) { canvasEl.clientWidth = w; canvasEl.clientHeight = h; }
    render(_scene, cam) { capturedCamera = cam; }
    dispose() {}
  };

  let rafQueue = [];
  let nowMs = 1000;
  const container = makeEl("div");
  const topicRowEl = makeEl("div");

  const context = {
    THREE,
    console,
    Math,
    Number,
    Array,
    Object,
    Map,
    Set,
    Uint8Array,
    Float32Array,
    Date,
    setTimeout,
    clearTimeout,
    localStorage: { getItem: () => null, setItem() {} },
    performance: { now: () => nowMs },
    requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; },
    cancelAnimationFrame: () => {},
    IntersectionObserver: class { observe() {} disconnect() {} },
    window: {
      WebGLRenderingContext: true,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false }),
      addEventListener(type, fn) {
        if (!windowListeners.has(type)) windowListeners.set(type, []);
        windowListeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        if (!windowListeners.has(type)) return;
        windowListeners.set(type, windowListeners.get(type).filter(f => f !== fn));
      },
    },
    document: {
      hidden: false,
      activeElement: null,
      createElement: (tag) => makeEl(tag),
      addEventListener(type, fn) {
        if (!docListeners.has(type)) docListeners.set(type, []);
        docListeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        if (!docListeners.has(type)) return;
        docListeners.set(type, docListeners.get(type).filter(f => f !== fn));
      },
    },
  };

  const rawCode = fs.readFileSync(path.join(__dirname, "..", "public", "dsa-world-3d.js"), "utf8");
  const transformed = rawCode
    .replace(/import\s+\*\s+as\s+THREE\s+from\s+['"][^'"]+['"];?/, "")
    .replace(/export\s+function\s+/g, "function ")
    .concat("\n;globalThis.__exports = { initDSAWorld, computeSequentialProgression, grantTopicReward };\n");

  vm.runInNewContext(transformed, context, { filename: "dsa-world-3d.js" });
  const { initDSAWorld } = context.__exports;

  const topics = Array.from({ length: 23 }, (_, i) => ({
    id: `topic-${i + 1}`,
    title: i === 0 ? "Programming Fundamentals" : `Topic ${i + 1}`,
  }));
  const getTopicConfig = () => ({ stats: { totalCount: 10, completedCount: 0, pct: 0 } });

  const world = initDSAWorld({
    container,
    getTopics: () => topics,
    getTopicConfig,
    onCheckpointClick: () => {},
  });

  function stepFrames(count = 20, dtMs = 16) {
    for (let i = 0; i < count; i++) {
      nowMs += dtMs;
      const pending = rafQueue.splice(0);
      for (const cb of pending) cb(nowMs);
    }
  }

  function emitCanvas(type, eventInit = {}) {
    const ev = {
      target: canvasEl,
      preventDefaultCalled: false,
      preventDefault() { this.preventDefaultCalled = true; },
      deltaMode: 0,
      deltaX: 0,
      deltaY: 0,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      clientX: 170,
      clientY: 300,
      pointerId: 1,
      ...eventInit,
    };
    for (const fn of canvasListeners.get(type) || []) fn(ev);
    return ev;
  }

  function emitWindow(type, eventInit = {}) {
    const ev = {
      target: canvasEl,
      preventDefault() {},
      ...eventInit,
    };
    for (const fn of windowListeners.get(type) || []) fn(ev);
    return ev;
  }

  function cameraDistance() {
    assert.ok(capturedCamera, "camera should have rendered");
    return Math.hypot(
      capturedCamera.position.x - capturedCamera.lookAtTarget.x,
      capturedCamera.position.y - capturedCamera.lookAtTarget.y,
      capturedCamera.position.z - capturedCamera.lookAtTarget.z,
    );
  }

  function horizontalWorldSpan() {
    assert.ok(capturedCamera);
    const d = cameraDistance();
    const vHalfRad = (capturedCamera.fov * 0.5 * Math.PI) / 180;
    return 2 * d * Math.tan(vHalfRad) * capturedCamera.aspect;
  }

  stepFrames(5);

  return {
    world,
    canvasEl,
    topicRowEl,
    getCamera: () => capturedCamera,
    cameraDistance,
    horizontalWorldSpan,
    stepFrames,
    emitCanvas,
    emitWindow,
  };
}

test("Full route scrolling: Checkpoint 1 -> Checkpoint 23 and reverse, even when only Checkpoint 1 is unlocked", () => {
  const h = loadDsaWorldHarness();
  const startZ = h.getCamera().lookAtTarget.z;
  assert.ok(startZ < -240, `Expected initial camera near Checkpoint 1, got z=${startZ}`);

  // Scroll down continuously through the full 23-checkpoint route
  for (let i = 0; i < 60; i++) {
    const ev = h.emitCanvas("wheel", { deltaY: 120 });
    assert.equal(ev.preventDefaultCalled, true);
    h.stepFrames(3);
  }
  h.stepFrames(60);
  const endZ = h.getCamera().lookAtTarget.z;
  assert.ok(endZ > 240, `Expected scrolling down to reach Checkpoint 23 area (z > 240), got z=${endZ}`);

  // Reverse scroll back toward Checkpoint 1
  for (let i = 0; i < 60; i++) {
    h.emitCanvas("wheel", { deltaY: -120 });
    h.stepFrames(3);
  }
  h.stepFrames(60);
  const backZ = h.getCamera().lookAtTarget.z;
  assert.ok(backZ < -240, `Expected reverse scrolling to return to Checkpoint 1 area (z < -240), got z=${backZ}`);

  h.world.destroy();
});

test("Topic-click and sheet-open resize NEVER zoom the 3D scene in", () => {
  const h = loadDsaWorldHarness({ width: 340, height: 600 });
  const initialDist = h.cameraDistance();
  const initialSpan = h.horizontalWorldSpan();

  // Simulate clicking a topic row in the HTML sheet (outside canvas)
  h.emitCanvas("click", { target: h.topicRowEl });
  h.emitCanvas("wheel", { target: h.topicRowEl, deltaY: 120, ctrlKey: true });

  // Simulate opening "Programming Fundamentals" accordion -> sheet grows from 600px to 2200px tall
  h.world.resize(340, 2200);
  h.stepFrames(20);

  assert.ok(
    Math.abs(h.cameraDistance() - initialDist) < 0.05,
    `Camera distance must stay unchanged on topic sheet open (before=${initialDist}, after=${h.cameraDistance()})`
  );
  assert.ok(
    Math.abs(h.horizontalWorldSpan() - initialSpan) < 0.5,
    `Horizontal world span must stay stable (no zoom-in) when sheet expands (before=${initialSpan}, after=${h.horizontalWorldSpan()})`
  );

  // Clicking canvas scenery or calling focusTopic must never zoom either
  h.emitCanvas("pointerdown", { clientX: 120, clientY: 200 });
  h.emitWindow("pointerup", { clientX: 120, clientY: 200 });
  h.emitCanvas("click", { clientX: 120, clientY: 200 });
  h.world.focusTopic("topic-1");
  h.stepFrames(20);

  assert.ok(
    Math.abs(h.cameraDistance() - initialDist) < 0.05,
    `Canvas click / focusTopic must never alter camera distance`
  );

  h.world.destroy();
});

test("Deliberate zoom (Ctrl+wheel) works within strict min/max bounds", () => {
  const h = loadDsaWorldHarness();
  const initialDist = h.cameraDistance();

  // Zoom in to min limit
  for (let i = 0; i < 40; i++) {
    h.emitCanvas("wheel", { deltaY: -120, ctrlKey: true });
    h.stepFrames(2);
  }
  h.stepFrames(40);
  const zoomedInDist = h.cameraDistance();
  assert.ok(zoomedInDist < initialDist, "Ctrl+wheel up should zoom in slightly");
  assert.ok(zoomedInDist >= 75, `Zoom-in must remain bounded, got d=${zoomedInDist}`);

  // Zoom out to max limit
  for (let i = 0; i < 40; i++) {
    h.emitCanvas("wheel", { deltaY: 120, ctrlKey: true });
    h.stepFrames(2);
  }
  h.stepFrames(40);
  const zoomedOutDist = h.cameraDistance();
  assert.ok(zoomedOutDist > initialDist, "Ctrl+wheel down should zoom out slightly");
  assert.ok(zoomedOutDist <= 135, `Zoom-out must remain bounded, got d=${zoomedOutDist}`);

  h.world.destroy();
});

test("Limited left/right movement stays bounded and does not interfere with route scrolling", () => {
  const h = loadDsaWorldHarness();
  h.emitCanvas("pointerenter");

  // Scroll partway down the route first and let damping settle
  for (let i = 0; i < 15; i++) {
    h.emitCanvas("wheel", { deltaY: 120 });
    h.stepFrames(2);
  }
  h.stepFrames(90);
  const scrolledZ = h.getCamera().lookAtTarget.z;
  assert.ok(scrolledZ > -200, `Expected route scroll to advance past -200, got ${scrolledZ}`);

  // Press ArrowLeft / ArrowRight repeatedly: must NOT reset or interfere with scrolledZ
  for (let i = 0; i < 10; i++) {
    h.emitWindow("keydown", { key: "ArrowRight" });
    h.stepFrames(2);
  }
  h.stepFrames(20);
  assert.ok(
    Math.abs(h.getCamera().lookAtTarget.z - scrolledZ) < 0.05,
    "Lateral movement must not interfere with forward/backward route scrolling"
  );

  h.world.destroy();
});
