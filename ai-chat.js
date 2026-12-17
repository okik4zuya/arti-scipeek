// AI chat sites where SciPeek puts a badge after every DOI (content-doi.js, content-ris.js).
// Shared by background.js (importScripts) and popup.js (<script>).
//
// These hosts are optional_host_permissions, granted from the popup toggle: adding them as static
// content scripts would disable SciPeek for existing users until they accept a new warning. Once
// granted, background.js registers the content scripts for exactly the hosts that are granted.

const SJM_CHAT_TOP = ["*://chatgpt.com/*", "*://gemini.google.com/*", "*://claude.ai/*", "*://www.perplexity.ai/*"];
// Claude Docs artifacts render in sandboxed frames on these hosts (opaque origin): all frames, and
// matchOriginAsFallback so Chrome injects there at all.
const SJM_CHAT_FRAMES = ["*://*.frame.claudeusercontent.com/*"];
const SJM_CHAT_ORIGINS = [...SJM_CHAT_TOP, ...SJM_CHAT_FRAMES];
const SJM_CHAT_JS = ["content-common.js", "content-doi.js", "content-ris.js"];
const SJM_CHAT_LABELS = {
  "chatgpt.com": "ChatGPT",
  "gemini.google.com": "Gemini",
  "claude.ai": "Claude",
  "www.perplexity.ai": "Perplexity",
};
