/* PixBen Social: real posts in a responsive rail. Fixed internal iframe viewport. */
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
 let active=0, inView=false, scrollTimer, scrollLockUntil=0, raf=0;
 const states=[];
 function make(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e}
 function glyph(name){const i=make('i','fa-solid '+name);i.setAttribute('aria-hidden','true');return i}
 function send(s,type,value){if(s.frame?.contentWindow)s.frame.contentWindow.postMessage({'x-tiktok-player':true,type,value},origin)}
 function setSound(s){
  s.sound.replaceChildren(glyph(s.muted?'fa-volume-xmark':'fa-volume-high'));
  s.sound.setAttribute('aria-label',s.muted?'Activar audio':'Silenciar');
  s.sound.setAttribute('aria-pressed',String(!s.muted));s.sound.disabled=!s.ready;
 }
 function scale(s){s.media.style.setProperty('--pb-player-scale',String(s.media.clientWidth/325))}
 function cover(s,message){s.cover.hidden=false;s.holder.hidden=true;s.note.textContent=message;s.retry.disabled=false}
 function unload(s){
  clearTimeout(s.timeout);s.frame=null;s.ready=false;s.playing=false;s.played=false;s.muted=true;s.requestedPause=false;
  s.holder.replaceChildren();s.holder.hidden=true;s.cover.hidden=false;s.note.textContent='Ver publicación';setSound(s);
 }
 function load(s,autoplay=false){
  if(s.frame)return;
  s.failed=false;s.ready=false;s.muted=true;s.played=false;s.playing=false;s.requestedPause=false;s.blocked=false;
  const f=make('iframe');s.frame=f;
  f.title='TikTok de PixBen: '+(s.item.kind==='video'?'video':'galería de fotos')+' '+(s.index+1);
  f.width='325';f.height='578';f.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';f.allowFullscreen=true;
  f.referrerPolicy='strict-origin-when-cross-origin';
  f.src=origin+'/player/v1/'+s.item.id+'?embed_from=oembed&autoplay='+(autoplay?'1':'0')+'&muted=1&controls=1&music_info=0&description=0&rel=0&loop=0';
  s.holder.hidden=false;s.cover.hidden=true;s.holder.replaceChildren(f);scale(s);
  const fail=()=>{if(s.frame!==f)return;unload(s);s.failed=true;cover(s,'No se pudo cargar. Toca para reintentar.');};
  f.addEventListener('error',fail,{once:true});
  s.timeout=setTimeout(()=>{if(s.frame===f&&!s.ready){s.note.textContent='Toca para reintentar';}},13000);
 }
 function pause(s){if(s.frame){s.requestedPause=true;send(s,'pause')}}
 function play(s){if(s.ready&&!s.blocked&&!s.manualPause){s.requestedPause=false;send(s,'play')}}
 function isVisible(s){
  const a=track.getBoundingClientRect(),b=s.card.getBoundingClientRect();
  return Math.min(a.right,b.right)-Math.max(a.left,b.left)>b.width*.58;
 }
 function sync(){
  states.forEach(s=>{
   const wanted=inView&&!document.hidden&&isVisible(s);
   if(!wanted){if(s.frame)unload(s);return}
   if(!s.frame&&!s.failed&&!motion.matches)load(s,s.index===active&&!s.manualPause);
   if(s.index!==active||motion.matches)pause(s);
   else if(!motion.matches)play(s);
  });
 }
 function choose(index,scroll=false,explicit=false){
  active=Math.min(items.length-1,Math.max(0,index));
  const s=states[active];if(explicit){s.manualPause=false;s.blocked=false;s.failed=false}
  states.forEach(x=>{x.card.classList.toggle('is-active',x.index===active);if(x!==s){pause(x);if(!x.muted){send(x,'mute');}}});
  $('count').textContent='Publicación '+(active+1)+' de '+items.length;
  $('prev').disabled=active===0;$('next').disabled=active===items.length-1;
  if(scroll){
    const dx=s.card.getBoundingClientRect().left-track.getBoundingClientRect().left;
    scrollLockUntil=Date.now()+650;
    track.scrollTo({left:Math.max(0,track.scrollLeft+dx),behavior:motion.matches?'auto':'smooth'});
  }
  if(explicit&&inView&&isVisible(s)&&!s.frame)load(s,!motion.matches);
  sync();
 }
 items.forEach((item,index)=>{
  const card=make('article','pb-social-card');
  const media=make('div','pb-social-media');
  const coverEl=make('div','pb-social-cover');
  const logo=make('img');logo.src='imagensponsor/logopixben.webp';logo.alt='PixBen';logo.loading='lazy';
  const retry=make('button');retry.type='button';retry.setAttribute('aria-label','Reproducir publicación '+(index+1));retry.append(glyph('fa-play'));
  const note=make('small','','Ver publicación');
  coverEl.append(logo,make('strong','',item.kind==='video'?'Video de PixBen':'Galería de PixBen'),retry,note);
  const holder=make('div','pb-social-frame');holder.hidden=true;
  media.append(coverEl,holder);
  const foot=make('div','pb-social-card-foot');
  const meta=make('span','pb-social-meta');meta.append(glyph(item.kind==='video'?'fa-video':'fa-images'),document.createTextNode(item.kind==='video'?'Video':'Fotos'));
  const actions=make('div','pb-social-actions');
  const sound=make('button','pb-social-sound');sound.type='button';
  const original=make('a','pb-social-original','Ver en TikTok ↗');original.href=item.url;original.target='_blank';original.rel='noopener noreferrer';
  actions.append(sound,original);foot.append(meta,actions);card.append(media,foot);track.append(card);
  const s={item,index,card,media,cover:coverEl,holder,retry,note,sound,frame:null,ready:false,muted:true,playing:false,played:false,manualPause:false,requestedPause:false,failed:false,blocked:false};states.push(s);
  setSound(s);
  retry.addEventListener('click',()=>{choose(index,false,true);if(!s.frame)load(s,true);else play(s)});
  sound.addEventListener('click',()=>{if(!s.ready)return;if(active!==index)choose(index,false,true);send(s,s.muted?'unMute':'mute')});
  scale(s);
 });
 $('arrows').hidden=false;
 $('prev').addEventListener('click',()=>choose(active-1,true,true));
 $('next').addEventListener('click',()=>choose(active+1,true,true));
 window.addEventListener('message',event=>{
  if(event.origin!==origin||!event.data||event.data['x-tiktok-player']!==true)return;
  const s=states.find(x=>x.frame?.contentWindow===event.source);if(!s)return;
  const d=event.data;
  if(!s.ready&&['onPlayerReady','onStateChange','onCurrentTime','onImageChange'].includes(d.type)){
   clearTimeout(s.timeout);s.ready=true;send(s,'mute');setSound(s);
   if(s.index===active&&inView&&!document.hidden&&!motion.matches)play(s);else pause(s);
  }
  if(d.type==='onMute'&&typeof d.value==='boolean'){s.muted=d.value;setSound(s)}
  if(d.type==='onVolumeChange'&&typeof d.value==='number'){s.muted=d.value===0;setSound(s)}
  if(d.type==='onStateChange'){
   const was=s.playing;s.playing=d.value===1;
   if(s.playing){
    s.played=true;s.blocked=false;
    if(!inView||document.hidden||!isVisible(s))pause(s);
    else if(s.index!==active){if(s.requestedPause)pause(s);else choose(s.index,false,false)}
   }
   if(d.value===2){if(was&&!s.requestedPause)s.manualPause=true;s.requestedPause=false}
   if(d.value===0&&s.played&&s.index===active&&!s.manualPause&&inView&&!document.hidden&&!motion.matches){
    if(active<items.length-1)choose(active+1,true,true);else{s.manualPause=true;pause(s)}
   }
  }
  if(d.type==='onPlayerError'){
   const code=Number(d.value?.errorCode??d.value);
   if(code===3002){s.blocked=true;s.playing=false}
   else{unload(s);s.failed=true;cover(s,'No disponible. Reintenta o abre TikTok.')}
  }
 });
 function onScroll(){
  cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
   clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{
    if(Date.now()>=scrollLockUntil){
     const left=track.getBoundingClientRect().left;
     const first=states.filter(isVisible).sort((a,b)=>Math.abs(a.card.getBoundingClientRect().left-left)-Math.abs(b.card.getBoundingClientRect().left-left))[0];
     if(first&&!isVisible(states[active]))choose(first.index,false,false);
    }
    sync();
   },120)
  });
 }
 track.addEventListener('scroll',onScroll,{passive:true});
 document.addEventListener('visibilitychange',sync);
 motion.addEventListener?.('change',sync);
 if('ResizeObserver'in window){const ro=new ResizeObserver(()=>{states.forEach(scale);onScroll()});states.forEach(s=>ro.observe(s.media))}
 else window.addEventListener('resize',()=>states.forEach(scale));
 if('IntersectionObserver'in window)new IntersectionObserver(es=>{inView=es[0].isIntersecting;sync()},{threshold:.1}).observe(track);
 else{inView=true;sync()}
 choose(0);
})();
