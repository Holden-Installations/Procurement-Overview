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
        } else if (action === "toggle-row") {
          var rid = el.dataset.id;
          setState(function (s) {
            return { expanded: Object.assign({}, s.expanded, { [rid]: !s.expanded[rid] }) };
          });
        } else if (action === "toggle-actions") {
          setState(function (s) { return { actionsOpen: !s.actionsOpen }; });
        } else if (action === "actions-all") {
          var ak = el.dataset.key;
          setState(function (s) { return { actionsAll: Object.assign({}, s.actionsAll, { [ak]: !s.actionsAll[ak] }) }; });
        } else if (action === "toggle-closed") {
          setState(function (s) { return { closedOpen: !s.closedOpen }; });
        } else if (action === "goto-pkg") {
          goToPackage(el.dataset.id);
        } else if (action === "download-pdf") {
          downloadOverviewPdf(el);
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

      // Package search box: filter as you type.
      document.addEventListener("input", function (e) {
        if (e.target.id === "query-input") setState({ query: e.target.value });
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

      // Remember whether the data-quality list is open (it is a native <details>).
      document.addEventListener("toggle", function (e) {
        if (e.target && e.target.dataset && e.target.dataset.details === "quality")
          state.qualityOpen = e.target.open;
      }, true);

      // Jump to a package (from Actions or the data-quality list): open its section,
      // expand its row and scroll to it.
      function goToPackage(id) {
        var r = DATA.filter(function (x) { return String(x.id) === String(id); })[0];
        if (!r) return;
        var isClosed = r.groupId === CLOSED_GROUP_ID;
        var patch = function (s) {
          var closedMap = Object.assign({}, s.closed);
          var key = (S[r.st] || S.none).key;
          closedMap[key] = false;
          return {
            filter: s.filter && s.filter !== key ? null : s.filter,
            closed: closedMap,
            closedOpen: isClosed ? true : s.closedOpen,
            expanded: Object.assign({}, s.expanded, { [r.id]: true }),
          };
        };
        setState(patch);
        var target = document.getElementById("pkg-" + r.id);
        if (!target && state.query) { setState({ query: "" }); target = document.getElementById("pkg-" + r.id); }
        if (target) {
          target.scrollIntoView({ block: "start", behavior: "smooth" });
          target.classList.add("pr-flash");
          setTimeout(function () { target.classList.remove("pr-flash"); }, 1600);
        }
      }

      // ---------- hover date line on any timeline track ----------
      var hoverLine = null, hoverLabel = null;
      var HOVER_FMT = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
      function hideHover() {
        if (hoverLine) hoverLine.style.display = "none";
        if (hoverLabel) hoverLabel.style.display = "none";
      }
      document.addEventListener("mousemove", function (e) {
        var track = e.target.closest && e.target.closest(".tl-track[data-lo]");
        if (!track) return hideHover();
        var rect = track.getBoundingClientRect();
        if (!rect.width) return hideHover();
        var lo = Number(track.dataset.lo), hi = Number(track.dataset.hi);
        var frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        var day = new Date(lo + frac * (hi - lo));
        day.setHours(0, 0, 0, 0);
        // Near a milestone (within 7px)? Snap to it and show its name.
        var x = e.clientX, names = null;
        if (track.dataset.marks) {
          var best = null;
          track.dataset.marks.split(";").forEach(function (part) {
            var i = part.indexOf("|");
            if (i < 0) return;
            var t = Number(part.slice(0, i)), label = part.slice(i + 1);
            var mx = rect.left + ((t - lo) / (hi - lo)) * rect.width;
            var dist = Math.abs(mx - e.clientX);
            if (dist <= 7) {
              if (!best || dist < best.dist - 0.5) best = { dist: dist, x: mx, t: t, labels: [label] };
              else if (Math.abs(t - best.t) < 43200000) best.labels.push(label);
            }
          });
          if (best) { x = best.x; day = new Date(best.t); names = best.labels.join(" + "); }
        }
        if (!hoverLine) {
          hoverLine = document.createElement("div");
          hoverLine.className = "tl-hover-line";
          hoverLabel = document.createElement("div");
          hoverLabel.className = "tl-hover-label";
          document.body.appendChild(hoverLine);
          document.body.appendChild(hoverLabel);
        }
        hoverLine.style.cssText = "display:block;left:" + x + "px;top:" + (rect.top - 3) + "px;height:" + (rect.height + 6) + "px;";
        hoverLabel.innerHTML = names
          ? "<b>" + esc(names) + "</b> · " + esc(HOVER_FMT.format(day))
          : esc(HOVER_FMT.format(day));
        hoverLabel.style.display = "block";
        var lw = hoverLabel.offsetWidth;
        hoverLabel.style.left = Math.max(4, Math.min(window.innerWidth - lw - 4, x - lw / 2)) + "px";
        hoverLabel.style.top = Math.max(4, rect.top - 26) + "px";
      });
      document.addEventListener("scroll", hideHover, true);

