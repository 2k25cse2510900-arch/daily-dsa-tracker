import React, { useMemo, useState } from 'react';
import {
  User, Sparkles, Car, Backpack, Store, ChevronDown, ChevronRight,
  Search, X, Lock, Check, Palette, Info, Coins, Shield
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { getRarityConfig } from '../../config/rarity';

const CATEGORIES = [
  { id: 'character', label: 'CHARACTER', icon: User },
  { id: 'appearance', label: 'APPEARANCE', icon: Sparkles },
  { id: 'vehicles', label: 'VEHICLES', icon: Car },
  { id: 'inventory', label: 'INVENTORY', icon: Backpack },
  { id: 'store', label: 'STORE', icon: Store },
];

const RARITY_FILTERS = ['ALL', 'COMMON', 'RARE', 'EPIC', 'LEGENDARY'];
const OWNERSHIP_FILTERS = ['ALL', 'OWNED', 'LOCKED'];

const APPEARANCE_SUBS = [
  { id: 'outfits', label: 'Outfits' },
  { id: 'head', label: 'Hair & Head' },
  { id: 'face', label: 'Eyes & Face' },
  { id: 'accessories', label: 'Accessories' },
  { id: 'colors', label: 'Colors' },
];

const VEHICLE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'car', label: 'Cars' },
  { id: 'bike', label: 'Bikes' },
  { id: 'rocket', label: 'Other Rides' },
];

const COLOR_PRESETS = [
  { name: 'Default', baseColor: '#ffffff', accentColor: '#FF7A24', secondaryColor: '#ffffff', glowColor: '#FFC247' },
  { name: 'Ember Gold', baseColor: '#fff5eb', accentColor: '#FF7A24', secondaryColor: '#FFC247', glowColor: '#FF9A32' },
  { name: 'Obsidian', baseColor: '#cbd5e1', accentColor: '#f59e0b', secondaryColor: '#334155', glowColor: '#fbbf24' },
  { name: 'Crimson', baseColor: '#fee2e2', accentColor: '#ef4444', secondaryColor: '#991b1b', glowColor: '#f87171' },
];

