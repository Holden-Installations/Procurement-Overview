      // ---------- HTML builders ----------
      function esc(s) {
        return (s == null ? "" : String(s))
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;");
      }

      function renderCorners() {
        return '<i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>';
      }

      // PERF: card HTML is reused while its built card (see buildPkg) is unchanged.
      var renderCardCache = new WeakMap();
      function renderCard(p) {
        var hit = renderCardCache.get(p);
        if (hit !== undefined) return hit;
        var out = renderCardUncached(p);
        renderCardCache.set(p, out);
        return out;
      }
      function renderCardUncached(p) {
        var html =
          '<div class="blueprint" style="padding: 16px 20px 18px;">' +
          renderCorners();
        html +=
          '<div style="display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 14px;">';
        if (p.code)
          html +=
            '<div style="font-size: 12px; font-weight: 600; color: var(--color-neutral-600);">' +
            esc(p.code) +
            "</div>";
        html +=
          '<div style="font-size: 18px; font-weight: 600; line-height: 1.25; flex: 1 1 240px; min-width: 0;">' +
          esc(p.name) +
          "</div>";
        html +=
          '<span style="' +
          p.pillStyle +
          '">' +
          esc(p.status) +
          "</span></div>";

        html +=
          '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 4px 22px; margin-top: 8px; font-size: 12.5px; color: var(--color-neutral-800);">';
        p.facts.forEach(function (f) {
          html +=
            '<div style="min-width: 0;"><span style="font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--color-neutral-600);">' +
            esc(f.k) +
            '</span> <span style="' +
            (f.style || "") +
            '">' +
            esc(f.v) +
            "</span></div>";
        });
        if (p.po) {
          html +=
            '<div style="min-width: 0; display: flex; align-items: center; gap: 7px;">' +
            '<span style="font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--color-neutral-600);">Purchase order</span>' +
            '<span class="tip-hover" data-tip-title="' +
            esc(p.po.tipTitle) +
            '" data-tip-body="' +
            esc(p.po.tipBody) +
            '" style="' +
            p.po.style +
            '">' +
            esc(p.po.label) +
            "</span></div>";
        }
        html += "</div>";

        if (p.hasData) {
          html +=
            '<div style="margin-top: 18px; display: flex; flex-direction: column; gap: 14px;">';
          p.bars.forEach(function (bar) {
            var mark = function (m) {
              return (
                '<div style="' +
                m.leaderStyle +
                '"></div>' +
                '<div style="' +
                m.style +
                '">' +
                '<div style="font-size: 10.5px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: ' +
                m.color +
                '; white-space: nowrap;">' +
                esc(m.label) +
                "</div>" +
                '<div style="font-size: 11px; white-space: nowrap; ' +
                (m.placeholder
                  ? "color: var(--color-neutral-600); border: 1px dashed var(--color-neutral-400); border-radius: 3px; padding: 0 5px; display: inline-block;"
                  : "color: var(--color-neutral-700);") +
                '">' +
                esc(m.date) +
                "</div></div>"
              );
            };

            html += "<div>";
            html +=
              '<div style="display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px;">' +
              '<div style="font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-neutral-700);">' +
              esc(bar.title) +
              "</div>" +
              '<div style="font-size: 11.5px; color: var(--color-neutral-600); white-space: nowrap;">' +
              esc(bar.subtitle) +
              "</div>" +
              (bar.toggle
                ? '<button data-action="toggle-ss" data-code="' +
                  esc(bar.toggle.code) +
                  '" style="display: inline-flex; align-items: center; gap: 5px; background: transparent; border: 0; padding: 0; cursor: pointer; font-size: 12px; font-weight: 600; color: var(--color-accent);">' +
                  "<span>" +
                  (bar.toggle.collapsed ? "▸" : "▾") +
                  "</span><span>" +
                  (bar.toggle.collapsed ? "Expand" : "Collapse") +
                  "</span></button>"
                : "") +
              "</div>";
            if (bar.collapsed) {
              html += "</div>";
              return;
            }

            html +=
              '<div style="position: relative; height: ' +
              (bar.aboveH || 76) +
              'px; margin-top: 6px;">';
            bar.marksAbove.forEach(function (m) {
              html += mark(m);
            });
            html += "</div>";

            html +=
              '<div class="tl-track"' + (p.axis ? ' data-lo="' + p.axis.lo + '" data-hi="' + p.axis.hi + '"' : "") + ' style="position: relative; height: 26px; background: #e6e9ef; border-radius: 4px; overflow: hidden;">';
            bar.segs.forEach(function (sg) {
              html +=
                '<div class="tip-hover" data-tip-title="' +
                esc(sg.tipTitle) +
                '" data-tip-body="' +
                esc(sg.tipBody) +
                '" style="' +
                sg.style +
                '"></div>';
            });
            if (bar.actual) {
              html +=
                '<div class="tip-hover" data-tip-title="' +
                esc(bar.actual.tipTitle) +
                '" data-tip-body="' +
                esc(bar.actual.tipBody) +
                '" style="' +
                bar.actual.style +
                '"></div>';
            }
            bar.rules.forEach(function (rl) {
              html += '<div style="' + rl.style + '"></div>';
            });
            html += "</div>";

            html +=
              '<div style="position: relative; height: ' +
              (bar.belowH || 76) +
              'px;">';
            bar.marksBelow.forEach(function (m) {
              html += mark(m);
            });
            html += "</div>";

            if (bar.callOffs) {
              var co = bar.callOffs;
              html += '<div style="position: relative;">';
              // Vertical guide down the left edge of the group — the tier reads as a collapsed
              // sub-table under Bar 2. Drawn behind the full-width tracks, which keep the
              // card's shared axis; only the labels are indented.
              if (co.open)
                html +=
                  '<div style="position: absolute; z-index: 1; left: 9px; top: 0; bottom: 6px; width: 1px; background: var(--color-neutral-400);"></div>';
              html +=
                '<button data-action="toggle-calloffs" data-code="' +
                esc(co.code) +
                '" style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 9px; width: 100%; padding: 3px 0 3px 22px; background: transparent; border: 0; cursor: pointer; text-align: left;">' +
                '<span style="' +
                co.chevronStyle +
                '">▸</span>' +
                '<span style="font-size: 12.5px; font-weight: 600; white-space: nowrap; color: var(--color-neutral-800);">' +
                esc(co.summary) +
                "</span>" +
                '<span style="' +
                co.badgeStyle +
                '">' +
                esc(co.badgeLabel) +
                "</span></button>";
              if (co.open) {
                html +=
                  '<div style="display: flex; flex-direction: column; gap: 10px; margin-top: 8px; padding-bottom: 3px;">';
                co.rows.forEach(function (row) {
                  html += "<div>";
                  html +=
                    '<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 9px; padding-left: 22px; font-size: 11.5px; color: var(--color-neutral-700);">' +
                    '<span style="font-weight: 600; white-space: nowrap; color: var(--color-neutral-900);">' +
                    esc(row.name) +
                    "</span>" +
                    (row.statusLabel
                      ? '<span style="' +
                        row.statusStyle +
                        '">' +
                        esc(row.statusLabel) +
                        "</span>"
                      : "") +
                    (row.qtyText
                      ? '<span style="white-space: nowrap;">' +
                        esc(row.qtyText) +
                        "</span>"
                      : "") +
                    "</div>";
                  html +=
                    '<div style="position: relative; height: ' +
                    row.aboveH +
                    'px; margin-top: 4px;">';
                  row.marksAbove.forEach(function (m) {
                    html += mark(m);
                  });
                  html += "</div>";
                  html +=
                    '<div class="tl-track"' + (p.axis ? ' data-lo="' + p.axis.lo + '" data-hi="' + p.axis.hi + '"' : "") + ' style="position: relative; height: 12px; background: var(--color-neutral-200); border-radius: 3px;">';
                  row.segs.forEach(function (sg) {
                    html +=
                      '<div class="tip-hover" data-tip-title="' +
                      esc(sg.tipTitle) +
                      '" data-tip-body="' +
                      esc(sg.tipBody) +
                      '" style="' +
                      sg.style +
                      '"></div>';
                  });
                  if (row.todayStyle)
                    html += '<div style="' + row.todayStyle + '"></div>';
                  html += "</div>";
                  html +=
                    '<div style="position: relative; height: ' +
                    row.belowH +
                    'px;">';
                  row.marksBelow.forEach(function (m) {
                    html += mark(m);
                  });
                  html += "</div></div>";
                });
                html += "</div>";
              }
              html += "</div>";
            }

            if (bar.callOffNote) {
              html +=
                '<div style="padding-left: 22px; margin-top: 2px; font-size: 11.5px; color: var(--color-neutral-600);">' +
                esc(bar.callOffNote) +
                "</div>";
            }

            html += "</div>";
          });
          html += "</div>";
        } else {
          html +=
            '<div style="margin-top: 14px; border: 1px solid #ffcb00; border-radius: 6px; padding: 10px 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; background: #fff8e0;">' +
            '<span style="font-size: 12px; font-weight: 700; color: #8a6100;">No timeline</span>' +
            '<span style="font-size: 12.5px; color: var(--color-neutral-800);">' +
            esc(p.emptyMsg) +
            "</span></div>";
        }

        html +=
          '<div style="margin-top: 14px; border-top: 1px solid var(--color-divider); padding-top: 10px;">';
        html +=
          '<button data-action="toggle-breakdown" data-code="' +
          esc(p.code || p.name) +
          '" style="display: inline-flex; align-items: center; gap: 7px; background: transparent; border: 0; padding: 0; cursor: pointer; font-size: 13px; font-weight: 600; color: var(--color-accent);">' +
          "<span>" +
          p.breakdownChevron +
          "</span><span>" +
          p.breakdownLabel +
          "</span></button>";
        if (p.breakdownOpen) {
          html +=
            '<div style="margin-top: 10px;"><div style="display: grid; grid-template-columns: minmax(150px, 2fr) repeat(5, minmax(92px, 1fr)); gap: 1px; background: var(--color-divider); border: 1px solid var(--color-divider); font-size: 12.5px;">';
          p.breakdownRows.forEach(function (b) {
            html +=
              '<div style="' +
              b.c1 +
              '">' +
              esc(b.supplier) +
              "</div>" +
              '<div style="' +
              b.cRfqPlanned +
              '">' +
              esc(b.rfqPlanned) +
              "</div>" +
              '<div style="' +
              b.cRfq +
              '">' +
              esc(b.rfq) +
              "</div>" +
              '<div style="' +
              b.cQuotePlanned +
              '">' +
              esc(b.quotePlanned) +
              "</div>" +
              '<div style="' +
              b.cQuote +
              '">' +
              esc(b.quote) +
              "</div>" +
              '<div style="' +
              b.c +
              '">' +
              esc(b.state2) +
              "</div>";
          });
          html +=
            '</div><div style="margin-top: 8px; font-size: 12px; color: var(--color-neutral-700);">' +
            esc(p.breakdownNote) +
            "</div></div>";
        }
        html += "</div></div>";
        return html;
      }

      // ---------- Holden mark (same as the Design Packages Timeline header) ----------
      var HOLDEN_MARK =
        '<svg aria-label="Holden" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 361 419" fill="none" style="width: 30px; height: 35px; display: block; color: #c9d2db;"><g stroke="currentColor" stroke-width="14" stroke-linecap="square" stroke-linejoin="miter">' +
        '<path d="M80 24 31 72v288l49 48 49-48v-96M80 24l49 48v96M31 72l98 96M129 72l-98 96 98 96M31 168l98 96-98 96M31 264l98 96"/>' +
        '<path d="m278 24-49 48v96m49-144 49 48v288l-49 48-49-48v-96M229 72l98 96M327 72l-98 96 98 96M229 168l98 96-98 96M229 264l98 96"/>' +
        '<path d="M129 168h100M129 264h100M129 168l100 96M229 168l-100 96"/></g></svg>';

      function attrEsc(s) {
        return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      }
      var PILL_TONES = {
        red: "background: #e2445c; color: #fff;",
        orange: "background: #fdab3d; color: #3b2600;",
        neutral: "background: var(--color-neutral-200); color: var(--color-neutral-800);",
        green: "background: #00c875; color: #fff;",
      };


      // ---------- planned + actual bars in a row ----------
      // Quiet bars; all dates live in one hover table (Milestone · Planned · Actual · Status).
      function renderPlanActual(pa) {
        var track = function (cls, names) {
          var marks = (names || []).map(function (m) { return m.t + "|" + m.label; }).join(";");
          return '<span class="pa-bar ' + cls + ' tl-track" data-lo="' + pa.lo + '" data-hi="' + pa.hi + '" data-marks="' + attrEsc(marks) + '">';
        };
        var h = '<span class="pa-wrap">';
        h += '<span class="pa-tag">Planned</span>' + track("pa-planned", pa.planNames);
        if (pa.plan) {
          pa.plan.segs.forEach(function (s, i) {
            var ends = (i === 0 ? "border-top-left-radius:6px;border-bottom-left-radius:6px;" : "") +
              (i === pa.plan.segs.length - 1 ? "border-top-right-radius:6px;border-bottom-right-radius:6px;" : "");
            h += '<span class="pa-seg pa-plan-seg" style="' + ends + 'left:' + s.left.toFixed(2) + "%;width:" + s.width.toFixed(2) + "%;background:" + s.color + ';"></span>';
          });
          pa.plan.ticks.forEach(function (x) { h += '<span class="pa-tick" style="left:' + x.toFixed(2) + '%"></span>'; });
        }
        h += '<span class="pa-today" style="left:' + pa.todayPct.toFixed(2) + '%"></span></span>';
        h += '<span class="pa-tag">Actual</span>' + track("pa-actual", pa.actNames);
        if (pa.remaining) {
          h += '<span class="pa-seg" style="left:' + pa.remaining.left.toFixed(2) + "%;width:" + pa.remaining.width.toFixed(2) + '%;background:#9ca3af;"></span>';
          (pa.remaining.ticks || []).forEach(function (x) { h += '<span class="pa-tick" style="left:' + x.toFixed(2) + '%"></span>'; });
        }
        if (pa.actual) {
          h += '<span class="pa-seg" style="left:' + pa.actual.left.toFixed(2) + "%;width:" + pa.actual.width.toFixed(2) + "%;background:" + pa.actual.color + ';"></span>';
          (pa.actual.ticks || []).forEach(function (x) { h += '<span class="pa-tick" style="left:' + x.toFixed(2) + '%"></span>'; });
          pa.actual.dots.forEach(function (dt) {
            h += '<span class="pa-dot' + (dt.late ? " late" : "") + '" style="left:' + dt.pos.toFixed(2) + '%"></span>';
          });
        }
        h += '<span class="pa-today" style="left:' + pa.todayPct.toFixed(2) + '%"></span></span>';
        // Hover table
        h += '<span class="pa-pop"><span class="pa-pop-grid">' +
          '<span class="pa-ph">Milestone</span><span class="pa-ph">Planned</span><span class="pa-ph">Actual</span><span class="pa-ph">Status</span>';
        pa.steps.forEach(function (s) {
          h += '<span class="pa-pn">' + esc(s.name) + "</span>" +
            '<span class="pa-pd">' + (s.planned ? esc(fmt(s.planned)) : "—") + "</span>" +
            '<span class="pa-pd">' + (!s.hasActual ? "" : s.actual ? esc(fmt(s.actual)) : "—") + "</span>" +
            '<span class="pa-ps ' + s.status.tone + '">' + esc(s.status.text) + "</span>";
        });
        h += "</span></span></span>";
        return h;
      }

      // ---------- expanded row: call-offs as deliverable cards ----------
      function renderCallOffCards(p) {
        var list = p.callOffList || [];
        if (!list.length)
          return '<div class="co-empty">No call-offs linked to this package yet.</div>';
        var html = '<div class="co-grid">';
        list.forEach(function (co) {
          var cfg = callOffStatusCfg(co.callOffStatus);
          var pi = co.plannedIssue ? d(co.plannedIssue) : null;
          var ai = co.actualIssue ? d(co.actualIssue) : null;
          var top;
          if (ai) {
            var lateBy = pi && ai > pi ? Math.round((ai - pi) / 86400000) : 0;
            top = lateBy ? { text: "Issued " + lateBy + "d late", cls: "red" } : { text: "Issued", cls: "green" };
          } else if (pi) {
            var n = Math.round((pi - TODAY) / 86400000);
            top = n < 0 ? { text: Math.abs(n) + "d overdue", cls: "red" } : n <= 7 ? { text: n === 0 ? "Due today" : "Due in " + n + "d", cls: "orange" } : { text: "Due in " + n + "d", cls: "neutral" };
          } else {
            top = { text: "No planned issue date", cls: "neutral" };
          }
          var called = co.qtyCalledOff, recvd = co.qtyReceived;
          var row = function (k, v, cls) {
            return '<div class="co-row"><span class="co-k">' + k + '</span><span class="co-v' + (cls ? " " + cls : "") + '">' + v + "</span></div>";
          };
          html += '<div class="co-card">' +
            '<div class="co-top ' + top.cls + '">' + esc(top.text) + "</div>" +
            '<div class="co-name">' + esc(co.name) + "</div>" +
            '<div style="margin: 4px 0 8px;"><span style="' + mutedBadge(cfg) + '">' + esc(co.callOffStatus || "No call-off status") + "</span></div>" +
            row("Planned issue", esc(fmt(pi))) +
            row("Actual issue", ai ? esc(fmt(ai)) : "Not issued", ai && pi && ai > pi ? "late" : !ai ? "muted" : "") +
            row("Called off", esc(fmtNum(called))) +
            row("Received", esc(fmtNum(recvd)) + (called ? ' <span class="co-pct">' + Math.round(((recvd || 0) / called) * 100) + "%</span>" : "")) +
            "</div>";
        });
        return html + "</div>";
      }

      // ---------- compact package row (click to expand the call-off cards) ----------
      var rowCache = new WeakMap();
      function renderRow(p, extraNote) {
        var expanded = !!state.expanded[p.id];
        var key = expanded + "|" + (extraNote || "") + "|" + (state.project === "all");
        var hit = rowCache.get(p);
        if (hit && hit.key === key) return hit.html;

        var pill;
        if (!p.hasData) pill = { text: p.pa ? "No float (dates missing)" : "No timeline", style: PILL_TONES.neutral };
        else if (p.float < 0) pill = { text: Math.abs(p.float) + "d past critical", style: "background: #e2445c; color: #fff;" };
        else pill = { text: p.float + "d float", style: "background: " + S[p.statusKey].color + "; color: #fff;" };

        var html = '<div class="pr-pkg' + (expanded ? " open" : "") + '" id="pkg-' + attrEsc(p.id) + '">';
        html += '<button type="button" class="pr-row" data-action="toggle-row" data-id="' + attrEsc(p.id) + '" aria-expanded="' + expanded + '">';
        html += '<span class="pr-name">' +
          (p.code ? '<span class="pr-code">' + esc(p.code) + "</span>" : "") +
          '<span class="pr-title">' + esc(p.name) + "</span>" +
          (extraNote ? '<span class="pr-sub">' + esc(extraNote) + "</span>" : "") +
          "</span>";
        if (p.pa) {
          html += renderPlanActual(p.pa);
        } else {
          html += '<span class="pr-mini pr-mini-empty">' + esc(p.emptyMsg) + "</span>";
        }
        var nx = p.pa && p.pa.next;
        html += '<span class="pr-next ' + (nx ? nx.tone : "muted") + '">' + (nx ? (nx.tone === "ok" ? "" : "<b>Next:</b> ") + esc(nx.text) : "") + "</span>";
        html += '<span class="pr-pill" style="' + pill.style + '">' + esc(pill.text) + "</span>";
        html += '<span class="pr-chev">' + (expanded ? "▾" : "▸") + "</span>";
        html += "</button>";
        if (expanded) html += '<div class="pr-card">' + renderCallOffCards(p) + "</div>";
        html += "</div>";
        rowCache.set(p, { key: key, html: html });
        return html;
      }

      function renderActions(a) {
        var total = a.total;
        var html = '<div class="blueprint no-break" style="padding: 0; overflow: hidden;">';
        html += '<button type="button" data-action="toggle-actions" class="pr-section-head" style="background: #1f2a37;">' +
          '<span style="font-size: 15px; font-weight: 700;">Actions</span><span style="flex: 1;"></span>' +
          '<span style="font-size: 12.5px; opacity: 0.9;">' + a.buckets.overdue.length + " overdue · " + a.buckets.week.length + " this week · " + a.buckets.month.length + " next 30 days</span>" +
          '<span style="font-size: 11px;">' + (a.open ? "▾" : "▸") + "</span></button>";
        if (a.open) {
          if (!total) {
            html += '<div style="padding: 14px 16px; font-size: 13px; color: var(--color-neutral-700);">Nothing due in the next 30 days.</div>';
          }
          [["overdue", "Overdue"], ["week", "Due in the next 7 days"], ["month", "Due in 8–30 days"]].forEach(function (b) {
            var list = a.buckets[b[0]];
            if (!list.length) return;
            html += '<div class="pr-act-group">' + b[1] + " · " + list.length + "</div>";
            var showAll = !!state.actionsAll[b[0]];
            (showAll ? list : list.slice(0, 5)).forEach(function (it) {
              html += '<button type="button" class="pr-act" data-action="goto-pkg" data-id="' + attrEsc(it.id) + '">' +
                '<span class="pr-act-what">' + esc(it.what) + "</span>" +
                '<span class="pr-act-pkg">' + (it.code ? '<b>' + esc(it.code) + "</b> " : "") + esc(it.name) +
                (it.detail ? ' <span style="color: var(--color-neutral-600);">· ' + esc(it.detail) + "</span>" : "") + "</span>" +
                '<span class="pr-act-date">' + esc(it.dueText) + "</span>" +
                '<span class="pr-pill" style="' + PILL_TONES[it.pill.tone] + '">' + esc(it.pill.text) + "</span></button>";
            });
            if (list.length > 5)
              html += '<button type="button" class="pr-more no-pdf" data-action="actions-all" data-key="' + b[0] + '">' +
                (showAll ? "Show fewer" : "Show all " + list.length) + "</button>";
          });
          if (a.later) html += '<div style="padding: 8px 16px 12px; font-size: 12px; color: var(--color-neutral-600);">' + a.later + " more due later than 30 days.</div>";
        }
        html += "</div>";
        return html;
      }

      function renderQuality(q) {
        if (!q.count) return "";
        var html = '<details class="pr-quality no-break"' + (state.qualityOpen ? " open" : "") + ' data-details="quality"><summary>' +
          q.count + " active package" + (q.count === 1 ? "" : "s") + " can’t show a timeline because data is missing on the boards. Click to see which.</summary>";
        q.groups.forEach(function (g) {
          html += '<div class="pr-quality-reason">' + esc(g.reason) + " · " + g.items.length + "</div><ul>";
          g.items.forEach(function (it) {
            html += '<li><button type="button" data-action="goto-pkg" data-id="' + attrEsc(it.id) + '">' + esc(it.label) + "</button></li>";
          });
          html += "</ul>";
        });
        return html + "</details>";
      }

      function renderClosed(c) {
        if (!c.count) return "";
        var html = '<div><button type="button" data-action="toggle-closed" class="pr-section-head" style="background: #6b7280;">' +
          '<span style="font-size: 15px; font-weight: 700;">Closed packages</span><span style="flex: 1;"></span>' +
          '<span style="font-size: 12.5px; opacity: 0.92;">' +
          c.groups.map(function (g) { return g.items.length + " " + (/^PO /.test(g.label) ? g.label : g.label.charAt(0).toLowerCase() + g.label.slice(1)); }).join(" · ") + "</span>" +
          '<span style="font-size: 13px; font-weight: 600;">' + c.count + (c.count === 1 ? " package" : " packages") + "</span>" +
          '<span style="font-size: 11px;">' + (c.open ? "▾" : "▸") + "</span></button>";
        if (c.open) {
          c.groups.forEach(function (g) {
            html += '<div class="pr-act-group" style="margin-top: 10px;">' + esc(g.label) + " · " + g.items.length + "</div>";
            html += '<div class="pr-list">';
            g.items.forEach(function (it) { html += renderRow(it.p, it.note); });
            html += "</div>";
          });
        }
        return html + "</div>";
      }

      function render() {
        var root = document.getElementById("root");

        if (state.loading) {
          root.innerHTML =
            '<div style="padding: 40px; font-size: 14px; font-weight: 600; color: var(--color-neutral-700);">Loading procurement packages…</div>';
          return;
        }
        if (state.error) {
          root.innerHTML =
            '<div class="blueprint" style="padding: 24px; background: #fdeceb;">' +
            renderCorners() +
            '<div style="font-size: 15px; font-weight: 700; color: #e2445c; margin-bottom: 6px;">Could not load packages</div>' +
            '<div style="font-size: 13px; color: var(--color-neutral-800); margin-bottom: 14px;">' +
            esc(state.error) +
            "</div>" +
            '<button data-action="retry" style="height: 34px; padding: 0 14px; font-size: 13px; font-weight: 600; border: 1px solid var(--color-divider); border-radius: 4px; background: #fff; color: var(--color-accent); cursor: pointer;">Retry</button></div>';
          return;
        }

        var v = computeView();
        saveTrendSnapshot(v.counts);
        var html = "";
        var ctl = "height: 34px; padding: 0 10px; font-size: 13px; font-family: var(--font-body); border: 1px solid var(--color-divider); border-radius: 4px; background: #fff; color: var(--color-text);";

        if (DEMO) {
          html +=
            '<div class="blueprint" style="padding: 9px 14px; background: #fff8e0; border-color: #ffcb00;">' +
            renderCorners() +
            '<span style="font-size: 12px; font-weight: 700; color: #8a6100;">Demo data</span> ' +
            '<span style="font-size: 12.5px; color: var(--color-neutral-800);">Sample packages for previewing the call-off tier. Drop <code>?demo</code> from the URL to load live monday.com data.</span></div>';
        }

        // Header (Holden mark + title, same style as the Design Packages Timeline)
        var dateText = fmt(TODAY);
        html +=
          '<div class="pr-header">' +
          '<div style="display: flex; align-items: center; gap: 14px; min-width: 260px;">' + HOLDEN_MARK +
          '<div><h1 style="font-size: clamp(20px, 2.2vw, 26px); font-weight: 700; line-height: 1.15; margin: 0; color: #1d2730;">Procurement Package Overview</h1>' +
          '<div style="margin-top: 2px; font-size: 12.5px; font-weight: 500; color: #5f6b76;">Material Orders · ' +
          esc(state.project === "all" ? "All projects" : state.project) + " · " + esc(dateText) + "</div></div></div>" +
          '<div class="no-pdf" style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px;">' +
          '<input id="query-input" type="search" placeholder="Search packages…" aria-label="Search packages" autocomplete="off" value="' +
          attrEsc(state.query || "") + '" style="width: 240px; max-width: 100%; ' + ctl + '" />' +
          '<select id="project-select" aria-label="Project" style="' + ctl + '">' +
          '<option value="all"' + (state.project === "all" ? " selected" : "") + ">All projects</option>" +
          v.projectOptions.map(function (name) {
            return '<option value="' + attrEsc(name) + '"' + (state.project === name ? " selected" : "") + ">" + esc(name) + "</option>";
          }).join("") +
          "</select>" +
          '<button data-action="toggle-all" style="' + ctl + ' padding: 0 14px; font-weight: 600; color: var(--color-accent); cursor: pointer;">' + v.toggleAllLabel + "</button>" +
          '<button data-action="download-pdf" id="pdf-btn" style="' + ctl + ' padding: 0 14px; font-weight: 600; color: var(--color-accent); cursor: pointer;">Download PDF</button>' +
          '<button data-action="refresh" title="Refresh" aria-label="Refresh" style="width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--color-divider); border-radius: 6px; background: #fff; color: var(--color-neutral-700); cursor: pointer;">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path><path d="M8 16H3v5"></path></svg>' +
          "</button></div></div>";

        // Summary tiles with week-on-week trend (Design Packages Timeline style)
        html += '<div class="pr-tiles no-break">';
        v.stats.forEach(function (s) {
          html +=
            '<button class="pr-tile" data-action="filter" data-key="' + s.key + '" style="' + s.style + '">' +
            (s.trend ? '<span class="pr-trend">' + esc(s.trend.text) + "</span>" : "") +
            '<span class="pr-tile-num">' + s.count + "</span>" +
            '<span class="pr-tile-lbl">' + s.label + "</span></button>";
        });
        html += "</div>";

        // One-line timeline key (as in the Design Packages Timeline)
        html += '<div class="pr-legend no-break">' +
          v.legend.map(function (l) {
            return '<span class="pr-legend-item"><span class="pr-legend-dot" style="background: ' + l.swatch + ';"></span>' + l.label + "</span>";
          }).join("") + "</div>";

        html += renderActions(v.actions);
        html += renderQuality(v.quality);

        html += '<div style="display: flex; flex-direction: column; gap: 16px;">';
        v.groups.forEach(function (g) {
          html +=
            '<div><button data-action="toggle-group" data-key="' + g.key + '" style="' + g.headerStyle + '">' +
            '<span style="font-size: 15px; font-weight: 700; min-width: 0;">' + g.label + "</span>" +
            '<span style="flex: 1;"></span>' +
            '<span style="font-size: 12.5px; opacity: 0.92; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">' + g.hint + "</span>" +
            '<span style="font-size: 13px; font-weight: 600; white-space: nowrap; flex: none;">' + g.count + (g.count === 1 ? " package" : " packages") + "</span>" +
            '<span style="font-size: 11px; flex: none;">' + (g.open ? "▾" : "▸") + "</span></button>";
          if (g.open) {
            html += '<div class="pr-list" style="margin-top: 8px;">';
            g.packages.forEach(function (p) { html += renderRow(p); });
            html += "</div>";
          }
          html += "</div>";
        });
        html += "</div>";

        if (v.noResults) {
          html +=
            '<div class="blueprint" style="padding: 28px; text-align: center;">' + renderCorners() +
            '<div style="font-size: 18px; font-weight: 600;">No packages match this filter</div>' +
            '<div style="font-size: 13px; color: var(--color-neutral-700); margin-top: 4px;">Clear the search box or the status filter above.</div></div>';
        }

        html += renderClosed(v.closed);

        html +=
          '<div style="font-size: 11.5px; color: var(--color-neutral-600); letter-spacing: 0.04em;">' + v.footNote + "</div>";

        // preserve focus + caret across the re-render (otherwise the search box
        // loses focus after every keystroke and only accepts one character)
        var activeId = document.activeElement && document.activeElement.id;
        var caret = null;
        if (activeId === "query-input") {
          try { caret = document.activeElement.selectionStart; } catch (e) { caret = null; }
        }

        root.innerHTML = html;

        if (activeId) {
          var again = document.getElementById(activeId);
          if (again) {
            again.focus();
            if (caret != null && again.setSelectionRange) {
              try { again.setSelectionRange(caret, caret); } catch (e) {}
            }
          }
        }
      }

      // ---------- Download PDF of the overview as shown ----------
      // html2canvas + jsPDF load on the first click only. Pages are A4 landscape and break
      // between rows/sections where possible, so a package row isn't cut in half.
      var PDF_LIBS = [
        { src: "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js", ready: function () { return typeof window.html2canvas === "function"; } },
        { src: "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js", ready: function () { return !!(window.jspdf && window.jspdf.jsPDF); } },
      ];
      function loadPdfLibs() {
        return Promise.all(PDF_LIBS.map(function (lib) {
          if (lib.ready()) return null;
          return new Promise(function (resolve) {
            var s = document.createElement("script");
            s.src = lib.src;
            s.onload = resolve;
            s.onerror = resolve; // checked below
            document.head.appendChild(s);
          });
        })).then(function () {
          if (!PDF_LIBS.every(function (l) { return l.ready(); }))
            throw new Error("The PDF tools could not be loaded (check the internet connection).");
        });
      }

      async function downloadOverviewPdf(btn) {
        if (btn.disabled) return;
        var label = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Preparing PDF…";
        var root = document.getElementById("root");
        try {
          await loadPdfLibs();
          document.body.classList.add("pdf-capture");
          var rootRect = root.getBoundingClientRect();
          var scale = rootRect.height * 2 > 30000 ? Math.max(1, 30000 / rootRect.height) : 2;
          var canvas = await window.html2canvas(root, {
            scale: scale,
            backgroundColor: "#f6f7fb",
            useCORS: true,
            logging: false,
            windowWidth: document.documentElement.scrollWidth,
          });
          // Places where a page may end: the top of each section, row and block.
          var ratio = canvas.height / root.getBoundingClientRect().height;
          var top0 = root.getBoundingClientRect().top;
          var breaks = Array.prototype.map.call(
            root.querySelectorAll(":scope > *, .pr-pkg, .pr-list, [data-action='toggle-group'], .pr-act, .pr-act-group"),
            function (el) { return Math.round((el.getBoundingClientRect().top - top0) * ratio); },
          ).filter(function (y) { return y > 0; }).sort(function (a, b) { return a - b; });

          var pdf = new window.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
          var pageW = 297, pageH = 210, margin = 8;
          var contentW = pageW - margin * 2, contentH = pageH - margin * 2;
          var pxPerMm = canvas.width / contentW;
          var pagePx = Math.floor(contentH * pxPerMm);
          var start = 0, first = true;
          while (start < canvas.height - 2) {
            var end = Math.min(canvas.height, start + pagePx);
            if (end < canvas.height) {
              var best = null;
              breaks.forEach(function (y) { if (y > start + pagePx * 0.3 && y <= end) best = y; });
              if (best) end = best;
            }
            var slice = document.createElement("canvas");
            slice.width = canvas.width;
            slice.height = end - start;
            slice.getContext("2d").drawImage(canvas, 0, start, canvas.width, end - start, 0, 0, canvas.width, end - start);
            if (!first) pdf.addPage();
            pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, contentW, (end - start) / pxPerMm);
            first = false;
            start = end;
          }
          var name = "Procurement Overview - " + (state.project === "all" ? "All projects" : state.project) + " - " + toISODateLocal(TODAY) + ".pdf";
          pdf.save(name.replace(/[\\/:*?"<>|]/g, "-"));
        } catch (err) {
          console.error(err);
          alert("Couldn't create the PDF: " + ((err && err.message) || err));
        } finally {
          document.body.classList.remove("pdf-capture");
          var b = document.getElementById("pdf-btn") || btn;
          b.disabled = false;
          b.textContent = label;
        }
      }

