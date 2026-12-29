const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const { body, documentElement: html } = document;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const ease = t => t * t * (3 - 2 * t);
const storage = (type, key, value) => { try { return value === undefined ? window[type].getItem(key) : window[type].setItem(key, value); } catch { return null; } };

/* Language */
const locale = body.dataset.locale;
const routes = { en: '/marcus-neto/', 'pt-pt': '/marcus-neto/pt-pt/', es: '/marcus-neto/es/' };
const browserLocale = () => {
  for (const value of navigator.languages || [navigator.language]) {
    const lang = value.toLowerCase();
    if (lang.startsWith('pt')) return 'pt-pt';
    if (lang.startsWith('es')) return 'es';
    if (lang.startsWith('en')) return 'en';
  }
  return 'en';
};
const saved = storage('localStorage', 'marcus-language');
const goTo = lang => { storage('localStorage', 'marcus-language', lang); location.assign(routes[lang] + location.hash); };
// Someone who already chose a language goes straight to it from the root address.
if (routes[saved] && saved !== locale && location.pathname === '/marcus-neto/' && !storage('sessionStorage', 'marcus-visited')) location.replace(routes[saved] + location.hash);
storage('sessionStorage', 'marcus-visited', '1');

/* Language suggestion, written in the visitor's own language. Shown until they answer once. */
const offers = {
  en: ['en', 'It looks like you speak English. View the site in your language?', 'View in English', 'No, thanks'],
  'pt-pt': ['pt-PT', 'Parece que fala português. Quer ver o site no seu idioma?', 'Ver em português', 'Não, obrigado'],
  es: ['es', 'Parece que hablas español. ¿Quieres ver el sitio en tu idioma?', 'Ver en español', 'No, gracias']
};
const suggested = browserLocale();
if (!routes[saved] && suggested !== locale) {
  const [lang, question, accept, decline] = offers[suggested];
  const offer = document.createElement('aside');
  offer.className = 'offer'; offer.lang = lang; offer.setAttribute('aria-label', question);
  offer.innerHTML = `<p>${question}</p><div><button type="button" class="button button-solid">${accept}</button><button type="button" class="button">${decline}</button></div>`;
  const [yes, no] = $$('button', offer);
  yes.addEventListener('click', () => goTo(suggested));
  no.addEventListener('click', () => { storage('localStorage', 'marcus-language', locale); offer.classList.remove('is-in'); setTimeout(() => offer.remove(), 500); });
  $('.header').after(offer);
  setTimeout(() => offer.classList.add('is-in'), 1400);
}
$('#language').addEventListener('change', event => goTo(event.target.value));

/* Menu */
const menu = $('.menu-toggle');
const nav = $('#navigation');
const setMenu = open => { menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('is-open', open); };
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('click', event => { if (!event.target.closest('.header')) setMenu(false); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); menu.focus(); } });

/* Liquid glass: a displacement map bends what sits behind the rounded edge. Chromium only; others keep the blur. */
if (navigator.userAgentData?.brands.some(b => b.brand === 'Chromium')) {
  const ns = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(ns, 'svg');
  defs.setAttribute('width', '0'); defs.setAttribute('height', '0'); defs.setAttribute('aria-hidden', 'true');
  defs.style.position = 'absolute';
  body.append(defs);
  const lens = (el, id) => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (!w || !h || el.dataset.size === `${w}x${h}`) return;
    el.dataset.size = `${w}x${h}`;
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d'), image = ctx.createImageData(w, h), r = Number(el.dataset.radius) || h / 2; const bezel = el.dataset.radius ? r : h * .42;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x + .5 - clamp(x + .5, r, w - r), dy = y + .5 - clamp(y + .5, r, h - r);
      const length = Math.hypot(dx, dy) || 1, depth = r - length;
      const bend = depth > 0 && depth < bezel ? (1 - depth / bezel) ** 2 : 0;
      const i = (y * w + x) * 4;
      image.data[i] = 128 - dx / length * bend * 127; image.data[i + 1] = 128 - dy / length * bend * 127;
      image.data[i + 2] = 128; image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    $(`#${id}`)?.remove();
    const filter = document.createElementNS(ns, 'filter');
    const attrs = { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' };
    Object.entries(attrs).forEach(([k, v]) => filter.setAttribute(k, v));
    filter.innerHTML = `<feImage href="${canvas.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${el.dataset.radius ? 120 : Math.round(h * .9)}" xChannelSelector="R" yChannelSelector="G"/>`;
    defs.append(filter);
    el.style.setProperty('--lens', `url(#${id})`); el.style.setProperty('--frost', el.dataset.radius ? '7px' : '3px');
  };
  const observer = new ResizeObserver(entries => entries.forEach(({ target }) => lens(target, target.dataset.lensId)));
  $$('[data-lens]').forEach((el, i) => { el.dataset.lensId = `lens-${i}`; observer.observe(el); });
}

