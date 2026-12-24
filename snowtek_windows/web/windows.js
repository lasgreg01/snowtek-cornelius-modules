(() => {
  'use strict';
  if (!['/snowtek/','/snowtek/index.html'].includes(location.pathname) || document.querySelector('snowtek-windows')) return;
  const host=document.createElement('snowtek-windows');
  const root=host.attachShadow({mode:'open'});
  const mask=createMask();
  function createMask(){
    const sheet=document.createElement('style');
    sheet.textContent='.mirror-page .mirror-card-slot:has(> .display-card[data-kind="module"][data-c026-copy]){opacity:0!important;pointer-events:none!important}';
    document.head.append(sheet);
    return sheet;
  }
  function markCopies(cards){
    for(const node of document.querySelectorAll('.mirror-page .display-card[data-kind="module"]')){
      const read=s=>node.querySelector(s)?.textContent?.trim()||'';
      node.toggleAttribute('data-c026-copy',cards.some(({content:c})=>
        ['snowtek_windows','snowtek_plex'].includes(c.addonId) && read('h2')===c.title &&
        read('.card-value')===(c.primaryValue||'') && read('.card-subtitle')===(c.subtitle||'')));
    }
  }
  const panels=new Map();
  const names=['Plex','Images','Vidéo','Commandes'];
  const slots=['nw','ne','sw','se'];
  const seen=new Set();
  const create=(tag,text)=>{
    const node=document.createElement(tag);
    if(text!==undefined) node.textContent=text;
    return node;
  };
  const button=(label,icon,click)=>{
    const node=create('button',icon);
    node.title=label;
    node.setAttribute('aria-label',label);
    node.onclick=click;
    return node;
  };
  const style=create('style');
  host.hidden=true;
  fetch(new URL('./windows.css',import.meta.url),{redirect:'error',cache:'no-cache'}).then(r=>{if(!r.ok) throw Error();return r.text();}).then(css=>{style.textContent=css;host.hidden=false;if(document.querySelector('.mirror-page .display-card[data-kind=module]')) void refresh();}).catch(()=>disable());
  const menu=create('nav');
  menu.setAttribute('aria-label','Fenêtres SNOWTEK');
  menu.hidden=true;
  const note=create('output');
  note.setAttribute('role','status');
  root.append(style,menu,note);
  document.body.append(host);
  let noticeTimer, menuTimer, layer=1, activeScope, controller, monitor;
  function notify(message){
    clearTimeout(noticeTimer);
    note.textContent=message;
    noticeTimer=setTimeout(()=>note.textContent='',3600);
  }
  function toggleMenu(){
    if(!document.querySelector('.mirror-page')) return;
    menu.hidden=!menu.hidden;
    clearTimeout(menuTimer);
    if(!menu.hidden) menuTimer=setTimeout(()=>menu.hidden=true,9000);
  }
  for(const name of names) menu.append(button('Ouvrir '+name,name,()=>run('Ouvrir',name)));
  menu.append(button('Fermer toutes les fenêtres','Tout fermer',()=>run('Tout fermer')));
  menu.append(button('Masquer le menu','×',toggleMenu));
  function keyboard(event){
    if(event.altKey && event.shiftKey && event.code==='KeyW') toggleMenu();
    if(event.key==='Escape'){
      if(!menu.hidden) menu.hidden=true;
      else {
        const top=[...panels.values()].sort((a,b)=>Number(b.node.style.zIndex)-Number(a.node.style.zIndex))[0];
        if(top && top.node.dataset.mode!=='repos') run('Réduire',top.name);
      }
    }
  }
  function context(event){
    if(event.composedPath().includes(host) || event.target.closest('input,textarea,button,a,video')) return;
    if(document.querySelector('.mirror-page')){
      event.preventDefault();
      toggleMenu();
    }
  }
  function touchMenu(event){
    if(event.defaultPrevented || event.composedPath().includes(host)) return;
    if(!event.target.closest('.mirror-page') || event.target.closest('button,input,textarea,select,video,a,[role=button],.display-card,.mirror-hint,.mirror-header')) return;
    toggleMenu();
  }
  document.addEventListener('click',touchMenu);
  document.addEventListener('keydown',keyboard);
  document.addEventListener('contextmenu',context);
  function media(panel,video,area=panel.body){
    const select=create('input');
    select.type='file';
    select.accept=video?'video/mp4,video/webm':'image/jpeg,image/png,image/webp';
    select.hidden=true;
    const element=create(video?'video':'img');
    if(video){element.controls=true; element.playsInline=true;}
    else element.alt='Image locale';
    element.hidden=true;
    const pick=button('Choisir un fichier local',video?'Choisir une vidéo':'Choisir une image',()=>select.click());
    const warning=create('p');
    element.onerror=()=>{warning.textContent='Format incompatible ou fichier illisible.';};
    select.onchange=()=>{
      const file=select.files?.[0];
      if(!file || !select.accept.split(',').includes(file.type)){
        warning.textContent='Sélectionnez un format compatible.';
        return;
      }
      if(element.src){URL.revokeObjectURL(element.src);panel.urls.delete(element.src);}
      element.src=URL.createObjectURL(file);
      panel.urls.add(element.src);
      element.hidden=false;
      warning.textContent='';
      pick.textContent='Changer';
      area.classList.add('loaded');
    };
    area.append(element,select,pick,warning);
    if(video){
      const extra=create('aside');
      const caption=create('p','Vidéo locale');
      element.onloadedmetadata=()=>{caption.textContent='Vidéo locale · '+element.videoWidth+' × '+element.videoHeight;};
      const hide=button('Masquer le complément','Masquer',()=>area.classList.remove('mix'));
      const add=button('Associer une image à la vidéo','+ Image',()=>{
        if(!extra.childElementCount){
          const picture=create('div');
          extra.append(caption,picture,hide);
          media(panel,false,picture);
        }
        area.classList.add('mix');
      });
      add.className='combine';
      area.append(add,extra);
    }
  }
  function fill(panel){
    if(panel.name==='Plex'){
      panel.body.append(create('p','Demandez un titre ou les derniers ajouts à SNOWTEK Plex.'));
    } else if(panel.name==='Commandes'){
      const label=create('label','Volume de la vidéo locale');
      const slider=create('input');
      slider.type='range';
      slider.value='100';
      const level=create('output','100 %');
      slider.oninput=()=>{
        level.textContent=slider.value+' %';
        const video=root.querySelector('video');
        if(video) video.volume=Number(slider.value)/100;
      };
      label.append(slider,level);
      panel.body.append(label,button('Pause vidéo','Pause vidéo',()=>root.querySelector('video')?.pause()));
      panel.body.append(button('Ouvrir le menu','Fenêtres',toggleMenu));
    } else {
      media(panel,panel.name==='Vidéo');
      const video=panel.body.querySelector('video');
      if(video) video.volume=Number(root.querySelector('input[type=range]')?.value??100)/100;
    }
  }
  function openPanel(name){
    const node=create('section');
    node.setAttribute('aria-label',name);
    node.dataset.slot=slots[names.indexOf(name)];
    node.dataset.mode='repos';
    const bar=create('header');
    const body=create('div');
    body.className='body';
    const title=create('h2',name);
    const ns='http://www.w3.org/2000/svg';
    const icon=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
    icon.setAttribute('viewBox','0 0 24 24');
    path.setAttribute('d',['M5 3L21 12L5 21Z','M3 4H21V20H3ZM3 17L10 10L15 15L18 12L21 15M16 8h1',
      'M2 5H15V19H2ZM15 10L22 6V18L15 14','M3 6H21M3 12H21M3 18H21M7 4V8M17 10V14M10 16V20'][names.indexOf(name)]);
    icon.append(path);title.prepend(icon);bar.append(title);
    for(const [action,icon] of [['Agrandir','⤢'],['Réduire','−'],['Plein écran','⛶'],['Fermer','×']]){
      bar.append(button(action+' '+name,icon,()=>run(action,name)));
    }
    const panel={node,body,name,urls:new Set()};
    node.addEventListener('pointerdown',()=>raise(panel));
    node.onclick=e=>{
      if(node.dataset.mode==='repos' && !e.target.closest('button,input,video,label') && !window.getSelection()?.toString()) run('Agrandir',name);
    };
    const shell=create('div'),box=create('div');
    shell.className='shell';box.className='box';
    box.append(bar,body);shell.append(box);node.append(shell);
    panels.set(name,panel);
    fill(panel);
    root.append(node);
    return panel;
  }
  function raise(panel){ panel.node.style.zIndex=String(++layer); }
  function focusOnly(panel){
    for(const entry of panels.values()){
      entry.node.inert=!!panel && entry!==panel;
      if(entry!==panel) entry.node.dataset.mode='repos';
    }
  }
  function closePanel(panel){
    const video=panel.node.querySelector('video');
    if(video){video.pause(); video.removeAttribute('src'); video.load();}
    for(const url of panel.urls) URL.revokeObjectURL(url);
    if(panel.node.dataset.mode!=='repos') focusOnly(null);
    panel.node.remove();
    panels.delete(panel.name);
    if(!panels.size){clearInterval(monitor);monitor=undefined;activeScope=undefined;}
  }
  function run(action,name){
    menu.hidden=true;
    if(action==='Tout fermer'){for(const panel of panels.values()) closePanel(panel);return;}
    if(action==='Conserver') return;
    if(!names.includes(name)) return notify('Précisez la fenêtre.');
    let panel=panels.get(name);
    if(!panel && action==='Ouvrir') panel=openPanel(name);
    if(!panel) return notify(name+' est déjà fermée.');
    if(action==='Fermer') return closePanel(panel);
    const mode={'Agrandir':'face','Réduire':'repos','Plein écran':'plein'}[action];
    if(action==='Réduire' && panel.node.dataset.mode==='repos') return;
    if(mode) panel.node.dataset.mode=mode;
    focusOnly(panel.node.dataset.mode==='repos'?null:panel);
    raise(panel);
  }
  function catalogue(card){
    if(!panels.has('Plex')) run('Ouvrir','Plex');
    const panel=panels.get('Plex');
    const data=card.content;
    const parts=[];
    for(const line of [data.primaryValue,data.subtitle,data.description]){
      if(typeof line==='string' && line) parts.push(create('p',line.slice(0,250)));
    }
    for(const item of (data.items??[]).slice(0,5)){
      const row=create('div');
      row.className='row';
      row.append(create('strong',String(item.label).slice(0,90)),create('span',String(item.value).slice(0,100)));
      parts.push(row);
    }
    panel.body.replaceChildren(...parts);
    panel.source=card.id;

  }
  function sync(state){
    const session=state.session;
    const scope=state.activeProfile?.id;
    const key=JSON.stringify([scope,session?.profileEpoch,session?.contextVersion,session?.interactionId]);
    if(activeScope && activeScope!==key) run('Tout fermer');
    if(!scope || !session?.interactionId || !Array.isArray(state.cards)) {markCopies([]);return;}
    const cards=state.cards.filter(c=>c.profileId===scope && c.profileEpoch===session.profileEpoch &&
      c.contextVersion===session.contextVersion && c.interactionId===session.interactionId &&
      c.expiresAt>Date.now() && c.content?.cardType==='module' && !c.stale && !c.content.stale);
    markCopies(cards);
    const plex=panels.get('Plex');
    if(plex?.source && !cards.some(c=>c.id===plex.source)){
      plex.body.replaceChildren(create('p','Relevé expiré. Demandez une nouvelle lecture.'));
      plex.source=null;
    }
    for(const card of cards.slice(0,3).reverse()){
      const c=card.content;
      if(seen.has(card.id) || !['snowtek_windows','snowtek_plex'].includes(c.addonId)) continue;
      seen.add(card.id);
      if(seen.size>256) seen.delete(seen.values().next().value);
      if(c.addonId==='snowtek_plex') catalogue(card);
      else if(c.primaryValue==='Tout fermer' && !c.subtitle) run('Tout fermer');
      else if(['Ouvrir','Agrandir','Réduire','Plein écran','Fermer'].includes(c.primaryValue) &&
              names.includes(c.subtitle)) run(c.primaryValue,c.subtitle);
      else if(c.primaryValue==='Préciser') notify('Indiquez une seule fenêtre et une action.');
    }
    if(panels.size){
      activeScope=key;
      if(!monitor) monitor=setInterval(refresh,2000);
    }
  }
  let pending=false;
  async function refresh(){
    if(!host.isConnected || host.hidden || document.hidden || !document.querySelector('.mirror-page')) return;
    if(controller){pending=true;return;}
    controller=new AbortController();
    try {
      const response=await fetch('/api/state',{credentials:'same-origin',cache:'no-store',redirect:'error',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(2000)])});
      if(!response.ok) throw Error();
      const result=await response.json();
      if(host.isConnected && !document.hidden && document.querySelector('.mirror-page')) sync(result.state);
    } catch { markCopies([]); if(activeScope) run('Tout fermer'); }
    finally { controller=null; if(pending){pending=false; void refresh();} }
  }
  const observer=new MutationObserver(records=>{
    if(!document.querySelector('.mirror-page')) {menu.hidden=true;run('Tout fermer');return;}
    host.toggleAttribute('data-hint',!!document.querySelector('.mirror-hint'));
    if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1 &&
       (n.matches('.display-card[data-kind="module"]') || n.querySelector('.display-card[data-kind="module"]')))))
      void refresh();
  });
  observer.observe(document.body,{childList:true,subtree:true});
  host.toggleAttribute('data-hint',!!document.querySelector('.mirror-hint'));
  function visibility(){
    if(document.hidden && activeScope) run('Tout fermer');
    if(!document.hidden && document.querySelector('.display-card[data-kind=module]')) void refresh();
  }
  document.addEventListener('visibilitychange',visibility);
  function disable(){
    observer.disconnect();
    markCopies([]);
    mask.remove();
    controller?.abort();
    clearTimeout(noticeTimer);
    clearTimeout(menuTimer);
    document.removeEventListener('click',touchMenu);
    document.removeEventListener('keydown',keyboard);
    document.removeEventListener('contextmenu',context);
    document.removeEventListener('visibilitychange',visibility);
    run('Tout fermer');
    host.remove();
  }
  window.addEventListener('pagehide',event=>{
    if(event.persisted){menu.hidden=true;run('Tout fermer');}
    else disable();
  });
  window.addEventListener('snowtek:windows:disable',disable,{once:true});
})();
