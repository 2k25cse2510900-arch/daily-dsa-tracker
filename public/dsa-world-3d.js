/**
 * DSAverse 3D Master World — public/dsa-world-3d.js
 * Reference-Locked Elevated 3D Candy Crush Roadmap across 6 Large Biomes (23 Levels).
 *
 * Biomes:
 *   1. Meadow          (Levels 1–3)   z: -280 .. -210
 *   2. Dense Forest    (Levels 4–7)   z: -210 .. -100
 *   3. Desert          (Levels 8–11)  z: -100 .. +10
 *   4. Mountain Kingdom(Levels 12–15) z: +10  .. +120
 *   5. Ocean/Underwater(Levels 16–19) z: +120 .. +210
 *   6. Fantasy World   (Levels 20–23) z: +210 .. +280
 *
 * API (preserved):
 *   export function initDSAWorld({ container, getTopics, getTopicConfig, onCheckpointClick })
 *   returns { resize, refresh, destroy, focusTopic }
 */
import * as THREE from '/vendor/three.module.min.js';

/* ─── deterministic pseudo-random & math helpers ─── */
let _seed = 1337;
function srng(a, b) {
  _seed = (_seed * 16807) % 2147483647;
  return a + ((_seed - 1) / 2147483646) * (b - a);
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ─── progress colours (preserved) ─── */
const C_INCOMPLETE = 0x4c4480;
const C_PARTIAL    = 0xef4444;
const C_COMPLETE   = 0xf59e0b;
const C_COMPLETE_E = 0xb45309;

/* ─── Expanded 6-World Route Z extent (-280 to +280 = 560 units) ─── */
const ROUTE_Z_MIN = -280;
const ROUTE_Z_MAX =  280;
const WATER_Y     =  0.25;
/* ─── Single configurable fixed camera distance (Part A) ─── */
const CAMERA_DISTANCE_FIXED = 100;
const QUALIFY_PCT = 50;
const PATH_CORRIDOR_HALF_W = 0.65; // Limited lateral corridor within road boundaries (0.5-0.8 wu)
const REWARD_STORAGE_KEY = 'dsaverse_world_rewards_v1';

/* ─── Anime Toon Cel-Shading Gradient Map (zero-cost crisp light bands) ─── */
function makeToonGradient(steps = 4) {
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) {
    const shade = Math.round(95 + (i / Math.max(1, steps - 1)) * 160);
    data[i * 4] = shade;
    data[i * 4 + 1] = shade;
    data[i * 4 + 2] = shade;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/* ─── Pure Learning-Based Sequential Progression Helper ─── */
export function computeSequentialProgression(topics, getTopicConfig) {
  const list = Array.isArray(topics) ? topics : [];
  const states = [];
  const pcts = [];
  const qualified = [];
  for (let i = 0; i < list.length; i++) {
    const cfg = getTopicConfig ? getTopicConfig(list[i].id) : null;
    const total = cfg?.stats?.totalCount ?? 0;
    const done = cfg?.stats?.completedCount ?? 0;
    const pct = total > 0 ? (done / total) * 100 : 0;
    pcts.push(pct);
    qualified.push(total > 0 && pct >= QUALIFY_PCT);
    states.push(total > 0 && done === total ? 'complete' : done > 0 ? 'partial' : 'incomplete');
  }
  let maxQualifiedIdx = -1;
  for (let i = 0; i < list.length; i++) {
    if (qualified[i]) maxQualifiedIdx = i;
    else break;
  }
  const maxReachableIdx = list.length === 0
    ? 0
    : clamp(maxQualifiedIdx + 1, 0, list.length - 1);
  return { maxQualifiedIdx, maxReachableIdx, states, pcts, qualified };
}

function getSafeStorage(customStorage) {
  if (customStorage) return customStorage;
  try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null; }
  catch (_) { return null; }
}

export function loadRewardStore(customStorage) {
  const st = getSafeStorage(customStorage);
  if (!st) return { claimed: {} };
  try {
    const raw = st.getItem(REWARD_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object' && parsed.claimed && typeof parsed.claimed === 'object') {
      return parsed;
    }
  } catch (_) {}
  return { claimed: {} };
}

export function grantTopicReward(topicId, topicIdx, topicTitle, customStorage) {
  if (!topicId) return { granted: false, reward: null, totalXp: 0, totalCoins: 0, count: 0 };
  const store = loadRewardStore(customStorage);
  const already = !!store.claimed[topicId];
  if (!already) {
    const xp = 100 + (topicIdx + 1) * 15;
    const coins = 25 + Math.floor((topicIdx + 1) * 2.5);
    const gems = (topicIdx + 1) % 3 === 0 ? 1 : 0;
    store.claimed[topicId] = {
      xp,
      coins,
      gems,
      badge: `${topicTitle || topicId} Mastered`,
      claimedAt: Date.now(),
    };
    const st = getSafeStorage(customStorage);
    if (st) {
      try { st.setItem(REWARD_STORAGE_KEY, JSON.stringify(store)); } catch (_) {}
    }
  }
  let totalXp = 0, totalCoins = 0, totalGems = 0, count = 0;
  for (const k of Object.keys(store.claimed)) {
    const r = store.claimed[k];
    if (!r) continue;
    totalXp += r.xp || 0;
    totalCoins += r.coins || 0;
    totalGems += r.gems || 0;
    count += 1;
  }
  return {
    granted: !already,
    reward: store.claimed[topicId] || null,
    totalXp,
    totalCoins,
    totalGems,
    count,
  };
}

/* ─── Winding S-curve road X(z) ─── */
function roadXAt(z) {
  const t = clamp((z - ROUTE_Z_MIN) / (ROUTE_Z_MAX - ROUTE_Z_MIN), 0, 1);
  return Math.sin(t * Math.PI * 4.2) * 24 + Math.cos(t * Math.PI * 1.8) * 6;
}

/* ─── Organic warped biome boundary Z(x) ─── */
function warpedZ(x, z) {
  return z + Math.sin(x * 0.055) * 8.0 + Math.cos(x * 0.11) * 4.0;
}

/*
 * Six large connected biomes along Z:
 *   0: Meadow           (Levels 1–3)   z < -210
 *   1: Dense Forest     (Levels 4–7)   -210 .. -100
 *   2: Desert           (Levels 8–11)  -100 .. +10
 *   3: Mountain Kingdom (Levels 12–15) +10  .. +120
 *   4: Ocean/Underwater (Levels 16–19) +120 .. +210
 *   5: Fantasy World    (Levels 20–23) z >= +210
 */
const BIOME_BOUNDS = [-210, -100, 10, 120, 210];

function biomeWeights(x, z) {
  const wz = warpedZ(x, z);
  const w = [0, 0, 0, 0, 0, 0];
  const blend = 14;
  const s0 = smoothstep(BIOME_BOUNDS[0] - blend, BIOME_BOUNDS[0] + blend, wz);
  const s1 = smoothstep(BIOME_BOUNDS[1] - blend, BIOME_BOUNDS[1] + blend, wz);
  const s2 = smoothstep(BIOME_BOUNDS[2] - blend, BIOME_BOUNDS[2] + blend, wz);
  const s3 = smoothstep(BIOME_BOUNDS[3] - blend, BIOME_BOUNDS[3] + blend, wz);
  const s4 = smoothstep(BIOME_BOUNDS[4] - blend, BIOME_BOUNDS[4] + blend, wz);
  w[0] = 1 - s0;
  w[1] = s0 * (1 - s1);
  w[2] = s1 * (1 - s2);
  w[3] = s2 * (1 - s3);
  w[4] = s3 * (1 - s4);
  w[5] = s4;
  return w;
}

function biomeNameAtZ(z) {
  if (z < -210) return 'Meadow';
  if (z < -100) return 'Dense Forest';
  if (z < 10)   return 'Desert';
  if (z < 120)  return 'Mountain Kingdom';
  if (z < 210)  return 'Ocean & Underwater';
  return 'Fantasy Kingdom';
}

/* ─── Continuous sculpted terrain height ─── */
function rawBiomeHeight(x, z, w) {
  const rx = roadXAt(z);
  const distRoad = Math.abs(x - rx);

  // 0: Meadow — multi-octave rolling grassy knolls, pond hollows & outer hills
  const hMeadow = Math.sin(x * 0.065) * 2.2 + Math.cos(z * 0.075) * 1.75 + Math.sin((x - z) * 0.045) * 1.3 + Math.cos(x * 0.16 + z * 0.14) * 0.55 + smoothstep(16, 62, distRoad) * 4.2 + 0.9;

  // 1: Dense Forest — undulating woodland ridges, mossy banks & valleys
  const hForest = 1.6 + Math.sin(x * 0.08 + 1) * 1.9 + Math.cos(z * 0.08) * 1.45 + Math.sin(x * 0.18 - z * 0.12) * 0.55 + smoothstep(12, 54, distRoad) * 4.8;

  // 2: Desert — sweeping multi-layered sand dunes with sharp windward crests
  const duneWave = Math.sin(x * 0.055 + z * 0.05) * 4.2 + Math.abs(Math.cos(x * 0.04 - z * 0.085)) * 3.1 + Math.sin(x * 0.14 + z * 0.12) * 0.6;
  const hDesert = 2.0 + duneWave + smoothstep(16, 60, distRoad) * 3.8;

  // 3: Mountain Kingdom — deep ascending pass along road, tall rocky ridges on flanks
  const flank = smoothstep(8, 36, distRoad);
  const peakNoise = Math.abs(Math.sin(x * 0.075) * Math.cos(z * 0.065)) * 18 + Math.sin(x * 0.16) * 4.8;
  const passClimb = smoothstep(12, 65, z) * (1 - smoothstep(65, 118, z)) * 9.5;
  const hMountain = 3.0 + passClimb + flank * (13.0 + peakNoise);

  // 4: Ocean & Underwater — coastline drop into deep seabed & outer islands
  const shoreDrop = -3.4 + Math.sin(x * 0.06) * 0.65;
  const outerCoast = smoothstep(42, 95, Math.abs(x)) * 5.2;
  const hOcean = shoreDrop + outerCoast;

  // 5: Fantasy World — raised enchanted plateau with terraced crystal hills
  const hFantasy = 2.8 + Math.sin(x * 0.075) * 2.2 + Math.cos(z * 0.07) * 1.8 + smoothstep(16, 58, distRoad) * 5.2;

  return w[0] * hMeadow + w[1] * hForest + w[2] * hDesert + w[3] * hMountain + w[4] * hOcean + w[5] * hFantasy;
}

function roadElevationAt(z) {
  const w = biomeWeights(roadXAt(z), z);
  // Mountain Kingdom climbs visibly up and down
  const passClimb = smoothstep(12, 65, z) * (1 - smoothstep(65, 118, z)) * 9.5;
  // Ocean: bridge entry then underwater tunnel dip
  const bridgeBump = smoothstep(120, 134, z) * (1 - smoothstep(138, 148, z)) * 1.9;
  const tunnelDip  = smoothstep(146, 158, z) * (1 - smoothstep(192, 206, z)) * -2.6;
  return w[0] * 0.7 + w[1] * 1.3 + w[2] * 1.9 + w[3] * (3.2 + passClimb) + w[4] * (0.4 + bridgeBump + tunnelDip) + w[5] * 2.6;
}

function heightAt(x, z) {
  const w = biomeWeights(x, z);
  const raw = rawBiomeHeight(x, z, w);
  const distRoad = Math.abs(x - roadXAt(z));
  const roadBlend = 1 - smoothstep(2.8, 9.2, distRoad);
  return lerp(raw, roadElevationAt(z), roadBlend);
}

/* ─── Checkpoint positions along S-curve ─── */
function checkpointPositions(n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    const z = lerp(ROUTE_Z_MIN, ROUTE_Z_MAX, t);
    const x = roadXAt(z);
    const y = roadElevationAt(z);
    pts.push(new THREE.Vector3(x, y, z));
  }
  return pts;
}

