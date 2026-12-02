import React, { useMemo, useState, useEffect } from 'react';
import { useStudio } from '../context/StudioContext';
import TopNav from './navigation/TopNav';
import LeftStudioPanel from './panels/LeftStudioPanel';
import RightDetailsPanel from './panels/RightDetailsPanel';
import CharacterViewer from './viewer/CharacterViewer';
import RaceArena from './arena/RaceArena';
import StudioControls from './panels/StudioControls';
import PlaceholderModal from './ui/PlaceholderModal';
import Toast from './ui/Toast';
import { SlidersHorizontal, X } from 'lucide-react';
import { getRarityConfig } from '../config/rarity';

const LIVE_ARENA_STATE = {
  targetMilestone: 700,
  baseline: 0,
  racers: [
    {
      id: "member_mvggb1nmx303va",
      memberId: "member_mvggb1nmx303va",
      name: "Krish (ADMIN)",
      username: "KrishChaddha106",
      laneIndex: 0,
      solved: 571,
      solvedCount: 571,
      solvedAvailable: true,
      stats: { total: 571, easy: 424, medium: 143, hard: 4 },
      character: { equippedCharacterId: "superman", selectedCharacterId: "superman", characterId: "superman", outfitId: "outfit-default", equippedVehicleId: "vehicle-rocket", vehicleUpgradeId: "rocket-warp", raceMode: "vehicle" },
      progress: 0.8157,
      rank: 1,
    },
    {
      id: "member_mvggbpb5y8e3h9",
      memberId: "member_mvggbpb5y8e3h9",
      name: "Kartik Kumar",
      username: "Kartik_kumar_29",
      laneIndex: 1,
      solved: 462,
      solvedCount: 462,
      solvedAvailable: true,
      stats: { total: 462, easy: 398, medium: 62, hard: 2 },
      character: {
        equippedCharacterId: "kartik-kumar",
        selectedCharacterId: "kartik-kumar",
        characterId: "kartik-kumar",
        outfitId: "outfit-default",
        equippedVehicleId: "vehicle-bike",
        vehicleUpgradeId: "bike-sparks",
      },
      progress: 0.66,
      rank: 2,
    },
    {
      id: "member_mvggcet3ogmjrn",
      memberId: "member_mvggcet3ogmjrn",
      name: "Tanmay Awasthi",
      username: "tanmayawasthi_code",
      laneIndex: 2,
      solved: 340,
      solvedCount: 340,
      solvedAvailable: true,
      stats: { total: 340, easy: 266, medium: 68, hard: 6 },
      character: {
        equippedCharacterId: "buster-blitz",
        selectedCharacterId: "buster-blitz",
        characterId: "buster-blitz",
        outfitId: "outfit-warrior",
        equippedVehicleId: "vehicle-car",
        vehicleUpgradeId: "car-coins",
      },
      progress: 0.4857,
      rank: 3,
    },
    {
      id: "member_mvggcs86gcby6t",
      memberId: "member_mvggcs86gcby6t",
      name: "Avantika Yadav",
      username: "avan_tika2776",
      laneIndex: 3,
      solved: 209,
      solvedCount: 209,
      solvedAvailable: true,
      stats: { total: 209, easy: 176, medium: 31, hard: 2 },
      character: {
        equippedCharacterId: "avantika-yadav",
        selectedCharacterId: "avantika-yadav",
        characterId: "avantika-yadav",
        outfitId: "outfit-default",
        equippedVehicleId: "vehicle-rocket",
        vehicleUpgradeId: "rocket-warp",
      },
      progress: 0.2986,
      rank: 4,
    },
    {
      id: "member_mvggeccjh94w6y",
      memberId: "member_mvggeccjh94w6y",
      name: "Deepanshu Sachan",
      username: "Deepanshu_Sachan",
      laneIndex: 7,
      solved: 92,
      solvedCount: 92,
      solvedAvailable: true,
      stats: { total: 92, easy: 66, medium: 25, hard: 1 },
      character: { equippedCharacterId: "buster-blitz", selectedCharacterId: "buster-blitz", characterId: "buster-blitz", outfitId: "outfit-default" },
      progress: 0.1314,
      rank: 5,
    },
    {
      id: "member_mvggd5du6db87b",
      memberId: "member_mvggd5du6db87b",
      name: "Kshitij Rajput",
      username: "1729kshitij",
      laneIndex: 4,
      solved: 84,
      solvedCount: 84,
      solvedAvailable: true,
      stats: { total: 84, easy: 60, medium: 24, hard: 0 },
      character: { equippedCharacterId: "buster-blitz", selectedCharacterId: "buster-blitz", characterId: "buster-blitz", outfitId: "outfit-default" },
      progress: 0.12,
      rank: 6,
    },
    {
      id: "member_mvggdgrdrgmkdf",
      memberId: "member_mvggdgrdrgmkdf",
      name: "Krishna Kumar Gaur",
      username: "KrishnaKumarGaur",
      laneIndex: 5,
      solved: 58,
      solvedCount: 58,
      solvedAvailable: true,
      stats: { total: 58, easy: 32, medium: 22, hard: 4 },
      character: { equippedCharacterId: "buster-blitz", selectedCharacterId: "buster-blitz", characterId: "buster-blitz", outfitId: "outfit-default" },
      progress: 0.0829,
      rank: 7,
    },
    {
      id: "member_mvggdw3xiz0d21",
      memberId: "member_mvggdw3xiz0d21",
      name: "Kanika Dwivedi",
      username: "Kanika_Dwii",
      laneIndex: 6,
      solved: 28,
      solvedCount: 28,
      solvedAvailable: true,
      stats: { total: 28, easy: 13, medium: 14, hard: 1 },
      character: { equippedCharacterId: "buster-blitz", selectedCharacterId: "buster-blitz", characterId: "buster-blitz", outfitId: "outfit-default" },
      progress: 0.04,
      rank: 8,
    },
  ]
};

