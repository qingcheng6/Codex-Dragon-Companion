(() => {
  'use strict';
  const T = key => WhaleI18n.t('panels.' + key);
  const id = () => 'm-' + crypto.getRandomValues(new Uint32Array(4)).join('-');
  const gradients = ['', 'macaron','candy','rouge','bamboo','aurora','deepsea','sunset',
    'forest','champagne','lavender','mint','lava','galaxy','ink','indigo'];
  const parts = [
    ['5h.label','quotaStyleFiveHoursTitle',12], ['5h.value','quotaStyleFiveHoursPercent',46],
    ['5h.reset','wbFiveReset',10], ['week.label','quotaStyleWeekTitle',10],
    ['week.value','quotaStyleWeekPercent',30], ['week.reset','wbWeekReset',10]
  ];
  function node(parent,tag,name='',label='') {
    const el = document.createElement(tag);
    el.className = name;
    el.textContent = label;
    parent.append(el);
    return el;
  }
  function button(parent,label,action,name='') {
    const el = node(parent,'button',name,label);
    el.type = 'button';
    el.onclick = action;
    return el;
  }
  function input(parent,label,type,value,change) {
    const row = node(parent,'label','wb-field',label);
    const el = node(row,'input');
    el.type = type;
    if (type === 'checkbox') el.checked = value;
    else el.value = value ?? '';
    el.oninput = () => change(type === 'checkbox' ? el.checked : type === 'range' ? el.valueAsNumber : el.value);
    return el;
  }
  function select(parent,label,values,current,change) {
    const row = node(parent,'label','wb-field',label);
    const el = node(row,'select');
    for (const [value,title] of values) el.add(new Option(title,value));
    el.value = current;
    el.onchange = () => change(el.value);
    return el;
  }
  let selectActive;
  function open(mask, draft, adapter) {
    const { items, styles } = draft;
    draft.phraseEdition = 1;
    const account = WhaleAccountView;
    if (!items.length) items.push(...adapter.defaults());
    const containsQuota = step => step.modules?.some(m=>m.type==='codex-quota') ||
      step.options?.some(o=>containsQuota(o.item));
    if (account.mode === 'subscription' && !account.classicQueue && !items.some(containsQuota)) {
      // A quota-only preview must not insert a step into a saved API sequence.
      items.unshift(adapter.defaults()[0]);
      draft.virtualQuota = items[0];
    }
    const panel = node(mask,'section','wb-panel');
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-label',T('wbTitle'));
    mask.classList.add('wb-mask');
    mask.style.display = 'flex';
    const header = node(panel,'header','wb-header');
    node(header,'strong','',T('wbTitle'));
    draft.presentation ||= account.classicQueue ? 'classic' : 'quota';
    if (account.mode === 'subscription') {
      select(header,T('quotaBubblePresentation'),[['quota',T('quotaBubblePresentationQuota')],['classic',T('quotaBubblePresentationClassic')]],draft.presentation,
        value => { draft.presentation=value; update(true); });
    }
    const notice = node(header,'span','wb-notice');
    notice.setAttribute('role','status');
    button(header,T('wbCancel'),close);
    button(header,T('wbSave'),commit,'wb-primary dshwv-bubbtn-ok');
    const left = node(panel,'nav','wb-left');
    const center = node(panel,'section','wb-center');
    const right = node(panel,'section','wb-right');
    const library = node(panel,'footer','wb-library');
    const preview = WhaleStylePreview.attach(center,uid => choose(uid),adapter,draft);
    let entries, active, master = false, images = [], saving = false;
    function escape(event) {
      if (!event.isComposing && event.keyCode !== 229 && event.key === 'Escape') { event.stopImmediatePropagation(); close(); }
    }
    window.addEventListener('keydown',escape,true);
    function close() {
      if (saving) return;
      window.removeEventListener('keydown',escape,true);
      WhaleStylePreview.detach(center);
      selectActive = null;
      panel.remove();
      mask.style.display = 'none';
      mask.classList.remove('wb-mask');
    }
    async function commit() {
      if (saving) return;
      saving = true;
      panel.inert = true;
      try {
        const {virtualQuota,...payload} = draft;
        if (virtualQuota && virtualQuota.modules.length === 1 && virtualQuota.modules[0].type === 'codex-quota') {
          payload.items = items.filter(step=>step!==virtualQuota);
        }
        await adapter.save(payload);
        saving = false;
        close();
      } catch (error) {
        panel.inert = saving = false;
        notice.textContent = T(error.message === 'BUBBLE_CONFLICT' ? 'wbConflict' : 'storageFailed');
      }
    }
    function update(rebuild = false) { preview(active.item, active, styles, rebuild); }
    function choose(uid,rebuild = false) {
      const entry = entries.find(e => e.uid === uid);
      if (!entry) return;
      active = entry;
      master = false;
      for (const e of entries) e.button.setAttribute('aria-pressed',String(e === active));
      active.button.scrollIntoView({block:'nearest'});
      properties();
      update(rebuild);
    }
    selectActive = choose;
    function move(list,value,delta) {
      const index = list.indexOf(value);
      if (!list[index+delta]) return;
      list.splice(index,1);
      list.splice(index+delta,0,value);
      tree(active.uid);
    }
    function tree(uid) {
      entries = [];
      left.replaceChildren();
      node(left,'h3','',T('wbSequence'));
      let hasQuota = false;
      items.forEach((step,index) => {
        const bar = node(left,'div','wb-step');
        node(bar,'strong','',T('wbStep') + ' ' + (index+1));
        button(bar,'↑',() => move(items,step,-1)).disabled = !index;
        button(bar,'↓',() => move(items,step,1)).disabled = index === items.length-1;
        if (step.kind === 'choice') {
          button(bar,'⇆',()=>{
            items.splice(index,1,...step.options.map(o=>o.item));tree(active.uid);
          }).title=T('wbSplit');
        } else if (items[index+1]?.kind === 'custom') {
          button(bar,'⇄',()=>{
            const options=items.splice(index,2).map(item=>({w:1,item}));
            items.splice(index,0,{kind:'choice',options});tree(active.uid);
          }).title=T('wbPair');
        }
        button(bar,'×',() => { items.splice(index,1); tree(); }).disabled = items.length === 1;
        const choices = step.kind === 'choice' ? step.options : [{item:step}];
        choices.forEach((option,side) => {
          const item = option.item;
          if (choices.length > 1) node(left,'small','',option.name || String.fromCharCode(65+side));
          if (!item.modules?.length) {
            item.modules = structuredClone(adapter.defaults()[0].modules);
            item.kind = 'custom';
          }
          for (const mod of item.modules) {
            mod.uid ||= mod.type === 'codex-quota' && !hasQuota ? 'quota' : id();
            function add(uid,title,size,line) {
              const btn = button(left,title,() => choose(uid),'wb-item dshwv-bubchip');
              btn.dataset.uid = uid;
              entries.push({uid,item,mod,title,size,line,button:btn,option:choices.length > 1 ? option : null});
            }
            if (mod.type === 'codex-quota') {
              hasQuota = true;
              for (const [part,key,size] of parts) add(mod.uid+'.'+part,T(key),size);
            } else if (mod.type === 'random') {
              if (!mod.lines?.length) mod.lines = [{t:T('wbText'),w:1}];
              for (const line of mod.lines) {
                line.uid ||= id();
                add(line.uid,line.i18nKey ? WhaleI18n.t(line.i18nKey) : line.t,line.size || mod.size || 14,line);
              }
            } else add(mod.uid,mod.i18nKey ? WhaleI18n.t(mod.i18nKey) : mod.text || T('wb'+mod.type),mod.size || 12);
          }
        });
      });
      choose(entries.some(e => e.uid === uid) ? uid : entries[0].uid,true);
    }
    function properties() {
      const {uid,item,mod,line,size,option} = active;
      right.replaceChildren();
      right.scrollTop = 0;
      const tabs = node(right,'div','wb-tabs');
      for (const [value,key] of [[true,'wbMaster'],[false,'wbModule']]) {
        button(tabs,T(key),() => {master=value;properties();}).setAttribute('aria-pressed',String(master === value));
      }
      const entry = styles.modules[uid] ||= {inherit:true,style:{}};
      const base = {...mod,...line,size,...account.defaultModuleStyles[uid.replace(/^[^.]+\./,'quota.')]};
      if (!master) {
        node(right,'h3','',active.title);
        if (['balance','today'].includes(mod.type)) {
          input(right,T('wbTemplate'),'text',mod.tpl || '',v=>{delete mod.tplI18nKey;mod.tpl=v;update();});
        }
        if (line || ['text','link'].includes(mod.type)) {
          const target = line || mod;
          input(right,T('wbText'),'text',active.title,value => {
            delete target.i18nKey;
            target[line ? 't' : 'text'] = value;
            active.button.textContent = active.title = value;
            update();
          });
          if (mod.type === 'link') input(right,'URL','url',mod.url,value => {mod.url=value;});
          if (line) {
            input(right,T('quotaBubbleWeight'),'number',line.w || 1,v => {line.w=Math.max(1,Math.min(10000,+v || 1));});
            const existing = new Set(mod.lines.map(l=>l.i18nKey));
            const additions = account.defaultPhraseLines().filter(l=>!existing.has(l.i18nKey));
            if (additions.length) button(right,T('addDragonLines'),()=>{
              mod.lines.push(...additions.map(l=>({...l,uid:id()})));
              tree(uid);
            });
            button(right,T('wbAddLine'),() => {
              const next = {uid:id(),t:T('wbText'),w:1};
              mod.lines.push(next); tree(next.uid);
            });
          }
        }
        if (option) input(right,T('quotaBubbleWeight'),'number',option.w || 1,v => {option.w=Math.max(1,+v||1);});
        if (mod.type === 'image') {
          select(right,T('wbimage'),images.map(im=>[im.id,im.name || im.id]),mod.imgId,v => {mod.imgId=v;update();});
          const upload = node(right,'input');
          upload.type = 'file'; upload.accept = 'image/png,image/gif,image/apng';
          upload.onchange = () => {
            if (upload.files[0]) adapter.upload(upload.files[0],list => {
              if (!panel.isConnected) return;
              const added = list.find(im => !images.some(old=>old.id===im.id));
              images = list;
              if (added) mod.imgId = added.id;
              properties(); update();
            });
          };
          const pool = node(right,'details');
          node(pool,'summary','',T('quotaBubbleRandomImages'));
          for (const option of mod.images || []) {
            const weight = input(pool,images.find(im=>im.id===option.id)?.name || option.id,'number',option.w,v=>{option.w=Math.max(1,+v||1);});
            button(weight.parentElement,'×',()=>{mod.images.splice(mod.images.indexOf(option),1);properties();});
          }
          button(pool,T('quotaBubbleAddImage'),()=>{
            mod.images ||= [];
            if (!mod.images.some(im=>im.id===mod.imgId)) mod.images.push({id:mod.imgId,w:1});
            properties();right.querySelector('details').open=true;
          });
          Object.assign(input(right,T('wbSize'),'range',100*(mod.imgScale || 1),v => {mod.imgScale=v/100;update();}),{min:10,max:100});
        } else {
          input(right,T('wbInherit'),'checkbox',entry.inherit,v => {
            if (!v && !Object.keys(entry.style).length) {
              const effective = {...base,...styles.master};
              for (const key of ['fontFamily','size','bold','italic','ul','color','rgb','bg','bgRgb']) {
                if (effective[key] != null) entry.style[key] = effective[key];
              }
            }
            entry.inherit = v; properties(); update();
          });
        }
      }
      if (master || (!entry.inherit && mod.type !== 'image')) {
        const style = master ? styles.master : entry.style;
        const initial = master ? {size:12} : base;
        const change = key => v => {style[key]=v; update();};
        const font = input(right,T('wbFont'),'text',style.fontFamily || '',change('fontFamily'));
        font.placeholder = T('quotaFontCustom');
        font.setAttribute('list','wb-fonts');
        const fonts = node(right,'datalist'); fonts.id = 'wb-fonts';
        for (const family of ['system-ui','Microsoft YaHei UI','PingFang SC','SimSun','KaiTi','Segoe UI','Georgia','Consolas','Arial']) fonts.append(new Option(family,family));
        const sizeInput = input(right,T('wbSize'),'range',style.size || initial.size,v => {change('size')(v);output.value=v;});
        sizeInput.min = 1; sizeInput.max = 50;
        const output = node(sizeInput.parentElement,'output','',sizeInput.value);
        const flags = node(right,'div','wb-flags');
        for (const [key,label] of [['bold','wbBold'],['italic','wbItalic'],['ul','wbUnderline']]) {
          input(flags,T(label),'checkbox',style[key] ?? initial[key] ?? false,change(key));
        }
        for (const [key,color,title] of [['rgb','color','quotaStyleTextColor'],['bgRgb','bg','wbBackground']]) {
          const current = style[key] ?? initial[key] ?? '';
          const picker = select(right,T(title),gradients.map(g=>[g,g ? T('wb_'+g) : T('wbSolid')]),current === true ? 'macaron' : current,change(key));
          const swatch = input(right,T('wbSolid'),'color',style[color] || initial[color] || '#8863c9',v => {
            picker.value = style[key] = ''; change(color)(v);
          });
          button(swatch.parentElement,'×',() => {style[key]='';style[color]='';properties();update();}).title = T('quotaModuleReset');
        }
        button(right,T('quotaModuleReset'),() => {
          if (master) styles.master = {};
          else delete styles.modules[uid];
          properties();update();
        });
      }
      if (!master) {
        const actions = node(right,'div','wb-step');
        button(actions,T('wbKeep'),()=>{
          const copy = structuredClone(mod);
          const name = active.title.slice(0,20);
          draft.lib.push({id:id(),name,module:copy,overrides:structuredClone(Object.fromEntries(Object.entries(styles.modules).filter(([key])=>
            key === mod.uid || key.startsWith(mod.uid+'.') || mod.lines?.some(l=>l.uid===key))))});
          libraryItems();
        });
        button(actions,'↑',()=>move(item.modules,mod,-1));
        button(actions,'↓',()=>move(item.modules,mod,1));
        button(actions,T('wbDelete'),()=>{
          if (line && mod.lines.length > 1) mod.lines.splice(mod.lines.indexOf(line),1);
          else item.modules.splice(item.modules.indexOf(mod),1);
          tree();
        }).disabled = item.modules.length === 1 && !(mod.lines?.length > 1);
      }
    }
    function add(type,newStep = false) {
      const m = {uid:id(),type};
      if (type === 'text' || type === 'link') m.text = T('wbText');
      if (type === 'random') m.lines = [{uid:id(),t:T('wbText'),w:1}];
      if (type === 'image') m.imgId = images[0]?.id || 'bimg_petpet';
      if (type === 'codex-quota' && !entries.some(e=>e.mod.uid === 'quota')) m.uid = 'quota';
      if (newStep) items.push({kind:'custom',modules:[m]});
      else if (type === 'image' && active.item.modules.some(entry=>entry.type==='image')) {
        choose(active.item.modules.find(entry=>entry.type==='image').uid); return;
      } else active.item.modules.push(m);
      tree(m.lines?.[0].uid || (type === 'codex-quota' ? m.uid+'.5h.label' : m.uid));
    }
    node(library,'strong','',T('wbLibrary'));
    for (const type of ['codex-quota','text','random','image','link',...(account.mode === 'api' ? ['balance','today'] : [])]) {
      button(library,T(type === 'codex-quota' ? 'quotaCompositeModule' : 'wb'+type),()=>add(type));
    }
    button(library,T('wbAddStep'),()=>add('text',true));
    button(library,T('wbRestore'),()=>{
      items.splice(0,items.length,...adapter.defaults());
      delete draft.virtualQuota;
      tree();
    });
    input(library,T('quotaBubblePressAdvance'),'checkbox',draft.pressAdvance,v=>{draft.pressAdvance=v;});
    const saved = node(library,'div','wb-saved');
    function libraryItems() {
      saved.replaceChildren();
      for (const entry of draft.lib) {
        if (!entry.module) continue;
        button(saved,entry.name,()=>{
          const copy = structuredClone(entry.module);
          function rekey(m) {
            const old = m.uid;
            m.uid = id();
            for (const [key,value] of Object.entries(entry.overrides || {})) {
              if (key === old || key.startsWith(old+'.')) styles.modules[m.uid+key.slice(old.length)] = structuredClone(value);
            }
          }
          rekey(copy);
          for (const line of copy.lines || []) rekey(line);
          active.item.modules.push(copy);
          tree(copy.lines?.[0].uid || (copy.type === 'codex-quota' ? copy.uid+'.5h.label' : copy.uid));
        });
        button(saved,'×',()=>{draft.lib.splice(draft.lib.indexOf(entry),1); libraryItems();});
      }
    }
    libraryItems();
    tree();
    adapter.images(list => { images=list; if (panel.isConnected && active.mod.type === 'image') properties(); });
    panel.tabIndex = -1; panel.focus({preventScroll:true});
  }
  window.WhaleBubbleEditor = {open, select(uid) {selectActive?.(uid);} };
})();
