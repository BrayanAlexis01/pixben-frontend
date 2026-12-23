/* PixBen Social: official player, compact responsive gallery. */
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
  const stage=$('stage'),embed=$('embed'),fallback=$('fallback'),posts=$('posts');
  const play=$('play'),sound=$('sound'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=null,index=0,ready=false,muted=true,playing=false,visible=false,started=false,manualPause=false,autoBlocked=false,played=false,timeout,resizeTimer,frameWidth=0;
  const num=n=>String(n).padStart(2,'0');
  const status=message=>$('status').textContent=message;
  const send=(type,value)=>{if(frame?.contentWindow)frame.contentWindow.postMessage({'x-tiktok-player':true,type,value},origin)};
  const icon=(button,name,label)=>{button.firstElementChild.className='fa-solid '+name;button.setAttribute('aria-label',label);button.title=label};
  function refresh(){
    const item=items[index];
    $('count').textContent=num(index+1)+' / '+num(items.length);
    $('original').href=$('fallback-link').href=item.url;
    icon(play,playing?'fa-pause':'fa-play',playing?'Pausar':'Reproducir');
    icon(sound,muted?'fa-volume-xmark':'fa-volume-high',muted?'Activar audio':'Silenciar');
    sound.setAttribute('aria-pressed',String(!muted));
    play.disabled=sound.disabled=!ready;
    [...posts.children].forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
  }
  function sync(){
    if(!ready)return;
    if(!visible||document.hidden||manualPause||motion.matches)send('pause');
    else if(!autoBlocked)send('play');
  }
  function fail(message){
    clearTimeout(timeout);frame=null;ready=false;playing=false;
    embed.replaceChildren();embed.hidden=true;fallback.hidden=false;refresh();status(message);
  }
  function dimensions(f){
    const width=Math.round(stage.clientWidth),height=Math.round(stage.clientHeight);
    if(width>0&&height>0){f.width=String(width);f.height=String(height);frameWidth=width;}
  }
  function show(n,explicit=false){
    clearTimeout(timeout);index=(n+items.length)%items.length;started=true;ready=false;muted=true;playing=false;manualPause=false;autoBlocked=false;played=false;
    refresh();
    const f=document.createElement('iframe');frame=f;f.className='pb-social-player';f.title='Publicación '+(index+1)+' de PixBen en TikTok';
    f.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';f.allowFullscreen=true;
    f.referrerPolicy='strict-origin-when-cross-origin';
    dimensions(f);
    const auto=!motion.matches&&!document.hidden&&(visible||explicit);
    f.src=origin+'/player/v1/'+items[index].id+'?embed_from=oembed&autoplay='+(auto?'1':'0')+'&muted=1&controls=1&music_info=0&description=0&rel=0&loop=0';
    fallback.hidden=true;embed.hidden=false;embed.replaceChildren(f);
    status('Cargando publicación…');
    f.addEventListener('error',()=>{if(frame===f)fail('No se pudo cargar. Toca el video para reintentar.');},{once:true});
    timeout=setTimeout(()=>{if(frame===f&&!ready)status('Usa los controles del video o ábrelo en TikTok.');},12000);
  }
  function move(n){show(n,true)}
  window.addEventListener('message',event=>{
    if(!frame||event.origin!==origin||event.source!==frame.contentWindow)return;
    const d=event.data;if(!d||d['x-tiktok-player']!==true)return;
    if(!ready&&['onPlayerReady','onStateChange','onCurrentTime','onImageChange'].includes(d.type)){
      clearTimeout(timeout);ready=true;send('mute');refresh();sync();status('');
    }
    if(d.type==='onMute'&&typeof d.value==='boolean'){muted=d.value;refresh();}
    if(d.type==='onVolumeChange'&&typeof d.value==='number'){muted=d.value===0;refresh();}
    if(d.type==='onStateChange'){
      const wasPlaying=playing;playing=d.value===1;
      if(playing){played=true;autoBlocked=false;if(!visible||document.hidden||motion.matches)send('pause');}
      if(d.value===2&&wasPlaying&&visible&&!document.hidden&&!motion.matches)manualPause=true;
      refresh();
      if(d.value===0&&played&&visible&&!document.hidden&&!motion.matches&&!manualPause)show(index+1);
    }
    if(d.type==='onPlayerError'){
      const code=Number(d.value?.errorCode??d.value);
      if(code===3002){autoBlocked=true;playing=false;refresh();status('Toca reproducir para iniciar.');}
      else fail('Publicación no disponible. Prueba otra o ábrela en TikTok.');
    }
  });
  $('prev').addEventListener('click',()=>move(index-1));
  $('next').addEventListener('click',()=>move(index+1));
  $('load').addEventListener('click',()=>move(index));
  play.addEventListener('click',()=>{if(!ready)return;manualPause=playing;autoBlocked=false;send(playing?'pause':'play')});
  sound.addEventListener('click',()=>{if(ready)send(muted?'unMute':'mute')});
  items.forEach((item,i)=>{
    const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Publicación '+(i+1)+': '+(item.kind==='video'?'Video':'Fotos'));
    const n=document.createElement('span');n.className='pb-social-post-num';n.textContent=num(i+1);
    const t=document.createElement('span');t.className='pb-social-post-type';
    const icon=document.createElement('i');icon.className='fa-solid '+(item.kind==='video'?'fa-video':'fa-images');icon.setAttribute('aria-hidden','true');
    t.append(icon,document.createTextNode(item.kind==='video'?'Video':'Fotos'));b.append(n,t);b.addEventListener('click',()=>move(i));posts.append(b);
  });
  $('controls').hidden=false;refresh();status('');
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener?.('change',sync);
  if('IntersectionObserver'in window){
    new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible&&!started&&!motion.matches)show(index);else sync()},{threshold:.2}).observe(stage);
  }else{visible=true;if(!motion.matches)show(index)}
  // Recalcular el viewport interno del iframe al cambiar de escritorio a móvil.
  if('ResizeObserver'in window)new ResizeObserver(()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>{
      if(!frame)return;
      const w=Math.round(stage.clientWidth);
      if(w>0&&Math.abs(w-frameWidth)>24){show(index);return;}
      dimensions(frame);
    },250);
  }).observe(stage);
})();
