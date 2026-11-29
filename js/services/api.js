import { config } from '../core/config.js';
import { currentUser } from '../authentication/auth.js';
export async function apiFetch(input, init={}) {
  let url = new URL(input, location.origin);
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) {
    if (!config.apiOrigin) throw new Error('Existing backend origin must be supplied in public connection settings for static hosting.');
    url = new URL(url.pathname+url.search, config.apiOrigin);
  }
  if (!['https:','http:'].includes(url.protocol) || url.username || url.password) throw new Error('Unsupported request URL.');
  return fetch(url,init);
}
export async function json(path, body, authenticated = false, options = {}) {
  const headers = new Headers(options.headers);
  if (body !== undefined) headers.set('Content-Type','application/json');
  if (authenticated) { if(!currentUser())throw new Error('Sign in required.'); headers.set('Authorization','Bearer '+await currentUser().getIdToken()); }
  const response = await apiFetch(path,{...options,method:options.method || (body===undefined?'GET':'POST'),headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data = await response.json(); if(!response.ok)throw new Error('The service rejected the request ('+response.status+').');return data;
}
export const memberApi=(path,body)=>json('/api/member/'+path,body,true);
export async function uploadMedia(file,recordId,purpose) {
  const kind=purpose==='reel'?'reel':file.type.startsWith('image/')?'artwork':file.type.startsWith('video/')?'video':'audio';
  const reservation=await memberApi('uploads/reserve',{kind,recordId,filename:file.name,size:file.size,mimeType:file.type});
  try {const response=await apiFetch(reservation.url,{method:'PUT',headers:{'Content-Type':file.type},body:file});if(!response.ok)throw new Error('Upload failed.');}
  catch(error){await memberApi('uploads/cancel',{uploadId:reservation.uploadId}).catch(()=>{});throw error;} return reservation;
}
export function mediaEndpoint(path) {return config.apiOrigin && path?.startsWith('/api/') ? new URL(path,config.apiOrigin).href:path;}
