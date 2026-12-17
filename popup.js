const manifest = chrome.runtime.getManifest();
document.getElementById("version").textContent = `v${manifest.version}`;

// Text comes from _locales (English default, Indonesian); the HTML keeps the English text as a fallback.
const t = (key, subs) => chrome.i18n.getMessage(key, subs) || "";
const uiLang = chrome.i18n.getUILanguage();
document.documentElement.lang = uiLang;
document.querySelectorAll("[data-i18n]").forEach((node) => {
  const text = t(node.dataset.i18n);
  if (text) node.textContent = text;
});
document.querySelectorAll("[data-i18n-title]").forEach((node) => {
  const text = t(node.dataset.i18nTitle);
  if (text) node.title = text;
});
document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
  const text = t(node.dataset.i18nAria);
  if (text) node.setAttribute("aria-label", text);
});

// Snapshot dates of the bundled data, read from the packaged file (a local resource, not a network request).
fetch(chrome.runtime.getURL("assets/data-info.json"))
  .then((r) => r.json())
  .then((info) => {
    const [y, m] = String(info.sintaMonth).split("-").map(Number);
    const sinta = new Intl.DateTimeFormat(uiLang, { month: "short", year: "numeric", timeZone: "UTC" }).format(
      new Date(Date.UTC(y, m - 1, 1))
    );
    document.getElementById("data-info").textContent = t("popupData", [String(info.scimagoYear), sinta]);
  })
  .catch(() => {});

// Every host the extension injects into, taken from the manifest so the popup never drifts from it.
// Patterns look like "*://*.nature.com/*" or "*://scholar.google.co.id/scholar*".
const HOSTS = [
  ...new Set(
    (manifest.content_scripts || [])
      .flatMap((cs) => cs.matches || [])
      .map((m) => (/^\*:\/\/(?:\*\.)?([^/]+)\//.exec(m) || [])[1])
      .filter(Boolean)
  ),
];

const LABELS = {
  "scopus.com": "Scopus",
  "sciencedirect.com": "ScienceDirect",
  "link.springer.com": "Springer",
  "nature.com": "Nature",
  "pubs.acs.org": "ACS",
  "pubs.rsc.org": "RSC",
  "rsc.org": "RSC",
  "tandfonline.com": "Taylor & Francis",
  "onlinelibrary.wiley.com": "Wiley",
  "mdpi.com": "MDPI",
  "iopscience.iop.org": "IOP",
  "ieeexplore.ieee.org": "IEEE Xplore",
  "journals.sagepub.com": "SAGE",
  "academic.oup.com": "Oxford Academic",
  "frontiersin.org": "Frontiers",
  "science.org": "Science",
  "pubs.aip.org": "AIP",
  "journals.aps.org": "APS",
  "cambridge.org": "Cambridge",
  "degruyter.com": "De Gruyter",
  "degruyterbrill.com": "De Gruyter",
  "journals.plos.org": "PLOS",
  "cell.com": "Cell Press",
};

function matchHost(host) {
  return HOSTS.find((h) => host === h || host.endsWith(`.${h}`));
}

function labelFor(host, matched) {
  if (host.startsWith("scholar.google.")) return "Google Scholar";
  if (matched === "ac.id") return t("ojsLabel");
  return LABELS[matched] || matched.replace(/^www\./, "");
}

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  const statusEl = document.getElementById("status");
  let host;
  try {
    host = tab && tab.url ? new URL(tab.url).hostname : null;
  } catch {
    host = null;
  }

  const matched = host && matchHost(host);
  const chat = host && SJM_CHAT_LABELS[host];
  if (chat) {
    // AI chats depend on the optional permission (toggle below).
    chrome.permissions.contains({ origins: [`*://${host}/*`] }, (on) => {
      statusEl.textContent = on
        ? t("statusActive", [chat]) || `Active on ${chat}`
        : t("statusChatOff", [chat]) || `Off on ${chat}: turn on AI chat badges below`;
      statusEl.className = `sjm-popup__status ${on ? "is-active" : "is-inactive"}`;
    });
  } else if (matched) {
    statusEl.textContent = t("statusActive", [labelFor(host, matched)]) || `Active on ${labelFor(host, matched)}`;
    statusEl.className = "sjm-popup__status is-active";
  } else {
    statusEl.textContent = t("statusInactive") || "Not active on this page";
    statusEl.className = "sjm-popup__status is-inactive";
  }
});

// AI chat pages: if content-ris.js found DOIs, offer to open its export panel. No answer (any other
// page, or a tab opened before the extension loaded) leaves the button hidden.
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (!tab || tab.id == null) return;
  chrome.tabs.sendMessage(tab.id, { type: "sjm-ris-count" }, (res) => {
    if (chrome.runtime.lastError || !res || !res.count) return;
    const btn = document.getElementById("ris-export");
    btn.textContent = t("risExport", [String(res.count)]) || `Export ${res.count} references (RIS)`;
    btn.hidden = false;
    btn.addEventListener("click", () => {
      chrome.tabs.sendMessage(tab.id, { type: "sjm-ris-open" }, () => {
        void chrome.runtime.lastError;
        window.close();
      });
    });
  });
});

// AI chat badges: an optional permission, asked for here. background.js registers the content
// scripts when the permission is added (chrome.permissions.onAdded), so this still works when the
// permission dialog closes the popup before the promise below settles.
const chatToggle = document.getElementById("chat-toggle");
chrome.permissions.contains({ origins: SJM_CHAT_TOP }, (on) => (chatToggle.checked = on));
chatToggle.addEventListener("change", async () => {
  if (chatToggle.checked) {
    chatToggle.checked = await chrome.permissions.request({ origins: SJM_CHAT_ORIGINS }).catch(() => false);
  } else {
    await chrome.permissions.remove({ origins: SJM_CHAT_ORIGINS }).catch(() => {});
  }
});
