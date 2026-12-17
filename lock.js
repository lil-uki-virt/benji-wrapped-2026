import { deriveKey, decrypt } from './crypt.js';

// All years share one origin, so the remembered key is per folder.
export const keyName = href => `key:${new URL('.', href).pathname}`;

const b64 = bytes => btoa(String.fromCharCode(...bytes));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const get = async (f, init) => {
  const r = await fetch(f, init);
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};
const open = async (key, sealed) => JSON.parse(new TextDecoder().decode(await decrypt(key, sealed)));

function ask(app, meta, sealed) {
  app.innerHTML = `<section class="slide in"><form class="lock">
    <div class="sticker">🔒</div>
    <input type="password" placeholder="Password" aria-label="Password" autofocus required>
    <button>Open</button>
    <p role="alert"></p>
  </form></section>`;
  const form = app.querySelector('form'), msg = form.querySelector('p');
  return new Promise(done => form.addEventListener('submit', async e => {
    e.preventDefault();
    msg.textContent = 'Opening…';
    const key = await deriveKey(form.querySelector('input').value, unb64(meta.salt), meta.iterations);
    try { done({ key, manifest: await open(key, sealed) }); } catch { msg.textContent = 'Nope, try again'; }
  }));
}

async function remembered(sealed) {
  try {
    const key = await crypto.subtle.importKey('raw', unb64(localStorage.getItem(keyName(location.href))), 'AES-GCM', true, ['decrypt']);
    return { key, manifest: await open(key, sealed) };
  } catch { return null; }
}

// Published builds have meta.json and encrypted content; the source tree has neither and loads plain.
export async function load(app) {
  const res = await fetch('meta.json', { cache: 'no-cache' });
  if (res.status === 404) return { data: await (await fetch('data.json')).json() };
  const meta = await res.json(), sealed = await get('data.enc', { cache: 'no-cache' });
  const { key, manifest } = await remembered(sealed) ?? await ask(app, meta, sealed);
  localStorage.setItem(keyName(location.href), b64(new Uint8Array(await crypto.subtle.exportKey('raw', key))));
  localStorage.removeItem('key');
  const urlFor = async path => {
    const { file, type } = manifest.files[path];
    return URL.createObjectURL(new Blob([await decrypt(key, await get(file))], { type }));
  };
  return { data: manifest.data, urlFor };
}

// One at a time, so the first slides get all the bandwidth.
export async function fillIn(els, urlFor, onReady, onError) {
  for (const el of els) {
    try {
      el.src = await urlFor(el.dataset.src);
      onReady(el);
    } catch (e) {
      onError(e);
    }
  }
}

// Parses inertly so the browser never requests the plain paths; data-src keeps the name for CSS.
export function mount(app, html, encrypted) {
  if (!encrypted) return void (app.innerHTML = html);
  const t = document.createElement('template');
  t.innerHTML = html;
  for (const el of t.content.querySelectorAll('[src]')) {
    el.dataset.src = el.getAttribute('src');
    el.removeAttribute('src');
    el.removeAttribute('loading');
  }
  app.replaceChildren(document.importNode(t.content, true));
}
