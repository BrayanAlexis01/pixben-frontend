/* PixBen Social: publicaciones reales mediante el iframe oficial. */
(() => {
  'use strict';
  const root=document.getElementById('pixben-social');
  if(!root)return;
  const $=id=>document.getElementById('pb-social-'+id);
  const origin='https://www.tiktok.com';
  const campaignUrls=[
    'https://www.tiktok.com/@pixbengrafic/video/7699568404675530005',
    'https://www.tiktok.com/@pixbengrafic/photo/7718252552185203976',
    'https://www.tiktok.com/@pixbengrafic/photo/7708103940792962312',
    'https://www.tiktok.com/@pixbengrafic/photo/7693695162232343816',
    'https://www.tiktok.com/@pixbengrafic/photo/7693694466573602049',
    'https://www.tiktok.com/@pixbengrafic/photo/7681061616540011794'
  ];
  const items=campaignUrls.map(url=>{const u=new URL(url),p=u.pathname.split('/');return {url,id:p[3],kind:p[2]}});
  const stage=$('stage'),status=$('status'),controls=$('controls'),embed=$('embed'),fallback=$('fallback'),loadButton=$('load'),posts=$('posts');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=null,index=0,ready=false,muted=true,playing=false,visible=false,started=false,manualPause=false,timeout,autoBlocked=false,requestedPlay=false;
  function send(type,value){if(frame&&frame.contentWindow)frame.contentWindow.postMessage({'x-tiktok-player':true,type,value},origin)}
  function setStatus(message){status.textContent=message}
  function label(){return 'Publicación '+(index+1)+' de '+items.length+' · '+(items[index].kind==='video'?'Video':'Fotos')}
  function refresh(){
    $('play').textContent=playing?'Pausar':'Reproducir';
    $('play').setAttribute('aria-label',$('play').textContent);
    $('sound').textContent=muted?'Activar audio':'Silenciar';
    $('sound').setAttribute('aria-pressed',String(!muted));
    $('play').disabled=$('sound').disabled=!ready;
    $('original').href=items[index].url;
    for(const [i,b] of Array.from(posts.children).entries())b.setAttribute('aria-current',String(i===index));
  }
  function showFallback(message){
    clearTimeout(timeout);frame=null;ready=false;playing=false;requestedPlay=false;
    embed.replaceChildren();embed.hidden=true;embed.classList.remove('is-loading');
    fallback.hidden=false;loadButton.disabled=false;loadButton.textContent='Reintentar publicación';
    refresh();setStatus(label()+' · '+message);
  }
  function sync(){
    if(!ready)return;
    if(visible&&!document.hidden&&!manualPause&&!motion.matches&&!autoBlocked){requestedPlay=true;send('play')}
    else if(!visible||document.hidden||manualPause||motion.matches)send('pause');
  }
  function showPlayer(n){
    clearTimeout(timeout);started=true;ready=false;playing=false;muted=true;manualPause=false;autoBlocked=false;requestedPlay=false;
    index=(n+items.length)%items.length;refresh();
    const current=document.createElement('iframe');frame=current;current.className='pb-social-player';
    current.title='TikTok de PixBen: '+label();
    current.allow='accelerometer; autoplay; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share';current.allowFullscreen=true;
    // Mostrar el iframe de inmediato; usar los parámetros del ejemplo oficial de oEmbed.
    current.src=origin+'/player/v1/'+items[index].id+'?embed_from=oembed&autoplay='+(!motion.matches&&!document.hidden&&visible?'1':'0')+'&muted=1&controls=1&rel=0&description=0&music_info=0&loop=0';
    fallback.hidden=true;loadButton.disabled=true;loadButton.textContent='Cargando…';
    embed.hidden=false;embed.classList.remove('is-loading');embed.replaceChildren(current);
    setStatus(label()+' · Cargando…');
    current.addEventListener('error',()=>{if(frame===current)showFallback('No se pudo abrir el reproductor.')},{once:true});
    timeout=setTimeout(()=>{if(frame===current&&!ready){loadButton.disabled=false;setStatus(label()+' · Si ves el contenido, usa los controles del propio TikTok. Si está vacío o muestra un error, usa Recargar o Ver en TikTok.');}},12000);
  }
  window.addEventListener('message',event=>{
    if(!frame||event.origin!==origin||event.source!==frame.contentWindow)return;
    const d=event.data;if(!d||d['x-tiktok-player']!==true)return;
    if(d.type==='onPlayerReady'||(!ready&&['onStateChange','onCurrentTime','onImageChange'].includes(d.type))){
      clearTimeout(timeout);ready=true;muted=true;send('mute');
      embed.hidden=false;embed.classList.remove('is-loading');fallback.hidden=true;loadButton.disabled=false;
      refresh();sync();setStatus(label()+' · Audio silenciado al iniciar');
    }
    if(d.type==='onMute'&&typeof d.value==='boolean'){muted=d.value;refresh()}
    if(d.type==='onStateChange'){
      const wasPlaying=playing;playing=d.value===1;refresh();
      if(playing){autoBlocked=false;requestedPlay=false;if(!visible||document.hidden)send('pause');}
      if(d.value===2&&wasPlaying&&visible&&!document.hidden&&!requestedPlay)manualPause=true;
      if(d.value===0&&ready&&visible&&!document.hidden&&!manualPause&&!motion.matches)showPlayer(index+1);
    }
    if(d.type==='onPlayerError'){
      const code=Number(d.value?.errorCode??d.value);
      if(code===3002&&ready){autoBlocked=true;requestedPlay=false;playing=false;refresh();setStatus(label()+' · Pulsa Reproducir para iniciar.');}
      else showFallback('TikTok no pudo reproducir esta publicación. Prueba otra o abre el original.');
    }
  });
  $('prev').addEventListener('click',()=>showPlayer(index-1));
  $('next').addEventListener('click',()=>showPlayer(index+1));
  $('play').addEventListener('click',()=>{if(!ready)return;manualPause=playing;autoBlocked=false;requestedPlay=!playing;send(playing?'pause':'play')});
  $('sound').addEventListener('click',()=>{if(ready)send(muted?'unMute':'mute')});
  loadButton.addEventListener('click',()=>showPlayer(index));
  $('retry').addEventListener('click',()=>showPlayer(index));
  document.addEventListener('securitypolicyviolation',e=>{if(e.blockedURI&&e.blockedURI.startsWith(origin)&&e.effectiveDirective==='frame-src')showFallback('La política de seguridad del sitio bloqueó el reproductor.');});
  items.forEach((item,i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=(i+1)+' · '+(item.kind==='video'?'Video':'Fotos');
    b.setAttribute('aria-label','Abrir publicación '+(i+1)+': '+(item.kind==='video'?'video':'fotos'));
    b.addEventListener('click',()=>showPlayer(i));posts.append(b);
  });
  controls.hidden=false;refresh();setStatus(label()+' · Selecciona una publicación.');
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener?.('change',sync);
  if('IntersectionObserver'in window){
    const observer=new IntersectionObserver(entries=>{for(const e of entries){visible=e.isIntersecting;if(visible&&!motion.matches&&!started)showPlayer(index);else sync()}},{threshold:.15});
    observer.observe(stage);
  }else{visible=true;if(!motion.matches)showPlayer(index)}
})();
