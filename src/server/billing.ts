import { FieldValue } from 'firebase-admin/firestore';
export const PLAN_FIELDS = { download:'download', artist_pro:'artistPro', artist_vip:'artistVip' } as const;
export function billingAccess(data:any){
 const vip=data.artistVip?.status==='active',pro=data.artistPro?.status==='active';
 return {vip,artist:vip||pro,paid:vip||pro||data.download?.status==='active',tier:vip?'artist_vip':pro?'artist_pro':data.download?.status==='active'?'pro':'free'};
}
export async function applyBillingSubscription(db:any,subscription:any,deleted=false,eventCreated=Math.floor(Date.now()/1000)){
 const uid=subscription.metadata?.userId,priceId=subscription.items?.data?.[0]?.price?.id;
 const knownPrice=priceId&&[process.env.STRIPE_ARTIST_VIP_PRICE_ID,process.env.STRIPE_ARTIST_PRO_PRICE_ID,process.env.STRIPE_MUSIC_DOWNLOAD_PRICE_ID].includes(priceId);
 const type=(priceId&&priceId===process.env.STRIPE_ARTIST_VIP_PRICE_ID?'artist_vip':priceId&&priceId===process.env.STRIPE_ARTIST_PRO_PRICE_ID?'artist_pro':priceId&&priceId===process.env.STRIPE_MUSIC_DOWNLOAD_PRICE_ID?'download':subscription.metadata?.application==='gr-music'?subscription.metadata?.subscriptionType:undefined) as keyof typeof PLAN_FIELDS;
 const targets:Array<{ref:any,field:string}>=[];
 if(uid && /^[a-zA-Z0-9_-]{1,128}$/.test(uid) && PLAN_FIELDS[type])targets.push({ref:db.collection('user_subscriptions').doc(uid),field:PLAN_FIELDS[type]});
 else for(const field of Object.values(PLAN_FIELDS)){
  const records=await db.collection('user_subscriptions').where(`${field}.subscriptionId`,'==',subscription.id).get();
  records.docs.forEach((record:any)=>targets.push({ref:record.ref,field}));
 }
 for(const target of targets){
  await db.runTransaction(async(tx:any)=>{
   const snapshot=await tx.get(target.ref),data=snapshot.data()||{};
   const old=data[target.field];
   if(old?.lastEventCreated>eventCreated)return;
   if(deleted&&old?.subscriptionId&&old.subscriptionId!==subscription.id)return;
   if(old?.subscriptionId===subscription.id&&old?.status==='canceled'&&!deleted&&subscription.status!=='canceled')return;
   for(const field of Object.values(PLAN_FIELDS)){if(field!==target.field&&data[field]?.subscriptionId===subscription.id)data[field]={...data[field],status:'replaced'};}
   const state=deleted?'canceled':['active','trialing'].includes(subscription.status)?'active':subscription.status;
   data[target.field]={lastEventCreated:eventCreated,status:state,subscriptionId:subscription.id,customerId:typeof subscription.customer==='string'?subscription.customer:subscription.customer?.id||'',priceId:subscription.items?.data?.[0]?.price?.id||'',currentPeriodStart:new Date((subscription.current_period_start||subscription.items?.data?.[0]?.current_period_start||Math.floor(Date.now()/1000))*1000).toISOString(),currentPeriodEnd:new Date((subscription.current_period_end||subscription.items?.data?.[0]?.current_period_end||Math.floor(Date.now()/1000))*1000).toISOString(),updatedAt:new Date().toISOString()};
   const access=billingAccess(data),founder=target.ref.id==='To3u7iFmjIQ0adPbSrOqHGLDcor1';
   tx.set(target.ref,data,{merge:true});
   tx.set(db.collection('users').doc(target.ref.id),{isArtistPro:access.artist,isArtistVip:access.vip,isPaidSubscriber:access.paid,subscriptionTier:founder?'founder':access.tier},{merge:true});
   tx.set(db.collection('public_profiles').doc(target.ref.id),{badge:founder?'founder':access.vip?'artist_vip':access.artist?'artist':'',updatedAt:FieldValue.serverTimestamp()},{merge:true});
  });
 }
}
