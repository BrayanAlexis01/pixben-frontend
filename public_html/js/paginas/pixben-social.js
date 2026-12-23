/* PixBen Social — single-player lifecycle with permanent recovery controls. */
(() => {
 'use strict';
 const root=document.getElementById('pixben-social');
 if(!root)return;
 const $=id=>document.getElementById('pb-social-'+id);
 const origin='https://www.tiktok.com';
 const items=[
  ['7699568404675530005','video'],['7718252552185203976','photo'],
  ['7708103940792962312','photo'],['7693695162232343816','photo'],
  ['7693694466573602049','photo'],['7681061616540011794','photo']
 ].map(([id,kind])=>({id,kind,url:origin+'/@pixbengrafic/'+kind+'/'+id}));
 const track=$('track'), motion=matchMedia('(prefers-reduced-motion: reduce)');
 const states=[];
 let active=0,inView=false,pageActive=true,scrollTimer,leaveTimer,scrollLockUntil=0;
 function make(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e}
 function glyph(name){const i=make('i','fa-solid '+name);i.setAttribute('aria-hidden','true');return i}
 function setIcon(button,name,label){button.replaceChildren(glyph(name));button.setAttribute('aria-label',label);button.title=label}
 function send(s,type,value){if(s.frame?.contentWindow)s.frame.contentWindow.postMessage({'x-tiktok-player':true,type,value},origin)}
 function refresh(s){
  setIcon(s.play,s.playing?'fa-pause':'fa-play',s.playing?'Pausar publicación':'Reproducir publicación');
  setIcon(s.sound,s.muted?'fa-volume-xmark':'fa-volume-high',s.muted?'Activar audio':'Silenciar');
  s.sound.setAttribute('aria-pressed',String(!s.muted));s.sound.disabled=!s.ready;
 }
 function scale(s){s.media.style.setProperty('--pb-player-scale',String(s.media.clientWidth/325))}
 function available(s){return pageActive&&inView&&!document.hidden&&horizontal(s)}
 function horizontal(s){const a=track.getBoundingClientRect(),b=s.card.getBoundingClientRect();return b.width>0&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>b.width*.5}
 function feedback(s,msg){s.feedback.textContent=msg}
 function showCover(s,msg,loading=false){
  s.cover.hidden=false;s.cover.classList.toggle('is-loading',loading);s.note.textContent=msg;
  setIcon(s.retry,loading?'fa-rotate-right':'fa-play',loading?'Reintentar carga':'Reproducir publicación');
 }
 function clearTimers(s){clearTimeout(s.loadTimer);clearTimeout(s.playTimer)}
 function destroy(s,message='Toca para reproducir'){
  clearTimers(s);s.frame=null;s.ready=false;s.playing=false;s.played=false;s.muted=true;s.resumeRequested=false;
  s.holder.replaceChildren();s.holder.hidden=true;showCover(s,message);refresh(s);
 }
 function fail(s,message){
  s.failed=true;s.failedAt=Date.now();destroy(s,'Toca para reintentar');feedback(s,message);
 }
 function pause(s,manual=false){
  if(manual)s.manualPause=true;
  s.resumeRequested=false;clearTimeout(s.playTimer);
  if(s.frame)send(s,'pause');
 }
 function requestPlay(s,explicit=false){
  if(!s.frame||!s.ready)return;
  if(!explicit&&(!available(s)||motion.matches||s.manualPause||s.blocked))return;
  if(s.playing||s.resumeRequested)return;
  s.resumeRequested=true;
  send(s,'play');
  clearTimeout(s.playTimer);
  s.playTimer=setTimeout(()=>{
   if(!s.frame||!s.resumeRequested)return;
   s.resumeRequested=false;s.blocked=true;
   feedback(s,'Toca reproducir o reintenta si TikTok no responde.');
   refresh(s);
  },7000);
 }
 function load(s,explicit=false){
  if(s.frame)return;
  if(!explicit&&!available(s))return;
  states.forEach(other=>{if(other!==s&&other.frame)destroy(other)});
  s.failed=false;s.blocked=false;s.ready=false;s.playing=false;s.played=false;s.muted=true;s.resumeRequested=false;
  s.userRequested=explicit;
  feedback(s,'');
  const f=make('iframe');s.frame=f;
  f.title='TikTok de PixBen: '+(s.item.kind==='video'?'video':'galería de fotos')+' '+(s.index+1);
  f.width='325';f.height='578';f.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';f.allowFullscreen=true;
  f.referrerPolicy='strict-origin-when-cross-origin';
  // El iframe inicia pausado; mute se envía antes de solicitar play.
  f.src=origin+'/player/v1/'+s.item.id+'?embed_from=oembed&autoplay=0&muted=1&controls=1&music_info=0&description=0&rel=0&loop=0';
  s.holder.hidden=false;s.holder.replaceChildren(f);scale(s);
  showCover(s,'Cargando TikTok…',true);refresh(s);
  f.addEventListener('error',()=>{if(s.frame===f)fail(s,'No se pudo abrir la publicación.');},{once:true});
  s.loadTimer=setTimeout(()=>{if(s.frame===f&&!s.ready)fail(s,'TikTok no respondió. Puedes reintentar o abrir el original.');},12000);
 }
 function sync(){
  clearTimeout(leaveTimer);
  const s=states[active];if(!s)return;
  if(!available(s)){
   pause(s);
   if(s.frame)leaveTimer=setTimeout(()=>{if(!available(s))destroy(s)},500);
   return;
  }
  if(!s.frame&&!s.manualPause&&!motion.matches&&!s.failed)load(s);
  else if(s.frame&&s.ready&&!s.manualPause&&!motion.matches&&!s.blocked)requestPlay(s);
 }
 function choose(index,scroll=false,explicit=false){
  const next=Math.min(items.length-1,Math.max(0,index));
  if(next!==active){const previous=states[active];if(previous?.frame)destroy(previous);active=next;}
  const s=states[active];
  if(explicit){s.manualPause=false;s.failed=false;s.blocked=false;}
  states.forEach(x=>x.card.classList.toggle('is-active',x.index===active));
  $('count').textContent='Publicación '+(active+1)+' de '+items.length;
  $('prev').disabled=active===0;$('next').disabled=active===items.length-1;
  if(scroll){
   const dx=s.card.getBoundingClientRect().left-track.getBoundingClientRect().left;
   scrollLockUntil=Date.now()+650;
   track.scrollTo({left:Math.max(0,track.scrollLeft+dx),behavior:motion.matches?'auto':'smooth'});
  }
  if(explicit&&horizontal(s)){if(!s.frame)load(s,true);else requestPlay(s,true);}
  else sync();
 }
 function retry(s){
  if(s.frame)destroy(s);
  s.manualPause=false;s.failed=false;s.blocked=false;
  choose(s.index,false,true);
 }
 items.forEach((item,index)=>{
  const card=make('article','pb-social-card'),media=make('div','pb-social-media');
  const cover=make('div','pb-social-cover'),holder=make('div','pb-social-frame');holder.hidden=true;
  const logo=make('img');logo.src='imagensponsor/logopixben.webp';logo.alt='PixBen';logo.loading='lazy';
  const retryBtn=make('button');retryBtn.type='button';
  const note=make('small','','Toca para reproducir');
  cover.append(logo,make('strong','',item.kind==='video'?'Video de PixBen':'Galería de PixBen'),retryBtn,note);
  media.append(holder,cover);
  const foot=make('div','pb-social-card-foot'),meta=make('span','pb-social-meta'),actions=make('div','pb-social-actions');
  meta.append(glyph(item.kind==='video'?'fa-video':'fa-images'),document.createTextNode(item.kind==='video'?'Video':'Fotos'));
  const play=make('button','pb-social-action');play.type='button';
  const sound=make('button','pb-social-sound');sound.type='button';
  const reload=make('button','pb-social-action');reload.type='button';setIcon(reload,'fa-rotate-right','Recargar publicación');
  const original=make('a','pb-social-original','Ver en TikTok ↗');original.href=item.url;original.target='_blank';original.rel='noopener noreferrer';
  const msg=make('p','pb-social-feedback');msg.setAttribute('aria-live','polite');
  actions.append(play,sound,reload,original);foot.append(meta,actions);card.append(media,foot,msg);track.append(card);
  const s={item,index,card,media,cover,holder,retry:retryBtn,note,play,sound,feedback:msg,frame:null,ready:false,muted:true,playing:false,played:false,manualPause:false,failed:false,failedAt:0,blocked:false,resumeRequested:false,userRequested:false};
  states.push(s);showCover(s,'Toca para reproducir');refresh(s);scale(s);
  retryBtn.addEventListener('click',()=>retry(s));
  reload.addEventListener('click',()=>retry(s));
  play.addEventListener('click',()=>{
   if(s.index!==active){choose(s.index,false,true);return;}
   if(!s.frame||!s.ready){retry(s);return;}
   if(s.playing){pause(s,true);return;}
   s.manualPause=false;s.blocked=false;requestPlay(s,true);
  });
  sound.addEventListener('click',()=>{if(s.ready)send(s,s.muted?'unMute':'mute')});
 });
 $('arrows').hidden=false;
 $('prev').addEventListener('click',()=>choose(active-1,true,true));
 $('next').addEventListener('click',()=>choose(active+1,true,true));
 window.addEventListener('message',event=>{
  if(event.origin!==origin||!event.data||event.data['x-tiktok-player']!==true)return;
  const s=states.find(x=>x.frame?.contentWindow===event.source);if(!s)return;
  const d=event.data;
  if(!s.ready&&(d.type==='onPlayerReady'||d.type==='onImageChange'||d.type==='onCurrentTime'||(d.type==='onStateChange'&&[1,2].includes(d.value)))){
   clearTimeout(s.loadTimer);s.ready=true;s.cover.hidden=true;send(s,'mute');refresh(s);
   if(s.index===active&&available(s)&&!s.manualPause&&(!motion.matches||s.userRequested))requestPlay(s,s.userRequested);else pause(s);
  }
  if(d.type==='onMute'&&typeof d.value==='boolean'){s.muted=d.value;refresh(s)}
  if(d.type==='onVolumeChange'&&typeof d.value==='number'){s.muted=d.value===0;refresh(s)}
  if(d.type==='onStateChange'){
   const was=s.playing;s.playing=d.value===1;
   if(s.playing){
    s.played=true;s.blocked=false;s.resumeRequested=false;clearTimeout(s.playTimer);feedback(s,'');
    if(!available(s)||s.index!==active)pause(s);
   }
   if(d.value===2&&was&&available(s)&&!s.resumeRequested)s.manualPause=true;
   if(d.value===3){clearTimeout(s.playTimer);s.playTimer=setTimeout(()=>{if(s.frame&&!s.playing&&available(s))fail(s,'La publicación quedó cargando. Reintenta.');},12000);}
   if(d.value===0&&s.played&&s.index===active&&available(s)&&!s.manualPause&&!motion.matches){
    if(active<items.length-1)choose(active+1,true,true);else{s.manualPause=true;s.resumeRequested=false;}
   }
   refresh(s);
  }
  if(d.type==='onPlayerError'){
   const code=Number(d.value?.errorCode??d.value);
   if(code===3002&&s.ready){s.blocked=true;s.playing=false;s.resumeRequested=false;clearTimeout(s.playTimer);feedback(s,'Pulsa reproducir para iniciar.');refresh(s);}
   else fail(s,'TikTok no pudo reproducir esta publicación.');
  }
 });
 function onScroll(){
  clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{
   if(Date.now()>=scrollLockUntil&&!horizontal(states[active])){
    const left=track.getBoundingClientRect().left;
    const first=states.filter(horizontal).sort((a,b)=>Math.abs(a.card.getBoundingClientRect().left-left)-Math.abs(b.card.getBoundingClientRect().left-left))[0];
    if(first)choose(first.index,false,false);
   }
   sync();
  },150);
 }
 track.addEventListener('scroll',onScroll,{passive:true});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){states.forEach(s=>{if(s.frame)destroy(s)});}
  else{const s=states[active];if(s.failed&&Date.now()-s.failedAt>20000)s.failed=false;sync();}
 });
 window.addEventListener('pagehide',()=>{pageActive=false;states.forEach(s=>{if(s.frame)destroy(s)})});
 window.addEventListener('pageshow',()=>{pageActive=true;sync()});
 motion.addEventListener?.('change',()=>{if(motion.matches)pause(states[active]);else sync()});
 if('ResizeObserver'in window){const ro=new ResizeObserver(()=>{states.forEach(scale);onScroll()});states.forEach(s=>ro.observe(s.media));}
 else window.addEventListener('resize',()=>states.forEach(scale));
 if('IntersectionObserver'in window)new IntersectionObserver(es=>{
  const before=inView;inView=es[0].isIntersecting;
  if(inView&&!before){const s=states[active];if(s.failed&&Date.now()-s.failedAt>20000)s.failed=false;}
  sync();
 },{threshold:.1}).observe(track);
 else{inView=true;}
 choose(0);
})();
