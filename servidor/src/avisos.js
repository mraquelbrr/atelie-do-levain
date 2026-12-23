// Avisos no celular (Web Push). O aviso vai sem conteúdo: o app descobre no próprio aparelho qual timer tocou.
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const alg = { name: 'ECDSA', namedCurve: 'P-256' };
export async function criarChaves() {
  const p = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']);
  return { publica: b64(await crypto.subtle.exportKey('raw', p.publicKey)), privada: await crypto.subtle.exportKey('jwk', p.privateKey) };
}
/** Aceita só os serviços de aviso dos navegadores. */
export function enderecoDeAviso(u) {
  try { const x = new URL(u); return x.protocol === 'https:' && !x.port && /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(x.hostname); } catch { return false; }
}
export async function enviarAviso(destino, { publica, privada }, app) {
  const t = x => b64(new TextEncoder().encode(JSON.stringify(x)));
  const corpo = `${t({ typ: 'JWT', alg: 'ES256' })}.${t({ aud: new URL(destino).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: app })}`;
  const k = await crypto.subtle.importKey('jwk', privada, alg, false, ['sign']);
  const s = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(corpo)));
  const r = await fetch(destino, { method: 'POST', headers: { Authorization: `vapid t=${corpo}.${s}, k=${publica}`, TTL: '1800', Urgency: 'high' } });
  await r.body?.cancel(); return r.status;
}
