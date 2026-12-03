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
        sort: "severity",
        filter: null,
        project: "all",
        pkgGroup: "all",
        closed: {},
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