/**
 * Fetches live arena state from /api/arena/live and polls every 20 s.
 * Falls back to LIVE_ARENA_STATE (demo data) if the API is unavailable.
 */
function useArenaLiveState(isEnabled) {
  const [arenaState, setArenaState] = useState(LIVE_ARENA_STATE);
  useEffect(() => {
    if (!isEnabled) return undefined;
    let cancelled = false;
    function doFetch() {
      fetch('/api/arena/live', { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (!cancelled && data?.racers) setArenaState(data); })
        .catch(() => {});
    }
    doFetch();
    const id = setInterval(doFetch, 20000);
    return () => { cancelled = true; clearInterval(id); };
  }, [isEnabled]);
  return arenaState;
}

/* ─── Coming Soon screen (for Shop / Inventory tabs) ─── */
function ComingSoonScreen({ tab }) {
  const { setActiveTab, branding } = useStudio();
  const navTab = branding.navigationTabs.find((t) => t.id === tab);

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 px-8 text-center bg-gradient-to-b from-[#141210] via-[#0D0C0B] to-[#1E1A16]">
      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-500/15 via-indigo-500/15 to-cyan-500/15 border border-[#332B24] flex items-center justify-center text-4xl shadow-md">
        🔒
      </div>
      <div>
        <h2 className="text-2xl sm:text-3xl font-black text-[#F4EFE7] mb-2 tracking-tight">
          {navTab?.label || 'Coming Soon'}
        </h2>
        <p className="text-sm text-[#B8AC9C] max-w-sm leading-relaxed">
          {navTab?.description || 'This feature is planned for a future phase.'}
        </p>
        {navTab?.badge && (
          <span className="inline-block text-xs font-bold bg-[#1E1A16] text-[#FF6A2A] border border-[#332B24] px-3 py-1 rounded-full mt-3 uppercase tracking-wider">
            {navTab.badge}
          </span>
        )}
      </div>
      <button
        onClick={() => setActiveTab('studio')}
        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6A2A] to-[#E05519] text-white text-sm font-bold hover:brightness-105 active:scale-95 transition-all shadow-md shadow-black/40"
      >
        ← Return to 3D Studio
      </button>
    </div>
  );
}

/* ─── 3D Viewer Background ─── */
function ViewerBackground({ character }) {
  const rarity = getRarityConfig(character?.rarity);
  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        background: `
          radial-gradient(ellipse 65% 55% at 50% 80%, ${rarity.accentHex}15 0%, transparent 65%),
          radial-gradient(ellipse 80% 60% at 50% 15%, rgba(255, 106, 42, 0.08) 0%, transparent 70%),
          radial-gradient(ellipse 90% 70% at 50% 95%, rgba(217, 155, 67, 0.10) 0%, transparent 75%),
          linear-gradient(180deg, #141210 0%, #1E1A16 55%, #1E1A16 100%)
        `,
      }}
    />
  );
}

