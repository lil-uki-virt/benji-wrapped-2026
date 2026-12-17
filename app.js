import { validate, renderAll, playWhenVisible } from './render.js';
import { load, mount } from './lock.js';

const app = document.getElementById('app');
const { data, files } = await load(app);
const errors = validate(data);
if (errors.length) app.textContent = errors.join('\n');
else {
  mount(app, renderAll(data), files);
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.4 });
  app.querySelectorAll('.slide').forEach(s => io.observe(s));
  const vo = new IntersectionObserver(es => es.forEach(playWhenVisible), { threshold: 0.6 });
  app.querySelectorAll('video').forEach(v => vo.observe(v));
}
