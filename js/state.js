      var TODAY = new Date();
      TODAY.setHours(0, 0, 0, 0);

      // Status is no longer calculated in the app: n8n writes the live value to COL_STATUS on
      // each Procurement item, and loadData() maps that label through LABEL_TO_KEY.

      // ---------- app state ----------
      var DATA = [];
      var lastRefreshTime = 0;
      var MIN_REFRESH_INTERVAL_MS = 4000;
      // project: 'all' or an exact project name.
      // ssCollapsed: Supplier Selection (Bar 1) collapse, keyed by p.code — expanded by default.
      // coOpen: call-off tier expansion, keyed by package code — same persistence pattern as
      // `open` (supplier breakdown), so a filter change or re-render never collapses it.
      var state = {
        pkg: "all",
        query: "", // package search box (matches code or name, any case)
        expanded: {}, // compact rows opened into full cards, keyed by package id
        actionsOpen: false, // Actions section starts collapsed
        actionsAll: {}, // Actions groups showing every item instead of the first 5
        closedOpen: false,
        qualityOpen: false,
        sort: "severity",
        filter: null,
        project: "all",
        pkgGroup: "all",
        // Status sections start collapsed (click a header, or "Expand all", to open).
        closed: ORDER.reduce(function (o, k) { o[k] = true; return o; }, {}),
        open: {},
        coOpen: {},
        ssCollapsed: {},
        loading: true,
        error: null,
      };
      var DEMO = false;

      function setState(patch) {
        state = Object.assign(
          {},
          state,
          typeof patch === "function" ? patch(state) : patch,
        );
        render();
      }

