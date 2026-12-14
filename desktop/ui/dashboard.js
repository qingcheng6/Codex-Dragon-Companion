(() => {
  'use strict';
  const T = (key, params) => globalThis.WhaleI18n?.t('panels.' + key, params) ?? key;
  const B = (el, prop, read) => globalThis.WhaleI18n?.bind(el, prop, read) ?? (el[prop] = read());
  const M = value => globalThis.WhaleI18n?.message(value) ?? String(value ?? '');
  function init() {
    const menu=document.querySelector('.dshwv-menu'), account=window.WhaleAccountView;
    if(!menu||!account||!window.WhaleLegacyUsage)return;
    const settings=menu.querySelector('.dshwv-menuview'),usageArea=menu.querySelector('.dshwv-usage-area'),header=menu.querySelector('.whale-account-menu');
    if(!settings||!usageArea||!header)return;
    const rows=window.WhaleMenuRows;
    const feedback=settings.querySelector('[data-menu-item=feedback]');
    const pricing=feedback.lastElementChild;
    const workshop=settings.querySelector('[data-menu-item=workshop] button');
    const manager=rows.resources.lastElementChild;
    const el=(parent,tag,value,cls)=>{
      const node=document.createElement(tag);
      if(cls)node.className=cls;
      if(value)B(node,'textContent',typeof value==='function'?value:()=>value);
      parent.append(node);
      return node;
    };
    function button(parent,key,action){
      const node=el(parent,'button',()=>T(key));
      node.type='button';
      node.onclick=action;
      return node;
    }
    let generation=0,balance=null,insights=null,lastNotice=null,limits={five:0,week:0};
    menu.classList.add('whale-dashboard');
    menu.replaceChildren(header,settings);
    settings.replaceChildren();
    const title=header.querySelector('strong');
    B(title,'textContent',()=>T('brand'));
    const actions=el(header,'div','','dragon-tools');
    title.after(actions);
    const refreshButton=button(actions,'refresh',()=>refresh(true));
    button(actions,'menuPreferences',account.preferences).id='dragon-prefs';
    const overviewData=el(header,'button','','whale-overview-data');
    actions.after(overviewData);
    overviewData.onclick=()=>account.mode==='api'?panels.usage():window.dispatchEvent(new Event('whale-open-insights'));
    const panels=DragonPanels.create({menu,view:settings,add:el,T,button,render,usageArea,pricing,workshop});
    const tokenUsage=panels.tokens;
    const separator=()=>el(settings,'div','','dshwv-menu-sep');
    function row(name,label){
      const node=rows[name];
      node.dataset.row=name;
      settings.append(node);
      if(label)B(node.firstElementChild,'textContent',()=>T(label));
      return node;
    }
    function entry(name,label,action){
      const node=el(settings,'button','','dshwv-menu-row dragon-entry');
      node.dataset.row=name;
      node.onclick=action;
      el(node,'span',()=>T(label));
      const summary=el(node,'small');
      el(node,'span','›');
      return summary;
    }
    row('role');
    row('size');
    separator();
    const volume=row('volume');
    const sound=button(volume,'soundFeel',()=>WhaleFeedback.open());
    volume.firstElementChild.replaceWith(sound);
    const audio=el(volume,'div','','dragon-audio');
    audio.append(...[...rows.sound.children].slice(1));
    row('bubbles','quotaBubbleSystem');
    row('turn','turnHint');
    row('completion','finishSound');
    const currency=row('currency','currencyRate');
    const rate=el(currency,'small');
    currency.append(...[...rows.exchange.children].slice(1));
    separator();
    row('gap');
    row('snap');
    row('hide');
    entry('reset','resetPosition',()=>rows.reset.click());
    separator();
    const bubble=entry('studio','groupQuotaBubble',account.editBubbles);
    const resources=entry('resources','resourcesTitle',()=>panels.resources(manager,workshop));
    const usage=entry('usage','localUsage',panels.usage);
    const api=entry('api','apiConnection',()=>rows.api.click());
    api.parentElement.dataset.accountApi='true';
    const alert=entry('alert','quotaAlert',()=>panels.alerts(limits,async next=>{
      limits=await WhaleApi.thresholds(next);
      render();
    }));
    const version=button(menu,'about',panels.about);
    version.className='dragon-version';
    let build='';
    B(version,'textContent',()=>build || T('about'));
    WhaleApi.about().then(info=>{version.textContent=build='v'+info.version;}).catch(()=>{});
    WhaleApi.thresholds().then(data=>{limits=data;render();}).catch(()=>{});
    function summaries(){
      const apiMode=account.mode==='api';
      currency.hidden=api.parentElement.hidden=!apiMode;
      bubble.textContent=T(apiMode || account.classicQueue?'quotaBubblePresentationClassic':'quotaBubblePresentationQuota');
      const [roles,images,sounds]=rows.inventory();
      resources.textContent=T('assetCounts',{roles,images,sounds});
      const totals=insights?.subscription?.tokens || insights?.tokens;
      usage.textContent=apiMode?T('accountHistory'):finite(totals?.total)?T('last7d')+' · '+token(totals.total):'';
      alert.previousElementSibling.textContent=T(apiMode?'apiBudget':'quotaAlert');
      alert.textContent=apiMode?'':[limits.five,limits.week].map(n=>n?n+'%':'—').join(' / ');
      rate.textContent=WhaleMoney.state().quote?.usdCny || '—';
    }
    const finite=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
    const token=value=>finite(value)?T(value===1?'tokenCountOne':'tokenCountOther',{count:window.WhaleI18n.number(value)}):T('noRecords');
    const date=value=>value&&Number.isFinite(new Date(value).getTime())?window.WhaleI18n.date(value):T('resetUnknown');
    const money=(value,currency=balance?.currency||'USD')=>{
      if(!finite(value))return T('unavailable');
      const converted=window.WhaleMoney.convert(value,currency);
      if(converted===null)return T('conversionUnavailable');
      return converted>0&&converted<.01?'＜'+window.WhaleMoney.symbol()+'0.01':window.WhaleMoney.formatMoney(value,currency);
    };
    function metric(parent,label,value){const box=el(parent,'div','','whale-metric');el(box,'span', label);el(box,'strong', value);return box;}
    function render(){
      summaries();
      overviewData.replaceChildren();tokenUsage.replaceChildren();
      if(account.mode==='subscription'){
        const sub=insights?.subscription||{};
        for(const [key,label,mins] of [['five','quota5h',300],['week','quotaWeek',10080]]){
          const item=sub.windows?.find(w=>w.windowDurationMins===mins || w.key===(mins===300?'5h':'week'));
          const left=finite(item?.usedPercent)?Math.max(0,100-item.usedPercent):null;
          const line=el(overviewData,'span','','dragon-quota');
          const stale=item?.stale || item?.freshness==='stale';
          line.classList.toggle('low',!stale && left!==null && limits[key]>0 && left<=limits[key]);
          el(line,'span',()=>T(label));
          el(line,'strong',left===null?'—':Math.round(left*10)/10+'%');
          const deadline=account.quotaDeadline(item?.resetsAt);
          el(line,'small',()=> (stale?T('quotaStaleShort')+' · ':'')+(deadline?account.quotaCountdown(deadline):T('quotaUnknown')));
        }
        el(tokenUsage,'h3', () => (T('localTokens')));
        const totals=sub.tokens||insights?.tokens||{};
        metric(tokenUsage, () => (T('rolling5h')), () => (token(totals.last5Hours)));metric(tokenUsage, () => (T('last7d')), () => (token(totals.total)));
        for(const [key,label] of [['input','input'],['output','output'],['cachedInput','cachedInput'],['reasoningOutput','reasoningOutput']])metric(tokenUsage, () => T(label), () => (token(totals[key])));
        el(tokenUsage,'p', () => (T('subsetDisclaimer')),'whale-dashboard-note');
        if(totals.complete===false)el(tokenUsage,'p', () => (T('partialScan')),'whale-dashboard-note');
      }else{
        el(overviewData,'span', () => (T('currentBalance')),'whale-dashboard-label');
        el(overviewData,'strong', () => (balance?.unlimited?T('unlimited'):money(balance?.totalBalance)),'whale-balance-number');
        if(balance?.stale)el(overviewData,'p', () => (T('staleBalance')),'whale-dashboard-note');
        if(balance?.ok===false)el(overviewData,'p', () => (T('balanceUnavailable')),'whale-dashboard-note');
        metric(overviewData, () => (T('todayObserved')), () => (money(balance?.todayUsage)));
        metric(overviewData, () => (T('turnObserved')), () => (lastNotice?lastNotice.costState==='pending'?T('pending'):lastNotice.costState==='unknown'?T('amountUnknown'):money(lastNotice.amount,lastNotice.currency):T('noRecords')));
      }
    }
    async function refresh(manual=false){
      const own=++generation,mode=account.mode;refreshButton.disabled=true;
      try{
        let data;
        if (mode === 'subscription') {
          data = await window.WhaleApi.insights();
        } else {
          data=await WhaleApi.balance(manual);
        }
        if(own!==generation||account.mode!==mode)return;
        if(mode==='subscription')insights=data;else balance=data;render();
      }catch{if(own===generation){if(mode==='api')balance={ok:false};else insights=null;render();}}
      finally{if(own===generation)refreshButton.disabled=false;}
    }
    window.WhaleDashboard={home:panels.home,openUsage:panels.usage,refresh};
    let opened=false;
    new MutationObserver(()=>{
      const open=menu.classList.contains('dshwv-menu-open');
      if(open===opened)return;
      opened=open;
      if(open){
        settings.scrollTop=0;
        rows.syncImages(summaries);
        refresh();
      }else{
        generation++;
        panels.home();
        refreshButton.disabled=false;
      }
    }).observe(menu,{attributes:true,attributeFilter:['class']});
    window.addEventListener('keydown',event=>{
      if(!opened || event.isComposing || document.querySelector('dialog[open]'))return;
      if(event.key==='Escape'){
        if(panels.current)panels.home();else rows.close();
        return;
      }
      if(panels.current || !['ArrowDown','ArrowUp'].includes(event.key) || event.target.matches?.('select,input[type=number]'))return;
      const list=[...settings.children].filter(n=>n.matches('.dshwv-menu-row') && n.offsetHeight);
      const index=list.indexOf(event.target.closest?.('[data-row]'));
      const next=event.key==='ArrowDown'?index+1:index<0?list.length-1:index-1;
      const item=list[(next+list.length)%list.length];
      if(!item)return;
      event.preventDefault();
      (item.matches('button')?item:item.querySelector('button:not(:disabled),input:not(:disabled),select'))?.focus();
    });
    window.addEventListener('whale-account-view',()=>{
      generation++;panels.home();lastNotice=null;render();if(opened)refresh();
    });
    window.addEventListener('whale-turn-notice',event=>{lastNotice=event.detail;render();});
    window.addEventListener('whale-balance',event=>{balance=event.detail;if(account.mode==='api')render();});
    WhaleMoney.onChange(()=>{if(account.mode==='api')render();});
    WhaleI18n.onChange(render);
    setInterval(()=>{if(opened)refresh();},30000);
    render();
  }
  document.addEventListener('DOMContentLoaded',init,{once:true});
})();