/* ══════════════════════════════════════════════════════════
   MAIN ENTRY POINT
══════════════════════════════════════════════════════════ */
export function initDSAWorld({ container, getTopics, getTopicConfig, onCheckpointClick, pageScrollDriven = false }) {
  _seed = 1337;

  if (!window.WebGLRenderingContext) {
    renderFallback(container, getTopics ? getTopics() : []);
    return { resize() {}, refresh() {}, destroy() {}, focusTopic() {} };
  }
  try {
    const tc = document.createElement('canvas');
    if (!tc.getContext('webgl') && !tc.getContext('experimental-webgl')) throw 0;
  } catch (_) {
    renderFallback(container, getTopics ? getTopics() : []);
    return { resize() {}, refresh() {}, destroy() {}, focusTopic() {} };
  }

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = container.clientWidth || 320;
  const H = container.clientHeight || 600;

  /* ── renderer ── */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);
  container.style.overflow = 'hidden';
  container.style.overscrollBehavior = 'auto';
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;border-radius:0;cursor:pointer;touch-action:pan-y;overscroll-behavior:auto;';

  /* ── scene: anime sky gradient backdrop + matching atmospheric fog ── */
  const scene = new THREE.Scene();
  scene.background = makeSkyGradientTexture();
  scene.fog = new THREE.FogExp2(0xd8f0ff, 0.00125);

  /* ── camera: locked elevated 30° FOV perspective (no zoom) ── */
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.5, 1600);

  /* ── anime sunlight (warm highlights + cool sky shadow bounce) ── */
  const hemi = new THREE.HemisphereLight(0xa4e4ff, 0x3b6e3c, 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0c2, 1.65);
  sun.position.set(70, 145, -60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left   = -95;
  sun.shadow.camera.right  =  95;
  sun.shadow.camera.top    =  95;
  sun.shadow.camera.bottom = -95;
  sun.shadow.camera.near   = 20;
  sun.shadow.camera.far    = 360;
  sun.shadow.bias          = -0.0004;
  scene.add(sun);
  scene.add(sun.target);

  const rimFill = new THREE.DirectionalLight(0xb8e0ff, 0.36);
  rimFill.position.set(-75, 55, 110);
  scene.add(rimFill);

  function applyThemeLighting() {
    const isLight = typeof document !== 'undefined' && document.documentElement?.getAttribute?.('data-theme') === 'light';
    if (isLight) {
      hemi.intensity = 1.05;
      sun.intensity = 1.75;
      rimFill.intensity = 0.42;
      renderer.toneMappingExposure = 1.12;
    } else {
      hemi.intensity = 0.78;
      sun.intensity = 1.35;
      rimFill.intensity = 0.34;
      renderer.toneMappingExposure = 0.98;
    }
  }
  applyThemeLighting();
  const themeObserver = typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.documentElement
    ? new MutationObserver(applyThemeLighting)
    : null;
  if (themeObserver) {
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* ── build world ── */
  const topics = getTopics ? getTopics() : [];
  const cpPositions = checkpointPositions(topics.length || 23);

  buildSculptedTerrain(scene);
  const trailInfo = buildTrailMesh(scene, cpPositions, topics, getTopicConfig);
  const cpMeshes = buildCheckpoints(scene, topics, cpPositions, getTopicConfig);
  const sceneryRefs = buildBiomeScenery(scene, cpPositions);
  const waterMesh = buildWaterAndTunnel(scene);
  const living = buildLivingWorld(scene, cpPositions, waterMesh, sceneryRefs);
  loadBlenderWorldProps(scene, cpPositions);

  /* ── Sequential Progression & Reward State (Modules 3 & 4) ── */
  let progState = computeSequentialProgression(topics, getTopicConfig);
  living.setProgressionLimit(progState.maxReachableIdx, true);
  cpMeshes.forEach((cp, idx) => {
    if (cp.eligibleRing) {
      cp.eligibleRing.visible = idx === progState.maxReachableIdx && cp.state !== 'complete';
    }
  });
  // Sync initial completed chests with deduplicated reward store (never duplicates on reload)
  let rewardTotals = { totalXp: 0, totalCoins: 0, totalGems: 0, count: 0 };
  const initialStore = loadRewardStore();
  for (const k of Object.keys(initialStore.claimed)) {
    const r = initialStore.claimed[k];
    if (!r) continue;
    rewardTotals.totalXp += r.xp || 0;
    rewardTotals.totalCoins += r.coins || 0;
    rewardTotals.totalGems += r.gems || 0;
    rewardTotals.count += 1;
  }
  topics.forEach((t, idx) => {
    if (progState.states[idx] === 'complete') {
      rewardTotals = grantTopicReward(t.id, idx, t.title);
    }
  });

  /* ── Controlled Gameplay Camera: Full Route Scrolling (1..23) + Stable FOV + Limited Zoom ── */
  const BASE_CAMERA_FOV = 30;
  const REF_CAMERA_ASPECT = 0.75;
  function computeStableFov(aspect) {
    const safeAspect = Math.max(0.15, aspect || REF_CAMERA_ASPECT);
    if (safeAspect >= REF_CAMERA_ASPECT) return BASE_CAMERA_FOV;
    const refHalfTan = REF_CAMERA_ASPECT * Math.tan((BASE_CAMERA_FOV * 0.5 * Math.PI) / 180);
    const vHalfRad = Math.atan(refHalfTan / safeAspect);
    return clamp((vHalfRad * 2 * 180) / Math.PI, BASE_CAMERA_FOV, 112);
  }

  // Z_MIN_BOUND / Z_MAX_BOUND span the entire 23-checkpoint route (-280 .. +280)
  const Z_MIN_BOUND = ROUTE_Z_MIN + 18;
  const Z_MAX_BOUND = ROUTE_Z_MAX + 18;
  const initZ = clamp((cpPositions[progState.maxReachableIdx]?.z ?? ROUTE_Z_MIN) + 18, Z_MIN_BOUND, Z_MAX_BOUND);
  const ZOOM_MIN_OFFSET = -18; // Subtle zoom-in limit (d >= 82)
  const ZOOM_MAX_OFFSET =  22; // Subtle zoom-out limit (d <= 122)

  const camCtrl = {
    scrollZ: initZ,
    targetScrollZ: initZ,
    panX: roadXAt(initZ) * 0.45,
    targetPanX: roadXAt(initZ) * 0.45,
    zoomOffset: 0,
    targetZoomOffset: 0,
    followExplorer: true,
  };

  function applyElevatedCamera() {
    const aspect = camera.aspect || (W / H);
    const targetFov = computeStableFov(aspect);
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
    // Keep camera distance strictly governed by CAMERA_DISTANCE_FIXED + deliberate zoomOffset only
    // (never altered by sheet resize, topic clicks, or checkpoint selection)
    const d = clamp(CAMERA_DISTANCE_FIXED + camCtrl.zoomOffset, 82, 122);
    const focusZ = camCtrl.scrollZ;
    const focusX = camCtrl.panX;
    const focusY = roadElevationAt(clamp(focusZ, ROUTE_Z_MIN, ROUTE_Z_MAX));

    camera.position.set(focusX, focusY + d * 0.81, focusZ + d * 0.58);
    camera.lookAt(focusX, focusY, focusZ - d * 0.14);

    // Keep directional shadow frustum centered on visible area for crisp shadows
    sun.position.set(focusX + 70, focusY + 145, focusZ - 60);
    sun.target.position.set(focusX, focusY, focusZ - 12);
    sun.target.updateMatrixWorld();
  }
  applyElevatedCamera();
  if (typeof getComputedStyle !== 'function' || getComputedStyle(container).position === 'static') {
    container.style.position = 'relative';
  }

  /* ── Raycaster & Ground Plane for Checkpoints + Path-Restricted Explorer Movement ── */
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const hitTargets = cpMeshes.map(c => c.hitZone);
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHit = new THREE.Vector3();

  function pointerToWorldOnPath(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x =  ((clientX - rect.left) / rect.width)  * 2 - 1;
    mouse.y = -((clientY - rect.top)  / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const maxZ = cpPositions[progState.maxReachableIdx]?.z ?? ROUTE_Z_MIN;
    const estY = roadElevationAt(clamp(living.explorer.state.currentZ, ROUTE_Z_MIN, ROUTE_Z_MAX));
    groundPlane.constant = -estY;
    if (!raycaster.ray.intersectPlane(groundPlane, groundHit)) return null;
    const rawZ = groundHit.z;
    const clampedZ = clamp(rawZ, ROUTE_Z_MIN, maxZ);
    const lat = groundHit.x - roadXAt(clampedZ);
    const rawDistFromRoad = Math.abs(groundHit.x - roadXAt(clamp(rawZ, ROUTE_Z_MIN, ROUTE_Z_MAX)));
    const inValidRange = rawZ >= ROUTE_Z_MIN - 3.5 && rawZ <= maxZ + 3.5 && rawDistFromRoad <= 3.0;
    return { z: clampedZ, lat, rawDistFromRoad, inValidRange };
  }

  /* ── Cleanly Separated Input Handling:
     - Vertical Wheel: Route scrolling (clamped to sequential progression)
     - Ctrl/Alt/Meta+Wheel, +/- keys, 2-finger pinch: Limited Zoom ONLY
     - Dragging Explorer / WASD / Arrows: Path-restricted movement + limited lateral corridor
     - Ordinary Click: Checkpoint/Topic selection ONLY (NEVER zooms) ── */
  let dragging = false;
  let draggingExplorer = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = false;
  let pinchStartDist = 0;
  const activeTouches = new Map();

  function onWheel(e) {
    const tgt = e.target;
    if (tgt !== renderer.domElement && !renderer.domElement.contains(tgt)) return;
    const scale = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1;
    const rawDeltaY = e.deltaY * scale;
    const rawDeltaX = (e.deltaX || 0) * scale;
    if (e.ctrlKey || e.metaKey || e.altKey) {
      // Ctrl/Meta/Alt + wheel = deliberate limited zoom ONLY
      e.preventDefault();
      camCtrl.targetZoomOffset = clamp(camCtrl.targetZoomOffset + rawDeltaY * 0.06, ZOOM_MIN_OFFSET, ZOOM_MAX_OFFSET);
      return;
    }
    // When pageScrollDriven=true (Learning Coach full-page layout), let plain vertical wheel
    // bubble to the browser so the main page scrollbar controls vertical navigation.
    if (!pageScrollDriven) {
      e.preventDefault();
    }
    if (Math.abs(rawDeltaY) > 0) {
      if (!pageScrollDriven) {
        camCtrl.followExplorer = false;
        camCtrl.targetScrollZ = clamp(camCtrl.targetScrollZ + rawDeltaY * 0.14, Z_MIN_BOUND, Z_MAX_BOUND);
        camCtrl.targetPanX = roadXAt(camCtrl.targetScrollZ) * 0.45;
      }
    } else if (Math.abs(rawDeltaX) > 2) {
      living.nudgeExplorerAlongPath(0, rawDeltaX * 0.008);
    }
  }
  function onPointerDown(e) {
    if (e.target !== renderer.domElement) return;
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size === 2) {
      const pts = Array.from(activeTouches.values());
      pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragging = false;
      draggingExplorer = false;
      return;
    }
    dragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;

    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const expHits = raycaster.intersectObject(living.explorer.hitSphere, false);
    draggingExplorer = expHits.length > 0;
    renderer.domElement.style.cursor = draggingExplorer ? 'grabbing' : 'pointer';
  }
  function onPointerMove(e) {
    if (activeTouches.has(e.pointerId)) {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouches.size === 2 && pinchStartDist > 0) {
        const pts = Array.from(activeTouches.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const delta = pinchStartDist - dist;
        pinchStartDist = dist;
        camCtrl.targetZoomOffset = clamp(camCtrl.targetZoomOffset + delta * 0.18, ZOOM_MIN_OFFSET, ZOOM_MAX_OFFSET);
        return;
      }
    }
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragMoved = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;

    if (draggingExplorer) {
      camCtrl.followExplorer = true;
      const p = pointerToWorldOnPath(e.clientX, e.clientY);
      if (p && p.inValidRange) {
        living.moveExplorerAlongPath(p.z, p.lat);
      } else {
        living.setExplorerTarget(progState.maxReachableIdx);
      }
    }
  }
  function onPointerUp(e) {
    if (e && e.pointerId !== undefined) activeTouches.delete(e.pointerId);
    if (activeTouches.size < 2) pinchStartDist = 0;
    dragging = false;
    draggingExplorer = false;
    renderer.domElement.style.cursor = 'pointer';
  }

  let pointerInside = false;
  function onPointerEnter() { pointerInside = true; }
  function onPointerLeave() { pointerInside = false; }
  function onKeyDown(e) {
    if (!pointerInside && document.activeElement !== renderer.domElement) return;
    if (e.key === '=' || e.key === '+') {
      e.preventDefault();
      camCtrl.targetZoomOffset = clamp(camCtrl.targetZoomOffset - 4, ZOOM_MIN_OFFSET, ZOOM_MAX_OFFSET);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      camCtrl.targetZoomOffset = clamp(camCtrl.targetZoomOffset + 4, ZOOM_MIN_OFFSET, ZOOM_MAX_OFFSET);
    } else if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
      e.preventDefault();
      camCtrl.followExplorer = true;
      living.nudgeExplorerAlongPath(-3.2, 0);
    } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
      e.preventDefault();
      camCtrl.followExplorer = true;
      living.nudgeExplorerAlongPath(3.2, 0);
    } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
      e.preventDefault();
      living.nudgeExplorerAlongPath(0, -0.35);
    } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
      e.preventDefault();
      living.nudgeExplorerAlongPath(0, 0.35);
    }
  }

  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerenter', onPointerEnter);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);

  function onCanvasClick(e) {
    // IMPORTANT: clicks on the Learning Coach HTML sheet, topic rows, or any element
    // outside the 3D canvas MUST NOT affect camera zoom or any camera state.
    // The dragMoved guard prevents drag-release from being treated as a click.
    if (dragMoved) return;
    if (e.target !== renderer.domElement && !renderer.domElement.contains(e.target)) return;
    // camCtrl.targetZoomOffset is NEVER touched here — clicks never zoom.
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(hitTargets, false);
    if (hits.length > 0) {
      const idx = hitTargets.indexOf(hits[0].object);
      if (idx >= 0 && topics[idx]) {
        // Checkpoint click: selection only — NEVER modifies camera zoom or distance
        if (idx <= progState.maxReachableIdx) {
          camCtrl.followExplorer = true;
          living.setExplorerTarget(idx);
        } else {
          living.setExplorerTarget(progState.maxReachableIdx);
        }
        onCheckpointClick && onCheckpointClick(topics[idx].id);
      }
      return;
    }
    // Path click: move explorer along the path — still never modifies zoom
    const p = pointerToWorldOnPath(e.clientX, e.clientY);
    if (p && p.inValidRange) {
      living.moveExplorerAlongPath(p.z, p.lat);
    } else {
      // Off-path scenery click → return explorer to last valid checkpoint, zoom unchanged
      living.setExplorerTarget(progState.maxReachableIdx);
    }
  }
  renderer.domElement.addEventListener('click', onCanvasClick);

  const tooltipEl = document.createElement('div');
  Object.assign(tooltipEl.style, {
    position: 'absolute', pointerEvents: 'none', display: 'none',
    background: 'rgba(18,16,34,0.92)', color: '#fff',
    padding: '5px 10px', borderRadius: '6px', fontSize: '12px',
    fontFamily: 'system-ui,sans-serif', fontWeight: '600',
    whiteSpace: 'nowrap', zIndex: '15', border: '1px solid #f59e0b',
    boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
  });
  container.appendChild(tooltipEl);

  /* ── Lightweight Reward HUD Badge & Completion Toast (Module 4) ── */
  const rewardBadgeEl = document.createElement('div');
  Object.assign(rewardBadgeEl.style, {
    position: 'absolute', top: '10px', right: '10px', pointerEvents: 'none',
    display: rewardTotals.count > 0 ? 'flex' : 'none', gap: '8px', alignItems: 'center',
    background: 'rgba(18,16,34,0.82)', color: '#fef3c7',
    padding: '5px 10px', borderRadius: '999px', fontSize: '11px',
    fontFamily: 'system-ui,sans-serif', fontWeight: '700',
    border: '1px solid rgba(245,158,11,0.65)', zIndex: '14',
    boxShadow: '0 2px 10px rgba(0,0,0,0.28)',
  });
  function updateRewardBadge() {
    if (rewardTotals.count > 0) {
      rewardBadgeEl.style.display = 'flex';
      rewardBadgeEl.textContent = `★ ${rewardTotals.totalXp} XP · ${rewardTotals.totalCoins} Coins${rewardTotals.totalGems ? ` · ${rewardTotals.totalGems} Gems` : ''}`;
    } else {
      rewardBadgeEl.style.display = 'none';
    }
  }
  updateRewardBadge();
  container.appendChild(rewardBadgeEl);

  const rewardToastEl = document.createElement('div');
  Object.assign(rewardToastEl.style, {
    position: 'absolute', top: '44px', left: '50%', transform: 'translateX(-50%)',
    pointerEvents: 'none', display: 'none',
    background: 'linear-gradient(135deg, rgba(120,53,15,0.95), rgba(30,27,75,0.95))',
    color: '#fef08a', padding: '7px 14px', borderRadius: '10px', fontSize: '12px',
    fontFamily: 'system-ui,sans-serif', fontWeight: '700', zIndex: '16',
    border: '1px solid #fbbf24', boxShadow: '0 6px 18px rgba(0,0,0,0.4)',
    whiteSpace: 'nowrap',
  });
  container.appendChild(rewardToastEl);
  let rewardToastTimer = null;
  function showRewardToast(text) {
    rewardToastEl.textContent = text;
    rewardToastEl.style.display = 'block';
    if (rewardToastTimer) clearTimeout(rewardToastTimer);
    rewardToastTimer = setTimeout(() => { rewardToastEl.style.display = 'none'; }, 3600);
  }

  // Reusable 16-sparkle burst pool for checkpoint completion effects
  const burstGeo = new THREE.OctahedronGeometry(0.32, 0);
  const burstMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0 });
  const burstPool = [];
  for (let b = 0; b < 16; b++) {
    const bm = new THREE.Mesh(burstGeo, burstMat.clone());
    bm.visible = false;
    scene.add(bm);
    burstPool.push({ mesh: bm, vx: 0, vy: 0, vz: 0, life: 0 });
  }
  function triggerCompletionBurst(pos) {
    if (!pos) return;
    for (let b = 0; b < burstPool.length; b++) {
      const p = burstPool[b];
      const a = (b / burstPool.length) * Math.PI * 2;
      p.mesh.position.set(pos.x + Math.cos(a) * 1.1, pos.y + 1.2, pos.z + Math.sin(a) * 1.1);
      p.vx = Math.cos(a) * srng(2.5, 5.5);
      p.vy = srng(5.0, 9.5);
      p.vz = Math.sin(a) * srng(2.5, 5.5);
      p.life = 1.0;
      p.mesh.visible = true;
      p.mesh.material.opacity = 1.0;
    }
  }

  function onCanvasMove(e) {
    if (dragging) {
      tooltipEl.style.display = 'none';
      return;
    }
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(hitTargets, false);
    if (hits.length > 0) {
      const idx = hitTargets.indexOf(hits[0].object);
      const t = topics[idx];
      if (t) {
        const locked = idx > progState.maxReachableIdx;
        tooltipEl.textContent = `${idx + 1}. ${t.title ?? t.id}${locked ? ' (Locked)' : ''}`;
        tooltipEl.style.display = 'block';
        tooltipEl.style.left = (e.clientX - rect.left + 12) + 'px';
        tooltipEl.style.top  = (e.clientY - rect.top  - 28) + 'px';
        return;
      }
    }
    tooltipEl.style.display = 'none';
  }
  renderer.domElement.addEventListener('mousemove', onCanvasMove);

  /* ── animation loop ── */
  let animId = null;
  let destroyed = false;
  let visible = true;
  let lastFrameMs = performance.now();

  const visObs = new IntersectionObserver(e => { visible = e[0]?.isIntersecting ?? true; }, { threshold: 0 });
  visObs.observe(renderer.domElement);
  document.addEventListener('visibilitychange', onVisChange);
  function onVisChange() { visible = !document.hidden; }

  const biomeFogColors = [
    new THREE.Color(0xd8f2ff), // Meadow: bright open sky mist
    new THREE.Color(0xcdebe0), // Dense Forest: soft airy teal-green mist
    new THREE.Color(0xf7e6cb), // Desert: warm sunlit sand haze
    new THREE.Color(0xdce9f7), // Mountain Kingdom: crisp alpine haze
    new THREE.Color(0xc4ebff), // Ocean: coastal sea mist
    new THREE.Color(0xe6dbf9), // Fantasy: soft twilight lavender mist
  ];
  const targetFogColor = new THREE.Color(0xd8f2ff);

  function animate() {
    animId = requestAnimationFrame(animate);
    const nowMs = performance.now();
    const dt = Math.min((nowMs - lastFrameMs) / 1000, 0.05);
    lastFrameMs = nowMs;
    if (!visible || destroyed) return;

    // Follow Explorer when moving via WASD/drag/checkpoint click;
    // when scrolling via wheel, camCtrl.targetScrollZ spans the full 1..23 route freely.
    if (camCtrl.followExplorer) {
      const expZ = living.explorer?.state?.currentZ ?? ROUTE_Z_MIN;
      camCtrl.targetScrollZ = clamp(expZ + 18, Z_MIN_BOUND, Z_MAX_BOUND);
      camCtrl.targetPanX = roadXAt(camCtrl.targetScrollZ) * 0.45;
    }

    const k = 1 - Math.exp(-dt * 7);
    camCtrl.scrollZ    = lerp(camCtrl.scrollZ, camCtrl.targetScrollZ, k);
    camCtrl.panX       = lerp(camCtrl.panX, camCtrl.targetPanX, k);
    camCtrl.zoomOffset = lerp(camCtrl.zoomOffset, camCtrl.targetZoomOffset, k);
    applyElevatedCamera();

    // Smoothly adapt fog tint to active biome without extra draw calls
    const bw = biomeWeights(camCtrl.panX, camCtrl.scrollZ);
    targetFogColor.setRGB(0, 0, 0);
    for (let b = 0; b < 6; b++) {
      targetFogColor.r += bw[b] * biomeFogColors[b].r;
      targetFogColor.g += bw[b] * biomeFogColors[b].g;
      targetFogColor.b += bw[b] * biomeFogColors[b].b;
    }
    scene.fog.color.lerp(targetFogColor, 0.08);

    if (!prefersReduced) {
      const t = nowMs / 1000;
      cpMeshes.forEach(cp => {
        if (cp.glowRing && cp.state !== 'incomplete') {
          cp.glowRing.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2 + cp.phase));
          cp.glowRing.material.opacity = 0.45 + 0.2 * Math.sin(t * 1.8 + cp.phase);
        }
        if (cp.eligibleRing && cp.eligibleRing.visible) {
          cp.eligibleRing.scale.setScalar(1 + 0.08 * Math.sin(t * 3.0 + cp.phase));
          cp.eligibleRing.material.opacity = 0.5 + 0.35 * Math.sin(t * 2.8 + cp.phase);
        }
        if (cp.orb && cp.state === 'complete') {
          cp.orb.position.y = cp.orbBaseY + 0.16 * Math.sin(t * 2.0 + cp.phase);
        }
        if (cp.chestLidPivot) {
          cp.chestOpen = lerp(cp.chestOpen, cp.targetChestOpen, 1 - Math.exp(-dt * 5));
          cp.chestLidPivot.rotation.x = cp.chestOpen * -1.08;
          if (cp.chestGem) {
            cp.chestGem.visible = cp.chestOpen > 0.25;
            if (cp.chestGem.visible) {
              cp.chestGem.position.y = 0.92 + cp.chestOpen * 0.45 + 0.08 * Math.sin(t * 3.2 + cp.phase);
              cp.chestGem.rotation.y = t * 1.8 + cp.phase;
            }
          }
        }
      });

      // Update completion sparkle burst particles
      for (let b = 0; b < burstPool.length; b++) {
        const p = burstPool[b];
        if (p.life <= 0) continue;
        p.life -= dt * 0.95;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          p.vy -= 11.0 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.y += dt * 5;
          p.mesh.material.opacity = clamp(p.life, 0, 1);
        }
      }

      animateLivingWorld(living, t, dt);
    }
    renderer.render(scene, camera);
  }
  animate();

  /* ── resize ── */
  function resize(w, h) {
    if (destroyed || w < 10 || h < 10) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    applyElevatedCamera();
  }

  /* ── refresh progress (sequential prerequisite advancement + chest rewards + trail colour) ── */
  function refresh() {
    if (!getTopicConfig) return;
    progState = computeSequentialProgression(topics, getTopicConfig);
    living.setProgressionLimit(progState.maxReachableIdx, false);

    cpMeshes.forEach((cp, i) => {
      const topic = topics[i];
      if (!topic) return;
      const state = progState.states[i] || 'incomplete';
      if (cp.eligibleRing) {
        cp.eligibleRing.visible = i === progState.maxReachableIdx && state !== 'complete';
      }
      if (state === 'complete') {
        const res = grantTopicReward(topic.id, i, topic.title);
        rewardTotals = res;
        updateRewardBadge();
        if (res.granted && res.reward) {
          triggerCompletionBurst(cpPositions[i]);
          showRewardToast(`Chest Unlocked! +${res.reward.xp} XP · +${res.reward.coins} Coins${res.reward.gems ? ` · +${res.reward.gems} Gem` : ''}`);
        }
      }
      if (state === cp.state) return;
      cp.state = state;
      const col = state === 'complete' ? C_COMPLETE : state === 'partial' ? C_PARTIAL : C_INCOMPLETE;
      cp.platform.material.color.setHex(col);
      cp.platform.material.emissive.setHex(state === 'complete' ? C_COMPLETE_E : 0x000000);
      cp.platform.material.emissiveIntensity = state === 'complete' ? 0.38 : 0;
      if (cp.glowRing) {
        cp.glowRing.material.color.setHex(col);
        cp.glowRing.visible = state !== 'incomplete';
      }
      if (cp.haloMesh) {
        cp.haloMesh.visible = state === 'complete';
        cp.haloMesh.material.opacity = state === 'complete' ? 0.24 : 0;
      }
      if (cp.flagMesh) {
        cp.flagMesh.visible = true;
        cp.flagMesh.material.color.setHex(state === 'complete' ? C_COMPLETE : state === 'partial' ? C_PARTIAL : 0x6366f1);
      }
      cp.targetChestOpen = state === 'complete' ? 1 : 0;
    });
    updateTrailColors(trailInfo, topics, getTopicConfig);
  }

  function setScrollProgress(progress01) {
    const t = clamp(Number(progress01) || 0, 0, 1);
    camCtrl.followExplorer = false;
    camCtrl.targetScrollZ = lerp(Z_MIN_BOUND, Z_MAX_BOUND, t);
    camCtrl.targetPanX = roadXAt(camCtrl.targetScrollZ) * 0.45;
  }

  /* ── focusTopic: smoothly move explorer to valid checkpoint without bypassing progression or zooming ── */
  function focusTopic(topicId) {
    const idx = topics.findIndex(t => t.id === topicId);
    if (idx >= 0) {
      const safeIdx = Math.min(idx, progState.maxReachableIdx);
      camCtrl.followExplorer = true;
      living.setExplorerTarget(safeIdx);
    }
  }

  /* ── destroy ── */
  function destroy() {
    destroyed = true;
    if (animId) cancelAnimationFrame(animId);
    if (rewardToastTimer) clearTimeout(rewardToastTimer);
    renderer.domElement.removeEventListener('wheel', onWheel);
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    renderer.domElement.removeEventListener('pointerenter', onPointerEnter);
    renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    renderer.domElement.removeEventListener('click', onCanvasClick);
    renderer.domElement.removeEventListener('mousemove', onCanvasMove);
    document.removeEventListener('visibilitychange', onVisChange);
    if (themeObserver) themeObserver.disconnect();
    visObs.disconnect();
    renderer.dispose();
    if (tooltipEl.parentNode) tooltipEl.parentNode.removeChild(tooltipEl);
    if (rewardBadgeEl.parentNode) rewardBadgeEl.parentNode.removeChild(rewardBadgeEl);
    if (rewardToastEl.parentNode) rewardToastEl.parentNode.removeChild(rewardToastEl);
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  }

  return { resize, refresh, destroy, focusTopic, setScrollProgress };
}

