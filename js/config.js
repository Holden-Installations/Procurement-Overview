      // ---------- column IDs ----------
      var COL_STATUS = "color_mm6hr2dz";
      var COL_SITE_INSTALL = "date_mm5bnvxb";
      var COL_ISSUE_RFQ_PLANNED = "date_mm6h864e";
      var COL_SUBMIT_ANALYSIS_PLANNED = "date_mm6hx93f";
      var COL_PO_REQUIRED_PLANNED = "date_mm6h5rsp";
      var COL_RFQ_SENT_ACTUAL = "date_mm5zwzgf";
      // Supplier Selection → "Date Quote Reqd" (planned), read from the same top-level package
      // item as the other planned dates.
      var COL_DATE_QUOTE_REQD_PLANNED = "date_mm6hfwrm";
      // Procurement board.
      var COL_PO_PLACED = "date_mm6hmyqq";
      var COL_PO_REQUIRED = "date_mm6j3c3d"; // Procurement — plain date, manually entered separately from the hidden formula column
      var COL_ORDER_REQUIRED = "date_mm6hyhyp";
      var COL_ORDER_PLACED = "date_mm6h4d6n";
      var COL_LEAD_TIME = "numeric_mm5arbyg"; // Procurement — needed for the PO-placed-but-still-late check
      var COL_CONFIRMED_DELIVERY = "date_mm6s3es3"; // plain date column on Procurement — was previously pointed at a stale/incorrect column id
      var COL_PROJECT = "board_relation_mm5ay7h7"; // Procurement — connect-board column to the Projects board
      // Procurement → Call-Offs. The only call-off-side column id we know for certain; every
      // column ON the Call-Offs board is resolved by title instead (see pick()), so a renamed
      // or re-created column id can't silently blank the tier out.
      var COL_CALL_OFFS = "board_relation_mm6tfvj0";
      var CALL_OFFS_BOARD_ID = 5100466561;
      // Procurement → Purchase Orders. The PO reference IS the linked item's Name (there is no
      // PO-number column); PO Status distinguishes a real Requested/Issued PO from a
      // Placeholder row, which must not read as an actual reference.
      var COL_PURCHASE_ORDERS = "board_relation_mm5gf4m3";
      var PURCHASE_ORDERS_BOARD_ID = 5100466534;

      var SUPPLIER_SELECTION_BOARD_ID = 5101746025;
      // Supplier Selection is Scope → Element → Supplier. The connect column lives on each
      // Element (one Element → one or more Procurement packages); the app reads the reverse
      // direction via the Procurement reflection column below.
      var COL_SS_TO_PROCUREMENT = "board_relation_mm5ze8xy";
      var COL_PROC_TO_ELEMENT = "board_relation_mm6hej5n"; // Procurement → exactly one Element
      // Procurement board id. Left null = resolved from the Board View's own context.
      var PROCUREMENT_BOARD_ID = null;
      var COL_SUPPLIER_STATUS = "color_mm6hhv2y"; // was color_mm5znjga — that column is stale, this is the real one
      var COL_SUPPLIER_QUOTE_RECEIVED = "date_mm5zw9dc";

      // ---------- status config ----------
      var S = {
        mitigation: {
          key: "mitigation",
          label: "Mitigation Required",
          color: "#e2445c",
          block: "#e2445c",
          rank: 0,
        },
        past: {
          key: "past",
          label: "Past Planned Date",
          color: "#fdab3d",
          block: "#fdab3d",
          rank: 1,
        },
        approach: {
          key: "approach",
          label: "Approaching Criticality",
          color: "#ff7575",
          block: "#ffa1a1",
          rank: 2,
        },
        ontrack: {
          key: "ontrack",
          label: "On Track",
          color: "#00c875",
          block: "#037f4c",
          rank: 3,
        },
        none: {
          key: "none",
          label: "No Status",
          color: "#a8b3bd",
          block: "#a8b3bd",
          rank: 4,
        },
      };
      var LABEL_TO_KEY = {};
      Object.keys(S).forEach(function (k) {
        LABEL_TO_KEY[S[k].label] = k;
      });
      var ORDER = ["mitigation", "past", "approach", "ontrack", "none"];

      var SEGC = { planned: "#00c875", buffer: "#fdab3d", done: "#5a5ce0" };
      var BEYOND = "#e2445c";

      // ---------- call-off status config (the only status shown in the call-off tier) ----------
      // Bar fills reuse the app's own bar tones — the same amber the Supplier Selection bar
      // uses for in-progress and the same muted green the on-track Procurement bar uses — so a
      // call-off bar reads identically to Bar 1 / Bar 2, only the hue changes. Keyed by the
      // exact status name, so a future status is a one-line addition.
      var STATUS_COLOR = {
        "Submitted by Design": {
          block: SEGC.buffer,
          badgeBg: "#fef4e6",
          badgeBorder: "#f2d3a0",
          badgeText: "#8a6100",
        },
        "Approved by Commercial": {
          block: S.ontrack.block,
          badgeBg: "#e8f6ee",
          badgeBorder: "#b4e0c6",
          badgeText: "#037f4c",
        },
      };
      // Genuinely unset — drawn dashed and unfilled so an empty field can't be mistaken for a
      // gray "no data" bar.
      var STATUS_UNSET = {
        block: "var(--color-neutral-100)",
        dashed: true,
        empty: true,
        badgeBg: "var(--color-neutral-100)",
        badgeBorder: "var(--color-neutral-400)",
        badgeText: "var(--color-neutral-700)",
      };
      var STATUS_BY_NORM = {};
      Object.keys(STATUS_COLOR).forEach(function (k) {
        STATUS_BY_NORM[normTitle(k)] = STATUS_COLOR[k];
      });
      function callOffStatusCfg(label) {
        return STATUS_BY_NORM[normTitle(label)] || STATUS_UNSET;
      }
      var PENDING_STATUS = "Submitted by Design";
      // The card's existing muted badge treatment (as used for "Awaiting 2 of 2") — hairline
      // border, small text — washed with a hint of the status's own hue instead of flat gray.
      function mutedBadge(cfg) {
        return (
          "font-size: 10.5px; font-weight: 600; padding: 1px 7px; border-radius: 3px; white-space: nowrap; color: " +
          cfg.badgeText +
          "; background: " +
          cfg.badgeBg +
          "; border: 1px " +
          (cfg.dashed ? "dashed" : "solid") +
          " " +
          cfg.badgeBorder +
          ";"
        );
      }

