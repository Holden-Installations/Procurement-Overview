
      var monday = mondaySdk();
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
      var apiOrThrow = async function (query, variables) {
        var res = await AM.wrapApiCall(
          monday.api(query, { variables: variables }),
        );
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

        for (var i = 0; i < batches.length; i++) {
          var res = await AM.wrapApiCall(
            monday.api(query, {
              variables: { itemId: batches[i] },
            }),
          );

          if (res.errors && res.errors.length) {
            return res;
          }

          items = items.concat(res.data.items || []);
        }

        return { data: { items: items } };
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

