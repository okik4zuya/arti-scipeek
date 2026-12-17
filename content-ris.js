// SPIKE (2026-12-18): one-click RIS export of every DOI badged on an AI chat page.
//
// An edge tab on the right (same look and behaviour as the floating journal tab in
// content-floating.js: docked, draggable up/down, collapsible, position remembered) shows how many
// DOIs the page holds. Opened, it lists them with a checkbox each, then downloads the checked ones as
// a .ris file for Zotero, Mendeley or EndNote, or copies them as an APA 7 reference list.
//
// Reads badges and Crossref records through window.__sjmDoi (content-doi.js, same isolated world).
// Metadata comes from Crossref only. DOIs that are not registered, registered outside Crossref
// (DataCite...), or failed to load are listed but cannot be exported.

(function () {
  "use strict";
  if (window.__sjmRisLoaded) return;
  window.__sjmRisLoaded = true;

  const api = window.__sjmDoi;
  if (!api) return; // content-doi.js did not run
  // Inside a frame (Claude Docs artifact) the badges work, but a second RIS tab would sit inside the
  // frame; the export tab belongs to the top page only.
  if (window !== window.top) return;

  const HOST_ID = "sjm-ris-host";
  const STORE_KEY = "sjm-ris";
  const LANDING_URL = "https://arti.ai.id/framework?utm_source=scipeek&utm_medium=extension&utm_campaign=ris";
  const SCIMAGO_YEAR = 2025; // keep in step with assets/data-info.json

  // ---------------------------------------------------------------- RIS

  const RIS_TYPES = {
    "journal-article": "JOUR",
    "book-chapter": "CHAP",
    "book-section": "CHAP",
    "book-part": "CHAP",
    book: "BOOK",
    monograph: "BOOK",
    "edited-book": "EDBOOK",
    "reference-book": "BOOK",
    "proceedings-article": "CPAPER",
    "posted-content": "GEN",
    dataset: "DATA",
    report: "RPRT",
    dissertation: "THES",
    standard: "STAND",
  };

  function risValue(v) {
    return String(v).replace(/[\r\n]+/g, " ").trim();
  }

  function quartileNote(metrics) {
    if (!metrics) return null;
    const parts = [];
    if (metrics.scimago) {
      const s = metrics.scimago;
      parts.push(
        [
          `Scimago ${s.sjr_best_quartile || "?"}`,
          s.sjr != null ? `SJR ${Number(s.sjr).toFixed(3)}` : null,
          s.h_index != null ? `H-index ${s.h_index}` : null,
        ]
          .filter(Boolean)
          .join(", ") + ` (${SCIMAGO_YEAR})`
      );
    }
    if (metrics.sinta) parts.push(`SINTA ${metrics.sinta.level}`);
    return parts.length ? `${parts.join("; ")}. Via ARTi SciPeek.` : null;
  }

  function risRecord(meta, doi, metrics) {
    const lines = [];
    const add = (tag, v) => {
      if (v != null && String(v).trim() !== "") lines.push(`${tag}  - ${risValue(v)}`);
    };
    add("TY", RIS_TYPES[meta.type] || "GEN");
    for (const a of meta.authors) {
      if (a.family) add("AU", a.given ? `${a.family}, ${a.given}` : a.family);
      else if (a.name) add("AU", a.name);
    }
    add("PY", meta.year);
    add("TI", meta.title);
    add("T2", meta.journal);
    add("VL", meta.volume);
    add("IS", meta.issue);
    if (meta.page) {
      const [sp, ep] = meta.page.split(/[-–]/);
      add("SP", sp);
      add("EP", ep);
    } else {
      add("SP", meta.articleNumber);
    }
    add("SN", meta.issnPrint);
    if (meta.issnElectronic !== meta.issnPrint) add("SN", meta.issnElectronic);
    add("DO", doi);
    add("UR", `https://doi.org/${doi}`);
    add("N1", quartileNote(metrics));
    lines.push("ER  - ");
    return lines.join("\r\n");
  }

  function slug(s) {
    return (
      s
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60)
        .replace(/-+$/, "") || "references"
    );
  }

  // "Riset Fotokatalisis Sn3O4 - Google Gemini" / "ChatGPT - Riset ..." -> "riset-fotokatalisis-sn3o4"
  function fileName() {
    const title = document.title
      .replace(/\s*[-|·]\s*(Google Gemini|Gemini|ChatGPT|Claude|Perplexity)\s*$/i, "")
      .replace(/^\s*(ChatGPT|Claude|Gemini|Perplexity)\s*[-|·]\s*/i, "");
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return `${slug(title)}-${date}.ris`;
  }

  function download(text, name) {
    const url = URL.createObjectURL(new Blob([text], { type: "application/x-research-info-systems" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.style.display = "none";
    document.documentElement.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // ---------------------------------------------------------------- state

  let items = []; // [{ doi, doiText, host, anchor, frameId?, record|null }]
  const frameLists = new Map(); // frameId -> [{ doi, doiText }] from Claude Docs frames (via background.js)
  const excluded = new Set(); // DOIs the reader unticked
  let loading = false;
  let prefs = loadPrefs();

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      return { y: typeof p.y === "number" ? p.y : null, collapsed: p.collapsed !== false };
    } catch (_) {
      return { y: null, collapsed: true };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  function exportable(item) {
    return !!(item.record && item.record.res.status === "ok");
  }

  function chosen() {
    return items.filter((it) => exportable(it) && !excluded.has(it.doi));
  }

  function refreshItems() {
    const known = new Map(items.map((it) => [it.doi, it]));
    const list = api.list().map((e) => ({ ...e, frameId: null }));
    // DOIs of artifact frames come after the chat's, once each.
    const have = new Set(list.map((e) => e.doi));
    for (const [frameId, entries] of frameLists) {
      for (const e of entries) {
        if (have.has(e.doi)) continue;
        have.add(e.doi);
        list.push({ doi: e.doi, doiText: e.doiText, host: null, anchor: null, frameId });
      }
    }
    items = list.map((e) => {
      const old = known.get(e.doi);
      return old ? Object.assign(old, { host: e.host, anchor: e.anchor, frameId: e.frameId }) : { ...e, record: null };
    });
  }

  // Row click: scroll to the DOI, in the chat or (through the worker) inside its artifact frame.
  function reveal(it) {
    if (it.frameId) {
      try {
        chrome.runtime.sendMessage({ type: "sjm-doi-reveal", frameId: it.frameId, doi: it.doi }, () => void chrome.runtime.lastError);
      } catch (_) {}
    } else if (it.host && it.host.isConnected) {
      flash(it.host, it.anchor);
    }
  }

  async function loadAll() {
    if (loading) return;
    loading = true;
    render();
    await Promise.all(
      items.map(async (it) => {
        if (it.record && it.record.res.status === "error") it.record = null; // retry failed lookups
        if (it.record) return;
        it.record = await api.loadRecord(it.doi);
        render();
      })
    );
    loading = false;
    render();
  }

  // ---------------------------------------------------------------- UI

  const CSS = `
    :host { all: initial; display: block; }
    .root { position: fixed; right: 0; top: 55%; z-index: 2147483647;
      font: 13px/1.4 "Inter", system-ui, -apple-system, "Segoe UI", sans-serif; color: #1c1c1e; }
    .grab { cursor: grab; touch-action: none; user-select: none; }
    .grab:active { cursor: grabbing; }
    .tab { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 46px;
      border: 0; border-radius: 16px 0 0 16px; padding: 9px 5px 8px 5px; font-family: inherit;
      background: linear-gradient(160deg, #334155, #0f172a); color: #fff; cursor: pointer;
      box-shadow: inset 0 1px 0 rgba(255,255,255,.2), -3px 4px 14px rgba(0,0,0,.2), -1px 1px 2px rgba(0,0,0,.16);
      transition: width .18s ease, box-shadow .18s ease, filter .18s ease; }
    .tab:hover { width: 52px; filter: brightness(1.15); }
    .tab .n { font-weight: 800; font-size: 17px; line-height: 1; }
    .tab .lbl { font-weight: 700; font-size: 8px; letter-spacing: .08em; opacity: .85; }
    .tab .ris { margin-top: 2px; padding: 2px 6px; border-radius: 999px; font-weight: 800; font-size: 9px;
      letter-spacing: .04em; background: rgba(255,255,255,.2); }
    .card { width: 340px; max-height: min(560px, 80vh); display: flex; flex-direction: column; background: #fff;
      border-radius: 18px 0 0 18px; overflow: hidden;
      box-shadow: -8px 10px 32px rgba(0,0,0,.28), -1px 1px 4px rgba(0,0,0,.15); }
    .head { display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 12px;
      background: linear-gradient(160deg, #334155, #0f172a); color: #fff; }
    .head .brand { flex: 1; font-weight: 600; font-size: 12px; opacity: .9; }
    .chip { border-radius: 999px; padding: 3px 11px; font-weight: 800; font-size: 15px; background: rgba(255,255,255,.2); }
    .x { border: 0; background: rgba(255,255,255,.2); color: inherit; cursor: pointer; font-size: 15px;
      line-height: 1; width: 22px; height: 22px; border-radius: 50%; padding: 0; }
    .x:hover { background: rgba(255,255,255,.35); }
    .summary { display: flex; flex-wrap: wrap; gap: 5px; padding: 10px 12px 0; }
    .sum { border-radius: 999px; padding: 1px 8px; font-size: 11px; font-weight: 700; }
    .progress { padding: 8px 12px 0; font-size: 11.5px; color: #6b7280; }
    .all { display: flex; align-items: center; gap: 8px; padding: 8px 12px; font-size: 12px; font-weight: 600;
      border-bottom: 1px solid #eef0f2; }
    .list { overflow-y: auto; flex: 1; min-height: 60px; padding: 4px 0; }
    .row { display: flex; gap: 8px; align-items: flex-start; padding: 6px 12px; }
    .row:hover { background: #f8fafc; }
    .row.off .txt { opacity: .55; }
    input[type=checkbox] { margin: 2px 0 0; accent-color: #0f172a; cursor: pointer; flex: none; }
    input[type=checkbox]:disabled { cursor: default; }
    .pill { flex: none; min-width: 22px; text-align: center; border-radius: 999px; padding: 1px 6px;
      font-size: 10.5px; font-weight: 800; background: #eef0f2; color: #6b7280; }
    .txt { flex: 1; min-width: 0; cursor: pointer; }
    .who { font-weight: 600; font-size: 12px; }
    .ttl { font-size: 12px; color: #374151; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .jrn { font-size: 11px; color: #6b7280; font-style: italic; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .why { font-size: 11px; color: #be123c; }
    .muted { color: #6b7280; }
    .actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 12px; border-top: 1px solid #eef0f2; }
    .actions .primary { flex-basis: 100%; }
    .btn { flex: 1; border: 0; cursor: pointer; padding: 8px 10px; border-radius: 10px; font: inherit;
      font-weight: 600; font-size: 12px; background: #eef0f2; color: #1c1c1e; }
    .btn:hover { background: #e2e5e9; }
    .btn.primary { background: #1c1c1e; color: #fff; }
    .btn.primary:hover { background: #38383c; }
    .btn:disabled { opacity: .45; cursor: default; }
    .foot { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 8px 12px 9px;
      background: #f4f5f7; color: #6b7280; font-size: 11px; font-weight: 500; text-decoration: none; }
    .foot img { width: 14px; height: 14px; border-radius: 4px; display: block; }
    .foot b { font-weight: 800; color: #475569; letter-spacing: .01em; }
    .foot b i { font-style: normal; color: #2563eb; }
    .foot:hover { color: #475569; }
    .foot:hover b { text-decoration: underline; text-underline-offset: 2px; }
    .q1 { background: linear-gradient(160deg, #22c55e, #0f9d4b); color: #fff; }
    .q2 { background: linear-gradient(160deg, #fcd34d, #f2a900); color: #2b1d00; }
    .q3 { background: linear-gradient(160deg, #fb923c, #e8590c); color: #fff; }
    .q4 { background: linear-gradient(160deg, #f87171, #d62839); color: #fff; }
    .sinta { background: linear-gradient(160deg, #3b6fb6, #1e3a5f); color: #fff; }
    .warn { background: #fff1f2; color: #be123c; }
    button:focus-visible, input:focus-visible, a:focus-visible { outline: 2px solid #2563eb; outline-offset: 1px; }
  `;

  let hostEl = null;
  let rootEl = null;

  function ensureHost() {
    if (hostEl && hostEl.isConnected) return;
    hostEl = document.createElement("div");
    hostEl.id = HOST_ID;
    const shadow = hostEl.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = CSS;
    rootEl = document.createElement("div");
    rootEl.className = "root";
    shadow.append(style, rootEl);
    (document.body || document.documentElement).appendChild(hostEl);
    try {
      hostEl.popover = "manual";
      hostEl.showPopover();
    } catch (_) {}
    applyPosition();
    window.addEventListener("resize", applyPosition);
  }

  function removeHost() {
    if (hostEl) hostEl.remove();
    hostEl = null;
    rootEl = null;
  }

  // The tab sits at 55% of the height (below the journal tab's 40% on publisher pages) unless dragged.
  // The open panel is taller than the tab, so it is pushed up as far as needed to stay on screen.
  function applyPosition() {
    if (!rootEl) return;
    const h = rootEl.offsetHeight || 60;
    const want = prefs.y != null ? prefs.y : window.innerHeight * 0.55;
    rootEl.style.top = `${Math.min(Math.max(8, want), Math.max(8, window.innerHeight - h - 8))}px`;
  }

  // Same drag as the floating journal tab: vertical only; a press that does not move is a click.
  function makeDraggable(handle, onClick) {
    handle.classList.add("grab");
    handle.addEventListener("pointerdown", (e) => {
      if (e.target.closest && e.target.closest("button.x")) return;
      const dy = e.clientY - rootEl.getBoundingClientRect().top;
      const sy = e.clientY;
      let moved = false;
      handle.setPointerCapture(e.pointerId);
      const move = (ev) => {
        if (!moved && Math.abs(ev.clientY - sy) < 4) return;
        moved = true;
        prefs.y = ev.clientY - dy;
        applyPosition();
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        if (moved) {
          prefs.y = rootEl.getBoundingClientRect().top;
          savePrefs();
        } else if (onClick) {
          onClick();
        }
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
    });
    // Keyboard: Enter/Space on the tab button arrive as a click with detail 0.
    if (onClick) handle.addEventListener("click", (e) => e.detail === 0 && onClick());
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function setCollapsed(value) {
    prefs.collapsed = value;
    savePrefs();
    if (!value) loadAll();
    render();
  }

  // Badge-style label and class of one item.
  function pillOf(it) {
    if (!it.record) return ["…", ""];
    const { res, metrics } = it.record;
    if (res.status === "ok" && metrics) {
      if (metrics.scimago) {
        const q = metrics.scimago.sjr_best_quartile || "?";
        return [q, q.toLowerCase()];
      }
      return [`S${metrics.sinta.level}`, "sinta"];
    }
    if (res.status === "ok") return ["—", ""];
    if (res.status === "not-found") return ["⚠", "warn"];
    return [res.status === "other-agency" ? res.agency : "!", ""];
  }

  function firstAuthor(meta) {
    const a = meta.authors[0];
    if (!a) return "";
    const name = a.family || a.name || "";
    return meta.authors.length === 1 ? name : meta.authors.length === 2 ? `${name} & ${meta.authors[1].family || meta.authors[1].name || ""}` : `${name} et al.`;
  }

  // `anchor` is what to scroll to: the badge itself, or the DOI an overlay badge (fixed layer) points at.
  function flash(host, anchor) {
    (anchor && anchor.isConnected ? anchor : host).scrollIntoView({ block: "center", behavior: "smooth" });
    host.style.transition = "outline-color .6s ease";
    host.style.outline = "3px solid #2563eb";
    host.style.outlineOffset = "3px";
    host.style.borderRadius = "999px";
    setTimeout(() => (host.style.outlineColor = "transparent"), 900);
    setTimeout(() => {
      host.style.outline = "";
      host.style.transition = "";
    }, 1600);
  }

  function render() {
    if (!items.length) {
      removeHost();
      return;
    }
    ensureHost();
    rootEl.replaceChildren();

    if (prefs.collapsed) {
      const tab = el("button", "tab");
      tab.type = "button";
      tab.title = "ARTi SciPeek — export the references on this page (drag to move)";
      tab.append(el("span", "n", String(items.length)), el("span", "lbl", "REFS"), el("span", "ris", "RIS"));
      makeDraggable(tab, () => setCollapsed(false));
      rootEl.appendChild(tab);
      applyPosition();
      return;
    }

    const card = el("div", "card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "Export references");
    const head = el("div", "head");
    head.append(el("span", "chip", String(items.length)), el("span", "brand", "References on this page"));
    const min = el("button", "x", "–");
    min.type = "button";
    min.title = "Collapse";
    min.addEventListener("click", () => setCollapsed(true));
    head.append(min);
    makeDraggable(head, null);
    card.appendChild(head);

    // Summary: Q1 21 · Q2 4 · — 2 · ⚠ 1
    const counts = new Map();
    for (const it of items) {
      if (!it.record) continue;
      const [label, cls] = pillOf(it);
      const c = counts.get(label) || { n: 0, cls };
      c.n++;
      counts.set(label, c);
    }
    const order = ["Q1", "Q2", "Q3", "Q4", "S1", "S2", "S3", "S4", "S5", "S6", "—", "⚠"];
    if (counts.size) {
      const sum = el("div", "summary");
      // Known labels in rank order, then the rest (agency names, "!" for failed lookups).
      const labels = [...order.filter((l) => counts.has(l)), ...[...counts.keys()].filter((l) => !order.includes(l))];
      for (const label of labels) {
        const c = counts.get(label);
        if (c) sum.appendChild(el("span", `sum ${c.cls || "muted"}`, `${label} ${c.n}`));
      }
      card.appendChild(sum);
    }
    const done = items.filter((it) => it.record).length;
    if (done < items.length) card.appendChild(el("div", "progress", `Loading ${done}/${items.length}…`));

    // Select all
    const ok = items.filter(exportable);
    const sel = chosen();
    const allRow = el("label", "all");
    const all = el("input");
    all.type = "checkbox";
    all.checked = ok.length > 0 && sel.length === ok.length;
    all.indeterminate = sel.length > 0 && sel.length < ok.length;
    all.disabled = ok.length === 0;
    all.addEventListener("change", () => {
      for (const it of ok) all.checked ? excluded.delete(it.doi) : excluded.add(it.doi);
      render();
    });
    allRow.append(all, el("span", null, `Select all (${ok.length})`));
    card.appendChild(allRow);

    const list = el("div", "list");
    for (const it of items) {
      const can = exportable(it);
      const row = el("div", can ? "row" : "row off");
      const box = el("input");
      box.type = "checkbox";
      box.disabled = !can;
      box.checked = can && !excluded.has(it.doi);
      box.setAttribute("aria-label", `Include ${it.doiText}`);
      box.addEventListener("change", () => {
        box.checked ? excluded.delete(it.doi) : excluded.add(it.doi);
        render();
      });
      const [label, cls] = pillOf(it);
      const txt = el("div", "txt");
      txt.title = it.frameId ? "Show in the document" : "Show in the chat";
      txt.addEventListener("click", () => reveal(it));
      const res = it.record && it.record.res;
      if (res && res.status === "ok") {
        const m = res.meta;
        txt.append(
          el("div", "who", `${firstAuthor(m) || "No author"} (${m.year || "n.d."})`),
          el("div", "ttl", m.title || it.doiText)
        );
        if (m.journal) txt.appendChild(el("div", "jrn", m.journal));
      } else {
        txt.appendChild(el("div", "ttl", it.doiText));
        if (res) {
          const why =
            res.status === "not-found"
              ? "DOI not registered — not exported"
              : res.status === "other-agency"
                ? `Registered by ${res.agency} — not exported`
                : "Lookup failed — not exported";
          txt.appendChild(el("div", "why", why));
        }
      }
      row.append(box, el("span", `pill ${cls}`, label), txt);
      list.appendChild(row);
    }
    card.appendChild(list);

    const actions = el("div", "actions");
    const ris = el("button", "btn primary", `Download RIS (${sel.length})`);
    ris.type = "button";
    ris.disabled = sel.length === 0;
    const risText = () =>
      sel.map((it) => risRecord(it.record.res.meta, it.doiText, it.record.metrics)).join("\r\n\r\n") + "\r\n";
    ris.addEventListener("click", () => {
      download(risText(), fileName());
      ris.textContent = "Downloaded";
      setTimeout(render, 1400);
    });
    // Copy RIS: for reference managers that import from the clipboard (Zotero: File > Import from
    // Clipboard) or for pasting into a .ris file by hand.
    const copyRis = el("button", "btn", "Copy RIS");
    copyRis.type = "button";
    copyRis.disabled = sel.length === 0;
    copyRis.title = `Copy ${sel.length} references as RIS`;
    copyRis.addEventListener("click", async () => {
      await navigator.clipboard.writeText(risText()).catch(() => {});
      copyRis.textContent = "Copied";
      setTimeout(render, 1400);
    });
    const apa = el("button", "btn", "Copy APA");
    apa.title = `Copy ${sel.length} references as an APA 7 list`;
    apa.type = "button";
    apa.disabled = sel.length === 0;
    apa.addEventListener("click", async () => {
      // An APA reference list is alphabetical by first author.
      const refs = sel
        .map((it) => api.apaRuns(it.record.res.meta, it.doiText))
        .sort((a, b) => a.map((r) => r.text).join("").localeCompare(b.map((r) => r.text).join(""), "en", { sensitivity: "base" }));
      const plain = refs.map((runs) => runs.map((r) => r.text).join("")).join("\n\n");
      const html = refs
        .map((runs) => "<p>" + runs.map((r) => (r.italic ? `<i>${esc(r.text)}</i>` : esc(r.text))).join("") + "</p>")
        .join("");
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
      apa.textContent = "Copied";
      setTimeout(render, 1400);
    });
    actions.append(ris, copyRis, apa);
    card.appendChild(actions);

    // Attribution, as on the floating journal card.
    const foot = el("a", "foot");
    foot.href = LANDING_URL;
    foot.target = "_blank";
    foot.rel = "noopener noreferrer";
    foot.title = "ARTi — arti.ai.id";
    const logo = document.createElement("img");
    logo.alt = "";
    logo.src = chrome.runtime.getURL("icons/arti-logo-48.png");
    const brand = el("b", null, "ART");
    brand.appendChild(el("i", null, "i"));
    foot.append(logo, el("span", null, "Powered by"), brand);
    card.appendChild(foot);

    // Keep the list's scroll position across re-renders (rows update as records arrive).
    const prevList = rootEl.__list;
    const scrollTop = prevList ? prevList.scrollTop : 0;
    rootEl.appendChild(card);
    rootEl.__list = list;
    list.scrollTop = scrollTop;
    applyPosition();
  }

  function esc(s) {
    return s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  }

  // ---------------------------------------------------------------- wiring

  function onChange() {
    const before = items.length;
    refreshItems();
    if (!prefs.collapsed) {
      if (items.some((it) => !it.record)) loadAll();
      else render();
    } else if (items.length !== before || !hostEl) {
      render();
    }
  }

  api.onChange(onChange);
  onChange();

  // The toolbar popup asks how many DOIs the page has and can open the panel.
  try {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg) return false;
      if (msg.type === "sjm-ris-count") {
        refreshItems();
        sendResponse({ count: items.length });
        return false;
      }
      if (msg.type === "sjm-doi-frame-list") {
        if (msg.items && msg.items.length) frameLists.set(msg.frameId, msg.items);
        else frameLists.delete(msg.frameId);
        onChange();
        return false;
      }
      if (msg.type === "sjm-ris-open") {
        refreshItems();
        if (items.length) setCollapsed(false);
        sendResponse({ ok: items.length > 0 });
        return false;
      }
      return false;
    });
    // Ask artifact frames (if any) for their DOIs, in case they reported before this panel existed.
    chrome.runtime.sendMessage({ type: "sjm-ris-ready" }, () => void chrome.runtime.lastError);
  } catch (_) {}
})();