/* ─── Lightweight Anime Sky Gradient + Painted Cumulus Clouds (zero extra draw calls) ─── */
function makeSkyGradientTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#3b95e6');  // Vibrant anime zenith blue
  grad.addColorStop(0.45, '#86d2fb'); // Crisp mid sky
  grad.addColorStop(0.80, '#d2f0ff'); // Airy mist
  grad.addColorStop(1.0, '#fff2d8');  // Warm golden-hour horizon glow
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft anime cumulus cloud puffs
  const clouds = [
    [95, 118, 42], [130, 110, 32], [160, 122, 28],
    [350, 96, 48], [392, 88, 36], [428, 102, 30],
    [245, 138, 34], [276, 134, 24],
  ];
  for (let i = 0; i < clouds.length; i++) {
    const [cx, cy, r] = clouds[i];
    const cg = ctx.createRadialGradient(cx, cy - r * 0.15, r * 0.15, cx, cy, r);
    cg.addColorStop(0.0, 'rgba(255,255,255,0.88)');
    cg.addColorStop(0.65, 'rgba(245,250,255,0.52)');
    cg.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ══════════════════════════════════════════════════════════
   1. CONTINUOUS SCULPTED TERRAIN (6 LARGE BIOMES)
══════════════════════════════════════════════════════════ */
function buildSculptedTerrain(scene) {
  const W = 240, D = 760;
  const geo = new THREE.PlaneGeometry(W, D, 80, 190);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
  }
  geo.computeVertexNormals();

  const colBuf = new Float32Array(pos.count * 3);
  const c0 = new THREE.Color(0x5db954); // Meadow lush grass
  const c1 = new THREE.Color(0x28672e); // Dense Forest floor
  const c2 = new THREE.Color(0xe5bf6a); // Desert sand dunes
  const c3 = new THREE.Color(0x7c7470); // Mountain Kingdom rock
  const c4 = new THREE.Color(0xcab686); // Ocean seabed & coast sand
  const c5 = new THREE.Color(0x6d549c); // Fantasy Kingdom enchanted turf
  const cSnow = new THREE.Color(0xf1f4fa);
  const cForestMoss = new THREE.Color(0x1b4620);
  const cSoil = new THREE.Color(0x6e5338);
  const cSandRipple = new THREE.Color(0xd29c4a);
  const cTrailBank = new THREE.Color(0x4a3b2a);
  const out = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const w = biomeWeights(x, z);

    out.setRGB(
      w[0] * c0.r + w[1] * c1.r + w[2] * c2.r + w[3] * c3.r + w[4] * c4.r + w[5] * c5.r,
      w[0] * c0.g + w[1] * c1.g + w[2] * c2.g + w[3] * c3.g + w[4] * c4.g + w[5] * c5.g,
      w[0] * c0.b + w[1] * c1.b + w[2] * c2.b + w[3] * c3.b + w[4] * c4.b + w[5] * c5.b
    );

    const n = Math.sin(x * 0.21 + z * 0.16) * 0.05;
    out.offsetHSL(0, 0, n);

    // Natural dirt/soil patches in Meadow & Forest
    if ((w[0] > 0.35 || w[1] > 0.35) && Math.sin(x * 0.14 - z * 0.11) > 0.58) {
      out.lerp(cSoil, 0.38);
    }
    // Wind-rippled tone variation in Desert dunes
    if (w[2] > 0.35) {
      const ripple = 0.5 + 0.5 * Math.sin(x * 0.45 + z * 0.35);
      out.lerp(cSandRipple, ripple * 0.32);
    }

    // Subtle trail-bed ambient occlusion so the path feels carved into the ground
    const distRoad = Math.abs(x - roadXAt(z));
    if (distRoad < 4.8) {
      out.lerp(cTrailBank, (1 - distRoad / 4.8) * 0.26);
    }

    if (w[3] > 0.3 && y > 18) out.lerp(cSnow, smoothstep(18, 25, y));
    if (w[1] > 0.4 && y < 1.8) out.lerp(cForestMoss, 0.32);

    colBuf[i * 3]     = out.r;
    colBuf[i * 3 + 1] = out.g;
    colBuf[i * 3 + 2] = out.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colBuf, 3));

  const detailTex = makeTerrainDetailTexture();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05, 
    vertexColors: true,
    map: detailTex,
    bumpMap: detailTex,
    bumpScale: 0.45,
    roughness: 0.88,
    metalness: 0.04,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function makeTerrainDetailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ececec';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const x = srng(0, 256), y = srng(0, 256), r = srng(1.2, 4.5);
    const v = Math.floor(srng(205, 255));
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 60);
  return tex;
}

/* ══════════════════════════════════════════════════════════
   2. GROUND-HUGGING RIBBON TRAIL + PROGRESSION COLOURING
══════════════════════════════════════════════════════════ */
function makeTrailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#dec9a8';
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 0; y < 256; y += 16) {
    for (let x = 14; x < 114; x += 20) {
      const ox = x + ((y / 16) % 2) * 8 + srng(-2, 2);
      const oy = y + srng(-2, 2);
      ctx.fillStyle = srng(0, 1) > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(90,70,50,0.16)';
      ctx.beginPath();
      ctx.ellipse(ox, oy, srng(5, 8), srng(4, 6), srng(0, 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const gradL = ctx.createLinearGradient(0, 0, 18, 0);
  gradL.addColorStop(0, 'rgba(60,45,30,0.45)');
  gradL.addColorStop(1, 'rgba(60,45,30,0)');
  ctx.fillStyle = gradL;
  ctx.fillRect(0, 0, 18, 256);

  const gradR = ctx.createLinearGradient(110, 0, 128, 0);
  gradR.addColorStop(0, 'rgba(60,45,30,0)');
  gradR.addColorStop(1, 'rgba(60,45,30,0.45)');
  ctx.fillStyle = gradR;
  ctx.fillRect(110, 0, 18, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 68);
  return tex;
}

function buildTrailMesh(scene, cpPositions, topics, getTopicConfig) {
  if (cpPositions.length < 2) return null;

  const curvePts = cpPositions.map(p => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.45);

  const SEGMENTS = 440;
  const HALF_W = 2.15;
  const CURB_W = 0.55;
  const positions = [];
  const colors = new Float32Array((SEGMENTS + 1) * 4 * 3);
  const uvs = [];
  const indices = [];
  const segT = [];

  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    segT.push(t);
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    const yTop = roadElevationAt(pt.z) + 0.34;
    const yBot = roadElevationAt(pt.z) - 0.12;
    const ox = HALF_W + CURB_W;
    positions.push(
      pt.x - side.x * ox, yBot, pt.z - side.z * ox,
      pt.x - side.x * HALF_W, yTop, pt.z - side.z * HALF_W,
      pt.x + side.x * HALF_W, yTop, pt.z + side.z * HALF_W,
      pt.x + side.x * ox, yBot, pt.z + side.z * ox
    );
    uvs.push(0, t, 0.15, t, 0.85, t, 1, t);

    if (i < SEGMENTS) {
      const a = i * 4;
      for (let s = 0; s < 3; s++) {
        indices.push(a + s, a + s + 4, a + s + 1, a + s + 1, a + s + 4, a + s + 5);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  map: makeTrailTexture(), vertexColors: true, roughness: 0.85 });
  const trail = new THREE.Mesh(geo, mat);
  trail.castShadow = true;
  trail.receiveShadow = true;
  scene.add(trail);

  // Solid 3D stone/paver blocks along the winding pathway (single InstancedMesh draw call)
  const PAVER_COUNT = 210;
  const paverGeo = new THREE.BoxGeometry(2.75, 0.22, 1.35);
  const paverMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xffffff, roughness: 0.78, metalness: 0.05 });
  const pavers = new THREE.InstancedMesh(paverGeo, paverMat, PAVER_COUNT);
  pavers.castShadow = true;
  pavers.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const paverT = [];
  for (let i = 0; i < PAVER_COUNT; i++) {
    const t = (i + 0.5) / PAVER_COUNT;
    paverT.push(t);
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const sideOffset = ((i % 2 === 0 ? -1 : 1) * 0.35);
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    dummy.position.set(pt.x + side.x * sideOffset, roadElevationAt(pt.z) + 0.38, pt.z + side.z * sideOffset);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z) + ((i % 3) - 1) * 0.06, 0);
    dummy.scale.set(0.88 + (i % 3) * 0.08, 1, 0.9 + (i % 2) * 0.12);
    dummy.updateMatrix();
    pavers.setMatrixAt(i, dummy.matrix);
  }
  pavers.instanceMatrix.needsUpdate = true;
  scene.add(pavers);

  const info = { geo, segT, curve, pavers, paverT };
  updateTrailColors(info, topics, getTopicConfig);
  return info;
}

function updateTrailColors(info, topics, getTopicConfig) {
  if (!info) return;
  const colAttr = info.geo.attributes.color;
  const n = Math.max(1, topics.length - 1);

  const cBase = [
    new THREE.Color(0xe6d3b3), // Meadow
    new THREE.Color(0xc2a882), // Forest
    new THREE.Color(0xf2d79c), // Desert
    new THREE.Color(0xb2b0b8), // Mountain
    new THREE.Color(0x9be7ff), // Ocean
    new THREE.Color(0xd8b4fe), // Fantasy
  ];
  const cCurb = new THREE.Color(0x57534e);
  const cGold = new THREE.Color(0xfbbf24);
  const cRed  = new THREE.Color(0xef4444);
  const out = new THREE.Color();
  const curbOut = new THREE.Color();

  const states = topics.map(t => {
    const cfg = getTopicConfig ? getTopicConfig(t.id) : null;
    const total = cfg?.stats?.totalCount ?? 0;
    const done = cfg?.stats?.completedCount ?? 0;
    return total > 0 && done === total ? 'complete' : done > 0 ? 'partial' : 'incomplete';
  });

  function colorAtT(t, target) {
    const pt = info.curve.getPointAt(t);
    const w = biomeWeights(pt.x, pt.z);
    target.setRGB(0, 0, 0);
    for (let b = 0; b < 6; b++) {
      target.r += w[b] * cBase[b].r;
      target.g += w[b] * cBase[b].g;
      target.b += w[b] * cBase[b].b;
    }
    const cpIdx = Math.min(topics.length - 1, Math.round(t * n));
    const st = states[cpIdx];
    if (st === 'complete') target.lerp(cGold, 0.5);
    else if (st === 'partial') target.lerp(cRed, 0.65);
  }

  for (let i = 0; i < info.segT.length; i++) {
    colorAtT(info.segT[i], out);
    curbOut.copy(out).lerp(cCurb, 0.55);
    colAttr.setXYZ(i * 4,     curbOut.r, curbOut.g, curbOut.b);
    colAttr.setXYZ(i * 4 + 1, out.r, out.g, out.b);
    colAttr.setXYZ(i * 4 + 2, out.r, out.g, out.b);
    colAttr.setXYZ(i * 4 + 3, curbOut.r, curbOut.g, curbOut.b);
  }
  colAttr.needsUpdate = true;

  if (info.pavers && info.paverT) {
    for (let i = 0; i < info.paverT.length; i++) {
      colorAtT(info.paverT[i], out);
      out.offsetHSL(0, 0, (i % 2 === 0 ? 0.04 : -0.04));
      info.pavers.setColorAt(i, out);
    }
    if (info.pavers.instanceColor) info.pavers.instanceColor.needsUpdate = true;
  }
}

