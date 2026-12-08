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
          // PERF: the status-label look-up needs nothing else, so in parallel mode it
          // starts straight away (its result is used exactly as before, further down).
          var labelsPromise = null;
          var startLabels = function () {
            if (!labelsPromise) {
              labelsPromise = apiOrThrow(
                'query ($boardId: [ID!]) { boards(ids: $boardId) { columns(ids: ["' +
                  COL_SUPPLIER_STATUS +
                  '"]) { settings_str } } }',
                { boardId: [SUPPLIER_SELECTION_BOARD_ID] },
              );
              labelsPromise.catch(function () {}); // handled where it is awaited
            }
            return labelsPromise;
          };
          if (LOAD_MODE === "parallel") startLabels();
          // Bulk Order (Supplier Selection) column list, to find the two "(Actual)" date
          // columns by title. Optional: if it fails, those actual dates just show as not set.
          var ssColsPromise = null;
          var startSsCols = function () {
            if (!ssColsPromise) {
              ssColsPromise = apiOrThrow(
                "query ($boardId: [ID!]) { boards(ids: $boardId) { columns { id title type } } }",
                { boardId: [SUPPLIER_SELECTION_BOARD_ID] },
              ).then(function (d0) { return (d0.boards && d0.boards[0] && d0.boards[0].columns) || []; },
                function (e) { console.warn("Couldn't read the Bulk Order column list:", e); return []; });
            }
            return ssColsPromise;
          };
          if (LOAD_MODE === "parallel") startSsCols();
          var procBoardId = await resolveProcurementBoardId();
          var procFields =
            "id name group { id title } column_values { id text column { title } ... on BoardRelationValue { linked_item_ids linked_items { id parent_item { id } } } ... on MirrorValue { display_value } }";
          var procItems = [];
          var fastItems = null;
          if (LOAD_MODE === "parallel") {
            try {
              fastItems = await fetchProcurementItemsParallel(procBoardId, procFields);
            } catch (e) {
              console.warn("Parallel Procurement read failed, using the original page-by-page read:", e);
              fastItems = null;
            }
          }
          if (fastItems) procItems = fastItems;
          else {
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

          // PERF: every look-up below depends only on the Procurement items above, so in
          // parallel mode they are all started now (a few at a time) and their results are
          // used in exactly the original order further down. "sequential" mode starts each
          // one at its original point instead, i.e. the original behaviour.
          var uniq = function (arr, id) { if (arr.indexOf(id) === -1) arr.push(id); };
          var preCoIds = [], prePoIds = [], preElementIds = [], preScopeIds = [];
          Object.keys(procById).forEach(function (k) {
            var pr0 = procById[k];
            pr0.callOffIds.forEach(function (id) { uniq(preCoIds, id); });
            pr0.poIds.forEach(function (id) { uniq(prePoIds, id); });
            (pr0.elementIds || []).forEach(function (eid) { uniq(preElementIds, eid); });
            if (pr0.scopeId) uniq(preScopeIds, pr0.scopeId);
          });
          var PROJ_Q = "query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id name } }";
          var LINKED_Q =
            "query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id name column_values { id text column { title } ... on MirrorValue { display_value } } } }";
          var EL_Q =
            'query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id name subitems { id name column_values(ids: ["' +
            [COL_SUPPLIER_STATUS, COL_RFQ_SENT_ACTUAL, COL_SUPPLIER_QUOTE_RECEIVED].join('","') +
            '"], capabilities: [CALCULATED]) { id text ... on MirrorValue { display_value } ... on BatteryValue { battery_value { key count } is_leaf } } } } }';
          var SC_COLS = [COL_ISSUE_RFQ_PLANNED, COL_SUBMIT_ANALYSIS_PLANNED, COL_PO_REQUIRED_PLANNED];
          if (COL_DATE_QUOTE_REQD_PLANNED) SC_COLS.push(COL_DATE_QUOTE_REQD_PLANNED);
          var ssActual = findScopeActualColumns(await startSsCols());
          if (ssActual.analysis) SC_COLS.push(ssActual.analysis.id);
          if (ssActual.decision) SC_COLS.push(ssActual.decision.id);
          var SC_Q =
            'query ($itemId: [ID!]) { items(ids: $itemId, limit: 100) { id group { id } column_values(ids: ["' +
            SC_COLS.join('","') +
            '"], capabilities: [CALCULATED]) { id text ... on MirrorValue { display_value } } } }';
          var once = function (fn) {
            var p = null;
            return function () {
              if (!p) { p = fn(); p.catch(function () {}); }
              return p;
            };
          };
          var startProj = once(function () { return fetchItemsBatched(PROJ_Q, projectIdsToResolve); });
          var startCo = once(function () { return fetchItemsBatched(LINKED_Q, preCoIds); });
          var startPo = once(function () { return fetchItemsBatched(LINKED_Q, prePoIds); });
          var elChunkList = chunk(preElementIds, 100).map(function (c) {
            return once(function () { return apiOrThrow(EL_Q, { itemId: c }); });
          });
          var scChunkList = chunk(preScopeIds, 100).map(function (c) {
            return once(function () { return apiOrThrow(SC_Q, { itemId: c }); });
          });
          if (LOAD_MODE === "parallel") {
            if (projectIdsToResolve.length) startProj();
            if (preCoIds.length) startCo();
            if (prePoIds.length) startPo();
            startLabels();
            elChunkList.forEach(function (f) { f(); });
            scChunkList.forEach(function (f) { f(); });
          }

          if (projectIdsToResolve.length) {
            var projRes = await startProj();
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
            var coRes = await startCo();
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
            var poRes = await startPo();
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
            var labelsRes = await startLabels();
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
            var elData = await elChunkList[ec]();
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
            var scData = await scChunkList[sc]();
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
                analysisActual: ssActual.analysis ? txt(cv, ssActual.analysis.id) : null,
                decisionActual: ssActual.decision ? txt(cv, ssActual.decision.id) : null,
              };
            });
          }

          // ---------- 4. one DATA entry per Procurement package ----------
          var freshData = procItems.map(function (it) {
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
              // Actual dates from Bulk Order: Submit Analysis (Actual) and
              // Supplier Decision (Actual), shown as "PO placed".
              analysisActual: scope ? scope.analysisActual || null : null,
              decisionActual: scope ? scope.decisionActual || null : null,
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

          onLoadSuccess(freshData);
        } catch (err) {
          onLoadError(err);
        }
      }

      // What happens with a finished load. Normally: show it (the original behaviour).
      // During a refresh behind the saved copy, loadHooks decides instead.
      var loadHooks = null;
      var lastFreshData = null;
      function onLoadSuccess(data) {
        lastFreshData = data;
        DATA_IS_FRESH = true;
        if (loadHooks) return loadHooks.success(data);
        DATA = data;
        setState({ loading: false, error: null });
      }
      function onLoadError(err) {
        AM.reportLoadFailure(err, "Couldn't load procurement data");
        if (loadHooks) return loadHooks.error(err);
        setState({
          loading: false,
          error: (err && err.message) || String(err),
        });
      }

      // ---------- PERF diagnostics (console, app frame) ----------
      // After every load: a [Load timing] line. To compare the original one-at-a-time
      // loading with the parallel loading on the live board, run:  compareLoadModes()
      // ---------- SAVED COPY (instant display) ----------
      // The last successful load is kept in this browser (IndexedDB). When the app opens,
      // the cards are drawn from it straight away with an "Updating…" note while fresh
      // data loads from monday. The final view always comes from monday:
      //  - fresh data the same      -> note disappears
      //  - fresh data different     -> cards redraw (filters, open cards and scroll kept)
      //  - fresh load fails         -> red note: you are looking at saved data
      // Set SAVED_COPY = false to switch this off. Refresh / Retry load fresh as before.
      var SAVED_COPY = true;
      var CACHE_VERSION = 2; // bump if the shape of DATA changes
      var CACHE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
      var CACHE_DB = "holden-procurement-overview";

      function stableJson(o) {
        return JSON.stringify(o, function (k, v) {
          return v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)
            ? Object.keys(v).sort().reduce(function (a, k2) { a[k2] = v[k2]; return a; }, {})
            : v;
        });
      }
      function idbOpen() {
        return new Promise(function (resolve, reject) {
          if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
          var req = indexedDB.open(CACHE_DB, 1);
          req.onupgradeneeded = function () { req.result.createObjectStore("boards"); };
          req.onsuccess = function () { resolve(req.result); };
          req.onerror = function () { reject(req.error); };
          req.onblocked = function () { reject(new Error("IndexedDB blocked")); };
        });
      }
      async function cacheRead(boardId) {
        try {
          var rec = await Promise.race([
            (async function () {
              var db = await idbOpen();
              try {
                return await new Promise(function (resolve, reject) {
                  var r = db.transaction("boards", "readonly").objectStore("boards").get(String(boardId));
                  r.onsuccess = function () { resolve(r.result || null); };
                  r.onerror = function () { reject(r.error); };
                });
              } finally { db.close(); }
            })(),
            new Promise(function (r) { setTimeout(function () { r(null); }, 1500); }),
          ]);
          if (!rec || rec.v !== CACHE_VERSION || !Array.isArray(rec.data)) return null;
          if (!(Date.now() - rec.savedAt < CACHE_MAX_AGE_MS)) return null;
          return rec;
        } catch (e) {
          return null;
        }
      }
      async function cacheWrite(boardId, data) {
        try {
          var db = await idbOpen();
          try {
            await new Promise(function (resolve, reject) {
              var tx = db.transaction("boards", "readwrite");
              tx.objectStore("boards").put({ v: CACHE_VERSION, savedAt: Date.now(), data: data }, String(boardId));
              tx.oncomplete = resolve;
              tx.onerror = function () { reject(tx.error); };
              tx.onabort = function () { reject(tx.error); };
            });
          } finally { db.close(); }
        } catch (e) {
          console.warn("Couldn't save the report copy in this browser (instant display skipped next time):", e);
        }
      }

      var SAVED_FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      function savedCopyNote(kind, savedAt, onClick) {
        var el = document.getElementById("savedCopyNote");
        if (!kind) { if (el) el.remove(); return; }
        if (!el) {
          el = document.createElement("div");
          el.id = "savedCopyNote";
          el.setAttribute("role", "status");
          el.className = "saved-copy-note";
          document.body.appendChild(el);
        }
        el.setAttribute("data-kind", kind);
        var when = savedAt ? SAVED_FMT.format(new Date(savedAt)) : "";
        if (kind === "updating") {
          el.innerHTML = '<span class="saved-copy-spin"></span>Updating from monday… showing data from ' + esc(when);
        } else {
          el.innerHTML = "Couldn’t load the latest data from monday. You are looking at saved data from " + esc(when) +
            '. <button type="button">Try again</button>';
          var btn = el.querySelector("button");
          if (btn && onClick) btn.addEventListener("click", onClick);
        }
      }

      var loadDataUntimed = loadData;
      var firstLoadDone = false;
      loadData = async function () {
        var t0 = performance.now(), c0 = apiStats.calls, shownMs = null, outcome = "fresh load";
        var useSaved = SAVED_COPY && !firstLoadDone && !DEMO;
        firstLoadDone = true;
        var boardId = null, cached = null;
        try { boardId = await resolveProcurementBoardId(); } catch (e) { boardId = null; }
        if (useSaved && boardId) cached = await cacheRead(boardId);
        lastFreshData = null;

        if (cached) {
          // 1. Draw the saved copy straight away.
          DATA = cached.data;
          DATA_IS_FRESH = false; // trend history is never saved from the saved copy
          setState({ loading: false, error: null });
          shownMs = Math.round(performance.now() - t0);
          savedCopyNote("updating", cached.savedAt);
          // 2. Fresh data behind it.
          loadHooks = {
            success: function (fresh) {
              if (stableJson(fresh) === stableJson(cached.data)) {
                DATA = fresh;
                saveTrendSnapshot(computeView().counts); // now confirmed fresh
                outcome = "saved copy was up to date";
              } else {
                var y = window.scrollY;
                DATA = fresh;
                setState({ loading: false, error: null });
                window.scrollTo(0, y);
                outcome = "redrawn with newer data";
              }
              savedCopyNote(null);
            },
            error: function () {
              outcome = "fresh load failed, saved copy kept on screen";
              DATA_IS_FRESH = false;
              savedCopyNote("failed", cached.savedAt, function () {
                savedCopyNote(null);
                firstLoadDone = false;
                loadData();
              });
            },
          };
          try { await loadDataUntimed(); } finally { loadHooks = null; }
        } else {
          await loadDataUntimed();
        }

        if (lastFreshData && boardId) cacheWrite(boardId, lastFreshData); // no need to wait
        try {
          console.info("[Load timing]", {
            mode: LOAD_MODE,
            shownFromSavedCopyMs: shownMs,
            loadMs: Math.round(performance.now() - t0),
            requests: apiStats.calls - c0,
            packages: DATA.length,
            outcome: outcome,
            error: state.error || null,
          });
        } catch (e) { /* diagnostics only */ }
      };

      window.compareLoadModes = async function (modes) {
        modes = modes || ["sequential", "parallel"];
        var keep = LOAD_MODE;
        var stable = function (o) {
          return JSON.stringify(o, function (k, v) {
            return v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)
              ? Object.keys(v).sort().reduce(function (a, k2) { a[k2] = v[k2]; return a; }, {})
              : v;
          });
        };
        var rows = [], reference = null;
        try {
          for (var i = 0; i < modes.length; i++) {
            LOAD_MODE = modes[i];
            var c0 = apiStats.calls, t0 = performance.now();
            await loadDataUntimed();
            var ms = Math.round(performance.now() - t0);
            var text = state.error ? null : stable(DATA);
            if (reference === null) reference = text;
            rows.push({
              method: modes[i],
              loadMs: ms,
              requests: apiStats.calls - c0,
              packages: DATA.length,
              callOffs: DATA.reduce(function (n, p) { return n + (p.callOffs || []).length; }, 0),
              suppliers: DATA.reduce(function (n, p) { return n + (p.supplierRows || []).length; }, 0),
              error: state.error || "",
              sameDataAsOriginal: text !== null && text === reference ? "YES" : "NO - DIFFERENT",
            });
          }
        } finally {
          LOAD_MODE = keep;
        }
        console.table(rows);
        return rows;
      };

      // ---------- week-on-week trend for the summary tiles ----------
      // monday has no history of these counts, so the view keeps one snapshot a day (per
      // project selection) in monday storage, and compares with the latest snapshot that is
      // at least 7 days old. Snapshots are only ever taken from fresh monday data.
      var DATA_IS_FRESH = false;
      var trendStore = {}; // storage key -> { loading, history }
      function trendKey() {
        return "procSummaryHistory:" + (state.project || "all");
      }
      function isoDay(dt) {
        return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
      }
      function trendHistory() {
        if (DEMO) return null;
        var key = trendKey();
        var t = trendStore[key];
        if (t) return t.history;
        trendStore[key] = { history: null };
        Promise.resolve()
          .then(function () { return monday.storage.instance.getItem(key); })
          .then(function (res) {
            var v = res && res.data && res.data.value;
            var h = {};
            try { h = v ? JSON.parse(v) || {} : {}; } catch (e) { h = {}; }
            trendStore[key].history = h;
            if (!state.loading && !state.error) render();
          })
          .catch(function () { trendStore[key].history = {}; });
        return null;
      }
      function trendPrevious() {
        var h = trendHistory();
        if (!h) return null;
        var cutoff = isoDay(new Date(TODAY.getTime() - 7 * 86400000));
        var best = null;
        Object.keys(h).forEach(function (k) { if (k <= cutoff && (!best || k > best)) best = k; });
        return best ? h[best] : null;
      }
      function saveTrendSnapshot(counts) {
        if (DEMO || !DATA_IS_FRESH || !counts) return;
        var key = trendKey(), t = trendStore[key];
        if (!t || !t.history) return; // wait until the existing history has loaded
        var today = isoDay(TODAY);
        if (JSON.stringify(t.history[today]) === JSON.stringify(counts)) return;
        t.history[today] = counts;
        var keys = Object.keys(t.history).sort();
        while (keys.length > 60) delete t.history[keys.shift()];
        try {
          monday.storage.instance.setItem(key, JSON.stringify(t.history));
        } catch (e) { /* trend is optional */ }
      }

      // ---------- Bulk Order "(Actual)" columns, found by title ----------
      // Matches e.g. "Submit Analysis for Approval (Actual)" and "Supplier Decision (Actual)"
      // in any capitalisation/punctuation. Reported once in the console so the match can be
      // checked; if a column isn't found, that actual date simply shows as not set.
      var reportedScopeCols = false;
      function findScopeActualColumns(cols) {
        var pickCol = function (must) {
          var hits = (cols || []).filter(function (c) {
            var t = normTitle(c.title);
            return must.every(function (m) { return t.indexOf(m) > -1; }) && t.indexOf("planned") < 0;
          });
          var dated = hits.filter(function (c) { return /date|formula|mirror|lookup/.test(c.type || ""); });
          return (dated[0] || hits[0]) || null;
        };
        var found = {
          analysis: pickCol(["analysis", "actual"]),
          decision: pickCol(["supplierdecision", "actual"]),
        };
        if (!reportedScopeCols) {
          reportedScopeCols = true;
          console.info("[Bulk Order actual columns]", {
            "Submit Analysis (Actual)": found.analysis ? found.analysis.title + " (" + found.analysis.id + ")" : "NOT FOUND",
            "Supplier Decision (Actual) → PO placed": found.decision ? found.decision.title + " (" + found.decision.id + ")" : "NOT FOUND",
          });
        }
        return found;
      }

