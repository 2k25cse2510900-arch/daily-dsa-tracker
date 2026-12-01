import React, { Suspense, useRef, useEffect, useState, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLBCharacter } from './CharacterViewer';
import { CHARACTERS } from '../../data/characters';
import { getCatalogItemById } from '../../data/wardrobe';

class CanvasErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error) {
    this.props.onError?.(error);
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/**
 * Resolves a full characterData object from the authenticated member appearance profile.
 */
export function resolveCharacterDataFromAppearance(appearance) {
  const charId = appearance?.equippedCharacterId || appearance?.selectedCharacterId || 'buster-blitz';
  const base = CHARACTERS.find((c) => c.id === charId) || CHARACTERS[0];
  const charColors = appearance?.customColors?.[charId] || {};
  const equippedSlots = appearance?.equippedCosmetics?.[charId] || {};
  const outfitId = appearance?.equippedOutfits?.[charId] || 'outfit-default';

  const headItem = equippedSlots.head ? getCatalogItemById(equippedSlots.head) : null;
  const faceItem = equippedSlots.face ? getCatalogItemById(equippedSlots.face) : null;
  const upperItem = equippedSlots.upperBody ? getCatalogItemById(equippedSlots.upperBody) : null;
  const lowerItem = equippedSlots.lowerBody ? getCatalogItemById(equippedSlots.lowerBody) : null;
  const footwearItem = equippedSlots.footwear ? getCatalogItemById(equippedSlots.footwear) : null;
  const backItem = equippedSlots.backAccessory ? getCatalogItemById(equippedSlots.backAccessory) : null;
  const effectItem = equippedSlots.effect ? getCatalogItemById(equippedSlots.effect) : null;

  // Outfit defaults if slot is not explicitly set
  let headAccessory = headItem ? headItem.attachmentType : 'none';
  let upperBodyAccessory = upperItem ? upperItem.attachmentType : 'none';
  let backAccessory = backItem ? backItem.attachmentType : 'none';

  if (!headItem) {
    if (outfitId === 'outfit-royal') headAccessory = 'crown';
    else if (base.defaultEquipment?.head) {
      headAccessory = getCatalogItemById(base.defaultEquipment.head)?.attachmentType || 'none';
    }
  }
  if (!upperItem) {
    if (outfitId === 'outfit-warrior') upperBodyAccessory = 'armorPlate';
  }
  if (!backItem) {
    if (outfitId === 'outfit-royal') backAccessory = 'cape';
  }

  return {
    ...base,
    colors: {
      ...base.colors,
      baseColor: charColors.baseColor || base.colors.baseColor,
      accentColor: charColors.accentColor || base.colors.accentColor,
      secondaryColor: charColors.secondaryColor || base.colors.secondaryColor,
      podiumGlow: charColors.glowColor || base.colors.podiumGlow,
      visorColor: faceItem?.glowColor || charColors.glowColor || base.colors.visorColor,
    },
    accessories: {
      headAccessory,
      faceAccessory: faceItem ? faceItem.attachmentType : 'none',
      upperBodyAccessory,
      lowerBodyAccessory: lowerItem ? lowerItem.attachmentType : 'none',
      footwearAccessory: footwearItem ? footwearItem.attachmentType : 'none',
      backAccessory,
      effectType: effectItem ? effectItem.attachmentType : 'none',
    },
    vehicle: null,
    vehicleUpgrade: null,
    isDrivingMode: false,
  };
}

/**
 * AvatarScene for the compact sidebar/card preview (default mode).
 * Camera looks at the upper torso; autoRotate is opt-in.
 */
function AvatarScene({ characterData, onReady, isHovered, autoRotate = false }) {
  const modelRef = useRef();
  const { camera } = useThree();

  useEffect(() => {
    camera.lookAt(0, 0.42, 0);
  }, [camera]);

  useFrame((_, delta) => {
    // Dashboard profile preview stands still; only rotate if autoRotate is explicitly enabled
    if (autoRotate && modelRef.current) {
      const speed = isHovered ? 1.6 : 0.65;
      modelRef.current.rotation.y += delta * speed;
    }
  });

  return (
    <>
      <ambientLight intensity={1.15} color="#ffffff" />
      <directionalLight position={[2.5, 4.0, 3.5]} intensity={1.5} color="#ffffff" />
      <directionalLight position={[-2.5, 2.5, -2.5]} intensity={0.65} color="#cbd5e1" />
      <directionalLight position={[0, -2.0, 2.0]} intensity={0.4} color="#94a3b8" />
      <pointLight position={[0, 1.2, 1.8]} intensity={0.45} color="#a855f7" distance={4} />

      <group ref={modelRef} position={[0, 0, 0]}>
        <GLBCharacter characterData={characterData} onReady={onReady} />
      </group>
    </>
  );
}

/**
 * AvatarSceneFullBody for the profile-page preview.
 * Camera is pulled back to show the full character from head to feet.
 * No rotation, no orbit controls — purely a static front-facing showcase.
 */
function AvatarSceneFullBody({ characterData, onReady }) {
  const { camera, size: viewportSize } = useThree();
  const groupRef = useRef();
  const frameAttemptsRef = useRef(0);
  const [platformPos, setPlatformPos] = useState({ x: 0, y: -1.01, z: 0, radius: 0.65 });

  const handleModelReady = () => {
    frameAttemptsRef.current = 0;
    onReady?.();
  };

  useEffect(() => {
    frameAttemptsRef.current = 0;
  }, [viewportSize.width, viewportSize.height, characterData?.id]);

  // Priority 1 ensures framing runs AFTER GLBCharacter's useFrame (priority 0) updates animation/bones.
  useFrame(() => {
    const root = groupRef.current;
    if (!root || frameAttemptsRef.current >= 15) return;
    root.updateWorldMatrix(true, true);

    const box = new THREE.Box3();
    const tempV = new THREE.Vector3();
    root.traverse((child) => {
      if (!child.isMesh || child.isPoints || !child.geometry?.attributes?.position) return;
      const posAttr = child.geometry.attributes.position;
      const count = posAttr.count;
      const step = Math.max(1, Math.floor(count / 1200));
      if (child.isSkinnedMesh && child.skeleton) {
        child.skeleton.update();
        for (let i = 0; i < count; i += step) {
          child.getVertexPosition(i, tempV);
          tempV.applyMatrix4(child.matrixWorld);
          box.expandByPoint(tempV);
        }
      } else {
        for (let i = 0; i < count; i += step) {
          tempV.fromBufferAttribute(posAttr, i).applyMatrix4(child.matrixWorld);
          box.expandByPoint(tempV);
        }
      }
    });
    if (box.isEmpty()) return;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    if (size.y < 0.2) return;

    const vFov = THREE.MathUtils.degToRad(camera.fov || 34);
    const aspect = (viewportSize.width && viewportSize.height)
      ? (viewportSize.width / viewportSize.height)
      : (camera.aspect || 0.72);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const distV = (size.y * 0.5) / Math.tan(vFov / 2);
    const distH = (size.x * 0.5) / Math.tan(hFov / 2);
    // 1.15 padding -> character occupies ~87% of panel height, centered head-to-feet
    const distance = Math.max(distV, distH) * 1.15 + size.z * 0.5;

    camera.aspect = aspect;
    camera.position.set(center.x, center.y, center.z + distance);
    camera.lookAt(center.x, center.y, center.z);
    camera.near = Math.max(0.05, distance * 0.05);
    camera.far = Math.max(50, distance * 10);
    camera.updateProjectionMatrix();

    if (frameAttemptsRef.current === 0 || frameAttemptsRef.current === 14) {
      setPlatformPos({
        x: center.x,
        y: box.min.y - 0.01,
        z: center.z,
        radius: Math.max(0.45, Math.min(0.75, Math.max(size.x, size.z) * 0.45))
      });
    }
    frameAttemptsRef.current += 1;
  }, 1);

  return (
    <>
      <ambientLight intensity={1.25} color="#fffaf0" />
      <directionalLight position={[2.5, 5.0, 3.5]} intensity={1.65} color="#ffffff" />
      <directionalLight position={[-2.5, 3.0, -2.5]} intensity={0.75} color="#ffd978" />
      <directionalLight position={[0, -1.5, 2.5]} intensity={0.4} color="#ff7a24" />
      <pointLight position={[0, 1.6, 2.0]} intensity={0.45} color="#ffc247" distance={5} />

      <group ref={groupRef} position={[0, 0, 0]}>
        <GLBCharacter characterData={characterData} onReady={handleModelReady} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[platformPos.x, platformPos.y, platformPos.z]}>
        <circleGeometry args={[platformPos.radius, 48]} />
        <meshBasicMaterial color="#ff7a24" transparent opacity={0.22} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[platformPos.x, platformPos.y - 0.002, platformPos.z]}>
        <ringGeometry args={[platformPos.radius * 0.88, platformPos.radius, 48]} />
        <meshBasicMaterial color="#ffd978" transparent opacity={0.45} />
      </mesh>
    </>
  );
}

