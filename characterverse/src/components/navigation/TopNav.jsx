import React, { useState, useEffect } from 'react';
import { Coins, Gem, User, ChevronDown, Zap, Sparkles, ArrowLeft } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { BRANDING } from '../../config/branding';

/**
 * Validates that a return-to path is a safe local relative path.
 * Accepts paths that start with "/" but not "//" (protocol-relative) and
 * do not contain a protocol like "http:". Rejects any external URLs.
 */
function validateReturnPath(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  // Must start with "/" but not "//" (which would be protocol-relative)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  // Must not contain a colon in the first segment (no "http:", "https:", etc.)
  const firstSegment = trimmed.split('/')[1] || '';
  if (firstSegment.includes(':')) return null;
  // Limit length to prevent abuse
  if (trimmed.length > 512) return null;
  return trimmed;
}

export default function TopNav() {
  const { activeTab, setActiveTab, openPlaceholderModal, branding, coins } = useStudio();
  const { navigationTabs, currencies, playerProfile } = branding;

  const [returnUrl, setReturnUrl] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const safe = validateReturnPath(params.get('returnTo'));
      if (safe) return safe;
    }
    return null;
  });

  const [ownerName, setOwnerName] = useState(null);

  useEffect(() => {
    let active = true;
    const targetMemberId = (() => {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const ret = validateReturnPath(params.get('returnTo'));
        if (ret) {
          const match = ret.match(/^\/profile\/([\w-]{1,100})/);
          if (match) return match[1];
        }
      }
      return null;
    })();

    if (targetMemberId) {
      fetch(`/api/profile/${encodeURIComponent(targetMemberId)}`, { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && data?.name) {
            setOwnerName(data.name.replace(/\s*\(ADMIN\)\s*$/i, '').trim());
          }
        })
        .catch(() => {});
    } else {
      fetch('/api/session', { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.json() : null))
        .then((session) => {
          if (active && session?.member?.name) {
            setOwnerName(session.member.name.replace(/\s*\(ADMIN\)\s*$/i, '').trim());
          }
        })
        .catch(() => {});
    }

    return () => { active = false; };
  }, [returnUrl]);

  const ownerInitials = (() => {
    if (!ownerName) return playerProfile.avatarBadge;
    const parts = ownerName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  })();

  useEffect(() => {
    if (returnUrl) return; // Already resolved from query param — don't overwrite
    fetch('/api/session', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((session) => {
        if (session?.member?.id) {
          setReturnUrl(`/profile/${encodeURIComponent(session.member.id)}`);
        } else {
          setReturnUrl('/');
        }
      })
      .catch(() => { setReturnUrl('/'); });
  }, [returnUrl]);

  const safeReturnUrl = returnUrl || '/';

  const handleBackToProfile = (e) => {
    e.preventDefault();
    if (window.top && window.top !== window) {
      window.top.location.href = safeReturnUrl;
    } else {
      window.location.href = safeReturnUrl;
    }
  };

  return (
    <header className="flex-shrink-0 h-14 bg-[#141210]/95 backdrop-blur-xl border-b border-[#332B24] flex items-center justify-between px-3 sm:px-5 gap-3 z-30 relative shadow-sm">
      {/* ── Left: DSAverse & CharacterVerse Branding ── */}
      <div className="flex items-center gap-2.5 flex-shrink-0 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF7A24] via-[#FF9A32] to-[#FFC247] p-[1.5px] shadow-md shadow-black/40">
          <div className="w-full h-full bg-[#141210] rounded-[10px] flex items-center justify-center">
            <Zap className="w-4 h-4 text-[#FF7A24]" />
          </div>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-black tracking-wider bg-gradient-to-r from-[#FF7A24] via-[#FF9A32] to-[#FFD978] bg-clip-text text-transparent uppercase truncate">
              {BRANDING.appName}
            </span>
            <span className="hidden sm:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#211D18] text-[#FFC247] border border-[#332B24] tracking-wider">
              V2
            </span>
          </div>
          <span className="hidden sm:block text-[10px] font-semibold text-[#B8AC9C] leading-none mt-0.5 tracking-wide">
            DSAverse Studio
          </span>
        </div>
      </div>

      {/* ── Center: Studio Identity ── */}
      <div className="hidden md:flex items-center justify-center gap-2 min-w-0">
        <Sparkles className="w-3.5 h-3.5 text-[#FFC247] flex-shrink-0" />
        <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#F4EFE7] truncate">
          CharacterVerse · 3D Customization Studio
        </span>
      </div>

      {/* ── Right: Coins + Back to Profile + Account Avatar ── */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div
          className="flex items-center gap-1.5 bg-[#211D18] border border-[#FFC247]/40 rounded-xl px-2.5 py-1.5 shadow-xs"
          title="Virtual Coins Balance"
        >
          <Coins className="w-3.5 h-3.5 text-[#FFC247]" />
          <span className="text-xs font-black text-[#F4EFE7] tracking-wide">
            {(coins !== undefined ? coins : currencies.coins.amount).toLocaleString()}
          </span>
        </div>

        <a
          href={safeReturnUrl}
          onClick={handleBackToProfile}
          className="flex items-center justify-center w-8 h-8 rounded-xl text-xs font-bold text-[#FF7A24] bg-[#211D18] hover:bg-[#2A241E] border border-[#332B24] hover:border-[#FF7A24]/50 transition-all shadow-xs select-none flex-shrink-0"
          aria-label="Go back"
          title={safeReturnUrl.startsWith('/profile/') ? 'Back to Profile' : 'Go back'}
        >
          <ArrowLeft className="w-4 h-4 flex-shrink-0" />
        </a>

        <a
          href={safeReturnUrl}
          onClick={handleBackToProfile}
          className="flex items-center gap-2 bg-[#211D18] hover:bg-[#2A241E] border border-[#332B24] rounded-xl px-2 py-1 transition-all text-left shadow-xs"
          title={ownerName ? `Signed in as ${ownerName}` : 'Open DSA Member Profile'}
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#FF7A24] to-[#FFC247] flex items-center justify-center text-[10px] font-black text-[#0D0C0B] shadow-xs">
            {ownerInitials}
          </div>
          {ownerName && (
            <span className="hidden lg:inline text-xs font-bold text-[#F4EFE7] truncate max-w-[100px]">
              {ownerName}
            </span>
          )}
        </a>
      </div>
    </header>
  );
}
