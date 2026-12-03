      // ---------- top-level computed view model ----------
      function computeView() {
        var all = DATA.map(buildPkg);
        var matchesPkg = function (p) {
          if (state.pkg === "all") return true;
          return p.name === state.pkg;
        };
        var matchesProject = function (p) {
          if (state.project === "all") return true;
          return p.project === state.project;
        };
        var matchesGroup = function (p) {
          if (state.pkgGroup === "all") return true;
          return p.groupId === state.pkgGroup;
        };
        var visible = all.filter(function (p) {
          return (
            (!state.filter || p.statusKey === state.filter) &&
            matchesPkg(p) &&
            matchesProject(p) &&
            matchesGroup(p)
          );
        });

        // Package options come from the live data — one entry per package, code-prefixed.
        var packageOptions = all
          .map(function (p) {
            return {
              value: p.name,
              label: (p.code ? p.code + " — " : "") + p.name,
            };
          })
          .sort(function (a, b) {
            return a.label.localeCompare(b.label);
          });

        // Project options come from the live data, never a hardcoded list.
        var projectOptions = [];
        DATA.forEach(function (r) {
          if (r.project && projectOptions.indexOf(r.project) === -1)
            projectOptions.push(r.project);
        });
        projectOptions.sort(function (a, b) {
          return a.localeCompare(b);
        });

        var cmp = {
          severity: function (a, b) {
            return (
              a.rank - b.rank || (a.cco ? a.float : 0) - (b.cco ? b.float : 0)
            );
          },
          critical: function (a, b) {
            return (
              (a.cco ? a.cco.getTime() : 8e12) -
              (b.cco ? b.cco.getTime() : 8e12)
            );
          },
          site: function (a, b) {
            return (
              (a.site ? a.site.getTime() : 8e12) -
              (b.site ? b.site.getTime() : 8e12)
            );
          },
          float: function (a, b) {
            return a.float - b.float;
          },
          name: function (a, b) {
            return a.name.localeCompare(b.name);
          },
        }[state.sort];

        var groups = ORDER.map(function (k) {
          var items = visible
            .filter(function (p) {
              return p.statusKey === k;
            })
            .sort(cmp);
          var closed = !!state.closed[k];
          var worst = items.length
            ? items.slice().sort(function (a, b) {
                return a.float - b.float;
              })[0]
            : null;
          return {
            key: k,
            label: S[k].label,
            color: S[k].color,
            count: items.length,
            packages: items,
            open: !closed,
            chevron: closed ? "▸ Expand" : "▾ Collapse",
            hint:
              worst && worst.hasData
                ? worst.float < 0
                  ? "tightest: " +
                    Math.abs(worst.float) +
                    " days past critical call-off"
                  : "tightest float " + worst.float + " days"
                : k === "none"
                  ? "missing data"
                  : "",
            headerStyle:
              "width: 100%; display: flex; align-items: center; gap: 12px; padding: 11px 16px; background: " +
              S[k].block +
              "; border: none; border-radius: var(--radius); cursor: pointer; text-align: left; color: #fff;",
          };
        }).filter(function (g) {
          return g.count > 0;
        });

        var stats = ORDER.map(function (k) {
          var count = all.filter(function (p) {
            return p.statusKey === k;
          }).length;
          var active = state.filter === k;
          return {
            key: k,
            label: S[k].label,
            color: S[k].color,
            count: count,
            style:
              "padding: 14px 16px 16px; cursor: pointer; text-align: left; color: #fff; border: none; border-radius: var(--radius); background: " +
              S[k].block +
              "; box-shadow: " +
              (active
                ? "0 0 0 3px rgba(0,115,234,0.55)"
                : "var(--shadow-card)") +
              "; opacity: " +
              (state.filter && !active ? "0.45" : "1") +
              ";",
          };
        });

        var anyClosed = ORDER.some(function (k) {
          return state.closed[k];
        });

        return {
          stats: stats,
          groups: groups,
          noResults: groups.length === 0,
          packageOptions: packageOptions,
          projectOptions: projectOptions,
          toggleAllLabel: anyClosed ? "Expand all" : "Collapse all",
          anyClosed: anyClosed,
          legend: [
            { label: "Bid period · lead time", swatch: SEGC.planned },
            { label: "Analysis & negotiation", swatch: SEGC.buffer },
            { label: "Call-off missed", swatch: BEYOND },
            { label: "Actual progress", swatch: SEGC.done },
            { label: "Remaining to plan", swatch: "#e6e9ef" },
          ],
          statusKey: ORDER.map(function (k) {
            return {
              label: S[k].label,
              style:
                "font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 999px; color: #fff; background: " +
                S[k].color +
                ";",
            };
          }),
          footNote:
            "Live from Commercial | Procurement and Commercial | Supplier Selection. Today " +
            fmt(TODAY) +
            ". Dates calculated backwards from Site Install: − lead time = critical call-off, − approval = planned call-off, − analysis & bid period = RFQ issue.",
        };
      }

