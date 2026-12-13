(() => {
  'use strict';
  // Share only concurrent reads. A later request must see the latest snapshot.
  let pendingInsights;
  function insights() {
    if (!pendingInsights) {
      pendingInsights = fetch('/api/insights', { cache: 'no-store' })
        .then(response => {
          if (!response.ok) throw Error('INSIGHTS_UNAVAILABLE');
          return response.json();
        })
        .finally(() => { pendingInsights = null; });
    }
    return pendingInsights;
  }
  window.WhaleApi = Object.freeze({ insights });
})();
