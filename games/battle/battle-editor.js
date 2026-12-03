"use strict";

(function initDsaBattleEditor() {
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function highlightCode(code) {
    let html = escapeHtml(code);
    // Comments (# or //)
    html = html.replace(/(\/\/[^\n]*|#[^\n]*)/g, '<span class="dsa-tok-cmt">$1</span>');
    // Strings
    html = html.replace(/(&quot;[^&\n]*&quot;|&#39;[^&\n]*&#39;|"[^"\n]*"|'[^'\n]*')/g, '<span class="dsa-tok-str">$1</span>');
    // Keywords
    html = html.replace(/\b(def|return|if|elif|else|for|while|in|import|from|class|public|static|void|int|boolean|String|vector|const|let|var|function|using|namespace|std|auto|true|false|True|False|None|null)\b/g, '<span class="dsa-tok-kw">$1</span>');
    // Numbers
    html = html.replace(/\b(\d+)\b/g, '<span class="dsa-tok-num">$1</span>');
    return html + "\n";
  }

  function createBattleEditor(container, { language = "python3", code = "", onChange = () => {} } = {}) {
    container.innerHTML = `
      <div class="dsa-battle-editor-wrap">
        <div class="dsa-battle-gutter" aria-hidden="true">1</div>
        <div class="dsa-battle-editor-stack">
          <pre class="dsa-battle-highlight" aria-hidden="true"></pre>
          <textarea class="dsa-battle-textarea" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" aria-label="DSA Battle Code Editor"></textarea>
        </div>
      </div>
    `;
    const gutter = container.querySelector(".dsa-battle-gutter");
    const pre = container.querySelector(".dsa-battle-highlight");
    const textarea = container.querySelector(".dsa-battle-textarea");
    let currentLang = language;

    const syncView = () => {
      const val = textarea.value;
      const lines = val.split("\n").length;
      gutter.innerHTML = Array.from({ length: lines }, (_, i) => i + 1).join("<br>");
      pre.innerHTML = highlightCode(val, currentLang);
      pre.scrollTop = textarea.scrollTop;
      pre.scrollLeft = textarea.scrollLeft;
    };

    textarea.value = code;
    syncView();

    textarea.addEventListener("input", () => {
      syncView();
      onChange(textarea.value);
    });
    textarea.addEventListener("scroll", () => {
      pre.scrollTop = textarea.scrollTop;
      pre.scrollLeft = textarea.scrollLeft;
    });
    textarea.addEventListener("keydown", event => {
      if (event.key === "Tab") {
        event.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        textarea.value = `${textarea.value.slice(0, start)}    ${textarea.value.slice(end)}`;
        textarea.selectionStart = textarea.selectionEnd = start + 4;
        syncView();
        onChange(textarea.value);
      }
    });

    return {
      getValue: () => textarea.value,
      setValue: nextCode => {
        textarea.value = nextCode || "";
        syncView();
      },
      setLanguage: nextLang => {
        currentLang = nextLang;
        syncView();
      },
      setReadOnly: readOnly => {
        textarea.readOnly = Boolean(readOnly);
      }
    };
  }

  window.DSABattleEditor = { createBattleEditor, highlightCode };
})();
