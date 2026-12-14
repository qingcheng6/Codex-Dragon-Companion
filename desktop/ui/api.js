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
  async function bubbles(draft) {
    const response = await fetch('/api/v1/bubbles/style', draft ? {
      method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(draft)
    } : { cache:'no-store' });
    const data = await response.json();
    if (!response.ok || !data.ok) throw Error(data.code || 'BUBBLE_FAILED');
    return data;
  }
  window.WhaleApi = Object.freeze({ insights, bubbles });
})();