/* Concept switcher */
const work = $('.work'), rig = $('.rig'), buttons = $$('.switch button');
const groups = [$$('.work-lines p'), $$('.monitor .screen'), $$('.phone .screen'), $$('.chip')];
const tints = ['gold', 'crimson', 'blue', 'eucalyptus'];
let concept = 0;
function showConcept(index) {
  if (index === concept) return;
  concept = index;
  groups.forEach(group => group.forEach((el, i) => el.classList.toggle('is-active', i === index)));
  buttons.forEach((el, i) => el.setAttribute('aria-pressed', String(i === index)));
  const bar = buttons[0].parentElement, active = buttons[index];
  bar.scrollTo({ left: active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2, behavior: 'smooth' });
  work.dataset.tint = tints[index];
  paint();
}

/* Scroll-led scenes */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hero = $('.hero'), heroStage = $('.hero-stage'), scene = $('.scene'), portrait = $('.hero-portrait'), heroName = $('.hero-name'), heroCopy = $('.hero-copy');
const panes = $$('.pane'), manifesto = $('.manifesto'), [lineA, lineB] = $$('.manifesto h2 span'), manifestoCopy = $('.manifesto-copy'), manifestoTrack = $('.manifesto-track');
const cardStage = $('.card-stage'), card = $('.card'), sheets = $$('.stack li'), sections = $$('main > section'), ambient = $('.ambient');
const links = $$('a', nav);
const formStage = $('.form-stage');
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
const spin = { angle: .35, velocity: 0 }, turn = { angle: 0, velocity: 0, held: false };
let scroll = window.scrollY, last = 0;

let words = [];

function placeRing(p) {
  const w = innerWidth, h = innerHeight, small = w < 860;
  const rx = (small ? w * .62 : Math.min(w * .43, 760)) * (1 + p * .9), rz = small ? 260 : 430;
  panes.forEach((pane, i) => {
    const a = spin.angle + i / panes.length * Math.PI * 2, front = Math.cos(a), side = Math.sin(a);
    const y = front * h * (small ? .12 : .13) + (i % 2 ? 1 : -1) * h * .055 + (small ? h * .06 : 0);
    pane.style.transform = `translate3d(${side * rx}px,${y}px,${front * rz}px) rotateY(${side * -48}deg) rotateZ(${side * 5}deg) scale(.5)`;
    pane.style.opacity = (.42 + .56 * range(front, -1, .4)) * (1 - range(p, .55, .85));
  });
}
function track(section, stage) { return clamp((scroll - section.offsetTop) / Math.max(1, section.offsetHeight - stage)); }

function frame(now) {
  const dt = Math.min(50, now - last || 16), k = 1 - Math.exp(-dt / 90), vh = innerHeight;
  last = now;
  scroll += (window.scrollY - scroll) * k;
  if (Math.abs(window.scrollY - scroll) < .3) scroll = window.scrollY;
  pointer.sx += (pointer.x - pointer.sx) * k * .6; pointer.sy += (pointer.y - pointer.sy) * k * .6;
  formStage.style.setProperty('--px', pointer.sx.toFixed(3)); formStage.style.setProperty('--py', pointer.sy.toFixed(3));
  ambient.style.setProperty('--ax', (pointer.sx + Math.sin(scroll / vh)).toFixed(3));
  ambient.style.setProperty('--ay', (pointer.sy + Math.cos(scroll / vh * .7)).toFixed(3));

  if (scroll < hero.offsetHeight) {
    const p = track(hero, vh);
    spin.velocity *= Math.exp(-dt / 500);
    spin.angle += dt * .00011 + spin.velocity * dt;
    const push = ease(p);
    scene.style.transform = `rotateX(${pointer.sy * -2.5}deg) rotateY(${pointer.sx * 4 + push * 6}deg) translateZ(${push * 620}px)`;
    portrait.style.opacity = 1 - range(p, .5, .82);
    heroName.style.setProperty('--spread', `${push * innerWidth * .32}px`);
    heroName.style.opacity = 1 - range(p, .3, .7);
    heroCopy.style.opacity = 1 - range(p, .04, .22);
    heroStage.style.setProperty('--scrim', 1 - range(p, .1, .6));
    heroCopy.style.visibility = p > .22 ? 'hidden' : '';
    $('.hero-light').style.opacity = 1 - range(p, .45, .95);
    placeRing(push);
  }

  const m = (scroll - manifesto.offsetTop) / vh;
  if (m > -1 && m < 3) {
    const enter = ease(range(m, -.45, .1)), swap = ease(range(m, .25, .85)), leave = ease(range(m, .98, 1.3));
    lineA.style.transform = `scale(${.45 + enter * .55 - swap * .5})`;
    lineA.style.opacity = enter * (1 - swap);
    lineB.style.transform = `translateY(${(1 - swap) * 34}vh) scale(${1.7 - swap * .7 + leave * .5})`;
    lineB.style.opacity = swap * (1 - leave);
  }

  // The text travels to the centre, holds there, and only then lights up word by word
  const held = (scroll - manifesto.offsetTop - manifestoTrack.offsetTop) / (manifestoTrack.offsetHeight - vh);
  if (held > -.6 && held < 1.4) {
    const trail = 4, read = range(held, .03, .86) * (words.length + trail);
    words.forEach((word, i) => { word.style.opacity = (.16 + .84 * clamp((read - i) / trail)).toFixed(3); });
  }

  const stage = rig.closest('.work-stage');
  const local = scroll - work.offsetTop;
  if (local > -vh && local < stage.offsetHeight + vh * 3.4) {
    const s = clamp(local / (vh * 3.3)) * groups[0].length, near = Math.abs(s - Math.round(s));
    const inner = s > .5 && s < groups[0].length - .5, zoom = inner ? ease(1 - range(near, 0, .24)) : 0;
    const arrive = ease(range(local, -vh * .8, 0));
    if (local > 0) showConcept(Math.min(groups[0].length - 1, Math.floor(s)));
    rig.style.transform = `translateZ(${(1 - arrive) * -900 + zoom * 170}px) rotateX(${8 + (1 - arrive) * 34 - zoom * 6 - pointer.sy * 4}deg) rotateY(${Math.cos(s * Math.PI) * -19 * (1 - zoom * .55) + pointer.sx * 6}deg)`;
  }

  const box = cardStage.getBoundingClientRect();
  if (box.bottom > -100 && box.top < vh + 100) {
    if (!turn.held) {
      turn.velocity *= Math.exp(-dt / 420); turn.angle += turn.velocity * dt;
      const rest = Math.round(turn.angle / 180) * 180;
      if (Math.abs(turn.velocity) < .12) turn.angle += (rest - turn.angle) * k * .5;
    }
    const drift = ((box.top + box.height / 2) / vh - .5) * -46 + Math.sin(now / 1900) * 5;
    const angle = turn.angle + drift + pointer.sx * 8;
    card.style.transform = `rotateX(${4 - pointer.sy * 6}deg) rotateY(${angle}deg)`;
    card.style.setProperty('--glare', `${50 + Math.sin(angle * Math.PI / 180) * 90}%`);
  }

  sheets.forEach((sheet, i) => {
    const next = sheets[i + 1]; if (!next) return;
    const covered = range(next.getBoundingClientRect().top, vh * .8, vh * .16);
    sheet.style.setProperty('--s', (1 - covered * .07).toFixed(4));
  });
  requestAnimationFrame(frame);
}