/* ══════════════════════════════════════════════════════════
   3. 23 CIRCULAR CHECKPOINTS WITH CANDY CRUSH FLAGS
══════════════════════════════════════════════════════════ */
function buildCheckpoints(scene, topics, positions, getTopicConfig) {
  const cpMeshes = [];
  const pedGeo  = new THREE.CylinderGeometry(2.6, 2.9, 0.55, 24);
  const pedMat  = new THREE.MeshLambertMaterial({ color: 0x57534e });
  const platGeo = new THREE.CylinderGeometry(3.05, 2.85, 0.58, 28);
  const faceGeo = new THREE.CylinderGeometry(2.38, 2.38, 0.08, 24);
  const faceMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xffffff, roughness: 0.72 });
  const hitGeo  = new THREE.CylinderGeometry(3.8, 3.8, 4.5, 12);
  const hitMat  = new THREE.MeshBasicMaterial({ visible: false });
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 3.8, 7);
  const poleMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xe7e5e4, metalness: 0.4, roughness: 0.35 });
  const finialGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const finialMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xfbbf24, metalness: 0.6, roughness: 0.25 });
  const flagGeo = new THREE.ConeGeometry(0.65, 1.85, 3);
  flagGeo.rotateZ(-Math.PI / 2);

  // Shared Anime Treasure Chest geometries & materials (arched lid, gold straps, lock & cyan crystal cluster)
  const chestToonGrad = makeToonGradient(4);
  const chestBaseGeo  = new THREE.BoxGeometry(1.75, 0.88, 1.18);
  const chestLidGeo   = new THREE.CylinderGeometry(0.59, 0.59, 1.76, 12, 1, false, 0, Math.PI);
  chestLidGeo.rotateZ(Math.PI / 2);
  const chestRimGeo   = new THREE.BoxGeometry(1.86, 0.14, 1.28);
  const chestStrapGeo = new THREE.CylinderGeometry(0.63, 0.63, 0.16, 12, 1, false, 0, Math.PI);
  chestStrapGeo.rotateZ(Math.PI / 2);
  const chestCornerGeo = new THREE.BoxGeometry(0.18, 0.92, 0.18);
  const chestLockGeo  = new THREE.BoxGeometry(0.32, 0.36, 0.14);
  const chestGemGeo   = new THREE.OctahedronGeometry(0.28, 0);
  const chestGlowGeo  = new THREE.SphereGeometry(0.68, 10, 8);
  const chestWoodMat  = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x6b3a1a,});
  const chestGoldMat  = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xfbbf24, metalness: 0.78, roughness: 0.22 });
  const chestGemMat   = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05, 
    color: 0x22d3ee, emissive: new THREE.Color(0x06b6d4), emissiveIntensity: 1.1, roughness: 0.12, metalness: 0.35,
  });
  const chestGlowMat  = new THREE.MeshBasicMaterial({
    color: 0x67e8f9, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const eligibleRingGeo = new THREE.TorusGeometry(4.25, 0.16, 6, 36);
  const haloGeo = new THREE.CircleGeometry(4.8, 24);
  haloGeo.rotateX(-Math.PI / 2);

  topics.forEach((topic, i) => {
    const pos = positions[i];
    if (!pos) return;

    const cfg = getTopicConfig ? getTopicConfig(topic.id) : null;
    const total = cfg?.stats?.totalCount ?? 0;
    const done = cfg?.stats?.completedCount ?? 0;
    const state = total > 0 && done === total ? 'complete' : done > 0 ? 'partial' : 'incomplete';
    const col = state === 'complete' ? C_COMPLETE : state === 'partial' ? C_PARTIAL : C_INCOMPLETE;
    const num = i + 1;

    const baseY = pos.y + 0.35;

    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.set(pos.x, baseY - 0.12, pos.z);
    ped.castShadow = true;
    ped.receiveShadow = true;
    scene.add(ped);

    const ringGeo = new THREE.TorusGeometry(3.55, 0.25, 8, 36);
    const ringMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: state !== 'incomplete' ? 0.6 : 0 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(pos.x, baseY + 0.18, pos.z);
    ring.visible = state !== 'incomplete';
    scene.add(ring);

    const platMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05, 
      color: col, roughness: 0.35, metalness: 0.45,
      emissive: new THREE.Color(state === 'complete' ? C_COMPLETE_E : 0x000000),
      emissiveIntensity: state === 'complete' ? 0.38 : 0,
    });
    const platform = new THREE.Mesh(platGeo, platMat);
    platform.position.set(pos.x, baseY + 0.34, pos.z);
    platform.castShadow = true;
    platform.receiveShadow = true;
    scene.add(platform);

    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(pos.x, baseY + 0.65, pos.z);
    scene.add(face);

    const badge = makeLevelBadge(num, state);
    badge.position.set(pos.x, baseY + 1.45, pos.z);
    scene.add(badge);

    // Visible game flagpole + pennant flag on every checkpoint
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(pos.x + 2.5, baseY + 1.9, pos.z - 1.3);
    pole.castShadow = true;
    scene.add(pole);

    const finial = new THREE.Mesh(finialGeo, finialMat);
    finial.position.set(pos.x + 2.5, baseY + 3.85, pos.z - 1.3);
    scene.add(finial);

    const flagMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: state === 'incomplete' ? 0x6366f1 : col, roughness: 0.45 });
    const flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.position.set(pos.x + 3.4, baseY + 3.25, pos.z - 1.3);
    flagMesh.castShadow = true;
    scene.add(flagMesh);

    let orb = null;
    const orbBaseY = baseY + 2.35;
    if (state !== 'incomplete') {
      const orbGeo = new THREE.OctahedronGeometry(0.55, 0);
      const orbMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05, 
        color: state === 'complete' ? 0xffd700 : 0xff6666,
        emissive: state === 'complete' ? new THREE.Color(0xc07010) : new THREE.Color(0x880000),
        emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.6,
      });
      orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(pos.x, orbBaseY, pos.z);
      orb.castShadow = true;
      scene.add(orb);
    }

    const hitZone = new THREE.Mesh(hitGeo, hitMat);
    hitZone.position.set(pos.x, baseY + 0.7, pos.z);
    scene.add(hitZone);

    // Next-eligible checkpoint highlight ring (controlled by sequential progression)
    const eligibleMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 });
    const eligibleRing = new THREE.Mesh(eligibleRingGeo, eligibleMat);
    eligibleRing.rotation.x = Math.PI / 2;
    eligibleRing.position.set(pos.x, baseY + 0.12, pos.z);
    eligibleRing.visible = false;
    scene.add(eligibleRing);

    // Surrounding golden completion glow halo
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: state === 'complete' ? 0.24 : 0, depthWrite: false });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.set(pos.x, baseY + 0.04, pos.z);
    haloMesh.visible = state === 'complete';
    scene.add(haloMesh);

    // Premium Anime 3D Treasure Chest beside each checkpoint
    const chestGroup = new THREE.Group();
    const chestBase = new THREE.Mesh(chestBaseGeo, chestWoodMat);
    chestBase.position.y = 0.44;
    chestBase.castShadow = true;
    chestGroup.add(chestBase);

    const chestRim = new THREE.Mesh(chestRimGeo, chestGoldMat);
    chestRim.position.y = 0.85;
    chestGroup.add(chestRim);

    // Metallic corner brackets
    [[-0.84, -0.55], [0.84, -0.55], [-0.84, 0.55], [0.84, 0.55]].forEach(([cx, cz]) => {
      const corner = new THREE.Mesh(chestCornerGeo, chestGoldMat);
      corner.position.set(cx, 0.44, cz);
      chestGroup.add(corner);
    });
    // Central gold lock shield on front
    const lockPlate = new THREE.Mesh(chestLockGeo, chestGoldMat);
    lockPlate.position.set(0, 0.68, 0.62);
    chestGroup.add(lockPlate);

    // Arched hinged lid with twin gold straps
    const chestLidPivot = new THREE.Group();
    chestLidPivot.position.set(0, 0.88, -0.59);
    const chestLid = new THREE.Mesh(chestLidGeo, chestWoodMat);
    chestLid.position.set(0, 0, 0.59);
    chestLid.castShadow = true;
    chestLidPivot.add(chestLid);
    [-0.56, 0.56].forEach(sx => {
      const strap = new THREE.Mesh(chestStrapGeo, chestGoldMat);
      strap.position.set(sx, 0, 0.59);
      chestLidPivot.add(strap);
    });
    chestGroup.add(chestLidPivot);

    // Glowing cyan crystal cluster centerpiece + additive glow halo
    const chestGem = new THREE.Group();
    [[-0.28, 0.1, 0.15, 0.85, 0.25], [0, 0.24, 0, 1.25, 0], [0.28, 0.12, -0.1, 0.9, -0.25]].forEach(([gx, gy, gz, gs, rotZ]) => {
      const shard = new THREE.Mesh(chestGemGeo, chestGemMat);
      shard.position.set(gx, gy, gz);
      shard.scale.set(gs * 0.85, gs * 1.35, gs * 0.85);
      shard.rotation.z = rotZ;
      chestGem.add(shard);
    });
    const gemGlow = new THREE.Mesh(chestGlowGeo, chestGlowMat);
    gemGlow.position.y = 0.22;
    chestGem.add(gemGlow);
    chestGem.position.set(0, 0.88, 0);
    chestGem.visible = state === 'complete';
    chestGroup.add(chestGem);

    const chestOpen = state === 'complete' ? 1 : 0;
    chestLidPivot.rotation.x = chestOpen * -1.12;
    chestGroup.position.set(pos.x - 3.75, baseY - 0.1, pos.z + 0.55);
    chestGroup.rotation.y = 0.45;
    scene.add(chestGroup);

    cpMeshes.push({
      platform, hitZone, glowRing: ring, flagMesh, orb, orbBaseY,
      eligibleRing, haloMesh, chestLidPivot, chestGem,
      chestOpen, targetChestOpen: chestOpen,
      state, phase: i * 0.62,
    });
  });

  return cpMeshes;
}

function makeLevelBadge(num, state) {
  const SIZE = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, SIZE, SIZE);

  ctx.fillStyle = state === 'complete' ? '#7c3a00' : state === 'partial' ? '#991b1b' : '#1e1b4b';
  ctx.font = num < 10 ? '900 72px system-ui,sans-serif' : '900 58px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), SIZE / 2, SIZE / 2 + 3);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(4.2, 4.2, 1);
  return sp;
}

