      // ---------- demo data (?demo) ----------
      // Preview-only: never touched when the app runs inside monday. Dates are relative to
      // today so the timeline, float and overdue counts always read as live.
      function demoData() {
        var iso = function (off) {
          return toISODateLocal(new Date(TODAY.getTime() + off * 86400000));
        };
        var co = function (name, plannedOff, actualOff, called, recvd, status) {
          return {
            id: name,
            name: name,
            plannedIssue: iso(plannedOff),
            actualIssue: actualOff == null ? null : iso(actualOff),
            qtyCalledOff: called,
            qtyReceived: recvd,
            callOffStatus: status,
          };
        };
        var po = function (name, status) {
          return {
            id: name,
            name: name,
            status: status,
            placeholder: normTitle(status).indexOf("placeholder") > -1,
          };
        };
        var sup = function (name, status, sentOff, recvOff) {
          return {
            name: name,
            status: status,
            rfqSent: sentOff == null ? null : iso(sentOff),
            quoteReceived: recvOff == null ? null : iso(recvOff),
          };
        };
        var mk = function (o) {
          var l = (o.links || [])[0] || {};
          return {
            code: o.code,
            name: o.name,
            st: o.st,
            status: l.status,
            statusKey: l.statusKey,
            site: l.site,
            leadTime: l.leadTime,
            poPlaced: l.poPlaced,
            poRequired: l.poRequired,
            orderRequired: l.orderRequired,
            orderPlaced: l.orderPlaced,
            confirmedDelivery: l.confirmedDelivery,
            project: l.project,
            quantity: l.quantity,
            callOffs: (l.callOffs || []).slice().sort(coSort),
            purchaseOrders: l.purchaseOrders || [],
            plan: iso(o.plan),
            pco: iso(o.pco),
            cco: iso(o.cco),
            act: o.act == null ? null : iso(o.act),
            quoteReqd: iso(o.quoteReqd),
            quoteAgg: aggregateQuotes(o.suppliers),
            supplierRows: o.suppliers,
            groupId: "topics",
            empty: o.empty || null,
          };
        };

        return [
          mk({
            code: "PKG-014",
            name: "Curtain walling — north elevation",
            st: "past",
            plan: -124,
            pco: -84,
            cco: -12,
            act: -121,
            quoteReqd: -96,
            suppliers: [
              sup("Alu-Systems Ltd", "Selected", -121, -99),
              sup("Facade Werks", "Quoted", -119, -94),
              sup("Northline Glazing", "Awaiting quote", -118, null),
            ],
            links: [
              {
                id: "p-014",
                procName: "Curtain walling",
                site: iso(46),
                leadTime: 84,
                poRequired: iso(-14),
                poPlaced: iso(-9),
                orderRequired: iso(-6),
                orderPlaced: null,
                confirmedDelivery: iso(40),
                project: "Riverside Block C",
                route: "Framework",
                status: "Past Planned Date",
                statusKey: "past",
                quantity: 500,
                purchaseOrders: [
                  po("PO-1184", "Issued"),
                  po("PO-1191", "Requested"),
                ],
                callOffs: [
                  co(
                    "CO-014-01 Ground floor",
                    -34,
                    -31,
                    180,
                    180,
                    "Approved by Commercial",
                  ),
                  co(
                    "CO-014-02 Levels 1–3",
                    -12,
                    -2,
                    160,
                    92,
                    "Approved by Commercial",
                  ),
                  co(
                    "CO-014-03 Levels 4–6",
                    20,
                    null,
                    120,
                    null,
                    "Submitted by Design",
                  ),
                ],
              },
            ],
          }),
          mk({
            code: "PKG-007",
            name: "Cladding rails & brackets",
            st: "mitigation",
            plan: -160,
            pco: -120,
            cco: -40,
            act: -158,
            quoteReqd: -132,
            suppliers: [sup("Steelfix Fabrication", "Selected", -158, -140)],
            links: [
              {
                id: "p-007",
                procName: "Cladding rails",
                site: iso(18),
                leadTime: 62,
                poRequired: iso(-44),
                poPlaced: iso(-8),
                orderRequired: iso(-40),
                orderPlaced: iso(-7),
                confirmedDelivery: iso(26),
                project: "Riverside Block C",
                route: "Framework",
                status: "Mitigation Required",
                statusKey: "mitigation",
                quantity: 240,
                purchaseOrders: [po("PO-0972", "Issued")],
                callOffs: [
                  co("CO-007-01 Bracket set A", -26, -24, 240, 205, null),
                ],
              },
            ],
          }),
          mk({
            code: "PKG-021",
            name: "Structural steel frame",
            st: "ontrack",
            plan: -70,
            pco: -40,
            cco: 24,
            act: -68,
            quoteReqd: -48,
            suppliers: [
              sup("Meridian Steel", "Selected", -68, -52),
              sup("Cortex Structures", "Quoted", -66, -50),
            ],
            links: [
              {
                id: "p-021",
                procName: "Structural steel",
                site: iso(112),
                leadTime: 76,
                poRequired: iso(22),
                poPlaced: null,
                orderRequired: iso(30),
                orderPlaced: null,
                confirmedDelivery: null,
                project: "Harbour Yard",
                route: "Direct",
                status: "On Track",
                statusKey: "ontrack",
                quantity: 120,
                callOffs: [],
                purchaseOrders: [po("PO placeholder 21", "Placeholder")],
              },
            ],
          }),
          mk({
            code: "PKG-045",
            name: "Mechanical plant — AHUs",
            st: "ontrack",
            plan: -55,
            pco: -30,
            cco: 34,
            act: -53,
            quoteReqd: -36,
            suppliers: [sup("Airflow Systems", "Selected", -53, -38)],
            links: [
              {
                id: "p-045",
                procName: "Mechanical plant",
                site: iso(96),
                leadTime: 58,
                poRequired: iso(30),
                poPlaced: null,
                orderRequired: iso(38),
                orderPlaced: null,
                confirmedDelivery: null,
                project: "Harbour Yard",
                route: "Framework",
                status: "On Track",
                statusKey: "ontrack",
                quantity: 60,
                callOffs: [],
                purchaseOrders: [],
              },
            ],
          }),
          mk({
            code: "PKG-033",
            name: "Lift installation",
            st: "none",
            plan: -30,
            pco: 0,
            cco: 40,
            act: null,
            quoteReqd: -10,
            suppliers: [sup("Vertica Lifts", "Awaiting quote", null, null)],
            links: [],
            empty:
              "No linked Procurement package on this Supplier Selection item — site install, lead time and ordering dates cannot be resolved yet.",
          }),
        ];
      }

