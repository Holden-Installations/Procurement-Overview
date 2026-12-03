      // ---------- event delegation ----------
      document.addEventListener("click", function (e) {
        var el = e.target.closest("[data-action]");
        if (!el) return;
        var action = el.dataset.action;
        if (action === "filter") {
          var k = el.dataset.key;
          setState(function (s) {
            return { filter: s.filter === k ? null : k };
          });
        } else if (action === "toggle-group") {
          var gk = el.dataset.key;
          setState(function (s) {
            return {
              closed: Object.assign({}, s.closed, { [gk]: !s.closed[gk] }),
            };
          });
        } else if (action === "toggle-all") {
          setState(function (s) {
            var anyClosed = ORDER.some(function (k) {
              return s.closed[k];
            });
            return {
              closed: anyClosed
                ? {}
                : ORDER.reduce(function (o, k) {
                    o[k] = true;
                    return o;
                  }, {}),
            };
          });
        } else if (action === "toggle-breakdown") {
          var code = el.dataset.code;
          setState(function (s) {
            return {
              open: Object.assign({}, s.open, { [code]: !s.open[code] }),
            };
          });
        } else if (action === "toggle-ss") {
          var sid = el.dataset.code;
          setState(function (s) {
            // Default is collapsed (anything other than explicit false counts as collapsed) -
            // flip relative to that, not relative to a bare truthy/falsy check.
            var currentlyCollapsed = s.ssCollapsed[sid] !== false;
            return {
              ssCollapsed: Object.assign({}, s.ssCollapsed, {
                [sid]: !currentlyCollapsed,
              }),
            };
          });
        } else if (action === "toggle-calloffs") {
          var ccode = el.dataset.code;
          setState(function (s) {
            return {
              coOpen: Object.assign({}, s.coOpen, {
                [ccode]: !s.coOpen[ccode],
              }),
            };
          });
        } else if (action === "retry") {
          setState({ loading: true, error: null });
          loadData();
        } else if (action === "refresh") {
          var now = Date.now();
          if (now - lastRefreshTime < MIN_REFRESH_INTERVAL_MS) return;
          lastRefreshTime = now;
          setState({ loading: true, error: null });
          loadData();
        }
      });

      document.addEventListener("change", function (e) {
        if (e.target.id === "sort-select") setState({ sort: e.target.value });
        else if (e.target.id === "package-select")
          setState({ pkg: e.target.value });
        else if (e.target.id === "project-select")
          setState({ project: e.target.value });
        else if (e.target.id === "group-select")
          setState({ pkgGroup: e.target.value });
      });

      // ---------- tooltip (delegated, no full re-render on mousemove) ----------
      var tipEl = document.getElementById("tooltip");
      document.addEventListener("mousemove", function (e) {
        var el = e.target.closest(".tip-hover");
        if (!el) {
          tipEl.style.display = "none";
          return;
        }
        tipEl.querySelector(".tt-title").textContent =
          el.dataset.tipTitle || "";
        tipEl.querySelector(".tt-body").textContent = el.dataset.tipBody || "";
        var x = Math.min(e.clientX + 14, window.innerWidth - 300);
        tipEl.style.left = x + "px";
        tipEl.style.top = e.clientY + 16 + "px";
        tipEl.style.display = "block";
      });
      document.addEventListener(
        "mouseleave",
        function (e) {
          if (e.target === document.documentElement)
            tipEl.style.display = "none";
        },
        true,
      );