export default function LeftStudioPanel({ onCloseDrawer = null }) {
  const {
    activeLeftCategory,
    setActiveLeftCategory,
    characters,
    selectedCharacterId,
    equippedCharacterId,
    ownedCharacterIds = [],
    selectCharacter,
    searchQuery,
    setSearchQuery,
    rarityFilter,
    setRarityFilter,
    ownershipFilter,
    setOwnershipFilter,
    wardrobeCatalog = [],
    outfits = [],
    ownedCosmeticIds = [],
    ownedOutfitIds = ['outfit-default'],
    equippedCosmetics = {},
    previewCosmetics = {},
    equippedOutfits = {},
    previewOutfitId,
    previewItem,
    previewOutfit,
    activeCharColors,
    applyColorPalette,
    resetCustomColors,
    vehicles = [],
    ownedVehicles = {},
    equippedVehicleId,
    previewVehicleId,
    previewVehicle,
    clearVehiclePreview,
    coins = 0,
    equippedCharacter,
    inspectedItem,
    setInspectedItem,
  } = useStudio();

  const [appearanceSub, setAppearanceSub] = useState('outfits');
  const [vehicleFilter, setVehicleFilter] = useState('all');

  const filteredCharacters = useMemo(() => {
    return characters.filter((char) => {
      const isOwned = ownedCharacterIds.includes(char.id);
      if (ownershipFilter === 'OWNED' && !isOwned) return false;
      if (ownershipFilter === 'LOCKED' && isOwned) return false;
      if (rarityFilter !== 'ALL' && char.rarity !== rarityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        if (!char.name.toLowerCase().includes(q) && !(char.role || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [characters, ownedCharacterIds, ownershipFilter, rarityFilter, searchQuery]);

  const appearanceItems = useMemo(() => {
    if (appearanceSub === 'head') return wardrobeCatalog.filter((i) => i.category === 'head');
    if (appearanceSub === 'face') return wardrobeCatalog.filter((i) => i.category === 'face');
    if (appearanceSub === 'accessories') {
      return wardrobeCatalog.filter((i) => i.category === 'backAccessory' || i.category === 'effect');
    }
    return [];
  }, [wardrobeCatalog, appearanceSub]);

  const filteredVehicles = useMemo(() => {
    if (vehicleFilter === 'all') return vehicles;
    return vehicles.filter((v) => v.modelType === vehicleFilter);
  }, [vehicles, vehicleFilter]);

  const storeItems = useMemo(() => {
    const items = [];
    characters.forEach((c) => {
      if ((c.shopData?.price || 0) > 0 || !ownedCharacterIds.includes(c.id)) {
        items.push({ kind: 'character', id: c.id, name: c.name, rarity: c.rarity, price: c.shopData?.price || 2000, owned: ownedCharacterIds.includes(c.id), data: c });
      }
    });
    outfits.forEach((o) => {
      items.push({ kind: 'outfit', id: o.id, name: o.name, rarity: o.rarity || 'RARE', price: o.price || 0, owned: ownedOutfitIds.includes(o.id) || (o.price || 0) === 0, data: o });
    });
    vehicles.forEach((v) => {
      items.push({ kind: 'vehicle', id: v.id, name: v.name, rarity: v.rarity, price: v.price || 0, owned: Boolean(ownedVehicles[v.id]), data: v });
    });
    return items;
  }, [characters, ownedCharacterIds, outfits, ownedOutfitIds, vehicles, ownedVehicles]);

  const handleToggleCategory = (catId) => {
    setActiveLeftCategory(catId);
  };

  const activeEquippedMap = equippedCosmetics[selectedCharacterId] || {};
  const activePreviewMap = previewCosmetics[selectedCharacterId] || {};
  const activeOutfitId = previewOutfitId || equippedOutfits[selectedCharacterId] || 'outfit-default';

  return (
    <div className="flex flex-col h-full bg-[#171410] text-[#F4EFE7] select-none">
      {/* Independently scrollable accordion list */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2.5 space-y-2">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isOpen = activeLeftCategory === cat.id;
          const countBadge =
            cat.id === 'character'
              ? characters.length
              : cat.id === 'vehicles'
              ? vehicles.length
              : cat.id === 'inventory'
              ? ownedCharacterIds.length + Object.values(ownedVehicles).filter(Boolean).length
              : cat.id === 'store'
              ? storeItems.filter((i) => !i.owned).length
              : null;

          return (
            <div
              key={cat.id}
              className={[
                'rounded-xl border transition-all duration-200 overflow-hidden',
                isOpen
                  ? 'bg-[#211D18] border-[#FF7A24]/45 shadow-md shadow-black/30'
                  : 'bg-[#171410] border-[#332B24] hover:border-[#4A3D32]',
              ].join(' ')}
            >
              {/* Accordion Header */}
              <button
                type="button"
                onClick={() => handleToggleCategory(cat.id)}
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      isOpen ? 'bg-[#FF7A24]/20 text-[#FF7A24]' : 'bg-[#211D18] text-[#B8AC9C]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className={`text-xs font-black tracking-wider ${isOpen ? 'text-[#FFD978]' : 'text-[#F4EFE7]'}`}>
                    {cat.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {countBadge !== null && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#141210] text-[#FFC247] border border-[#332B24]">
                      {countBadge}
                    </span>
                  )}
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#FF9A32]" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#B8AC9C]" />
                  )}
                </div>
              </button>

              {/* Accordion Body */}
              {isOpen && (
                <div className="px-2.5 pb-3 pt-1 border-t border-[#332B24]/70 space-y-2.5">
                  {/* ── 1. CHARACTER ── */}
                  {cat.id === 'character' && (
                    <>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#B8AC9C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search characters…"
                          className="w-full bg-[#141210] border border-[#332B24] rounded-lg pl-8 pr-7 py-1.5 text-xs text-[#F4EFE7] placeholder-[#8A7E70] focus:outline-none focus:border-[#FF7A24]"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#B8AC9C] hover:text-[#F4EFE7]"
                            aria-label="Clear character search"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <div className="flex gap-1">
                        {OWNERSHIP_FILTERS.map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setOwnershipFilter(f)}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                              ownershipFilter === f
                                ? 'bg-[#FF7A24] text-[#0D0C0B] border-[#FF7A24]'
                                : 'bg-[#141210] text-[#B8AC9C] border-[#332B24] hover:text-[#F4EFE7]'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>

                      <div className="flex gap-1 flex-wrap">
                        {RARITY_FILTERS.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRarityFilter(r)}
                            className={`px-2 py-0.5 rounded-md text-[9px] font-bold border transition-all ${
                              rarityFilter === r
                                ? 'bg-[#FFC247]/20 text-[#FFD978] border-[#FFC247]/60'
                                : 'bg-[#141210] text-[#8A7E70] border-[#332B24] hover:text-[#F4EFE7]'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                        {filteredCharacters.length === 0 ? (
                          <p className="text-[11px] text-[#8A7E70] text-center py-3">No matching characters.</p>
                        ) : (
                          filteredCharacters.map((char) => {
                            const isSelected = selectedCharacterId === char.id && inspectedItem?.kind === 'character';
                            const isEquipped = equippedCharacterId === char.id;
                            const isOwned = ownedCharacterIds.includes(char.id);
                            const rarity = getRarityConfig(char.rarity);
                            return (
                              <button
                                key={char.id}
                                type="button"
                                onClick={() => {
                                  selectCharacter(char.id);
                                  onCloseDrawer?.();
                                }}
                                aria-pressed={selectedCharacterId === char.id}
                                className={[
                                  'w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all',
                                  isSelected || selectedCharacterId === char.id
                                    ? 'bg-[#2A221A] border-[#FF7A24] ring-1 ring-[#FFC247]/40'
                                    : 'bg-[#171410] border-[#332B24] hover:border-[#4A3D32]',
                                ].join(' ')}
                              >
                                <div
                                  className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-black text-white flex-shrink-0 shadow-xs"
                                  style={{ background: `linear-gradient(135deg, ${char.colors.themeColor || char.colors.accentColor}, ${char.colors.accentColor})` }}
                                >
                                  {char.name.charAt(0)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-[#F4EFE7] truncate">{char.name}</span>
                                    {isEquipped ? (
                                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                        ACTIVE
                                      </span>
                                    ) : !isOwned ? (
                                      <Lock className="w-3 h-3 text-[#FFC247] flex-shrink-0" />
                                    ) : null}
                                  </div>
                                  <span className="text-[10px] font-semibold block truncate" style={{ color: rarity.accentHex }}>
                                    {rarity.label} · {isOwned ? 'Owned' : `${(char.shopData?.price || 2000).toLocaleString()} coins`}
                                  </span>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}

                  {/* ── 2. APPEARANCE ── */}
                  {cat.id === 'appearance' && (
                    <>
                      <div className="flex gap-1 flex-wrap">
                        {APPEARANCE_SUBS.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setAppearanceSub(sub.id)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                              appearanceSub === sub.id
                                ? 'bg-[#FF7A24] text-[#0D0C0B] border-[#FF7A24]'
                                : 'bg-[#141210] text-[#B8AC9C] border-[#332B24] hover:text-[#F4EFE7]'
                            }`}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>

                      {appearanceSub === 'outfits' && (
                        <div className="space-y-1.5">
                          {outfits.map((outfit) => {
                            const isOwned = ownedOutfitIds.includes(outfit.id) || (outfit.price || 0) === 0;
                            const isActive = activeOutfitId === outfit.id;
                            return (
                              <button
                                key={outfit.id}
                                type="button"
                                onClick={() => {
                                  previewOutfit(outfit);
                                  setInspectedItem({ kind: 'outfit', id: outfit.id });
                                }}
                                className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all ${
                                  isActive
                                    ? 'bg-[#2A221A] border-[#FF7A24]'
                                    : 'bg-[#171410] border-[#332B24] hover:border-[#4A3D32]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <span className="text-xs font-bold text-[#F4EFE7] block truncate">{outfit.name}</span>
                                  <span className="text-[10px] text-[#B8AC9C] block truncate">
                                    {isOwned ? 'Owned Outfit Set' : `${outfit.price} coins`}
                                  </span>
                                </div>
                                {isActive ? (
                                  <Check className="w-3.5 h-3.5 text-[#FFC247] flex-shrink-0" />
                                ) : !isOwned ? (
                                  <Lock className="w-3.5 h-3.5 text-[#FFC247] flex-shrink-0" />
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {(appearanceSub === 'head' || appearanceSub === 'face' || appearanceSub === 'accessories') && (
                        <>
                          <div className="flex items-start gap-1.5 p-2 rounded-lg bg-[#141210] border border-[#332B24] text-[10px] text-[#B8AC9C]">
                            <Info className="w-3.5 h-3.5 text-[#FFC247] flex-shrink-0 mt-0.5" />
                            <span>
                              GLB base meshes preserve original sculpted hair &amp; faces; compatible {appearanceSub === 'head' ? 'headwear' : appearanceSub === 'face' ? 'visors/masks' : 'back & aura'} items attach dynamically.
                            </span>
                          </div>
                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                            {appearanceItems.map((item) => {
                              const currentSlotId = activePreviewMap[item.category] ?? activeEquippedMap[item.category];
                              const isPreviewing = currentSlotId === item.id;
                              const isOwned = ownedCosmeticIds.includes(item.id) || (item.price || 0) === 0;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    previewItem(item);
                                    setInspectedItem({ kind: 'cosmetic', id: item.id });
                                  }}
                                  className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all ${
                                    isPreviewing
                                      ? 'bg-[#2A221A] border-[#FF7A24]'
                                      : 'bg-[#171410] border-[#332B24] hover:border-[#4A3D32]'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <span className="text-xs font-bold text-[#F4EFE7] block truncate">{item.name}</span>
                                    <span className="text-[10px] text-[#B8AC9C] block truncate">
                                      {item.rarity} · {isOwned ? 'Owned' : `${item.price || 0} coins`}
                                    </span>
                                  </div>
                                  {!isOwned ? (
                                    <Lock className="w-3 h-3 text-[#FFC247] flex-shrink-0" />
                                  ) : isPreviewing ? (
                                    <Check className="w-3.5 h-3.5 text-[#FFC247] flex-shrink-0" />
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}

                      {appearanceSub === 'colors' && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-1.5">
                            {COLOR_PRESETS.map((preset) => (
                              <button
                                key={preset.name}
                                type="button"
                                onClick={() => applyColorPalette(preset)}
                                className="flex items-center gap-2 p-2 rounded-xl bg-[#171410] border border-[#332B24] hover:border-[#FF7A24] text-left transition-all"
                              >
                                <span
                                  className="w-4 h-4 rounded-full border border-white/20 flex-shrink-0"
                                  style={{ background: `linear-gradient(135deg, ${preset.accentColor}, ${preset.secondaryColor})` }}
                                />
                                <span className="text-[11px] font-bold text-[#F4EFE7] truncate">{preset.name}</span>
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={resetCustomColors}
                            className="w-full py-1.5 rounded-lg bg-[#141210] border border-[#332B24] hover:border-[#FF7A24]/50 text-[11px] font-bold text-[#B8AC9C] hover:text-[#F4EFE7]"
                          >
                            Reset Original GLB Colors
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {/* ── 3. VEHICLES ── */}
                  {cat.id === 'vehicles' && (
                    <>
                      <div className="flex gap-1 flex-wrap">
                        {VEHICLE_FILTERS.map((vf) => (
                          <button
                            key={vf.id}
                            type="button"
                            onClick={() => setVehicleFilter(vf.id)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                              vehicleFilter === vf.id
                                ? 'bg-[#FF7A24] text-[#0D0C0B] border-[#FF7A24]'
                                : 'bg-[#141210] text-[#B8AC9C] border-[#332B24] hover:text-[#F4EFE7]'
                            }`}
                          >
                            {vf.label}
                          </button>
                        ))}
                      </div>
                      <div className="space-y-1.5">
                        {filteredVehicles.map((v) => {
                          const isOwned = Boolean(ownedVehicles[v.id]);
                          const isEquipped = equippedVehicleId === v.id;
                          const isPreviewing = (previewVehicleId || equippedVehicleId) === v.id;
                          const rarity = getRarityConfig(v.rarity);
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => {
                                previewVehicle(v.id);
                                setInspectedItem({ kind: 'vehicle', id: v.id });
                              }}
                              className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all ${
                                isPreviewing
                                  ? 'bg-[#2A221A] border-[#FF7A24]'
                                  : 'bg-[#171410] border-[#332B24] hover:border-[#4A3D32]'
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-[#F4EFE7] block truncate">{v.name}</span>
                                <span className="text-[10px] font-semibold block truncate" style={{ color: rarity.accentHex }}>
                                  {rarity.label} · {isEquipped ? 'Active Ride' : isOwned ? 'Owned' : `${v.price} coins`}
                                </span>
                              </div>
                              {!isOwned ? (
                                <Lock className="w-3.5 h-3.5 text-[#FFC247] flex-shrink-0" />
                              ) : isEquipped ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                              ) : null}
                            </button>
                          );
                        })}
                        {previewVehicleId && (
                          <button
                            type="button"
                            onClick={() => {
                              clearVehiclePreview();
                              setInspectedItem({ kind: 'character', id: selectedCharacterId });
                            }}
                            className="w-full py-1.5 rounded-lg bg-[#141210] border border-[#332B24] text-[10px] font-bold text-[#B8AC9C] hover:text-[#F4EFE7]"
                          >
                            Clear Vehicle Preview
                          </button>
                        )}
                      </div>
                    </>
                  )}

                  {/* ── 4. INVENTORY ── */}
                  {cat.id === 'inventory' && (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFC247]">Owned Characters</p>
                      {characters.filter((c) => ownedCharacterIds.includes(c.id)).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => selectCharacter(c.id)}
                          className={`w-full flex items-center justify-between p-2 rounded-xl border text-left ${
                            selectedCharacterId === c.id ? 'bg-[#2A221A] border-[#FF7A24]' : 'bg-[#171410] border-[#332B24]'
                          }`}
                        >
                          <span className="text-xs font-bold text-[#F4EFE7] truncate">{c.name}</span>
                          {equippedCharacterId === c.id && (
                            <span className="text-[9px] font-black text-emerald-300">ACTIVE</span>
                          )}
                        </button>
                      ))}
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFC247] pt-1">Owned Vehicles</p>
                      {vehicles.filter((v) => ownedVehicles[v.id]).length === 0 ? (
                        <p className="text-[11px] text-[#8A7E70]">No vehicles unlocked yet.</p>
                      ) : (
                        vehicles.filter((v) => ownedVehicles[v.id]).map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              previewVehicle(v.id);
                              setInspectedItem({ kind: 'vehicle', id: v.id });
                            }}
                            className="w-full flex items-center justify-between p-2 rounded-xl border bg-[#171410] border-[#332B24] hover:border-[#FF7A24] text-left"
                          >
                            <span className="text-xs font-bold text-[#F4EFE7] truncate">{v.name}</span>
                            {equippedVehicleId === v.id && (
                              <span className="text-[9px] font-black text-emerald-300">ACTIVE</span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  {/* ── 5. STORE ── */}
                  {cat.id === 'store' && (
                    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                      {storeItems.map((entry) => (
                        <button
                          key={`${entry.kind}-${entry.id}`}
                          type="button"
                          onClick={() => {
                            if (entry.kind === 'character') selectCharacter(entry.id);
                            if (entry.kind === 'outfit') {
                              previewOutfit(entry.data);
                              setInspectedItem({ kind: 'outfit', id: entry.id });
                            }
                            if (entry.kind === 'vehicle') {
                              previewVehicle(entry.id);
                              setInspectedItem({ kind: 'vehicle', id: entry.id });
                            }
                          }}
                          className="w-full flex items-center justify-between gap-2 p-2 rounded-xl border bg-[#171410] border-[#332B24] hover:border-[#FF7A24] text-left"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#F4EFE7] block truncate">{entry.name}</span>
                            <span className="text-[10px] text-[#B8AC9C] uppercase">{entry.kind} · {entry.rarity}</span>
                          </div>
                          {entry.owned ? (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              OWNED
                            </span>
                          ) : (
                            <span className="text-[10px] font-black text-[#FFD978] flex items-center gap-0.5 flex-shrink-0">
                              <Coins className="w-3 h-3 text-[#FFC247]" />
                              {entry.price}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Compact Match Hero & Wallet Summary Card */}
      <div className="p-2.5 border-t border-[#332B24] bg-[#141210] flex-shrink-0">
        <div className="rounded-xl bg-[#211D18] border border-[#332B24] p-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#FF7A24]/20 border border-[#FF7A24]/40 flex items-center justify-center flex-shrink-0">
              <Shield className="w-3.5 h-3.5 text-[#FF7A24]" />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#B8AC9C] block">Match Hero</span>
              <span className="text-xs font-black text-[#F4EFE7] truncate block">
                {equippedCharacter?.name || 'Buster Blitz'}
              </span>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <span className="text-[9px] font-bold uppercase text-[#B8AC9C] block">Wallet</span>
            <span className="text-xs font-black text-[#FFD978]">{coins.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
