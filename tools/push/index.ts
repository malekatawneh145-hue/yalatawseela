// مرسل الإشعارات الخارجية (Supabase Edge Function اسمها push، بدون verify_jwt: هي بتفحص لحالها)
// - من قاعدة البيانات: هيدر x-push-secret + {kind, ref}
// - من لوحة الإدارة: دخول الأدمن + {audience, title, body, phone, promo}
// أسرار: PUSH_HOOK_SECRET, VAPID_PUBLIC, VAPID_PRIVATE، واختياري FCM_SA (ملف حساب الخدمة من Firebase لتطبيقات الـ APK)
const env = (k: string) => Deno.env.get(k) || '';
const te = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const cat = (...a: Uint8Array[]): Bytes => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { r.set(x, i); i += x.length; } return r; };

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, len: number): Promise<Bytes> {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}

// تشفير الرسالة للمتصفح (RFC 8291 / aes128gcm)
export async function encrypt(msg: string, p256dh: string, auth: string): Promise<Bytes> {
  const ua = unb64(p256dh), salt = crypto.getRandomValues(new Uint8Array(16));
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, kp.privateKey, 256));
  const ikm = await hkdf(unb64(auth), shared, cat(te.encode('WebPush: info\0'), ua, pub), 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, cat(te.encode(msg), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), pub, ct);
}

// توقيع VAPID (بيثبت لغوغل/أبل إنه الإشعار منّا)
export async function vapid(endpoint: string): Promise<string> {
  const pub = unb64(env('VAPID_PUBLIC'));
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: env('VAPID_PRIVATE') },
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://malekatawneh145-hue.github.io/yalatawseela/' })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env('VAPID_PUBLIC')}`;
}

// تطبيقات الـ APK: لازم Firebase
let fcmTok = { t: '', exp: 0 };
async function fcmToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (fcmTok.exp > now + 60) return fcmTok.t;
  const key = await crypto.subtle.importKey('pkcs8', unb64(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const j = b64u(te.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))) + '.' + b64u(te.encode(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const sig = b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, te.encode(j)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: j + '.' + sig }) });
  const d = await r.json();
  if (!d.access_token) throw new Error('fcm auth failed');
  fcmTok = { t: d.access_token, exp: now + 3500 };
  return fcmTok.t;
}

type Sub = { id: number; kind: string; endpoint: string; p256dh: string; auth: string };
type Job = { title: string; body: string; tag: string; url: string; ttl: number; live: boolean; subs: Sub[] };
// بترجّع: ok وصل للسيرفر، dead الموبايل ما عاد موجود، fail غيره
export async function sendOne(j: Job, s: Sub): Promise<'ok' | 'dead' | 'fail'> {
  try {
    if (s.kind === 'web') {
      const r = await fetch(s.endpoint, { method: 'POST', signal: AbortSignal.timeout(10000),
        headers: { authorization: await vapid(s.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(j.ttl), urgency: j.live ? 'high' : 'normal' },
        body: await encrypt(JSON.stringify({ title: j.title, body: j.body, tag: j.tag, url: j.url, live: j.live }), s.p256dh, s.auth) });
      await r.body?.cancel();
      if (!r.ok) console.error('web push', r.status);
      return r.ok ? 'ok' : r.status === 404 || r.status === 410 ? 'dead' : 'fail';
    }
    if (!env('FCM_SA')) return 'fail';
    const sa = JSON.parse(env('FCM_SA'));
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, { method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { authorization: 'Bearer ' + await fcmToken(sa), 'content-type': 'application/json' },
      body: JSON.stringify({ message: { token: s.endpoint, notification: { title: j.title, body: j.body }, data: { url: j.url },
        android: { priority: j.live ? 'HIGH' : 'NORMAL', ttl: j.ttl + 's', notification: { channel_id: 'yalla', tag: j.tag } } } }) });
    const t = await r.text();
    if (!r.ok) console.error('fcm', r.status);
    return r.ok ? 'ok' : r.status === 404 || t.includes('UNREGISTERED') ? 'dead' : 'fail';
  } catch (e) { console.error('push', (e as Error).message); return 'fail'; }
}

async function rpc(fn: string, args: unknown, headers: Record<string, string>) {
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(args) });
  const t = await r.text(), d = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error(d?.message || 'db ' + r.status);
  return d;
}

export async function handle(req: Request): Promise<Response> {
  const cors = { 'access-control-allow-origin': 'https://malekatawneh145-hue.github.io', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST', vary: 'origin' };
  const out = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, 'content-type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return out({ error: 'method' }, 405);
  const b = await req.json().catch(() => ({}));
  const key = env('SUPABASE_SERVICE_ROLE_KEY'), svc = { apikey: key, authorization: 'Bearer ' + key };
  let kind: string, ref: string;
  const secret = req.headers.get('x-push-secret');
  if (secret !== null) {
    if (!env('PUSH_HOOK_SECRET') || secret !== env('PUSH_HOOK_SECRET') || b.kind === 'admin') return out({ error: 'forbidden' }, 403);
    kind = String(b.kind); ref = String(b.ref);
  } else {
    // الفحص إنه أدمن (مع التحقق بخطوتين) بيصير جوّا admin_push_start بحسابه هو
    try {
      ref = String(await rpc('admin_push_start', { p_audience: b.audience, p_title: b.title, p_body: b.body ?? null, p_phone: b.phone ?? null, p_promo: b.promo ?? null },
        { apikey: req.headers.get('apikey') || '', authorization: req.headers.get('authorization') || '' }));
      kind = 'admin';
    } catch (e) { return out({ error: (e as Error).message }, 400); }
  }
  try {
    const j: Job | null = await rpc('push_job', { p_kind: kind, p_ref: ref }, svc);
    if (!j) return out({ sent: 0, failed: 0 });
    let sent = 0, failed = 0; const dead: number[] = [];
    for (let i = 0; i < j.subs.length; i += 50) {
      const part = j.subs.slice(i, i + 50);
      (await Promise.all(part.map((s) => sendOne(j, s)))).forEach((r, k) => { if (r === 'ok') sent++; else { failed++; if (r === 'dead') dead.push(part[k].id); } });
    }
    await rpc('push_result', { p_kind: kind, p_ref: ref, p_sent: sent, p_failed: failed, p_dead: dead }, svc);
    return out({ sent, failed });
  } catch (e) { console.error((e as Error).message); return out({ error: 'send_failed' }, 500); }
}
if (import.meta.main) Deno.serve(handle);
