// Deixa o app abrir sem internet. Busca a versão nova primeiro e usa a guardada se faltar conexão.
// Os dados pessoais (pasta dados/) nunca entram neste armazenamento.
const CAIXA = 'atelie-v14', FONTES = 'atelie-fontes-v1';
const ARQUIVOS = ['./', 'index.html', 'manifest.webmanifest', 'css/estilo.css', 'js/app.js', 'js/telas.js', 'js/folhas.js', 'js/dados.js', 'js/fotos.js', 'js/regras.js', 'js/interprete.js', 'js/termos.js', 'js/util.js', 'js/desenhos.js', 'js/marca.js', 'js/passos.js', 'js/som.js', 'js/agente.js', 'img/espigas.svg', 'img/icone-180.png', 'img/icone-192.png', 'img/icone-512.png',
  ...['assinatura-claro', 'assinatura-escuro', 'assinatura-terracota', 'assinatura-verde', 'carimbo-claro', 'carimbo-escuro', 'carimbo-terracota', 'carimbo-verde', 'estampa-clara', 'estampa-palha', 'estampa-verde', 'monograma', 'pote-com-fome', 'pote-crescendo', 'pote-no-pico', 'pote-recem-alimentado', 'pote-tranquilo', 'selo-palha', 'selo-pao', 'selo-terracota', 'selo-verde'].map(n => `img/marca/${n}.svg`)];

// Guarda as fontes já na primeira visita. Se falhar, o app abre com as fontes do aparelho.
async function guardarFontes() {
  try {
    const html = await (await caches.match('index.html')).text(), u = html.match(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/)[0].replaceAll('&amp;', '&');
    const c = await caches.open(FONTES), r = await fetch(u), css = await r.clone().text(); await c.put(u, r);
    const latinas = css.split('/*').filter(b => /^ latin \*/.test(b)).map(b => b.match(/url\(([^)]+)\)/)[1]);
    await Promise.all([...new Set(latinas)].map(async f => c.put(f, await fetch(f))));
  } catch { /* sem fontes guardadas */ }
}
self.addEventListener('install', e => e.waitUntil(caches.open(CAIXA).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(guardarFontes).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('atelie-') && k !== CAIXA && k !== FONTES).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(FONTES).then(async c => (await c.match(e.request, { ignoreVary: true })) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (u.origin !== location.origin || u.pathname.includes('/dados/') || u.pathname.includes('/testes/')) return;
  e.respondWith((async () => {
    const c = await caches.open(CAIXA);
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (x) { const g = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await c.match('index.html')); if (g) return g; throw x; }
  })());
});

/* Avisos dos timers. O servidor só toca a campainha: o que dizer está guardado aqui, no caderno. */
async function timersVencidos() {
  const db = await new Promise((ok, no) => { const r = indexedDB.open('atelie-do-levain'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  try {
    const e = await new Promise((ok, no) => { const r = db.transaction('caderno').objectStore('caderno').get('estado'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const agora = Date.now(); return (e?.tarefas || []).filter(t => t.timer && t.status === 'aberta' && !t.tocou && t.timer <= agora + 3e4 && t.timer > agora - 36e5);
  } finally { db.close(); }
}
self.addEventListener('push', e => e.waitUntil((async () => {
  let l = []; try { l = await timersVencidos(); } catch { /* avisa mesmo sem ler o caderno */ }
  // O iPhone exige mostrar algo a cada aviso recebido.
  if (!l.length) l = [{ id: 'geral', titulo: 'Dê uma olhada no Ateliê', detalhe: 'Um timer terminou.' }];
  await Promise.all(l.map(t => self.registration.showNotification(t.titulo, { body: t.detalhe || 'Deu o tempo!', tag: `timer-${t.id}`, icon: 'img/icone-192.png', lang: 'pt-BR' })));
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./'))); });
