// Optional PixBen cover refresh at deploy time. No tokens, no live visitor API calls.
// Failure must not prevent the storefront from being published.
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const out=join(dirname(fileURLToPath(import.meta.url)),'../public_html/imagensponsor/social');
const items=[['7699568404675530005','video'],['7718252552185203976','photo'],['7708103940792962312','photo'],['7693695162232343816','photo'],['7693694466573602049','photo'],['7681061616540011794','photo']];
const origin='https://www.tiktok.com', limit=2_500_000;
const allowed=['tiktok.com','tiktokcdn.com','tiktokcdn-us.com','tiktokcdn-eu.com','tiktokv.com','byteoversea.com','ibytedtos.com','muscdn.com'];
function safeUrl(value){
 try {const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&allowed.some(d=>u.hostname===d||u.hostname.endsWith('.'+d))?u:null;}catch{return null;}
}
async function read(url,max,accept){
 const u=safeUrl(url);if(!u)throw Error('Unapproved public host');
 const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(5500),headers:{accept}});
 if(!r.ok)throw Error('HTTP '+r.status);
 if(Number(r.headers.get('content-length'))>max){await r.body?.cancel();throw Error('Too large');}
 const chunks=[];let size=0;const reader=r.body.getReader();
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('Too large');chunks.push(Buffer.from(value));}}
 finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(chunks);
}
function decode(v){return v.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&#x2F;/gi,'/');}
function meta(html,name){
 for(const m of html.matchAll(/<meta\b[^>]*>/gi)){
  const attrs=Object.fromEntries([...m[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(x=>[x[1].toLowerCase(),decode(x[2]??x[3])]));
  if((attrs.property||attrs.name||'').toLowerCase()===name)return attrs.content||'';
 }return '';
}
function extractExact(html,id){
 const candidates=[];
 // Structured public metadata: only take a cover from an item with the exact ID.
 function walk(obj,depth=0){
  if(depth>22||!obj||typeof obj!=='object')return;
  if(String(obj.id??obj.aweme_id??'')===id){
   const v=obj.video||{};for(const u of [v.cover,v.originCover,v.dynamicCover,obj.cover_image_url])if(typeof u==='string')candidates.push(u);
   const img=obj.imagePost?.cover||obj.image_post_info?.cover;
   for(const u of [img?.imageURL?.urlList?.[0],img?.url_list?.[0],obj.imagePost?.images?.[0]?.imageURL?.urlList?.[0]])if(typeof u==='string')candidates.push(u);
  }
  for(const v of Object.values(obj))if(v&&typeof v==='object')walk(v,depth+1);
 }
 for(const match of html.matchAll(/<script\b[^>]*\btype=["']application\/(?:ld\+)?json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{walk(JSON.parse(match[1]));}catch{}
 }
 const ogUrl=meta(html,'og:url');
 if(ogUrl.includes('/'+id))for(const k of ['og:image:secure_url','og:image','twitter:image']){const v=meta(html,k);if(v)candidates.push(v);}
 return candidates;
}
function extension(b){
 if(b.length<16)return '';
 if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';
 if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';
 if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp';
 if(['GIF87a','GIF89a'].includes(b.toString('ascii',0,6)))return 'gif';
 return '';
}
async function cover(id,kind){
 const post=origin+'/@pixbengrafic/'+kind+'/'+id, candidates=[];
 try{
  const data=JSON.parse((await read(origin+'/oembed?url='+encodeURIComponent(post),250000,'application/json')).toString('utf8'));
  if(typeof data.thumbnail_url==='string'&&(!data.embed_product_id||String(data.embed_product_id)===id))candidates.push(data.thumbnail_url);
 }catch{}
 if(!candidates.length){
  try{candidates.push(...extractExact((await read(post,limit,'text/html')).toString('utf8'),id));}catch{}
 }
 if(!candidates.length){
  try{candidates.push(...extractExact((await read(origin+'/player/v1/'+id,limit,'text/html')).toString('utf8'),id));}catch{}
 }
 for(const url of [...new Set(candidates)].slice(0,3)){
  try{
   const bytes=await read(url,limit,'image/*'),ext=extension(bytes);if(!ext)continue;
   const name=id+'-'+createHash('sha256').update(bytes).digest('hex').slice(0,12)+'.'+ext;
   await writeFile(join(out,name),bytes);return 'imagensponsor/social/'+name;
  }catch{}
 }
 return null;
}
await mkdir(out,{recursive:true});
const covers={};
// All six independent requests are bounded; failures are isolated.
const results=await Promise.allSettled(items.map(async ([id,kind])=>[id,await cover(id,kind)]));
for(const r of results){if(r.status==='fulfilled'&&r.value[1])covers[r.value[0]]=r.value[1];}
await writeFile(join(out,'manifest.json'),JSON.stringify({covers},null,2)+'\n');
console.log('[PixBen Social] Original public covers: '+Object.keys(covers).length+'/'+items.length+'; remaining posts use local fallback.');
