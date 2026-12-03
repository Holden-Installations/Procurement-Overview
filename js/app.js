      if (/(^|[?&])demo(=|&|$)/.test(location.search)) {
        DEMO = true;
        DATA = demoData();
        setState({ loading: false, error: null });
      } else {
        render();
        loadData();
      }
    