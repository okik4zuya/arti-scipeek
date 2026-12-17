// MV3 service worker. Its only job is to keep exactly one offscreen document
// alive (offscreen.js owns the actual sql.js Database) and hand content
// scripts a promise that resolves once it's safe to send lookup messages.
// Lookup messages themselves go straight from content scripts to
// offscreen.js via chrome.runtime.sendMessage -- this worker ignores them
// (it only listens for "sjm-ensure-offscreen").

// DOI -> Crossref record for content-doi.js (badges next to DOIs on AI chat sites).
importScripts("doi-resolver.js", "ai-chat.js");

const OFFSCREEN_URL = "offscreen.html";
let creating = null;

async function ensureOffscreenDocument() {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)],
  });
  if (existing.length > 0) return;

  if (creating) {
    await creating;
    return;
  }

  creating = chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: ["WORKERS"],
    justification:
      "Runs sql.js (SQLite compiled to WASM) to query the bundled Scimago journal metrics database offline; service workers can be suspended mid-init.",
  });
  try {
    await creating;
  } finally {
    creating = null;
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== "sjm-ensure-offscreen") return false;
  ensureOffscreenDocument().then(() => sendResponse({ ok: true }));
  return true;
});

// Claude Docs artifacts render inside frames (content-doi.js runs there too). A frame's content
// script cannot reach the RIS panel of the top page directly, so the worker relays between the two
// frames of the same tab: the frame's DOI list goes to frame 0, a "show this DOI" click goes back to
// the frame. Runtime messages, not window.postMessage, so the page itself cannot inject entries.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || !sender.tab || sender.tab.id == null) return false;
  if (msg.type === "sjm-doi-frame-list" && sender.frameId > 0) {
    chrome.tabs
      .sendMessage(sender.tab.id, { type: "sjm-doi-frame-list", frameId: sender.frameId, items: msg.items || [] }, { frameId: 0 })
      .catch(() => {});
  } else if (msg.type === "sjm-ris-ready" && sender.frameId === 0) {
    // The top page's panel just started: frames that reported earlier report again.
    chrome.tabs.sendMessage(sender.tab.id, { type: "sjm-doi-frame-report" }).catch(() => {});
  } else if (msg.type === "sjm-doi-reveal" && sender.frameId === 0 && msg.frameId > 0) {
    chrome.tabs.sendMessage(sender.tab.id, { type: "sjm-doi-reveal", doi: msg.doi }, { frameId: msg.frameId }).catch(() => {});
  }
  return false;
});

// ---------------------------------------------------------------- AI chat badges (optional)
//
// The chat hosts are optional permissions (ai-chat.js), granted from the popup toggle. The content
// scripts are registered for exactly the granted hosts, and re-synced whenever permissions change
// (the toggle, or the user editing site access in chrome://extensions) and on install/startup.

const SJM_CHAT_IDS = ["sjm-chat", "sjm-chat-frames"];

async function syncChatScripts() {
  const { origins = [] } = await chrome.permissions.getAll();
  const top = SJM_CHAT_TOP.filter((o) => origins.includes(o));
  const frames = SJM_CHAT_FRAMES.filter((o) => origins.includes(o));
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: SJM_CHAT_IDS });
  if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: existing.map((c) => c.id) });
  const scripts = [];
  if (top.length) scripts.push({ id: "sjm-chat", matches: top, js: SJM_CHAT_JS, runAt: "document_idle" });
  if (frames.length) {
    scripts.push({
      id: "sjm-chat-frames",
      matches: frames,
      js: SJM_CHAT_JS,
      allFrames: true,
      matchOriginAsFallback: true,
      runAt: "document_idle",
    });
  }
  if (scripts.length) await chrome.scripting.registerContentScripts(scripts);
  return top;
}

// Chat tabs already open when the toggle is switched on get the scripts now, without a reload
// (content-doi.js and content-ris.js guard against running twice). Artifact frames pick them up the
// next time they load.
async function injectOpenChatTabs(top) {
  if (!top.length) return;
  const tabs = await chrome.tabs.query({ url: top });
  for (const tab of tabs) {
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: SJM_CHAT_JS }).catch(() => {});
  }
}

chrome.permissions.onAdded.addListener(() => {
  syncChatScripts()
    .then(injectOpenChatTabs)
    .catch(() => {});
});
chrome.permissions.onRemoved.addListener(() => {
  syncChatScripts().catch(() => {});
});
chrome.runtime.onInstalled.addListener(() => {
  syncChatScripts().catch(() => {});
});
chrome.runtime.onStartup.addListener(() => {
  syncChatScripts().catch(() => {});
});
