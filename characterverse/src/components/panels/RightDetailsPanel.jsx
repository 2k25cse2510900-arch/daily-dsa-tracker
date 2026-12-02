import React, { useState, useEffect } from 'react';
import { Check, Lock, Coins, Sparkles, Car, Shield, Zap, AlertTriangle } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { getRarityConfig } from '../../config/rarity';

export default function RightDetailsPanel() {
  const {
    inspectedItem,
    setInspectedItem,
    characters,
    selectedCharacter,
    selectedCharacterId,
    equippedCharacterId,
    ownedCharacterIds = [],
    equipCurrentCharacter,
    unlockCharacter,
    wardrobeCatalog = [],
    ownedCosmeticIds = [],
    equippedCosmetics = {},
    equipItem,
    unequipSlot,
    outfits = [],
    ownedOutfitIds = ['outfit-default'],
    equippedOutfits = {},
    equipOutfit,
    unlockOutfit,
    vehicles = [],
    ownedVehicles = {},
    ownedVehicleUpgrades = {},
    equippedVehicleId,
    equippedVehicleUpgrades = {},
    equipVehicle,
    unequipVehicle,
    unlockVehicle,
    unlockVehicleUpgrade,
    toggleVehicleUpgrade,
    coins = 0,
    activeCharColors,
    setCustomColor,
    raceMode,
    selectRaceMode,
  } = useStudio();

  const [pendingPurchase, setPendingPurchase] = useState(null);
  const [busy, setBusy] = useState(false);

  // Reset confirmation prompt when inspected target changes
  useEffect(() => {
    setPendingPurchase(null);
  }, [inspectedItem?.kind, inspectedItem?.id, selectedCharacterId]);

  const confirmAndPurchase = async (label, price, action) => {
    if (busy) return;
    if (!pendingPurchase || pendingPurchase !== label) {
      setPendingPurchase(label);
      return;
    }
    setBusy(true);
    try {
      await action();
      setPendingPurchase(null);
    } finally {
      setBusy(false);
    }
  };

  // Resolve contextual target
  const kind = inspectedItem?.kind || 'character';
  const targetId = inspectedItem?.id || selectedCharacterId;

  if (kind === 'vehicle') {
    const vehicle = vehicles.find((v) => v.id === targetId) || vehicles[0];
    if (!vehicle) return null;
    const rarity = getRarityConfig(vehicle.rarity);
    const isOwned = Boolean(ownedVehicles[vehicle.id]);
    const isEquipped = equippedVehicleId === vehicle.id;
    const upgrade = vehicle.upgradeEffect;
    const upgradeOwned = Boolean(upgrade && ownedVehicleUpgrades[upgrade.id]);
    const upgradeEquipped = Boolean(upgrade && equippedVehicleUpgrades[vehicle.id] === upgrade.id);
    const purchaseKey = `vehicle:${vehicle.id}`;

    return (
      <div className="flex flex-col h-full bg-[#171410] text-[#F4EFE7] overflow-y-auto p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#FF9A32]">
              Vehicle · {vehicle.modelType}
            </span>
            <h2 className="text-lg font-black text-[#F4EFE7] leading-tight mt-0.5">{vehicle.name}</h2>
          </div>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${rarity.badgeClass}`}>
            {rarity.label}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isEquipped ? (
            <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              ACTIVE RIDE
            </span>
          ) : isOwned ? (
            <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#FFC247]/20 text-[#FFD978] border border-[#FFC247]/40">
              OWNED
            </span>
          ) : (
            <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#211D18] text-[#FF9A32] border border-[#332B24] flex items-center gap-1">
              <Lock className="w-3 h-3" /> LOCKED · {vehicle.price} COINS
            </span>
          )}
        </div>

        <p className="text-xs text-[#B8AC9C] leading-relaxed">{vehicle.description}</p>

        <div className="rounded-xl bg-[#211D18] border border-[#332B24] p-3 space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-[#B8AC9C]">Top Speed</span>
            <span className="font-bold text-[#FFD978]">{vehicle.speedRating}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-[#B8AC9C]">Handling</span>
            <span className="font-bold text-[#FFD978]">{vehicle.handlingRating}</span>
          </div>
        </div>

        {upgrade && (
          <div className="rounded-xl bg-[#211D18] border border-[#332B24] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F4EFE7] flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#FFC247]" />
                {upgrade.name}
              </span>
              <span className="text-[10px] font-bold text-[#FFD978]">
                {upgradeOwned ? (upgradeEquipped ? 'Active' : 'Owned') : `${upgrade.price} coins`}
              </span>
            </div>
            <p className="text-[11px] text-[#B8AC9C]">{upgrade.description}</p>
            {isOwned && (
              upgradeOwned ? (
                <button
                  type="button"
                  onClick={() => toggleVehicleUpgrade(vehicle.id, upgrade.id)}
                  className="w-full py-1.5 rounded-lg bg-[#171410] border border-[#FF7A24]/50 text-xs font-bold text-[#FFD978] hover:bg-[#2A221A]"
                >
                  {upgradeEquipped ? 'Disable Trail Upgrade' : 'Activate Trail Upgrade'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || coins < upgrade.price}
                  onClick={() => confirmAndPurchase(`upgrade:${upgrade.id}`, upgrade.price, () => unlockVehicleUpgrade(vehicle.id, upgrade.id))}
                  className="w-full py-1.5 rounded-lg bg-[#FF7A24]/20 border border-[#FF7A24] text-xs font-bold text-[#FFD978] disabled:opacity-50"
                >
                  {pendingPurchase === `upgrade:${upgrade.id}` ? `Confirm Unlock (${upgrade.price} coins)` : `Unlock Upgrade (${upgrade.price} coins)`}
                </button>
              )
            )}
          </div>
        )}

        <div className="pt-2 mt-auto space-y-2">
          {isOwned ? (
            isEquipped ? (
              <button
                type="button"
                onClick={() => unequipVehicle()}
                className="w-full py-2.5 rounded-xl bg-[#211D18] border border-[#332B24] hover:border-[#FF7A24] text-xs font-black text-[#F4EFE7]"
              >
                Unequip Active Ride
              </button>
            ) : (
              <button
                type="button"
                onClick={() => equipVehicle(vehicle.id)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF7A24] to-[#FFC247] text-xs font-black text-[#0D0C0B] shadow-md"
              >
                Set Active Ride
              </button>
            )
          ) : (
            <>
              {pendingPurchase === purchaseKey && (
                <div className="p-2.5 rounded-xl bg-[#2A221A] border border-[#FFC247]/50 text-[11px] text-[#FFD978] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>Confirm spending {vehicle.price} coins for {vehicle.name}?</span>
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy || coins < vehicle.price}
                  onClick={() => confirmAndPurchase(purchaseKey, vehicle.price, () => unlockVehicle(vehicle.id))}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#FF7A24] to-[#FFC247] text-xs font-black text-[#0D0C0B] disabled:opacity-45"
                >
                  {coins < vehicle.price
                    ? `Need ${vehicle.price - coins} more coins`
                    : pendingPurchase === purchaseKey
                    ? `Confirm Unlock (${vehicle.price})`
                    : `Unlock (${vehicle.price} Coins)`}
                </button>
                {pendingPurchase === purchaseKey && (
                  <button
                    type="button"
                    onClick={() => setPendingPurchase(null)}
                    className="px-3 py-2.5 rounded-xl bg-[#211D18] border border-[#332B24] text-xs font-bold text-[#B8AC9C]"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (kind === 'outfit') {
    const outfit = outfits.find((o) => o.id === targetId) || outfits[0];
    if (!outfit) return null;
    const isOwned = ownedOutfitIds.includes(outfit.id) || (outfit.price || 0) === 0;
    const isEquipped = (equippedOutfits[selectedCharacterId] || 'outfit-default') === outfit.id;
    const purchaseKey = `outfit:${outfit.id}`;

    return (
      <div className="flex flex-col h-full bg-[#171410] text-[#F4EFE7] overflow-y-auto p-4 space-y-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#FF9A32]">Outfit Set</span>
          <h2 className="text-lg font-black text-[#F4EFE7] mt-0.5">{outfit.name}</h2>
        </div>
        <p className="text-xs text-[#B8AC9C] leading-relaxed">{outfit.description || 'Coordinated outfit preset.'}</p>
        <div className="text-xs font-bold">
          Status:{' '}
          <span className={isEquipped ? 'text-emerald-300' : isOwned ? 'text-[#FFD978]' : 'text-[#FF9A32]'}>
            {isEquipped ? 'Equipped' : isOwned ? 'Owned' : `Locked (${outfit.price || 0} coins)`}
          </span>
        </div>
        <div className="pt-2 mt-auto space-y-2">
          {isOwned ? (
            <button
              type="button"
              onClick={() => equipOutfit(outfit)}
              disabled={isEquipped}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF7A24] to-[#FFC247] text-xs font-black text-[#0D0C0B] disabled:opacity-50"
            >
              {isEquipped ? 'Equipped Outfit' : 'Equip Outfit'}
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy || coins < (outfit.price || 0)}
                onClick={() => confirmAndPurchase(purchaseKey, outfit.price || 0, () => unlockOutfit(outfit.id))}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#FF7A24] to-[#FFC247] text-xs font-black text-[#0D0C0B] disabled:opacity-45"
              >
                {pendingPurchase === purchaseKey ? `Confirm (${outfit.price} Coins)` : `Unlock (${outfit.price} Coins)`}
              </button>
              {pendingPurchase === purchaseKey && (
                <button
                  type="button"
                  onClick={() => setPendingPurchase(null)}
                  className="px-3 py-2.5 rounded-xl bg-[#211D18] border border-[#332B24] text-xs font-bold text-[#B8AC9C]"
                >
                  Cancel
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (kind === 'cosmetic') {
    const item = wardrobeCatalog.find((i) => i.id === targetId);
    if (!item) return null;
    const rarity = getRarityConfig(item.rarity);
    const isOwned = ownedCosmeticIds.includes(item.id) || (item.price || 0) === 0;
    const isEquipped = (equippedCosmetics[selectedCharacterId]?.[item.category]) === item.id;

    return (
      <div className="flex flex-col h-full bg-[#171410] text-[#F4EFE7] overflow-y-auto p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#FF9A32]">
              Cosmetic · {item.category}
            </span>
            <h2 className="text-lg font-black text-[#F4EFE7] mt-0.5">{item.name}</h2>
          </div>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${rarity.badgeClass}`}>
            {rarity.label}
          </span>
        </div>
        <p className="text-xs text-[#B8AC9C] leading-relaxed">{item.description || '3D studio accessory.'}</p>
        <div className="text-xs font-bold">
          Status:{' '}
          <span className={isEquipped ? 'text-emerald-300' : isOwned ? 'text-[#FFD978]' : 'text-[#FF9A32]'}>
            {isEquipped ? 'Equipped' : isOwned ? 'Owned' : `Locked (${item.price || 0} coins)`}
          </span>
        </div>
        <div className="pt-2 mt-auto space-y-2">
          {isOwned ? (
            isEquipped ? (
              <button
                type="button"
                onClick={() => unequipSlot(item.category)}
                className="w-full py-2.5 rounded-xl bg-[#211D18] border border-[#332B24] text-xs font-black text-[#F4EFE7]"
              >
                Unequip Item
              </button>
            ) : (
              <button
                type="button"
                onClick={() => equipItem(item)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF7A24] to-[#FFC247] text-xs font-black text-[#0D0C0B]"
              >
                Equip Cosmetic
              </button>
            )
          ) : (
            <p className="text-[11px] text-[#B8AC9C] bg-[#211D18] border border-[#332B24] rounded-xl p-2.5">
              This cosmetic is not yet unlocked on your account.
            </p>
          )}
          <button
            type="button"
            onClick={() => setInspectedItem({ kind: 'character', id: selectedCharacterId })}
            className="w-full py-2 rounded-xl bg-[#141210] border border-[#332B24] text-[11px] font-bold text-[#B8AC9C] hover:text-[#F4EFE7]"
          >
            View Character Details
          </button>
        </div>
      </div>
    );
  }

  // Default: Character Details
  const char = characters.find((c) => c.id === targetId) || selectedCharacter;
  if (!char) return null;
  const rarity = getRarityConfig(char.rarity);
  const isOwned = ownedCharacterIds.includes(char.id);
  const isEquipped = equippedCharacterId === char.id;
  const charPrice = char.shopData?.price || 2000;
  const purchaseKey = `character:${char.id}`;

  return (
    <div className="flex flex-col h-full bg-[#171410] text-[#F4EFE7] overflow-y-auto p-4 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#FF9A32]">
            Character Hero
          </span>
          <h2 className="text-lg font-black text-[#F4EFE7] leading-tight mt-0.5">{char.name}</h2>
          <p className="text-xs text-[#B8AC9C] mt-0.5">{char.role}</p>
        </div>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${rarity.badgeClass}`}>
          {rarity.label}
        </span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {isEquipped ? (
          <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
            <Check className="w-3 h-3" /> EQUIPPED AS MATCH HERO
          </span>
        ) : isOwned ? (
          <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#FFC247]/20 text-[#FFD978] border border-[#FFC247]/40">
            OWNED
          </span>
        ) : (
          <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#211D18] text-[#FF9A32] border border-[#332B24] flex items-center gap-1">
            <Lock className="w-3 h-3" /> LOCKED · {charPrice.toLocaleString()} COINS
          </span>
        )}
      </div>

      <p className="text-xs text-[#B8AC9C] leading-relaxed">{char.description}</p>

      {/* Supported Color Tint Swatch */}
      <div className="rounded-xl bg-[#211D18] border border-[#332B24] p-3 space-y-2">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFC247] block">
          Accent &amp; Aura Tint
        </span>
        <div className="flex items-center gap-2">
          <label className="text-[11px] text-[#B8AC9C] flex-1">Accent Color</label>
          <input
            type="color"
            value={activeCharColors?.accentColor || char.colors.accentColor}
            onChange={(e) => setCustomColor('accentColor', e.target.value)}
            className="w-7 h-7 rounded border border-[#332B24] bg-transparent cursor-pointer"
          />
        </div>
      </div>

      {/* Match Race Mode */}
      {isEquipped && equippedVehicleId && (
        <div className="rounded-xl bg-[#211D18] border border-[#332B24] p-3 space-y-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFC247] block">
            DSA Race Mode
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {['character', 'vehicle'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => selectRaceMode(mode)}
                className={`py-1.5 rounded-lg text-[11px] font-bold border capitalize ${
                  raceMode === mode
                    ? 'bg-[#FF7A24] text-[#0D0C0B] border-[#FF7A24]'
                    : 'bg-[#171410] text-[#B8AC9C] border-[#332B24]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pt-2 mt-auto space-y-2">
        {isOwned ? (
          <button
            type="button"
            disabled={isEquipped}
            onClick={equipCurrentCharacter}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF7A24] to-[#FFC247] text-xs font-black text-[#0D0C0B] shadow-md disabled:opacity-50"
          >
            {isEquipped ? 'Active Match Hero' : 'Equip Character'}
          </button>
        ) : (
          <>
            {pendingPurchase === purchaseKey && (
              <div className="p-2.5 rounded-xl bg-[#2A221A] border border-[#FFC247]/50 text-[11px] text-[#FFD978] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Confirm spending {charPrice.toLocaleString()} coins for {char.name}?</span>
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy || coins < charPrice}
                onClick={() => confirmAndPurchase(purchaseKey, charPrice, () => unlockCharacter(char.id))}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#FF7A24] to-[#FFC247] text-xs font-black text-[#0D0C0B] disabled:opacity-45"
              >
                {coins < charPrice
                  ? `Need ${(charPrice - coins).toLocaleString()} more coins`
                  : pendingPurchase === purchaseKey
                  ? `Confirm Unlock (${charPrice.toLocaleString()})`
                  : `Unlock (${charPrice.toLocaleString()} Coins)`}
              </button>
              {pendingPurchase === purchaseKey && (
                <button
                  type="button"
                  onClick={() => setPendingPurchase(null)}
                  className="px-3 py-2.5 rounded-xl bg-[#211D18] border border-[#332B24] text-xs font-bold text-[#B8AC9C]"
                >
                  Cancel
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
