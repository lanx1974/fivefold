// Web Push with no libraries: message encryption (RFC 8291, aes128gcm) and VAPID sign-in (RFC 8292),
// using only the browser-standard Web Crypto API, so it runs the same in Deno (Supabase) and in Node.
const te = new TextEncoder();
export const b64u = {
  enc: b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0)),
};
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));
// raw public key (65 bytes) to a JWK, and back
const pubJwk = raw => ({ kty: 'EC', crv: 'P-256', x: b64u.enc(raw.slice(1, 33)), y: b64u.enc(raw.slice(33, 65)), ext: true });
const rawOf = jwk => cat(new Uint8Array([4]), b64u.dec(jwk.x), b64u.dec(jwk.y));

// encrypt one message for one browser subscription. salt and the sender's key pair can be fixed for testing.
export async function encrypt(plain, p256dh, auth, { salt = crypto.getRandomValues(new Uint8Array(16)), asJwk } = {}) {
  const ua = b64u.dec(p256dh), secret = b64u.dec(auth);
  let asPriv, asPub;
  if (asJwk) { asPriv = await crypto.subtle.importKey('jwk', asJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']); asPub = rawOf(asJwk); }
  else { const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']); asPriv = kp.privateKey; asPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)); }
  const uaKey = await crypto.subtle.importKey('jwk', pubJwk(ua), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPriv, 256));
  const prkKey = await hmac(secret, ecdh);
  const ikm = await hmac(prkKey, cat(te.encode('WebPush: info\0'), ua, asPub, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(te.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(te.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(typeof plain === 'string' ? te.encode(plain) : plain, new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), asPub, body);   // record size 4096, then the sender's public key
}

// the VAPID header: a short-lived signed token saying which app server is sending
export async function vapid(endpoint, privJwk, subject) {
  const key = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const h = b64u.enc(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const c = b64u.enc(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(h + '.' + c)));
  return `vapid t=${h}.${c}.${b64u.enc(sig)}, k=${b64u.enc(rawOf(privJwk))}`;
}

// send one notification. Returns the push service's answer: status 201 sent; 404 or 410 the subscription has gone.
export async function send(sub, payload, privJwk, subject, ttl = 3600) {
  const body = await encrypt(JSON.stringify(payload), sub.p256dh, sub.auth);
  const r = await fetch(sub.endpoint, { method: 'POST', body, headers: {
    Authorization: await vapid(sub.endpoint, privJwk, subject), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'normal' } });
  return { status: r.status, reason: r.status < 300 ? '' : (await r.text().catch(() => '')).slice(0, 200), id: r.headers.get('apns-id') || '' };
}
