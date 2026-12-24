/* PixBen Social — one native player, no external play/mute duplicates.
   Build-time public cover metadata is optional; local editorial images remain the fallback. */
(() => {
 'use strict';
 const root=document.getElementById('pixben-social');
 if(!root)return;
 const $=id=>document.getElementById('pb-social-'+id);
 const origin='https://www.tiktok.com';
 const items=[
  ['7699568404675530005','video','imagensponsor/banners/banner-bolsos.webp'],
  ['7718252552185203976','photo','imagen/catalogo/bolso-03.webp'],
  ['7708103940792962312','photo','imagensponsor/banners/banner-poleras.webp'],
  ['7693695162232343816','photo','imagensponsor/banners/banner-polos.webp'],
  ['7693694466573602049','photo','imagen/catalogo/bolso-06.webp'],
  ['7681061616540011794','photo','imagensponsor/banners/banner-film.webp']
 ].map(([id,kind,poster])=>({id,kind,poster,url:origin+'/@pixbengrafic/'+kind+'/'+id}));
 const track=$('track'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 let active=0,inView=false,pageActive=true,scrollTimer,leaveTimer,scrollLock=0;
 const states=[],dots=[];
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const glyph=name=>{const i=make('i','fa-solid '+name);i.setAttribute('aria-hidden','true');return i};
 const send=(s,type)=>{if(s.frame?.contentWindow)s.frame.contentWindow.postMessage({'x-tiktok-player':true,type},origin)};
 const feedback=(s,text)=>s.feedback.textContent=text;
 function size(s){const width=s.media.clientWidth;if(width>0)s.media.style.setProperty('--pb-scale',String(Math.min(1,width/325)));}
 function startSilently(s){if(!s.ready||s.initialized)return;s.initialized=true;send(s,'mute');if(visible(s)&&(!motion.matches||s.explicit))send(s,'play');}
 function horizontal(s){const a=track.getBoundingClientRect(),b=s.card.getBoundingClientRect();return b.width>0&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>b.width*.5}
 function visible(s){return pageActive&&inView&&!document.hidden&&horizontal(s)}
 function setCover(s,text){s.cover.hidden=false;s.holder.hidden=true;s.note.textContent=s.realCover?text.replace('Portada de PixBen','Vista previa de TikTok'):text}
 function destroy(s,text='Portada de PixBen · Toca para abrir'){
  clearTimeout(s.timer);s.frame=null;s.ready=false;s.loaded=false;s.playing=false;s.played=false;s.pausedBySite=false;s.initialized=false;
  s.holder.replaceChildren();setCover(s,text);
 }
 function fail(s,text){s.failed=true;destroy(s,'Portada de PixBen · Toca para reintentar');feedback(s,text)}
 function reveal(s){
  if(!s.frame)return;
  s.cover.hidden=true;s.holder.hidden=false;
 }
 function pause(s){if(s.frame&&s.ready){s.pausedBySite=true;send(s,'pause')}}
 function load(s,explicit=false){
  if(s.frame||(!explicit&&!visible(s)))return;
  states.forEach(x=>{if(x!==s&&x.frame)destroy(x)});
  s.failed=false;s.ready=false;s.loaded=false;s.playing=false;s.played=false;s.pausedBySite=false;s.explicit=explicit;s.initialized=false;
  feedback(s,'Cargando TikTok…');
  const f=make('iframe');s.frame=f;f.title='Publicación de PixBen en TikTok '+(s.index+1);
  f.width='325';f.height='578';
  f.allow='accelerometer; autoplay; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share';f.allowFullscreen=true;
  f.referrerPolicy='strict-origin-when-cross-origin';
  // Use TikTok's own play and audio controls. Do not intercept its user gestures.
  f.src=origin+'/player/v1/'+s.item.id+'?embed_from=oembed&autoplay=0&force_muted=0&volume_control=1&controls=1&music_info=0&description=0&rel=0&loop=0';
  f.addEventListener('load',()=>{
   if(s.frame!==f)return;
   s.loaded=true;reveal(s);
   if(!s.ready)feedback(s,'Si no comienza, usa los controles del video o recarga.');
  });
  f.addEventListener('error',()=>{if(s.frame===f)fail(s,'No se pudo cargar TikTok.');},{once:true});
  s.holder.hidden=false;s.cover.hidden=true;s.holder.replaceChildren(f);size(s);
  s.timer=setTimeout(()=>{
   if(s.frame!==f||s.ready)return;
   if(!s.loaded)fail(s,'TikTok no respondió. Puedes reintentar.');
   else{reveal(s);feedback(s,'Usa los controles de TikTok. Si no aparece el contenido, pulsa recargar.');}
  },12000);
 }
 function sync(){
  clearTimeout(leaveTimer);
  const s=states[active];if(!s)return;
  if(!visible(s)){
   pause(s);
   if(s.frame)leaveTimer=setTimeout(()=>{if(!visible(s)&&s.frame&&!s.ready)destroy(s)},1200);
   return;
  }
  if(!s.frame&&!s.failed&&!s.manualPause&&(!motion.matches||s.pendingExplicit)){const explicit=Boolean(s.pendingExplicit);s.pendingExplicit=false;load(s,explicit);}
  else if(s.frame&&s.ready&&!s.initialized){startSilently(s)}
  else if(s.frame&&s.ready&&s.pausedBySite&&!s.manualPause&&!motion.matches){s.pausedBySite=false;send(s,'play')}
 }
 function choose(i,scroll=false,explicit=false){
  const n=Math.max(0,Math.min(items.length-1,i));
  if(n!==active){if(states[active]?.frame)destroy(states[active]);active=n;}
  const s=states[active];
  if(explicit){s.failed=false;s.manualPause=false;s.pendingExplicit=true}
  states.forEach(x=>x.card.classList.toggle('is-active',x.index===active));
  $('count').textContent='Publicación '+(active+1)+' de '+items.length;
  $('position').textContent=String(active+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
  dots.forEach((dot,index)=>dot.setAttribute('aria-current',String(index===active)));
  $('prev').disabled=active===0;$('next').disabled=active===items.length-1;
  if(scroll){
   const dx=s.card.getBoundingClientRect().left-track.getBoundingClientRect().left;
   scrollLock=Date.now()+700;
   track.scrollTo({left:Math.max(0,track.scrollLeft+dx),behavior:motion.matches?'auto':'smooth'});
  }
  if(explicit&&horizontal(s)&&!s.frame){s.pendingExplicit=false;load(s,true);}else sync();
 }
 function retry(s){if(s.frame)destroy(s);s.failed=false;s.manualPause=false;choose(s.index,false,true)}
 items.forEach((item,index)=>{
  const card=make('article','pb-social-card'),media=make('div','pb-social-media');
  const cover=make('div','pb-social-cover'),holder=make('div','pb-social-frame');holder.hidden=true;
  const img=make('img','pb-social-cover-img');img.src=item.poster;img.alt='';img.loading='lazy';img.decoding='async';
  const label=make('span','pb-social-cover-label',item.kind==='video'?'Video':'Fotos');
  const open=make('button');open.type='button';open.setAttribute('aria-label','Abrir publicación '+(index+1));open.append(glyph('fa-play'));
  const note=make('small','','Portada de PixBen · Toca para abrir');
  cover.append(img,label,open,note);
  const nav=make('div','pb-social-media-nav');
  const back=make('button','pb-social-inside-prev');back.type='button';back.setAttribute('aria-label','Publicación anterior');back.title='Publicación anterior';back.disabled=index===0;back.append(glyph('fa-chevron-left'));
  const forward=make('button','pb-social-inside-next');forward.type='button';forward.setAttribute('aria-label','Siguiente publicación');forward.title='Siguiente publicación';forward.disabled=index===items.length-1;forward.append(glyph('fa-chevron-right'));
  back.addEventListener('click',()=>choose(index-1,true,true));forward.addEventListener('click',()=>choose(index+1,true,true));
  nav.append(back,forward);media.append(holder,cover,nav);
  const foot=make('div','pb-social-card-foot'),meta=make('span','pb-social-meta'),actions=make('div','pb-social-actions');
  meta.append(glyph(item.kind==='video'?'fa-video':'fa-images'),document.createTextNode(item.kind==='video'?'Video':'Fotos'));
  const reload=make('button','pb-social-reload');reload.type='button';reload.setAttribute('aria-label','Recargar publicación '+(index+1));reload.title='Recargar publicación';reload.append(glyph('fa-rotate-right'));
  const original=make('a','pb-social-original','Ver en TikTok ↗');original.href=item.url;original.target='_blank';original.rel='noopener noreferrer';
  const msg=make('p','pb-social-feedback');msg.setAttribute('aria-live','polite');
  actions.append(reload,original);foot.append(meta,actions);card.append(media,foot,msg);track.append(card);
  const s={item,index,card,media,cover,holder,note,posterImage:img,realCover:false,feedback:msg,frame:null,ready:false,loaded:false,playing:false,played:false,manualPause:false,pausedBySite:false,failed:false};states.push(s);
  open.addEventListener('click',()=>retry(s));reload.addEventListener('click',()=>retry(s));
  img.addEventListener('error',()=>{if(s.realCover){s.realCover=false;cover.classList.remove('is-original');note.textContent=note.textContent.replace('Vista previa de TikTok','Portada de PixBen');img.src=item.poster;}});
  const dot=make('button','pb-social-dot');dot.type='button';dot.setAttribute('aria-label','Ir a publicación '+(index+1));dot.title='Publicación '+(index+1);dot.addEventListener('click',()=>choose(index,true,true));dots.push(dot);$('dots').append(dot);
 });
 async function loadOriginalCovers(){
  try{
   const r=await fetch('imagensponsor/social/manifest.json?v=12',{cache:'no-cache'});if(!r.ok)return;
   const data=await r.json();
   states.forEach(s=>{
    const path=data.covers?.[s.item.id];
    if(typeof path!=='string'||!/^imagensponsor\/social\/\d{19}-[a-f0-9]{12}\.(jpg|png|webp|gif)$/.test(path)||!path.includes('/'+s.item.id+'-'))return;
    s.realCover=true;s.cover.classList.add('is-original');s.note.textContent=s.note.textContent.replace('Portada de PixBen','Vista previa de TikTok');s.posterImage.src=path;
   });
  }catch{/* No network or metadata: preserve the existing covers. */}
 }
 loadOriginalCovers();
 $('arrows').hidden=false;$('pagination').hidden=false;
 $('prev').addEventListener('click',()=>choose(active-1,true,true));
 $('next').addEventListener('click',()=>choose(active+1,true,true));
 window.addEventListener('message',event=>{
  if(event.origin!==origin||!event.data||event.data['x-tiktok-player']!==true)return;
  const s=states.find(x=>x.frame?.contentWindow===event.source);if(!s)return;
  const d=event.data;
  if(!s.ready&&['onPlayerReady','onImageChange','onCurrentTime','onStateChange'].includes(d.type)){
   clearTimeout(s.timer);s.ready=true;reveal(s);feedback(s,'');
   if(!visible(s))pause(s);else startSilently(s);
  }
  if(d.type==='onStateChange'){
   const was=s.playing;s.playing=d.value===1;
   if(s.playing){s.played=true;s.manualPause=false;feedback(s,'');if(!visible(s))pause(s);else s.pausedBySite=false}
   if(d.value===2&&was&&!s.pausedBySite)s.manualPause=true;
   if(d.value===0&&s.played&&s.index===active&&visible(s)&&!s.manualPause&&!motion.matches){
    if(active<items.length-1)choose(active+1,true,true);else s.manualPause=true;
   }
  }
  if(d.type==='onPlayerError'){
   const code=Number(d.value?.errorCode??d.value);
   if(code===3002){reveal(s);feedback(s,'Pulsa reproducir dentro del video.');}
   else fail(s,'TikTok no pudo reproducir esta publicación.');
  }
 });
 function onScroll(){clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{
  if(Date.now()>=scrollLock&&!horizontal(states[active])){
   const left=track.getBoundingClientRect().left;
   const first=states.filter(horizontal).sort((a,b)=>Math.abs(a.card.getBoundingClientRect().left-left)-Math.abs(b.card.getBoundingClientRect().left-left))[0];
   if(first)choose(first.index,false,false);
  }
  sync();
 },150)}
 track.addEventListener('scroll',onScroll,{passive:true});
 window.addEventListener('resize',()=>{states.forEach(size);onScroll()},{passive:true});
 if('ResizeObserver'in window){const observer=new ResizeObserver(()=>states.forEach(size));states.forEach(s=>observer.observe(s.media));}
 states.forEach(size);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){states.forEach(s=>{if(s.frame&&!s.ready)destroy(s);else pause(s)})}else sync()});
 window.addEventListener('pagehide',()=>{pageActive=false;states.forEach(s=>{if(s.frame)destroy(s)})});
 window.addEventListener('pageshow',()=>{pageActive=true;sync()});
 motion.addEventListener?.('change',()=>{if(motion.matches)pause(states[active]);else sync()});
 if('IntersectionObserver'in window)new IntersectionObserver(es=>{inView=es[0].isIntersecting;sync()},{threshold:.1}).observe(track);
 else inView=true;
 choose(0);
})();
