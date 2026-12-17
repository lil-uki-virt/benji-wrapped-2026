import { validate, renderAll, playWhenVisible } from './render.js';
import { load, mount, fillIn } from './lock.js';

const app = document.getElementById('app');
const { data, urlFor } = await load(app);
const errors = validate(data);
if (errors.length) app.textContent = errors.join('\n');
else {
  mount(app, renderAll(data), urlFor);
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.4 });
  app.querySelectorAll('.slide').forEach(s => io.observe(s));
  const vo = new IntersectionObserver(es => es.forEach(playWhenVisible), { threshold: 0.6 });
  app.querySelectorAll('video').forEach(v => vo.observe(v));
  // Re-observing makes a video that arrived while already on screen start playing.
  const replay = el => el.tagName === 'VIDEO' && (vo.unobserve(el), vo.observe(el));
  if (urlFor) fillIn(app.querySelectorAll('[data-src]'), urlFor, replay, console.error);
}
