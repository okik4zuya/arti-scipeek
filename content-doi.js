// SPIKE (2026-12-18): a badge after every DOI-shaped string on AI chat sites (ChatGPT, Gemini,
// Claude, Perplexity). See memory/memories/llm-doi-badges-idea.md.
//
// Badge = one button with the quartile (or SINTA level). Hover/focus shows a card with the journal's
// metrics, links (Scimago, Scopus, SINTA, DOI) and the APA 7 reference built from the DOI's Crossref
// record, so the reader can compare it with what the AI wrote; a click pins the card.
// The badge says which journal the DOI belongs to; it does NOT check that the DOI belongs to the
// reference the AI wrote next to it.
//
// How it finds DOIs: text is read per block element (p, li, td, ...) so a DOI split over several
// inline nodes (ChatGPT streams text in many <span>s) is still one match. The badge goes after the
// text node holding the DOI's last character (page text nodes are never split), climbing out of
// inline wrappers that end there and out of any link, so a linked DOI never gets its link split.
//
// Wrapped in an IIFE: content scripts share one world per page.

(function () {
  "use strict";
  if (window.__sjmDoiLoaded) return;
  window.__sjmDoiLoaded = true;

  const HOST_TAG = "sjm-doi";
  const CARD_ID = "sjm-doi-card-host";
  const QUIET_MS = 1000; // scan once the DOM has been still this long (answers stream in)
  const BLOCK_SELECTOR =
    "p, li, td, th, dd, dt, h1, h2, h3, h4, h5, h6, blockquote, pre, figcaption, div, section, article, main, body";
  const LAYER_TAG = "sjm-doi-layer"; // fixed layer for overlay badges (see "overlay")
  const SKIP_SELECTOR = `textarea, input, script, style, noscript, svg, ${HOST_TAG}, ${LAYER_TAG}, #${CARD_ID}`;
  // An editor in the top frame is the chat composer: never badged. An editor inside a frame (Claude
  // Docs artifact on *.claudeusercontent.com) is badged, through the overlay only.
  const EDITABLE_OK = window !== window.top;

  // ---------------------------------------------------------------- DOI matching

  const DOI_RE = /\b10\.\d{4,9}\/[^\s"'<> ]+/gi;
  const TRAILING_PUNCT = /[.,;:!?'"’”»*_]+$/;

  // Trim what an LLM or a URL glued onto the end of a DOI: punctuation, a ?query or #fragment
  // (ChatGPT appends ?utm_source=chatgpt.com), and closing brackets that have no opener inside the
  // DOI (Lancet-style DOIs such as 10.1016/S0140-6736(20)30183-5 keep theirs).
  function trimDoi(raw) {
    let s = raw.replace(/[?#&].*$/, "");
    for (;;) {
      const before = s;
      s = s.replace(TRAILING_PUNCT, "");
      for (const [open, close] of [["(", ")"], ["[", "]"], ["{", "}"]]) {
        while (s.endsWith(close) && count(s, close) > count(s, open)) s = s.slice(0, -1);
      }
      if (s === before) break;
    }
    // "10.1234/" alone or a suffix of one char is not a DOI
    return /^10\.\d{4,9}\/\S{2,}$/.test(s) ? s : null;
  }

  function count(s, ch) {
    return s.split(ch).length - 1;
  }

  // ---------------------------------------------------------------- scanning

  function skipped(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || el.closest(SKIP_SELECTOR)) return true;
    return !EDITABLE_OK && el.isContentEditable;
  }

  function editable(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    return !!el && el.isContentEditable;
  }

  // Text nodes under root, grouped by their nearest block ancestor, in document order.
  function textGroups(root) {
    const groups = new Map();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.data) return NodeFilter.FILTER_REJECT;
        return skipped(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const block = n.parentElement.closest(BLOCK_SELECTOR);
      if (!groups.has(block)) groups.set(block, []);
      groups.get(block).push(n);
    }
    return groups;
  }

  function isBlock(el) {
    return el.matches(BLOCK_SELECTOR);
  }

  // Where the badge goes for a DOI whose last character sits in text node `node`: a
  // {parent, before} pair. The page's text nodes are never split: React/Angular keep a reference to
  // them and later rewrite their text in place, which duplicated text and badges when the spike
  // split them. So a DOI ending mid-node gets its badge after that whole node (in LLM reference
  // lists the DOI nearly always ends the node or is followed only by punctuation). From the node's
  // end, climb out of inline wrappers (<span>, <code>) that end there too.
  function insertionPoint(node) {
    let anchor = node;
    while (anchor.parentElement && !isBlock(anchor.parentElement) && isLastContent(anchor)) {
      anchor = anchor.parentElement;
    }
    return { parent: anchor.parentNode, before: anchor.nextSibling };
  }

  // True when nothing but whitespace text follows `node` inside its parent. Our own badge counts as
  // content: a rescan then stops climbing right where the badge already sits.
  function isLastContent(node) {
    for (let s = node.nextSibling; s; s = s.nextSibling) {
      if (s.nodeType === 3 && !s.data.trim()) continue;
      return false;
    }
    return true;
  }

  // A badge inside a link would make the link's click area swallow the badge (ChatGPT puts an icon
  // span after the DOI text, so climbing stops inside the <a>). Put it after the link instead.
  function outsideLink(point) {
    const parent = point.parent.nodeType === 1 ? point.parent : null;
    const link = parent && parent.closest("a");
    if (!link || isBlock(link)) return point;
    return { parent: link.parentNode, before: link.nextSibling };
  }

  function isHost(n) {
    return !!(n && n.nodeType === 1 && n.localName === HOST_TAG);
  }

  // Several DOIs can end in one text node, so their badges form a run of siblings at the point.
  function existingHost(point, doi) {
    for (let n = point.before; isHost(n); n = n.nextSibling) {
      // Only a badge this script made counts: a page that copies its DOM (or a saved page) can carry
      // an empty <sjm-doi> element with no shadow root.
      if (n.dataset.doi === doi && hostShadows.has(n)) return n;
    }
    return null;
  }

  // The DOI in the href of the link around `node`, if any (query string dropped by trimDoi).
  const DOI_ONE = /10\.\d{4,9}\/[^\s"'<>]+/i;
  function doiFromLink(node) {
    const a = node.parentElement && node.parentElement.closest("a[href]");
    if (!a) return null;
    let href = a.getAttribute("href") || "";
    try {
      href = decodeURIComponent(href);
    } catch (_) {}
    const m = DOI_ONE.exec(href);
    return m ? trimDoi(m[0]) : null;
  }

  // The DOI in a doi.org link's href, for links whose text does not show it ("DOI", "link").
  const DOI_HREF = /^https?:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/[^\s"'<>]+)/i;
  function doiFromHref(a) {
    let href = a.getAttribute("href") || "";
    try {
      href = decodeURIComponent(href);
    } catch (_) {}
    const m = DOI_HREF.exec(href);
    return m ? trimDoi(m[1]) : null;
  }

  // Position `pos` in the joined text of `nodes` -> { node, offset }. `atEnd` puts a boundary at the
  // end of the earlier node (where a DOI ends), otherwise at the start of the later one.
  function locate(nodes, pos, atEnd) {
    let base = 0;
    for (const n of nodes) {
      const len = n.data.length;
      if (atEnd ? pos <= base + len : pos < base + len) return { node: n, offset: pos - base };
      base += len;
    }
    return null;
  }

  // Inline badge at `point`, reusing the one already there.
  function inlineHost(point, doi) {
    let host = existingHost(point, doi.toLowerCase());
    if (host) return { host, added: 0 };
    host = makeHost(doi);
    point.parent.insertBefore(host, point.before);
    return { host, added: 1 };
  }

  // Badge for each DOI of one block. Inline (a node in the page, after the DOI's text node or link) is
  // the default. Overlay (see "overlay") when an inline badge would land in the wrong place or touch
  // text it must not: several DOIs ending in one text node (Claude renders a whole code block as one
  // node, so inline badges piled up at its end) and DOIs inside an editor.
  function scanGroup(block, nodes) {
    const text = nodes.map((n) => n.data).join("");
    const keep = new Set();
    let added = 0;
    if (text.indexOf("10.") !== -1) {
      const found = [];
      DOI_RE.lastIndex = 0;
      for (let m; (m = DOI_RE.exec(text)); ) {
        const doi = trimDoi(m[0]);
        if (!doi) continue;
        // Shortened display text ("…/j.jphotochemrev...."): only usable if a link carries the full DOI.
        const truncated = /(\.{3}|\u2026)$/.test(m[0]) || text.charAt(m.index + m[0].length) === "\u2026";
        const end = m.index + doi.length;
        const at = locate(nodes, end, true);
        if (!at) continue;
        // A link's href holds the whole DOI even when its text is shortened (ChatGPT cuts long
        // URLs to "https://doi.org/10.1016/j.jphotochemrev...." and swaps the text on hover).
        const linked = doiFromLink(at.node);
        const final = linked || (truncated ? null : doi.replace(/\u2026$/, ""));
        if (final) found.push({ doi: final, start: m.index, end, at, linked: !!linked });
      }
      const perNode = new Map();
      for (const f of found) perNode.set(f.at.node, (perNode.get(f.at.node) || 0) + 1);
      // Last match first: each new inline badge goes in front of the run at its point, so DOIs that
      // share a point end up in reading order.
      for (let i = found.length - 1; i >= 0; i--) {
        const f = found[i];
        const n = f.at.node;
        if (editable(n) || (!f.linked && perNode.get(n) > 1)) {
          const link = f.linked && n.parentElement.closest("a[href]");
          let anchor;
          if (link) anchor = { kind: "el", el: link };
          else {
            const s = locate(nodes, f.start, false);
            anchor = { kind: "range", sn: s.node, so: s.offset, en: n, eo: f.at.offset, text: text.slice(f.start, f.end) };
          }
          keep.add(overlayHost(block, f.doi, anchor));
          continue;
        }
        // The DOI is followed only by whitespace in its text node (a trailing space or newline):
        // split there so the space does not sit between the DOI and its badge. Splitting is safe
        // here: if the page later rewrites the node, at worst a space is doubled, which HTML
        // collapses. Any other tail keeps the no-split rule (badge after the whole node).
        const local = f.at.offset;
        let point;
        if (local < n.data.length && !n.data.slice(local).trim()) {
          n.splitText(local);
          point = outsideLink({ parent: n.parentNode, before: n.nextSibling });
        } else {
          point = outsideLink(insertionPoint(n));
        }
        const r = inlineHost(point, f.doi);
        keep.add(r.host);
        added += r.added;
      }
    }
    // doi.org links whose text does not show the DOI (Claude Docs writes "DOI").
    if (block) {
      const seen = new Set();
      for (const n of nodes) {
        const a = n.parentElement && n.parentElement.closest("a[href]");
        if (!a || seen.has(a)) continue;
        seen.add(a);
        if (DOI_ONE.test(a.textContent)) continue; // the text pass handled it
        const doi = doiFromHref(a);
        if (!doi) continue;
        if (editable(a)) keep.add(overlayHost(block, doi, { kind: "el", el: a }));
        else {
          const r = inlineHost({ parent: a.parentNode, before: a.nextSibling }, doi);
          keep.add(r.host);
          added += r.added;
        }
      }
    }
    // Drop badges of this block whose DOI is gone (the page rewrote the text).
    if (block) {
      for (const h of block.querySelectorAll(HOST_TAG)) {
        if (!keep.has(h) && h.parentElement.closest(BLOCK_SELECTOR) === block) h.remove();
      }
      dropOverlays((o) => o.block === block && !keep.has(o.host));
    }
    return added;
  }

  function scan(root) {
    if (!root || skipped(root)) return 0;
    let added = 0;
    for (const [block, nodes] of textGroups(root)) added += scanGroup(block, nodes);
    return added;
  }

  // ---------------------------------------------------------------- data

  const records = new Map(); // lower-case DOI -> Promise<{ res, metrics }>
  // The same records once settled, readable without awaiting: a badge for a DOI already seen (chat
  // sites re-render answers while scrolling, which re-creates badges) is painted at once.
  const settled = new Map();

  function loadRecord(doi) {
    const key = doi.toLowerCase();
    if (!records.has(key)) {
      records.set(
        key,
        (async () => {
          const res = (await sjmSend({ type: "sjm-doi-resolve", doi: key })) || { status: "error", code: "extension" };
          let metrics = null;
          if (res.status === "ok") {
            const m = res.meta;
            if (m.issnPrint || m.issnElectronic || m.journal) {
              [metrics] = await sjmLookupBatch([{ issn: m.issnPrint, eissn: m.issnElectronic, title: m.journal }]);
            }
          }
          // A failed lookup is not kept: the next request (hover, export panel) tries again.
          if (res.status === "error") records.delete(key);
          else settled.set(key, { res, metrics });
          return { res, metrics };
        })()
      );
    }
    return records.get(key);
  }

  let cssPromise = null;
  let cssText = null; // styles.css + HOST_CSS once fetched, for painting without awaiting
  function badgeCss() {
    if (!cssPromise) {
      cssPromise = sjmSend({ type: "sjm-get-css" }).then((r) => (cssText = ((r && r.css) || "") + HOST_CSS));
    }
    return cssPromise;
  }

  // ---------------------------------------------------------------- badge

  const HOST_CSS = `
    :host { display: inline-block; vertical-align: baseline; line-height: 1;
            font-size: 12px; }
    /* The gap sits inside the shadow root: page CSS can override :host (ChatGPT's and Gemini's
       resets set the host's margin to 0) but never reaches in here. */
    .wrap { display: inline-flex; align-items: center; vertical-align: middle; margin-left: 4px; }
    .sjm-badge { margin: 0 !important; }
    .mini { font-size: 11px !important; padding: 1px 7px !important; }
    button.sjm-badge { appearance: none; -webkit-appearance: none; }
    .sjm-badge--empty { cursor: pointer !important; }
    .warn { background: #fff1f2 !important; color: #be123c !important; box-shadow: inset 0 0 0 1px #fda4af !important; }
    button:focus-visible { outline: 2px solid #2563eb !important; outline-offset: 1px; }
  `;

  // Every badge is one button: quartile (or SINTA level) when the journal is known, a status word
  // otherwise. Hover or focus shows the card; a click pins it open. It never navigates: the links
  // (Scimago, Scopus, SINTA, DOI) live in the card. Same colours as the badge on the other sites.
  function quartilePill(metrics) {
    if (metrics.scimago) {
      const q = metrics.scimago.sjr_best_quartile || "?";
      return pill(q, `sjm-badge--${q.toLowerCase()}`);
    }
    return pill(`S${metrics.sinta.level}`, "sjm-badge--sinta");
  }

  function statusPill(text, extraClass) {
    return pill(text, `sjm-badge--empty ${extraClass || ""}`);
  }

  function pill(text, cls) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `sjm-badge mini ${cls}`;
    b.textContent = text;
    b.title = "Journal metrics and reference";
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-expanded", "false");
    return b;
  }

  function makeHost(doi) {
    const host = document.createElement(HOST_TAG);
    host.dataset.doi = doi.toLowerCase();
    host.dataset.doiText = doi; // as written on the page, for display
    host.dataset.state = "pending";
    const shadow = host.attachShadow({ mode: "closed" });
    hostShadows.set(host, shadow);
    // Known DOI: paint the final badge now, no lazy wait and no "…". New DOI: fetch when visible.
    const known = settled.get(host.dataset.doi);
    if (known && cssText != null) paint(host, known);
    else lazy.observe(host);
    return host;
  }

  const hostShadows = new WeakMap();

  const lazy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        lazy.unobserve(e.target);
        render(e.target);
      }
    },
    { rootMargin: "200px" }
  );

  // First paint of a badge whose DOI has not been loaded yet: "…" while the record loads.
  async function render(host) {
    const css = await badgeCss();
    const known = settled.get(host.dataset.doi);
    if (known) {
      paint(host, known);
      return;
    }
    const style = document.createElement("style");
    style.textContent = css;
    const wrap = document.createElement("span");
    wrap.className = "wrap";
    hostShadows.get(host).replaceChildren(style, wrap);
    wrap.append(statusPill("…"));
    host.dataset.state = "loading";
    paint(host, await loadRecord(host.dataset.doi));
  }

  // Final badge for a loaded record; synchronous, so a re-created badge never flickers.
  function paint(host, record) {
    const style = document.createElement("style");
    style.textContent = cssText;
    const wrap = document.createElement("span");
    wrap.className = "wrap";
    hostShadows.get(host).replaceChildren(style, wrap);
    const { res, metrics } = record;
    if (res.status === "ok" && metrics) {
      host.dataset.state = "ok";
      host.dataset.quartile = metrics.scimago ? metrics.scimago.sjr_best_quartile || "?" : `S${metrics.sinta.level}`;
      wrap.append(quartilePill(metrics));
    } else if (res.status === "ok") {
      host.dataset.state = "no-journal";
      wrap.append(statusPill("—"));
    } else if (res.status === "not-found") {
      host.dataset.state = "not-found";
      wrap.append(statusPill("⚠ DOI", "warn"));
    } else if (res.status === "other-agency") {
      host.dataset.state = "other-agency";
      wrap.append(statusPill(res.agency));
    } else {
      host.dataset.state = "error";
      wrap.append(statusPill("!"));
    }
    wireHover(host, wrap);
    if (host.parentElement === layer) schedulePlace(); // its width changed: re-space its line
  }

  // ---------------------------------------------------------------- APA 7

  function initials(given) {
    return given
      .split(/\s+/)
      .filter(Boolean)
      .map((part) =>
        part
          .split("-")
          .filter(Boolean)
          .map((p) => p[0].toUpperCase() + ".")
          .join("-")
      )
      .join(" ");
  }

  function apaName(a) {
    if (a.family) return a.given ? `${a.family}, ${initials(a.given)}` : a.family;
    return a.name || "";
  }

  function apaAuthors(list) {
    const names = list.map(apaName).filter(Boolean);
    if (names.length === 0) return "";
    if (names.length === 1) return names[0];
    if (names.length <= 20) return names.slice(0, -1).join(", ") + ", & " + names[names.length - 1];
    return names.slice(0, 19).join(", ") + ", . . . " + names[names.length - 1];
  }

  function endWithPeriod(s) {
    return /[.?!]$/.test(s) ? s : s + ".";
  }

  // [{text, italic}] runs, so the card and the HTML clipboard can italicise journal and volume.
  function apaRuns(m, doi) {
    const runs = [];
    const push = (text, italic) => text && runs.push({ text, italic: !!italic });
    const authors = apaAuthors(m.authors);
    if (authors) push(endWithPeriod(authors) + " ");
    push(`(${m.year || "n.d."}). `);
    if (m.title) push(endWithPeriod(m.title) + " ");
    if (!authors && m.title) {
      // APA: no author -> title moves to the author position
      runs.length = 0;
      push(endWithPeriod(m.title) + " ");
      push(`(${m.year || "n.d."}). `);
    }
    if (m.journal) {
      push(m.journal, true);
      if (m.volume) {
        push(", ");
        push(m.volume, true);
        if (m.issue) push(`(${m.issue})`);
      }
      const pages = m.page ? m.page.replace(/-/g, "–") : m.articleNumber ? `Article ${m.articleNumber}` : null;
      if (pages) push(`, ${pages}`);
      push(". ");
    }
    push(`https://doi.org/${doi || m.doi}`);
    return runs;
  }

  // ---------------------------------------------------------------- card
  //
  // One card for the page, in its own shadow root. Hover/focus on a badge shows it; leaving hides it
  // unless it was pinned by a click (or Enter/Space). A pinned card closes on a click elsewhere,
  // Escape, or another click on its badge, and follows its badge when the chat scrolls.

  let card = null;
  let cardHost = null;
  let hideTimer = null;
  let showTimer = null;
  let current = null; // { host, wrap, pill } the card belongs to
  let pinned = false;

  async function ensureCard() {
    if (card) return card;
    cardHost = document.createElement("div");
    cardHost.id = CARD_ID;
    const shadow = cardHost.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        .card { position: fixed; z-index: 2147483647; width: max-content; max-width: min(440px, calc(100vw - 16px));
                box-sizing: border-box; background: #fff; color: #1f2937; border-radius: 10px; padding: 12px 14px;
                font: 13px/1.5 "Inter", system-ui, -apple-system, "Segoe UI", sans-serif; text-align: left;
                box-shadow: 0 10px 30px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.06); display: none; }
        .card.open { display: block; }
        .card.pinned { box-shadow: 0 10px 30px rgba(0,0,0,.22), 0 0 0 1.5px #2563eb; }
        .head { display: flex; gap: 10px; align-items: flex-start; padding-bottom: 10px; margin-bottom: 10px;
                border-bottom: 1px solid #eef0f2; }
        .chip { flex: none; font-weight: 800; font-size: 13px; line-height: 1; padding: 6px 8px; border-radius: 8px;
                background: #eef0f2; color: #4b5563; }
        .q1 { background: linear-gradient(160deg, #22c55e, #0f9d4b); color: #fff; }
        .q2 { background: linear-gradient(160deg, #fcd34d, #f2a900); color: #2b1d00; }
        .q3 { background: linear-gradient(160deg, #fb923c, #e8590c); color: #fff; }
        .q4 { background: linear-gradient(160deg, #f87171, #d62839); color: #fff; }
        .sinta { background: linear-gradient(160deg, #3b6fb6, #1e3a5f); color: #fff; }
        .journal { font-weight: 600; line-height: 1.35; }
        .metrics { color: #4b5563; font-size: 12px; margin-top: 2px; }
        .label { font-size: 11px; font-weight: 600; letter-spacing: .03em; text-transform: uppercase;
                 color: #6b7280; margin-bottom: 4px; }
        .ref { margin: 0; overflow-wrap: anywhere; }
        .hint { margin: 8px 0 0; font-size: 11.5px; color: #6b7280; }
        .warn { color: #be123c; }
        .row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
        button, a.btn { all: unset; cursor: pointer; font-size: 12px; font-weight: 600; padding: 4px 10px;
                        border-radius: 6px; background: #eef0f2; color: #1f2937; }
        button.primary { background: #1f2937; color: #fff; }
        button.primary:hover { background: #374151; }
        button:hover, a.btn:hover { background: #e2e5e9; }
        button:focus-visible, a.btn:focus-visible { outline: 2px solid #2563eb; }
      </style>
      <div class="card" role="dialog" aria-label="Journal metrics and reference"></div>`;
    document.documentElement.appendChild(cardHost);
    card = shadow.querySelector(".card");
    card.addEventListener("mouseenter", () => clearTimeout(hideTimer));
    card.addEventListener("mouseleave", scheduleHide);
    card.addEventListener("focusout", (ev) => {
      if (!pinned && !card.contains(ev.relatedTarget)) scheduleHide();
    });

    // Close a pinned card on a click outside it and outside its badge.
    document.addEventListener(
      "pointerdown",
      (ev) => {
        if (!pinned) return;
        const path = ev.composedPath();
        if (path.includes(cardHost) || (current && path.includes(current.host))) return;
        closeCard();
      },
      true
    );
    document.addEventListener(
      "keydown",
      (ev) => {
        if (ev.key !== "Escape" || !card.classList.contains("open")) return;
        const back = pinned && current && current.pill;
        closeCard();
        if (back) back.focus({ preventScroll: true });
      },
      true
    );
    // Chat answers scroll inside their own container: keep the card on its badge.
    window.addEventListener(
      "scroll",
      () => {
        if (!card.classList.contains("open") || !current) return;
        const r = current.wrap.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) closeCard();
        else place(card, r);
      },
      true
    );
    return card;
  }

  function setPinned(v) {
    pinned = v;
    card.classList.toggle("pinned", v);
    if (current) current.pill.setAttribute("aria-expanded", String(v));
  }

  function closeCard() {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    if (!card) return;
    setPinned(false);
    card.classList.remove("open");
    current = null;
  }

  function scheduleHide() {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    if (pinned) return;
    hideTimer = setTimeout(() => !pinned && closeCard(), 200);
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function linkBtn(text, href) {
    const a = el("a", "btn", text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  }

  // Quartile chip, journal name, SJR / H-index / SINTA line.
  function metricsHead(journal, metrics) {
    const head = el("div", "head");
    const { scimago, sinta } = metrics;
    const chip = scimago
      ? el("div", `chip ${(scimago.sjr_best_quartile || "").toLowerCase()}`, scimago.sjr_best_quartile || "?")
      : el("div", "chip sinta", `S${sinta.level}`);
    const body = el("div");
    if (journal) body.append(el("div", "journal", journal));
    const parts = [];
    if (scimago) {
      if (scimago.sjr != null) parts.push(`SJR ${Number(scimago.sjr).toFixed(3)}`);
      if (scimago.h_index != null) parts.push(`H-index ${scimago.h_index}`);
    }
    if (sinta) {
      parts.push(`SINTA ${sinta.level}`);
      const impact = sjmSintaImpact(sinta);
      if (!scimago && impact) parts.push(`Impact ${impact}`);
      if (!scimago && sinta.scopus) parts.push("Scopus ✓ (per SINTA)");
    }
    if (parts.length) body.append(el("div", "metrics", parts.join(" · ")));
    head.append(chip, body);
    return head;
  }

  function fillCard(c, doi, record) {
    c.replaceChildren();
    const { res, metrics } = record;
    if (res.status === "ok") {
      if (metrics) c.append(metricsHead(res.meta.journal, metrics));
      c.append(el("div", "label", "Reference of this DOI (APA 7)"));
      const p = el("p", "ref");
      const runs = apaRuns(res.meta, doi);
      for (const r of runs) p.append(r.italic ? el("i", null, r.text) : document.createTextNode(r.text));
      c.append(p);
      c.append(
        el(
          "p",
          "hint",
          metrics
            ? "From Crossref. Check that it matches the reference the AI wrote: a real DOI can belong to another paper."
            : "From Crossref. This journal is not in the bundled Scimago or SINTA snapshot."
        )
      );
      const row = el("div", "row");
      const copy = el("button", "primary", "Copy APA");
      copy.type = "button";
      copy.addEventListener("click", async () => {
        const plain = runs.map((r) => r.text).join("");
        const html = runs.map((r) => (r.italic ? `<i>${escapeHtml(r.text)}</i>` : escapeHtml(r.text))).join("");
        try {
          await navigator.clipboard.write([
            new ClipboardItem({
              "text/plain": new Blob([plain], { type: "text/plain" }),
              "text/html": new Blob([html], { type: "text/html" }),
            }),
          ]);
        } catch (_) {
          await navigator.clipboard.writeText(plain).catch(() => {});
        }
        copy.textContent = "Copied";
        setTimeout(() => (copy.textContent = "Copy APA"), 1200);
      });
      row.append(copy, copyDoiBtn(doi), linkBtn("DOI ↗", `https://doi.org/${doi}`));
      if (metrics && metrics.scimago) {
        const id = metrics.scimago.sourceid;
        row.append(
          linkBtn("Scimago ↗", `https://www.scimagojr.com/journalsearch.php?q=${id}&tip=sid`),
          linkBtn("Scopus ↗", `https://www.scopus.com/sourceid/${id}`)
        );
      }
      if (metrics && metrics.sinta) row.append(linkBtn("SINTA ↗", sjmSintaUrl(metrics.sinta)));
      c.append(row);
    } else if (res.status === "not-found") {
      c.append(el("div", "label warn", "DOI not registered"));
      c.append(el("p", "ref", `${doi} does not exist in the DOI system. The reference may be made up.`));
    } else if (res.status === "other-agency") {
      c.append(el("div", "label", `Registered by ${res.agency}`));
      c.append(el("p", "ref", "This DOI is not a Crossref record (often a dataset, thesis or preprint), so no journal metrics."));
      const row = el("div", "row");
      row.append(copyDoiBtn(doi), linkBtn("DOI ↗", `https://doi.org/${doi}`));
      c.append(row);
    } else {
      c.append(el("div", "label", "Lookup failed"));
      c.append(el("p", "ref", "Could not reach Crossref. Reload the page to try again."));
    }
  }

  // Copies the bare DOI ("10.1016/..."), as written on the page.
  function copyDoiBtn(doi) {
    const b = el("button", null, "Copy DOI");
    b.type = "button";
    b.title = doi;
    b.addEventListener("click", async () => {
      await navigator.clipboard.writeText(doi).catch(() => {});
      b.textContent = "Copied";
      setTimeout(() => (b.textContent = "Copy DOI"), 1200);
    });
    return b;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  }

  function place(c, anchorRect) {
    c.style.left = "0px";
    c.style.top = "0px";
    c.classList.add("open");
    const w = c.offsetWidth;
    const h = c.offsetHeight;
    const gap = 6;
    let top = anchorRect.bottom + gap;
    if (top + h > window.innerHeight - 8 && anchorRect.top - gap - h > 8) top = anchorRect.top - gap - h;
    const left = Math.max(8, Math.min(anchorRect.left, window.innerWidth - w - 8));
    c.style.left = `${left}px`;
    c.style.top = `${top}px`;
  }

  async function openCard(target, pin) {
    const c = await ensureCard();
    const record = await loadRecord(target.host.dataset.doi);
    if (current && current.pill !== target.pill) setPinned(false);
    current = target;
    fillCard(c, target.host.dataset.doiText, record);
    place(c, target.wrap.getBoundingClientRect());
    setPinned(pin);
  }

  function wireHover(host, wrap) {
    const target = { host, wrap, pill: wrap.querySelector("button") };
    const show = () => {
      if (pinned) return; // a pinned card stays on its badge until closed
      clearTimeout(hideTimer);
      clearTimeout(showTimer);
      showTimer = setTimeout(() => openCard(target, false), 250);
    };
    wrap.addEventListener("mouseenter", show);
    wrap.addEventListener("mouseleave", scheduleHide);
    wrap.addEventListener("focusin", show);
    wrap.addEventListener("focusout", (ev) => {
      if (!pinned) scheduleHide();
    });
    target.pill.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation(); // the chat page must not see the click
      clearTimeout(showTimer);
      if (pinned && current && current.pill === target.pill) {
        closeCard();
        return;
      }
      await openCard(target, true);
      // Opened from the keyboard (Enter/Space give detail 0): move into the card.
      if (ev.detail === 0) {
        const first = card.querySelector("button, a");
        if (first) first.focus({ preventScroll: true });
      }
    });
  }

  // ---------------------------------------------------------------- overlay
  //
  // Badges that cannot sit inline live in one fixed layer outside the page's DOM, so nothing is
  // inserted into text the page (or an editor) owns. Each is placed after the last text of the DOI's
  // visual line (in a code block: right after the DOI; mid-sentence: at the line's end, so it never
  // covers text), hidden when its spot is scrolled out of a container or covered by something else
  // (sticky composer, menus). Badges that share a line end sit side by side in page order. Positions
  // are recomputed on scroll, resize, page changes and a slow timer.

  let layer = null;
  let overlays = []; // { host, block, doi, anchor, clips }
  let placeTimer = null;
  let placeQueued = false;
  const blockSizes = typeof ResizeObserver === "function" ? new ResizeObserver(() => schedulePlace()) : null;
  const HOST_FLOAT =
    "position:absolute;left:0;top:0;display:none;pointer-events:auto;margin:0;transform:translateY(-50%);";

  function ensureLayer() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement(LAYER_TAG);
    layer.style.cssText =
      "position:fixed;left:0;top:0;width:0;height:0;overflow:visible;margin:0;padding:0;border:0;" +
      "display:block;pointer-events:none;z-index:2147483000;";
    document.documentElement.appendChild(layer);
    return layer;
  }

  function sameAnchor(a, b) {
    if (a.kind !== b.kind) return false;
    if (a.kind === "el") return a.el === b.el;
    return a.sn === b.sn && a.so === b.so && a.en === b.en && a.eo === b.eo;
  }

  // Scrollable or clipping ancestors (the code block itself, the chat's scroll container).
  function clipAncestors(el) {
    const out = [];
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const st = getComputedStyle(e);
      if (st.overflowX !== "visible" || st.overflowY !== "visible") out.push(e);
    }
    return out;
  }

  function overlayHost(block, doi, anchor) {
    const key = doi.toLowerCase();
    for (const o of overlays) {
      if (o.doi === key && o.block === block && sameAnchor(o.anchor, anchor)) return o.host;
    }
    const host = makeHost(doi);
    host.style.cssText = HOST_FLOAT;
    ensureLayer().appendChild(host);
    const from = anchor.kind === "el" ? anchor.el : anchor.sn.parentElement;
    overlays.push({ host, block, doi: key, anchor, clips: clipAncestors(from) });
    if (blockSizes) blockSizes.observe(block);
    if (!placeTimer) placeTimer = setInterval(schedulePlace, 600);
    schedulePlace();
    return host;
  }

  function dropOverlays(test) {
    overlays = overlays.filter((o) => {
      if (!test(o)) return true;
      o.host.remove();
      return false;
    });
  }

  function rangeOf(a) {
    const r = document.createRange();
    r.setStart(a.sn, a.so);
    r.setEnd(a.en, a.eo);
    return r;
  }

  // Still on the page and still the same DOI text (an editor or a re-render may have changed it).
  function alive(o) {
    if (!o.block.isConnected) return false;
    const a = o.anchor;
    if (a.kind === "el") return a.el.isConnected && o.block.contains(a.el);
    if (!a.sn.isConnected || !a.en.isConnected || a.so > a.sn.length || a.eo > a.en.length) return false;
    try {
      return rangeOf(a).toString() === a.text;
    } catch (_) {
      return false;
    }
  }

  function lastRect(rects) {
    for (let i = rects.length - 1; i >= 0; i--) if (rects[i].width > 0 || rects[i].height > 0) return rects[i];
    return null;
  }

  // Rects of the block's text (not of its element boxes, which span the full width), per frame.
  function textRects(block, cache) {
    let rs = cache.get(block);
    if (rs) return rs;
    rs = [];
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const r = document.createRange();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.data.trim()) continue;
      r.selectNodeContents(n);
      for (const q of r.getClientRects()) if (q.width > 0) rs.push(q);
    }
    cache.set(block, rs);
    return rs;
  }

  function isOurs(e) {
    return e.localName === LAYER_TAG || e.localName === HOST_TAG || e.id === CARD_ID;
  }

  // Alpha of a computed colour in any notation (rgb(), rgba(), oklab(... / a), color(... / a)).
  function alphaOf(c) {
    if (!c || c === "transparent") return 0;
    const slash = /\/\s*([\d.]+)(%?)\s*\)\s*$/.exec(c);
    if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1);
    const rgba = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/.exec(c);
    return rgba ? parseFloat(rgba[1]) : 1;
  }

  function paintsNothing(st) {
    if (st.backgroundImage && st.backgroundImage !== "none") return false;
    if (st.backdropFilter && st.backdropFilter !== "none") return false;
    return alphaOf(st.backgroundColor) < 0.05;
  }

  // A layer an editor stacks over its text (selection, comment highlights): positioned, and painting
  // nothing itself or through ::before/::after. Anything else above the DOI's line covers it: Claude's
  // chat header is transparent but paints its white with a pseudo-element, and is not positioned.
  function seeThrough(e) {
    const st = getComputedStyle(e);
    if (st.position !== "absolute" && st.position !== "fixed") return false;
    return paintsNothing(st) && paintsNothing(getComputedStyle(e, "::before")) && paintsNothing(getComputedStyle(e, "::after"));
  }

  // "" when the badge may show at (x, y), else why not (kept on the entry as `why`, for debugging).
  function hiddenWhy(o, x, y) {
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return "viewport";
    for (const c of o.clips) {
      const r = c.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) return "clip";
    }
    for (const e of document.elementsFromPoint(x, y)) {
      if (isOurs(e)) continue;
      if (o.block.contains(e) || e.contains(o.block)) return "";
      if (!seeThrough(e)) return `covered:${e.localName}.${String(e.className).slice(0, 40)}`;
    }
    return "nothing";
  }

  function schedulePlace() {
    if (placeQueued) return;
    if (!overlays.length) {
      if (placeTimer) clearInterval(placeTimer);
      placeTimer = null;
      return;
    }
    placeQueued = true;
    requestAnimationFrame(placeAll);
  }

  function placeAll() {
    placeQueued = false;
    const cache = new Map();
    const slots = new Map();
    const gone = [];
    for (const o of overlays) {
      if (!alive(o)) {
        gone.push(o);
        continue;
      }
      const a = o.anchor;
      const r = lastRect(a.kind === "el" ? a.el.getClientRects() : rangeOf(a).getClientRects());
      if (!r) {
        o.why = "no-rect";
        o.host.style.display = "none";
        continue;
      }
      const y = (r.top + r.bottom) / 2;
      let x = r.right;
      for (const q of textRects(o.block, cache)) if (q.top < y && q.bottom > y && q.right > x) x = q.right;
      o.why = hiddenWhy(o, x - 1, y);
      if (o.why) {
        o.host.style.display = "none";
        continue;
      }
      const slot = `${Math.round(x)}|${Math.round(y)}`;
      const used = slots.get(slot) || 0;
      o.host.style.display = "inline-block";
      o.host.style.left = `${x + used}px`;
      o.host.style.top = `${y}px`;
      slots.set(slot, used + o.host.offsetWidth + 2);
    }
    if (gone.length) {
      dropOverlays((o) => gone.includes(o));
      // The page rewrote those blocks: look at them again once it is quiet.
      for (const o of gone) if (o.block.isConnected) dirty.add(o.block);
      clearTimeout(quietTimer);
      quietTimer = setTimeout(flush, QUIET_MS);
    }
  }

  // ---------------------------------------------------------------- watching the page

  let dirty = new Set();
  let quietTimer = null;

  function onMutations(list) {
    for (const rec of list) {
      if (layer && layer.contains(rec.target)) continue; // our own overlay badges
      for (const n of rec.addedNodes) {
        if (n.nodeType === 1 && (n.localName === HOST_TAG || n.localName === LAYER_TAG || n.id === CARD_ID)) continue;
        const target = n.nodeType === 1 ? n : n.parentElement;
        if (target) dirty.add(target.closest(BLOCK_SELECTOR) || target);
      }
      if (rec.type === "characterData" && rec.target.parentElement) {
        dirty.add(rec.target.parentElement.closest(BLOCK_SELECTOR) || rec.target.parentElement);
      }
    }
    schedulePlace(); // the page moved: keep overlay badges on their DOIs
    if (dirty.size === 0) return;
    clearTimeout(quietTimer);
    quietTimer = setTimeout(flush, QUIET_MS);
  }

  function flush() {
    const roots = Array.from(dirty).filter((r) => r.isConnected);
    dirty = new Set();
    // drop roots nested inside another root
    const top = roots.filter((r) => !roots.some((o) => o !== r && o.contains(r)));
    for (const r of top) scan(r);
    notify();
  }

  const observer = new MutationObserver(onMutations);

  function start() {
    scan(document.body);
    notify();
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    // Scroll: place at once, in the scroll event itself. A rAF can lag in a throttled tab, which left
    // badges where the text had been while the chat scrolled.
    window.addEventListener("scroll", () => overlays.length && placeAll(), true);
    window.addEventListener("resize", schedulePlace);
  }

  // ---------------------------------------------------------------- API for content-ris.js
  //
  // Content scripts of one extension share an isolated world, so content-ris.js (the RIS export tab)
  // reads the badges and records through this object. The page's own scripts cannot see it.

  const listeners = [];
  function notify() {
    for (const fn of listeners) {
      try {
        fn();
      } catch (_) {}
    }
    reportToTop();
  }

  // In a frame (Claude Docs artifact) the RIS panel lives in the top page: send it this frame's DOIs
  // through the worker (background.js relays to frame 0), only when the list changed.
  let lastReport = "[]";
  function reportToTop(force) {
    if (window === window.top) return;
    const items = window.__sjmDoi.list().map((e) => ({ doi: e.doi, doiText: e.doiText }));
    const json = JSON.stringify(items);
    if (!force && json === lastReport) return;
    lastReport = json;
    try {
      chrome.runtime.sendMessage({ type: "sjm-doi-frame-list", items }, () => void chrome.runtime.lastError);
    } catch (_) {}
  }

  // The top page's RIS panel asks this frame to show one of its DOIs.
  function reveal(doi) {
    const e = window.__sjmDoi.list().find((x) => x.doi === doi);
    if (!e) return;
    (e.anchor && e.anchor.isConnected ? e.anchor : e.host).scrollIntoView({ block: "center", behavior: "smooth" });
    const h = e.host;
    h.style.outline = "3px solid #2563eb";
    h.style.outlineOffset = "3px";
    h.style.borderRadius = "999px";
    setTimeout(() => (h.style.outline = ""), 1400);
  }

  if (window !== window.top) {
    try {
      chrome.runtime.onMessage.addListener((msg) => {
        if (msg && msg.type === "sjm-doi-reveal") reveal(msg.doi);
        if (msg && msg.type === "sjm-doi-frame-report") reportToTop(true);
        return false;
      });
    } catch (_) {}
    // The frame is going away (artifact closed): its DOIs leave the panel.
    window.addEventListener("pagehide", () => {
      try {
        chrome.runtime.sendMessage({ type: "sjm-doi-frame-list", items: [] }, () => void chrome.runtime.lastError);
      } catch (_) {}
    });
  }

  window.__sjmDoi = {
    // Badged DOIs in page order, one entry per DOI: { doi (lower case), doiText, host (first badge),
    // anchor (the element to scroll to: the badge itself, or what an overlay badge points at) }.
    list() {
      const all = [];
      for (const h of document.querySelectorAll(HOST_TAG)) {
        if (layer && h.parentElement === layer) continue;
        all.push({ host: h, node: h, off: 0, anchor: h });
      }
      for (const o of overlays) {
        const a = o.anchor;
        if (a.kind === "el") all.push({ host: o.host, node: a.el, off: 0, anchor: a.el });
        else all.push({ host: o.host, node: a.sn, off: a.so, anchor: a.sn.parentElement });
      }
      all.sort((p, q) => {
        if (p.node === q.node) return p.off - q.off;
        return p.node.compareDocumentPosition(q.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
      const seen = new Map();
      for (const e of all) {
        const h = e.host;
        if (!seen.has(h.dataset.doi)) seen.set(h.dataset.doi, { doi: h.dataset.doi, doiText: h.dataset.doiText, host: h, anchor: e.anchor });
      }
      return Array.from(seen.values());
    },
    loadRecord,
    apaRuns,
    onChange(fn) {
      listeners.push(fn);
    },
  };

  // Test hook for the dev harness (dev/doi-spike): a manual rescan.
  window.__sjmDoiScan = () => {
    scan(document.body);
    notify();
  };

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start, { once: true });
})();