/* ─── Studio View (center 3D panel) ─── */
function StudioView({ onPreviewReady, embedded = false }) {
  const { effectiveCharacter, isAutoRotating, cameraResetTrigger, equippedVehicleId, ownedVehicles } = useStudio();

  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isArenaMode = searchParams?.get('arena') === 'true';
  const arenaCamera = searchParams?.get('cam') || 'leader';
  const arenaFocusParam = searchParams?.get('focus') || null;
  const arenaFocusMemberId = useMemo(() => {
    if (!arenaFocusParam) return null;
    if (arenaFocusParam === 'superman') return 'member_mvggb1nmx303va';
    if (arenaFocusParam === 'bike') return 'member_mvggbpb5y8e3h9';
    if (arenaFocusParam === 'car') return 'member_mvggcet3ogmjrn';
    if (arenaFocusParam === 'rocket') return 'member_mvggcs86gcby6t';
    return arenaFocusParam;
  }, [arenaFocusParam]);

  const liveArenaState = useArenaLiveState(isArenaMode);

  if (isArenaMode) {
    return (
      <div className="flex flex-col flex-1 min-h-0 min-w-0 relative overflow-hidden bg-[#090d16]">
        <RaceArena
          arenaState={liveArenaState}
          cameraMode={arenaCamera}
          focusedMemberId={arenaFocusMemberId}
          myEquippedVehicleId={equippedVehicleId}
          myOwnedVehicles={ownedVehicles}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0 relative overflow-hidden">
      {/* Viewer Area */}
      <div className="flex-1 relative overflow-hidden min-h-0">
        {effectiveCharacter && <ViewerBackground character={effectiveCharacter} embedded={embedded} />}
        <div className="absolute inset-0">
          <CharacterViewer
            characterData={effectiveCharacter}
            autoRotate={isAutoRotating}
            resetTrigger={cameraResetTrigger}
            onReady={onPreviewReady}
          />
        </div>

        {/* Character name badge (bottom-left of viewer) */}
        {effectiveCharacter && (
          <div className="absolute bottom-4 left-4 pointer-events-none z-10">
            <div className="bg-[#161412]/95 backdrop-blur-xl border border-[#332B24] rounded-2xl p-3.5 shadow-lg shadow-purple-950/10">
              <span className="text-[10px] text-[#FF6A2A] font-extrabold uppercase tracking-widest block flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF6A2A] animate-ping inline-block" />
                Active 3D Customizer
              </span>
              <span className="text-base font-black text-[#F4EFE7] block leading-tight mt-0.5">
                {effectiveCharacter.name}
              </span>
              <span className="text-xs font-semibold text-[#B8AC9C] block mt-0.5">
                {effectiveCharacter.role}
              </span>
            </div>
          </div>
        )}

        {/* Framing & Controls Tip */}
        <div className="absolute top-4 right-4 pointer-events-none hidden sm:block z-10">
          <div className="bg-[#161412]/90 backdrop-blur-xl border border-[#332B24] rounded-xl px-3 py-1.5 text-right shadow-md">
            <p className="text-[10px] text-[#FF6A2A] font-bold">🖱 Left Click + Drag to Orbit</p>
            <p className="text-[10px] text-[#B8AC9C]">Scroll Wheel or Pinch to Zoom</p>
          </div>
        </div>
      </div>

      {/* Controls bar */}
      <StudioControls />
    </div>
  );
}

/* ─── Root Layout ─── */
export default function AppLayout({ embedded = false, onPreviewReady = null }) {
  const { activeTab } = useStudio();
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isArenaMode = searchParams?.get('arena') === 'true';
  const arenaCamera = searchParams?.get('cam') || 'leader';
  const arenaFocusParam = searchParams?.get('focus') || null;
  const arenaFocusMemberId = useMemo(() => {
    if (!arenaFocusParam) return null;
    if (arenaFocusParam === 'superman') return 'member_mvggb1nmx303va';
    if (arenaFocusParam === 'bike') return 'member_mvggbpb5y8e3h9';
    if (arenaFocusParam === 'car') return 'member_mvggcet3ogmjrn';
    if (arenaFocusParam === 'rocket') return 'member_mvggcs86gcby6t';
    return arenaFocusParam;
  }, [arenaFocusParam]);

  const liveArenaState = useArenaLiveState(isArenaMode);

  if (isArenaMode) {
    return (
      <div className="w-screen h-screen overflow-hidden bg-[#090d16] relative">
        <RaceArena
          arenaState={liveArenaState}
          cameraMode={arenaCamera}
          focusedMemberId={arenaFocusMemberId}
        />
      </div>
    );
  }

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  return (
    <div className={`flex flex-col ${embedded ? 'min-h-[640px]' : 'h-screen'} bg-[#0D0C0B] text-[#F4EFE7] overflow-hidden`}>
      {/* Top Nav */}
      <TopNav />

      {/* Mobile Drawer Bar */}
      <div className="lg:hidden flex items-center justify-between px-3 py-2 border-b border-[#332B24] bg-[#171410] flex-shrink-0">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#211D18] border border-[#332B24] text-xs font-bold text-[#FFD978]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF7A24]" />
          Categories &amp; Items
        </button>
        <span className="text-[11px] font-semibold text-[#B8AC9C]">3D Studio</span>
      </div>

      {/* Main 3-Column Studio Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* ── LEFT: Expandable Category Accordion ── */}
        <aside className="hidden lg:flex flex-col w-72 xl:w-80 flex-shrink-0 border-r border-[#332B24] bg-[#171410] overflow-hidden shadow-sm z-10">
          <LeftStudioPanel />
        </aside>

        {/* ── CENTER: Large 3D Showroom Stage ── */}
        <main className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden relative bg-[#0D0C0B]">
          <StudioView onPreviewReady={onPreviewReady} embedded={embedded} />
        </main>

        {/* ── RIGHT: Contextual Selected Item Details ── */}
        <aside className="hidden lg:flex flex-col w-72 xl:w-80 flex-shrink-0 border-l border-[#332B24] bg-[#171410] overflow-hidden shadow-sm z-10">
          <RightDetailsPanel />
        </aside>
      </div>

      {/* Mobile: Collapsible Left Drawer */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full bg-[#171410] border-r border-[#332B24] flex flex-col z-10">
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-[#332B24]">
              <span className="text-xs font-black tracking-wider text-[#FFD978]">CATEGORIES</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1 rounded-lg bg-[#211D18] text-[#B8AC9C]"
                aria-label="Close categories"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <LeftStudioPanel onCloseDrawer={() => setMobileDrawerOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Mobile: Contextual Details Panel Below Stage */}
      <div className="lg:hidden border-t border-[#332B24] bg-[#171410] max-h-60 overflow-y-auto flex-shrink-0">
        <RightDetailsPanel />
      </div>

      {/* Overlays */}
      <PlaceholderModal />
      <Toast />
    </div>
  );
}

/* ─── Mobile row: compact character picker ─── */
function MobileCharacterRow() {
  const { characters, selectedCharacterId, selectCharacter } = useStudio();

  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar py-0.5">
      {characters.map((char) => {
        const isSelected = selectedCharacterId === char.id;
        const rarity = getRarityConfig(char.rarity);
        return (
          <button
            key={char.id}
            onClick={() => selectCharacter(char.id)}
            className={[
              'flex-shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all select-none',
              isSelected
                ? 'border-[#FF6A2A] bg-[#1E1A16] ring-1 ring-[#FF6A2A]/40 shadow-sm'
                : 'border-[#332B24] bg-[#161412] hover:bg-[#141210]',
            ].join(' ')}
            style={isSelected ? { boxShadow: `0 0 14px -3px ${rarity.glowColor}` } : {}}
          >
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black text-white shadow-xs flex-shrink-0"
              style={{ background: `linear-gradient(135deg, ${char.colors.baseColor}, ${char.colors.accentColor})` }}
            >
              {char.name.charAt(0)}
            </div>
            <div className="text-left leading-none">
              <span className="text-xs font-bold text-[#F4EFE7] block">{char.name}</span>
              <span className="text-[9px] font-extrabold block mt-0.5" style={{ color: rarity.accentHex }}>
                {rarity.label}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
