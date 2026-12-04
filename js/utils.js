      // ---------- column-by-title resolution ----------
      // The Call-Offs board's column ids aren't known to this app, so its columns are read by
      // title with a small list of accepted spellings. normTitle() strips case, spaces and
      // punctuation so "Call-off Status", "Call Off Status" and "call-offstatus" all match.
      function normTitle(s) {
        return (s == null ? "" : String(s))
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
      }
      function pick(byTitle, candidates) {
        for (var i = 0; i < candidates.length; i++) {
          var c = byTitle[normTitle(candidates[i])];
          if (c) return c;
        }
        return null;
      }
      function cvText(c) {
        return c ? c.text || c.display_value || null : null;
      }
      function num(v) {
        if (v == null || v === "") return null;
        var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
        return isNaN(n) ? null : n;
      }
      // PERF: one reusable formatter (same output as toLocaleString("en-GB")).
      var NUM_FMT = new Intl.NumberFormat("en-GB");
      function fmtNum(n) {
        return n == null ? "—" : NUM_FMT.format(Math.round(n * 100) / 100);
      }
      // Planned Issue ascending — the order the call-offs were raised in.
      function coSort(a, b) {
        var ka = d(a.plannedIssue),
          kb = d(b.plannedIssue);
        if (ka && kb && ka - kb !== 0) return ka - kb;
        if (ka && !kb) return -1;
        if (kb && !ka) return 1;
        return (a.name || "").localeCompare(b.name || "", undefined, {
          numeric: true,
        });
      }

      // ---------- date helpers ----------
      function d(s) {
        if (!s) return null;
        var dt = /^\d{4}-\d{2}-\d{2}$/.test(s)
          ? new Date(s + "T00:00:00")
          : new Date(s);
        return isNaN(dt.getTime()) ? null : dt; // an Invalid Date is truthy in JS — never let one leak out
      }
      // PERF: toLocaleDateString(locale, options) builds a new formatter on every call; one
      // reusable formatter gives identical text.
      var DATE_FMT = new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "2-digit",
      });
      function fmt(dt) {
        return dt ? DATE_FMT.format(dt) : "—";
      }
      // toISOString() converts to UTC — since d() builds dates at local midnight, any
      // positive UTC offset (e.g. BST) shifts the serialized date back by one full day.
      // Use local getFullYear/getMonth/getDate instead, which never cross a UTC boundary.
      function toISODateLocal(dt) {
        var y = dt.getFullYear();
        var m = String(dt.getMonth() + 1).padStart(2, "0");
        var day = String(dt.getDate()).padStart(2, "0");
        return y + "-" + m + "-" + day;
      }
      function daysBetween(a, b) {
        return Math.round((b - a) / 86400000);
      }

      function splitCodeName(fullName) {
        var parts = fullName.split("|");
        if (parts.length > 1) {
          return {
            code: parts[0].trim(),
            name: parts.slice(1).join("|").trim(),
          };
        }
        return { code: "", name: fullName };
      }

      // Feeds both the supplier breakdown table and the quote marker on the timeline, so the
      // "is the quote in yet" signal can never disagree with itself between the two.
      function aggregateQuotes(supplierRows) {
        var rows = supplierRows || [];
        var received = rows
          .map(function (s) {
            return s.quoteReceived ? d(s.quoteReceived) : null;
          })
          .filter(Boolean);
        var latest = received.length
          ? new Date(Math.max.apply(null, received))
          : null;
        var allResponded = rows.length > 0 && received.length === rows.length;
        var awaitingLabel =
          rows.length && received.length < rows.length
            ? "Awaiting " +
              (rows.length - received.length) +
              " of " +
              rows.length
            : null;
        return {
          latest: latest,
          allResponded: allResponded,
          awaitingLabel: awaitingLabel,
        };
      }

      // RFQ Sent — earliest date across all suppliers who've been contacted (unlike
      // quotes, this doesn't wait for everyone: the process genuinely starts the
      // moment the first supplier is sent an RFQ). Computed live from the same
      // per-supplier fetch already used for the breakdown table and aggregateQuotes,
      // so there's no separate top-level field left to drift out of sync.
      function aggregateRfqSent(supplierRows) {
        var rows = supplierRows || [];
        var sent = rows
          .map(function (s) {
            return s.rfqSent ? d(s.rfqSent) : null;
          })
          .filter(Boolean);
        return sent.length ? new Date(Math.min.apply(null, sent)) : null;
      }

