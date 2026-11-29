import { apiFetch } from '../services/api.js';
const OUTBOX_PREFIX = 'grstudios_listening_outbox_v1:';
const stateUrl = '/api/music/listening/state';
const progressUrl = '/api/music/listening/progress';
function outboxKey(uid) {
    return `${OUTBOX_PREFIX}${uid}`;
}
function readOutbox(uid) {
    try {
        const raw = localStorage.getItem(outboxKey(uid));
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch  {
        return [];
    }
}
function writeOutbox(uid, items) {
    try {
        localStorage.setItem(outboxKey(uid), JSON.stringify(items.slice(-50)));
    } catch  {}
}
async function request(user, url, init = {}) {
    const token = await user.getIdToken();
    return apiFetch(url, {
        ...init,
        headers: {
            Authorization: `Bearer ${token}`,
            ...init.body ? {
                'Content-Type': 'application/json'
            } : {},
            ...init.headers
        }
    });
}
export async function getListeningState(user) {
    const response = await request(user, stateUrl);
    if (!response.ok) throw new Error(`Listening state request failed (${response.status})`);
    const payload = await response.json();
    return {
        state: payload.state || null,
        history: Array.isArray(payload.history) ? payload.history : [],
        tracks: Array.isArray(payload.tracks) ? payload.tracks : []
    };
}
export async function saveListeningProgress(user, progress) {
    const outbox = readOutbox(user.uid);
    const next = [
        ...outbox.filter((item)=>item.sessionId !== progress.sessionId),
        progress
    ];
    writeOutbox(user.uid, next);
    return flushListeningOutbox(user);
}
export async function flushListeningOutbox(user) {
    const outbox = readOutbox(user.uid);
    if (!outbox.length || !navigator.onLine) return outbox.length === 0;
    const remaining = [];
    for (const progress of outbox){
        try {
            const response = await request(user, progressUrl, {
                method: 'POST',
                body: JSON.stringify(progress),
                keepalive: document.visibilityState === 'hidden'
            });
            if (!response.ok) {
                if (response.status >= 500 || response.status === 401 || response.status === 429) remaining.push(progress);
            }
        } catch  {
            remaining.push(progress);
        }
    }
    writeOutbox(user.uid, remaining);
    return remaining.length === 0;
}
export function listeningPlatform() {
    return /Android/i.test(navigator.userAgent) ? 'web_android' : 'web_desktop';
}
