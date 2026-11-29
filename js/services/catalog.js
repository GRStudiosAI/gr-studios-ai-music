import { json } from './api.js';
import { list } from './database.js';
import { extractIndividualAudioTracks,extractAlbumContainers,extractVideoReleases } from '../utilities/catalogUtils.js';
let pending;
export async function catalog(refresh=false){
  if(pending&&!refresh)return pending;
  pending=(async()=>{
    const result=await Promise.allSettled([json('/api/sync/catalog'),json('/api/sync/videos')]);
    let raw=[],videos=[];
    if(result[0].status==='fulfilled'){const d=result[0].value;raw=[...(d.tracks||[]),...(d.albums||[]),...(d.catalog||[])];}
    if(result[1].status==='fulfilled'){const d=result[1].value;videos=Array.isArray(d)?d:d.videos||[];}
    if(result[0].status==='rejected')raw=(await Promise.all([list('artist_catalog'),list('albums')])).flat();
    if(result[1].status==='rejected')videos=await list('movies');
    raw=raw.filter(r=>r.published!==false);videos=videos.filter(r=>r.published!==false);
    const unique=items=>[...new Map(items.map(i=>[i.id,i])).values()];
    return {raw:unique(raw),tracks:unique(extractIndividualAudioTracks(raw)),albums:unique(extractAlbumContainers(raw)),videos:unique([...videos,...extractVideoReleases(raw)])};
  })().catch(e=>{pending=null;throw e;});return pending;
}
