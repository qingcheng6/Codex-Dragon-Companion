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
  async function request(url,value) {
    const response=await fetch(url,value ? {method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)} : {cache:'no-store'});
    if (!response.ok) throw Error('REQUEST_FAILED');
    return response.json();
  }
  window.WhaleApi = Object.freeze({ insights, bubbles,
    about:()=>request('/api/v1/about'),
    thresholds:async value=>(await request('/api/v1/quota-alerts',value)).settings,
    balance:manual=>request('/dsh-whale/balance.json'+(manual?'?refresh=1':''))
  });
})();
