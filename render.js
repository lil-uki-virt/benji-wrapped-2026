const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const date = d => new Date(`${d.length === 7 ? `${d}-01` : d}T00:00`).toLocaleDateString('en-US', { month: 'long', day: d.length === 7 ? undefined : 'numeric', year: 'numeric' });

const TYPES = {
  stat: { need: ['value', 'label'], alt: s => `${s.value} ${s.label}`, text: s => `<p class="big">${esc(s.value)}</p><p class="label">${esc(s.label)}</p>` },
  milestone: { need: ['title', 'date'], alt: s => s.title, text: s => `<p class="kicker">${esc(date(s.date))}</p><h2>${esc(s.title)}</h2>` },
  favorite: { need: ['category', 'value'], alt: s => `${s.category}: ${s.value}`, text: s => `<p class="kicker">${esc(s.category)}</p><h2>${esc(s.value)}</h2>${s.label ? `<p class="label">${esc(s.label)}</p>` : ''}` },
};

const media = (src, alt, cls = 'media') => /\.(mp4|webm|mov)$/i.test(src)
  ? `<video class="${cls}" src="${esc(src)}" controls playsinline muted loop preload="metadata"></video>`
  : `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy">`;

const extra = s => s.extra ? media(s.extra, '', `media extra${s.extraSide === 'left' ? ' left' : ''}`) : '';
const figure = alt => m => `<figure>${media(m.src, m.label ?? alt)}${m.label ? `<figcaption>${esc(m.label)}</figcaption>` : ''}</figure>`;
const photos = (s, alt) => Array.isArray(s.media)
  ? `<div class="collage">${s.media.map(figure(alt)).join('')}${extra(s)}</div>`
  : `<div class="photos">${media(s.media, alt)}${extra(s)}</div>`;

export const validate = ({ slides }) => slides.flatMap((s, i) => {
  const t = TYPES[s.type];
  if (!t) return [`slide ${i + 1}: unknown type "${s.type}"`];
  const missing = [...t.need, 'media'].filter(k => !s[k]?.length);
  return missing.length ? [`slide ${i + 1}: missing ${missing.join(', ')}`] : [];
});

export const renderSlide = s => {
  const t = TYPES[s.type];
  return `<section class="slide ${s.type}">${s.emoji ? `<span class="sticker" aria-hidden="true">${esc(s.emoji)}</span>` : ''}<div class="text">${t.text(s)}</div>${photos(s, t.alt(s))}</section>`;
};

export const renderAll = ({ name, year, intro, slides, outro }) => [
  `<section class="slide intro"><p class="kicker">${esc(intro.kicker)}</p><h1>${esc(intro.title)}</h1><p class="hint">scroll ↓</p></section>`,
  ...slides.map(renderSlide),
  `<section class="slide outro"><h2>That was ${esc(year)}.</h2><p>See you in ${esc(Number(year) + 1)}, ${esc(name)}.</p>${outro?.length ? photos({ media: outro }, `${name} in ${year}`) : ''}</section>`,
].join('\n');

// Browsers only allow autoplay when muted, and may still refuse it.
export const playWhenVisible = ({ isIntersecting, target }) => {
  if (!isIntersecting) return target.pause();
  target.muted = true;
  target.play().catch(() => {});
};
