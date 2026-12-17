import { deriveKey, decrypt } from './crypt.js';

const b64 = bytes => btoa(String.fromCharCode(...bytes));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const get = async f => {
  const r = await fetch(f);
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
    const key = await crypto.subtle.importKey('raw', unb64(localStorage.getItem('key')), 'AES-GCM', true, ['decrypt']);
    return { key, manifest: await open(key, sealed) };
  } catch { return null; }
}

// Published builds have meta.json and encrypted content; the source tree has neither and loads plain.
export async function load(app) {
  const res = await fetch('meta.json');
  if (res.status === 404) return { data: await (await fetch('data.json')).json(), files: null };
  const meta = await res.json(), sealed = await get('data.enc');
  const { key, manifest } = await remembered(sealed) ?? await ask(app, meta, sealed);
  localStorage.setItem('key', b64(new Uint8Array(await crypto.subtle.exportKey('raw', key))));
  localStorage.removeItem('unlocked');
  const files = Object.fromEntries(await Promise.all(Object.entries(manifest.files).map(async ([path, { file, type }]) =>
    [path, URL.createObjectURL(new Blob([await decrypt(key, await get(file))], { type }))])));
  return { data: manifest.data, files };
}

// Parses inertly so the browser never requests the plain paths; data-src keeps the name for CSS.
export function mount(app, html, files) {
  if (!files) return void (app.innerHTML = html);
  const t = document.createElement('template');
  t.innerHTML = html;
  for (const el of t.content.querySelectorAll('[src]')) {
    el.dataset.src = el.getAttribute('src');
    el.setAttribute('src', files[el.dataset.src]);
  }
  app.replaceChildren(document.importNode(t.content, true));
}