/* ══════════════════════════════════════════════════════════
   4. LAYERED 3D BIOME SCENERY & STRUCTURES (6 WORLDS)
══════════════════════════════════════════════════════════ */
function buildBiomeScenery(scene, cpPositions) {
  function nearRoad(x, z, clearance = 6.2) {
    if (Math.abs(x - roadXAt(z)) < clearance) return true;
    for (let i = 0; i < cpPositions.length; i++) {
      const dx = x - cpPositions[i].x;
      const dz = z - cpPositions[i].z;
      if (dx * dx + dz * dz < (clearance + 3.5) * (clearance + 3.5)) return true;
    }
    return false;
  }

  const barkTex = makeBarkTexture();
  const rockTex = makeRockTexture();
  const trunkMat  = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x6d4c41, map: barkTex, bumpMap: barkTex, bumpScale: 0.28, roughness: 0.92 });
  const leafDark  = new THREE.MeshLambertMaterial({ color: 0x1b5e20 });
  const leafMid   = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
  const leafLite  = new THREE.MeshLambertMaterial({ color: 0x4caf50 });
  const bushMat   = new THREE.MeshLambertMaterial({ color: 0x43a047 });
  const rockMat   = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x8a827c, map: rockTex, bumpMap: rockTex, bumpScale: 0.4, roughness: 0.88 });
  const rockDark  = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x635e59, map: rockTex, bumpMap: rockTex, bumpScale: 0.45, roughness: 0.9 });
  const snowMat   = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xf1f5f9, roughness: 0.75 });

  const swayFlowers = [];
  const swayTrees = [];

  // Custom sculpted organic geometries (not primitive balls or smooth cones)
  function makeRuffledCanopyGeo(radius, seedOffset) {
    const g = new THREE.IcosahedronGeometry(radius, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const disp = 1
        + 0.24 * Math.sin(vx * 2.1 + seedOffset) * Math.cos(vz * 2.0)
        + 0.14 * Math.cos(vy * 3.2 - vx * 1.7);
      p.setXYZ(i, vx * disp, vy * disp * 0.82, vz * disp);
    }
    g.computeVertexNormals();
    return g;
  }

  function makeScallopedPineGeo(radius, height, boughs) {
    const g = new THREE.ConeGeometry(radius, height, boughs * 2, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r > 0.15) {
        const ang = Math.atan2(vz, vx);
        const spoke = 0.72 + 0.38 * Math.pow(Math.abs(Math.cos(ang * boughs * 0.5)), 0.7);
        const droop = vy < 0 ? -0.35 * (r / radius) : 0;
        p.setXYZ(i, vx * spoke, vy + droop, vz * spoke);
      }
    }
    g.computeVertexNormals();
    return g;
  }

  function makeCraggyRockGeo() {
    const g = new THREE.DodecahedronGeometry(1.05, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const n = 0.78 + 0.32 * Math.sin(vx * 3.4 + vz * 2.7) * Math.cos(vy * 2.9);
      p.setXYZ(i, vx * n, vy * n * 0.78, vz * n);
    }
    g.computeVertexNormals();
    return g;
  }

  function makeFlaredTrunkGeo() {
    const g = new THREE.CylinderGeometry(0.26, 0.58, 3.6, 8, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      if (vy < -0.9) {
        const ang = Math.atan2(vz, vx);
        const flare = 1 + 0.38 * Math.max(0, Math.cos(ang * 4));
        p.setXYZ(i, vx * flare, vy, vz * flare);
      }
    }
    g.computeVertexNormals();
    return g;
  }

  const branchGeo  = new THREE.CylinderGeometry(0.13, 0.24, 2.3, 6);
  const canopyGeoA = makeRuffledCanopyGeo(1.85, 0.5);
  const canopyGeoB = makeRuffledCanopyGeo(1.55, 2.3);
  const trunkGeo   = makeFlaredTrunkGeo();

  function addOrganicTree(x, z, scale, matLeaf) {
    const y = heightAt(x, z);
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.7;
    trunk.rotation.y = (x + z) * 0.3;
    trunk.castShadow = true;
    tree.add(trunk);

    for (let b = 0; b < 4; b++) {
      const ang = (b / 4) * Math.PI * 2 + srng(-0.25, 0.25);
      const br = new THREE.Mesh(branchGeo, trunkMat);
      br.position.set(Math.cos(ang) * 0.72, 3.05, Math.sin(ang) * 0.72);
      br.rotation.z = -Math.cos(ang) * 0.58;
      br.rotation.x = Math.sin(ang) * 0.58;
      tree.add(br);

      const lobe = new THREE.Mesh(b % 2 === 0 ? canopyGeoA : canopyGeoB, matLeaf);
      lobe.position.set(Math.cos(ang) * 1.45, 4.35 + srng(-0.25, 0.55), Math.sin(ang) * 1.45);
      lobe.scale.set(srng(0.85, 1.15), srng(0.75, 1.05), srng(0.85, 1.15));
      lobe.rotation.y = ang;
      lobe.castShadow = true;
      tree.add(lobe);
    }
    const crown = new THREE.Mesh(canopyGeoA, leafLite);
    crown.position.y = 5.35;
    crown.scale.set(1.15, 0.95, 1.15);
    crown.castShadow = true;
    tree.add(crown);

    tree.scale.setScalar(scale);
    tree.position.set(x, y - 0.15, z);
    scene.add(tree);
    swayTrees.push({ mesh: tree, phase: x * 0.2 + z * 0.1 });
  }

  /* ── Shared Instanced Batch Collectors for Meadow & Forest (Module 7: low-spec optimization) ── */
  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  const instTrunks = [];
  const instBranches = [];
  const instLobes = [];
  const instPines = [[], [], []];
  const instAO = [];

  function queueOrganicTree(x, z, scale, hexColor) {
    const y = heightAt(x, z) - 0.15;
    const nearPath = Math.abs(x - roadXAt(z)) <= 36;
    const baseRot = (x + z) * 0.3;

    _dummy.position.set(x, y + 1.7 * scale, z);
    _dummy.rotation.set(0, baseRot, 0);
    _dummy.scale.setScalar(scale);
    _dummy.updateMatrix();
    instTrunks.push(_dummy.matrix.clone());

    _dummy.position.set(x, y + 0.18, z);
    _dummy.rotation.set(-Math.PI / 2, 0, 0);
    _dummy.scale.setScalar(scale * 2.2);
    _dummy.updateMatrix();
    instAO.push(_dummy.matrix.clone());

    const lobeCount = nearPath ? 4 : 2;
    for (let b = 0; b < lobeCount; b++) {
      const ang = (b / lobeCount) * Math.PI * 2 + srng(-0.25, 0.25);
      if (nearPath) {
        _dummy.position.set(x + Math.cos(ang) * 0.72 * scale, y + 3.05 * scale, z + Math.sin(ang) * 0.72 * scale);
        _dummy.rotation.set(Math.sin(ang) * 0.58, 0, -Math.cos(ang) * 0.58);
        _dummy.scale.setScalar(scale);
        _dummy.updateMatrix();
        instBranches.push(_dummy.matrix.clone());
      }
      _dummy.position.set(
        x + Math.cos(ang) * 1.45 * scale,
        y + (4.35 + srng(-0.25, 0.55)) * scale,
        z + Math.sin(ang) * 1.45 * scale
      );
      _dummy.rotation.set(0, ang, 0);
      _dummy.scale.set(scale * srng(0.85, 1.15), scale * srng(0.75, 1.05), scale * srng(0.85, 1.15));
      _dummy.updateMatrix();
      _col.setHex(hexColor).offsetHSL(0, 0, srng(-0.04, 0.04));
      instLobes.push({ m: _dummy.matrix.clone(), c: _col.clone() });
    }

    _dummy.position.set(x, y + 5.35 * scale, z);
    _dummy.rotation.set(0, baseRot, 0);
    _dummy.scale.set(scale * 1.15, scale * 0.95, scale * 1.15);
    _dummy.updateMatrix();
    _col.setHex(hexColor).offsetHSL(0, 0, 0.06);
    instLobes.push({ m: _dummy.matrix.clone(), c: _col.clone() });
  }

  function queuePineTree(x, z, scale, hexLower, hexTop) {
    const y = heightAt(x, z) - 0.15;
    const rotY = (x * 0.17 + z * 0.11);
    _dummy.position.set(x, y + 1.65 * scale, z);
    _dummy.rotation.set(0, rotY, 0);
    _dummy.scale.setScalar(scale);
    _dummy.updateMatrix();
    instTrunks.push(_dummy.matrix.clone());

    _dummy.position.set(x, y + 0.18, z);
    _dummy.rotation.set(-Math.PI / 2, 0, 0);
    _dummy.scale.setScalar(scale * 2.0);
    _dummy.updateMatrix();
    instAO.push(_dummy.matrix.clone());

    const tierY = [3.2, 4.95, 6.4];
    for (let t = 0; t < 3; t++) {
      _dummy.position.set(x, y + tierY[t] * scale, z);
      _dummy.rotation.set(0, rotY + t * 0.4, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      _col.setHex(t === 2 ? hexTop : hexLower).offsetHSL(0, 0, srng(-0.03, 0.03));
      instPines[t].push({ m: _dummy.matrix.clone(), c: _col.clone() });
    }
  }

  /* ── WORLD 1: ANIME MEADOW (z: -315 .. -210) ── */
  const animeToonGrad = makeToonGradient(4);
  const flowerHexes = [0xfdd835, 0xf472b6, 0xffffff, 0xa855f7, 0x38bdf8];
  const flowerGeo = new THREE.DodecahedronGeometry(0.4, 0);
  const grassGeo  = new THREE.ConeGeometry(0.25, 1.25, 4);
  const bushGeo   = makeRuffledCanopyGeo(1.0, 4.1);
  const rockGeo   = makeCraggyRockGeo();

  // Distant Anime Horizon Mountain Silhouettes behind Level 1 (atmospheric blue)
  const distMtnGeo = new THREE.ConeGeometry(28, 36, 5);
  const distMtnMat = new THREE.MeshBasicMaterial({ color: 0x7cb0e0, transparent: true, opacity: 0.72 });
  [[-95, -365, 1.2], [-45, -372, 1.4], [12, -375, 1.15], [68, -368, 1.35], [110, -360, 1.1]].forEach(([mx, mz, ms]) => {
    const mtn = new THREE.Mesh(distMtnGeo, distMtnMat);
    mtn.position.set(mx, 12 * ms, mz);
    mtn.scale.set(ms * 1.3, ms, ms * 0.9);
    mtn.rotation.y = mx * 0.1;
    scene.add(mtn);
  });

  // Rich varied Anime Meadow Grass (1 InstancedMesh draw call, clear of path & checkpoints)
  const GRASS_COUNT = 520;
  const grassMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xffffff,});
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, GRASS_COUNT);
  let gIdx = 0;
  for (let i = 0; i < GRASS_COUNT; i++) {
    const nearEdge = i < 200;
    const z = srng(-315, -210);
    const x = nearEdge
      ? roadXAt(z) + (i % 2 === 0 ? -1 : 1) * srng(3.9, 10.5)
      : srng(-72, 72);
    if (nearRoad(x, z, 3.8)) continue;
    _dummy.position.set(x, heightAt(x, z) + 0.5, z);
    _dummy.rotation.set(srng(-0.22, 0.22), srng(0, Math.PI), srng(-0.22, 0.22));
    _dummy.scale.set(srng(0.85, 1.4), srng(0.75, 1.85), srng(0.85, 1.4));
    _dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, _dummy.matrix);
    _col.setHex(i % 4 === 0 ? 0x4ab848 : i % 4 === 1 ? 0x65d455 : i % 4 === 2 ? 0x82e65a : 0x9cf06b);
    grassMesh.setColorAt(gIdx, _col);
    gIdx++;
  }
  grassMesh.count = gIdx;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);

  // Colourful Meadow Wildflowers (1 InstancedMesh draw call)
  const FLOWER_COUNT = 260;
  const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xffffff,});
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, FLOWER_COUNT);
  let fIdx = 0;
  for (let i = 0; i < FLOWER_COUNT; i++) {
    const x = srng(-70, 70), z = srng(-315, -210);
    if (nearRoad(x, z, 4.4)) continue;
    const isSpike = i % 5 === 4;
    _dummy.position.set(x, heightAt(x, z) + (isSpike ? 0.58 : 0.32), z);
    _dummy.rotation.set(0, srng(0, Math.PI), 0);
    _dummy.scale.set(isSpike ? 0.78 : 1.05, isSpike ? srng(1.4, 2.2) : 1.05, isSpike ? 0.78 : 1.05);
    _dummy.updateMatrix();
    flowerInst.setMatrixAt(fIdx, _dummy.matrix);
    _col.setHex(flowerHexes[i % flowerHexes.length]);
    flowerInst.setColorAt(fIdx, _col);
    fIdx++;
  }
  flowerInst.count = fIdx;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  scene.add(flowerInst);

  // Stylized Anime Wooden Fences along Meadow path edges (2 InstancedMesh draw calls)
  const fenceWoodMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x7c4a26,});
  const fencePostGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.35, 6);
  const fenceRailGeo = new THREE.BoxGeometry(0.1, 0.12, 3.6);
  const fenceSegments = [
    { z0: -292, count: 4, side: -1 },
    { z0: -268, count: 4, side: 1 },
    { z0: -236, count: 4, side: -1 },
  ];
  const postMatrices = [];
  const railMatrices = [];
  fenceSegments.forEach(seg => {
    for (let k = 0; k < seg.count; k++) {
      const fz = seg.z0 + k * 3.4;
      const fx = roadXAt(fz) + seg.side * 4.4;
      if (nearRoad(fx, fz, 3.2)) continue;
      const fy = heightAt(fx, fz);
      _dummy.position.set(fx, fy + 0.65, fz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      postMatrices.push(_dummy.matrix.clone());
      if (k < seg.count - 1) {
        const nz = fz + 3.4;
        const nx = roadXAt(nz) + seg.side * 4.4;
        const yaw = Math.atan2(nx - fx, nz - fz);
        [0.52, 0.96].forEach(ry => {
          _dummy.position.set((fx + nx) * 0.5, fy + ry, (fz + nz) * 0.5);
          _dummy.rotation.set(0, yaw, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          railMatrices.push(_dummy.matrix.clone());
        });
      }
    }
  });
  if (postMatrices.length > 0) {
    const pm = new THREE.InstancedMesh(fencePostGeo, fenceWoodMat, postMatrices.length);
    pm.castShadow = true;
    postMatrices.forEach((m, i) => pm.setMatrixAt(i, m));
    pm.instanceMatrix.needsUpdate = true;
    scene.add(pm);
  }
  if (railMatrices.length > 0) {
    const rm = new THREE.InstancedMesh(fenceRailGeo, fenceWoodMat, railMatrices.length);
    railMatrices.forEach((m, i) => rm.setMatrixAt(i, m));
    rm.instanceMatrix.needsUpdate = true;
    scene.add(rm);
  }

  // Larger, well-defined Anime Meadow trees (warm sunlit greens & golden autumn accents)
  for (let i = 0; i < 60; i++) {
    const x = srng(-74, 74), z = srng(-315, -210);
    if (nearRoad(x, z, 8.8)) continue;
    const hex = i % 8 === 0 ? 0xeab308 : i % 13 === 0 ? 0xea580c : i % 2 === 0 ? 0x38a149 : 0x65c953;
    queueOrganicTree(x, z, srng(1.5, 2.5), hex);
  }

  // Large dramatic moss-covered hollow log with wildflower cluster around it
  const mLogX = roadXAt(-258) + 14, mLogZ = -258;
  if (!nearRoad(mLogX, mLogZ, 8.0)) {
    const logBaseY = heightAt(mLogX, mLogZ);
    const mLog = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.1, 6.5, 10), trunkMat);
    mLog.rotation.z = Math.PI / 2; mLog.rotation.y = 0.55;
    mLog.position.set(mLogX, logBaseY + 0.6, mLogZ);
    mLog.castShadow = true;
    scene.add(mLog);
    const mossGeo = makeRuffledCanopyGeo(1.4, 2.0);
    const mossMat = new THREE.MeshLambertMaterial({ color: 0x3d7a35 });
    const moss = new THREE.Mesh(mossGeo, mossMat);
    moss.position.set(mLogX - 0.6, logBaseY + 1.2, mLogZ + 0.3);
    moss.scale.set(1.8, 0.4, 0.9);
    scene.add(moss);
  }
  // Meadow craggy rocks + ground-contact AO
  for (let i = 0; i < 32; i++) {
    const x = srng(-68, 68), z = srng(-310, -212);
    if (nearRoad(x, z, 7.5)) continue;
    const rk = new THREE.Mesh(rockGeo, i % 2 === 0 ? rockMat : rockDark);
    const rScale = srng(1.2, 2.6);
    rk.scale.set(rScale * srng(0.9, 1.3), rScale * srng(0.5, 0.95), rScale * srng(0.9, 1.3));
    const ry = heightAt(x, z);
    rk.position.set(x, ry + 0.35, z);
    rk.rotation.y = srng(0, Math.PI);
    rk.castShadow = true;
    scene.add(rk);

    _dummy.position.set(x, ry + 0.14, z);
    _dummy.rotation.set(-Math.PI / 2, 0, 0);
    _dummy.scale.setScalar(rScale * 1.3);
    _dummy.updateMatrix();
    instAO.push(_dummy.matrix.clone());
  }
  // Meadow pond with lily pads + tall reed cattails
  const pond = new THREE.Mesh(new THREE.CircleGeometry(10.5, 28), new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x38bdf8, roughness: 0.08, metalness: 0.35 }));
  pond.rotation.x = -Math.PI / 2;
  const pondY = heightAt(-28, -252) + 0.25;
  pond.position.set(-28, pondY, -252);
  scene.add(pond);
  const lilyMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });
  const lilyFlowerMat = new THREE.MeshLambertMaterial({ color: 0xfef9c3 });
  for (let i = 0; i < 10; i++) {
    const lx = -28 + srng(-7.5, 7.5), lz = -252 + srng(-7.5, 7.5);
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 10), lilyMat);
    lp.position.set(lx, pondY + 0.05, lz);
    scene.add(lp);
    const lilyFlower = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.4, 7), lilyFlowerMat);
    lilyFlower.position.set(lx + 0.2, pondY + 0.22, lz);
    scene.add(lilyFlower);
  }
  const reedMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const reedCapMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = -28 + Math.cos(a) * srng(8.5, 11.5), rz = -252 + Math.sin(a) * srng(8.5, 11.5);
    const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, srng(2.0, 3.0), 5), reedMat);
    const ry = heightAt(rx, rz);
    reed.position.set(rx, ry + 1.2, rz);
    scene.add(reed);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.55, 7), reedCapMat);
    cap.position.set(rx, ry + 2.4, rz);
    scene.add(cap);
  }

  // Instanced pebbles across Meadow & Forest ground (1 draw call)
  const PEB_COUNT = 320;
  const pebMesh = new THREE.InstancedMesh(rockGeo, rockDark, PEB_COUNT);
  const pebDummy = new THREE.Object3D();
  for (let i = 0; i < PEB_COUNT; i++) {
    const px = srng(-72, 72), pz = srng(-310, -102);
    if (nearRoad(px, pz, 3.6)) continue;
    pebDummy.position.set(px, heightAt(px, pz) + 0.08, pz);
    pebDummy.scale.set(srng(0.22, 0.48), srng(0.14, 0.28), srng(0.22, 0.48));
    pebDummy.rotation.set(0, srng(0, Math.PI), 0);
    pebDummy.updateMatrix();
    pebMesh.setMatrixAt(i, pebDummy.matrix);
  }
  pebMesh.instanceMatrix.needsUpdate = true;
  scene.add(pebMesh);

  /* ── WORLD 2: DENSE FOREST (z: -210 .. -100) ── */
  const coneGeo1  = makeScallopedPineGeo(2.4, 3.5, 7);
  const coneGeo2  = makeScallopedPineGeo(1.8, 2.9, 7);
  const coneGeo3  = makeScallopedPineGeo(1.2, 2.2, 6);
  const logGeo    = new THREE.CylinderGeometry(0.38, 0.42, 4.8, 7);
  const stumpGeo  = new THREE.CylinderGeometry(0.55, 0.78, 1.1, 8);
  const heartMat  = new THREE.MeshLambertMaterial({ color: 0xd7b382 });
  const mushCapMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
  const mushStemMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });

  // Dense canopy — large layered woodland trees (queued into InstancedMesh for 60fps on low-spec GPUs)
  for (let i = 0; i < 190; i++) {
    const x = srng(-74, 74), z = srng(-208, -100);
    if (nearRoad(x, z, 5.6)) continue;
    if (i % 3 === 0) {
      queueOrganicTree(x, z, srng(1.45, 2.45), i % 2 === 0 ? 0x1b4332 : 0x3f6212);
    } else {
      queuePineTree(x, z, srng(1.35, 2.45), i % 3 === 1 ? 0x1b5e20 : 0x2d6a4f, 0x40916c);
    }
  }

  // Flush all Meadow + Forest trees & ground-contact AO blobs in 7 batched InstancedMesh draw calls
  if (instTrunks.length > 0) {
    const m = new THREE.InstancedMesh(trunkGeo, trunkMat, instTrunks.length);
    m.castShadow = true;
    instTrunks.forEach((mat, i) => m.setMatrixAt(i, mat));
    m.instanceMatrix.needsUpdate = true;
    scene.add(m);
  }
  if (instBranches.length > 0) {
    const m = new THREE.InstancedMesh(branchGeo, trunkMat, instBranches.length);
    instBranches.forEach((mat, i) => m.setMatrixAt(i, mat));
    m.instanceMatrix.needsUpdate = true;
    scene.add(m);
  }
  if (instLobes.length > 0) {
    const canopyToonMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xffffff,});
    const m = new THREE.InstancedMesh(canopyGeoA, canopyToonMat, instLobes.length);
    m.castShadow = true;
    m.receiveShadow = true;
    instLobes.forEach((item, i) => { m.setMatrixAt(i, item.m); m.setColorAt(i, item.c); });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    scene.add(m);
  }
  const pineGeos = [coneGeo1, coneGeo2, coneGeo3];
  const pineToonMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xffffff,});
  for (let t = 0; t < 3; t++) {
    if (instPines[t].length === 0) continue;
    const m = new THREE.InstancedMesh(pineGeos[t], pineToonMat, instPines[t].length);
    m.castShadow = true;
    m.receiveShadow = true;
    instPines[t].forEach((item, i) => { m.setMatrixAt(i, item.m); m.setColorAt(i, item.c); });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    scene.add(m);
  }
  if (instAO.length > 0) {
    const aoGeo = new THREE.CircleGeometry(1.0, 12);
    const aoMat = new THREE.MeshBasicMaterial({ color: 0x0f1f14, transparent: true, opacity: 0.28, depthWrite: false });
    const m = new THREE.InstancedMesh(aoGeo, aoMat, instAO.length);
    instAO.forEach((mat, i) => m.setMatrixAt(i, mat));
    m.instanceMatrix.needsUpdate = true;
    scene.add(m);
  }

  // Forest ferns/shrubs (single InstancedMesh with toon shading)
  const FERN_COUNT = 200;
  const fernToonMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x3da35d,});
  const fernMesh = new THREE.InstancedMesh(bushGeo, fernToonMat, FERN_COUNT);
  for (let i = 0; i < FERN_COUNT; i++) {
    const fx = srng(-70, 70), fz = srng(-206, -102);
    if (nearRoad(fx, fz, 4.8)) continue;
    pebDummy.position.set(fx, heightAt(fx, fz) + 0.25, fz);
    pebDummy.scale.set(srng(0.55, 1.15), srng(0.4, 0.8), srng(0.55, 1.15));
    pebDummy.rotation.set(0, srng(0, Math.PI), 0);
    pebDummy.updateMatrix();
    fernMesh.setMatrixAt(i, pebDummy.matrix);
  }
  fernMesh.instanceMatrix.needsUpdate = true;
  scene.add(fernMesh);

  // Oversized Stylized Anime Broad-Leaf Forest Plants (inspired by World 2 reference)
  const broadStemGeo = new THREE.CylinderGeometry(0.14, 0.22, 4.2, 6);
  const broadLeafGeo = new THREE.CylinderGeometry(2.1, 1.8, 0.14, 7);
  const broadLeafMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x52c464,});
  const BROAD_COUNT = 26;
  const broadStemInst = new THREE.InstancedMesh(broadStemGeo, broadLeafMat, BROAD_COUNT);
  const broadLeafInst = new THREE.InstancedMesh(broadLeafGeo, broadLeafMat, BROAD_COUNT);
  let blIdx = 0;
  for (let i = 0; i < BROAD_COUNT; i++) {
    const bx = srng(-56, 56), bz = srng(-204, -106);
    if (nearRoad(bx, bz, 6.8)) continue;
    const by = heightAt(bx, bz);
    const tiltX = srng(-0.25, 0.25), tiltZ = srng(-0.25, 0.25);
    const sc = srng(0.85, 1.45);
    _dummy.position.set(bx, by + 2.0 * sc, bz);
    _dummy.rotation.set(tiltX, srng(0, Math.PI), tiltZ);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    broadStemInst.setMatrixAt(blIdx, _dummy.matrix);

    _dummy.position.set(bx + Math.sin(tiltZ) * 1.1 * sc, by + 4.05 * sc, bz + Math.sin(tiltX) * 1.1 * sc);
    _dummy.rotation.set(tiltX * 1.2, srng(0, Math.PI), tiltZ * 1.2);
    _dummy.scale.set(sc * 1.15, sc, sc * 0.95);
    _dummy.updateMatrix();
    broadLeafInst.setMatrixAt(blIdx, _dummy.matrix);
    blIdx++;
  }
  broadStemInst.count = blIdx;
  broadLeafInst.count = blIdx;
  broadStemInst.instanceMatrix.needsUpdate = true;
  broadLeafInst.instanceMatrix.needsUpdate = true;
  scene.add(broadStemInst, broadLeafInst);

  // Volumetric Anime God-Ray Sunbeams filtering through the Forest canopy (6 translucent cones)
  const rayGeo = new THREE.ConeGeometry(7.5, 28, 12, 1, true);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xfff3b0, transparent: true, opacity: 0.11,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  [-195, -178, -162, -145, -128, -112].forEach((rz, idx) => {
    const rx = roadXAt(rz) + (idx % 2 === 0 ? -4 : 4);
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(rx + 4, heightAt(rx, rz) + 11.5, rz);
    ray.rotation.z = 0.34;
    ray.rotation.x = -0.15;
    scene.add(ray);
  });

  // 4 Mossy Anime Stone Lanterns (toro-inspired) with warm glowing cores beside Forest path
  const lanternBaseGeo = new THREE.CylinderGeometry(0.45, 0.65, 1.4, 6);
  const lanternCoreGeo = new THREE.BoxGeometry(0.52, 0.52, 0.52);
  const lanternRoofGeo = new THREE.ConeGeometry(0.95, 0.55, 6);
  const lanternCoreMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  [-196, -172, -146, -118].forEach((lz, idx) => {
    const lx = roadXAt(lz) + (idx % 2 === 0 ? -5.2 : 5.2);
    if (nearRoad(lx, lz, 4.0)) return;
    const ly = heightAt(lx, lz);
    const lGrp = new THREE.Group();
    const lBase = new THREE.Mesh(lanternBaseGeo, rockDark);
    lBase.position.y = 0.7; lBase.castShadow = true; lGrp.add(lBase);
    const lCore = new THREE.Mesh(lanternCoreGeo, lanternCoreMat);
    lCore.position.y = 1.65; lGrp.add(lCore);
    const lRoof = new THREE.Mesh(lanternRoofGeo, rockMat);
    lRoof.position.y = 2.18; lRoof.castShadow = true; lGrp.add(lRoof);
    lGrp.position.set(lx, ly, lz);
    scene.add(lGrp);
  });

  // Mossy Forest Rocks (1 InstancedMesh)
  const FROCK_COUNT = 28;
  const fRockMesh = new THREE.InstancedMesh(rockGeo, rockDark, FROCK_COUNT);
  let frIdx = 0;
  for (let i = 0; i < FROCK_COUNT; i++) {
    const rx = srng(-66, 66), rz = srng(-205, -104);
    if (nearRoad(rx, rz, 6.2)) continue;
    const s = srng(1.1, 2.2);
    pebDummy.position.set(rx, heightAt(rx, rz) + 0.28, rz);
    pebDummy.scale.set(s, s * 0.65, s);
    pebDummy.rotation.set(0, srng(0, Math.PI), 0);
    pebDummy.updateMatrix();
    fRockMesh.setMatrixAt(frIdx++, pebDummy.matrix);
  }
  fRockMesh.count = frIdx;
  fRockMesh.instanceMatrix.needsUpdate = true;
  scene.add(fRockMesh);

  // Fallen logs, tree stumps with heartwood rings & forest mushrooms
  for (let i = 0; i < 22; i++) {
    const x = srng(-62, 62), z = srng(-205, -104);
    if (nearRoad(x, z, 6.8)) continue;
    const y = heightAt(x, z);
    const log = new THREE.Mesh(logGeo, trunkMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = srng(0, Math.PI);
    log.position.set(x, y + 0.28, z);
    log.castShadow = true;
    scene.add(log);

    if (i % 2 === 0) {
      const stump = new THREE.Mesh(stumpGeo, trunkMat);
      stump.position.set(x + 2.4, heightAt(x + 2.4, z) + 0.45, z);
      stump.castShadow = true;
      scene.add(stump);
      const topRing = new THREE.Mesh(new THREE.CircleGeometry(0.5, 8), heartMat);
      topRing.rotation.x = -Math.PI / 2;
      topRing.position.set(x + 2.4, heightAt(x + 2.4, z) + 1.02, z);
      scene.add(topRing);
    }
    if (i % 3 === 0) {
      const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.35, 6), mushStemMat);
      mStem.position.set(x - 1.2, y + 0.2, z + 0.8);
      const mCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.25, 7), mushCapMat);
      mCap.position.set(x - 1.2, y + 0.45, z + 0.8);
      scene.add(mStem, mCap);
    }
  }

  // Hanging forest vines between high canopies (World 2) — thicker so clearly visible at normal camera
  const vineMat = new THREE.MeshLambertMaterial({ color: 0x3f6212 });
  for (let i = 0; i < 26; i++) {
    const vx = srng(-52, 52), vz = srng(-198, -110);
    if (nearRoad(vx, vz, 6.5)) continue;
    const vy = heightAt(vx, vz) + srng(7.5, 10.0);
    const swing = srng(2.5, 4.5);
    const vCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx - swing, vy, vz),
      new THREE.Vector3(vx, vy - srng(2.0, 3.5), vz + 0.8),
      new THREE.Vector3(vx + swing, vy - 0.3, vz),
    ]);
    const vine = new THREE.Mesh(new THREE.TubeGeometry(vCurve, 12, srng(0.26, 0.42), 6, false), vineMat);
    scene.add(vine);
    if (i % 2 === 0) {
      const tenMid = vCurve.getPointAt(0.5);
      const tenCurve = new THREE.CatmullRomCurve3([
        tenMid.clone(),
        new THREE.Vector3(tenMid.x + srng(-0.5, 0.5), tenMid.y - srng(1.5, 3.0), tenMid.z + srng(-0.5, 0.5)),
      ]);
      const tendril = new THREE.Mesh(new THREE.TubeGeometry(tenCurve, 6, 0.14, 5, false), vineMat);
      scene.add(tendril);
    }
  }

  // Curved root/vine archways across the path — inspired by reference jungle root arches
  const archVineMat = new THREE.MeshLambertMaterial({ color: 0x2d5016 });
  const archPositions = [
    { z: -190, side: 1 }, { z: -168, side: -1 }, { z: -145, side: 1 }, { z: -122, side: -1 },
  ];
  archPositions.forEach(({ z: az, side }) => {
    const ax = roadXAt(az);
    const ay = heightAt(ax, az) + 1.5;
    // Big curved arch over/near path
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ax - 7 * side, ay, az - 2),
      new THREE.Vector3(ax - 2 * side, ay + 5.5, az),
      new THREE.Vector3(ax + 7 * side, ay + 1.0, az + 2),
    ]);
    const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 16, 0.38, 7, false), archVineMat);
    archMesh.castShadow = true;
    scene.add(archMesh);
    // Secondary smaller parallel arch
    const archCurve2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ax - 5 * side, ay, az + 1.5),
      new THREE.Vector3(ax - 1 * side, ay + 4.2, az + 2),
      new THREE.Vector3(ax + 5 * side, ay + 0.5, az + 3.5),
    ]);
    const archMesh2 = new THREE.Mesh(new THREE.TubeGeometry(archCurve2, 12, 0.24, 6, false), archVineMat);
    scene.add(archMesh2);
    // Hanging moss from arch apex
    for (let m = 0; m < 3; m++) {
      const mp = archCurve.getPointAt(0.3 + m * 0.2);
      const mossCurve = new THREE.CatmullRomCurve3([
        mp.clone(),
        new THREE.Vector3(mp.x + srng(-0.3, 0.3), mp.y - srng(1.2, 2.5), mp.z),
      ]);
      const mossDrop = new THREE.Mesh(new THREE.TubeGeometry(mossCurve, 5, 0.07, 4, false), vineMat);
      scene.add(mossDrop);
    }
  });

  /* ── WORLD 3: DESERT (z: -100 .. +10): Stepped Pyramids, Hoodoo Spires, Archway, Cacti ── */
  const sandStoneMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xd9a05b, map: rockTex, bumpMap: rockTex, bumpScale: 0.4, roughness: 0.88 });
  const desertRockMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xb97a44, map: rockTex, bumpMap: rockTex, bumpScale: 0.48, roughness: 0.9 });
  const cactusMat = new THREE.MeshLambertMaterial({ color: 0x4b7f36 });
  const cacStemGeo = new THREE.CylinderGeometry(0.36, 0.44, 3.8, 8);
  const cacArmGeo  = new THREE.CylinderGeometry(0.22, 0.25, 1.5, 7);

  // Grand Stepped & Ramped Pyramids — moved to avoid Level 9 (z≈-76) collision
  // Level 9 is at z≈-76, so pyramid at pz=-74 moved to -88 (clear zone)
  [[-36, -88, 18, 15], [38, -40, 20, 18], [-28, -6, 13, 11]].forEach(([px, pz, base, h]) => {
    const pyrGroup = new THREE.Group();
    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const f = 1 - t * 0.18;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(base * f, h / tiers, base * f), sandStoneMat);
      tier.position.y = (t + 0.5) * (h / tiers);
      tier.castShadow = true;
      tier.receiveShadow = true;
      pyrGroup.add(tier);
    }
    // Stair ramp on south face
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(base * 0.24, h * 0.72, base * 0.65), desertRockMat);
    ramp.position.set(0, h * 0.28, base * 0.36);
    ramp.rotation.x = -0.68;
    ramp.castShadow = true;
    pyrGroup.add(ramp);
    // Capstone
    const cap = new THREE.Mesh(new THREE.ConeGeometry(base * 0.08, h * 0.12, 4), new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xf59e0b, metalness: 0.6, roughness: 0.3 }));
    cap.position.y = h + 0.3;
    cap.rotation.y = Math.PI / 4;
    pyrGroup.add(cap);

    pyrGroup.rotation.y = 0.35;
    pyrGroup.position.set(px, heightAt(px, pz) - 0.6, pz);
    scene.add(pyrGroup);
  });

  // Eroded Sandstone Hoodoo / Mushroom Rock Spires & Layered Cliffs
  for (let i = 0; i < 20; i++) {
    const x = srng(-70, 70), z = srng(-96, 8);
    if (nearRoad(x, z, 9.2)) continue;
    const y = heightAt(x, z);
    if (i % 2 === 0) {
      const hoodoo = new THREE.Group();
      const baseRock = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.5, 3.0, 7), desertRockMat);
      baseRock.position.y = 1.5; baseRock.castShadow = true; hoodoo.add(baseRock);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.3, 2.2, 7), sandStoneMat);
      neck.position.y = 4.0; neck.castShadow = true; hoodoo.add(neck);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.8, 1.4, 7), desertRockMat);
      cap.position.y = 5.6; cap.castShadow = true; hoodoo.add(cap);
      hoodoo.scale.setScalar(srng(0.85, 1.65));
      hoodoo.position.set(x, y - 0.3, z);
      scene.add(hoodoo);
    } else {
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(srng(2.4, 4.0), srng(4.2, 6.5), srng(4.0, 8.0), 7), desertRockMat);
      mesa.position.set(x, y + 2.0, z);
      mesa.castShadow = true;
      mesa.receiveShadow = true;
      scene.add(mesa);
    }
  }

  // Ancient Sandstone Archway over the Desert entry (z = -90, clear of Level 8 & Level 9)
  const archZ = -90, archX = roadXAt(archZ), archY = roadElevationAt(archZ);
  const archTop = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.85, 6, 14, Math.PI), sandStoneMat);
  archTop.position.set(archX, archY + 3.4, archZ);
  archTop.castShadow = true;
  scene.add(archTop);
  [-4.4, 4.4].forEach(ox => {
    const pCol = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.4, 1.5), sandStoneMat);
    pCol.position.set(archX + ox, archY + 1.9, archZ);
    pCol.castShadow = true;
    scene.add(pCol);
  });

  // Palm trees flanking archway and scattered near ruins (reference: desert ruins with palms)
  const palmTrunkMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x8d6e44, roughness: 0.9 });
  const palmLeafMat = new THREE.MeshLambertMaterial({ color: 0x33691e });
  [[archX - 6, archZ - 2], [archX + 6, archZ + 2], [archX - 10, archZ + 8], [archX + 10, archZ - 6]].forEach(([px, pz]) => {
    if (nearRoad(px, pz, 7.5)) return;
    const palmY = heightAt(px, pz);
    const palmGrp = new THREE.Group();
    // Curved trunk
    const pTrunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(srng(-0.5, 0.5), 3.5, srng(-0.3, 0.3)),
      new THREE.Vector3(srng(-0.8, 0.8), 7.5, 0),
    ]);
    const pTrunk = new THREE.Mesh(new THREE.TubeGeometry(pTrunkCurve, 10, 0.32, 7, false), palmTrunkMat);
    pTrunk.castShadow = true;
    palmGrp.add(pTrunk);
    // Fronds
    for (let f = 0; f < 7; f++) {
      const fa = (f / 7) * Math.PI * 2;
      const frondCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 7.5, 0),
        new THREE.Vector3(Math.cos(fa) * 2.5, 7.5 - 0.8, Math.sin(fa) * 2.5),
        new THREE.Vector3(Math.cos(fa) * 5.5, 7.5 - 2.8, Math.sin(fa) * 5.5),
      ]);
      const frond = new THREE.Mesh(new THREE.TubeGeometry(frondCurve, 8, 0.14, 5, false), palmLeafMat);
      palmGrp.add(frond);
    }
    palmGrp.position.set(px, palmY - 0.2, pz);
    palmGrp.scale.setScalar(srng(0.85, 1.25));
    scene.add(palmGrp);
  });

  // Purple crystal clusters near ruins (reference: purple crystals at desert archway)
  const desertCrystalMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x8b5cf6, emissive: new THREE.Color(0x4c1d95), emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.5 });
  const crysBaseGeo = new THREE.OctahedronGeometry(0.9, 0);
  for (let i = 0; i < 20; i++) {
    const cx = archX + srng(-18, 18), cz = archZ + srng(-8, 15);
    if (nearRoad(cx, cz, 8.5)) continue;
    const cr = new THREE.Mesh(crysBaseGeo, desertCrystalMat);
    cr.scale.set(srng(0.5, 1.0), srng(1.5, 3.2), srng(0.5, 1.0));
    cr.position.set(cx, heightAt(cx, cz) + 0.8, cz);
    cr.rotation.y = srng(0, Math.PI);
    scene.add(cr);
  }

  // Broken colonnade pillars & partially buried stone blocks (strictly clear of all checkpoints, including Level 9)
  for (let i = 0; i < 12; i++) {
    const z = -82 + i * 7.8;
    const x = roadXAt(z) + (i % 2 === 0 ? -12.5 : 12.5);
    if (nearRoad(x, z, 9.5)) continue;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, srng(3.5, 6.5), 8), sandStoneMat);
    col.position.set(x, heightAt(x, z) + 2.0, z);
    col.castShadow = true;
    scene.add(col);
  }

  // Twisted dead desert trees beside dunes
  [[-18, -64], [22, -18]].forEach(([tx, tz]) => {
    const dX = roadXAt(tz) + tx;
    if (nearRoad(dX, tz, 9.0)) return;
    const dTree = new THREE.Group();
    const dt = new THREE.Mesh(trunkGeo, trunkMat); dt.position.y = 1.6; dt.rotation.z = 0.22; dt.castShadow = true; dTree.add(dt);
    const db = new THREE.Mesh(branchGeo, trunkMat); db.position.set(0.6, 3.0, 0); db.rotation.z = -0.65; dTree.add(db);
    dTree.position.set(dX, heightAt(dX, tz) - 0.1, tz);
    scene.add(dTree);
  });

  // Saguaro Cacti, Barrel Cacti & Desert Boulders (no green meadow trees)
  const barrelGeo = new THREE.SphereGeometry(0.75, 8, 6);
  for (let i = 0; i < 56; i++) {
    const x = srng(-70, 70), z = srng(-98, 8);
    if (nearRoad(x, z, 6.2)) continue;
    const y = heightAt(x, z);
    if (i % 4 === 0) {
      const rk = new THREE.Mesh(rockGeo, desertRockMat);
      rk.scale.set(srng(0.9, 1.8), srng(0.6, 1.1), srng(0.9, 1.8));
      rk.position.set(x, y + 0.3, z);
      rk.castShadow = true;
      scene.add(rk);
      continue;
    }
    if (i % 4 === 1) {
      const barrel = new THREE.Mesh(barrelGeo, cactusMat);
      barrel.scale.set(1, 0.85, 1);
      barrel.position.set(x, y + 0.45, z);
      barrel.castShadow = true;
      scene.add(barrel);
      continue;
    }
    const cac = new THREE.Group();
    const stem = new THREE.Mesh(cacStemGeo, cactusMat); stem.position.y = 1.9; stem.castShadow = true; cac.add(stem);
    [-1, 1].forEach((side, idx) => {
      const arm = new THREE.Mesh(cacArmGeo, cactusMat);
      arm.rotation.z = side * 0.85;
      arm.position.set(side * 0.7, 2.0 + idx * 0.45, 0);
      cac.add(arm);
    });
    cac.scale.setScalar(srng(0.85, 1.6));
    cac.position.set(x, y - 0.1, z);
    scene.add(cac);
  }

  /* ── WORLD 4: MOUNTAIN KINGDOM (z: +10 .. +120): Craggy Cliffs, Peaks, Snow ── */
  const peakGeo = new THREE.ConeGeometry(8.5, 20, 7, 3);
  const pPos = peakGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const vx = pPos.getX(i), vy = pPos.getY(i), vz = pPos.getZ(i);
    const n = 0.82 + 0.3 * Math.sin(vx * 0.6 + vz * 0.5) * Math.cos(vy * 0.4);
    pPos.setXYZ(i, vx * n, vy, vz * n);
  }
  peakGeo.computeVertexNormals();
  const capGeo = new THREE.ConeGeometry(3.4, 6.4, 7);
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = srng(12, 118);
    const x = roadXAt(z) + side * srng(13, 66);
    const y = heightAt(x, z);
    const hScale = srng(1.0, 2.2);
    const peak = new THREE.Group();
    const body = new THREE.Mesh(peakGeo, i % 2 === 0 ? rockMat : rockDark);
    body.position.y = 7.5;
    body.rotation.y = srng(0, Math.PI);
    body.castShadow = true;
    body.receiveShadow = true;
    peak.add(body);
    if (hScale > 1.25) {
      const cap = new THREE.Mesh(capGeo, snowMat);
      cap.position.y = 14.5;
      cap.rotation.y = body.rotation.y;
      peak.add(cap);
    }
    peak.scale.set(srng(0.9, 1.45), hScale, srng(0.9, 1.45));
    peak.position.set(x, y - 2.5, z);
    scene.add(peak);
  }

  // Mountain cave entrance
  const caveZ = 64;
  const caveX = roadXAt(caveZ) - 12;
  const caveY = heightAt(caveX, caveZ);
  const caveArch = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.9, 6, 12, Math.PI), rockDark);
  caveArch.position.set(caveX, caveY + 0.4, caveZ);
  caveArch.rotation.y = 0.4;
  scene.add(caveArch);
  const caveHole = new THREE.Mesh(new THREE.CircleGeometry(2.4, 10, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x111118 }));
  caveHole.position.set(caveX, caveY + 0.4, caveZ + 0.15);
  caveHole.rotation.y = 0.4;
  scene.add(caveHole);

  /* ── WORLD 5: OCEAN SHORELINE & BRIDGE (z: +120 .. +210) ── */
  for (let i = 0; i < 28; i++) {
    const x = srng(-70, 70), z = srng(120, 208);
    if (nearRoad(x, z, 6.5)) continue;
    const r = new THREE.Mesh(rockGeo, rockDark);
    r.scale.set(srng(1.0, 2.0), srng(0.6, 1.3), srng(1.0, 2.0));
    r.position.set(x, heightAt(x, z) + 0.25, z);
    scene.add(r);
  }
  const brZ = 136;
  const brX = roadXAt(brZ);
  const brMat = new THREE.MeshLambertMaterial({ color: 0x8d5b2d });
  const plankGeo = new THREE.BoxGeometry(4.4, 0.24, 0.9);
  for (let p = -5; p <= 5; p++) {
    const plank = new THREE.Mesh(plankGeo, brMat);
    plank.position.set(brX + p * 0.12, roadElevationAt(brZ + p) + 0.32, brZ + p * 0.95);
    plank.castShadow = true;
    scene.add(plank);
  }

  /* ── WORLD 6: FANTASY KINGDOM (z: +210 .. +305): Castle, Bridge, Crystals, Trees ── */
  const castleWallMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xe2d9f3, map: rockTex, roughness: 0.75 });
  const spireMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x6d28d9, roughness: 0.35, metalness: 0.35 });
  const crystalMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x22d3ee, emissive: new THREE.Color(0x0891b2), emissiveIntensity: 0.55, roughness: 0.18, metalness: 0.4 });
  const fantasyLeafMat = new THREE.MeshLambertMaterial({ color: 0xc084fc });

  // Grand Fantasy Castle beside the final levels
  const casZ = 258, casX = roadXAt(casZ) + 22, casY = heightAt(casX, casZ);
  const castle = new THREE.Group();
  const keep = new THREE.Mesh(new THREE.BoxGeometry(11, 10, 11), castleWallMat);
  keep.position.y = 5; keep.castShadow = true; castle.add(keep);
  [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]].forEach(([tx, tz]) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 14, 10), castleWallMat);
    tower.position.set(tx, 7, tz); tower.castShadow = true; castle.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 5.2, 10), spireMat);
    roof.position.set(tx, 16.5, tz); castle.add(roof);
  });
  const centerSpire = new THREE.Mesh(new THREE.ConeGeometry(4.0, 8.0, 10), spireMat);
  centerSpire.position.y = 14; castle.add(centerSpire);
  castle.position.set(casX, casY - 0.5, casZ);
  scene.add(castle);

  // Fantasy stone gatehouse arch over the Kingdom entrance (z = 218)
  const gateZ = 218, gateX = roadXAt(gateZ), gateY = roadElevationAt(gateZ);
  const gateArch = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.75, 6, 14, Math.PI), castleWallMat);
  gateArch.position.set(gateX, gateY + 0.5, gateZ);
  gateArch.castShadow = true;
  scene.add(gateArch);

  // Glowing Crystals & Enchanted Blossom Trees
  const crysGeo = new THREE.OctahedronGeometry(1.5, 0);
  for (let i = 0; i < 24; i++) {
    const x = srng(-70, 70), z = srng(214, 305);
    if (nearRoad(x, z, 6.5)) continue;
    const cr = new THREE.Mesh(crysGeo, crystalMat);
    cr.scale.set(0.8, srng(1.4, 2.8), 0.8);
    cr.position.set(x, heightAt(x, z) + 1.2, z);
    cr.rotation.y = srng(0, Math.PI);
    scene.add(cr);
  }
  for (let i = 0; i < 26; i++) {
    const x = srng(-70, 70), z = srng(214, 305);
    if (nearRoad(x, z, 7.2)) continue;
    addOrganicTree(x, z, srng(0.95, 1.5), fantasyLeafMat);
  }

  return { swayFlowers, swayTrees };
}

function makeBarkTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4c4b4';
  ctx.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(60,35,20,0.28)' : 'rgba(255,245,235,0.16)';
    ctx.fillRect(srng(0, 60), srng(0, 120), srng(2, 5), srng(14, 40));
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeRockTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(40,40,40,0.22)' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(srng(0, 128), srng(0, 128), srng(2, 9), srng(2, 6), srng(0, 3), 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}

function makeWaterTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
    ctx.beginPath();
    ctx.ellipse(srng(0, 128), srng(0, 128), srng(8, 22), srng(2, 5), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(16, 6);
  return t;
}

/* ══════════════════════════════════════════════════════════
   5. WATER SURFACE, UNDERWATER TUNNEL & SEA LIFE
══════════════════════════════════════════════════════════ */
function buildWaterAndTunnel(scene) {
  const waterGeo = new THREE.PlaneGeometry(240, 92, 24, 16);
  waterGeo.rotateX(-Math.PI / 2);
  const waterTex = makeWaterTexture();
  const waterMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05, 
    color: 0x0ea5e9, map: waterTex, bumpMap: waterTex, bumpScale: 0.22,
    transparent: true, opacity: 0.46, roughness: 0.1, metalness: 0.28,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(0, WATER_Y, 166);
  scene.add(water);

  // Blue underwater illumination along the submerged ocean route (no cave/tunnel)
  const uwLight = new THREE.PointLight(0x38bdf8, 1.8, 95);
  uwLight.position.set(roadXAt(174), WATER_Y + 6, 174);
  scene.add(uwLight);

  // Multi-colored branching coral formations & swaying sea plants on the seabed
  const coralGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const coralMats = [
    new THREE.MeshLambertMaterial({ color: 0xf43f5e }),
    new THREE.MeshLambertMaterial({ color: 0xfb923c }),
    new THREE.MeshLambertMaterial({ color: 0xc084fc }),
  ];
  for (let i = 0; i < 28; i++) {
    const z = srng(142, 204);
    const x = roadXAt(z) + (i % 2 === 0 ? -1 : 1) * srng(5, 36);
    const coral = new THREE.Mesh(coralGeo, coralMats[i % 3]);
    coral.scale.set(srng(0.8, 1.5), srng(1.0, 2.2), srng(0.8, 1.5));
    coral.position.set(x, heightAt(x, z) + 0.5, z);
    scene.add(coral);
  }

  const kelpGeo = new THREE.ConeGeometry(0.32, 2.8, 5);
  const kelpMat = new THREE.MeshLambertMaterial({ color: 0x10b981 });
  for (let i = 0; i < 26; i++) {
    const z = srng(144, 204);
    const x = roadXAt(z) + (i % 2 === 0 ? -1 : 1) * srng(5, 34);
    const kelp = new THREE.Mesh(kelpGeo, kelpMat);
    kelp.position.set(x, heightAt(x, z) + 1.2, z);
    scene.add(kelp);
  }

  return water;
}

