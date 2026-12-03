      async function loadData() {
        try {
          var txt = function (cv, id) {
            var c = cv[id];
            if (!c) return null;
            return c.text || c.display_value || null;
          };

          // ---------- 1. every Procurement item (classic board, no capabilities) ----------
          // Unfiltered column_values: Quantity+unit, Call-Offs and Purchase Orders are resolved
          // by title, so the query can't be narrowed to a known id list. The reflection column
          // returns the linked Element AND that Element's parent (Scope) in the same pass.
          var procBoardId = await resolveProcurementBoardId();
          var procFields =
            "id name group { id title } column_values { id text column { title } ... on BoardRelationValue { linked_item_ids linked_items { id parent_item { id } } } ... on MirrorValue { display_value } }";
          var procItems = [];
          var first = await apiOrThrow(
            "query ($boardId: [ID!]) { boards(ids: $boardId) { items_page(limit: 500) { cursor items { " +
              procFields +
              " } } } }",
            { boardId: [procBoardId] },
          );
          var page = first.boards[0].items_page;
          procItems = procItems.concat(page.items);
          while (page.cursor) {
            var nx = await apiOrThrow(
              "query ($cursor: String!) { next_items_page(limit: 500, cursor: $cursor) { cursor items { " +
                procFields +
                " } } }",
              { cursor: page.cursor },
            );
            page = nx.next_items_page;
            procItems = procItems.concat(page.items);
          }

          var procById = {};
          var coById = {};
          var poById = {};
          var projectIdsToResolve = [];
          procItems.forEach(function (it) {
            var cv = {};
            var byTitle = {};
            it.column_values.forEach(function (c) {
              cv[c.id] = c;
              if (c.column && c.column.title)
                byTitle[normTitle(c.column.title)] = c;
            });
            var coCol =
              cv[COL_CALL_OFFS] ||
              pick(byTitle, ["Call-Offs", "Call Offs", "Call-off Reference"]);
            var poCol =
              cv[COL_PURCHASE_ORDERS] ||
              pick(byTitle, ["Purchase Orders", "Purchase Order", "PO ID"]);

            // A package can link to MORE THAN ONE Element (e.g. "Flashings" + "Panels"
            // both linked to one package) — collect all of them, not just the first.
            // Stale/legacy links straight to a top-level row (no parent_item) are skipped.
            var rel = cv[COL_PROC_TO_ELEMENT];
            var linked = rel && rel.linked_items ? rel.linked_items : [];
            var els = [];
            for (var i = 0; i < linked.length; i++) {
              if (linked[i] && linked[i].parent_item) els.push(linked[i]);
            }
            // Bar 1's dates still anchor to ONE Scope — use the first linked Element's parent.
            // If a package's Elements ever span more than one Scope, only this first one's
            // dates are used; worth flagging if that turns out to matter in practice.
            var primaryEl = els.length ? els[0] : null;

            procById[it.id] = {
              id: it.id,
              name: it.name,
              cv: cv,
              byTitle: byTitle,
              groupId: it.group ? it.group.id : null,
              elementIds: els.map(function (e) {
                return String(e.id);
              }),
              scopeId: primaryEl ? String(primaryEl.parent_item.id) : null,
              callOffIds:
                coCol && coCol.linked_item_ids
                  ? coCol.linked_item_ids.slice()
                  : [],
              poIds:
                poCol && poCol.linked_item_ids
                  ? poCol.linked_item_ids.slice()
                  : [],
            };
            // Connect-board columns usually populate a comma-separated display text already;
            // only fall back to a linked-item name lookup when text comes back empty.
            var pc = cv[COL_PROJECT];
            if (pc && !pc.text && !pc.display_value && pc.linked_item_ids) {
              pc.linked_item_ids.forEach(function (pid) {
                if (projectIdsToResolve.indexOf(pid) === -1)
                  projectIdsToResolve.push(pid);
              });
            }
          });

          if (projectIdsToResolve.length) {
            var projRes = await fetchItemsBatched(
              "query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id name } }",
              projectIdsToResolve,
            );
            noteApiErrors(projRes);
            if (!projRes.errors) {
              var projNames = {};
              projRes.data.items.forEach(function (pi) {
                projNames[pi.id] = pi.name;
              });
              Object.keys(procById).forEach(function (k) {
                var pc = procById[k].cv[COL_PROJECT];
                if (pc && !pc.text && !pc.display_value && pc.linked_item_ids) {
                  pc._resolvedText =
                    pc.linked_item_ids
                      .map(function (pid) {
                        return projNames[pid];
                      })
                      .filter(Boolean)
                      .join(", ") || null;
                }
              });
            }
          }

          // ---------- 1b. one batched fetch of every linked call-off ----------
          var allCoIds = [];
          Object.keys(procById).forEach(function (k) {
            procById[k].callOffIds.forEach(function (id) {
              if (allCoIds.indexOf(id) === -1) allCoIds.push(id);
            });
          });
          if (allCoIds.length) {
            var coQuery =
              "query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id name column_values { id text column { title } ... on MirrorValue { display_value } } } }";
            var coRes = await fetchItemsBatched(coQuery, allCoIds);
            noteApiErrors(coRes);
            if (!coRes.errors) {
              coRes.data.items.forEach(function (it) {
                var bt = {};
                it.column_values.forEach(function (c) {
                  if (c.column && c.column.title)
                    bt[normTitle(c.column.title)] = c;
                });
                coById[it.id] = {
                  id: it.id,
                  name: it.name,
                  qtyCalledOff: num(
                    cvText(pick(bt, ["Qty Called Off", "Quantity Called Off"])),
                  ),
                  qtyReceived: num(
                    cvText(
                      pick(bt, [
                        "Qty Received (rollup)",
                        "Qty Received",
                        "Quantity Received",
                      ]),
                    ),
                  ),
                  callOffStatus: cvText(
                    pick(bt, ["Call-off Status", "Call Off Status"]),
                  ),
                  plannedIssue: cvText(pick(bt, ["Planned Issue"])),
                  actualIssue: cvText(
                    pick(bt, ["Actual Issue", "Date Issued"]),
                  ),
                };
              });
            }
          }

          // ---------- 1c. linked Purchase Orders (name = the PO reference) ----------
          var allPoIds = [];
          Object.keys(procById).forEach(function (k) {
            procById[k].poIds.forEach(function (id) {
              if (allPoIds.indexOf(id) === -1) allPoIds.push(id);
            });
          });
          if (allPoIds.length) {
            var poQuery =
              "query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id name column_values { id text column { title } ... on MirrorValue { display_value } } } }";
            var poRes = await fetchItemsBatched(poQuery, allPoIds);
            noteApiErrors(poRes);
            if (!poRes.errors) {
              poRes.data.items.forEach(function (it) {
                var bt = {};
                it.column_values.forEach(function (c) {
                  if (c.column && c.column.title)
                    bt[normTitle(c.column.title)] = c;
                });
                var st = cvText(pick(bt, ["PO Status", "Status"]));
                poById[it.id] = {
                  id: it.id,
                  name: it.name,
                  status: st,
                  placeholder: normTitle(st).indexOf("placeholder") > -1,
                };
              });
            }
          }

          // ---------- 2. each distinct Element's own supplier subitems ----------
          // Element sits directly above the leaf level, so its subitems ARE its suppliers —
          // no descendant walk. capabilities: [CALCULATED] is required on the multi-level board.
          var elementIds = [];
          var scopeIds = [];
          Object.keys(procById).forEach(function (k) {
            var pr = procById[k];
            (pr.elementIds || []).forEach(function (eid) {
              if (elementIds.indexOf(eid) === -1) elementIds.push(eid);
            });
            if (pr.scopeId && scopeIds.indexOf(pr.scopeId) === -1)
              scopeIds.push(pr.scopeId);
          });

          // BatteryValue's battery_value entries carry a numeric label KEY (e.g. "3"), not the
          // label text itself — resolve those keys through the column's own settings_str,
          // same as monday's Status/Color column labels have always worked.
          var STATUS_LABELS = {};
          try {
            var labelsRes = await apiOrThrow(
              'query ($boardId: [ID!]) { boards(ids: $boardId) { columns(ids: ["' +
                COL_SUPPLIER_STATUS +
                '"]) { settings_str } } }',
              { boardId: [SUPPLIER_SELECTION_BOARD_ID] },
            );
            var settingsStr =
              labelsRes.boards &&
              labelsRes.boards[0] &&
              labelsRes.boards[0].columns[0] &&
              labelsRes.boards[0].columns[0].settings_str;
            if (settingsStr) {
              var parsed = JSON.parse(settingsStr);
              STATUS_LABELS = (parsed && parsed.labels) || {};
            }
          } catch (e) {
            console.warn(
              "Could not resolve Status column labels — battery_value status will show blank instead of crashing.",
              e,
            );
          }
          var batteryLabel = function (cv, id) {
            var c = cv[id];
            var bv = c && c.battery_value;
            if (!bv || !bv.length) return null;
            // Leaf (Supplier) item with a static value has exactly one entry.
            var key = String(bv[0].key);
            return STATUS_LABELS[key] || null;
          };

          var elementById = {};
          var suppCols = [
            COL_SUPPLIER_STATUS,
            COL_RFQ_SENT_ACTUAL,
            COL_SUPPLIER_QUOTE_RECEIVED,
          ];
          // COL_SUPPLIER_STATUS has rollup enabled on this multi-level board, which means it
          // resolves to BatteryValue instead of plain StatusValue — even on leaf (Supplier)
          // items with a perfectly ordinary static value. text may not populate for it, so
          // battery_value is fetched as a fallback and resolved through STATUS_LABELS below.
          var elQuery =
            'query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id name subitems { id name column_values(ids: ["' +
            suppCols.join('","') +
            '"], capabilities: [CALCULATED]) { id text ... on MirrorValue { display_value } ... on BatteryValue { battery_value { key count } is_leaf } } } } }';
          for (
            var ec = 0, eChunks = chunk(elementIds, 100);
            ec < eChunks.length;
            ec++
          ) {
            var elData = await apiOrThrow(elQuery, { itemId: eChunks[ec] });
            elData.items.forEach(function (it) {
              elementById[String(it.id)] = {
                elementName: it.name,
                supplierRows: (it.subitems || []).map(function (s) {
                  var cv = {};
                  s.column_values.forEach(function (c) {
                    cv[c.id] = c;
                  });
                  return {
                    name: s.name,
                    status:
                      txt(cv, COL_SUPPLIER_STATUS) ||
                      batteryLabel(cv, COL_SUPPLIER_STATUS),
                    rfqSent: txt(cv, COL_RFQ_SENT_ACTUAL),
                    quoteReceived: txt(cv, COL_SUPPLIER_QUOTE_RECEIVED),
                  };
                }),
              };
            });
          }

          // ---------- 3. each distinct Scope's own planned dates ----------
          var scopeById = {};
          var scopeCols = [
            COL_ISSUE_RFQ_PLANNED,
            COL_SUBMIT_ANALYSIS_PLANNED,
            COL_PO_REQUIRED_PLANNED,
          ];
          if (COL_DATE_QUOTE_REQD_PLANNED)
            scopeCols.push(COL_DATE_QUOTE_REQD_PLANNED);
          var scQuery =
            'query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id group { id } column_values(ids: ["' +
            scopeCols.join('","') +
            '"], capabilities: [CALCULATED]) { id text ... on MirrorValue { display_value } } } }';
          for (
            var sc = 0, sChunks = chunk(scopeIds, 100);
            sc < sChunks.length;
            sc++
          ) {
            var scData = await apiOrThrow(scQuery, { itemId: sChunks[sc] });
            scData.items.forEach(function (it) {
              var cv = {};
              it.column_values.forEach(function (c) {
                cv[c.id] = c;
              });
              scopeById[String(it.id)] = {
                plan: txt(cv, COL_ISSUE_RFQ_PLANNED),
                pco: txt(cv, COL_SUBMIT_ANALYSIS_PLANNED),
                cco: txt(cv, COL_PO_REQUIRED_PLANNED),
                quoteReqd: COL_DATE_QUOTE_REQD_PLANNED
                  ? txt(cv, COL_DATE_QUOTE_REQD_PLANNED)
                  : null,
                groupId: it.group ? it.group.id : null,
              };
            });
          }

          // ---------- 4. one DATA entry per Procurement package ----------
          DATA = procItems.map(function (it) {
            var pr = procById[it.id];
            var cv = pr.cv;
            var cn = splitCodeName(pr.name);
            // Resolve EVERY linked Element (not just one) — union their suppliers for the
            // breakdown table, and join their names for display. Bar 1's dates still come
            // from a single Scope (the first linked Element's parent), set above.
            var elements = (pr.elementIds || [])
              .map(function (eid) {
                return elementById[eid];
              })
              .filter(Boolean);
            var scope = pr.scopeId ? scopeById[pr.scopeId] : null;

            var supplierRows = [];
            elements.forEach(function (el) {
              supplierRows = supplierRows.concat(el.supplierRows || []);
            });
            var elementNames = elements
              .map(function (el) {
                return el.elementName;
              })
              .filter(Boolean)
              .join(", ");
            var quoteAgg = aggregateQuotes(supplierRows);
            var earliestRfqSent = aggregateRfqSent(supplierRows);
            var act = earliestRfqSent ? toISODateLocal(earliestRfqSent) : null;

            var plan = scope ? scope.plan || null : null;
            var empty = null;
            if (!elements.length)
              empty =
                "No linked Supplier Selection Element on this Procurement package — RFQ, quote and supplier decision dates cannot be resolved yet.";
            else if (!scope)
              empty =
                "The linked Supplier Selection Element has no parent Scope, so there are no planned dates to anchor the schedule to.";
            else if (!plan)
              empty =
                "No planned RFQ date on the linked Supplier Selection Scope, so the backward schedule has nothing to anchor to.";

            var projectCol = cv[COL_PROJECT];
            var status = txt(cv, COL_STATUS);
            return {
              id: pr.id,
              code: cn.code,
              name: cn.name,
              // Live status straight off the Procurement item (written by n8n) — anything
              // unrecognized or empty degrades to 'none'. One package per card, so no reduce.
              st: LABEL_TO_KEY[status] || "none",
              status: status,
              statusKey: LABEL_TO_KEY[status] || "none",
              plan: plan,
              pco: scope ? scope.pco || null : null,
              cco: scope ? scope.cco || null : null,
              quoteReqd: scope ? scope.quoteReqd || null : null,
              act: act,
              quoteAgg: quoteAgg,
              supplierRows: supplierRows,
              elementName: elementNames || null,
              site: txt(cv, COL_SITE_INSTALL),
              leadTime:
                cv[COL_LEAD_TIME] && cv[COL_LEAD_TIME].text
                  ? parseFloat(cv[COL_LEAD_TIME].text)
                  : null,
              poPlaced: txt(cv, COL_PO_PLACED),
              poRequired: txt(cv, COL_PO_REQUIRED),
              orderRequired: txt(cv, COL_ORDER_REQUIRED),
              orderPlaced: txt(cv, COL_ORDER_PLACED),
              confirmedDelivery: txt(cv, COL_CONFIRMED_DELIVERY),
              project: projectCol
                ? projectCol.text ||
                  projectCol.display_value ||
                  projectCol._resolvedText ||
                  null
                : null,
              quantity: num(
                cvText(
                  pick(pr.byTitle, [
                    "Quantity+unit",
                    "Quantity + unit",
                    "Quantity unit",
                    "Quantity",
                  ]),
                ),
              ),
              callOffs: pr.callOffIds
                .map(function (cid) {
                  return coById[cid];
                })
                .filter(Boolean)
                .sort(coSort),
              purchaseOrders: pr.poIds
                .map(function (pid2) {
                  return poById[pid2];
                })
                .filter(Boolean),
              // UNVERIFIED against the new structure: the Active/Closed filter values are
              // Supplier Selection group ids, so this keeps reading the resolved Scope's group.
              groupId: scope ? scope.groupId : null,
              empty: empty,
            };
          });

          setState({ loading: false, error: null });
        } catch (err) {
          AM.reportLoadFailure(err, "Couldn't load procurement data");
          setState({
            loading: false,
            error: (err && err.message) || String(err),
          });
        }
      }

