import express from 'express';
import crypto from 'node:crypto';
const lifetime=10*60*1000;
const hash=(value:string)=>crypto.createHash('sha256').update(value).digest('hex');
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function normalizeWatchCode(value:unknown){return String(value||'').toUpperCase().replace(/[ -]/g,'');}
function fault(status:number,message:string){return Object.assign(new Error(message),{status});}
async function throttle(db:any,key:string,maximum:number){
 const ref=db.collection('watch_pairing_limits').doc(hash(key)),now=Date.now();
 await db.runTransaction(async(tx:any)=>{const data=(await tx.get(ref)).data()||{};const fresh=now-(data.startedAt||0)>=lifetime,count=fresh?0:(data.count||0);if(count>=maximum)throw fault(429,'Too many pairing attempts. Try again in ten minutes.');tx.set(ref,{count:count+1,startedAt:fresh?now:data.startedAt});});
}
export async function approveWatchPairing(db:any,uid:string,input:unknown){
 await throttle(db,'approve:'+uid,12);const code=normalizeWatchCode(input);if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code))throw fault(400,'Enter the eight-character code shown on your watch.');
 const codeRef=db.collection('watch_pairing_codes').doc(hash(code));
 await db.runTransaction(async(tx:any)=>{const lookup=(await tx.get(codeRef)).data();if(!lookup)throw fault(404,'This watch code is invalid or expired.');const ref=db.collection('watch_pairings').doc(lookup.sessionId),data=(await tx.get(ref)).data();if(!data||data.expiresAt<=Date.now())throw fault(410,'This watch code expired. Request a new code on the watch.');if(data.state!=='pending')throw fault(409,'This watch code has already been used.');tx.update(ref,{state:'approved',approvedUid:uid,approvedAt:Date.now()});});
}
export function createWatchPairingRouter(db:any,auth:any){
 const router=express.Router();router.use(express.json({limit:'4kb'}));router.use((_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
 const safe=(fn:(req:any,res:any)=>any)=>(req:any,res:any,next:any)=>Promise.resolve(fn(req,res)).catch(next);
 router.post('/start',safe(async(req,res)=>{
  const forwarded=String(req.headers['x-forwarded-for']||req.ip||'unknown').split(',').map(s=>s.trim());await throttle(db,'start:'+forwarded[Math.max(0,forwarded.length-2)],30);
  const sessionId=crypto.randomUUID(),deviceSecret=crypto.randomBytes(32).toString('base64url'),code=Array.from({length:8},()=>alphabet[crypto.randomInt(alphabet.length)]).join(''),expiresAt=Date.now()+lifetime;
  const codeRef=db.collection('watch_pairing_codes').doc(hash(code)),ref=db.collection('watch_pairings').doc(sessionId);
  await db.runTransaction(async(tx:any)=>{if((await tx.get(codeRef)).exists)throw fault(503,'Please request a fresh watch code.');tx.create(ref,{secretHash:hash(deviceSecret),state:'pending',expiresAt,createdAt:Date.now()});tx.create(codeRef,{sessionId,expiresAt});});
  res.json({sessionId,deviceSecret,userCode:code.slice(0,4)+'-'+code.slice(4),verificationUri:'https://music.grstudios.shop/watch',expiresAt,interval:5});
 }));
 async function session(req:any){const id=String(req.body.sessionId||''),secret=String(req.body.deviceSecret||'');if(!/^[a-f0-9-]{36}$/.test(id)||!(/^[A-Za-z0-9_-]{43}$/.test(secret)))throw fault(403,'Invalid watch pairing session.');const ref=db.collection('watch_pairings').doc(id),data=(await ref.get()).data();if(!data||data.secretHash!==hash(secret))throw fault(403,'Invalid watch pairing session.');if(data.expiresAt<=Date.now())throw fault(410,'Pairing expired. Request a new code.');return{ref,data,secretHash:hash(secret)};}
 router.post('/poll',safe(async(req,res)=>{
  const{ref,data,secretHash}=await session(req);if(data.state==='consumed'||data.state==='cancelled')throw fault(410,'This pairing session is closed.');
  if(data.state==='pending')return res.status(202).json({status:'pending',expiresAt:data.expiresAt,interval:5});
  if(data.state!=='approved'||!data.approvedUid)throw fault(409,'Pairing is unavailable.');
  const customToken=await auth.createCustomToken(data.approvedUid);
  await db.runTransaction(async(tx:any)=>{const current=(await tx.get(ref)).data();if(!current||current.secretHash!==secretHash||current.expiresAt<=Date.now()||current.state!=='approved'||current.approvedUid!==data.approvedUid)throw fault(410,'This pairing session is closed.');tx.update(ref,{state:'consumed',consumedAt:Date.now()});});
  res.json({status:'approved',customToken});
 }));
 router.post('/cancel',safe(async(req,res)=>{const{ref,secretHash}=await session(req);await db.runTransaction(async(tx:any)=>{const data=(await tx.get(ref)).data();if(data?.secretHash===secretHash&&['pending','approved'].includes(data.state))tx.update(ref,{state:'cancelled'});});res.json({status:'cancelled'});}));
 router.use((error:any,_req:any,res:any,_next:any)=>{if(!error.status)console.error('Watch pairing failed:',error.code||error.message);res.status(error.status||503).json({error:error.status?error.message:'Watch pairing is temporarily unavailable. Please retry.'});});return router;
}
