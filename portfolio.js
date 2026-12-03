/* Portfolio: one story per project, behind a password.
 *
 *  - Nothing about the work ships in readable form. Text, screens and figures live in
 *    assets/portfolio/vault.enc.js, AES-GCM encrypted (tools/lock-portfolio.mjs), and
 *    the vault is only fetched once someone opens the portfolio.
 *  - The password opens everything at once: projects, screens and real figures.
 *  - Hero, challenge, case study, flow, impact, outcomes, next project, revealed on scroll
 *  - Clicking a visual opens the walk-through of the real screens, or the prototype
 *
 * Opens from the Portfolio pill and from links like /#portfolio/sensei.
 */
(function () {
  'use strict';

  let P = [];               // projects, once the vault is open
  const root = document.getElementById('pf');
  if (!root) return;
  const VAULT_SRC = root.dataset.vault || 'assets/portfolio/vault.enc.js';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = root) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');

  const shell = $('.pf__shell');
  const tabs = $('.pf__tabs');
  const scroller = $('.pf__scroll');
  const story = $('.pf__story');
  const bar = $('.pf__progress span');
  const lockLayer = $('.pf-lock');
  const protoLayer = $('.pf-proto');

  let current = -1;
  let opener = null;
  let real = null;          // real figures, from the vault
  let pending = null;       // project id to show once unlocked
  let tickers = [];         // running number animations
  let flowTimer = 0;
  let io = null;

  const ICON = {
    lock: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 14.67c-.37 0-.68-.13-.94-.4a1.28 1.28 0 0 1-.4-.94V6.67c0-.37.14-.68.4-.94.26-.27.57-.4.94-.4h.67V4c0-.92.32-1.7.97-2.36A3.2 3.2 0 0 1 8 .67c.92 0 1.7.32 2.36.97.65.65.97 1.44.97 2.36v1.33H12c.37 0 .68.13.94.4.27.26.4.57.4.94v6.66c0 .37-.13.68-.4.94-.26.27-.57.4-.94.4H4Zm0-1.34h8V6.67H4v6.66Zm4-2c.37 0 .68-.13.94-.39.26-.26.4-.57.4-.94s-.14-.68-.4-.94A1.28 1.28 0 0 0 8 8.67c-.37 0-.68.13-.94.39-.27.26-.4.57-.4.94s.13.68.4.94c.26.26.57.4.94.4ZM6 5.33h4V4c0-.56-.2-1.03-.58-1.42A1.93 1.93 0 0 0 8 2c-.56 0-1.03.2-1.42.58C6.19 2.97 6 3.44 6 4v1.33Z"/></svg>',
    open: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M6 3.5V5h4.94L3.47 12.47l1.06 1.06L12 6.06V11h1.5V3.5H6Z"/></svg>',
    expand: '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9"/></svg>',
    play: '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path fill="currentColor" d="M4 2.5v11l9-5.5-9-5.5Z"/></svg>',
    arrow: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M8 24h32M28 12l12 12-12 12"/></svg>'
  };

  // ------------------------------------------------------------ tabs
  // One tab per company. A company with several projects opens a menu of them.
  let pill = null;
  let groups = [];          // [{ name, items: [project index] }]
  const menu = document.createElement('div');
  menu.className = 'pf__menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  shell.appendChild(menu);
  let menuFrom = null;

  function buildTabs() {
    groups = [];
    P.forEach((p, i) => {
      const name = p.company || p.client || p.name;
      let g = groups.find(x => x.name === name);
      if (!g) groups.push(g = { name, items: [] });
      g.items.push(i);
    });
    tabs.innerHTML = '<span class="pf__pill" aria-hidden="true"></span>' + groups.map((g, n) => g.items.length > 1
      ? `<button class="pf__tab pf__tab--menu" type="button" data-g="${n}" aria-haspopup="menu" aria-expanded="false" aria-selected="false"><small>${pad(n + 1)}</small>${esc(g.name)}<svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>`
      : `<button class="pf__tab" type="button" role="tab" data-i="${g.items[0]}" aria-selected="false"><small>${pad(n + 1)}</small>${esc(g.name)}</button>`).join('');
    pill = $('.pf__pill');
  }
  function selectTab(i) {
    tabs.querySelectorAll('.pf__tab').forEach(t => {
      const on = t.dataset.g != null ? groups[+t.dataset.g].items.includes(i) : +t.dataset.i === i;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    placePill();
  }
  function placePill() {
    const t = tabs.querySelector('[aria-selected="true"]');
    if (!t || !pill) return;
    pill.style.width = t.offsetWidth + 'px';
    pill.style.transform = `translateX(${t.offsetLeft}px)`;
  }

  function openMenu(btn) {
    const g = groups[+btn.dataset.g];
    menuFrom = btn;
    btn.setAttribute('aria-expanded', 'true');
    menu.innerHTML = `<p class="pf__menu-head">${esc(g.name)}</p>` + g.items.map(i =>
      `<button type="button" role="menuitem" data-i="${i}" class="${i === current ? 'is-on' : ''}">${esc(P[i].name)}</button>`).join('');
    menu.hidden = false;
    const r = btn.getBoundingClientRect(), s = shell.getBoundingClientRect();
    menu.style.top = (r.bottom - s.top + 8) + 'px';
    menu.style.left = Math.max(8, Math.min(r.left - s.left, s.width - menu.offsetWidth - 8)) + 'px';
    if (!reduceMotion) menu.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    (menu.querySelector('.is-on') || menu.querySelector('[data-i]')).focus({ preventScroll: true });
  }
  function closeMenu(refocus) {
    if (menu.hidden) return;
    menu.hidden = true;
    if (menuFrom) { menuFrom.setAttribute('aria-expanded', 'false'); if (refocus) menuFrom.focus({ preventScroll: true }); }
    menuFrom = null;
  }

  tabs.addEventListener('click', e => {
    const t = e.target.closest('.pf__tab');
    if (!t) return;
    if (t.dataset.g != null) { if (menuFrom === t) closeMenu(); else { closeMenu(); openMenu(t); } return; }
    closeMenu();
    show(+t.dataset.i);
  });
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    closeMenu(true);
    show(+b.dataset.i);
  });
  menu.addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...menu.querySelectorAll('[data-i]')];
    const k = items.indexOf(document.activeElement);
    items[(k + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
  });
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('.pf__tab--menu')) closeMenu(); });
  window.addEventListener('resize', () => { placePill(); closeMenu(); });
  tabs.addEventListener('scroll', () => closeMenu(), { passive: true });

  // ------------------------------------------------------------ story
  function spotStyle(h) { return `--x:${(h[0] / 440 * 100).toFixed(2)}%;--y:${(h[1] / 520 * 100).toFixed(2)}%`; }

  const stepImages = p => p.flow.some(s => s.image);
  const stepImage = (p, k) => { for (let n = k; n >= 0; n--) if (p.flow[n] && p.flow[n].image) return p.flow[n].image; return p.image; };

  // A project "plays" only when there is something real to play: its own screens or a live prototype.
  const playable = p => stepImages(p) || !!p.prototype;

  function visual(p, cls, label, shot) {
    const art = shot && p.image
      ? `<img class="pf-visual__img is-${p.imageFit || 'contain'}" src="${esc(p.image)}" alt="${esc(p.name)} product screens" ${p.imageBg ? `style="background:${esc(p.imageBg)}"` : ''}>`
      : !shot && stepImages(p)
        ? `<img class="pf-visual__img is-step" src="${esc(stepImage(p, 0))}" alt="">`
        : `${p.svg}<span class="pf-spot" style="${spotStyle(p.hotspots[0])}" aria-hidden="true"></span>`;
    const device = shot && p.image && (p.imageFit || 'contain') === 'contain' && !p.imageBg;
    const classes = `pf-visual ${cls || ''} ${p.light ? 'pf-light' : ''} ${device ? 'is-device' : ''} ${device && p.imageWide ? 'is-wide' : ''}`;
    if (playable(p)) return `<button class="${classes}" type="button" data-proto data-cursor="expand" aria-label="${esc(label)}">
      ${art}
      <span class="pf-visual__play"><i>${ICON.play}</i>${p.prototype && !stepImages(p) ? 'Open the prototype' : 'Play the flow'}</span>
    </button>`;
    // No screens to walk through: the real shot just enlarges, and a drawn scene stays decoration.
    if (shot && p.image) return `<button class="${classes}" type="button" data-zoom="${esc(p.image)}" data-cap="${esc(p.name)}" data-cursor="expand" aria-label="Enlarge the ${esc(p.name)} screens">
      ${art}
      <span class="pf-visual__play"><i>${ICON.expand}</i>View larger</span>
    </button>`;
    return `<div class="${classes} is-static" aria-hidden="true">${art}</div>`;
  }

  function beat(b) {
    const imgs = b.images || [];
    const media = imgs.length ? `<div class="pf-beat__media ${imgs.length > 1 ? 'is-gallery' : ''}">${imgs.map(m => `<figure>
        <button class="pf-shot" type="button" data-zoom="${esc(m.src)}" data-cap="${esc(m.caption || '')}" data-cursor="expand" aria-label="Enlarge: ${esc(m.caption || 'image')}"><img src="${esc(m.src)}" alt="${esc(m.caption || '')}" loading="lazy"></button>
        ${m.caption ? `<figcaption>${esc(m.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : '';
    const body = `<div class="pf-beat__text">
        ${b.kicker ? `<p class="pf-beat__kicker">${esc(b.kicker)}</p>` : ''}
        ${b.title ? `<h3>${esc(b.title)}</h3>` : ''}
        ${b.quote ? `<blockquote class="pf-quote">“${esc(b.quote)}”</blockquote>` : ''}
        ${(b.text || []).map(t => `<p>${esc(t)}</p>`).join('')}
        ${b.list ? `<ul class="pf-beat__list">${b.list.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
        ${b.callout ? `<p class="pf-callout">${esc(b.callout)}</p>` : ''}
      </div>`;
    return `<article class="pf-beat ${media ? 'has-media' : ''} ${b.quote ? 'is-quote' : ''} ${imgs.length > 1 ? 'is-wide' : ''}" data-reveal>${body}${media}</article>`;
  }

  function render(p, i) {
    const next = P[(i + 1) % P.length];
    let k = 0;
    const name = p.name.split(' ').map(w => `<span class="pf-word">${[...w].map(c => `<span style="animation-delay:${80 + (k++) * 30}ms">${esc(c)}</span>`).join('')}</span>`).join(' ');
    const meta = [['Role', p.role], ['Platform', p.platform], ['When', p.period]].filter(m => m[1]);
    let ch = 0;
    const label = t => `${pad(++ch)}<b>${t}</b>`;
    const caseLink = p.caseStudy
      ? `<a class="cta" href="${esc(p.caseStudy)}" target="_blank" rel="noopener"><span class="cta__track"><svg class="cta__icon" width="16" height="16" aria-hidden="true"><use href="#i-news"/></svg><span class="cta__label">Read the full case study</span><svg class="cta__icon" width="16" height="16" aria-hidden="true"><use href="#i-open"/></svg></span></a>`
      : '';
    return `
      <section class="pf-hero">
        <div>
          <p class="pf-hero__count">${p.logo ? `<img src="${esc(p.logo)}" alt="" width="32" height="32">` : ''}${p.client ? `<span>${esc(p.client)}</span>` : ''}${pad(i + 1)} / ${pad(P.length)}</p>
          <h2 class="pf-hero__name ${p.name.length > 14 ? 'is-long' : ''}" id="pf-title">${name}</h2>
          <p class="pf-hero__summary" data-reveal>${esc(p.summary)}</p>
          <dl class="pf-meta" data-reveal>${meta.map(m => `<div><dt>${m[0]}</dt><dd>${esc(m[1])}</dd></div>`).join('')}</dl>
          <ul class="tags" data-reveal aria-label="Tags">${p.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
          <p class="pf-scroll-hint" aria-hidden="true"><i></i>Scroll for the story</p>
        </div>
        ${visual(p, 'pf-visual--hero', `Open the ${p.name} prototype`, true)}
      </section>

      <section class="pf-ch" data-reveal>
        <p class="pf-ch__label">${label('Challenge')}</p>
        <p class="pf-challenge">${esc(p.challenge)}</p>
      </section>

      ${p.story && p.story.length ? `<section class="pf-ch pf-ch--story">
        <p class="pf-ch__label" data-reveal>${label('Case study')}</p>
        <div class="pf-beats">${p.story.map(beat).join('')}</div>
      </section>` : ''}

      <section class="pf-ch">
        <p class="pf-ch__label" data-reveal>${label('The flow')}</p>
        <div class="pf-flow ${playable(p) ? '' : 'is-text'}">
          <ol class="pf-steps" data-reveal>
            <li class="pf-steps__run" aria-hidden="true"></li>
            ${p.flow.map((s, k) => `<li><button class="pf-step" type="button" data-step="${k}">
              <span class="pf-step__n">${pad(k + 1)}</span>
              <span><span class="pf-step__t">${esc(s.title)}</span><span class="pf-step__d">${esc(s.text)}</span></span>
            </button></li>`).join('')}
          </ol>
          ${playable(p) ? visual(p, 'pf-visual--flow', `Walk through the ${p.name} flow`) : ''}
        </div>
      </section>

      ${p.metrics.length ? `<section class="pf-ch" data-reveal>
        <p class="pf-ch__label">${label('Impact')}</p>
        <div>
          <div class="pf-impact" role="group" aria-label="Impact figures">
            ${p.metrics.map((m, k) => `<span class="pf-metric">
              <span class="pf-metric__tag ${m.verified ? 'is-verified' : ''}">${m.verified ? 'Verified' : 'Estimated'}</span>
              <span class="pf-metric__v" data-k="${k}">00%</span>
              <span class="pf-metric__bar" aria-hidden="true"><i></i></span>
              <span class="pf-metric__l">${esc(m.label)}</span>
              <span class="pf-metric__n">${esc(m.note)}</span>
            </span>`).join('')}
          </div>
          ${p.metrics.some(m => !m.verified) ? '<p class="pf-impact__note">Figures are estimates unless marked as verified.</p>' : ''}
        </div>
      </section>` : ''}

      <section class="pf-ch" data-reveal>
        <p class="pf-ch__label">${label('Outcomes')}</p>
        <ul class="pf-outcomes">${p.outcomes.map((o, k) => `<li><span>${pad(k + 1)}</span>${esc(o)}</li>`).join('')}</ul>
      </section>

      ${caseLink ? `<section class="pf-ch" data-reveal><p class="pf-ch__label">${label('Full case study')}</p><div class="pf-case"><p>The full story, with research, iterations and decisions along the way.</p>${caseLink}</div></section>` : ''}

      <button class="pf-next" type="button" data-next aria-label="Next project: ${esc(next.name)}">
        <span><small>Next project</small><b>${esc(next.name)}</b></span>${ICON.arrow}
      </button>`;
  }

  function show(i, instant) {
    if (i === current) return;
    const p = P[i];
    const swap = () => {
      stopAll();
      current = i;
      root.style.setProperty('--accent', p.accent);
      root.style.setProperty('--scene-bg', p.bg);
      root.classList.toggle('pf-light-accent', !!p.light);
      story.innerHTML = render(p, i);
      story.classList.remove('is-leaving');
      if (!reduceMotion) { story.classList.remove('is-entering'); void story.offsetWidth; story.classList.add('is-entering'); }
      scroller.scrollTop = 0;
      onScroll();
      selectTab(i);
      const sel = tabs.querySelector('[aria-selected="true"]');
      if (sel) sel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      wire(p);
      const h = '#portfolio/' + p.id;
      if (location.hash !== h) history.replaceState(null, '', h);
    };
    if (instant || reduceMotion || current < 0) swap();
    else { story.classList.add('is-leaving'); setTimeout(swap, 220); }
  }

  function wire(p) {
    // reveal on scroll
    io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { root: scroller, threshold: 0.15 });
    story.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));

    // visuals tilt with the pointer
    story.querySelectorAll('.pf-visual').forEach(v => {
      v.addEventListener('pointermove', e => {
        if (reduceMotion || e.pointerType !== 'mouse') return;
        const r = v.getBoundingClientRect();
        v.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 8 + 'deg');
        v.style.setProperty('--rx', ((e.clientY - r.top) / r.height - 0.5) * -8 + 'deg');
      });
      v.addEventListener('pointerleave', () => { v.style.removeProperty('--rx'); v.style.removeProperty('--ry'); });
    });

    // flow: auto-advance while visible, hover or click to pick a step
    const steps = [...story.querySelectorAll('.pf-step')];
    const run = $('.pf-steps__run', story);
    const flowSpot = $('.pf-visual--flow .pf-spot', story);
    const flowImg = $('.pf-visual--flow .pf-visual__img', story);
    let at = 0, paused = false;
    function go(k) {
      at = k;
      steps.forEach((s, n) => { s.classList.toggle('is-on', n === k); s.classList.toggle('is-done', n < k); });
      const s = steps[k];
      run.style.setProperty('--run', (s.offsetTop + 10) + 'px');
      if (flowSpot) flowSpot.setAttribute('style', spotStyle(p.hotspots[k] || p.hotspots[0]));
      if (flowImg) {
        const src = stepImage(p, k);
        if (flowImg.getAttribute('src') !== src) {
          if (reduceMotion) flowImg.src = src;
          else flowImg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 }).onfinish = () => {
            flowImg.src = src;
            flowImg.animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
          };
        }
      }
    }
    go(0);
    steps.forEach((s, k) => {
      s.addEventListener('mouseenter', () => { paused = true; go(k); });
      s.addEventListener('mouseleave', () => { paused = false; });
      if (playable(p)) s.addEventListener('click', () => openProto(k));
    });
    const flowIO = new IntersectionObserver(([e]) => {
      clearInterval(flowTimer);
      if (e.isIntersecting && !reduceMotion) flowTimer = setInterval(() => { if (!paused) go((at + 1) % steps.length); }, 2400);
    }, { root: scroller, threshold: 0.3 });
    flowIO.observe($('.pf-flow', story));
    tickers.push({ stop: () => flowIO.disconnect() });

    story.querySelectorAll('[data-proto]').forEach(v => v.addEventListener('click', () => openProto(v.classList.contains('pf-visual--flow') ? at : 0)));
    $('[data-next]', story).addEventListener('click', () => show((current + 1) % P.length));
    story.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => openZoom(b)));

    startNumbers(p);
  }

  // ------------------------------------------------------------ numbers
  // Each value flickers briefly, then settles character by character on the real figure.
  // A metric with no figure in the vault keeps drifting instead of showing a made-up number.
  function startNumbers(p) {
    const vals = [...story.querySelectorAll('.pf-metric__v')];
    const figures = real && real[p.id];
    vals.forEach((el, k) => {
      const barEl = el.parentNode.querySelector('.pf-metric__bar i');
      if (figures && figures[k] != null) { settle(el, String(figures[k]), barEl); return; }
      let v = 10 + Math.random() * 80, dir = Math.random() < 0.5 ? -1 : 1, last = 0, raf = 0, alive = true;
      const sign = Math.random() < 0.5 ? '+' : '';
      const frame = t => {
        if (!alive) return;
        if (t - last > (reduceMotion ? 1600 : 70 + k * 15)) {
          last = t;
          v += dir * (Math.random() * 6) + (Math.random() - 0.5) * 3;
          if (v > 96 || v < 4 || Math.random() < 0.04) dir *= -1;
          v = Math.max(1, Math.min(99, v));
          el.textContent = sign + Math.round(v) + '%';
          barEl.style.setProperty('--w', v + '%');
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      tickers.push({ el, stop: () => { alive = false; cancelAnimationFrame(raf); } });
    });
  }

  function settle(el, target, barEl, quiet) {
    el.classList.add('is-real');
    const num = parseFloat(target.replace(/[^\d.]/g, ''));
    if (barEl) barEl.style.setProperty('--w', (target.includes('%') && num <= 100 ? num : 100) + '%');
    if (quiet || reduceMotion) { el.textContent = target; return; }
    const chars = [...target];
    const start = performance.now();
    const frame = t => {
      const done = Math.floor((t - start) / 70);
      el.textContent = chars.map((c, n) => n < done || !/\d/.test(c) ? c : String(Math.floor(Math.random() * 10))).join('');
      if (done < chars.length) requestAnimationFrame(frame);
      else el.textContent = target;
    };
    requestAnimationFrame(frame);
  }

  function stopAll() {
    tickers.forEach(t => t.stop());
    tickers = [];
    clearInterval(flowTimer);
    if (io) io.disconnect();
  }

  // ------------------------------------------------------------ password gate
  const pass = $('.pf-pass');
  $('.pf-pass__icon').innerHTML = ICON.lock;
  const input = $('.pf-pass input');
  const go = $('.pf-pass__go');
  const msg = $('.pf-pass__msg');

  const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  let vaultReq = null;
  function loadVault() {
    if (window.PORTFOLIO_VAULT) return Promise.resolve(window.PORTFOLIO_VAULT);
    if (!vaultReq) vaultReq = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = VAULT_SRC;
      s.onload = () => window.PORTFOLIO_VAULT ? resolve(window.PORTFOLIO_VAULT) : reject(new Error('missing'));
      s.onerror = () => { vaultReq = null; reject(new Error('missing')); };
      document.head.appendChild(s);
    });
    return vaultReq;
  }

  async function decrypt(password) {
    if (!(window.crypto && crypto.subtle)) throw new Error('unavailable');
    const L = await loadVault();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(L.salt), iterations: L.iter },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let out;
    try { out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(L.iv) }, key, fromB64(L.ct)); }
    catch (e) { throw new Error('wrong'); }
    return JSON.parse(new TextDecoder().decode(out));
  }

  function openGate() {
    root.classList.add('is-gated');
    lockLayer.hidden = false;
    pass.classList.remove('is-wrong');
    msg.textContent = '';
    input.value = '';
    if (!reduceMotion) pass.animate([{ opacity: 0, transform: 'translateY(16px) scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    setTimeout(() => input.focus(), 30);
  }

  async function unlockWith(pw, silent) {
    try {
      const data = await decrypt(pw);
      P = data.projects || [];
      real = data.figures || {};
      try { sessionStorage.setItem('pf-pass', pw); } catch (e) { /* private mode: ask again next time */ }
      return P.length > 0;
    } catch (e) {
      if (!silent) {
        pass.classList.remove('is-wrong'); void pass.offsetWidth; pass.classList.add('is-wrong');
        msg.textContent = e.message === 'unavailable' ? 'This browser can’t open the portfolio.'
          : e.message === 'missing' ? 'The portfolio couldn’t load. Check your connection and try again.'
          : 'That’s not it. Try again?';
        input.select();
      }
      return false;
    }
  }

  function enter() {
    closeMenu();
    lockLayer.hidden = true;
    root.classList.remove('is-gated');
    buildTabs();
    current = -1;
    show(Math.max(0, P.findIndex(p => p.id === pending)), true);
    shell.focus({ preventScroll: true });
  }

  $('.pf-pass form').addEventListener('submit', async e => {
    e.preventDefault();
    if (!input.value) return;
    go.disabled = true; go.textContent = 'Checking…';
    const ok = await unlockWith(input.value);
    go.disabled = false; go.textContent = 'Open';
    if (ok) enter();
  });

  // Dismissing the gate closes the portfolio: there is nothing behind it to see.
  lockLayer.addEventListener('click', e => { if (e.target.closest('[data-pf-dismiss]')) close(); });

  // ------------------------------------------------------------ prototype viewer
  const stage = $('.pf-proto__stage');
  let pAt = 0;

  function openProto(k) {
    const p = P[current];
    protoLayer.hidden = false;
    // Real screens make the walk-through the main view; the Figma file is always one click away.
    // A live Figma embed is only used when there are no screens and the page isn't framed
    // (framed previews can't embed other sites).
    const embed = p.prototype && !stepImages(p) && window.top === window.self;
    $('.pf-proto__bar p').innerHTML = `<b>${esc(p.name)}</b> · ${embed ? 'Prototype' : 'Flow walk-through'}`;
    const ext = $('.pf-proto__ext');
    ext.hidden = !p.prototype;
    if (p.prototype) ext.href = p.prototype;
    if (embed) {
      stage.classList.add('is-embed');
      stage.innerHTML = `<iframe title="${esc(p.name)} prototype" allowfullscreen src="https://www.figma.com/embed?embed_host=share&amp;url=${encodeURIComponent(p.prototype)}"></iframe>`;
    } else {
      stage.classList.remove('is-embed');
      stage.innerHTML = `
        <div class="pf-proto__screen">
          ${stepImages(p)
            ? `<button class="pf-proto__device is-img" type="button" aria-label="Next step"><img src="${esc(stepImage(p, k || 0))}" alt=""></button>`
            : `<div class="pf-proto__device ${p.light ? 'pf-light' : ''}">${p.svg}<button class="pf-spot" type="button" aria-label="Next step"></button></div>`}
        </div>
        <div class="pf-proto__side">
          <div class="pf-proto__caption"></div>
          <div class="pf-proto__dots">${p.flow.map((s, n) => `<button type="button" data-dot="${n}" aria-label="Step ${n + 1}: ${esc(s.title)}"></button>`).join('')}</div>
          <div class="pf-proto__nav"><button type="button" data-prev>Back</button><button class="is-primary" type="button" data-fwd>Next</button></div>
          <p class="pf-proto__hint">${stepImages(p) ? 'Tap the screen' : 'Tap the pulsing spot'}, or use the arrow keys.</p>
        </div>`;
      protoStep(k || 0);
    }
    if (!reduceMotion) $('.pf-proto__panel').animate([{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    $('.pf-proto .modal__close').focus({ preventScroll: true });
  }

  function protoStep(k) {
    const p = P[current];
    if (!p || stage.classList.contains('is-embed') || protoLayer.hidden) return;
    const n = p.flow.length;
    pAt = Math.max(0, Math.min(n - 1, k));
    const s = p.flow[pAt];
    const cap = $('.pf-proto__caption', stage);
    cap.innerHTML = `<p class="pf-proto__count">Step ${pad(pAt + 1)} of ${pad(n)}</p><h4 class="pf-proto__title">${esc(s.title)}</h4><p class="pf-proto__text">${esc(s.text)}</p>`;
    cap.style.animation = 'none'; void cap.offsetWidth; cap.style.animation = '';
    const spot = $('.pf-proto__device .pf-spot', stage);
    if (spot) spot.setAttribute('style', spotStyle(p.hotspots[pAt] || p.hotspots[0]));
    const shot = $('.pf-proto__device.is-img img', stage);
    if (shot && shot.getAttribute('src') !== stepImage(p, pAt)) {
      shot.src = stepImage(p, pAt);
      if (!reduceMotion) shot.animate([{ opacity: 0, transform: 'translateX(16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    stage.querySelectorAll('[data-dot]').forEach((d, m) => d.classList.toggle('is-on', m === pAt));
    $('[data-prev]', stage).disabled = pAt === 0;
    $('[data-fwd]', stage).textContent = pAt === n - 1 ? 'Start over' : 'Next';
  }

  stage.addEventListener('click', e => {
    if (e.target.closest('[data-prev]')) protoStep(pAt - 1);
    else if (e.target.closest('[data-fwd], .pf-spot, .pf-proto__device.is-img')) protoStep(pAt === P[current].flow.length - 1 ? 0 : pAt + 1);
    else if (e.target.closest('[data-dot]')) protoStep(+e.target.closest('[data-dot]').dataset.dot);
  });

  function closeProto() {
    protoLayer.hidden = true;
    stage.innerHTML = '';
    const v = $('.pf-visual--hero', story);
    if (v) v.focus({ preventScroll: true });
  }

  protoLayer.addEventListener('click', e => { if (e.target.closest('[data-pf-dismiss]')) closeProto(); });

  // ------------------------------------------------------------ image zoom
  const zoom = document.createElement('div');
  zoom.className = 'pf-layer pf-zoom';
  zoom.hidden = true;
  zoom.setAttribute('role', 'dialog');
  zoom.setAttribute('aria-modal', 'true');
  zoom.setAttribute('aria-label', 'Enlarged image');
  zoom.innerHTML = '<div class="pf-layer__scrim" data-pf-dismiss></div><figure class="pf-zoom__fig"><img alt=""><figcaption></figcaption></figure><button class="modal__close pf-zoom__close" type="button" data-pf-dismiss aria-label="Close image"><kbd>Esc</kbd><span class="only-fine">to close</span><span class="only-touch">Close</span></button>';
  shell.appendChild(zoom);
  let zoomFrom = null;
  function openZoom(b) {
    zoomFrom = b;
    const im = $('img', zoom);
    im.src = b.dataset.zoom; im.alt = b.dataset.cap || '';
    $('figcaption', zoom).textContent = b.dataset.cap || '';
    zoom.hidden = false;
    if (!reduceMotion) {
      const r = b.getBoundingClientRect(), fig = $('.pf-zoom__fig', zoom).getBoundingClientRect();
      $('.pf-zoom__fig', zoom).animate([{ transform: `translate(${r.left + r.width / 2 - (fig.left + fig.width / 2)}px, ${r.top + r.height / 2 - (fig.top + fig.height / 2)}px) scale(${Math.max(0.1, r.width / fig.width)})`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    $('.pf-zoom__close', zoom).focus({ preventScroll: true });
  }
  function closeZoom() {
    zoom.hidden = true;
    if (zoomFrom && zoomFrom.isConnected) zoomFrom.focus({ preventScroll: true });
    zoomFrom = null;
  }
  zoom.addEventListener('click', e => { if (e.target.closest('[data-pf-dismiss]') || e.target.closest('.pf-zoom__fig')) closeZoom(); });

  // ------------------------------------------------------------ open / close
  function onScroll() {
    const max = scroller.scrollHeight - scroller.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? scroller.scrollTop / max : 0})`;
  }
  scroller.addEventListener('scroll', onScroll, { passive: true });

  async function open(id, from) {
    opener = from || null;
    pending = id || null;
    root.hidden = false;
    document.documentElement.classList.add('modal-open');
    if (!reduceMotion) shell.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    if (P.length) { enter(); return; }
    // a password entered earlier in this tab still works
    let saved = null;
    try { saved = sessionStorage.getItem('pf-pass'); } catch (e) { /* storage blocked */ }
    if (saved && await unlockWith(saved, true)) { if (!root.hidden) enter(); return; }
    openGate();
  }

  function close() {
    if (root.hidden) return;
    const done = () => {
      root.hidden = true;
      stopAll();
      story.innerHTML = '';
      current = -1;
      if (!(window.LandingModal && window.LandingModal.open)) document.documentElement.classList.remove('modal-open');
    };
    lockLayer.hidden = true;
    root.classList.remove('is-gated');
    protoLayer.hidden = true;
    zoom.hidden = true;
    stage.innerHTML = '';
    if (location.hash.startsWith('#portfolio')) history.replaceState(null, '', location.pathname + location.search);
    if (opener) opener.focus({ preventScroll: true });
    if (reduceMotion) { done(); return; }
    const a = shell.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(24px)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = () => { a.cancel(); done(); };
  }

  $('[data-pf-close]').addEventListener('click', close);

  document.querySelectorAll('[data-portfolio]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault();
    open(b.dataset.portfolio, b);
  }));

  function focusables(el) {
    return [...el.querySelectorAll('a[href], button:not([disabled]), input, iframe, [tabindex]:not([tabindex="-1"])')]
      .filter(n => !n.closest('[hidden]') && n.getClientRects().length);
  }

  document.addEventListener('keydown', e => {
    if (root.hidden) return;
    if (!menu.hidden && (e.key === 'Escape' || e.key === 'Tab')) { e.preventDefault(); e.stopPropagation(); closeMenu(true); return; }
    const top = !zoom.hidden ? zoom : !lockLayer.hidden ? lockLayer : !protoLayer.hidden ? protoLayer : shell;
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (top === zoom) closeZoom(); else if (top === protoLayer) closeProto(); else close();
      return;
    }
    if (top === protoLayer && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault(); protoStep(pAt + (e.key === 'ArrowRight' ? 1 : -1)); return;
    }
    if (top === shell && e.target.tagName !== 'INPUT' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.closest('.pf__tabs')) {
      e.preventDefault();
      show((current + (e.key === 'ArrowRight' ? 1 : P.length - 1)) % P.length);
      const sel = tabs.querySelector('[aria-selected="true"]'); if (sel) sel.focus();
      return;
    }
    if (e.key === 'Tab') {
      const f = focusables(top);
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !top.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !top.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    }
  }, true);

  // deep links: /#portfolio or /#portfolio/sensei
  const m = location.hash.match(/^#portfolio(?:\/([\w-]+))?$/);
  if (m) open(m[1], document.querySelector('[data-portfolio]'));

  window.LandingPortfolio = { open, close, get isOpen() { return !root.hidden; } };
})();
