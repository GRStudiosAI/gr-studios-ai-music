export const defaultAppReleases = [
 {id:'android-phone',title:'GR Music for Android',platform:'android',version:'Beta',description:'Music, albums, playlists, videos and your shared GR Music account.',url:'https://music.grstudios.shop/apps/music/downloads/gr-music-android-beta.apk',published:true},
 {id:'android-watch',title:'GR Music for Wear OS',platform:'wearos',version:'Beta',description:'The music player for your smartwatch. Tracks, albums and playlists.',url:'https://music.grstudios.shop/apps/music/downloads/gr-music-watch-beta.apk',published:true},
 {id:'apple-ios',title:'GR Music for iPhone',platform:'ios',version:'',description:'The iPhone app is coming soon.',url:'',published:true},
 {id:'apple-watch',title:'GR Music for Apple Watch',platform:'watchos',version:'',description:'The Apple Watch app is coming soon.',url:'',published:true},
];
export async function listAppReleases(db:any,manage=false){
 const stored=await db.collection('app_releases').get();
 const records=new Map<string,any>(defaultAppReleases.map(x=>[x.id,x]));
 stored.docs.forEach((d:any)=>records.set(d.id,{...records.get(d.id),...d.data(),id:d.id}));
 return [...records.values()].filter(x=>manage||x.published===true).map(x=>({id:x.id,title:x.title,platform:x.platform,version:x.version||'',description:x.description||'',url:x.url||'',published:x.published===true,status:['ios','watchos'].includes(x.platform)?'Coming Soon':'Beta'}));
}
export function validateAppRelease(input:any){
 const id=String(input.id||''),title=String(input.title||'').trim(),platform=String(input.platform||''),url=String(input.url||'').trim();
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!title||title.length>80||!['android','wearos','ios','watchos'].includes(platform))throw new Error('Enter a valid app name and platform.');
 if(url){const parsed=new URL(url);if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw new Error('Use a public HTTPS download or store link.');}
 if(url.length>2000||String(input.description||'').length>1000||String(input.version||'').length>40)throw new Error('The app details are too long.');
 return {id,title,platform,url,version:String(input.version||'').trim(),description:String(input.description||'').trim(),published:input.published===true};
}
