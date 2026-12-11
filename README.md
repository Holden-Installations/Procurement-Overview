# Procurement Overview

A read-only monday board view on Material Orders. The commercial team sees one card per work package, grouped by
Procurement State, with the milestones from RFQ to bid return, analysis, decision, PO, call-off and delivery
(planned against actual), float to critical, the latest quote per supplier, and the linked call-offs and purchase
orders. It also lists milestones due in the next 30 days, and can be filtered by project and downloaded as PDF.

| | |
|---|---|
| App ID | 11970643 |
| Hosted on | Material Orders (Procurement Overview view) |
| Used by | Commercial team |

## Files

| File | What it holds |
|---|---|
| `index.html` | Page layout; loads the scripts below in order |
| `css/styles.css` | All styles |
| `js/monitoring.js` | Error monitoring: sends errors to the central Error Ingest workflow (loaded first) |
| `js/monday-api.js` | monday SDK connection, API version, monitoring set-up and API call queue |
| `js/utils.js` | Column-by-title lookup and small helpers |
| `js/config.js` | Column IDs and settings |
| `js/state.js` | App state and today's date |
| `js/data-loader.js` | Loads packages, call-offs, purchase orders and supplier selection data |
| `js/timeline.js` | Per-package milestone timeline |
| `js/view-model.js` | Grouping and figures for the page |
| `js/render.js` | HTML builders and page rendering |
| `js/events.js` | Clicks and inputs |
| `js/demo.js` | Demo data, used only when the page is opened with `?demo` outside monday |
| `js/app.js` | Start-up (loaded last) |

The load order is set in the list near the end of `index.html`. All files share one scope, so a new top-level name
must not reuse one from another file.

Filters are remembered per board in app storage.

## monday.com API version

All monday.com calls use API version **2026-07**, the same as the n8n workflows (handover document, Section 9.1).
It is set once with `monday.setApiVersion("2026-07")` straight after the SDK is created in `js/monday-api.js`.
The monday SDK is loaded from jsDelivr, pinned to `monday-sdk-js@0.5.9`.

To move to a newer API version, change that line, test on a test board, and release.

## Deploying

Pushing to `main` deploys through `.github/workflows/deploy.yml`, which calls Holden's shared monday deploy
workflow (`Holden-Installations/shared-workflows`, `monday-deploy.yml`). Pull requests to `main` run it too, and
it can be started by hand from the Actions tab. It needs the `MONDAY_API_TOKEN` repository secret.

`index.html` adds a fresh `?v=` stamp to the CSS and script files on every load, so browsers always fetch the
latest copy; there is no stamp to bump.

Release steps (handover document, Section 8.7.5):
1. Make the change on a branch and open a pull request.
2. Test it against a test board.
3. Merge; the pipeline deploys it to monday code as a new app version.
4. Tag the release and record it in the app version register (handover document, Section 9.3).
