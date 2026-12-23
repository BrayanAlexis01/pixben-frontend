/* Reproductor oficial TikTok; sin almacenar videos ni consultar el backend. */
(() => {
  'use strict';
  const root=document.getElementById('pixben-social');
  if(!root)return;
  const $=id=>document.getElementById('pb-social-'+id);
  const origin='https://www.tiktok.com', profile=origin+'/@pixbengrafic';
  // Pegar aquí las URLs públicas completas de PixBen para activar la playlist.
  // Sin URLs seleccionadas, se muestra el perfil oficial con las publicaciones recientes.
  const campaignUrls=[];
  const parse=raw=>{
    try {const u=new URL(raw);const m=u.pathname.match(/^\/@pixbengrafic\/(?:video|photo)\/(\d{10,25})\/?$/);
      return u.origin===origin&&m?{id:m[1],url:origin+u.pathname}:null;
    }catch{return null}
  };
  // La vista de prueba permite probar enlaces reales sin cambiar archivos ni publicar datos.
  const testUrls=new URLSearchParams(location.search).getAll('pbvideo');
  const items=[...new Map((testUrls.length?testUrls:campaignUrls).map(parse).filter(Boolean).map(v=>[v.id,v])).values()].slice(0,10);
  const stage=$('stage'),status=$('status'),controls=$('controls'),embed=$('embed'),fallback=$('fallback'),loadButton=$('load');
  let profileScript=null, profileObserver=null, attempt=0;
  function showFallback(message){clearTimeout(timeout);if(profileObserver)profileObserver.disconnect();embed.replaceChildren();embed.hidden=true;embed.classList.remove('is-loading');fallback.hidden=false;loadButton.disabled=false;loadButton.textContent='Reintentar TikTok';controls.hidden=true;loaded=false;frame=null;ready=false;setStatus(message)}
  function revealEmbed(){embed.hidden=false;embed.classList.remove('is-loading');fallback.hidden=true;loadButton.disabled=false;}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame=null, index=0, ready=false, muted=true, playing=false, visible=false, loaded=false, manualPause=false, timeout;
  function send(type){if(frame&&frame.contentWindow)frame.contentWindow.postMessage({'x-tiktok-player':true,type},origin)}
  function setStatus(message){status.textContent=message}
  function playLabel(){ $('play').textContent=playing?'Pausar':'Reproducir';$('play').setAttribute('aria-label',$('play').textContent)}
  function soundLabel(){ $('sound').textContent=muted?'Activar audio':'Silenciar';$('sound').setAttribute('aria-pressed',String(!muted))}
  function sync(){if(!ready)return;if(visible&&!document.hidden&&!manualPause&&!reduce)send('play');else send('pause')}
  function showPlayer(n){
    clearTimeout(timeout);ready=false;playing=false;muted=true;manualPause=false;playLabel();soundLabel();
    index=(n+items.length)%items.length;
    const item=items[index];controls.hidden=false;$('original').href=item.url;
    $('prev').disabled=$('next').disabled=items.length<2;
    frame=document.createElement('iframe');frame.className='pb-social-player';
    frame.title='TikTok de PixBen '+(index+1)+' de '+items.length;
    frame.allow='autoplay; fullscreen';frame.allowFullscreen=true;
    frame.src=origin+'/player/v1/'+item.id+'?autoplay=0&controls=1&rel=0&description=0&music_info=0&loop=0';
    embed.hidden=false;embed.classList.add('is-loading');fallback.hidden=false;embed.replaceChildren(frame);setStatus('Publicación '+(index+1)+' de '+items.length+' · Cargando…');
    timeout=setTimeout(()=>{if(!ready)showFallback('El reproductor no respondió. Puedes ver los videos en TikTok o reintentar.')},12000);
  }
  function showProfile(){
    const token=++attempt;
    if(profileObserver)profileObserver.disconnect();
    if(profileScript)profileScript.remove();
    const quote=document.createElement('blockquote');quote.className='tiktok-embed';
    quote.setAttribute('cite',profile);quote.dataset.uniqueId='pixbengrafic';quote.dataset.embedType='creator';quote.dataset.embedFrom='oembed';
    quote.style.maxWidth='720px';quote.style.minWidth='288px';
    const block=document.createElement('section');const link=document.createElement('a');link.href=profile+'?refer=creator_embed';link.target='_blank';link.rel='noopener noreferrer';link.textContent='@pixbengrafic';
    block.append(link);quote.append(block);
    embed.hidden=false;embed.classList.add('is-loading');embed.replaceChildren(quote);
    const fail=()=>{if(token===attempt)showFallback('TikTok no pudo cargar. Explora nuestras colecciones o abre los videos directamente en TikTok.')};
    const observeFrame=()=>{
      const iframe=embed.querySelector('iframe');
      if(!iframe||iframe.dataset.pbObserved)return;
      iframe.dataset.pbObserved='true';
      iframe.addEventListener('load',()=>{if(token!==attempt||!iframe.isConnected)return;clearTimeout(timeout);profileObserver.disconnect();revealEmbed();setStatus('Publicaciones recientes · Si no se muestran, abre TikTok desde el enlace del perfil.')},{once:true});
      iframe.addEventListener('error',fail,{once:true});
    };
    profileObserver=new MutationObserver(observeFrame);
    profileObserver.observe(embed,{childList:true,subtree:true});
    profileScript=document.createElement('script');profileScript.src=origin+'/embed.js';profileScript.async=true;
    profileScript.onerror=fail;
    document.body.append(profileScript);
    timeout=setTimeout(fail,12000);
    setStatus('Cargando publicaciones de TikTok…');
  }
  function load(){if(loaded)return;loaded=true;loadButton.disabled=true;loadButton.textContent='Cargando…';items.length?showPlayer(0):showProfile()}
  window.addEventListener('message',event=>{
    if(!frame||event.origin!==origin||event.source!==frame.contentWindow)return;
    const d=event.data;if(!d||d['x-tiktok-player']!==true)return;
    if(d.type==='onPlayerReady'){clearTimeout(timeout);ready=true;revealEmbed();send('mute');sync();setStatus('Publicación '+(index+1)+' de '+items.length+' · Audio silenciado al iniciar')}
    if(d.type==='onMute'&&typeof d.value==='boolean'){muted=d.value;soundLabel()}
    if(d.type==='onStateChange'){playing=d.value===1;playLabel();if(d.value===0&&visible&&!document.hidden&&!manualPause&&!reduce)showPlayer(index+1)}
    if(d.type==='onPlayerError')showFallback('El reproductor no está disponible. Abre el video directamente en TikTok o reintenta.');
  });
  $('prev').addEventListener('click',()=>showPlayer(index-1));
  $('next').addEventListener('click',()=>showPlayer(index+1));
  $('play').addEventListener('click',()=>{if(!ready)return;manualPause=playing;send(playing?'pause':'play')});
  $('sound').addEventListener('click',()=>{if(ready)send(muted?'unMute':'mute')});
  $('load').addEventListener('click',()=>{visible=true;load()});
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver'in window){
    const observer=new IntersectionObserver(entries=>{for(const e of entries){visible=e.isIntersecting;if(visible&&!reduce&&attempt===0&&!loaded)load();sync()}},{threshold:.15});
    observer.observe(stage);
  }
})();