/* ══════════════════════════════════════════════════════════
   6. LIVING 3D WORLD (CREATURES, SNAKES, MONKEYS & LOOPS)
══════════════════════════════════════════════════════════ */
function buildLivingWorld(scene, cpPositions, waterMesh, sceneryRefs) {
  const walkers = [];
  const butterflies = [];
  const birds = [];
  const fishSchools = [];
  const bubbles = [];
  const sandParticles = [];
  const snakes = [];
  const monkeys = [];

  function makeQuadruped(bodyCol, headCol, scale = 1, hasHorns = false, hasBushyTail = false) {
    const g = new THREE.Group();
    const bMat = new THREE.MeshLambertMaterial({ color: bodyCol });
    const hMat = new THREE.MeshLambertMaterial({ color: headCol });
    const legGeo = new THREE.BoxGeometry(0.24, 0.75, 0.24);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 1.5), bMat);
    body.position.y = 0.85; body.castShadow = true; g.add(body);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.25, 0.85);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.65), hMat);
    head.castShadow = true; headGroup.add(head);

    if (hasHorns) {
      const hornGeo = new THREE.ConeGeometry(0.1, 0.45, 5);
      const hornMat = new THREE.MeshLambertMaterial({ color: 0xd6d3d1 });
      [-0.2, 0.2].forEach(hx => {
        const horn = new THREE.Mesh(hornGeo, hornMat);
        horn.position.set(hx, 0.42, -0.05); horn.rotation.x = -0.3; headGroup.add(horn);
      });
    } else {
      const earGeo = new THREE.BoxGeometry(0.14, 0.35, 0.14);
      [-0.22, 0.22].forEach(ex => {
        const ear = new THREE.Mesh(earGeo, hMat);
        ear.position.set(ex, 0.38, -0.08); headGroup.add(ear);
      });
    }
    g.add(headGroup);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(hasBushyTail ? 0.32 : 0.18, hasBushyTail ? 0.32 : 0.18, hasBushyTail ? 0.75 : 0.35),
      hMat
    );
    tail.position.set(0, 0.95, -0.9); tail.rotation.x = 0.3; g.add(tail);

    const legs = [];
    [[-0.28, 0.48], [0.28, 0.48], [-0.28, -0.48], [0.28, -0.48]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, bMat);
      leg.position.set(lx, 0.38, lz); leg.castShadow = true; g.add(leg); legs.push(leg);
    });

    g.scale.setScalar(scale);
    scene.add(g);
    return { group: g, head: headGroup, legs };
  }

  /* ── 1. MEADOW: small critters + butterflies ── */
  [
    { cx: roadXAt(-260) - 12, cz: -260, rx: 5, rz: 4, col: 0xfef9c3, headCol: 0xfde047, s: 1.05 },
    { cx: roadXAt(-230) + 12, cz: -230, rx: 5, rz: 4, col: 0xf5f5f4, headCol: 0xd6d3d1, s: 1.1 },
  ].forEach((cfg, idx) => {
    const critter = makeQuadruped(cfg.col, cfg.headCol, cfg.s, false, false);
    walkers.push({ ...cfg, ...critter, speed: 0.42 + idx * 0.1, phase: idx * 2.1, lookAround: true });
  });

  const wingGeo = new THREE.PlaneGeometry(0.65, 0.45);
  const bfMats = [
    new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
  ];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, bfMats[i % 3]); wL.position.x = -0.32;
    const wR = new THREE.Mesh(wingGeo, bfMats[i % 3]); wR.position.x = 0.32;
    g.add(wL, wR);
    scene.add(g);
    butterflies.push({ group: g, wL, wR, cx: srng(-34, 34), cz: srng(-295, -215), phase: i * 1.3 });
  }

  /* ── 2. DENSE FOREST: deer, foxes, snakes on branches, swinging monkeys ── */
  const deer1 = makeQuadruped(0x92400e, 0xb45309, 1.25, true, false);
  walkers.push({ ...deer1, cx: -24, cz: -175, rx: 7, rz: 6, speed: 0.32, phase: 0.5, lookAround: true });

  const fox1 = makeQuadruped(0xea580c, 0xfb923c, 0.9, false, true);
  walkers.push({ ...fox1, cx: 24, cz: -135, rx: 6, rz: 5, speed: 0.55, phase: 1.9, lookAround: false });

  // Detailed Anime 3D Snakes coiled on visible forest branches with subtle natural slither
  const creatureToonGrad = makeToonGradient(4);
  const snakeMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x16a34a,});
  const snakeBellyMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x86efac,});
  const snakeHeadMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x22c55e,});
  const snakeEyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const branchPerchMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x5d4037,});
  [[-14, -162], [15, -124]].forEach(([ox, sz], idx) => {
    const sx = roadXAt(sz) + ox;
    const sy = heightAt(sx, sz) + 3.8;
    const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.72, 6.2, 8), branchPerchMat);
    perch.rotation.z = Math.PI / 2.2;
    perch.position.set(sx, sy, sz);
    perch.castShadow = true;
    scene.add(perch);

    const sg = new THREE.Group();
    const coilPts = [];
    for (let k = 0; k <= 20; k++) {
      const u = k / 20;
      const a = u * Math.PI * 3.6;
      coilPts.push(new THREE.Vector3(-1.7 + u * 3.4, Math.sin(a) * 0.72, Math.cos(a) * 0.72));
    }
    const coilGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 28, 0.28, 8, false);
    const coilMesh = new THREE.Mesh(coilGeo, snakeMat);
    coilMesh.castShadow = true;
    sg.add(coilMesh);

    const sHead = new THREE.Group();
    sHead.position.set(1.85, 0.55, 0.52);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), snakeHeadMat);
    headMesh.scale.set(1.3, 0.78, 0.95);
    sHead.add(headMesh);
    const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.32), snakeBellyMat);
    jawMesh.position.set(0.1, -0.14, 0);
    sHead.add(jawMesh);
    [-0.16, 0.16].forEach(ez => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 5, 5), snakeEyeMat);
      eye.position.set(0.28, 0.15, ez);
      sHead.add(eye);
    });
    sg.add(sHead);
    sg.position.set(sx, sy, sz);
    scene.add(sg);
    snakes.push({ group: sg, head: sHead, coil: coilMesh, phase: idx * 2.0 });
  });

  // Detailed Anime 3D Monkeys swinging/climbing continuously along connected canopy branch bridges
  const monkeyMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0x92400e,});
  const faceMMat  = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.05,  color: 0xfed7aa,});
  const monkeyEyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b });
  [[roadXAt(-180) - 11, -180], [roadXAt(-148) + 11, -148]].forEach(([mx, mz], idx) => {
    const my = heightAt(mx, mz) + 7.2;
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(mx - 9.0, my + 0.6, mz - 2.0),
      new THREE.Vector3(mx - 4.2, my + 1.4, mz - 0.6),
      new THREE.Vector3(mx, my - 0.5, mz + 0.2),
      new THREE.Vector3(mx + 4.4, my + 1.3, mz + 0.9),
      new THREE.Vector3(mx + 9.0, my + 0.4, mz + 2.0),
    ]);
    const branchBridge = new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 28, 0.56, 7, false), branchPerchMat);
    branchBridge.castShadow = true;
    scene.add(branchBridge);

    const mGroup = new THREE.Group();
    const mBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.95, 7), monkeyMat);
    mBody.position.y = 0.65;
    const mBelly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 5), faceMMat);
    mBelly.position.set(0, 0.65, 0.18);
    mBelly.scale.set(0.9, 1.3, 0.6);
    const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), monkeyMat);
    mHead.position.set(0, 1.35, 0.08);
    const mFace = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 5), faceMMat);
    mFace.position.set(0, 1.3, 0.29);
    [-0.38, 0.38].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.15, 5, 5), faceMMat);
      ear.position.set(ex, 1.38, 0.04);
      mGroup.add(ear);
    });
    const armL = new THREE.Group();
    armL.position.set(-0.38, 1.05, 0.1);
    const armLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.95, 5), monkeyMat);
    armLMesh.position.y = -0.35;
    armL.add(armLMesh);

    const armR = new THREE.Group();
    armR.position.set(0.38, 1.05, 0.1);
    const armRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.95, 5), monkeyMat);
    armRMesh.position.y = -0.35;
    armR.add(armRMesh);

    const legL = new THREE.Group();
    legL.position.set(-0.2, 0.35, 0);
    const legLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.72, 5), monkeyMat);
    legLMesh.position.y = -0.25;
    legL.add(legLMesh);

    const legR = new THREE.Group();
    legR.position.set(0.2, 0.35, 0);
    const legRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.72, 5), monkeyMat);
    legRMesh.position.y = -0.25;
    legR.add(legRMesh);

    const mTail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 1.25, 5), monkeyMat);
    mTail.position.set(0, 0.85, -0.48);
    mTail.rotation.x = -0.85;
    mGroup.add(mBody, mBelly, mHead, mFace, armL, armR, legL, legR, mTail);
    mGroup.scale.setScalar(2.15);
    scene.add(mGroup);
    monkeys.push({ group: mGroup, curve: branchCurve, armL, armR, legL, legR, tail: mTail, phase: idx * 2.1 });
  });

  /* ── 3. DESERT: walking lizard + drifting sand particles ── */
  const lizGroup = new THREE.Group();
  const lizMat = new THREE.MeshLambertMaterial({ color: 0x65a30d });
  const lizBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 1.7), lizMat); lizBody.position.y = 0.32;
  const lizHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.6), lizMat); lizHead.position.set(0, 0.38, 1.05);
  const lizTail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.5, 5), lizMat); lizTail.rotation.x = -Math.PI / 2; lizTail.position.set(0, 0.3, -1.5);
  lizGroup.add(lizBody, lizHead, lizTail);
  lizGroup.scale.setScalar(1.2);
  scene.add(lizGroup);

  const sandGeo = new THREE.BoxGeometry(0.45, 0.14, 0.45);
  const sandMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.65 });
  for (let i = 0; i < 24; i++) {
    const sp = new THREE.Mesh(sandGeo, sandMat);
    const sx = srng(-45, 45), sz = srng(-95, 5);
    sp.position.set(sx, heightAt(sx, sz) + 0.6, sz);
    scene.add(sp);
    sandParticles.push({ mesh: sp, z: sz, phase: i * 0.9 });
  }

  /* ── 4. MOUNTAINS: goats, soaring birds & perched Dragon ── */
  const goat1 = makeQuadruped(0xf8fafc, 0xe2e8f0, 1.1, true, false);
  walkers.push({ ...goat1, cx: -20, cz: 38, rx: 6, rz: 5, speed: 0.38, phase: 1.2, lookAround: true });

  const birdWingGeo = new THREE.BoxGeometry(1.1, 0.08, 0.38);
  const birdBodyGeo = new THREE.ConeGeometry(0.22, 0.9, 5);
  const birdMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const birdWhite = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const bMat = i < 4 ? birdMat : birdWhite;
    const body = new THREE.Mesh(birdBodyGeo, bMat); body.rotation.x = Math.PI / 2;
    const wL = new THREE.Mesh(birdWingGeo, bMat); wL.position.x = -0.55;
    const wR = new THREE.Mesh(birdWingGeo, bMat); wR.position.x = 0.55;
    g.add(body, wL, wR);
    scene.add(g);
    const inForest = i < 4;
    birds.push({
      group: g, wL, wR,
      cx: inForest ? srng(-25, 25) : 0,
      cz: inForest ? srng(-190, -115) : srng(25, 105),
      cy: inForest ? 10.5 : 16.5,
      radius: inForest ? srng(10, 18) : srng(18, 30),
      speed: srng(0.45, 0.75), phase: i * 1.1,
    });
  }

  const dragon = new THREE.Group();
  const dMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
  const dBelly = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
  const dWingMat = new THREE.MeshLambertMaterial({ color: 0xef4444, side: THREE.DoubleSide });
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 4.0), dMat); dBody.position.y = 1.6; dragon.add(dBody);
  const dNeck = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.8, 1.0), dMat); dNeck.position.set(0, 2.7, 2.0); dNeck.rotation.x = 0.35; dragon.add(dNeck);
  const dHead = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.7), dBelly); dHead.position.set(0, 3.6, 2.7); dragon.add(dHead);
  const dTail = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.8, 6), dMat); dTail.rotation.x = -Math.PI / 2.3; dTail.position.set(0, 1.3, -3.2); dragon.add(dTail);
  const dWingGeo = new THREE.BoxGeometry(4.4, 0.14, 2.2);
  const dWingLPivot = new THREE.Group(); dWingLPivot.position.set(-1.1, 2.3, 0.2);
  const dWingL = new THREE.Mesh(dWingGeo, dWingMat); dWingL.position.x = -2.2; dWingLPivot.add(dWingL); dragon.add(dWingLPivot);
  const dWingRPivot = new THREE.Group(); dWingRPivot.position.set(1.1, 2.3, 0.2);
  const dWingR = new THREE.Mesh(dWingGeo, dWingMat); dWingR.position.x = 2.2; dWingRPivot.add(dWingR); dragon.add(dWingRPivot);
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0 });
  const firePuff = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.4, 7), fireMat);
  firePuff.rotation.x = Math.PI / 2; firePuff.position.set(0, 3.5, 4.9); dragon.add(firePuff);
  const dragZ = 72, dragX = roadXAt(dragZ) + 16;
  dragon.scale.setScalar(1.25);
  dragon.position.set(dragX, heightAt(dragX, dragZ) + 1.5, dragZ);
  dragon.rotation.y = -1.1;
  scene.add(dragon);

  /* ── 5. OCEAN & UNDERWATER: fish schools, octopus, shark & bubbles ── */
  const fGeo = new THREE.ConeGeometry(0.36, 1.1, 6);
  const fMat = new THREE.MeshLambertMaterial({ color: 0xfb923c });
  for (let s = 0; s < 2; s++) {
    const members = [];
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(fGeo, fMat);
      scene.add(m);
      members.push({ mesh: m, offset: k * 0.45 });
    }
    fishSchools.push({ members, cx: s === 0 ? -18 : 20, cz: s === 0 ? 158 : 186, rx: 9, rz: 6, speed: 0.7 + s * 0.2 });
  }

  const octo = new THREE.Group();
  const octoMat = new THREE.MeshLambertMaterial({ color: 0xa855f7 });
  const octoHead = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 8), octoMat); octoHead.position.y = 1.0; octo.add(octoHead);
  let waveTentacle = null;
  const tentGeo = new THREE.CylinderGeometry(0.18, 0.1, 1.9, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pivot = new THREE.Group(); pivot.position.set(Math.cos(a) * 0.9, 0.3, Math.sin(a) * 0.9);
    const tMesh = new THREE.Mesh(tentGeo, octoMat); tMesh.position.y = -0.7; pivot.add(tMesh); octo.add(pivot);
    if (i === 0) waveTentacle = pivot;
  }
  octo.position.set(roadXAt(174) - 18, WATER_Y - 1.8, 174);
  scene.add(octo);

  const shark = new THREE.Group();
  const sharkMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const sharkBody = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.6, 7), sharkMat); sharkBody.rotation.x = Math.PI / 2;
  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.5, 4), sharkMat); sharkFin.position.set(0, 1.0, -0.2); sharkFin.rotation.x = -0.35;
  const sharkTail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.3, 1.0), sharkMat); sharkTail.position.set(0, 0.2, -2.5);
  shark.add(sharkBody, sharkFin, sharkTail);
  shark.scale.setScalar(1.25);
  scene.add(shark);

  const bubGeo = new THREE.SphereGeometry(0.26, 6, 5);
  const bubMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 });
  for (let i = 0; i < 18; i++) {
    const b = new THREE.Mesh(bubGeo, bubMat);
    const bx = srng(-32, 32), bz = srng(145, 202);
    b.position.set(bx, WATER_Y - 2.0 + srng(0, 2), bz);
    scene.add(b);
    bubbles.push({ mesh: b, baseX: bx, baseZ: bz, phase: i * 0.6 });
  }

  /* ── 6. PATH-RESTRICTED EXPLORER CHARACTER (DRIVEN BY LEARNING PROGRESSION) ── */
  const explorer = new THREE.Group();
  const expShirt = new THREE.MeshLambertMaterial({ color: 0x2563eb });
  const expPants = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const expSkin  = new THREE.MeshLambertMaterial({ color: 0xfdba74 });
  const expHat   = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.65), expShirt); torso.position.y = 1.45; torso.castShadow = true;
  const head  = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 0.78), expSkin); head.position.y = 2.52; head.castShadow = true;
  const hat   = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 0.35, 8), expHat); hat.position.y = 3.0;
  const legGeo = new THREE.BoxGeometry(0.36, 0.9, 0.36);
  const legL = new THREE.Mesh(legGeo, expPants); legL.position.set(-0.26, 0.45, 0);
  const legR = new THREE.Mesh(legGeo, expPants); legR.position.set(0.26, 0.45, 0);
  const armGeo = new THREE.BoxGeometry(0.28, 0.85, 0.28);
  const armL = new THREE.Mesh(armGeo, expShirt); armL.position.set(-0.68, 1.4, 0);
  const armR = new THREE.Mesh(armGeo, expShirt); armR.position.set(0.68, 1.4, 0);
  const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  hitSphere.position.y = 1.5;
  explorer.add(torso, head, hat, legL, legR, armL, armR, hitSphere);
  explorer.scale.setScalar(0.88);

  const startZ = cpPositions[0] ? cpPositions[0].z + 3.2 : ROUTE_Z_MIN + 3.2;
  explorer.position.set(roadXAt(startZ), roadElevationAt(startZ) + 0.22, startZ);
  scene.add(explorer);

  const expState = {
    currentZ: startZ,
    targetZ: startZ,
    currentLat: 0,
    targetLat: 0,
    maxReachableIdx: 0,
    walkCycle: 0,
  };
  function maxAllowedZ() {
    const cp = cpPositions[expState.maxReachableIdx];
    return cp ? cp.z : ROUTE_Z_MIN;
  }
  function setProgressionLimit(maxIdx, snap = false) {
    expState.maxReachableIdx = clamp(maxIdx, 0, Math.max(0, cpPositions.length - 1));
    const cp = cpPositions[expState.maxReachableIdx];
    if (!cp) return;
    const offset = expState.maxReachableIdx === 0 ? 3.2 : expState.maxReachableIdx === cpPositions.length - 1 ? -3.4 : 0;
    const destZ = clamp(cp.z + offset, ROUTE_Z_MIN, maxAllowedZ() + (expState.maxReachableIdx === 0 ? 3.2 : 0));
    expState.targetZ = destZ;
    expState.targetLat = 0;
    if (snap) {
      expState.currentZ = destZ;
      expState.currentLat = 0;
      explorer.position.set(roadXAt(destZ), roadElevationAt(destZ) + 0.22, destZ);
    }
  }
  function setExplorerTarget(idx) {
    const safeIdx = clamp(idx, 0, expState.maxReachableIdx);
    const cp = cpPositions[safeIdx];
    if (!cp) return;
    const offset = safeIdx === 0 ? 3.2 : safeIdx === cpPositions.length - 1 ? -3.4 : 0;
    expState.targetZ = clamp(cp.z + offset, ROUTE_Z_MIN, maxAllowedZ() + (expState.maxReachableIdx === 0 ? 3.2 : 0));
    expState.targetLat = 0;
  }
  function moveExplorerAlongPath(z, lat) {
    const ceilingZ = maxAllowedZ() + (expState.maxReachableIdx === 0 ? 3.2 : 0);
    expState.targetZ = clamp(z, ROUTE_Z_MIN, ceilingZ);
    expState.targetLat = clamp(lat, -PATH_CORRIDOR_HALF_W, PATH_CORRIDOR_HALF_W);
  }
  function nudgeExplorerAlongPath(dz, dLat) {
    moveExplorerAlongPath(expState.targetZ + dz, expState.targetLat + dLat);
  }

  return {
    walkers, butterflies, birds, fishSchools, bubbles, sandParticles, snakes, monkeys,
    dragon: { group: dragon, wL: dWingLPivot, wR: dWingRPivot, firePuff },
    octopus: { group: octo, waveTentacle },
    shark: { group: shark, tail: sharkTail },
    lizard: { group: lizGroup, tail: lizTail },
    explorer: { group: explorer, hitSphere, legL, legR, armL, armR, state: expState },
    waterMesh, sceneryRefs, setExplorerTarget, setProgressionLimit, moveExplorerAlongPath, nudgeExplorerAlongPath,
  };
}

