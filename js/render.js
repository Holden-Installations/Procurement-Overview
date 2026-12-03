      // ---------- HTML builders ----------
      function esc(s) {
        return (s == null ? "" : String(s))
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;");
      }

      function renderCorners() {
        return '<i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>';
      }

      function renderCard(p) {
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
              '<div style="position: relative; height: 26px; background: #e6e9ef; border-radius: 4px; overflow: hidden;">';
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
                    '<div style="position: relative; height: 12px; background: var(--color-neutral-200); border-radius: 3px;">';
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
        var html = "";

        if (DEMO) {
          html +=
            '<div class="blueprint" style="padding: 9px 14px; background: #fff8e0; border-color: #ffcb00;">' +
            renderCorners() +
            '<span style="font-size: 12px; font-weight: 700; color: #8a6100;">Demo data</span> ' +
            '<span style="font-size: 12.5px; color: var(--color-neutral-800);">Sample packages for previewing the call-off tier. Drop <code>?demo</code> from the URL to load live monday.com data.</span></div>';
        }

        html +=
          '<div style="display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; border-bottom: 1px solid var(--color-divider); padding-bottom: 14px;">' +
          '<div style="min-width: 260px;"><div style="font-family: var(--font-heading); font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-neutral-700);">Commercial | Procurement</div>' +
          '<h1 style="font-size: clamp(22px, 2.4vw, 30px); font-weight: 700; line-height: 1.15; margin: 2px 0 0;">Procurement Package Overview</h1></div>' +
          '<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px;">' +
          '<select id="package-select" style="max-width: 260px; height: 34px; padding: 0 8px; font-size: 13px; letter-spacing: 0; text-transform: none; font-family: var(--font-body); border: 1px solid var(--color-divider); border-radius: 4px; background: #fff; color: var(--color-text);">' +
          '<option value="all"' +
          (state.pkg === "all" ? " selected" : "") +
          ">All packages</option>" +
          v.packageOptions
            .map(function (o) {
              return (
                '<option value="' +
                esc(o.value) +
                '"' +
                (state.pkg === o.value ? " selected" : "") +
                ">" +
                esc(o.label) +
                "</option>"
              );
            })
            .join("") +
          "</select>" +
          '<select id="project-select" style="height: 34px; padding: 0 8px; font-size: 13px; letter-spacing: 0; text-transform: none; font-family: var(--font-body); border: 1px solid var(--color-divider); border-radius: 4px; background: #fff; color: var(--color-text);">' +
          '<option value="all"' +
          (state.project === "all" ? " selected" : "") +
          ">All projects</option>" +
          v.projectOptions
            .map(function (name) {
              return (
                '<option value="' +
                esc(name) +
                '"' +
                (state.project === name ? " selected" : "") +
                ">" +
                esc(name) +
                "</option>"
              );
            })
            .join("") +
          "</select>" +
          '<select id="group-select" style="height: 34px; padding: 0 8px; font-size: 13px; letter-spacing: 0; text-transform: none; font-family: var(--font-body); border: 1px solid var(--color-divider); border-radius: 4px; background: #fff; color: var(--color-text);">' +
          [
            ["all", "Active + closed"],
            ["topics", "Active packages"],
            ["group_mm5zx8vr", "Closed packages"],
          ]
            .map(function (o) {
              return (
                '<option value="' +
                o[0] +
                '"' +
                (state.pkgGroup === o[0] ? " selected" : "") +
                ">" +
                o[1] +
                "</option>"
              );
            })
            .join("") +
          "</select>" +
          '<label style="display: flex; align-items: center; gap: 7px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; font-family: var(--font-heading); color: var(--color-neutral-700);">Sort' +
          '<select id="sort-select" style="height: 34px; padding: 0 8px; font-size: 13px; letter-spacing: 0; text-transform: none; font-family: var(--font-body); border: 1px solid var(--color-divider); border-radius: 4px; background: #fff; color: var(--color-text);">' +
          [
            "severity:Worst status first",
            "critical:Critical call-off date",
            "site:Site install date",
            "float:Least float first",
            "name:Package name",
          ]
            .map(function (o) {
              var parts = o.split(":");
              return (
                '<option value="' +
                parts[0] +
                '"' +
                (state.sort === parts[0] ? " selected" : "") +
                ">" +
                parts[1] +
                "</option>"
              );
            })
            .join("") +
          "</select></label>" +
          '<button data-action="toggle-all" style="height: 34px; padding: 0 14px; font-size: 13px; font-weight: 600; border: 1px solid var(--color-divider); border-radius: 4px; background: #fff; color: var(--color-accent); cursor: pointer;">' +
          v.toggleAllLabel +
          "</button>" +
          '<button data-action="refresh" title="Refresh" style="width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--color-divider); border-radius: 6px; background: #fff; color: var(--color-neutral-700); cursor: pointer;">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path><path d="M8 16H3v5"></path></svg>' +
          "</button>" +
          "</div></div>";

        html +=
          '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(168px, 1fr)); gap: 12px;">';
        v.stats.forEach(function (s) {
          html +=
            '<button data-action="filter" data-key="' +
            s.key +
            '" style="' +
            s.style +
            '">' +
            '<div style="font-size: 30px; font-weight: 700; line-height: 1;">' +
            s.count +
            "</div>" +
            '<div style="font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; margin-top: 6px; line-height: 1.25;">' +
            s.label +
            "</div></button>";
        });
        html += "</div>";

        html +=
          '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 12px;">' +
          '<div class="blueprint" style="padding: 14px 16px;">' +
          renderCorners() +
          '<div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-neutral-700); margin-bottom: 10px;">Timeline key</div>' +
          '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px 18px;">' +
          v.legend
            .map(function (l) {
              return (
                '<div style="display: flex; align-items: center; gap: 8px; font-size: 12.5px; line-height: 1.35; min-width: 0; white-space: nowrap;"><span style="width: 20px; height: 10px; border-radius: 2px; flex: none; background: ' +
                l.swatch +
                ';"></span><span>' +
                l.label +
                "</span></div>"
              );
            })
            .join("") +
          "</div></div>" +
          '<div class="blueprint" style="padding: 14px 16px;">' +
          renderCorners() +
          '<div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-neutral-700); margin-bottom: 10px;">Status codes</div>' +
          '<div style="display: flex; flex-wrap: wrap; gap: 8px 10px;">' +
          v.statusKey
            .map(function (k) {
              return '<span style="' + k.style + '">' + k.label + "</span>";
            })
            .join("") +
          "</div></div></div>";

        html +=
          '<div style="display: flex; flex-direction: column; gap: 16px;">';
        v.groups.forEach(function (g) {
          html +=
            '<div><button data-action="toggle-group" data-key="' +
            g.key +
            '" style="' +
            g.headerStyle +
            '">' +
            '<span style="font-size: 15px; font-weight: 700; min-width: 0;">' +
            g.label +
            "</span>" +
            '<span style="flex: 1;"></span>' +
            '<span style="font-size: 12.5px; opacity: 0.92; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">' +
            g.hint +
            "</span>" +
            '<span style="font-size: 13px; font-weight: 600; white-space: nowrap; flex: none;">' +
            g.count +
            (g.count === 1 ? " package" : " packages") +
            "</span>" +
            '<span style="font-size: 11px; flex: none;">' +
            (g.open ? "▾" : "▸") +
            "</span></button>";
          if (g.open) {
            html +=
              '<div style="display: flex; flex-direction: column; gap: 12px; padding-top: 12px;">';
            g.packages.forEach(function (p) {
              html += renderCard(p);
            });
            html += "</div>";
          }
          html += "</div>";
        });
        html += "</div>";

        if (v.noResults) {
          html +=
            '<div class="blueprint" style="padding: 28px; text-align: center;">' +
            renderCorners() +
            '<div style="font-size: 18px; font-weight: 600;">No packages match this filter</div>' +
            '<div style="font-size: 13px; color: var(--color-neutral-700); margin-top: 4px;">Clear the search box or the status filter above.</div></div>';
        }

        html +=
          '<div style="font-size: 11.5px; color: var(--color-neutral-600); letter-spacing: 0.04em;">' +
          v.footNote +
          "</div>";

        // preserve focus + caret across the re-render (otherwise the filter box
        // loses focus after every keystroke and only accepts one character)
        var activeId = document.activeElement && document.activeElement.id;
        var caret = null;
        if (activeId === "query-input") {
          try {
            caret = document.activeElement.selectionStart;
          } catch (e) {
            caret = null;
          }
        }

        root.innerHTML = html;

        if (activeId) {
          var again = document.getElementById(activeId);
          if (again) {
            again.focus();
            if (caret != null && again.setSelectionRange) {
              try {
                again.setSelectionRange(caret, caret);
              } catch (e) {}
            }
          }
        }
      }

