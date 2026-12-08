      // ---------- per-package build (ported from design logic) ----------
      // PERF: a card only depends on its package data, today's date and its own three
      // expand/collapse settings, so it is rebuilt only when one of those changes, not on
      // every click anywhere on the page.
      var buildPkgCache = new WeakMap();
      function buildPkg(r) {
        var key =
          TODAY.getTime() +
          "|" + (state.ssCollapsed[r.id] !== false) +
          "|" + !!state.coOpen[r.code || r.name] +
          "|" + !!state.open[r.code];
        var hit = buildPkgCache.get(r);
        if (hit && hit.key === key) return hit.p;
        var p = buildPkgUncached(r);
        buildPkgCache.set(r, { key: key, p: p });
        return p;
      }
      function buildPkgUncached(r) {
        var st = S[r.st];
        var plan = d(r.plan),
          pco = d(r.pco),
          cco = d(r.cco),
          act = d(r.act);
        // One card = one Procurement package; its own site install date.
        var site = r.site ? d(r.site) : null;
        // pco (Planned
        // CO / Submit Analysis for Approval) is intentionally NOT required here — it's
        // deprioritized/unvalidated per the client and only ever used as a fallback marker
        // position below, never as a hard requirement for the timeline to render.
        var hasData = !!(plan && cco && site);
        var p = {
          id: r.id,
          code: r.code,
          name: r.name,
          status: st.label,
          statusKey: st.key,
          rank: st.rank,
          site: site,
          cco: cco,
          hasData: hasData,
          isEmpty: !hasData,
          emptyMsg: r.empty || "Timeline unavailable.",
          pillStyle:
            "font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 999px; color: #fff; white-space: nowrap; background: " +
            st.color +
            ";",
          float: hasData ? daysBetween(TODAY, cco) : 9999,
          project: r.project,
          groupId: r.groupId,
        };

        var facts = [
          { k: "Site install", v: fmt(site) },
          { k: "Critical call-off", v: fmt(cco) },
          {
            k: "RFQ planned / actual",
            v: fmt(plan) + " / " + (act ? fmt(act) : "not sent"),
          },
        ];
        if (hasData) {
          var fl = daysBetween(TODAY, cco);
          facts.push({
            k: "Float to critical",
            v: fl < 0 ? Math.abs(fl) + " days overdue" : fl + " days",
            style:
              "font-weight: 700; color: " +
              (fl < 0
                ? "#df2f4a"
                : fl < 30
                  ? "#b06a12"
                  : "var(--color-neutral-900)") +
              ";",
          });
        }
        p.facts = facts;

        // ---------- PO badge ----------
        // The linked Purchase Orders item's Name IS the PO reference. A Placeholder row is
        // rendered muted so it can't be mistaken for a real, issued PO number.
        var poList = r.purchaseOrders || [];
        if (poList.length) {
          var first = poList[0];
          var extra = poList.length - 1;
          p.po = {
            label: first.name + (extra > 0 ? "  +" + extra + " more" : ""),
            style: first.placeholder
              ? "font-size: 11.5px; font-weight: 600; padding: 1px 8px; border-radius: 4px; white-space: nowrap; color: var(--color-neutral-600); border: 1px dashed var(--color-neutral-400);"
              : "font-size: 11.5px; font-weight: 700; padding: 1px 8px; border-radius: 4px; white-space: nowrap; color: var(--color-accent-700); background: var(--color-accent-100); border: 1px solid var(--color-accent-400);",
            tipTitle: first.placeholder
              ? "Placeholder — no PO issued yet"
              : "Purchase order",
            tipBody: poList
              .map(function (po) {
                return po.name + (po.status ? " · " + po.status : "");
              })
              .join("   |   "),
          };
        }

        if (hasData) {
          var bidReturn = r.quoteReqd ? d(r.quoteReqd) : null;
          var hasBid = !!(bidReturn && bidReturn > plan && bidReturn < pco);

          // Reuses the same aggregate computed once in loadData() — never recomputed here,
          // so this marker can't drift from what the status calculation actually used.
          var latestQuote = r.quoteAgg ? r.quoteAgg.latest : null;
          var awaitingLabel = r.quoteAgg ? r.quoteAgg.awaitingLabel : null;

          // ONE shared axis for EVERY bar in the card — Supplier Selection, Procurement and
          // every call-off mini-bar — so a day is the same pixel width in each, the handoff
          // date (Critical CO) sits at the same x, and every "today" line lines up vertically.
          // Both ends stretch to cover the call-off dates too, otherwise a call-off issued
          // before the RFQ or required after site install would clamp to the edge.
          var coList = r.callOffs || [];
          // Bar 1 collapsed → anchor the axis at cco (where Bar 2 starts) instead of the RFQ
          // dates, so Bar 2 and its call-offs re-scale to the full card width. axisLate unchanged.
          // Keyed on r.id (the actual Procurement item id), not r.code — code is a shared
          // project prefix (e.g. "2026-165"), identical across every package in the same
          // project, which previously made one card's toggle collapse every sibling card
          // too. Default is collapsed (anything other than an explicit `false` counts as
          // collapsed), per request — most cards never need Bar 1 open after setup.
          var isCollapsed = state.ssCollapsed[r.id] !== false;
          var axisEarly = isCollapsed
            ? [cco, TODAY]
            : [plan, act || plan, TODAY];
          var axisLate = [site, TODAY];
          if (r.confirmedDelivery && d(r.confirmedDelivery))
            axisLate.push(d(r.confirmedDelivery));
          // Call-off issue dates stretch the axis too, so a call-off planned before the RFQ
          // (or issued late) can't clamp against the edge of the shared axis.
          coList.forEach(function (co) {
            [co.plannedIssue, co.actualIssue].forEach(function (s) {
              var dt = s ? d(s) : null;
              if (dt) {
                axisEarly.push(dt);
                axisLate.push(dt);
              }
            });
          });
          var lo = new Date(Math.min.apply(null, axisEarly) - 6 * 86400000);
          var hi = new Date(Math.max.apply(null, axisLate) + 8 * 86400000);
          // Hover date line: the card's tracks carry their axis (see render.js).
          p.axis = { lo: lo.getTime(), hi: hi.getTime() };
          var span = hi - lo;
          var pos = function (dt) {
            return ((dt - lo) / span) * 100;
          };
          var cl = function (v) {
            return Math.max(0, Math.min(100, v));
          };

          var seg = function (a, b, bg, label, note) {
            var l = cl(pos(a)),
              w = cl(pos(b)) - l;
            if (w <= 0) return null;
            return {
              style:
                "position: absolute; top: 0; bottom: 0; left: " +
                l.toFixed(2) +
                "%; width: " +
                w.toFixed(2) +
                "%; background: " +
                bg +
                "; cursor: default;",
              tipTitle: label,
              tipBody:
                fmt(a) +
                " → " +
                fmt(b) +
                "  ·  " +
                daysBetween(a, b) +
                " days" +
                (note ? "  ·  " + note : ""),
            };
          };

          var overlay = function (from, barStart, barEnd, title, note) {
            if (!from) return null;
            var s0 = new Date(Math.max(from, barStart));
            var e0 = new Date(Math.min(TODAY, barEnd));
            if (e0 <= s0) return null;
            var l = cl(pos(s0)),
              w = cl(pos(e0)) - l;
            if (w <= 0) return null;
            return {
              style:
                "position: absolute; bottom: 0; height: 8px; left: " +
                l.toFixed(2) +
                "%; width: " +
                w.toFixed(2) +
                "%; background: " +
                SEGC.done +
                ";",
              tipTitle: title,
              tipBody:
                fmt(from) +
                " → today  ·  " +
                daysBetween(from, TODAY) +
                " days elapsed" +
                (note ? "  ·  " + note : ""),
            };
          };

          var rule = function (dt, strong) {
            return {
              style:
                "position: absolute; top: -1px; bottom: -1px; width: " +
                (strong ? "2px" : "1px") +
                "; left: " +
                cl(pos(dt)).toFixed(2) +
                "%; background: " +
                (strong ? "#323338" : "rgba(255,255,255,0.65)") +
                ";",
            };
          };

          var mk = function (label, dt, color, priority, opts) {
            var m = {
              label: label,
              dt: dt,
              color: color,
              l: cl(pos(dt)),
              priority: priority == null ? 9 : priority,
            };
            if (opts) {
              m.dateText = opts.dateText;
              m.placeholder = opts.placeholder;
            }
            return m;
          };

          var lay = function (arr, isAbove) {
            // Lanes are claimed by importance, not left-to-right, and grow dynamically —
            // a fixed 2-lane cap forced any 3rd close marker back into lane 0, fusing
            // its text with whatever was already there.
            var lanes = [];
            var clear = function (lane, l) {
              return lanes[lane].every(function (x) {
                return Math.abs(x - l) >= 13;
              });
            };
            arr
              .slice()
              .sort(function (a, b) {
                return a.priority - b.priority || a.l - b.l;
              })
              .forEach(function (m) {
                var row = 0;
                while (lanes[row] && !clear(row, m.l)) row++;
                if (!lanes[row]) lanes[row] = [];
                lanes[row].push(m.l);
                m.row = row;
              });
            return arr
              .slice()
              .sort(function (a, b) {
                return a.l - b.l;
              })
              .map(function (m) {
                var row = m.row;
                var tx = m.l < 8 ? "0" : m.l > 92 ? "-100%" : "-50%";
                var ta = m.l < 8 ? "left" : m.l > 92 ? "right" : "center";
                var off = row * 32;
                var vpos = isAbove
                  ? "bottom: " + (10 + off) + "px;"
                  : "top: " + (10 + off) + "px;";
                return {
                  row: row,
                  label: m.label,
                  date: m.dateText != null ? m.dateText : fmt(m.dt),
                  color: m.color,
                  placeholder: !!m.placeholder,
                  style:
                    "position: absolute; " +
                    vpos +
                    " left: " +
                    m.l.toFixed(2) +
                    "%; transform: translateX(" +
                    tx +
                    "); text-align: " +
                    ta +
                    ";",
                  leaderStyle:
                    "position: absolute; left: " +
                    m.l.toFixed(2) +
                    "%; width: 1px; height: " +
                    (10 + off) +
                    "px; background: " +
                    m.color +
                    "; opacity: " +
                    (m.placeholder ? "0.3" : "0.55") +
                    "; " +
                    (isAbove ? "bottom: 0;" : "top: 0;"),
                };
              });
          };

          // Label gutters grow with the number of lanes actually used, so a bar that stacks
          // three same-date markers doesn't clip them against the bar above it.
          var gutter = function (marks) {
            var maxRow = 0;
            marks.forEach(function (m) {
              if (m.row > maxRow) maxRow = m.row;
            });
            return Math.max(76, 10 + maxRow * 32 + 34);
          };

          // ---------- Bar 1 — Supplier Selection: Issue RFQ → Supplier Decision ----------
          // Reads the resolved Scope's planned dates and this package's own Element's suppliers.
          var supplierSelectionBar = function () {
            var b1Segs = hasBid
              ? [
                  seg(
                    plan,
                    bidReturn,
                    SEGC.planned,
                    "Bid period",
                    "RFQ issue to bid return",
                  ),
                  seg(
                    bidReturn,
                    cco,
                    "linear-gradient(90deg, " +
                      SEGC.buffer +
                      ", " +
                      BEYOND +
                      ")",
                    "Bid return to critical call-off",
                    "internal contingency before the hard deadline",
                  ),
                ]
              : [
                  seg(
                    plan,
                    cco,
                    "linear-gradient(90deg, " +
                      SEGC.planned +
                      ", " +
                      SEGC.buffer +
                      ", " +
                      BEYOND +
                      ")",
                    "RFQ issue to critical call-off",
                    "internal contingency before the hard deadline",
                  ),
                ];

            var b1Above = [
              mk("Plan start", plan, "var(--color-neutral-800)", 3),
              mk("Supplier Decision", cco, "#e2445c", 0),
            ];
            if (hasBid) b1Above.push(mk("Bid return", bidReturn, "#8a6100", 4));

            var b1Below = [];
            if (TODAY >= lo && TODAY <= cco)
              b1Below.push(mk("Today", TODAY, "var(--color-text)", 0));
            if (act)
              b1Below.push(mk("RFQ sent", act, "var(--color-neutral-800)", 1));
            if (latestQuote) {
              b1Below.push(
                mk(
                  awaitingLabel ? "Latest quote" : "Quotes in",
                  latestQuote,
                  SEGC.done,
                  2,
                  awaitingLabel
                    ? { dateText: fmt(latestQuote) + " · " + awaitingLabel }
                    : null,
                ),
              );
            } else if (awaitingLabel) {
              // pco (Planned CO) is no longer guaranteed to be set — fall back to cco, same
              // pattern already used elsewhere in this file for an optional anchor date.
              b1Below.push(
                mk("Quotes", pco || cco, "var(--color-neutral-600)", 2, {
                  dateText: awaitingLabel,
                  placeholder: true,
                }),
              );
            }

            var b1Rules = [rule(plan), rule(cco)];
            if (hasBid) b1Rules.push(rule(bidReturn));
            if (TODAY >= lo && TODAY <= cco) b1Rules.push(rule(TODAY, true));

            var aboveM = lay(b1Above, true),
              belowM = lay(b1Below, false);
            return {
              title: "Supplier Selection",
              subtitle:
                fmt(plan) +
                " → " +
                fmt(cco) +
                "  ·  " +
                daysBetween(plan, cco) +
                " days",
              segs: b1Segs.filter(Boolean),
              actual: overlay(
                act,
                plan,
                cco,
                "RFQ progress",
                "issued to today",
              ),
              rules: b1Rules,
              marksAbove: aboveM,
              marksBelow: belowM,
              aboveH: gutter(aboveM),
              belowH: gutter(belowM),
            };
          };

          // ---------- Bar 2 — Procurement / Ordering ----------
          // The package's own ordering bar — exactly one per card.
          var orderingBar = function (link) {
            var lSite = link.site ? d(link.site) : null;
            if (!lSite) return null;
            var poPlaced = link.poPlaced ? d(link.poPlaced) : null;
            var poRequired = link.poRequired ? d(link.poRequired) : null;
            var orderRequired = link.orderRequired
              ? d(link.orderRequired)
              : null;
            var orderPlaced = link.orderPlaced ? d(link.orderPlaced) : null;
            var confirmedDelivery = link.confirmedDelivery
              ? d(link.confirmedDelivery)
              : null;

            // Segment color reflects this call-off's OWN real status from n8n,
            // not a locally re-derived guess. The old "no PO + call-off passed"
            // heuristic couldn't express "PO placed but still too late" — exactly
            // the Mitigation Required case where a PO exists but the projected
            // delivery (PO Placed + Design Time + Lead Time) still overruns Site
            // Install. Using link.statusKey directly means the bar can never
            // disagree with the pill again, for any of the four states.
            var segStatus = S[link.statusKey] || S.none;
            var segs = [
              seg(
                cco,
                lSite,
                segStatus.block,
                segStatus.label,
                "critical call-off to material on site — status: " +
                  segStatus.label,
              ),
            ];

            var above = [
              mk("Site install", lSite, "var(--color-neutral-900)", 1),
            ];
            if (confirmedDelivery)
              above.push(
                mk("Confirmed delivery", confirmedDelivery, "#037f4c", 2),
              );
            else
              above.push(
                mk("Confirmed delivery", lSite, "var(--color-neutral-500)", 3, {
                  dateText: "Not yet confirmed",
                  placeholder: true,
                }),
              );
            // 'Critical CO' dropped as a separate label — 'PO Required' serves the same
            // purpose. Reads the real PO Required / Order Required fields (distinct board
            // columns), falling back to Critical CO only if a link hasn't had them filled in.
            above.push(mk("PO required", poRequired || cco, "#e2445c", 0));
            above.push(
              mk("Order required", orderRequired || cco, "#8a6100", 5),
            );

            var below = [];
            if (TODAY >= cco && TODAY <= hi)
              below.push(mk("Today", TODAY, "var(--color-text)", 0));
            if (poPlaced) below.push(mk("PO placed", poPlaced, SEGC.done, 1));
            if (orderPlaced) {
              // Distinct board concept from PO Placed — reads its own real field.
              below.push(mk("Order placed", orderPlaced, "#7a5cf0", 2));
            }

            var rules = [rule(cco), rule(lSite)];
            if (confirmedDelivery) rules.push(rule(confirmedDelivery));
            if (TODAY >= cco && TODAY <= hi) rules.push(rule(TODAY, true));

            var aboveM = lay(above, true),
              belowM = lay(below, false);
            return {
              title:
                "Procurement / Ordering" +
                (r.elementName ? " — " + r.elementName : ""),
              subtitle:
                fmt(cco) +
                " → " +
                fmt(lSite) +
                "  ·  " +
                daysBetween(cco, lSite) +
                " days float",
              segs: segs.filter(Boolean),
              actual: overlay(
                poPlaced,
                cco,
                lSite,
                "Ordered",
                "PO placed to today",
              ),
              rules: rules,
              marksAbove: aboveM,
              marksBelow: belowM,
              aboveH: gutter(aboveM),
              belowH: gutter(belowM),
            };
          };

          // ---------- Tier 3 — call-offs, nested under Bar 2 ----------
          // One bar per call-off, on the card's shared lo/hi/pos() axis: Planned Issue (from
          // the Call-Offs board) → the parent Procurement item's Site Install Date, which is
          // the same end date for every call-off under it. Collapsed by default; expansion is
          // held in state.coOpen, keyed by package code.
          var callOffTier = function (link, list) {
            if (!list.length) return null; // zero call-offs → no section at all, not a "0" line

            var end = link.site ? d(link.site) : null;
            var totalCalled = 0,
              anyCalled = false,
              pending = 0,
              unset = 0;
            list.forEach(function (co) {
              if (co.qtyCalledOff != null) {
                totalCalled += co.qtyCalledOff;
                anyCalled = true;
              }
              if (normTitle(co.callOffStatus) === normTitle(PENDING_STATUS))
                pending++;
              if (callOffStatusCfg(co.callOffStatus).empty) unset++;
            });

            var bits = [
              list.length + (list.length === 1 ? " call-off" : " call-offs"),
            ];
            if (anyCalled)
              bits.push(
                fmtNum(totalCalled) +
                  (link.quantity != null ? " / " + fmtNum(link.quantity) : "") +
                  " units drawn",
              );
            if (pending) bits.push(pending + " pending commercial approval");
            // Summary badge uses the same muted treatment as the row badges; only the wording
            // changes: awaiting Commercial, statuses simply missing, or genuinely all approved.
            var summaryLabel, summaryCfg;
            if (pending) {
              summaryLabel = pending + " awaiting approval";
              summaryCfg = callOffStatusCfg(PENDING_STATUS);
            } else if (unset) {
              summaryLabel = unset + " without status";
              summaryCfg = STATUS_UNSET;
            } else {
              summaryLabel = "All approved";
              summaryCfg = callOffStatusCfg("Approved by Commercial");
            }

            // Plan issue and Site install are the same date on every call-off under one
            // Procurement item, so their labels are drawn once, on the first row only — every
            // bar still starts and ends at the correct x for those shared dates.
            var coGutter = function (marks) {
              var maxRow = 0;
              marks.forEach(function (m) {
                if (m.row > maxRow) maxRow = m.row;
              });
              return marks.length ? 10 + maxRow * 32 + 26 : 4;
            };

            var rows = list.map(function (co, i) {
              var cs = callOffStatusCfg(co.callOffStatus);
              var statusText = co.callOffStatus || "No call-off status";
              var pi = co.plannedIssue ? d(co.plannedIssue) : null;
              var ai = co.actualIssue ? d(co.actualIssue) : null;
              var called = co.qtyCalledOff,
                recvd = co.qtyReceived;
              var fillStyle =
                "background: " +
                cs.block +
                "; border-radius: 2px;" +
                (cs.dashed
                  ? " border: 1px dashed var(--color-neutral-400);"
                  : "");

              var segs = [];
              if (pi && end && end > pi) {
                var l0 = cl(pos(pi)),
                  w0 = cl(pos(end)) - l0;
                if (w0 > 0)
                  segs.push({
                    style:
                      "position: absolute; top: 0; bottom: 0; left: " +
                      l0.toFixed(2) +
                      "%; width: " +
                      w0.toFixed(2) +
                      "%; " +
                      fillStyle,
                    tipTitle: co.name + " — " + statusText,
                    tipBody:
                      "Plan issue " +
                      fmt(pi) +
                      " → site install " +
                      fmt(end) +
                      "  ·  " +
                      daysBetween(pi, end) +
                      " days",
                  });
              } else if (pi || end) {
                var only = pi || end;
                segs.push({
                  style:
                    "position: absolute; top: 0; bottom: 0; width: 8px; margin-left: -4px; left: " +
                    cl(pos(only)).toFixed(2) +
                    "%; " +
                    fillStyle,
                  tipTitle: co.name + " — " + statusText,
                  tipBody:
                    (pi ? "Plan issue " : "Site install ") +
                    fmt(only) +
                    "  ·  only one date available",
                });
              }

              // Same marker machinery as the bars above: 'Plan issue' / 'Site install' read
              // like Bar 1's 'Plan start' and Bar 2's 'Site install' (planned, above the bar);
              // 'Actual issue' reads like Bar 1's 'RFQ sent' (actual, below the bar) and varies
              // per call-off, so it is drawn on every row.
              var above = [];
              if (i === 0) {
                if (pi)
                  above.push(
                    mk("Plan issue", pi, "var(--color-neutral-800)", 3),
                  );
                if (end)
                  above.push(
                    mk("Site install", end, "var(--color-neutral-900)", 1),
                  );
              }
              var aboveM = lay(above, true);
              var belowM = lay(
                ai
                  ? [mk("Actual issue", ai, "var(--color-neutral-800)", 1)]
                  : [],
                false,
              );

              return {
                name: co.name,
                qtyText:
                  called != null || recvd != null
                    ? fmtNum(recvd == null ? 0 : recvd) +
                      " / " +
                      fmtNum(called) +
                      " received"
                    : null,
                statusLabel: statusText,
                statusStyle: mutedBadge(cs),
                segs: segs,
                marksAbove: aboveM,
                marksBelow: belowM,
                aboveH: coGutter(aboveM),
                belowH: coGutter(belowM),
                todayStyle:
                  TODAY >= lo && TODAY <= hi
                    ? "position: absolute; top: -3px; bottom: -3px; width: 1px; left: " +
                      cl(pos(TODAY)).toFixed(2) +
                      "%; background: #323338; opacity: 0.5;"
                    : null,
              };
            });

            var open = !!state.coOpen[r.code || r.name];
            return {
              open: open,
              code: r.code || r.name,
              summary: bits.join("  ·  "),
              chevronStyle:
                "display: inline-block; font-size: 12px; line-height: 1; color: var(--color-accent); transform: rotate(" +
                (open ? "90deg" : "0deg") +
                ");",
              badgeLabel: summaryLabel,
              badgeStyle: mutedBadge(summaryCfg),
              rows: rows,
            };
          };

          var bar2 = orderingBar(r);
          bar2.callOffs = callOffTier(r, coList);
          var bar1 = isCollapsed
            ? {
                title: "Supplier Selection",
                subtitle:
                  fmt(plan) +
                  " → " +
                  fmt(cco) +
                  "  ·  " +
                  daysBetween(plan, cco) +
                  " days",
                collapsed: true,
              }
            : supplierSelectionBar();
          bar1.toggle = { code: r.id, collapsed: isCollapsed };
          p.bars = [bar1, bar2];
        }

        p.pa = buildPlanActual(r);
        p.callOffList = r.callOffs || [];

        var open = !!state.open[r.code];
        p.breakdownOpen = open;
        p.breakdownChevron = open ? "▾" : "▸";
        p.breakdownLabel = open
          ? "Hide supplier breakdown"
          : "Show supplier breakdown";
        var cell = "padding: 7px 10px; background: var(--color-neutral-100);";
        var headCell =
          "padding: 7px 10px; background: #f4f5f7; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;";
        var lateCell =
          "padding: 7px 10px; background: #fdeced; color: #c3132b; font-weight: 600;";

        // The two planned columns are package-level: the backward schedule was calculated once
        // for the whole package, so every supplier row repeats the same planned dates.
        var rfqPlanned = r.plan ? d(r.plan) : null;
        var quoteReqdPlanned = r.quoteReqd ? d(r.quoteReqd) : null;

        // Late = delivered after the planned date, or still outstanding with the planned date
        // already behind us. Never applied to the planned columns themselves.
        var isLate = function (actual, planned) {
          if (!planned) return false;
          return actual ? actual > planned : TODAY > planned;
        };
        var actualCell = function (actual, planned) {
          return isLate(actual, planned) ? lateCell : cell;
        };

        var supplierRows =
          r.supplierRows && r.supplierRows.length ? r.supplierRows : null;
        p.breakdownRows = [
          {
            supplier: "Supplier",
            rfqPlanned: "RFQ planned",
            rfq: "RFQ sent",
            quotePlanned: "Quote reqd planned",
            quote: "Quote received",
            state2: "Status",
            c1: headCell,
            cRfqPlanned: headCell,
            cRfq: headCell,
            cQuotePlanned: headCell,
            cQuote: headCell,
            c: headCell,
          },
        ];

        if (supplierRows) {
          var selectedCell =
            "padding: 7px 10px; background: #e6f7ec; color: #037f4c; font-weight: 600;";
          supplierRows.forEach(function (s) {
            var sent = s.rfqSent ? d(s.rfqSent) : null;
            var recv = s.quoteReceived ? d(s.quoteReceived) : null;
            var isSelected =
              (s.status || "").trim().toLowerCase() === "selected";
            p.breakdownRows.push({
              supplier: s.name || "—",
              rfqPlanned: fmt(rfqPlanned),
              rfq: sent
                ? fmt(sent)
                : isLate(null, rfqPlanned)
                  ? "Outstanding"
                  : "—",
              quotePlanned: fmt(quoteReqdPlanned),
              quote: recv
                ? fmt(recv)
                : isLate(null, quoteReqdPlanned)
                  ? "Outstanding"
                  : "—",
              state2: s.status || "—",
              c1: isSelected ? selectedCell : cell,
              cRfqPlanned: isSelected
                ? selectedCell
                : cell + " color: var(--color-neutral-700);",
              cRfq: isSelected ? selectedCell : actualCell(sent, rfqPlanned),
              cQuotePlanned: isSelected
                ? selectedCell
                : cell + " color: var(--color-neutral-700);",
              cQuote: isSelected
                ? selectedCell
                : actualCell(recv, quoteReqdPlanned),
              c: isSelected ? selectedCell : cell,
            });
          });
        } else {
          var stubRfq = isLate(null, rfqPlanned) ? "Outstanding" : "—";
          var stubQuote = isLate(null, quoteReqdPlanned) ? "Outstanding" : "—";
          for (var si = 0; si < 2; si++) {
            p.breakdownRows.push({
              supplier: "Awaiting board connection",
              rfqPlanned: fmt(rfqPlanned),
              rfq: stubRfq,
              quotePlanned: fmt(quoteReqdPlanned),
              quote: stubQuote,
              state2: "Not wired",
              c1: cell + " color: var(--color-neutral-600);",
              cRfqPlanned: cell + " color: var(--color-neutral-700);",
              cRfq: actualCell(null, rfqPlanned),
              cQuotePlanned: cell + " color: var(--color-neutral-700);",
              cQuote: actualCell(null, quoteReqdPlanned),
              c: cell + " color: var(--color-neutral-500);",
            });
          }
        }
        p.breakdownNote =
          "Competing suppliers from Commercial | Supplier Selection (board " +
          SUPPLIER_SELECTION_BOARD_ID +
          ").";
        return p;
      }

      // ---------- planned bar + actual bar (Design Packages style) ----------
      // Planned: Issue RFQ → Quote required → Analysis for approval → PO required →
      // Order required → Site install. Actual: RFQ sent → Quote received → Analysis
      // submitted → PO placed → Order placed. Kept deliberately quiet: one monday blue for
      // the plan, white lines at each milestone, and an actual bar filled green (on time) or
      // red (late) up to the last step actually done. Dates are in the hover table.
      var PA_STEPS = [
        { key: "rfq", name: "RFQ", plan: "Issue RFQ", act: "RFQ sent" },
        { key: "quote", name: "Quote", plan: "Quote required", act: "Quote received" },
        { key: "analysis", name: "Analysis for approval", plan: "Analysis for approval", act: "Analysis submitted" },
        { key: "po", name: "PO", plan: "PO required", act: "PO placed" },
        { key: "order", name: "Order", plan: "Order required", act: "Order placed" },
        { key: "site", name: "Site install", plan: "Site install", act: null },
      ];
      // Planned bar: supplier selection (RFQ → PO required) in the green → amber fade, and
      // PO required → site install in the package's status colour. Actual bar: blue progress
      // and grey still to come (as in the Design Packages Timeline).
      var PA_COLORS = {
        selection: "linear-gradient(90deg, " + SEGC.planned + ", " + SEGC.buffer + ")",
        done: "#1565c0",
        remaining: "#9ca3af",
      };
      var PA_SELECTION = { rfq: 1, quote: 1, analysis: 1, po: 1 };
      function buildPlanActual(r) {
        var agg = r.quoteAgg || {};
        var planned = {
          rfq: d(r.plan), quote: d(r.quoteReqd), analysis: d(r.pco), po: d(r.cco),
          order: d(r.orderRequired), site: d(r.site),
        };
        var actual = {
          rfq: d(r.act),
          quote: agg.latest ? (agg.latest instanceof Date ? agg.latest : d(agg.latest)) : null,
          analysis: d(r.analysisActual),
          po: d(r.decisionActual),
          order: d(r.orderPlaced),
        };
        var all = [TODAY];
        PA_STEPS.forEach(function (s) {
          if (planned[s.key]) all.push(planned[s.key]);
          if (s.act && actual[s.key]) all.push(actual[s.key]);
        });
        if (all.length < 3) return null; // fewer than two real dates: nothing to draw
        var lo = Math.min.apply(null, all) - 4 * 86400000;
        var hi = Math.max.apply(null, all) + 6 * 86400000;
        var pct = function (dt) { return Math.max(0, Math.min(100, ((dt - lo) / (hi - lo)) * 100)); };
        var days = function (a, b) { return Math.round((a - b) / 86400000); };

        // One row per milestone for the hover table, plus the "next step".
        var steps = [], next = null, lastDone = null, anyLate = false;
        PA_STEPS.forEach(function (s) {
          var p2 = planned[s.key], a2 = s.act ? actual[s.key] : null, status;
          if (!s.act) {
            status = p2 ? { text: days(p2, TODAY) >= 0 ? "in " + days(p2, TODAY) + "d" : "", tone: "muted" } : { text: "", tone: "muted" };
          } else if (a2) {
            var late = p2 ? days(a2, p2) : 0;
            if (late > 0) anyLate = true;
            status = p2 ? (late > 0 ? { text: late + "d late", tone: "late" } : { text: "On time", tone: "ok" }) : { text: "Done", tone: "ok" };
            if (!lastDone || a2 >= lastDone.date) lastDone = { date: a2, late: late > 0 };
          } else if (p2) {
            var n = days(p2, TODAY);
            status = n < 0 ? { text: -n + "d overdue", tone: "late" } : { text: "due in " + n + "d", tone: n <= 7 ? "soon" : "muted" };
            if (!next) next = { label: s.act, n: n };
          } else {
            status = { text: "Not done · no planned date", tone: "muted" };
            if (!next) next = { label: s.act, n: null };
          }
          steps.push({ name: s.name, planned: p2, actual: a2, hasActual: !!s.act, status: status });
        });
        var start = planned.rfq || actual.rfq || Math.min.apply(null, all.slice(1));
        return {
          lo: lo, hi: hi, todayPct: pct(TODAY),
          // Planned bar: each span between consecutive planned dates takes the colour of the
          // phase it ends in (up to PO required = supplier selection, after = PO → site).
          plan: (function () {
            var pts = PA_STEPS.filter(function (s) { return planned[s.key]; })
              .map(function (s) { return { key: s.key, dt: planned[s.key] }; })
              .sort(function (x, y) { return x.dt - y.dt; });
            if (pts.length < 2) return null;
            // Merge consecutive spans of the same phase so each phase is one block.
            var statusColor = (S[r.statusKey] || S.none).block;
            var segs = [];
            for (var k = 0; k < pts.length - 1; k++) {
              var l = pct(pts[k].dt), w = pct(pts[k + 1].dt) - l;
              if (w <= 0) continue;
              var phase = PA_SELECTION[pts[k + 1].key] ? "selection" : "procurement";
              var last = segs[segs.length - 1];
              if (last && last.phase === phase) last.width = l + w - last.left;
              else segs.push({ phase: phase, left: l, width: w });
            }
            segs.forEach(function (sg) { sg.color = sg.phase === "selection" ? PA_COLORS.selection : statusColor; });
            return { segs: segs, ticks: pts.slice(1, -1).map(function (x) { return pct(x.dt); }) };
          })(),
          // Grey "still to come": from the last step done (or the start) to site install.
          remaining: (function () {
            var from = lastDone ? lastDone.date : start, to = planned.site || planned.order;
            if (!(to && to > from)) return null;
            var tk = PA_STEPS.filter(function (s) { return planned[s.key] && !(s.act && actual[s.key]) && planned[s.key] > from && planned[s.key] < to; })
              .map(function (s) { return pct(planned[s.key]); });
            return { left: pct(from), width: pct(to) - pct(from), ticks: tk };
          })(),
          actual: lastDone
            ? { left: pct(start), width: Math.max(0.8, pct(lastDone.date) - pct(start)), color: PA_COLORS.done,
                // White dividers at each actual date before the latest, like the planned bar.
                ticks: PA_STEPS.filter(function (s) { return s.act && actual[s.key] && actual[s.key] < lastDone.date && actual[s.key] > start; })
                  .map(function (s) { return pct(actual[s.key]); }),
                // Dot only on the latest step done; earlier ones are dividers (above).
                dots: PA_STEPS.filter(function (s) { return s.act && actual[s.key] && +actual[s.key] === +lastDone.date; }).slice(0, 1).map(function (s) {
                  var late2 = planned[s.key] && actual[s.key] > planned[s.key];
                  return { pos: pct(actual[s.key]), late: late2 };
                }) }
            : null,
          steps: steps,
          // Milestones on each bar, for the hover label (name + date when the mouse is near).
          planNames: PA_STEPS.filter(function (s) { return planned[s.key]; }).map(function (s) {
            return { t: +planned[s.key], label: s.plan };
          }),
          actNames: PA_STEPS.filter(function (s) { return s.act && actual[s.key]; }).map(function (s) {
            var late3 = planned[s.key] && actual[s.key] > planned[s.key] ? Math.round((actual[s.key] - planned[s.key]) / 86400000) : 0;
            return { t: +actual[s.key], label: s.act + (late3 ? " (" + late3 + "d late)" : "") };
          }),
          // Next step = the first step not done yet; when every step is done, say so.
          next: next
            ? next.n === null
              ? { text: next.label + " · no planned date", tone: "muted" }
              : { text: next.label + " · " + (next.n < 0 ? -next.n + "d overdue" : next.n === 0 ? "due today" : "in " + next.n + "d"), tone: next.n < 0 ? "late" : next.n <= 7 ? "soon" : "muted" }
            : { text: "All steps done", tone: "ok" },
        };
      }

