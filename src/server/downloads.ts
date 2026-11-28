import crypto from 'node:crypto';
export { CREDIT_PACKS, DOWNLOAD_CREDIT_COST } from '../shared/monetization';
import { CREDIT_PACKS, MONTHLY_DOWNLOADS } from '../shared/monetization';
const hash=(value:string)=>crypto.createHash('sha256').update(value).digest('hex');
export function downloadBuckets(uid:string,subscriptions:any,now=Date.now()){
 const date=new Date(now),fallbackStart=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1),fallbackEnd=Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1);
 const result:any[]=[];
 const add=(field:string,limit:number)=>{
  const plan=subscriptions[field];if(plan?.status!=='active')return;
  const end=plan.currentPeriodEnd?Date.parse(plan.currentPeriodEnd):fallbackEnd;
  if(!Number.isFinite(end)||end<=now)return;
  const start=plan.currentPeriodStart||new Date(fallbackStart).toISOString();
  result.push({id:hash(`${uid}:${field}:${plan.subscriptionId||field}:${start}`),plan:field,limit,expiresAt:end});
 };
 add('download',MONTHLY_DOWNLOADS.download);return result.sort((a,b)=>a.expiresAt-b.expiresAt);
}
export async function downloadSummary(db:any,uid:string,founder=false){
 const subscriptions=(await db.collection('user_subscriptions').doc(uid).get()).data()||{},wallet=(await db.collection('download_wallets').doc(uid).get()).data()||{};
 const buckets=downloadBuckets(uid,subscriptions);let includedUsed=0,includedLimit=0;
 for(const bucket of buckets){const usage=(await db.collection('download_usage').doc(bucket.id).get()).data()||{};includedLimit+=bucket.limit;includedUsed+=Math.min(bucket.limit,usage.count||0)}
 return {founder,includedLimit:founder?null:includedLimit,includedUsed,includedRemaining:founder?null:Math.max(0,includedLimit-includedUsed),creditBalance:wallet.balance||0,creditCustomer:(wallet.totalPurchasedCredits||0)>0,trackCost:160,videoDownloadsAllowed:false};
}
export async function fulfillCreditPurchase(db:any,session:any){
 if(session.mode!=='payment'||session.metadata?.application!=='gr-music'||session.metadata?.purchaseType!=='download_credits'||session.payment_status!=='paid')return false;
 const uid=session.metadata?.userId,pack=CREDIT_PACKS[session.metadata?.creditPack];
 if(!uid||!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)||!pack||session.currency!=='usd'||session.amount_subtotal!==pack.amount)throw new Error('Credit purchase metadata or amount is invalid.');
 const receipt=db.collection('credit_purchases').doc(session.id),wallet=db.collection('download_wallets').doc(uid);
 return db.runTransaction(async(tx:any)=>{
  const previous=await tx.get(receipt),balance=(await tx.get(wallet)).data()||{};if(previous.exists)return false;
  tx.set(wallet,{balance:(balance.balance||0)+pack.credits,totalPurchasedCredits:(balance.totalPurchasedCredits||0)+pack.credits,updatedAt:Date.now()},{merge:true});
  tx.set(receipt,{uid,credits:pack.credits,amount:pack.amount,currency:'usd',checkoutSessionId:session.id,createdAt:Date.now()});return true;
 });
}
export async function consumeDownload(db:any,uid:string,founder:boolean,name:string,id:string,requestId:string,useCredits:boolean){
 if(name!=='artist_catalog')throw Object.assign(new Error('Only audio tracks can be downloaded. Video downloads are not available.'),{status:403});
 if(!/^[a-zA-Z0-9_-]{8,128}$/.test(requestId))throw Object.assign(new Error('Invalid download request.'),{status:400});
 const ticket=db.collection('download_tickets').doc(hash(`${uid}:${requestId}`)),wallet=db.collection('download_wallets').doc(uid);
 return db.runTransaction(async(tx:any)=>{
  const previous=await tx.get(ticket),subscriptions=(await tx.get(db.collection('user_subscriptions').doc(uid))).data()||{},balance=(await tx.get(wallet)).data()||{};
  if(previous.exists){const value=previous.data();if(value.collection!==name||value.recordId!==id||Date.now()-value.createdAt>10*60*1000)throw Object.assign(new Error('This download request has expired. Start a new download.'),{status:409});return value;}
  const buckets=downloadBuckets(uid,subscriptions),usage=await Promise.all(buckets.map(b=>tx.get(db.collection('download_usage').doc(b.id))));
  const available=buckets.findIndex((bucket,index)=>(usage[index].data()?.count||0)<bucket.limit);
  let funding='founder',creditsSpent=0;
  if(!founder&&available>=0){
   funding='included';const bucket=buckets[available],count=usage[available].data()?.count||0;
   tx.set(db.collection('download_usage').doc(bucket.id),{uid,plan:bucket.plan,count:count+1,limit:bucket.limit,expiresAt:bucket.expiresAt,updatedAt:Date.now()},{merge:true});
  }else if(!founder){
   const cost=160;
   if(!useCredits)throw Object.assign(new Error(`No included downloads remain. This download costs ${cost} credits.`),{status:402,code:'credits_required'});
   if((balance.balance||0)<cost)throw Object.assign(new Error(`Not enough credits. This download costs ${cost} credits.`),{status:402,code:'insufficient_credits'});
   funding='credits';creditsSpent=cost;tx.set(wallet,{balance:balance.balance-cost,updatedAt:Date.now()},{merge:true});
  }
  const value={uid,collection:name,recordId:id,requestId,funding,creditsSpent,createdAt:Date.now()};tx.set(ticket,value);return value;
 });
}
