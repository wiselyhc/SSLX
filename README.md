# South Sudan Historical Archive

A static, browser-based archive for exploring the supplied South Sudan history records. The original four HTML fragments have been reassembled and reorganized into a standalone site, stylesheet, JavaScript application, and folder-grouped JSON data.

## Run locally

The archive data is fetched as JSON, so serve the repository over HTTP rather than opening `index.html` directly:

```bash
python3 -m http.server 8000
```

Then visit <http://localhost:8000>. No build step, package install, backend, or account is required. Search, filters, timeline, and bookmarks work in the browser. Optional profile details and saved articles are stored locally in the current browser only. Article-image lookup uses Wikimedia Commons when the browser can reach it; the archive itself remains readable if that service is unavailable.

## Project layout

```text
index.html                  Page markup
assets/css/styles.css       Site styles
assets/js/app.js            Archive loading, search, filters, timeline, modals
data/manifest.json          Folder list and expected record counts
data/events/*.json          Records grouped by their supplied folder field
scripts/validate_data.py    Standard-library data integrity check
```

The page loads all JSON groups at startup so full-text search works across the complete archive. The source data is roughly 36 MB, so initial loading may take a moment on a slow connection.

## Validate the supplied records

```bash
python3 scripts/validate_data.py
```

The check verifies manifest counts, record structure, unique record IDs, folder assignments, and HTTP(S) source links. Repeated display codes or titles are reported as warnings rather than silently rewritten; records have their own unique IDs.

## Editorial and data notes

- The archive contains 5,000 supplied entries. This restructuring does not independently fact-check them. Treat claims, interpretations, allegations, figures, and community descriptions with care and consult the linked sources.
- Some records have no structured sources, and the original data includes repeated display codes/titles. The site keeps the supplied records intact rather than inventing citations or changing historical claims.
- Some 2027-dated records are forward-looking plans or projections published in 2026, not accounts of events that have already happened. The full year filter includes all years represented in record dates; the annual timeline remains focused on 2011–2026.
- Wikimedia Commons images are search results, not verified illustrations of an article. Check relevance, attribution, and the item-specific license before reuse.
- This is a static prototype, not a publishing or account system. There is no server-side identity, editorial workflow, or synchronized storage.