export default function CharacterAvatar({
  appearance = null,
  autoRotate = false,
  profilePreview = false,
  onReady = null,
  onError = null,
}) {
  const [characterData, setCharacterData] = useState(() => resolveCharacterDataFromAppearance(appearance));
  const [hasError, setHasError] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (appearance) {
      setCharacterData(resolveCharacterDataFromAppearance(appearance));
      return;
    }

    if (profilePreview) {
      // In profile preview mode, never fall back to fetching the viewer's personal appearance.
      setCharacterData(resolveCharacterDataFromAppearance(null));
      return;
    }

    let active = true;
    fetch('/api/characterverse/me', { credentials: 'same-origin' })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load character appearance.');
        return res.json();
      })
      .then((profile) => {
        if (active && profile?.appearance) {
          setCharacterData(resolveCharacterDataFromAppearance(profile.appearance));
        }
      })
      .catch(() => {
        // Fall back gracefully to starter Buster Blitz if endpoint cannot be reached
        if (active) {
          setCharacterData(resolveCharacterDataFromAppearance(null));
        }
      });

    return () => {
      active = false;
    };
  }, [appearance, profilePreview]);

  if (hasError || !characterData) {
    return null;
  }

  // ── Profile-preview mode: full body, transparent, no controls, no pointer events ──
  if (profilePreview) {
    return (
      <div
        className="character-avatar-3d-root relative w-full h-full select-none"
        style={{ width: '100%', height: '100%', position: 'relative', pointerEvents: 'none', userSelect: 'none' }}
        aria-hidden="true"
      >
        <CanvasErrorBoundary onError={onError}>
          <Suspense fallback={null}>
            <Canvas
              camera={{ position: [0, 0.85, 4.35], fov: 34 }}
              gl={{
                antialias: true,
                alpha: true,
                powerPreference: 'high-performance',
              }}
              style={{ width: '100%', height: '100%', background: 'transparent' }}
              onCreated={({ gl }) => {
                gl.setClearColor(0x000000, 0);
              }}
            >
              <AvatarSceneFullBody characterData={characterData} onReady={onReady} />
            </Canvas>
          </Suspense>
        </CanvasErrorBoundary>
      </div>
    );
  }

  // ── Standard compact-avatar mode (sidebar / card) ──
  return (
    <div
      className="character-avatar-3d-root relative w-full h-full cursor-pointer select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title="Equipped 3D Character"
    >
      <CanvasErrorBoundary onError={onError}>
        <Suspense fallback={null}>
          <Canvas
            camera={{ position: [0, 0.45, 2.05], fov: 36 }}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'high-performance',
            }}
            style={{ width: '100%', height: '100%', background: 'transparent' }}
            onCreated={({ gl }) => {
              gl.setClearColor(0x000000, 0);
            }}
          >
            <AvatarScene
              characterData={characterData}
              onReady={onReady}
              isHovered={isHovered}
              autoRotate={autoRotate}
            />
          </Canvas>
        </Suspense>
      </CanvasErrorBoundary>
    </div>
  );
}
