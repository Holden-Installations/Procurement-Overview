
      var monday = mondaySdk();
      // Pin the monday.com API version so it matches the n8n workflows (handover doc Section 9.1).
      monday.setApiVersion("2026-07");
      // Error monitoring lives in js/monitoring.js (loaded first in the page head).
      // If that file ever fails to load, these do-nothing stand-ins keep the app working.
      var AM = window.AppMonitoring || {
        attach: function () {},
        wrapApiCall: function (p) {
          return p;
        },
        reportApiFailure: function (e) {
          return e;
        },
        reportLoadFailure: function () {},
        report: function () {},
      };
      AM.attach(monday);
      // Three optional look-ups below carry on without their data when monday sends back an
      // "errors" reply. Keep that behaviour, but report the problem so it is not silent.
      function noteApiErrors(res) {
        if (res && res.errors && res.errors.length) {
          AM.reportApiFailure(
            new Error(
              res.errors
                .map(function (e) {
                  return e.message;
                })
                .join("; "),
            ),
          );
        }
      }

      // ---------- data loading ----------
      //
      // Procurement is the primary driver: every Procurement item is one card, always. Its
      // reflection column (COL_PROC_TO_ELEMENT) points at one Supplier Selection Element
      // (2nd level); that Element's subitems are its suppliers, and its parent is the Scope
      // that carries the planned dates. Two packages under the same Scope are two cards, each
      // showing that Scope's dates independently — never merged.
      var chunk = function (arr, n) {
        var out = [];
        for (var i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
        return out;
      };
      // ---------- PERF: request scheduling ----------
      // "parallel": independent requests run together, at most LOAD_PARALLEL at a time.
      // "sequential": the original behaviour, one request after another.
      // Either way the data is identical; compareLoadModes() in the console checks it.
      var LOAD_MODE = "parallel";
      var LOAD_PARALLEL = 4;
      var apiStats = { calls: 0 };
      var slotActive = 0,
        slotQueue = [];
      function apiSlot(fn) {
        if (LOAD_MODE !== "parallel") return fn();
        return new Promise(function (resolve, reject) {
          slotQueue.push({ fn: fn, resolve: resolve, reject: reject });
          pumpSlots();
        });
      }
      function pumpSlots() {
        while (slotActive < LOAD_PARALLEL && slotQueue.length) {
          var job = slotQueue.shift();
          slotActive++;
          Promise.resolve()
            .then(job.fn)
            .then(job.resolve, job.reject)
            .then(function () {
              slotActive--;
              pumpSlots();
            });
        }
      }
      function mondayCall(query, variables) {
        return apiSlot(function () {
          apiStats.calls++;
          return monday.api(query, { variables: variables });
        });
      }

      var apiOrThrow = async function (query, variables) {
        var res = await AM.wrapApiCall(mondayCall(query, variables));
        if (res.errors)
          throw AM.reportApiFailure(
            new Error(
              res.errors
                .map(function (e) {
                  return e.message;
                })
                .join("; "),
            ),
          );
        return res.data;
      };

      async function fetchItemsBatched(query, ids) {
        var items = [];
        var batches = chunk(ids, 100);

        if (LOAD_MODE === "parallel" && batches.length > 1) {
          // PERF: all batches at once; results are then read in the original order, and
          // the first batch (in order) that came back with errors is returned as before.
          var all = batches.map(function (b) {
            var p = AM.wrapApiCall(mondayCall(query, { itemId: b }));
            p.catch(function () {});
            return p;
          });
          for (var j = 0; j < all.length; j++) {
            var r = await all[j];
            if (r.errors && r.errors.length) return r;
            items = items.concat(r.data.items || []);
          }
          return { data: { items: items } };
        }

        for (var i = 0; i < batches.length; i++) {
          var res = await AM.wrapApiCall(
            mondayCall(query, { itemId: batches[i] }),
          );

          if (res.errors && res.errors.length) {
            return res;
          }

          items = items.concat(res.data.items || []);
        }

        return { data: { items: items } };
      }

      // PERF: every Procurement item, read as a list of ids (cheap) followed by batches of
      // full items fetched together, then put back in board order. Throws on any problem,
      // and the caller then uses the original page-by-page read.
      var PROC_BATCH_MAX = 50;
      async function fetchProcurementItemsParallel(boardId, procFields) {
        // PERF: ask only for the columns the app reads. The board's column list (cheap)
        // loads alongside the id list; a column is kept if its id is one the app uses, or
        // its title is one the app looks up by title. Everything else on the board (often
        // formulas and mirrors monday must calculate) is skipped.
        var colsPromise = apiOrThrow(
          "query ($boardId: [ID!]) { boards(ids: $boardId) { columns { id title } } }",
          { boardId: [boardId] },
        );
        colsPromise.catch(function () {});
        var ids = [];
        var page = (
          await apiOrThrow(
            "query ($boardId: [ID!]) { boards(ids: $boardId) { items_page(limit: 500) { cursor items { id } } } }",
            { boardId: [boardId] },
          )
        ).boards[0].items_page;
        page.items.forEach(function (it) { ids.push(String(it.id)); });
        var pages = 1;
        while (page.cursor && pages < 400) {
          page = (
            await apiOrThrow(
              "query ($cursor: String!) { next_items_page(limit: 500, cursor: $cursor) { cursor items { id } } }",
              { cursor: page.cursor },
            )
          ).next_items_page;
          page.items.forEach(function (it) { ids.push(String(it.id)); });
          pages++;
        }
        if (page.cursor) throw new Error("Procurement id list did not finish");

        var wantIds = [
          COL_STATUS, COL_SITE_INSTALL, COL_PO_PLACED, COL_PO_REQUIRED, COL_ORDER_REQUIRED,
          COL_ORDER_PLACED, COL_LEAD_TIME, COL_CONFIRMED_DELIVERY, COL_PROJECT, COL_CALL_OFFS,
          COL_PURCHASE_ORDERS, COL_PROC_TO_ELEMENT,
        ];
        // Every title the app looks up with pick() on a Procurement item.
        var wantTitles = [
          "Call-Offs", "Call Offs", "Call-off Reference",
          "Purchase Orders", "Purchase Order", "PO ID",
          "Quantity+unit", "Quantity + unit", "Quantity unit", "Quantity",
        ].map(normTitle);
        var boardCols = ((await colsPromise).boards[0] || {}).columns || [];
        var colIds = boardCols
          .filter(function (c) {
            return wantIds.indexOf(c.id) >= 0 || wantTitles.indexOf(normTitle(c.title)) >= 0;
          })
          .map(function (c) { return c.id; });
        if (!colIds.length) throw new Error("No matching Procurement columns found");
        var q =
          "query ($ids: [ID!], $cols: [String!]) { items(ids: $ids, limit: 100) { " +
          procFields.replace("column_values {", "column_values(ids: $cols) {") +
          " } }";
        if (q.indexOf("column_values(ids: $cols)") < 0) throw new Error("Unexpected item fields");

        // PERF: split evenly so the batches running together finish at about the same time.
        var batchSize = Math.max(10, Math.min(PROC_BATCH_MAX, Math.ceil(ids.length / LOAD_PARALLEL)));
        var byId = {};
        var jobs = chunk(ids, batchSize).map(function (b) {
          var p = apiOrThrow(q, { ids: b, cols: colIds }).then(function (data) {
            (data.items || []).forEach(function (it) { byId[String(it.id)] = it; });
          });
          p.catch(function () {});
          return p;
        });
        for (var i = 0; i < jobs.length; i++) await jobs[i];
        // Guard: every listed item must have come back, or use the original read.
        var missing = ids.filter(function (id) { return !byId[id]; });
        if (missing.length)
          throw new Error(missing.length + " Procurement item(s) not returned (e.g. " + missing.slice(0, 3).join(", ") + ")");
        return ids.map(function (id) { return byId[id]; });
      }

      async function resolveProcurementBoardId() {
        if (PROCUREMENT_BOARD_ID) return PROCUREMENT_BOARD_ID;
        // Board View app: the board it's installed on IS the Procurement board.
        var ctx = await monday.get("context");
        var bid =
          ctx && ctx.data
            ? ctx.data.boardId || (ctx.data.boardIds && ctx.data.boardIds[0])
            : null;
        if (!bid) {
          var noBoard = new Error(
            "Could not resolve the Procurement board id from the app context — set PROCUREMENT_BOARD_ID.",
          );
          noBoard.reported = true; // a setup message (view opened outside a board), not an app fault: don't alert
          throw noBoard;
        }
        return bid;
      }