/* Black, white and the travelling tint follow the section in view */
function paint() {
  const middle = innerHeight * .55;
  const current = sections.findLast(section => section.getBoundingClientRect().top <= middle) || sections[0];
  body.dataset.theme = current.dataset.theme; body.dataset.tint = current.dataset.tint;
  links.forEach(link => link.hash === `#${current.id}` ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'));
}
addEventListener('scroll', paint, { passive: true }); addEventListener('resize', paint); paint();

buttons.forEach((button, i) => button.addEventListener('click', () => {
  if (html.classList.contains('motion')) window.scrollTo({ top: work.offsetTop + innerHeight * 3.3 * (i + .5) / buttons.length, behavior: 'smooth' });
  else showConcept(i);
}));

function drag(el, move, state) {
  let x = null, t = 0;
  el.addEventListener('pointerdown', event => { if (event.target.closest('a,button')) return; x = event.clientX; t = event.timeStamp; state.held = true; state.velocity = 0; });
  addEventListener('pointermove', event => {
    if (x === null) return;
    const dx = move * (event.clientX - x), dt = Math.max(8, event.timeStamp - t);
    state.angle += dx; state.velocity = dx / dt; x = event.clientX; t = event.timeStamp;
  });
  ['pointerup', 'pointercancel'].forEach(type => addEventListener(type, () => { x = null; state.held = false; }));
}

if (reduced.matches) { placeRing(0); }
else {
  html.classList.add('motion');
  // Each word is its own span so the text lights up as it is read
  $$('p', manifestoCopy).forEach(p => { p.innerHTML = p.textContent.split(' ').map(word => `<span>${word}</span>`).join(' '); });
  words = $$('span', manifestoCopy);
  addEventListener('pointermove', event => { if (event.pointerType === 'mouse') { pointer.x = event.clientX / innerWidth * 2 - 1; pointer.y = event.clientY / innerHeight * 2 - 1; } }, { passive: true });
  drag(heroStage, .0045, spin); drag(cardStage, .55, turn);
  const emerge = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-in'); emerge.unobserve(entry.target); } }), { threshold: .15 });
  $$('.emerge').forEach(el => emerge.observe(el));
  if (location.hash) $(location.hash)?.scrollIntoView({ behavior: 'instant' });
  scroll = window.scrollY; paint();
  requestAnimationFrame(frame);
}
reduced.addEventListener('change', () => location.reload());

/* Contact form */
const form = $('#project-form');
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = new FormData(form), status = $('#form-status'), endpoint = form.dataset.endpoint;
  if (!endpoint) {
    const draft = Array.from(data, ([key, value]) => `${key}: ${value}`).join('\n');
    const url = URL.createObjectURL(new Blob([draft], { type: 'text/plain;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: 'marcus-neto-project-inquiry.txt' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const submit = $('button[type=submit]', form); submit.disabled = true; status.textContent = '';
  try {
    const response = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Request failed');
    status.textContent = form.dataset.success; form.reset();
  } catch { status.textContent = form.dataset.error; }
  finally { submit.disabled = false; }
});
