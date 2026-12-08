      // ---------- top-level computed view model ----------
      // Closed packages are the ones whose Supplier Selection Scope sits in the "Closed
      // packages" group; they get their own section at the bottom. Everything else is active.
      var CLOSED_GROUP_ID = "group_mm5zx8vr";
      var DAY_MS = 86400000;

      function daysFromToday(dt) {
        return Math.round((dt - TODAY) / DAY_MS);
      }
      function duePill(dt) {
        var n = daysFromToday(dt);
        if (n < 0) return { text: Math.abs(n) + "d overdue", tone: "red" };
        if (n === 0) return { text: "due today", tone: "orange" };
        if (n <= 7) return { text: "due in " + n + "d", tone: "orange" };
        return { text: "due in " + n + "d", tone: "neutral" };
      }

      // Things someone needs to do on an active package, each with its due date.
      function packageActions(r) {
        var out = [];
        var add = function (what, due, detail) {
          var dt = due ? d(due) : null;
          if (dt) out.push({ what: what, due: dt, detail: detail || "" });
        };
        if (!r.act && r.plan) add("Send RFQ", r.plan, "RFQ planned");
        var agg = r.quoteAgg || {};
        if (r.quoteReqd && agg.awaitingLabel)
          add("Chase quotes", r.quoteReqd, agg.awaitingLabel);
        if (!r.poPlaced && (r.poRequired || r.cco))
          add("Place PO", r.poRequired || r.cco, r.poRequired ? "PO required" : "critical call-off");
        if (!r.orderPlaced && r.orderRequired)
          add("Place order", r.orderRequired, "order required");
        (r.callOffs || []).forEach(function (co) {
          if (co.plannedIssue && !co.actualIssue)
            add("Issue call-off", co.plannedIssue, co.name);
        });
        return out;
      }

      // Why a package has no timeline (same order of checks as the card's message).
      function qualityReason(r, p) {
        if (p.hasData || p.pa) return null; // bars can be drawn from the dates that exist
        if (r.empty && /No linked Supplier Selection/i.test(r.empty)) return "Not linked to a Supplier Selection element";
        if (r.empty && /no parent Scope/i.test(r.empty)) return "Supplier Selection element has no parent Scope";
        if (r.empty && /No planned RFQ/i.test(r.empty)) return "No planned RFQ date on the Scope";
        if (!r.site) return "No Site Install date";
        if (!r.cco) return "No planned PO Required (critical call-off) date on the Scope";
        return "Fewer than two dates set (planned or actual)";
      }

      // Closed package outcome: was the PO placed by PO Required (or critical call-off)?
      function closedOutcome(r) {
        var placed = r.poPlaced ? d(r.poPlaced) : null;
        var due = r.poRequired ? d(r.poRequired) : r.cco ? d(r.cco) : null;
        if (!placed) return { key: "nopo", label: "No PO date", note: "PO Placed is blank" };
        if (!due) return { key: "noref", label: "Can't assess", note: "No PO Required or critical call-off date" };
        var late = Math.round((placed - due) / DAY_MS);
        return late <= 0
          ? { key: "ontime", label: "PO placed on time", note: "placed " + fmt(placed) + " · required " + fmt(due) }
          : { key: "late", label: "PO placed late", note: late + "d late · placed " + fmt(placed) + " · required " + fmt(due) };
      }

      // Darker version of a #rrggbb colour (for the tile gradients and borders).
      function shade(hex, amount) {
        var m = /^#([0-9a-f]{6})$/i.exec(hex);
        if (!m) return hex;
        var n = parseInt(m[1], 16);
        var c = [n >> 16, (n >> 8) & 255, n & 255].map(function (x) {
          return Math.round(x * (1 - amount)).toString(16).padStart(2, "0");
        });
        return "#" + c.join("");
      }

      function computeView() {
        var pairs = DATA.map(function (r) {
          return { r: r, p: buildPkg(r), closed: r.groupId === CLOSED_GROUP_ID };
        });

        var words = String(state.query || "").toLowerCase().split(/\s+/).filter(Boolean);
        var matchesSearch = function (p) {
          if (!words.length) return true;
          var hay = ((p.code || "") + " " + (p.name || "")).toLowerCase();
          return words.every(function (w) { return hay.indexOf(w) > -1; });
        };
        var matchesProject = function (p) {
          return state.project === "all" || p.project === state.project;
        };

        var activePairs = pairs.filter(function (x) { return !x.closed && matchesProject(x.p); });
        var shownActive = activePairs.filter(function (x) { return matchesSearch(x.p); });
        var visible = shownActive
          .map(function (x) { return x.p; })
          .filter(function (p) { return !state.filter || p.statusKey === state.filter; });

        // Project options come from the live data, never a hardcoded list.
        var projectOptions = [];
        DATA.forEach(function (r) {
          if (r.project && projectOptions.indexOf(r.project) === -1) projectOptions.push(r.project);
        });
        projectOptions.sort(function (a, b) { return a.localeCompare(b); });

        // Worst status first, then least float (the former default sort).
        var cmp = function (a, b) {
          return a.rank - b.rank || (a.cco ? a.float : 0) - (b.cco ? b.float : 0);
        };

        var groups = ORDER.map(function (k) {
          var items = visible.filter(function (p) { return p.statusKey === k; }).sort(cmp);
          var closedG = !!state.closed[k];
          var worst = items.length ? items.slice().sort(function (a, b) { return a.float - b.float; })[0] : null;
          return {
            key: k,
            label: S[k].label,
            color: S[k].color,
            count: items.length,
            packages: items,
            open: !closedG,
            hint:
              worst && worst.hasData
                ? worst.float < 0
                  ? "tightest: " + Math.abs(worst.float) + " days past critical call-off"
                  : "tightest float " + worst.float + " days"
                : k === "none" ? "missing data" : "",
            headerStyle:
              "width: 100%; display: flex; align-items: center; gap: 12px; padding: 11px 16px; background: " +
              S[k].block + "; border: none; border-radius: var(--radius); cursor: pointer; text-align: left; color: #fff;",
          };
        }).filter(function (g) { return g.count > 0; });

        // Summary tiles: active packages in the selected project, with week-on-week trend.
        var counts = {};
        ORDER.forEach(function (k) { counts[k] = 0; });
        activePairs.forEach(function (x) { counts[x.p.statusKey]++; });
        var prev = trendPrevious(); // null until a snapshot from 7+ days ago exists
        var stats = ORDER.map(function (k) {
          var active = state.filter === k;
          var trend = null;
          if (prev && typeof prev[k] === "number") {
            var diff = counts[k] - prev[k];
            // Same wording as the Design Packages Timeline tiles.
            trend = {
              text: diff === 0 ? "→ 0 vs last week" : (diff > 0 ? "↑ +" : "↓ −") + Math.abs(diff) + " vs last week",
            };
          }
          return {
            key: k,
            label: S[k].label,
            color: S[k].color,
            count: counts[k],
            trend: trend,
            // Same tile style as the Design Packages Timeline: gradient, centred, compact.
            style:
              "background: linear-gradient(135deg, " + S[k].block + ", " + shade(S[k].block, 0.18) + "); border-color: " +
              shade(S[k].block, 0.22) + "; box-shadow: " + (active ? "0 0 0 3px rgba(0,115,234,0.55)" : "0 3px 10px rgba(7, 24, 39, 0.1)") +
              "; opacity: " + (state.filter && !active ? "0.45" : "1") + ";",
          };
        });

        // Actions across the active packages on screen (project + search), by urgency.
        var buckets = { overdue: [], week: [], month: [] }, later = 0;
        shownActive.forEach(function (x) {
          packageActions(x.r).forEach(function (a) {
            var n = daysFromToday(a.due);
            var item = { id: x.r.id, code: x.p.code, name: x.p.name, what: a.what, detail: a.detail, due: a.due, dueText: fmt(a.due), pill: duePill(a.due), n: n };
            if (n < 0) buckets.overdue.push(item);
            else if (n <= 7) buckets.week.push(item);
            else if (n <= 30) buckets.month.push(item);
            else later++;
          });
        });
        Object.keys(buckets).forEach(function (k) {
          buckets[k].sort(function (a, b) { return a.due - b.due || (a.code + a.name).localeCompare(b.code + b.name); });
        });
        var actionTotal = buckets.overdue.length + buckets.week.length + buckets.month.length;

        // Data-quality note: active packages (selected project) that can't draw a timeline.
        var reasons = {}, qualityCount = 0;
        activePairs.forEach(function (x) {
          var why = qualityReason(x.r, x.p);
          if (!why) return;
          qualityCount++;
          (reasons[why] = reasons[why] || []).push({ id: x.r.id, label: (x.p.code ? x.p.code + " — " : "") + x.p.name });
        });

        // Closed packages (project + search), grouped by outcome.
        var closedOrder = ["late", "ontime", "nopo", "noref"];
        var closedGroups = {};
        pairs.forEach(function (x) {
          if (!x.closed || !matchesProject(x.p) || !matchesSearch(x.p)) return;
          var o = closedOutcome(x.r);
          (closedGroups[o.key] = closedGroups[o.key] || { key: o.key, label: o.label, items: [] }).items.push({ p: x.p, note: o.note });
        });
        var closed = closedOrder
          .filter(function (k) { return closedGroups[k]; })
          .map(function (k) {
            closedGroups[k].items.sort(function (a, b) { return (a.p.code + a.p.name).localeCompare(b.p.code + b.p.name); });
            return closedGroups[k];
          });
        var closedCount = closed.reduce(function (n, g) { return n + g.items.length; }, 0);

        var anyClosed = ORDER.some(function (k) { return state.closed[k]; });

        return {
          stats: stats,
          counts: counts,
          groups: groups,
          noResults: groups.length === 0,
          projectOptions: projectOptions,
          toggleAllLabel: anyClosed ? "Expand all" : "Collapse all",
          anyClosed: anyClosed,
          actions: { buckets: buckets, total: actionTotal, later: later, open: !!state.actionsOpen },
          quality: {
            count: qualityCount,
            groups: Object.keys(reasons).sort().map(function (k) { return { reason: k, items: reasons[k] }; }),
          },
          closed: { groups: closed, count: closedCount, open: !!state.closedOpen },
          legend: [
            { label: "Supplier selection (planned)", swatch: "linear-gradient(90deg, " + SEGC.planned + ", " + SEGC.buffer + ")" },
            { label: "PO required → site install (planned, status colour)", swatch: S.mitigation.block },
            { label: "Actual progress", swatch: "#1565c0" },
            { label: "Still to come", swatch: "#9ca3af" },
          ],
          statusKey: ORDER.map(function (k) {
            return {
              label: S[k].label,
              style:
                "font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 999px; color: #fff; background: " +
                S[k].color + ";",
            };
          }),
          footNote:
            "Live from Material Orders and Commercial | Supplier Selection. Today " +
            fmt(TODAY) +
            ". Dates calculated backwards from Site Install: − lead time = critical call-off, − approval = planned call-off, − analysis & bid period = RFQ issue.",
        };
      }
