# ARTi SciPeek

**See a journal's quartile, SJR, H-index and SINTA rank while you browse — right where you read about it.**

ARTi SciPeek is a Chrome extension (Manifest V3) that adds [Scimago Journal Rank](https://www.scimagojr.com)
metrics, and the [SINTA](https://sinta.kemdiktisaintek.go.id) accreditation of Indonesian journals,
to the pages you already use. It works fully offline: the data ships inside the extension,
so nothing is sent to any server.

![ARTi SciPeek in 40 seconds: badges in search results and the edge tab on article pages](store-assets/arti-scipeek-tutorial.gif)

## Features

- **Inline badges** next to each journal in Scopus and ScienceDirect search results, and in Google
  Scholar search results and author profiles.
- **Floating tab** docked to the right edge of article and journal pages on major publisher sites.
  It shows the quartile and SJR; click it for SJR, H-index and a link to the journal's Scimago page.
- **SINTA rank for Indonesian journals:** a navy "SINTA 1" to "SINTA 6" segment on the badge, and a
  SINTA block in the floating card (Impact, H5-index, citations, Scopus/Garuda indexing, link to the
  SINTA profile). Journals that only SINTA knows get a navy badge of their own. SINTA is the national
  accreditation, a different scale from the Scimago quartiles, and the two are never merged.
- **Indonesian university journals:** the floating tab also works on journal and article pages of
  Open Journal Systems (OJS) sites on `*.ac.id` domains. It stays out of the way on a university's
  other pages and on a campus's journal listing page.
- **Consistent colour ramp:** Q1 green, Q2 amber, Q3 orange, Q4 red; SINTA in navy.
- **Private by design:** no network requests, no tracking, no accounts.

## Screenshots

**Floating tab** on article and journal pages — collapsed (left) shows the quartile and SJR; click it to expand (right) for SJR, H-index and links to the journal's Scimago and Scopus pages (Scopus may ask you to sign in). It stays docked to the right edge and can be dragged up or down.

<p>
  <img src="screenshots/floating_badge_collapsed.png" alt="Collapsed floating tab showing Q1 and SJR 1.23" height="90">
  &nbsp;&nbsp;&nbsp;
  <img src="screenshots/floating_badge_expanded.png" alt="Expanded floating tab with SJR, H-index and an Open on Scimago button" height="190">
</p>

**Scopus** — badge beside each result's journal (Q4 red, Q1 green, Q2 amber).

![Scopus search results with Quartile, SJR and H-index badges](screenshots/scopus-search.png)

**ScienceDirect** — badge on its own line above the journal name.

![ScienceDirect search results with journal metrics badges](screenshots/sciencedirect_search.png)

**Google Scholar** — badge under the title; venues Scimago does not rank (here a "—" badge) are marked as not found.

![Google Scholar search results with journal metrics badges](screenshots/scholar_search.png)

## Supported sites

| Where | What you get |
|---|---|
| Scopus | Inline badges in search results; floating tab on document and source pages |
| ScienceDirect | Inline badges in search results; floating tab on article and journal pages |
| Google Scholar (all country domains) | Inline badges in results and profile publication lists |
| Springer, Nature, ACS, RSC, Taylor & Francis, Wiley, MDPI, IOP, IEEE Xplore, SAGE, Oxford Academic, Frontiers, Science (AAAS), AIP, APS, Cambridge, De Gruyter, PLOS, Cell Press | Floating tab on article and journal pages |
| Indonesian university journals: OJS sites on `*.ac.id` (e.g. `jurnal.untirta.ac.id`, `journal.uny.ac.id`) | Floating tab on article and journal pages, with the SINTA rank |

Publisher sites change their markup, so coverage varies. If a page shows no badge, see
[Troubleshooting](#troubleshooting).

## Install (from source)

1. Download or clone this repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select this folder.
4. Open any supported page, for example a Scopus search, or an article on `nature.com`.

After changing any file, click **Reload** on the extension card and refresh the page.

## How it works

1. A content script finds the journal on the page: from a Scopus source id, an ISSN in the page
   metadata or URL, or, as a last resort, an exact journal-title match.
2. It asks an offscreen document that holds two bundled SQLite databases (Scimago and SINTA), queried
   in the browser with [sql.js](https://github.com/sql-js/sql.js) (SQLite compiled to WebAssembly).
3. The result is drawn as an inline badge or as the floating tab (in a Shadow DOM, so site styles
   cannot break it).

Matching is exact for Scopus (source id) and ISSN-based on most publishers. Google Scholar exposes
only free text, so it falls back to normalised title matching, which can miss unusual abbreviations.
Once Scimago has identified a journal, SINTA is joined by ISSN only, never by title, because some
Indonesian journals share a name with an international one. Conference proceedings, theses, books and
preprints are not ranked by Scimago and show "—".

On OJS pages the journal is identified from the `citation_*` / `DC.Source.ISSN` meta tags (articles)
or from the ISSN printed on the page (journal home pages).

## Project layout

| File | Purpose |
|---|---|
| `manifest.json` | Extension manifest and per-site script registration |
| `background.js` | Service worker; creates the offscreen document |
| `offscreen.html`, `offscreen.js` | Owns the SQLite database and answers lookups |
| `content-common.js` | Shared lookup, badge and text-cleanup helpers |
| `content-scopus.js`, `content-sciencedirect.js`, `content-scholar-*.js` | Inline badges for search results and profiles |
| `content-floating.js` | Floating tab for article and journal pages |
| `styles.css` | Inline badge styles |
| `popup.*` | Toolbar popup (shows the data snapshot dates and a "Report a journal" link) |
| `_locales/` | Texts in English (default) and Bahasa Indonesia: extension name, summary and popup |
| `assets/data-info.json` | Snapshot year of the Scimago data and month of the SINTA data, shown in the popup |
| `assets/journals.sqlite` | Trimmed Scimago snapshot (id, title, ISSN, SJR, quartile, H-index) |
| `assets/sinta.sqlite` | Trimmed SINTA snapshot (ISSN, level S1-S6, Impact, H5-index, citations, Scopus/Garuda flags) |
| `lib/` | Vendored sql.js |

## Updating the data

The bundled snapshot comes from Scimago's yearly export. To refresh it, rebuild
`assets/journals.sqlite` from the new year's export with the same columns, update `scimagoYear` in
`assets/data-info.json`, then reload the extension (and bump `version` in `manifest.json` if you
publish it).

The SINTA snapshot was collected on 2026-10-25 from the public journal list of
[SINTA](https://sinta.kemdiktisaintek.go.id) (16,768 accredited journals) and is rebuilt into
`assets/sinta.sqlite` (set `sintaMonth` in `assets/data-info.json` when you rebuild it). SINTA changes
with each accreditation period, so the snapshot ages.

## Adding a publisher

1. Add its host, e.g. `*://*.example.com/*`, to the floating-tab `matches` list in `manifest.json`.
2. If its journal home pages have a recognisable URL, add a `[hostRegex, pathRegex]` entry to
   `JOURNAL_PATHS` in `content-floating.js`.
3. Article pages are picked up automatically when the page exposes `citation_issn` or
   `prism.issn` meta tags (most publishers do).

## Troubleshooting

If a page shows no badge, open DevTools → Console and look for
`[ARTi SciPeek] no journal key found`. It prints what the extension saw (meta tags, structured
data, ISSN text). To check a page by hand, run this on an article page:

```js
[...document.querySelectorAll('meta[name^=citation_],meta[name^=prism]')]
  .map(m => m.name + '=' + m.content)
  .filter(s => /issn|journal/i.test(s))
```

Some publishers (IEEE Xplore, for example) block unusual traffic, in which case the page itself may
not load.

## Privacy

ARTi SciPeek makes no network requests and collects no data. It adds a few links, which open only
when you click them: the Scimago, Scopus and SINTA pages of a journal, and the "Powered by ARTi" credit
([arti.ai.id](https://arti.ai.id)) in the expanded floating tab. Its only stored data is the floating tab's position and
collapsed state, kept in your browser's local storage. See `privacy-policy.html`.

## License

The source code is released under the [MIT License](LICENSE). The MIT License covers the code only,
not the bundled journal data or the vendored [sql.js](https://github.com/sql-js/sql.js) library,
which keep their own terms (see below).

## Data and licensing

Journal metrics are derived from the [Scimago Journal & Country Rank](https://www.scimagojr.com)
(based on Scopus data from Elsevier). Scimago's site states: "All the information shown in the
SCImago Journal Country & Rank website can be used for non-commercial purposes as long as it is
cited." ARTi SciPeek is free and non-commercial, and credits Scimago in its popup and on every card
(link to the journal's Scimago page). The bundled `assets/journals.sqlite` is a trimmed subset
(title, ISSN, SJR, quartile, H-index) of a Scimago download. It is not covered by the MIT License and
stays under Scimago's terms, so if you reuse it, keep it non-commercial and cite: SCImago, (n.d.).
*SJR-SCImago Journal Country & Rank* [Portal]. Retrieved (date), from https://www.scimagojr.com.
If you are a rights holder and want the data removed, open an issue.

The SINTA data (accreditation level, Impact, H5-index, citations and indexing flags of Indonesian
journals) comes from the public journal list of [SINTA](https://sinta.kemdiktisaintek.go.id), run by
the Indonesian Ministry of Higher Education, Science and Technology. The bundled `assets/sinta.sqlite`
is a trimmed copy of it, is not covered by the MIT License, and stays under SINTA's own terms.
The SINTA badge and card link back to the journal's SINTA profile.

ARTi SciPeek is not affiliated with or endorsed by Scimago, Elsevier, SINTA, the Indonesian
government, or any publisher listed above.