function animateLivingWorld(living, t, dt) {
  if (!living) return;

  const { swayFlowers, swayTrees } = living.sceneryRefs || {};
  if (swayFlowers) {
    for (let i = 0; i < swayFlowers.length; i++) {
      const f = swayFlowers[i];
      f.mesh.rotation.z = f.baseZ + Math.sin(t * 2.0 + f.phase) * 0.12;
    }
  }
  if (swayTrees) {
    for (let i = 0; i < swayTrees.length; i++) {
      const tr = swayTrees[i];
      tr.mesh.rotation.z = Math.sin(t * 1.1 + tr.phase) * 0.032;
    }
  }

  living.walkers.forEach(w => {
    const ang = t * w.speed + w.phase;
    const x = w.cx + Math.cos(ang) * w.rx;
    const z = w.cz + Math.sin(ang) * w.rz;
    const nx = w.cx + Math.cos(ang + 0.05) * w.rx;
    const nz = w.cz + Math.sin(ang + 0.05) * w.rz;
    w.group.position.set(x, heightAt(x, z), z);
    w.group.rotation.y = Math.atan2(nx - x, nz - z);
    const stride = Math.sin(t * 5.0 + w.phase) * 0.4;
    w.legs[0].rotation.x = stride; w.legs[3].rotation.x = stride;
    w.legs[1].rotation.x = -stride; w.legs[2].rotation.x = -stride;
    if (w.lookAround) w.head.rotation.y = Math.sin(t * 1.4 + w.phase) * 0.45;
  });

  living.butterflies.forEach(b => {
    const a = t * 1.2 + b.phase;
    const x = b.cx + Math.sin(a) * 4.5, z = b.cz + Math.cos(a * 0.7) * 3.5;
    b.group.position.set(x, heightAt(x, z) + 2.2 + Math.sin(t * 3 + b.phase) * 0.5, z);
    b.group.rotation.y = Math.cos(a) * 0.8;
    const flap = Math.sin(t * 12 + b.phase) * 0.7;
    b.wL.rotation.z = flap; b.wR.rotation.z = -flap;
  });

  living.snakes.forEach(s => {
    s.head.position.y = 0.55 + Math.sin(t * 2.4 + s.phase) * 0.14;
    s.head.rotation.y = Math.sin(t * 1.8 + s.phase) * 0.35;
    s.head.rotation.z = Math.sin(t * 2.4 + s.phase) * 0.1;
    if (s.coil) s.coil.rotation.x = Math.sin(t * 1.5 + s.phase) * 0.06;
  });

  living.monkeys.forEach(m => {
    // Continuous branch-to-branch traversal with natural swing & grip/release cycle
    const u = 0.5 + 0.45 * Math.sin(t * 0.58 + m.phase);
    const vel = Math.cos(t * 0.58 + m.phase);
    const dir = vel >= 0 ? 1 : -1;
    const pt = m.curve.getPointAt(u);
    const tan = m.curve.getTangentAt(u);
    m.group.position.copy(pt);
    m.group.rotation.y = Math.atan2(tan.x * dir, tan.z * dir);
    // Subtle forward lean along branch slope
    m.group.rotation.x = clamp(-tan.y * dir * 0.35, -0.35, 0.35);

    const gripPhase = t * 6.5 + m.phase;
    const reachL = Math.sin(gripPhase);
    const reachR = -reachL;
    // Arms reach overhead (-2.4 rad) to grip branch and pull back smoothly
    m.armL.rotation.x = -1.65 + reachL * 0.85;
    m.armR.rotation.x = -1.65 + reachR * 0.85;
    // Legs tuck & kick in coordination with arm swing
    m.legL.rotation.x = reachR * 0.65 - 0.25;
    m.legR.rotation.x = reachL * 0.65 - 0.25;
    m.tail.rotation.z = Math.sin(t * 3.8 + m.phase) * 0.32;
  });

  living.birds.forEach(b => {
    const a = t * b.speed + b.phase;
    const x = b.cx + Math.cos(a) * b.radius, z = b.cz + Math.sin(a) * (b.radius * 0.65);
    b.group.position.set(x, b.cy + Math.sin(t * 1.8 + b.phase) * 0.9, z);
    b.group.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    const flap = Math.sin(t * 8.5 + b.phase) * 0.55;
    b.wL.rotation.z = flap; b.wR.rotation.z = -flap;
  });

  if (living.dragon) {
    const flap = Math.sin(t * 2.8) * 0.48;
    living.dragon.wL.rotation.z = flap; living.dragon.wR.rotation.z = -flap;
    const fireCycle = (t % 5.0) / 5.0;
    if (fireCycle > 0.72) {
      const p = Math.sin(((fireCycle - 0.72) / 0.28) * Math.PI);
      living.dragon.firePuff.material.opacity = p * 0.85;
      living.dragon.firePuff.scale.setScalar(0.6 + p * 0.9);
    } else {
      living.dragon.firePuff.material.opacity = 0;
    }
  }

  if (living.waterMesh) {
    living.waterMesh.position.y = WATER_Y + Math.sin(t * 1.6) * 0.08;
    if (living.waterMesh.material.map) {
      living.waterMesh.material.map.offset.x = (t * 0.04) % 1;
      living.waterMesh.material.map.offset.y = Math.sin(t * 0.5) * 0.04;
    }
  }
  living.fishSchools.forEach(school => {
    school.members.forEach(m => {
      const a = t * school.speed + m.offset;
      const x = school.cx + Math.cos(a) * school.rx, z = school.cz + Math.sin(a) * school.rz;
      const nx = school.cx + Math.cos(a + 0.08) * school.rx, nz = school.cz + Math.sin(a + 0.08) * school.rz;
      m.mesh.position.set(x, WATER_Y - 0.9 + Math.sin(t * 3 + m.offset) * 0.2, z);
      m.mesh.rotation.y = Math.atan2(nx - x, nz - z);
      m.mesh.rotation.x = Math.PI / 2;
    });
  });

  if (living.octopus) {
    const cycle = (t % 6.0) / 6.0;
    const rise = Math.sin(cycle * Math.PI);
    living.octopus.group.position.y = WATER_Y - 2.1 + rise * 2.5;
    if (living.octopus.waveTentacle) {
      living.octopus.waveTentacle.rotation.z = rise > 0.5 ? Math.sin(t * 7.0) * 0.8 + 0.9 : 0;
    }
  }

  if (living.shark) {
    const a = t * 0.45;
    const sx = Math.cos(a) * 28, sz = 172 + Math.sin(a) * 14;
    const nsx = Math.cos(a + 0.06) * 28, nsz = 172 + Math.sin(a + 0.06) * 14;
    living.shark.group.position.set(sx, WATER_Y - 0.35, sz);
    living.shark.group.rotation.y = Math.atan2(nsx - sx, nsz - sz);
    living.shark.tail.rotation.y = Math.sin(t * 7.5) * 0.4;
  }

  living.bubbles.forEach(b => {
    const yOff = ((t * 1.1 + b.phase) % 2.2);
    b.mesh.position.set(b.baseX + Math.sin(t * 2 + b.phase) * 0.3, WATER_Y - 2.0 + yOff, b.baseZ);
  });

  if (living.lizard) {
    const a = t * 0.55;
    const lx = roadXAt(-52) + 14 + Math.cos(a) * 6, lz = -52 + Math.sin(a) * 5;
    const nlx = roadXAt(-52) + 14 + Math.cos(a + 0.05) * 6, nlz = -52 + Math.sin(a + 0.05) * 5;
    living.lizard.group.position.set(lx, heightAt(lx, lz) + 0.1, lz);
    living.lizard.group.rotation.y = Math.atan2(nlx - lx, nlz - lz);
    living.lizard.tail.rotation.y = Math.sin(t * 8) * 0.35;
  }
  living.sandParticles.forEach(sp => {
    const x = ((t * 4.5 + sp.phase * 12) % 90) - 45;
    sp.mesh.position.set(x, heightAt(x, sp.z) + 0.55, sp.z);
  });

  if (living.explorer) {
    const { group, legL, legR, armL, armR, state } = living.explorer;
    const diffZ = state.targetZ - state.currentZ;
    const diffLat = state.targetLat - state.currentLat;
    const dist = Math.hypot(diffZ, diffLat);
    if (dist > 0.16) {
      const prevX = roadXAt(state.currentZ) + state.currentLat;
      const prevZ = state.currentZ;
      const stepZ = Math.abs(diffZ) > 0.08 ? Math.sign(diffZ) * Math.min(Math.abs(diffZ), dt * 32) : diffZ;
      const stepLat = Math.abs(diffLat) > 0.05 ? Math.sign(diffLat) * Math.min(Math.abs(diffLat), dt * 12) : diffLat;
      state.currentZ += stepZ;
      state.currentLat = clamp(state.currentLat + stepLat, -PATH_CORRIDOR_HALF_W, PATH_CORRIDOR_HALF_W);
      const nextX = roadXAt(state.currentZ) + state.currentLat;
      state.walkCycle += dt * 11;
      group.position.set(nextX, roadElevationAt(state.currentZ) + 0.22, state.currentZ);
      const dx = nextX - prevX, dz = state.currentZ - prevZ;
      if (Math.hypot(dx, dz) > 0.005) group.rotation.y = Math.atan2(dx, dz);
      const swing = Math.sin(state.walkCycle) * 0.65;
      legL.rotation.x = swing; legR.rotation.x = -swing;
      armL.rotation.x = -swing; armR.rotation.x = swing;
    } else {
      legL.rotation.x = 0; legR.rotation.x = 0;
      armL.rotation.x = Math.sin(t * 2) * 0.06;
      armR.rotation.x = -Math.sin(t * 2) * 0.06;
    }
  }
}

/* ─── Lightweight glTF 2.0 (.glb) Loader for Blender-Authored Environment Props ─── */
function loadBlenderWorldProps(scene, cpPositions) {
  if (typeof fetch !== 'function' || typeof DataView !== 'function' || typeof THREE.BufferGeometry !== 'function') return;
  fetch('/assets/3d/dsa-world-props.glb')
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((buf) => {
      if (!buf || buf.byteLength < 20) return;
      const view = new DataView(buf);
      if (view.getUint32(0, true) !== 0x46546c67) return; // 'glTF'
      const jsonLen = view.getUint32(12, true);
      const jsonStr = new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen));
      const gltf = JSON.parse(jsonStr);
      const binOffset = 20 + jsonLen;
      const binLen = view.getUint32(binOffset, true);
      const binStart = binOffset + 8;
      if (binStart + binLen > buf.byteLength) return;

      const readAccessor = (accIdx) => {
        const acc = gltf.accessors[accIdx];
        const bv = gltf.bufferViews[acc.bufferView];
        const byteOff = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
        const compCount = acc.type === 'VEC3' ? 3 : acc.type === 'VEC2' ? 2 : acc.type === 'VEC4' ? 4 : 1;
        const len = acc.count * compCount;
        if (acc.componentType === 5126) return new Float32Array(buf, byteOff, len);
        if (acc.componentType === 5123) return new Uint16Array(buf, byteOff, len);
        if (acc.componentType === 5125) return new Uint32Array(buf, byteOff, len);
        return null;
      };

      const makeMat = (matIdx) => {
        const m = gltf.materials?.[matIdx];
        const pbr = m?.pbrMetallicRoughness || {};
        const bc = pbr.baseColorFactor || [0.7, 0.7, 0.7, 1];
        return new THREE.MeshStandardMaterial({
          color: new THREE.Color(bc[0], bc[1], bc[2]),
          roughness: pbr.roughnessFactor ?? 0.78,
          metalness: pbr.metallicFactor ?? 0.05
        });
      };

      const templates = new Map();
      for (const node of gltf.nodes || []) {
        if (node.mesh == null) continue;
        const meshDef = gltf.meshes[node.mesh];
        const grp = new THREE.Group();
        for (const prim of meshDef.primitives || []) {
          const geo = new THREE.BufferGeometry();
          const pos = prim.attributes?.POSITION != null ? readAccessor(prim.attributes.POSITION) : null;
          if (!pos) continue;
          geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          const norm = prim.attributes?.NORMAL != null ? readAccessor(prim.attributes.NORMAL) : null;
          if (norm) geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
          else geo.computeVertexNormals();
          if (prim.indices != null) {
            const idxArr = readAccessor(prim.indices);
            if (idxArr) geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
          }
          // Blender exports Z-up; convert cleanly to Three.js Y-up
          geo.rotateX(-Math.PI / 2);
          const mesh = new THREE.Mesh(geo, makeMat(prim.material));
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          grp.add(mesh);
        }
        templates.set(node.name, grp);
      }

      // Ground realistic Blender stone pedestals beneath all 23 checkpoints
      const pedTpl = templates.get('Prop_StonePedestal');
      if (pedTpl && Array.isArray(cpPositions)) {
        cpPositions.forEach((cp) => {
          const ped = pedTpl.clone();
          ped.position.set(cp.x, cp.y - 0.55, cp.z);
          ped.scale.setScalar(1.35);
          scene.add(ped);
        });
      }

      // Scatter Blender-authored trees, boulders, and cacti along the 6 biomes
      const pineTpl = templates.get('Prop_PineTree');
      const oakTpl = templates.get('Prop_OakTree');
      const rockTpl = templates.get('Prop_RockCluster');
      const cacTpl = templates.get('Prop_DesertCactus');
      for (let i = 0; i < 36; i++) {
        const z = -265 + i * 15.2;
        const side = i % 2 === 0 ? 1 : -1;
        const x = roadXAt(z) + side * (11 + (i % 4) * 3.5);
        const y = heightAt(x, z) - 0.15;
        let tpl = pineTpl;
        if (z < -200) tpl = i % 3 === 0 ? oakTpl : pineTpl;
        else if (z >= -100 && z < 10) tpl = i % 2 === 0 ? cacTpl : rockTpl;
        else if (z >= 10 && z < 120) tpl = i % 3 === 0 ? rockTpl : pineTpl;
        if (!tpl) continue;
        const inst = tpl.clone();
        inst.position.set(x, y, z);
        inst.rotation.y = (i * 1.17) % (Math.PI * 2);
        inst.scale.setScalar(0.95 + (i % 3) * 0.22);
        scene.add(inst);
      }
    })
    .catch(() => {});
}

/* ─── Static fallback for no-WebGL ─── */
function renderFallback(container, topics) {
  container.innerHTML = `
    <div style="padding:20px 12px;color:#1e1b4b;font-size:13px;background:#f0f4ff;border-radius:8px;">
      <p style="margin:0 0 10px;font-weight:800;color:#7c3a00;font-size:15px;">DSA Master Roadmap · 23 Levels</p>
      <p style="margin:0 0 14px;color:#6b6898;font-size:11px;">WebGL is unavailable — static list fallback.</p>
      ${topics.map((t, i) => `<div style="padding:5px 0;border-bottom:1px solid #d0d0f0;display:flex;gap:10px;align-items:center;">
        <span style="color:#f59e0b;font-weight:800;font-size:14px;min-width:26px;">${String(i + 1).padStart(2, '0')}</span>
        <span style="color:#1e1b4b;">${t.title ?? t.id}</span>
      </div>`).join('')}
    </div>`;
}
