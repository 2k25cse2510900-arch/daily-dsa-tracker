"use strict";

(function initDsaGamesCharacterUi() {
  const activeInstances = new Map();

  function unmountGameCharacter(containerId) {
    const inst = activeInstances.get(containerId);
    if (inst && typeof inst.unmount === "function") {
      try { inst.unmount(); } catch {}
    }
    activeInstances.delete(containerId);
  }

  function mountGameCharacter(containerEl, appearance, key) {
    if (!containerEl) return null;
    const mapKey = key || containerEl.id || "default";
    unmountGameCharacter(mapKey);
    if (!window.CharacterVerseEmbed?.mountCharacterAvatar || !appearance) {
      containerEl.innerHTML = `<div style="display:grid;place-items:center;height:100%;font-size:1.5rem;" aria-hidden="true">🛡️</div>`;
      return null;
    }
    try {
      const inst = window.CharacterVerseEmbed.mountCharacterAvatar(containerEl, {
        appearance,
        autoRotate: false,
        profilePreview: true
      });
      activeInstances.set(mapKey, inst);
      return inst;
    } catch {
      containerEl.innerHTML = `<div style="display:grid;place-items:center;height:100%;font-size:1.5rem;" aria-hidden="true">🛡️</div>`;
      return null;
    }
  }

  function unmountAllGameCharacters() {
    for (const key of Array.from(activeInstances.keys())) {
      unmountGameCharacter(key);
    }
  }

  window.DSAGamesCharacterUI = {
    mountGameCharacter,
    unmountGameCharacter,
    unmountAllGameCharacters
  };
})();
