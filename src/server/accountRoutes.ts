import { isVideoRecord } from '../lib/catalogUtils';
import { listAppReleases, validateAppRelease } from './appReleases';
import { approveWatchPairing } from './watchPairing';
import { downloadSummary, consumeDownload } from './downloads';
import { billingAccess } from './billing';
import { getMessaging } from 'firebase-admin/messaging';
import express from 'express';
import crypto from 'node:crypto';
import { PutObjectCommand, HeadObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { FieldValue } from 'firebase-admin/firestore';
const FOUNDER_EMAIL = 'batmanbeyond349@gmail.com';
const kinds = ['artist_catalog', 'albums', 'playlists', 'movies', 'reels'];
export function createAccountRouter(db: any, auth: any, getS3: () => any, media: Record<string, { bucket: string; base: string }>) {
  const router = express.Router();
  const safe = (fn:(req:any,res:any,next:any)=>any) => (req:any,res:any,next:any) => Promise.resolve(fn(req,res,next)).catch(next);
  router.get('/apps',safe(async(_req,res)=>{res.setHeader('Cache-Control','no-store');res.json({apps:await listAppReleases(db)});}));
  router.use(async (req, res, next) => {
    try {
      const bearer = req.headers.authorization;
      if (!bearer?.startsWith('Bearer ')) return res.status(401).json({ error: 'Sign in required.' });
      const identity = await auth.verifyIdToken(bearer.slice(7), true);
      const subscriptions = (await db.collection('user_subscriptions').doc(identity.uid).get()).data() || {};
      res.locals.account = { uid: identity.uid, email: identity.email, founder: identity.email_verified === true && identity.email?.toLowerCase() === FOUNDER_EMAIL,
        artist: billingAccess(subscriptions).artist, vip: billingAccess(subscriptions).vip, paid: billingAccess(subscriptions).paid };
      next();
    } catch { res.status(401).json({ error: 'Sign in again to continue.' }); }
  });
  router.get('/apps/manage',safe(async(_req,res)=>{
    if(!res.locals.account.founder)return res.status(403).json({error:'Founder access required.'});
    res.setHeader('Cache-Control','no-store');res.json({apps:await listAppReleases(db,true)});
  }));
  router.post('/apps',safe(async(req,res)=>{
    if(!res.locals.account.founder)return res.status(403).json({error:'Founder access required.'});
    let record;try{record=validateAppRelease(req.body)}catch(error){return res.status(400).json({error:(error as Error).message})}
    await db.collection('app_releases').doc(record.id).set({...record,updatedAt:new Date().toISOString(),updatedBy:res.locals.account.uid},{merge:true});
    res.json({success:true,apps:await listAppReleases(db,true)});
  }));
  async function notify(uid: string, type: string, actor: string, message: string, route: string) {
    if (!uid) return;
    const preferences = (await db.collection('users').doc(uid).collection('preferences').doc('account').get()).data() || {};
    if ((['like','follow'].includes(type) && preferences.socialNotifications === false) || (type === 'release' && preferences.releaseNotifications === false)) return;
    const ref = db.collection('notifications').doc();
    await ref.set({ id: ref.id, recipientUid: uid, toUserId: uid, actorUid: actor, fromUserId: actor, eventType: type, type,
      message, destinationRoute: route, timestamp: FieldValue.serverTimestamp(), isRead: false, read: false });
    if (preferences.pushNotifications !== false) {
      try {
        const devices = await db.collection('users').doc(uid).collection('devices').get();
        const tokens = devices.docs.map((d:any) => d.data().token).filter(Boolean).slice(0,500);
        if (tokens.length) await getMessaging().sendEachForMulticast({ tokens, data:{title:'GR Studios Music',body:message,route,recipientUid:uid,eventType:type},android:{priority:'high'} });
      } catch (e) { console.warn('Push delivery unavailable; notification remains in the inbox.'); }
    }
  }
  async function limits(account: any) {
    return { storageBytes: null, fileBytes: account.founder ? null : 500 * 1024 * 1024,
      trackLimit: account.founder || account.vip ? null : account.artist ? 150 : 20,
      videoLimit: account.founder || account.vip ? null : account.artist ? 150 : 20 };
  }
  router.post('/profile', safe(async(req:any,res:any)=>{
    const uid=res.locals.account.uid;
    const displayName=String(req.body.displayName||'').trim();
    const handle=String(req.body.username||'').trim().replace(/^@+/, '');
    const slug=String(req.body.profileSlug||handle).trim().toLowerCase();
    if(!displayName||displayName.length>80||!/^[a-zA-Z0-9_.-]{3,40}$/.test(handle)||!/^[a-z0-9][a-z0-9_.-]{2,59}$/.test(slug))return res.status(400).json({error:'Enter a name and a 3–40 character tag. Profile URLs use 3–60 letters, numbers, dots, dashes or underscores.'});
    const own=db.collection('users').doc(uid),publicRef=db.collection('public_profiles').doc(uid);
    const claims=[db.collection('profile_urls').doc('tag-'+handle.toLowerCase()),db.collection('profile_urls').doc('url-'+slug)];
    try {
      await db.runTransaction(async(tx:any)=>{
        const current=(await tx.get(own)).data()||{};
        const claimed=await Promise.all(claims.map(ref=>tx.get(ref)));
        const profiles=await tx.get(db.collection('public_profiles'));
        const conflict=profiles.docs.some((d:any)=>d.id!==uid && (String(d.data().username||'').replace(/^@+/,'').toLowerCase()===handle.toLowerCase() || String(d.data().profileSlug||'').toLowerCase()===slug));
        if(claimed.some(x=>x.exists&&x.data().uid!==uid)||conflict)throw new Error('That tag or profile URL is already in use.');
        const previous=[current.username&&'tag-'+String(current.username).replace(/^@+/,'').toLowerCase(),current.profileSlug&&'url-'+current.profileSlug].filter(Boolean);
        const oldClaims=await Promise.all(previous.map(key=>tx.get(db.collection('profile_urls').doc(key))));
        oldClaims.forEach((claim:any)=>{if(claim.exists&&claim.data().uid===uid&&!claims.some(ref=>ref.id===claim.id))tx.delete(claim.ref)});
        const update={displayName,username:'@'+handle,profileSlug:slug,updatedAt:new Date().toISOString()};
        claims.forEach(ref=>tx.set(ref,{uid}));tx.set(own,update,{merge:true});tx.set(publicRef,{uid,...update},{merge:true});
      });
    } catch(error){return res.status(409).json({error:(error as Error).message})}
    await auth.updateUser(uid,{displayName});
    res.json({displayName,username:'@'+handle,profileSlug:slug});
  }));
  router.post('/images', safe(async(req,res)=>{
    const a=res.locals.account,purpose=String(req.body.purpose||'');
    if(!['profile','banner','post','support'].includes(purpose))return res.status(400).json({error:'Invalid image purpose.'});
    const mime=String(req.body.mimeType||'image/jpeg');
    if(!['image/jpeg','image/png','image/webp','image/gif'].includes(mime)||typeof req.body.dataBase64!=='string'||req.body.dataBase64.length>14*1024*1024)return res.status(400).json({error:'Choose an image smaller than 10 MB.'});
    const bytes=Buffer.from(req.body.dataBase64,'base64');if(bytes.length<50||bytes.length>10*1024*1024)return res.status(400).json({error:'Choose a valid image smaller than 10 MB.'});
    const s3=getS3();if(!s3)return res.status(503).json({error:'Image storage is unavailable.'});
    const id=crypto.randomUUID(),key=`${purpose==='support'?'private-support':'users'}/${a.uid}/${id}`;
    await s3.send(new PutObjectCommand({Bucket:purpose==='support'?(media.support?.bucket||'grstudios-music-support'):media.artwork.bucket,Key:key,Body:bytes,ContentType:mime}));
    if(purpose==='support'){
      await db.collection('support_attachments').doc(id).set({ownerUid:a.uid,bucket:media.support?.bucket||'grstudios-music-support',key,createdAt:FieldValue.serverTimestamp()});
      return res.json({publicUrl:`music-attachment:${id}`});
    }
    res.json({publicUrl:`${media.artwork.base.replace(/\/$/,'')}/${key}`});
  }));
  router.get('/attachments/:id',safe(async(req,res)=>{
    const a=res.locals.account,attachment=(await db.collection('support_attachments').doc(req.params.id).get()).data();
    if(!attachment||(!a.founder&&attachment.ownerUid!==a.uid))return res.status(403).json({error:'This attachment is private.'});
    const url=await getSignedUrl(getS3(),new GetObjectCommand({Bucket:attachment.bucket,Key:attachment.key}),{expiresIn:300});res.json({url});
  }));
  router.post('/watch-pairing',safe(async(req,res)=>{await approveWatchPairing(db,res.locals.account.uid,req.body.code);res.setHeader('Cache-Control','no-store');res.json({success:true});}));
  router.post('/conversations', safe(async(req,res)=>{
    const a=res.locals.account,target=String(req.body.targetUid||'');
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(target)||target===a.uid)return res.status(400).json({error:'Choose another member.'});
    const recipient=await db.collection('users').doc(target).get();
    if(!recipient.exists)return res.status(404).json({error:'Member not found.'});
    const own=(await db.collection('users').doc(a.uid).get()).data()||{};
    const id=[a.uid,target].sort().join('_'),ref=db.collection('direct_conversations').doc(id);
    await db.runTransaction(async(tx:any)=>{
      if(!(await tx.get(ref)).exists)tx.set(ref,{participants:[a.uid,target],participantNames:{[a.uid]:own.displayName||'Member',[target]:recipient.data().displayName||'Member'},lastMessage:'',lastSenderUid:'',createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
    });
    res.json({conversationId:id});
  }));
  router.post('/messages', safe(async (req,res) => {
    const a=res.locals.account,id=String(req.body.conversationId||''),content=String(req.body.content||'').trim();
    if(!/^[a-zA-Z0-9_-]{1,256}$/.test(id)||!content||content.length>2000)return res.status(400).json({error:'Enter a message up to 2000 characters.'});
    const ref=db.collection('direct_conversations').doc(id),chat=await ref.get();
    if(!chat.exists||!chat.data().participants.includes(a.uid))return res.status(403).json({error:'This conversation is private.'});
    const profile=(await db.collection('users').doc(a.uid).get()).data()||{};
    const batch=db.batch();batch.set(ref.collection('messages').doc(),{senderUid:a.uid,senderName:profile.displayName||'Member',content,createdAt:FieldValue.serverTimestamp()});
    batch.update(ref,{lastMessage:content,lastSenderUid:a.uid,updatedAt:FieldValue.serverTimestamp()});await batch.commit();
    const recipient=chat.data().participants.find((uid:string)=>uid!==a.uid);await notify(recipient,'message',a.uid,'You have a new direct message.','/messages');res.json({success:true});
  }));
  router.post('/devices', safe(async (req,res) => {
    const token=String(req.body.token||''); if(token.length<10||token.length>4096)return res.status(400).json({error:'Invalid notification token.'});
    const id=crypto.createHash('sha256').update(token).digest('hex');
    await db.collection('users').doc(res.locals.account.uid).collection('devices').doc(id).set({token,updatedAt:FieldValue.serverTimestamp()});res.json({success:true});
  }));
  router.get('/account', safe(async (_req, res) => {
    const a = res.locals.account;
    const usage = (await db.collection('storage_usage').doc(a.uid).get()).data() || {};
    const tracks = await db.collection('artist_catalog').where('ownerUid','==',a.uid).get(), videos = await db.collection('movies').where('ownerUid','==',a.uid).get();
    res.json({ ...a, ...await limits(a), tracksUsed: tracks.size, videosUsed: videos.docs.filter((doc:any)=>doc.data().contentType!=='reel'&&doc.data().type!=='reel').length, usedBytes: usage.usedBytes || 0, reservedBytes: usage.reservedBytes || 0 });
  }));
  router.post('/uploads/reserve', safe(async (req, res) => {
    const a = res.locals.account;
    const { kind, size, mimeType } = req.body;
    if (!['audio','video','reel','artwork'].includes(kind) || !Number.isSafeInteger(size) || size <= 0 || typeof mimeType !== 'string' || !mimeType.startsWith(kind === 'artwork' ? 'image/' : kind === 'reel' ? 'video/' : kind + '/')) return res.status(400).json({ error: 'Choose a valid media file.' });
    const quota = await limits(a);
    if ((kind === 'artwork' && size > 10 * 1024 * 1024) || (quota.fileBytes && size > quota.fileBytes)) return res.status(413).json({ error: 'This file exceeds the plan file-size limit. Audio and video use the same limit.' });
    const s3 = getS3(); if (!s3) return res.status(503).json({ error: 'Media storage is unavailable.' });
    const id = crypto.randomUUID(), target = (kind === 'video' || kind === 'reel') ? media.video : kind === 'artwork' ? media.artwork : media.audio;
    const safeName = String(req.body.filename || 'media').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
    const key = `users/${a.uid}/${id}/${safeName}`;
    const ref = db.collection('upload_reservations').doc(id), usage = db.collection('storage_usage').doc(a.uid);
    const collectionName = kind === 'reel' ? 'reels' : kind === 'video' ? 'movies' : 'artist_catalog';
    const replacingId = typeof req.body.recordId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(req.body.recordId) ? req.body.recordId : null;
    try {
      await db.runTransaction(async (tx: any) => {
        const current = (await tx.get(usage)).data() || {};
        const existing = replacingId ? await tx.get(db.collection(collectionName).doc(replacingId)) : null;
        if (existing?.exists && (existing.data().ownerUid || existing.data().userId || existing.data().artistId) !== a.uid) throw new Error('This record belongs to another user.');
        const consumesSlot = kind !== 'artwork' && kind !== 'reel' && !existing?.exists;
        const slotField = kind === 'video' ? 'reservedVideos' : 'reservedTracks';
        const count = kind === 'artwork' ? 0 : (await tx.get(db.collection(collectionName).where('ownerUid','==',a.uid))).docs.filter((doc:any)=>doc.data().contentType!=='reel'&&doc.data().type!=='reel').length;
        const limit = kind === 'video' ? quota.videoLimit : quota.trackLimit;
        if (consumesSlot && limit != null && count + (current[slotField] || 0) >= limit) throw new Error(`Upload limit reached: ${limit} ${kind === 'video' ? 'videos' : 'tracks'}.`);
        tx.set(usage, { reservedBytes: (current.reservedBytes || 0) + size, ...(consumesSlot ? {[slotField]: (current[slotField] || 0) + 1} : {}) }, { merge: true });
        tx.set(ref, { uid: a.uid, size, mimeType, kind, bucket: target.bucket, key, url: `${target.base.replace(/\/$/, '')}/${key}`, state: 'reserved', createdAt: Date.now(), consumesSlot, slotField, recordId: replacingId });
      });
      const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: target.bucket, Key: key, ContentType: mimeType, ContentLength: size }), { expiresIn: 900 });
      res.json({ uploadId: id, url, publicUrl: `${target.base.replace(/\/$/, '')}/${key}` });
    } catch (e: any) { res.status(409).json({ error: e.message }); }
  }));
  router.post('/uploads/cancel', safe(async(req,res)=>{
    const a=res.locals.account,id=String(req.body.uploadId||'');
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))return res.status(400).json({error:'Invalid upload.'});
    const ref=db.collection('upload_reservations').doc(id),value=(await ref.get()).data();
    if(!value||value.uid!==a.uid)return res.status(403).json({error:'This upload belongs to another account.'});
    if(value.state==='reserved'){
      await getS3().send(new DeleteObjectCommand({Bucket:value.bucket,Key:value.key}));
      await db.runTransaction(async(tx:any)=>{
        const reservation=await tx.get(ref),usageRef=db.collection('storage_usage').doc(a.uid),usage=(await tx.get(usageRef)).data()||{};
        if(reservation.data()?.state!=='reserved')return;
        usage.reservedBytes=Math.max(0,(usage.reservedBytes||0)-value.size);
        if(value.consumesSlot)usage[value.slotField]=Math.max(0,(usage[value.slotField]||0)-1);
        tx.set(usageRef,usage,{merge:true});tx.update(ref,{state:'cancelled'});
      });
    }
    res.json({success:true});
  }));
  router.post('/records', safe(async (req, res) => {
    const a = res.locals.account;
    const { collection: name, record, uploadId, coverUploadId } = req.body;
    if (!a.founder && !a.artist && ['albums','playlists'].includes(name)) return res.status(403).json({error:'Artist Pro unlocks album and playlist studio tools.'});
    if (!kinds.includes(name) || !record || typeof record.title !== 'string' || !record.title.trim() || record.title.length > 200) return res.status(400).json({ error: 'Choose a section and enter a title.' });
    const id = String(record.id || crypto.randomUUID());
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return res.status(400).json({ error: 'Invalid record ID.' });
    const ref = db.collection(name).doc(id), previous = await ref.get();
    if (previous.exists && (previous.data().ownerUid || previous.data().userId || previous.data().artistId) !== a.uid) return res.status(403).json({ error: 'This record belongs to another user.' });
    if (!previous.exists && ['artist_catalog','movies','reels'].includes(name) && !uploadId) return res.status(400).json({error:'Upload the media file first.'});
    let uploaded: any = null;
    if (uploadId) {
      uploaded = (await db.collection('upload_reservations').doc(uploadId).get()).data();
      if (!uploaded || uploaded.uid !== a.uid || (name === 'reels' ? uploaded.kind !== 'reel' : name === 'movies' ? uploaded.kind !== 'video' : uploaded.kind !== 'audio')) return res.status(403).json({ error: 'The uploaded file does not belong to this record.' });
      if (uploaded.state === 'committed' && (uploaded.collection !== name || uploaded.recordId !== id)) return res.status(409).json({error:'This upload is already attached to another record.'});
      if (uploaded.state === 'reserved' && uploaded.recordId && uploaded.recordId !== id) return res.status(409).json({error:'This upload is reserved for a different record.'});
      const head = await getS3().send(new HeadObjectCommand({ Bucket: uploaded.bucket, Key: uploaded.key }));
      if (head.ContentLength !== uploaded.size) return res.status(400).json({ error: 'Upload is incomplete. Retry the file upload.' });
    }
    let cover: any = null;
    if (coverUploadId) {
      cover = (await db.collection('upload_reservations').doc(coverUploadId).get()).data();
      if (!cover || cover.uid !== a.uid || cover.kind !== 'artwork' || cover.state !== 'reserved') return res.status(403).json({error:'Invalid cover upload.'});
      const head = await getS3().send(new HeadObjectCommand({Bucket:cover.bucket,Key:cover.key}));
      if (head.ContentLength !== cover.size) return res.status(400).json({error:'Cover upload is incomplete.'});
    }
    const profile = (await db.collection('users').doc(a.uid).get()).data() || {};
    const data: any = { id, ownerUid: a.uid, userId: a.uid, artistId: a.uid, title: record.title.trim(), songTitle: record.title.trim(), name: record.title.trim(),
      description: String(record.description || '').slice(0,5000), genre: String(record.genre || ''), published: record.published === true, isPublic: record.published === true,
      artist: profile.displayName || 'Member', artistName: profile.displayName || 'Member', updatedAt: new Date().toISOString(), releaseDate: record.releaseDate || previous.data()?.releaseDate || new Date().toISOString().slice(0,10) };
    if (!previous.exists) data.createdAt = data.updatedAt;
    if (name === 'movies' || name === 'reels') {
      data.contentType = name === 'reels' ? 'reel' : 'video';
      data.mediaType = 'video'; data.videoUrl = uploaded?.url || previous.data()?.videoUrl || '';
      data.publicationStatus = data.published ? 'published' : 'draft';
      data.posterUrl = String(cover?.url || record.coverArtwork || previous.data()?.posterUrl || ''); data.coverArtwork = data.posterUrl;
    } else if (name === 'artist_catalog') {
      data.mediaType = 'audio'; data.audioUrl = uploaded?.url || previous.data()?.audioUrl || '';
      data.releaseType = 'Single'; data.album = String(record.album ?? previous.data()?.album ?? ''); data.coverArtwork = String(cover?.url || record.coverArtwork || previous.data()?.coverArtwork || previous.data()?.imageUrl || '');
      data.musicStyle = data.genre; data.lyricsStatus = 'Pending'; data.displayOrder = previous.data()?.displayOrder || 0;
    } else {
      data.releaseType = name === 'albums' ? 'Album' : 'Playlist';
      const selectedIds = record.trackIds || record.tracks?.map((t:any) => t.id) || [];
      const ids: string[] = Array.isArray(selectedIds) ? [...new Set<string>(selectedIds)].slice(0,150) : [];
      const tracks = await Promise.all(ids.map(trackId => db.collection('artist_catalog').doc(trackId).get()));
      if (tracks.some(t => !t.exists || (t.data().ownerUid || t.data().userId || t.data().artistId) !== a.uid)) return res.status(403).json({ error: 'Choose tracks from your own catalog.' });
      data.trackIds = ids; data.tracks = tracks.map((t,i) => ({ ...t.data(), id: t.id, title: t.data().songTitle, trackNumber: i + 1 }));
      data.imageUrl = String(cover?.url || record.coverArtwork || previous.data()?.coverArtwork || previous.data()?.imageUrl || ''); data.coverArtwork = data.imageUrl;
    }
    if (uploaded) { data.uploadId = uploadId; data.storageBucket = uploaded.bucket; data.storageKey = uploaded.key; }
    const relatedRefs = name === 'artist_catalog' ? (await Promise.all(['albums','playlists'].map(section => db.collection(section).where('trackIds','array-contains',id).get())))
      .flatMap(snapshot => snapshot.docs).filter((doc:any) => (doc.data().ownerUid || doc.data().userId || doc.data().artistId) === a.uid).map((doc:any) => doc.ref) : [];

    await db.runTransaction(async (tx: any) => {
      const latest = await tx.get(ref);
      if (latest.exists && (latest.data().ownerUid || latest.data().userId || latest.data().artistId) !== a.uid) throw new Error('This record belongs to another user.');
      if (!latest.exists && ['artist_catalog','movies'].includes(name) && !a.founder && !a.vip) {
        const currentRecords = await tx.get(db.collection(name).where('ownerUid','==',a.uid));
        if (currentRecords.docs.filter((doc:any)=>doc.data().contentType!=='reel'&&doc.data().type!=='reel').length >= (a.artist ? 150 : 20)) throw new Error('Your current upload allowance is full.');
      }
      const pending = [{id:uploadId,value:uploaded},{id:coverUploadId,value:cover}].filter(item=>item.id && item.value?.state === 'reserved');
      const usageRef = db.collection('storage_usage').doc(a.uid);
      const current = pending.length ? (await tx.get(usageRef)).data() || {} : {};
      const reservations = await Promise.all(pending.map(item=>tx.get(db.collection('upload_reservations').doc(item.id))));
      const related = await Promise.all(relatedRefs.map((ref:any) => tx.get(ref)));
      for (let index=0; index<reservations.length; index++) {
        const reservation=reservations[index], value=reservation.data();
        if(value?.state !== 'reserved')throw new Error('This upload has already been used.');
        current.usedBytes=(current.usedBytes||0)+value.size;
        current.reservedBytes=Math.max(0,(current.reservedBytes||0)-value.size);
        if(value.consumesSlot)current[value.slotField]=Math.max(0,(current[value.slotField]||0)-1);
        tx.update(reservation.ref,{state:'committed',collection:name,recordId:id});
      }
      if(pending.length)tx.set(usageRef,current,{merge:true});
      tx.set(ref, data, { merge: true });
      for (const item of related) {
        const current=item.data();
        if (!current || (current.ownerUid || current.userId || current.artistId) !== a.uid || !current.trackIds?.includes(id)) continue;
        const tracks=(current.tracks || []).map((track:any,index:number) => track.id === id ? {...track,...previous.data(),...data,trackNumber:track.trackNumber || index+1} : track);
        tx.update(item.ref,{tracks,updatedAt:data.updatedAt});
      }

    });
    await notify(a.uid, 'upload', a.uid, `${data.title} ${previous.exists ? 'updated' : 'uploaded'}.`, `/profile/${a.uid}`);
    if (data.published && (!previous.exists || previous.data().published !== true)) {
      const followers = await db.collection('follows').where('targetUid','==',a.uid).get();
      await Promise.all(followers.docs.map((f: any) => notify(f.data().actorUid,'release',a.uid,`${data.artistName} published ${data.title}.`, name === 'movies' ? `/video/${id}` : `/profile/${a.uid}`)));
    }
    res.json({ success: true, record: data });
  }));
  router.post('/records/delete',safe(async(req,res)=>{
    const a=res.locals.account,name=String(req.body.collection||''),id=String(req.body.id||'');
    if(!kinds.includes(name)||!/^[a-zA-Z0-9_-]{1,128}$/.test(id)||req.body.confirmed!==true)return res.status(400).json({error:'Confirm the item you want to delete.'});
    const ref=db.collection(name).doc(id),snapshot=await ref.get(),record=snapshot.data();
    if(!record)return res.status(404).json({error:'This item has already been removed.'});
    if((record.ownerUid||record.userId||record.artistId)!==a.uid)return res.status(403).json({error:'You can delete only your own items.'});
    const reservations=(await db.collection('upload_reservations').where('uid','==',a.uid).get()).docs.filter((doc:any)=>{const item=doc.data();return item.collection===name&&item.recordId===id&&item.state==='committed'});
    const objects=new Map<string,{bucket:string;key:string}>();
    for(const source of [...reservations.map((doc:any)=>doc.data()),{bucket:record.storageBucket,key:record.storageKey}]){
      if(Object.values(media).some(value=>value.bucket===source.bucket)&&typeof source.key==='string'&&source.key.startsWith(`users/${a.uid}/`))objects.set(source.bucket+':'+source.key,{bucket:source.bucket,key:source.key});
    }
    if(objects.size&&!getS3())return res.status(503).json({error:'Storage is temporarily unavailable. Please retry deletion.'});
    for(const object of objects.values())await getS3().send(new DeleteObjectCommand({Bucket:object.bucket,Key:object.key}));
    const relatedRefs=name==='artist_catalog'?(await Promise.all(['albums','playlists'].map(section=>db.collection(section).where('trackIds','array-contains',id).get()))).flatMap(snapshot=>snapshot.docs).filter((doc:any)=>{const data=doc.data();return(data.ownerUid||data.userId||data.artistId)===a.uid}).map((doc:any)=>doc.ref):[];
    await db.runTransaction(async(tx:any)=>{
      const current=await tx.get(ref),related=await Promise.all(relatedRefs.map((ref:any)=>tx.get(ref))),usageRef=db.collection('storage_usage').doc(a.uid),usage=(await tx.get(usageRef)).data()||{};
      if(!current.exists)return;
      const data=current.data();if((data.ownerUid||data.userId||data.artistId)!==a.uid)throw Object.assign(new Error('This item belongs to another account.'),{status:403});
      tx.delete(ref);
      for(const item of related){const value=item.data();if(!value||(value.ownerUid||value.userId||value.artistId)!==a.uid)continue;tx.update(item.ref,{trackIds:(value.trackIds||[]).filter((trackId:string)=>trackId!==id),tracks:(value.tracks||[]).filter((track:any)=>track.id!==id),updatedAt:new Date().toISOString()})}
      if(reservations.length){const bytes=reservations.reduce((total:number,doc:any)=>total+(Number(doc.data().size)||0),0);tx.set(usageRef,{usedBytes:Math.max(0,(usage.usedBytes||0)-bytes)},{merge:true});for(const item of reservations)tx.update(item.ref,{state:'deleted',deletedAt:Date.now()})}
    });
    res.json({success:true,id,collection:name});
  }));
  router.post('/library', safe(async(req,res)=>{
    const a=res.locals.account,trackId=String(req.body.trackId||'');
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(trackId))return res.status(400).json({error:'Choose a track.'});
    const record=await db.collection('artist_catalog').doc(trackId).get(),track=record.data();
    if(!track||(!track.published&&(track.ownerUid||track.userId)!==a.uid))return res.status(404).json({error:'Track not found.'});
    const ref=db.collection('users').doc(a.uid).collection('library').doc(trackId),existed=(await ref.get()).exists;
    if(req.body.save===false)await ref.delete();else await ref.set({title:track.songTitle||track.title||'Track',artist:track.artistName||track.artist||track.credits||'',album:track.album||'',audioUrl:track.audioUrl||'',coverUrl:track.coverArtwork||'',genre:track.genre||'',updatedAt:FieldValue.serverTimestamp()});
    if(req.body.save!==false&&!existed&&(track.ownerUid||track.userId)!==a.uid)await notify(track.ownerUid||track.userId,'like',a.uid,'Someone liked your track.',`/track/${trackId}`);
    res.json({success:true});
  }));
  router.post('/comments',safe(async(req,res)=>{
    const a=res.locals.account,postId=String(req.body.postId||''),content=String(req.body.content||'').trim();
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(postId)||!content||content.length>1000)return res.status(400).json({error:'Enter a comment up to 1000 characters.'});
    const post=db.collection('posts').doc(postId),comment=post.collection('comments').doc(),profile=(await db.collection('users').doc(a.uid).get()).data()||{};
    let recipient='';await db.runTransaction(async(tx:any)=>{const snapshot=await tx.get(post);if(!snapshot.exists)throw new Error('Post not found.');recipient=snapshot.data().authorUid;tx.set(comment,{commentId:comment.id,postId,authorUid:a.uid,authorDisplayName:profile.displayName||'Member',authorPhotoUrl:profile.photoURL||'',content,createdAt:FieldValue.serverTimestamp()});tx.update(post,{commentCount:FieldValue.increment(1)});});
    if(recipient&&recipient!==a.uid)await notify(recipient,'comment',a.uid,'Someone commented on your post.','/feed');res.json({success:true,id:comment.id});
  }));
  router.post('/activity', safe(async (req, res) => {
    const a = res.locals.account, { action, targetUid, postId } = req.body;
    if (!['follow','unfollow','like','unlike'].includes(action)) return res.status(400).json({ error: 'Unknown activity.' });
    if (action === 'follow' || action === 'unfollow') {
      if (typeof targetUid !== 'string' || targetUid === a.uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid)) return res.status(400).json({ error: 'Choose another member.' });
      const ref = db.collection('follows').doc(`${a.uid}_${targetUid}`);
      if (action === 'unfollow') await ref.delete();
      else if (!(await ref.get()).exists) { await ref.set({ actorUid:a.uid, targetUid, createdAt:FieldValue.serverTimestamp() }); await notify(targetUid,'follow',a.uid,'You have a new follower.',`/profile/${a.uid}`); }
    } else {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(String(postId))) return res.status(400).json({ error: 'Choose a post.' });
      const ref = db.collection('posts').doc(postId), post = await ref.get();
      if (!post.exists) return res.status(404).json({ error:'Post not found.' });
      const reaction = ref.collection('reactions').doc(a.uid);
      let firstLike = false;
      await db.runTransaction(async(tx:any)=>{
        const existingReaction=await tx.get(reaction), latestPost=await tx.get(ref);
        const counts={...(latestPost.data().reactionCounts||{})};
        const old=existingReaction.data()?.emoji;
        if(old)counts[old]=Math.max(0,(counts[old]||0)-1);
        if(action==='unlike')tx.delete(reaction);
        else{
          const emoji=['👍','❤️','😂','😮','😢','🔥','🎉'].includes(req.body.emoji)?req.body.emoji:'❤️';
          counts[emoji]=(counts[emoji]||0)+1;tx.set(reaction,{uid:a.uid,emoji,updatedAt:FieldValue.serverTimestamp()});firstLike=!existingReaction.exists;
        }
        tx.update(ref,{reactionCounts:counts});
      });
      if(firstLike&&post.data().authorUid!==a.uid)await notify(post.data().authorUid,'like',a.uid,'Someone reacted to your post.','/feed');
    }
    res.json({ success:true });
  }));
  router.post('/patches', safe(async (req,res) => {
    if (!res.locals.account.founder) return res.status(403).json({ error:'Founder access required.' });
    const message = String(req.body.message || '').trim(); if (!message || message.length > 5000) return res.status(400).json({error:'Enter patch notes up to 5000 characters.'});
    const ref = db.collection('system_notifications').doc(); await ref.set({id:ref.id,eventType:'patch',message,timestamp:FieldValue.serverTimestamp(),destinationRoute:'/notifications'});
    try { await getMessaging().send({topic:'music-patches',data:{title:'Music update',body:message,eventType:'patch',route:'/notifications'},android:{priority:'high'}}); } catch { console.warn('Patch remains available in notification inboxes.'); }
    res.json({success:true});
  }));
  router.get('/download-account',safe(async(_req,res)=>{const a=res.locals.account;res.json(await downloadSummary(db,a.uid,a.founder));}));
  router.get('/downloads/:name/:id', safe(async (req,res) => {
    const a=res.locals.account;
    if (req.params.name !== 'artist_catalog') return res.status(403).json({error:'Only audio tracks can be downloaded. Video downloads are not available.'});
    const record=(await db.collection(req.params.name).doc(req.params.id).get()).data();
    if (!record || (!record.published && record.ownerUid !== a.uid)) return res.status(404).json({error:'Media not found.'});
    if (isVideoRecord(record)) return res.status(403).json({error:'Video downloads are not available.'});
    let url=record.audioUrl;
    if(record.storageKey && record.storageBucket){
      if(!getS3())return res.status(503).json({error:'Download storage is unavailable.'});
      url=await getSignedUrl(getS3(),new GetObjectCommand({Bucket:record.storageBucket,Key:record.storageKey,ResponseContentDisposition:'attachment'}),{expiresIn:300});
    }
    if(!url)return res.status(404).json({error:'No downloadable file is available.'});
    const requestId=String(req.query.requestId||crypto.randomUUID());
    const ticket=await consumeDownload(db,a.uid,a.founder,req.params.name,req.params.id,requestId,req.query.useCredits==='true');
    res.json({url,funding:ticket.funding,creditsSpent:ticket.creditsSpent});
  }));
  router.use((error:any,_req:any,res:any,_next:any)=>{console.error('Account request failed:',error.message);res.status(error.status||500).json({error:error.status?error.message:'The request could not be completed. Please retry.',code:error.code});});
  return router;
}
