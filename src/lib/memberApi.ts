import { apiFetch } from "../../../packages/api-client/index.mjs";
import { auth } from './firebase';
export async function memberApi(path: string, body?: unknown) {
  const user = auth.currentUser; if (!user) throw new Error('Sign in required.');
  const response = await apiFetch('/api/member/' + path, { method: body === undefined ? 'GET' : 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json(); if (!response.ok) throw new Error(data.error || 'The request failed.'); return data;
}
export async function uploadMedia(file: File, recordId?: string, purpose?: 'reel') {
  const kind = purpose === 'reel' ? 'reel' : file.type.startsWith('image/') ? 'artwork' : file.type.startsWith('video/') ? 'video' : 'audio';
  const reservation = await memberApi('uploads/reserve', { kind, recordId, filename: file.name, size: file.size, mimeType: file.type });
  const uploaded = await apiFetch(reservation.url, { method:'PUT', headers:{'Content-Type':file.type}, body:file });
  if (!uploaded.ok) { await memberApi('uploads/cancel',{uploadId:reservation.uploadId}).catch(()=>{}); throw new Error('File upload failed. Please retry.'); } return reservation;
}
