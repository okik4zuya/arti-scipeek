// DOI -> bibliographic record, for content-doi.js (badges next to DOIs on AI chat sites).
//
// Loaded into the background service worker with importScripts(). One Crossref queue for every tab:
// at most 2 requests in flight, backoff on 429/503 (Retry-After when given). ARTi CiteDirect hit
// HTTP 429 with 4 parallel requests on 28 DOIs and ran clean at 2. Results are cached in
// chrome.storage.local: DOI metadata practically never changes.
//
// Answers one of:
//   { status: "ok", meta }           Crossref record (meta shape: see toMeta)
//   { status: "other-agency", agency } DOI exists but is registered elsewhere (DataCite, mEDRA, ...)
//   { status: "not-found" }          DOI is not registered at all -- likely a made-up reference
//   { status: "error", code }        network or server trouble; not cached

const DOI_CROSSREF = "https://api.crossref.org/works/";
const DOI_MAX_IN_FLIGHT = 2;
const DOI_MAX_RETRIES = 3;
const DOI_TTL_OK = 90 * 24 * 3600 * 1000;
const DOI_TTL_MISS = 7 * 24 * 3600 * 1000;
// Bump when toMeta/doiPlain change what is stored: older cache entries are then refetched.
const DOI_CACHE_V = 2;

let doiInFlight = 0;
const doiWaiting = [];
const doiPending = new Map(); // normalised DOI -> Promise, so one DOI is fetched once at a time

function doiNormalize(doi) {
  return String(doi || "").trim().toLowerCase();
}

function doiSleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function doiSlot(task) {
  if (doiInFlight >= DOI_MAX_IN_FLIGHT) {
    await new Promise((r) => doiWaiting.push(r));
  }
  doiInFlight++;
  try {
    return await task();
  } finally {
    doiInFlight--;
    const next = doiWaiting.shift();
    if (next) next();
  }
}

// GET with retry on 429/503 and on a failed fetch. Crossref's 429 can come without CORS headers, and
// then fetch() throws instead of returning the status, so a throw is retried like a 429. Returns the
// Response, or throws after the last retry.
async function doiFetch(url) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await doiSlot(() => fetch(url, { headers: { Accept: "application/json" } }));
    } catch (e) {
      if (attempt >= DOI_MAX_RETRIES) throw e;
      await doiSleep(1000 * 2 ** attempt);
      continue;
    }
    if ((res.status === 429 || res.status === 503) && attempt < DOI_MAX_RETRIES) {
      const after = Number(res.headers.get("Retry-After"));
      await doiSleep(after > 0 ? after * 1000 : 1000 * 2 ** attempt);
      continue;
    }
    return res;
  }
}

function doiFirst(list) {
  return Array.isArray(list) && list.length ? list[0] : null;
}

function doiYear(msg) {
  for (const key of ["issued", "published-print", "published-online", "published", "created"]) {
    const parts = msg[key] && msg[key]["date-parts"];
    const year = parts && parts[0] && parts[0][0];
    if (year) return year;
  }
  return null;
}

// Crossref titles can carry JATS/HTML markup (<i>, <sub>, <scp>); keep the text only.
function doiPlain(s) {
  if (!s) return null;
  return String(s)
    // "Sn<sub>\n3\n</sub>O" must read "Sn3O", not "Sn 3 O"; but "CO<sub>2</sub> Reduction" keeps
    // the space after the closing tag (it belongs to the title, not to the markup).
    .replace(/\s*<(?:sub|sup|scp)\b[^>]*>\s*/gi, "")
    .replace(/\s*<\/(?:sub|sup|scp)>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim() || null;
}

function toMeta(msg) {
  const issnTypes = Array.isArray(msg["issn-type"]) ? msg["issn-type"] : [];
  const byType = (t) => (issnTypes.find((x) => x.type === t) || {}).value || null;
  const issns = Array.isArray(msg.ISSN) ? msg.ISSN : [];
  return {
    doi: msg.DOI,
    type: msg.type || null,
    authors: (msg.author || []).map((a) => ({
      given: a.given || null,
      family: a.family || null,
      name: a.name || null,
    })),
    year: doiYear(msg),
    title: doiPlain(doiFirst(msg.title)),
    journal: doiPlain(doiFirst(msg["container-title"])),
    volume: msg.volume || null,
    issue: msg.issue || null,
    page: msg.page || null,
    articleNumber: msg["article-number"] || null,
    issnPrint: byType("print") || issns[0] || null,
    issnElectronic: byType("electronic") || issns[1] || null,
  };
}

async function doiResolveNetwork(doi) {
  const enc = encodeURIComponent(doi);
  let res;
  try {
    res = await doiFetch(DOI_CROSSREF + enc);
  } catch (e) {
    return { status: "error", code: "network" };
  }
  if (res.ok) {
    const body = await res.json();
    return { status: "ok", meta: toMeta(body.message || {}) };
  }
  if (res.status !== 404) return { status: "error", code: res.status };

  // Not a Crossref DOI. The /agency route answers for any registered DOI (it asks the DOI
  // system), so it tells "registered elsewhere" apart from "does not exist".
  try {
    const ag = await doiFetch(DOI_CROSSREF + enc + "/agency");
    if (ag.ok) {
      const body = await ag.json();
      const id = body.message && body.message.agency && body.message.agency.id;
      if (id && id !== "crossref") return { status: "other-agency", agency: id };
    } else if (ag.status !== 404) {
      return { status: "error", code: ag.status };
    }
  } catch (e) {
    return { status: "error", code: "network" };
  }
  return { status: "not-found" };
}

async function doiResolve(rawDoi) {
  const doi = doiNormalize(rawDoi);
  if (!doi) return { status: "not-found" };
  const key = "doi:" + doi;

  try {
    const cached = (await chrome.storage.local.get(key))[key];
    if (cached && cached.cv === DOI_CACHE_V && Date.now() - cached.t < (cached.v.status === "ok" ? DOI_TTL_OK : DOI_TTL_MISS)) {
      return cached.v;
    }
  } catch (_) {
    // storage unavailable: just fetch
  }

  if (doiPending.has(doi)) return doiPending.get(doi);
  const p = doiResolveNetwork(doi).then(async (v) => {
    if (v.status !== "error") {
      try {
        await chrome.storage.local.set({ [key]: { t: Date.now(), cv: DOI_CACHE_V, v } });
      } catch (_) {}
    }
    return v;
  });
  doiPending.set(doi, p);
  try {
    return await p;
  } finally {
    doiPending.delete(doi);
  }
}

// The badge CSS (styles.css) has to go inside each badge's shadow root; content scripts cannot
// fetch extension files that are not web-accessible, so the worker hands the text over.
let doiCssText = null;

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg) return false;
  if (msg.type === "sjm-doi-resolve") {
    doiResolve(msg.doi).then(sendResponse);
    return true;
  }
  if (msg.type === "sjm-get-css") {
    (doiCssText
      ? Promise.resolve(doiCssText)
      : fetch(chrome.runtime.getURL("styles.css"))
          .then((r) => r.text())
          .then((t) => (doiCssText = t))
    )
      .then((css) => sendResponse({ css }))
      .catch(() => sendResponse({ css: "" }));
    return true;
  }
  return false;
});
