/* Portfolio: one page per company, behind a password.
 *
 *  - Nothing about the work ships in readable form. Text, screens, figures and prototype
 *    links live in assets/portfolio/vault.enc.js, AES-GCM encrypted (tools/lock-portfolio.mjs),
 *    and the vault is only fetched once someone opens the portfolio.
 *  - The password opens everything at once.
 *  - Each company page: intro, a sticky nav of its projects, a bento of highlights, one
 *    section per project (main image, challenge, case study, flow, impact, outcomes), and
 *    an album of the screens at the end.
 *  - The main image (or "Open prototype") opens the Figma prototype in an overlay.
 *
 * Opens from the Portfolio pill and from links like /#portfolio/sensei.
 */
(function () {
  'use strict';

  let P = [];               // projects, once the vault is open
  let C = [];               // companies: { name, items: [project index] }
  const root = document.getElementById('pf');
  if (!root) return;
  const VAULT_SRC = root.dataset.vault || 'assets/portfolio/vault.enc.js';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = root) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const framed = window.top !== window.self;

  const shell = $('.pf__shell');
  const tabs = $('.pf__tabs');
  tabs.hidden = true; // companies are picked from the list now, not from the bar
  const brand = $('.pf__brand');
  const LENS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  let shelf = false;        // which list: by hand (false) or built with AI (true)
  brand.addEventListener('click', e => { if (e.target.closest('[data-crumb]')) showList(shelf); });
  const scroller = $('.pf__scroll');
  const story = $('.pf__story');
  // The shelves double as the breadcrumb: on a company page the other shelf folds away
  // and "/ Company" slides in next to the one you came from.
  const crumbs = document.createElement('nav');
  crumbs.className = 'pf-crumbs';
  crumbs.setAttribute('aria-label', 'Where you are');
  story.before(crumbs);
  const bar = $('.pf__progress span');
  const lockLayer = $('.pf-lock');
  const protoLayer = $('.pf-proto');

  let current = -1;         // company index
  let opener = null;
  let real = null;          // real figures, from the vault
  let pending = null;       // project id to show once unlocked
  let cleanups = [];        // observers and timers of the page on screen
  let gallery = [];         // every screen of the company on screen: [{ src, cap }]

  const ICON = {
    lock: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 14.67c-.37 0-.68-.13-.94-.4a1.28 1.28 0 0 1-.4-.94V6.67c0-.37.14-.68.4-.94.26-.27.57-.4.94-.4h.67V4c0-.92.32-1.7.97-2.36A3.2 3.2 0 0 1 8 .67c.92 0 1.7.32 2.36.97.65.65.97 1.44.97 2.36v1.33H12c.37 0 .68.13.94.4.27.26.4.57.4.94v6.66c0 .37-.13.68-.4.94-.26.27-.57.4-.94.4H4Zm0-1.34h8V6.67H4v6.66Zm4-2c.37 0 .68-.13.94-.39.26-.26.4-.57.4-.94s-.14-.68-.4-.94A1.28 1.28 0 0 0 8 8.67c-.37 0-.68.13-.94.39-.27.26-.4.57-.4.94s.13.68.4.94c.26.26.57.4.94.4ZM6 5.33h4V4c0-.56-.2-1.03-.58-1.42A1.93 1.93 0 0 0 8 2c-.56 0-1.03.2-1.42.58C6.19 2.97 6 3.44 6 4v1.33Z"/></svg>',
    expand: '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9"/></svg>',
    play: '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path fill="currentColor" d="M4 2.5v11l9-5.5-9-5.5Z"/></svg>',
    arrow: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M8 24h32M28 12l12 12-12 12"/></svg>',
    left: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" d="M10 3 5 8l5 5"/></svg>',
    right: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" d="m6 3 5 5-5 5"/></svg>'
  };

  // ------------------------------------------------------------ data helpers
  const byId = id => P.find(p => p.id === id);
  const companyOf = i => C.findIndex(c => c.items.includes(i));
  const protos = p => p.prototypes || (p.prototype ? [{ label: 'Prototype', url: p.prototype }] : []);
  const stepImages = p => p.flow.some(s => s.image);
  const stepImage = (p, k) => { for (let n = k; n >= 0; n--) if (p.flow[n] && p.flow[n].image) return p.flow[n].image; return p.image; };
  function spotStyle(h) { return `--x:${(h[0] / 440 * 100).toFixed(2)}%;--y:${(h[1] / 520 * 100).toFixed(2)}%`; }

  // every screen of a company, in reading order, once each
  function screensOf(c) {
    const out = [], seen = new Set();
    const add = (src, cap) => { if (src && !seen.has(src)) { seen.add(src); out.push({ src, cap: cap || '' }); } };
    c.items.forEach(i => {
      const p = P[i];
      add(p.image, p.name);
      (p.story || []).forEach(b => (b.images || []).forEach(m => m.bento !== false && add(m.src, m.caption)));
      p.flow.forEach(s => add(s.image, s.title));
      if (p.compare) { add(p.compare.before, 'Before'); add(p.compare.after, 'After'); }
      (p.jobs || []).forEach(j => j.screens.forEach(sc => add(sc.src, sc.title)));
    });
    return out;
  }

  // ------------------------------------------------------------ tabs: one per company
  let pill = null;
  function buildTabs() {
    C = [];
    P.forEach((p, i) => {
      const name = p.company || p.client || p.name;
      let c = C.find(x => x.name === name);
      if (!c) C.push(c = { name, items: [], ai: false });
      c.items.push(i);
      if (p.ai) c.ai = true;
    });
    // two shelves: the work made by hand, then what was built with AI; numbered within each
    C = [...C.filter(c => !c.ai), ...C.filter(c => c.ai)];
    C.forEach(c => { const g = C.filter(x => x.ai === c.ai); c.n = g.indexOf(c); c.of = g.length; });
    tabs.innerHTML = '<span class="pf__pill" aria-hidden="true"></span>' + C.map((c, n) =>
      `<button class="pf__tab" type="button" role="tab" data-c="${n}" data-ai="${c.ai}" aria-selected="false"><small>${pad(c.n + 1)}</small>${esc(c.name)}</button>`).join('');
    pill = $('.pf__pill');
  }
  // next and previous stay on the current shelf
  const step = d => { const g = C.filter(c => c.ai === C[current].ai); return C.indexOf(g[(g.indexOf(C[current]) + d + g.length) % g.length]); };
  function showGroup() {
    const ai = current >= 0 ? C[current].ai : shelf;
    if (current >= 0) shelf = ai;
    brand.innerHTML = '<img src="assets/crown.gif" alt="" width="24" height="24"><b>Projects</b>';
    if (!crumbs.firstChild) {
      crumbs.innerHTML = `<div class="pf-crumbs__trail">${[[false, 'Handcrafted'], [true, 'Built with AI']].map(([a, l]) =>
        `<span class="pf-crumbs__shelf" data-for="${a}"><button type="button" data-shelf="${a}">${l}<sup>${C.filter(c => c.ai === a).length}</sup></button></span>`).join('')}
        <span class="pf-crumbs__co"><i aria-hidden="true">/</i><b></b></span></div>
        <button class="pf__find" type="button" data-find aria-label="Search the portfolio">${LENS}<span>Search</span></button>`;
      crumbs.addEventListener('click', e => {
        const b = e.target.closest('[data-shelf]');
        if (b) showList(b.dataset.shelf === 'true');
        else if (e.target.closest('[data-find]')) openFind();
      });
    }
    const deep = current >= 0;
    crumbs.classList.toggle('is-deep', deep);
    if (deep) $('.pf-crumbs__co b', crumbs).textContent = C[current].name;
    crumbs.querySelectorAll('.pf-crumbs__shelf').forEach(w => {
      const on = (w.dataset.for === 'true') === ai, b = $('button', w);
      w.classList.toggle('is-on', on);
      b.setAttribute('aria-current', on ? (deep ? 'false' : 'page') : 'false');
      if (deep && !on) b.tabIndex = -1; else b.removeAttribute('tabindex');
      b.setAttribute('aria-label', deep && on ? `Back to ${b.firstChild.textContent}` : b.firstChild.textContent);
    });
    tabs.querySelectorAll('.pf__tab').forEach(t => { t.hidden = (t.dataset.ai === 'true') !== ai; });
  }
  function placePill() {
    const t = tabs.querySelector('[aria-selected="true"]');
    if (!t || !pill) return;
    pill.style.width = t.offsetWidth + 'px';
    pill.style.transform = `translateX(${t.offsetLeft}px)`;
  }
  tabs.addEventListener('click', e => {
    const t = e.target.closest('.pf__tab');
    if (t) show(+t.dataset.c);
  });
  window.addEventListener('resize', placePill);

  // ------------------------------------------------------------ building blocks
  function letters(text) {
    let k = 0;
    return text.split(' ').map(w => `<span class="pf-word">${[...w].map(c => `<span style="animation-delay:${80 + (k++) * 30}ms">${esc(c)}</span>`).join('')}</span>`).join(' ');
  }

  // a sentence with one phrase lit up
  function mark(text, m) {
    const i = m ? text.indexOf(m) : -1;
    return i < 0 ? esc(text) : `${esc(text.slice(0, i))}<mark>${esc(m)}</mark>${esc(text.slice(i + m.length))}`;
  }

  function zoomBtn(src, cap, inner, cls) {
    return `<button class="${cls || 'pf-shot'}" type="button" data-zoom="${esc(src)}" data-cap="${esc(cap || '')}" data-cursor="expand" aria-label="Enlarge: ${esc(cap || 'image')}">${inner}</button>`;
  }

  function beat(b) {
    const imgs = b.images || [];
    const media = imgs.length ? `<div class="pf-beat__media ${imgs.length > 1 ? 'is-gallery' : ''}">${imgs.map(m => `<figure>
        ${zoomBtn(m.src, m.caption, `<img src="${esc(m.src)}" alt="${esc(m.caption || '')}" loading="lazy">`)}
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

  // the project's main image: opens the prototype
  function heroVisual(p) {
    const has = protos(p).length;
    if (p.image && p.device) {
      const bar = p.device === 'laptop' && p.deviceChrome !== false
        ? `<span class="pf-dev__bar" aria-hidden="true"><i></i><i></i><i></i><b>${esc(p.deviceUrl || '')}</b></span>` : '';
      return `<button class="pf-visual pf-visual--hero pf-dev pf-dev--${esc(p.device)} ${p.android ? 'is-android' : ''}" type="button" data-proto="${esc(p.id)}" data-cursor="expand" aria-label="Open the ${esc(p.name)} prototype">
        <span class="pf-dev__body"><span class="pf-dev__screen">${bar}<img class="pf-visual__img" src="${esc(p.image)}" alt="${esc(p.name)} product screen"></span></span>
        ${p.device === 'laptop' ? '<span class="pf-dev__base" aria-hidden="true"></span>' : ''}
        <span class="pf-visual__play"><i>${ICON.play}</i>${has ? 'Open prototype' : 'Prototype coming soon'}</span>
      </button>`;
    }
    if (!p.image) return `<div class="pf-visual pf-visual--hero is-static ${p.light ? 'pf-light' : ''}" aria-hidden="true">${p.svg || ''}</div>`;
    const device = (p.imageFit || 'contain') === 'contain' && !p.imageBg;
    return `<button class="pf-visual pf-visual--hero ${p.light ? 'pf-light' : ''} ${device ? 'is-device' : ''} ${device && p.imageWide ? 'is-wide' : ''}" type="button" data-proto="${esc(p.id)}" data-cursor="expand" aria-label="Open the ${esc(p.name)} prototype">
      ${p.heroVideo
        ? `<video class="pf-visual__img is-contain" src="${esc(p.heroVideo)}" muted loop playsinline autoplay preload="metadata" aria-label="${esc(p.name)} prototype, recorded" style="background:#0e0e0e"></video>`
        : `<img class="pf-visual__img is-${p.imageFit || 'contain'}" src="${esc(p.image)}" alt="${esc(p.name)} product screens" ${p.imageBg ? `style="background:${esc(p.imageBg)}"` : ''}>`}
      <span class="pf-visual__play"><i>${ICON.play}</i>${has ? 'Open prototype' : 'Prototype coming soon'}</span>
    </button>`;
  }

  // the flow's screen: steps swap it; click walks through the screens
  function flowVisual(p) {
    if (!stepImages(p)) return '';
    return `<button class="pf-visual pf-visual--flow" type="button" data-walk="${esc(p.id)}" data-cursor="expand" aria-label="Walk through the ${esc(p.name)} screens">
      <img class="pf-visual__img is-step" src="${esc(stepImage(p, 0))}" alt="">
      <span class="pf-visual__play"><i>${ICON.play}</i>Walk through</span>
    </button>`;
  }

  // the bento: six pieces that tell the company's story at a glance
  function bento(c) {
    const shots = screensOf(c);
    const tiles = [];
    shots.slice(0, 2).forEach(s => tiles.push({ kind: 'img', size: 'xl', ...s }));
    c.items.forEach(i => {
      const p = P[i], f = real && real[p.id];
      p.metrics.forEach((m, k) => { if (f && f[k] != null && tiles.filter(t => t.kind === 'stat').length < 2) tiles.push({ kind: 'stat', v: f[k], l: m.label, verified: m.verified }); });
    });
    const quote = c.items.map(i => (P[i].story || []).find(b => b.quote)).find(Boolean);
    if (quote) tiles.push({ kind: 'quote', size: 'wide', text: quote.quote });
    shots.slice(2, 4).forEach(s => { if (tiles.length < 6) tiles.push({ kind: 'img', size: 'xl', ...s }); });
    c.items.forEach(i => {
      const o = P[i].outcomes.find(o => !tiles.some(t => t.text === o));
      if (o && tiles.length < 6) tiles.push({ kind: 'note', l: P[i].name, text: o });
    });
    // fill whole rows of four: never leave a tile, or a hole, on its own
    const set = tiles.slice(0, 6);
    const cells = t => t.size === 'xl' ? 4 : t.size === 'wide' ? 2 : 1;
    let r = set.reduce((a, t) => a + cells(t), 0) % 4;
    for (let i = set.length - 1; r && i >= 0; i--) if (!set[i].size) { set[i].size = 'wide'; r = (r + 1) % 4; }
    while (r && set.length) { const t = set.pop(); r = (r - cells(t) + 4) % 4; }
    if (!set.length) return '';
    return `<section class="pf-bento" aria-label="Highlights">${set.map((t, n) => {
      const st = `style="--d:${n * 90}ms"`;
      if (t.kind === 'img') return zoomBtn(t.src, t.cap, `<img src="${esc(t.src)}" alt="" loading="lazy">${t.cap ? `<span class="pf-bento__cap">${esc(t.cap)}</span>` : ''}`, `pf-bento__tile is-img ${t.size ? 'is-' + t.size : ''}" ${st} data-reveal="`);
      if (t.kind === 'stat') return `<div class="pf-bento__tile is-stat ${t.size ? 'is-' + t.size : ''}" ${st} data-reveal><span class="pf-metric__tag ${t.verified ? 'is-verified' : ''}">${t.verified ? 'Verified' : 'Estimated'}</span><b class="pf-bento__v" data-settle="${esc(t.v)}">${esc(t.v)}</b><span>${esc(t.l)}</span></div>`;
      if (t.kind === 'quote') return `<blockquote class="pf-bento__tile is-quote is-wide" ${st} data-reveal>“${esc(t.text)}”</blockquote>`;
      return `<div class="pf-bento__tile is-note ${t.size ? 'is-' + t.size : ''}" ${st} data-reveal><small>${esc(t.l)}</small><p>${esc(t.text)}</p></div>`;
    }).join('')}</section>`;
  }

  function projectSection(p, k, multi, ci) {
    let ch = 0;
    const label = t => `${pad(++ch)}<b>${t}</b>`;
    const meta = [['Role', p.role], ['Platform', p.platform], ['When', p.period]].filter(m => m[1]);
    const f = real && real[p.id];
    const has = protos(p).length;
    const caseLink = p.caseStudy
      ? `<a class="cta" href="${esc(p.caseStudy)}" target="_blank" rel="noopener"><span class="cta__track"><svg class="cta__icon" width="16" height="16" aria-hidden="true"><use href="#i-news"/></svg><span class="cta__label">Read the full case study</span><svg class="cta__icon" width="16" height="16" aria-hidden="true"><use href="#i-open"/></svg></span></a>`
      : '';
    return `
      <section class="pf-proj" id="pf-p-${esc(p.id)}" data-pid="${esc(p.id)}">
        <div class="pf-proj__hero">
          <div data-reveal>
            ${multi ? `<p class="pf-proj__kicker">${esc(C[ci].name)} · ${pad(k + 1)}</p><h3 class="pf-proj__name">${esc(p.name)}</h3>` : ''}
            ${p.headline ? `<p class="pf-headline">${esc(p.headline)}</p>` : ''}
            ${multi ? `<p class="pf-hero__summary">${esc(p.summary)}</p>` : ''}
            <dl class="pf-meta">${(p.facts || meta).map(m => `<div><dt>${m[0]}</dt><dd>${esc(m[1])}</dd></div>`).join('')}</dl>
            <ul class="tags" aria-label="Tags">${p.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
            <button class="pf-proj__cta" type="button" data-proto="${esc(p.id)}">${ICON.play}<span>${has ? 'Open prototype' : 'Prototype coming soon'}</span></button>
          </div>
          ${p.scrolly ? '' : heroVisual(p)}
        </div>

        ${p.challenge ? `<div class="pf-ch" data-reveal>
          <p class="pf-ch__label">${label('Challenge')}</p>
          <p class="pf-challenge">${esc(p.challenge)}</p>
        </div>` : ''}

        ${p.insight ? `<div class="pf-ch" data-reveal>
          <p class="pf-ch__label">${label('The insight')}</p>
          <div class="pf-insight">
            <blockquote>“${mark(p.insight.text, p.insight.mark)}”</blockquote>
            ${p.insight.note ? `<p>${esc(p.insight.note)}</p>` : ''}
          </div>
        </div>` : ''}

        ${p.goals && p.goals.length ? `<div class="pf-ch">
          <p class="pf-ch__label" data-reveal>${label('Goals')}</p>
          <ol class="pf-goals">${p.goals.map((g, n) => `<li data-reveal style="--d:${n * 90}ms"><span>${pad(n + 1)}</span><b>${esc(g.title)}</b><p>${esc(g.text)}</p></li>`).join('')}</ol>
        </div>` : ''}

        ${p.jobs && p.jobs.length ? `<div class="pf-ch pf-ch--jobs">
          <p class="pf-ch__label" data-reveal>${label('The work')}</p>
          <div class="pf-jobs">${p.jobs.map(j => `<article class="pf-job" data-reveal>
            <header><h3>${esc(j.title)}</h3>${j.text ? `<p>${esc(j.text)}</p>` : ''}</header>
            <ol class="pf-job__strip" ${j.focus ? `style="--z:${+j.focus}"` : ''} tabindex="0" aria-label="${esc(j.title)}, ${j.screens.length} screens">${j.screens.map((sc, n) => `<li>
              ${zoomBtn(sc.src, sc.title, `<img src="${esc(sc.src)}" alt="${esc(sc.title)}" loading="lazy">`, 'pf-job__shot')}
              <span><i>${pad(n + 1)}</i>${esc(sc.title)}</span>
            </li>`).join('')}</ol>
          </article>`).join('')}</div>
        </div>` : ''}

        ${p.details && p.details.length ? `<div class="pf-ch pf-ch--details">
          <p class="pf-ch__label" data-reveal>${label('The details')}</p>
          <div class="pf-details">${p.details.map(dt => `<figure class="pf-detail" data-reveal>
            <div class="pf-detail__img"><div>
              <img src="${esc(dt.src)}" alt="${esc(dt.title)}, close up" loading="lazy">
              ${dt.notes.map((nt, n) => `<i class="pf-pin" style="left:${nt.x}%;top:${nt.y}%" aria-hidden="true">${n + 1}</i>`).join('')}
            </div></div>
            <figcaption><b>${esc(dt.title)}</b><ol>${dt.notes.map((nt, n) => `<li><i aria-hidden="true">${n + 1}</i>${esc(nt.label)}</li>`).join('')}</ol></figcaption>
          </figure>`).join('')}</div>
        </div>` : ''}

        ${p.compare ? `<div class="pf-ch">
          <p class="pf-ch__label" data-reveal>${label('Before and after')}</p>
          <div class="pf-compare" data-reveal>
            ${[['Before', p.compare.before], ['After', p.compare.after]].map(([t, src]) => `<figure><figcaption>${t}</figcaption><button type="button" data-zoom="${esc(src)}" aria-label="Enlarge the ${t.toLowerCase()} screen"><img src="${esc(src)}" alt="${t}"></button></figure>`).join('')}
            ${p.compare.text ? `<p class="pf-compare__text">${esc(p.compare.text)}</p>` : ''}
          </div>
        </div>` : ''}

        ${p.videos && p.videos.length ? `<div class="pf-ch pf-ch--watch">
          <p class="pf-ch__label" data-reveal>${label('Watch it')}</p>
          <div class="pf-watch">${p.videos.map(v => `<figure class="pf-watch__item" data-reveal>
            <video src="${esc(v.src)}" muted loop playsinline preload="metadata" aria-label="${esc(v.title)}"></video>
            <figcaption><b>${esc(v.title)}</b>${v.text ? ` ${esc(v.text)}` : ''}</figcaption>
          </figure>`).join('')}</div>
        </div>` : ''}

        ${p.story && p.story.length ? `<div class="pf-ch pf-ch--story">
          <p class="pf-ch__label" data-reveal>${label(p.jobs ? 'How I got there' : 'Case study')}</p>
          <div class="pf-beats">${p.story.map(beat).join('')}</div>
        </div>` : ''}

        ${p.jobs || !p.flow.length ? '' : `<div class="pf-ch">
          <p class="pf-ch__label" data-reveal>${label('The flow')}</p>
          <div class="pf-flow ${stepImages(p) ? '' : 'is-text'}" data-pid="${esc(p.id)}">
            <ol class="pf-steps" data-reveal>
              <li class="pf-steps__run" aria-hidden="true"></li>
              ${p.flow.map((s, n) => `<li><button class="pf-step" type="button" data-step="${n}">
                <span class="pf-step__n">${pad(n + 1)}</span>
                <span><span class="pf-step__t">${esc(s.title)}</span><span class="pf-step__d">${esc(s.text)}</span></span>
              </button></li>`).join('')}
            </ol>
            ${flowVisual(p)}
          </div>
        </div>`}

        ${p.metrics.length ? `<div class="pf-ch" data-reveal>
          <p class="pf-ch__label">${label('Impact')}</p>
          <div>
            <div class="pf-impact" role="group" aria-label="Impact figures">
              ${p.metrics.map((m, n) => `<span class="pf-metric">
                <span class="pf-metric__tag ${m.verified ? 'is-verified' : ''}">${m.verified ? 'Verified' : 'Estimated'}</span>
                <span class="pf-metric__v" ${f && f[n] != null ? `data-settle="${esc(f[n])}"` : ''}>${f && f[n] != null ? esc(f[n]) : '—'}</span>
                <span class="pf-metric__bar" aria-hidden="true"><i></i></span>
                <span class="pf-metric__l">${esc(m.label)}</span>
                <span class="pf-metric__n">${esc(m.note)}</span>
              </span>`).join('')}
            </div>
            ${p.metrics.some(m => !m.verified) ? '<p class="pf-impact__note">Figures are estimates unless marked as verified.</p>' : ''}
          </div>
        </div>` : ''}

        ${p.outcomes.length || caseLink ? `<div class="pf-ch" data-reveal>
          <p class="pf-ch__label">${label('Outcomes')}</p>
          <div>
            <ul class="pf-outcomes">${p.outcomes.map((o, n) => `<li><span>${pad(n + 1)}</span>${esc(o)}</li>`).join('')}</ul>
            ${caseLink ? `<div class="pf-case">${caseLink}</div>` : ''}
          </div>
        </div>` : ''}
      </section>`;
  }

  // the album: large screens to end the page, like published work
  function album(c) {
    if (!gallery.length) return '';
    const show = gallery.slice(0, 4);
    return `<section class="pf-album" aria-label="Album">
      <div class="pf-album__head" data-reveal>
        <p class="pf-ch__label">The work<b>${esc(c.name)} in screens</b></p>
        <button class="pf-proj__cta" type="button" data-album="0">${ICON.expand}<span>See all ${gallery.length} image${gallery.length > 1 ? 's' : ''}</span></button>
      </div>
      <div class="pf-album__grid">${show.map((s, n) => zoomBtn(s.src, s.cap, `<img src="${esc(s.src)}" alt="${esc(s.cap)}" loading="lazy">`, `pf-album__item ${n === 0 ? 'is-first' : ''}" data-reveal="`)).join('')}</div>
    </section>`;
  }

  function render(ci) {
    const c = C[ci];
    const first = P[c.items[0]];
    const multi = c.items.length > 1;
    const next = C[step(1)] || C[(ci + 1) % C.length];
    gallery = screensOf(c);
    const logo = c.items.map(i => P[i].logo).find(Boolean);
    const head = `
      <header class="pf-co">
        <p class="pf-hero__count">${logo ? `<img src="${esc(logo)}" alt="" width="32" height="32">` : ''}${pad(c.n + 1)} / ${pad(c.of)}</p>
        <h2 class="pf-hero__name ${c.name.length > 14 ? 'is-long' : ''}" id="pf-title">${letters(c.name)}</h2>
        <p class="pf-hero__summary" data-reveal>${esc(first.summary)}</p>
        ${multi ? `<p class="pf-co__count" data-reveal>${c.items.length} projects: ${c.items.map(i => esc(P[i].name)).join(', ')}</p>` : ''}
      </header>`;
    const sc = first.scrolly;
    return `
      ${sc ? `<section class="pf-sc" data-scrolly aria-label="${esc(c.name)}, a story told as you scroll">
        <div class="pf-sc__stage"><canvas aria-hidden="true"></canvas>${head}
          ${sc.map(t => `<p class="pf-sc__cap">${esc(t)}</p>`).join('')}
          <p class="pf-sc__hint" aria-hidden="true"><i></i>Scroll</p></div>
      </section>` : head}
      ${multi ? `<nav class="pf-subnav" aria-label="${esc(c.name)} projects">${c.items.map((i, k) =>
        `<a href="#portfolio/${esc(P[i].id)}" data-jump="${esc(P[i].id)}"><small>${pad(k + 1)}</small>${esc(P[i].name)}</a>`).join('')}</nav>` : ''}
      ${bento(c)}
      ${c.items.map((i, k) => projectSection(P[i], k, multi, ci)).join('')}
      ${album(c)}
      <button class="pf-next" type="button" data-next aria-label="Next: ${esc(next.name)}">
        <span><small>Next</small><b>${esc(next.name)}</b></span>${ICON.arrow}
      </button>`;
  }

  // ------------------------------------------------------------ scroll stories: a sticky canvas the page scrolls through
  // The shell handles progress, the header, captions and the frame loop; each scene paints one frame.
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, k) => a + (b - a) * k;
  const seed = n => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };

  function scrolly(sec, p) {
    const cv = $('canvas', sec), ctx = cv.getContext('2d');
    const caps = [...sec.querySelectorAll('.pf-sc__cap')], head = $('.pf-co', sec), hint = $('.pf-sc__hint', sec);
    let W = 0, H = 0, raf = 0, on = false;
    const t0 = performance.now();
    const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, h / 2, w / 2))); };
    const g = { ctx, rr, head, cv, redraw: () => draw() };
    const paint = (p.scrollyScene === 'paper' ? paperScene : soundScene)(g, p);
    const size = () => {
      const d = Math.min(2, devicePixelRatio || 1);
      sec.style.setProperty('--sch', scroller.clientHeight + 'px');
      const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const prog = () => {
      const r = sec.getBoundingClientRect(), s = scroller.getBoundingClientRect();
      return Math.min(1, Math.max(0, (s.top - r.top) / Math.max(1, r.height - s.height)));
    };
    function draw() {
      const pr = prog(), t = (performance.now() - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      head.style.opacity = String(1 - ss(0.02, 0.16, pr));
      head.style.transform = `translateY(${-ss(0.02, 0.16, pr) * 40}px)`;
      const ci = pr < 0.3 ? 0 : pr < 0.6 ? 1 : 2;
      caps.forEach((c, i) => c.classList.toggle('is-on', i === ci && pr > 0.06));
      hint.style.opacity = String(1 - ss(0.01, 0.06, pr));
      paint(pr, t, W, H);
      if (on && !reduceMotion) raf = requestAnimationFrame(draw);
    }
    const onS = () => { if (reduceMotion || !on) draw(); };
    const vio = new IntersectionObserver(es => es.forEach(e => {
      on = e.isIntersecting; cancelAnimationFrame(raf);
      if (on) { size(); draw(); }
    }), { root: scroller });
    vio.observe(sec);
    const onR = () => { size(); draw(); };
    addEventListener('resize', onR); scroller.addEventListener('scroll', onS, { passive: true });
    size(); draw();
    cleanups.push(() => { vio.disconnect(); on = false; cancelAnimationFrame(raf); removeEventListener('resize', onR); scroller.removeEventListener('scroll', onS); });
  }

  // Jammin': waves become takes, takes become the studio
  function soundScene({ ctx, rr, head, cv, redraw }, p) {
    const shot = new Image(); shot.onload = redraw; shot.src = p.image;
    const PINK = '#FF76A2';
    const TR = [ // track name, colour, clip start and length (share of the timeline)
      ['Bass', '#4FB3F5', 0.04, 0.34], ['Electric Guitar', '#59D19A', 0.30, 0.30], ['Drums', '#F2665A', 0.18, 0.16],
      ['Saxophone', PINK, 0.52, 0.32], ['Mic', '#9C88F0', 0.10, 0.44]];
    // the music: a few voices summed, with a kick every half second
    const amp = (x, t, i) => {
      const beat = Math.exp(-((t * 2) % 1) * 5);
      return Math.sin(x * 9 + t * 3.1 + i) * 0.45 + Math.sin(x * 23 - t * 5.3 + i * 2) * 0.25
        + Math.sin(x * 51 + t * 8) * 0.12 * (0.5 + beat) + Math.sin(x * 3.3 - t * 0.7) * 0.3;
    };
    const bars = (x, y, w, h, col, n0, lit) => {
      const n = Math.max(6, Math.floor(w / 7));
      ctx.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const e = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.37 + n0) * Math.cos(i * 0.11 + n0 * 2)) * (0.6 + 0.4 * seed(i + n0 * 13));
        const bh = Math.max(2, h * 0.78 * e * (1 + lit * 0.18 * Math.sin(i + performance.now() / 90)));
        rr(x + 6 + i * ((w - 12) / n), y + (h - bh) / 2, Math.max(1.5, (w - 12) / n * 0.5), bh, 2); ctx.fill();
      }
    };
    return (p, t, W, H) => {
      const kB = ss(0.22, 0.48, p), kC = ss(0.52, 0.82, p), kShot = ss(0.88, 0.98, p);
      // the studio frame, where everything ends up
      const fw = Math.min(W * 0.94, H * 0.66 * 1.62), fh = fw / 1.62, fx = (W - fw) / 2, fy = (H - fh) / 2 - H * 0.07;
      const ix = fx + fw * 0.16, iw = fw * 0.81, ty0 = fy + fh * 0.2, th = fh * 0.62 / TR.length;
      const clip = k => { const [, , s, l] = TR[k]; return [ix + iw * s, ty0 + th * k + th * 0.12, iw * l, th * 0.76]; };
      if (kC > 0) {
        ctx.globalAlpha = kC;
        ctx.fillStyle = '#1b1b1b'; rr(fx, fy, fw, fh, 14); ctx.fill();
        ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.stroke();
        ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(fx + 18 + i * 14, fy + 16, 4, 0, 7); ctx.fill(); });
        ctx.fillStyle = '#2a2a2a'; rr(fx + fw * 0.33, fy + 8, fw * 0.34, 16, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = `${Math.max(9, fw * 0.011)}px Montserrat, sans-serif`; ctx.textAlign = 'center';
        ctx.fillText('app.jamminstudio.co/project/our-new-music', fx + fw / 2, fy + 20);
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = `${Math.max(11, fw * 0.014)}px Montserrat, sans-serif`;
        ctx.fillText('Project / Our new music', fx + fw / 2, fy + fh * 0.11);
        // ruler and playhead
        ctx.fillStyle = '#262626'; ctx.fillRect(ix, ty0 - fh * 0.05, iw, fh * 0.035);
        ctx.strokeStyle = 'rgba(255,255,255,.08)';
        for (let i = 0; i <= 10; i++) { const x = ix + iw * i / 10; ctx.beginPath(); ctx.moveTo(x, ty0 - fh * 0.05); ctx.lineTo(x, ty0 + th * TR.length); ctx.stroke(); }
        TR.forEach(([name, col], k) => {
          const y = ty0 + th * k + th / 2;
          ctx.strokeStyle = col; ctx.globalAlpha = kC * 0.55; ctx.beginPath(); ctx.moveTo(fx + 8, y); ctx.lineTo(fx + fw - 8, y); ctx.stroke();
          ctx.globalAlpha = kC; ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.font = `${Math.max(9, fw * 0.012)}px Montserrat, sans-serif`;
          ctx.fillText(name, fx + fw * 0.02, y - 6);
        });
        ctx.globalAlpha = 1;
      }
      const ph = ix + iw * ((t * 0.08) % 1);
      // the other takes slide in, one after the other
      TR.forEach(([, col], k) => {
        if (k === 3) return;
        const kk = ss(0.55 + k * 0.05, 0.75 + k * 0.05, p); if (!kk) return;
        const [x, y, w, h] = clip(k), dx = (k % 2 ? 1 : -1) * (1 - kk) * W * 0.6;
        ctx.globalAlpha = kk; ctx.fillStyle = col + '1f'; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
        rr(x + dx, y, w, h, 8); ctx.fill(); ctx.stroke();
        bars(x + dx, y, w, h, col, k + 1, kC > 0.9 && ph > x && ph < x + w ? 1 : 0);
        ctx.globalAlpha = 1;
      });
      // the take: the wave, caught in a block, sent to its track
      const cx = W / 2, cy = (H / 2) - H * 0.05, hb = head.getBoundingClientRect().bottom - cv.getBoundingClientRect().top;
      const lowA = Math.min(H * 0.2, (H * 0.82 - hb) / 2.2), lowMid = Math.max(H * 0.62, hb + lowA * 1.3);
      const bw0 = Math.min(W * 0.46, 520), bh0 = Math.min(H * 0.2, 150);
      const [tx, tyy, tw, thh] = clip(3);
      const bx = mix(cx - bw0 / 2, tx, kC), by = mix(cy - bh0 / 2, tyy, kC), bw = mix(bw0, tw, kC), bh = mix(bh0, thh, kC);
      const L = mix(0, bx, kB), R = mix(W, bx + bw, kB);
      if (kB > 0) {
        ctx.globalAlpha = kB; ctx.fillStyle = PINK + '24'; ctx.strokeStyle = PINK; ctx.lineWidth = 2;
        rr(mix(cx, bx, kB), mix(cy, by, kB), mix(0, bw, kB), mix(0, bh, kB), 10); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      }
      const kBars = ss(0.4, 0.5, p);
      if (kBars > 0) { ctx.globalAlpha = kBars; bars(bx, by, bw, bh, PINK, 4, kC > 0.9 && ph > bx && ph < bx + bw ? 1 : 0); ctx.globalAlpha = 1; }
      if (kBars < 1) {
        // flowing lines, like a signal on an old scope
        const kUp = ss(0.04, 0.2, p), A = mix(mix(lowA, H * 0.2, kUp), bh * 0.4, kB), mid = mix(mix(lowMid, cy, kUp), by + bh / 2, kB);
        for (let i = 2; i >= 0; i--) {
          ctx.globalAlpha = (1 - kBars) * (i ? 0.18 / i : 1);
          ctx.strokeStyle = i ? PINK : '#fff'; ctx.lineWidth = i ? 1 : 2;
          ctx.shadowColor = '#fff'; ctx.shadowBlur = i ? 0 : 12;
          ctx.beginPath();
          for (let x = L; x <= R; x += 2) {
            const u = (x - L) / Math.max(1, R - L), env = Math.sin(Math.PI * u) ** (0.6 + kB * 2);
            const y = mid + amp(u, t - i * 0.06, i) * A * env * (1 + i * 0.15);
            x === L ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      }
      if (kC > 0.95) { ctx.fillStyle = '#fff'; ctx.fillRect(ph, ty0 - fh * 0.05, 1.5, th * TR.length + fh * 0.05); }
      // and the real studio, at the end
      if (kShot > 0 && shot.complete && shot.naturalWidth) {
        ctx.globalAlpha = kShot;
        ctx.save(); rr(fx, fy, fw, fh, 14); ctx.clip(); ctx.drawImage(shot, fx, fy, fw, fh); ctx.restore();
        ctx.globalAlpha = 1;
      }
    };
  }

  // Papertray: a list on paper, written for one, shared with two more, ticked off, and
  // then it opens out into the app itself, with the phone beside it.
  function paperScene({ ctx, rr, head, cv, redraw }, p) {
    const shot = new Image(); shot.onload = redraw; shot.src = p.image;
    const phoneShot = new Image(); phoneShot.onload = redraw; if (p.scrollyPhone) phoneShot.src = p.scrollyPhone;
    const FONT = '-apple-system, "SF Pro Text", "Helvetica Neue", "Segoe UI", sans-serif';
    const GREEN = '#5BC46A', ORANGE = '#EE9B2D', BLUE = '#3478F6';
    const PEOPLE = { AL: '#5B8DB8', MC: '#B87A6A', JB: '#6A9E94' };
    // positions are shares of the app's main pane, measured on the real screen (pt-app)
    const ROWS = [
      ['Measure the walls and windows', 'MC', 0.193], ['Pick a worktop', 'AL', 0.238],
      ['Get three quotes from contractors', 'JB', 0.284], ['Book the electrician', 'JB', 0.329, 'Today'],
      ['Order the tiles', 'MC', 0.394, '24 Oct'], ['Empty the cupboards', 'AL', 0.511],
      ['Set up a camping stove in the dining room', '', 0.556], ['Turn off the water', 'AL', 0.601, '27 Oct']];
    const HEADS = [['Planning', 0.146, 0], ['Before the builders arrive', 0.463, 5]];
    const SIDE = [['Inbox', '#80C5EF', 0.077], ['Today', '#F7C843', 0.121], ['Upcoming', '#E5604A', 0.165], ['Calendar', '#A06CE0', 0.209],
      ['Anytime', '#78BBC4', 0.253], ['Someday', '#CBA979', 0.297], ['Logbook', GREEN, 0.354]];
    const AREAS = [['Home', 0.419, 1], ['Kitchen renovation', 0.459], ['Garden', 0.495], ['Studio', 0.545, 1], ['Autumn launch', 0.585], ['Hiring', 0.621]];
    const SIDE_W = 0.195; // sidebar, as a share of the window
    const face = (x, y, r, who, a) => {
      ctx.globalAlpha = a; ctx.fillStyle = PEOPLE[who]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, r * 0.12); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `600 ${r * 0.78}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(who, x, y + r * 0.04); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    };
    return (pr, t, W, H) => {
      const kUp = ss(0.03, 0.2, pr), kC = ss(0.6, 0.8, pr), kPh = ss(0.7, 0.86, pr), kShot = ss(0.88, 0.97, pr);
      // the app window, where the paper ends up
      const fw = Math.min(W * 0.94, H * 0.62 * 1.6), fh = fw / 1.6, fx = (W - fw) / 2 - (W > 700 ? fw * 0.04 : 0), fy = (H - fh) / 2 - H * 0.07;
      const pane = [fx + fw * SIDE_W, fy, fw * (1 - SIDE_W), fh];
      // the sheet of paper: a card on its own, floating, until it becomes that pane
      const ch = Math.min(H * 0.58, 500), cw = Math.min(W * 0.9, ch * 1.3);
      const hb = head.getBoundingClientRect().bottom - cv.getBoundingClientRect().top;
      const cy0 = mix(Math.max(hb + 24, H * 0.62), (H - ch) / 2 - H * 0.05, kUp) + Math.sin(t * 0.9) * 4 * (1 - kC);
      const card = [(W - cw) / 2, cy0, cw, ch];
      const [x, y, w, h] = card.map((v, i) => mix(v, pane[i], kC));
      const z = mix(1.3, 1, kC), u = h / 1000 * z; // type scale
      const L = px => x + px * u, R = px => x + w - (1288 - px) * u, Y = s => y + h * s; // px on the 1288 x 1000 pane
      // the window grows around it: frame, sidebar, traffic lights
      if (kC > 0) {
        ctx.globalAlpha = kC;
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16;
        ctx.fillStyle = '#ECECEC'; rr(fx, fy, fw, fh, 12); ctx.fill();
        ctx.shadowColor = 'transparent';
        const s = fh / 1000, sx = fw / 1600;
        ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(fx + (31 + i * 28) * sx, fy + 27 * s, 7 * s, 0, 7); ctx.fill(); });
        ctx.font = `${20 * s}px ${FONT}`; ctx.textBaseline = 'middle';
        SIDE.forEach(([n, c, yy]) => { ctx.fillStyle = c; rr(fx + 28 * sx, fy + yy * fh - 10 * s, 22 * s, 20 * s, 4 * s); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillText(n, fx + 66 * sx, fy + yy * fh); });
        ctx.fillStyle = '#d6d6d6'; ctx.fillRect(fx + 20 * sx, fy + 0.326 * fh, 274 * sx, 1); ctx.fillRect(fx + 20 * sx, fy + 0.383 * fh, 274 * sx, 1);
        ctx.fillStyle = '#dadada'; rr(fx + 22 * sx, fy + 0.441 * fh, 281 * sx, 36 * s, 8 * s); ctx.fill();
        AREAS.forEach(([n, yy, bold]) => { ctx.fillStyle = '#222'; ctx.font = `${bold ? 600 : 400} ${20 * s}px ${FONT}`; ctx.fillText(n, fx + (bold ? 64 : 66) * sx, fy + yy * fh); });
        ctx.fillStyle = BLUE; ctx.font = `${14 * s}px ${FONT}`; ctx.fillText('Shared', fx + 230 * sx, fy + 0.419 * fh);
        ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1;
      }
      // the paper itself
      ctx.save();
      if (kC > 0.5) { rr(fx, fy, fw, fh, 12); ctx.clip(); }
      ctx.shadowColor = `rgba(0,0,0,${0.5 * (1 - kC)})`; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
      ctx.fillStyle = '#fff'; rr(x, y, w, h, mix(14, 0, kC)); ctx.fill();
      ctx.restore();
      if (kC > 0) { // square the window's right corners again
        ctx.save(); rr(fx, fy, fw, fh, 12); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); ctx.restore();
      }
      ctx.save(); rr(x, y, w, h, mix(14, 0, kC)); ctx.clip();
      // who is in: only Alex at first, then Maya and Jonas come in
      const kMC = ss(0.3, 0.38, pr), kJB = ss(0.34, 0.42, pr), kShare = ss(0.26, 0.34, pr);
      const ticks = [0.44, 0.49, 0.54].map(a => ss(a, a + 0.04, pr));
      const done = ticks.reduce((a, k) => a + k, 0);
      // title, ring and count
      const ringR = 13 * u, rx = L(46) , ry = Y(0.059);
      ctx.lineWidth = 3.2 * u; ctx.strokeStyle = '#e3e3e3'; ctx.beginPath(); ctx.arc(rx, ry, ringR, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#333'; ctx.beginPath(); ctx.arc(rx, ry, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, done / 8)); ctx.stroke();
      ctx.fillStyle = '#111'; ctx.font = `700 ${34 * u}px ${FONT}`; ctx.textBaseline = 'middle';
      ctx.fillText('Kitchen renovation', L(77), ry);
      ctx.fillStyle = '#8a8a8a'; ctx.font = `${17 * u}px ${FONT}`;
      ctx.fillText(`Home · ${Math.round(done)} of 8 completed`, L(32), Y(0.095));
      // faces and Share, top right
      const fr = 15 * u;
      face(R(1085) + (1 - kShare) * fr * 2.2, Y(0.056), fr, 'AL', 1);
      face(R(1114) + (1 - kMC) * W * 0.4, Y(0.056) - (1 - kMC) * H * 0.2, fr, 'MC', kMC);
      face(R(1143) + (1 - kJB) * W * 0.4, Y(0.056) + (1 - kJB) * H * 0.2, fr, 'JB', kJB);
      ctx.globalAlpha = 0.25 + 0.75 * kShare; ctx.fillStyle = '#E4F1FF'; rr(R(1215) - 41 * u, Y(0.056) - 17 * u, 82 * u, 34 * u, 17 * u); ctx.fill();
      ctx.fillStyle = BLUE; ctx.font = `500 ${18 * u}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('Share', R(1215), Y(0.056)); ctx.textAlign = 'left'; ctx.globalAlpha = 1;
      // headings and rows, written in as you scroll
      const kRow = i => ss(0.05 + i * 0.024, 0.08 + i * 0.024, pr);
      HEADS.forEach(([n, yy, first]) => {
        const k = ss(0.04 + first * 0.024, 0.06 + first * 0.024, pr); if (!k) return;
        ctx.globalAlpha = k; ctx.fillStyle = '#222'; ctx.font = `600 ${19 * u}px ${FONT}`; ctx.fillText(n, L(32), Y(yy));
        ctx.fillStyle = '#e6e6e6'; ctx.fillRect(L(19), Y(yy + 0.02), (w - 38 * u) * k, 1); ctx.globalAlpha = 1;
      });
      ROWS.forEach(([txt, who, yy, sub], i) => {
        const k = kRow(i); if (!k) return;
        const n = Math.ceil(txt.length * Math.min(1, k * 1.15)), tk = i < 3 ? ticks[i] : 0;
        const bx = L(75) - 12 * u, by = Y(yy) - 12 * u, bs = 24 * u;
        ctx.globalAlpha = Math.min(1, k * 3);
        ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 2 * u; rr(bx, by, bs, bs, 6 * u); ctx.stroke();
        if (tk) {
          ctx.globalAlpha = tk; ctx.fillStyle = GREEN; rr(bx, by, bs, bs, 6 * u); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.moveTo(bx + bs * 0.27, by + bs * 0.52); ctx.lineTo(bx + bs * 0.44, by + bs * 0.68); ctx.lineTo(bx + bs * 0.74, by + bs * 0.34); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = tk > 0.5 ? '#9a9a9a' : '#222'; ctx.font = `${20 * u}px ${FONT}`;
        const s = txt.slice(0, n); ctx.fillText(s, L(102), Y(yy));
        const tw = ctx.measureText(s).width;
        if (tk) { ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(L(102), Y(yy)); ctx.lineTo(L(102) + tw * tk, Y(yy)); ctx.stroke(); }
        if (k < 1 && Math.sin(t * 9) > 0) { ctx.fillStyle = BLUE; ctx.fillRect(L(102) + tw + 2, Y(yy) - 11 * u, 1.6 * u, 22 * u); }
        if (sub && k >= 1) { ctx.fillStyle = sub === 'Today' ? ORANGE : '#8a8a8a'; ctx.font = `${sub === 'Today' ? 600 : 400} ${15 * u}px ${FONT}`; ctx.fillText(sub, L(102), Y(yy + 0.025)); }
        // who it is for, once the project is shared
        if (who) { const ka = ss(0.38 + i * 0.008, 0.43 + i * 0.008, pr); if (ka) face(R(1242) + (1 - ka) * 30 * u, Y(yy), 13 * u, who, ka); }
        ctx.globalAlpha = 1;
      });
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
      // and the real app, then the phone beside it
      if (kShot > 0 && shot.complete && shot.naturalWidth) {
        ctx.globalAlpha = kShot; ctx.save(); rr(fx, fy, fw, fh, 12); ctx.clip(); ctx.drawImage(shot, fx, fy, fw, fh); ctx.restore(); ctx.globalAlpha = 1;
      }
      if (kPh > 0 && phoneShot.complete && phoneShot.naturalWidth) {
        const phh = fh * 0.86, pw = phh / 2.17, b = pw * 0.05;
        const px = mix(W + pw, Math.min(fx + fw - pw * 0.55, W - pw - 12), kPh), py = fy + fh - phh * 0.78;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
        ctx.fillStyle = '#0b0b0b'; rr(px, py, pw, phh, pw * 0.16); ctx.fill(); ctx.restore();
        ctx.save(); rr(px + b, py + b, pw - 2 * b, phh - 2 * b, pw * 0.12); ctx.clip();
        ctx.drawImage(phoneShot, px + b, py + b, pw - 2 * b, phh - 2 * b); ctx.restore();
        ctx.fillStyle = '#0b0b0b'; rr(px + pw * 0.36, py + b + pw * 0.035, pw * 0.28, pw * 0.08, pw * 0.04); ctx.fill();
      }
    };
  }

  // ------------------------------------------------------------ the list: one bold row per company
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = d => String(d).replace(/\b(\d{2})\/(\d{4})\b/g, (m, mo, y) => `${MON[+mo - 1]} ${y}`);
  function rowsHTML(ai) {
    return C.map((c, ci) => ({ c, ci })).filter(r => r.c.ai === ai).map(({ c, ci }, n) => {
      const first = P[c.items[0]];
      const logo = c.items.map(i => P[i].logo).find(Boolean);
      const pos = first.position || first.role || '';
      return `<li style="--d:${n * 60}ms;--accent:${esc(first.accent)}"><button class="pf-row" type="button" data-open="${ci}">
          <small>${pad(n + 1)}</small>
          <span class="pf-row__name">${logo ? `<img src="${esc(logo)}" alt="" width="40" height="40">` : ''}${esc(c.name)}</span>
          <span class="pf-row__meta">${pos ? `<span>${esc(pos)}</span>` : ''}${first.dates ? `<span>${esc(when(first.dates))}</span>` : ''}</span>
          <span class="pf-row__go" aria-hidden="true">${ICON.arrow}</span>
        </button></li>`;
    }).join('');
  }
  function listHTML(ai) {
    return `<section class="pf-list" aria-label="${ai ? 'Built with AI' : 'Handcrafted'}">
      <ol>${rowsHTML(ai)}</ol>
    </section>`;
  }
  // Space reads left to right: Handcrafted, then Built with AI, then a company page.
  // The first open rises from below; every move after that slides in from the side it comes from.
  function wireRows() {
    story.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => show(+b.dataset.open)));
  }
  function showList(ai, instant) {
    ai = !!ai;
    const list = $('.pf-list', story);
    // switching shelves: the header stays, only the rows slide across
    if (list && current < 0 && !instant && !reduceMotion) {
      if (ai === shelf) return;
      const ol = $('ol', list);
      const out = ai ? 'l' : 'r', inn = ai ? 'r' : 'l';
      shelf = ai;
      list.setAttribute('aria-label', ai ? 'Built with AI' : 'Handcrafted');
      showGroup();
      ol.className = 'is-out-' + out;
      clearTimeout(showList.t);
      showList.t = setTimeout(() => {
        ol.className = 'is-in-' + inn;
        ol.innerHTML = rowsHTML(ai);
        wireRows();
      }, 240);
      const h = '#portfolio' + (ai ? '/built-with-ai' : '');
      if (location.hash !== h) history.replaceState(null, '', h);
      return;
    }
    const back = current >= 0 && !!story.innerHTML;
    const swap = () => {
      stopAll();
      current = -1; shelf = ai;
      root.style.setProperty('--accent', '#ffffff');
      root.style.setProperty('--loader', '#ffffff');
      root.classList.remove('pf-light-accent');
      story.innerHTML = listHTML(shelf);
      story.classList.remove('is-leaving', 'is-leaving-r', 'is-entering', 'is-from-r');
      if (!reduceMotion) {
        if (back) $('.pf-list', story).classList.add('is-in-l');
        else { void story.offsetWidth; story.classList.add('is-entering'); }
      }
      wireRows();
      showGroup();
      scroller.scrollTop = 0; onScroll();
      const h = '#portfolio' + (shelf ? '/built-with-ai' : '');
      if (location.hash !== h) history.replaceState(null, '', h);
    };
    if (instant || reduceMotion) swap();
    else { story.classList.add(back ? 'is-leaving-r' : 'is-leaving'); setTimeout(swap, 240); }
  }

  // ------------------------------------------------------------ show a company
  function show(ci, pid, instant) {
    const fwd = current < 0 && !!$('.pf-list', story); // from the list, the company page comes in from the right
    const swap = () => {
      stopAll();
      current = ci;
      const first = P[C[ci].items[0]];
      root.style.setProperty('--accent', first.accent);
      root.style.setProperty('--loader', first.loader || first.accent);
      root.style.setProperty('--scene-bg', first.bg);
      root.classList.toggle('pf-light-accent', !!first.light);
      story.innerHTML = render(ci);
      story.classList.remove('is-leaving', 'is-leaving-l', 'is-entering', 'is-from-r');
      if (!reduceMotion) { void story.offsetWidth; story.classList.add(fwd ? 'is-from-r' : 'is-entering'); }
      tabs.querySelectorAll('.pf__tab').forEach((t, k) => t.setAttribute('aria-selected', k === ci ? 'true' : 'false'));
      showGroup();
      placePill();
      const sel = tabs.querySelector('[aria-selected="true"]');
      if (sel) sel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      wire();
      if (pid && pid !== first.id) jump(pid, true); else scroller.scrollTop = 0;
      onScroll();
      setHash(pid || first.id);
    };
    if (ci === current) { if (pid) jump(pid); return; }
    if (instant || reduceMotion || !story.innerHTML) swap();
    else { story.classList.add(fwd ? 'is-leaving-l' : 'is-leaving'); setTimeout(swap, fwd ? 240 : 220); }
  }

  function setHash(id) {
    const h = '#portfolio/' + id;
    if (location.hash !== h) history.replaceState(null, '', h);
  }

  function jump(pid, instant) {
    const sec = story.querySelector(`.pf-proj[data-pid="${CSS.escape(pid)}"]`);
    if (!sec) return;
    const nav = $('.pf-subnav', story);
    const top = sec.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - (nav ? nav.offsetHeight + 8 : 0);
    // reveal everything on the way, so a jump never lands on blank space
    story.querySelectorAll('[data-reveal]').forEach(el => { if (el.getBoundingClientRect().top < sec.getBoundingClientRect().bottom) el.classList.add('is-in'); });
    scroller.scrollTo({ top, behavior: instant || reduceMotion ? 'auto' : 'smooth' });
    setHash(pid);
  }

  function wire() {
    story.querySelectorAll('[data-scrolly]').forEach(sec => scrolly(sec, P[C[current].items[0]]));
    // reveal on scroll
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { root: scroller, threshold: 0.12 });
    story.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
    cleanups.push(() => io.disconnect());

    // recorded prototypes play only while on screen (and never on their own with reduced motion)
    const vio = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting && !reduceMotion) { const pr = v.play(); if (pr) pr.catch(() => {}); } else v.pause();
    }), { root: scroller, threshold: 0.35 });
    story.querySelectorAll('video').forEach(v => {
      if (reduceMotion) { v.removeAttribute('autoplay'); v.controls = true; }
      vio.observe(v);
    });
    cleanups.push(() => vio.disconnect());

    // figures settle character by character when they come into view
    const nio = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      nio.unobserve(e.target);
      settle(e.target, e.target.dataset.settle, e.target.parentNode.querySelector('.pf-metric__bar i'));
    }), { root: scroller, threshold: 0.6 });
    story.querySelectorAll('[data-settle]').forEach(el => nio.observe(el));
    cleanups.push(() => nio.disconnect());

    // visuals tilt with the pointer
    story.querySelectorAll('.pf-visual:not(.is-static)').forEach(v => {
      v.addEventListener('pointermove', e => {
        if (reduceMotion || e.pointerType !== 'mouse') return;
        const r = v.getBoundingClientRect();
        v.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 8 + 'deg');
        v.style.setProperty('--rx', ((e.clientY - r.top) / r.height - 0.5) * -8 + 'deg');
      });
      v.addEventListener('pointerleave', () => { v.style.removeProperty('--rx'); v.style.removeProperty('--ry'); });
    });

    // each project's flow: auto-advance while visible, hover to pick a step
    story.querySelectorAll('.pf-flow').forEach(flow => {
      const p = byId(flow.dataset.pid);
      const steps = [...flow.querySelectorAll('.pf-step')];
      const run = $('.pf-steps__run', flow);
      const img = $('.pf-visual__img', flow);
      let at = 0, paused = false, timer = 0;
      const go = k => {
        at = k;
        steps.forEach((s, n) => { s.classList.toggle('is-on', n === k); s.classList.toggle('is-done', n < k); });
        run.style.setProperty('--run', (steps[k].offsetTop + 10) + 'px');
        if (img) {
          const src = stepImage(p, k);
          if (img.getAttribute('src') !== src) {
            if (reduceMotion) img.src = src;
            else img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 }).onfinish = () => {
              img.src = src;
              img.animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
            };
          }
        }
      };
      go(0);
      steps.forEach((s, k) => {
        s.addEventListener('mouseenter', () => { paused = true; go(k); });
        s.addEventListener('mouseleave', () => { paused = false; });
        if (stepImages(p)) s.addEventListener('click', () => openWalk(p, k));
      });
      const vis = $('[data-walk]', flow);
      if (vis) vis.addEventListener('click', () => openWalk(p, at));
      const fio = new IntersectionObserver(([e]) => {
        clearInterval(timer);
        if (e.isIntersecting && !reduceMotion) timer = setInterval(() => { if (!paused) go((at + 1) % steps.length); }, 2400);
      }, { root: scroller, threshold: 0.3 });
      fio.observe(flow);
      cleanups.push(() => { fio.disconnect(); clearInterval(timer); });
    });

    // sticky project nav: jump on click, follow the reader
    const nav = $('.pf-subnav', story);
    if (nav) {
      nav.addEventListener('click', e => {
        const a = e.target.closest('[data-jump]');
        if (!a) return;
        e.preventDefault();
        jump(a.dataset.jump);
      });
      const links = [...nav.querySelectorAll('[data-jump]')];
      const sio = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        links.forEach(l => l.classList.toggle('is-on', l.dataset.jump === e.target.dataset.pid));
      }), { root: scroller, rootMargin: '-30% 0px -60% 0px' });
      story.querySelectorAll('.pf-proj').forEach(s => sio.observe(s));
      cleanups.push(() => sio.disconnect());
      links[0].classList.add('is-on');
    }

    story.querySelectorAll('[data-proto]').forEach(b => b.addEventListener('click', () => openProto(byId(b.dataset.proto), b)));
    story.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => openZoom(Math.max(0, gallery.findIndex(g => g.src === b.dataset.zoom)), b)));
    story.querySelectorAll('[data-album]').forEach(b => b.addEventListener('click', () => openZoom(0, b)));
    $('[data-next]', story).addEventListener('click', () => show(step(1)));
  }

  function settle(el, target, barEl) {
    el.classList.add('is-real');
    const num = parseFloat(String(target).replace(/[^\d.]/g, ''));
    if (barEl) barEl.style.setProperty('--w', (String(target).includes('%') && num <= 100 ? num : 100) + '%');
    if (reduceMotion) { el.textContent = target; return; }
    const chars = [...String(target)];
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
    cleanups.forEach(f => f());
    cleanups = [];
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
      P = blobVideos(data.projects || []);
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
    lockLayer.hidden = true;
    root.classList.remove('is-gated');
    if (!C.length) buildTabs();
    const pi = P.findIndex(p => p.id === pending);
    current = -1;
    if (pi < 0) showList(pending === 'built-with-ai', true);
    else show(Math.max(0, companyOf(pi)), P[pi].id, true);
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

  // ------------------------------------------------------------ prototype overlay
  const stage = $('.pf-proto__stage');
  const ext = $('.pf-proto__ext');
  let protoFrom = null, walkP = null, pAt = 0;

  // Figma links become embeds; design files and prototypes both embed
  const isFigma = u => /^https:\/\/([\w-]+\.)?figma\.com\//.test(u);
  const embedUrl = u => isFigma(u) ? `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(u)}` : u;

  function openLayer(title, from) {
    protoFrom = from || null;
    protoLayer.hidden = false;
    $('.pf-proto__bar p').innerHTML = title;
    if (!reduceMotion) $('.pf-proto__panel').animate([{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    $('.pf-proto .modal__close').focus({ preventScroll: true });
  }

  function openProto(p, from) {
    walkP = null;
    const links = protos(p);
    stage.classList.remove('is-walk');
    openLayer(`<b>${esc(p.name)}</b> · Prototype`, from);
    if (!links.length) {
      ext.hidden = true;
      stage.classList.add('is-embed');
      stage.innerHTML = `<div class="pf-proto__empty"><p>The interactive prototype for ${esc(p.name)} is on its way.</p>${stepImages(p) ? '<button class="pf-proj__cta" type="button" data-walkfrom>Walk through the screens instead</button>' : ''}</div>`;
      const w = $('[data-walkfrom]', stage);
      if (w) w.addEventListener('click', () => openWalk(p, 0, from));
      return;
    }
    const pick = n => {
      const l = links[n];
      const figma = l.url ? l : links.find(x => x.url);
      ext.hidden = !figma;
      if (figma) { ext.href = figma.url; $('.cta__label', ext).textContent = isFigma(figma.url) ? 'Open in Figma' : 'Open in a new tab'; }
      stage.querySelectorAll('[data-link]').forEach((b, m) => b.setAttribute('aria-selected', m === n ? 'true' : 'false'));
      const frame = $('.pf-proto__frame', stage);
      if (l.clickable && p.clickable) { clickThrough(p, frame); return; }
      frame.innerHTML = framed
        ? `<div class="pf-proto__empty"><p>This preview can’t show ${isFigma(l.url) ? 'Figma' : 'other sites'} inside it. On the live site the ${esc(l.label.toLowerCase())} opens right here.</p><a class="pf-proj__cta" href="${esc(l.url)}" target="_blank" rel="noopener">${isFigma(l.url) ? 'Open in Figma' : 'Open in a new tab'}</a></div>`
        : `<iframe title="${esc(p.name)}: ${esc(l.label)}" allowfullscreen src="${esc(embedUrl(l.url))}"></iframe>`;
    };
    stage.classList.add('is-embed');
    stage.innerHTML = `${links.length > 1 ? `<div class="pf-proto__links" role="tablist">${links.map((l, n) => `<button type="button" role="tab" data-link="${n}">${esc(l.label)}</button>`).join('')}</div>` : ''}<div class="pf-proto__frame"></div>`;
    stage.querySelectorAll('[data-link]').forEach(b => b.addEventListener('click', () => pick(+b.dataset.link)));
    pick(0);
  }

  // videos arrive as data URIs inside the vault; Safari plays them reliably only as blob URLs
  function blobVideos(v) {
    if (typeof v === 'string' && v.startsWith('data:video/')) {
      const [head, b64] = v.split(',');
      const bin = atob(b64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([u8], { type: head.slice(5).split(';')[0] }));
    }
    if (Array.isArray(v)) return v.map(blobVideos);
    if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = blobVideos(v[k]); return v; }
    return v;
  }

  // a clickable prototype built from the project's own screens and hotspots
  function clickThrough(p, frame) {
    const cp = p.clickable, seen = [];
    frame.innerHTML = `<div class="pf-click">
      <div class="pf-click__bar"><span class="pf-click__title"></span><span class="pf-click__hint">Click the buttons on the screen. Click anywhere else to show where you can go.</span><button type="button" data-cback disabled>Back</button><button type="button" data-crestart>Restart</button></div>
      <div class="pf-click__stage"><div class="pf-click__screen"><img alt=""><div class="pf-click__spots"></div></div></div>
    </div>`;
    const img = $('img', frame), spots = $('.pf-click__spots', frame), title = $('.pf-click__title', frame);
    const back = $('[data-cback]', frame), screenEl = $('.pf-click__screen', frame);
    const go = (id, push) => {
      const s = cp.screens[id];
      if (!s) return;
      if (push && cur) seen.push(cur);
      cur = id;
      back.disabled = !seen.length;
      img.src = s.src;
      img.alt = s.title;
      screenEl.style.setProperty('--r', (s.w / s.h).toFixed(4));
      title.textContent = s.title;
      spots.innerHTML = s.spots.map((h, k) => `<button type="button" data-k="${k}" aria-label="${esc(h.label)}" style="left:${(h.x / s.w * 100).toFixed(3)}%;top:${(h.y / s.h * 100).toFixed(3)}%;width:${(h.w / s.w * 100).toFixed(3)}%;height:${(h.h / s.h * 100).toFixed(3)}%"></button>`).join('');
      spots.querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); go(s.spots[+b.dataset.k].to, true); }));
    };
    let cur = null;
    screenEl.addEventListener('click', () => {
      screenEl.classList.remove('is-hinting'); void screenEl.offsetWidth; screenEl.classList.add('is-hinting');
    });
    back.addEventListener('click', () => { if (seen.length) { const id = seen.pop(); cur = null; go(id); back.disabled = !seen.length; } });
    $('[data-crestart]', frame).addEventListener('click', () => { seen.length = 0; cur = null; go(cp.start); });
    go(cp.start);
  }

  // a click-through of the project's own screens
  function openWalk(p, k, from) {
    walkP = p;
    const links = protos(p);
    const figma = links.find(x => x.url);
    ext.hidden = !figma;
    if (figma) ext.href = figma.url;
    openLayer(`<b>${esc(p.name)}</b> · Walk-through`, from || protoFrom);
    stage.classList.remove('is-embed');
    stage.classList.add('is-walk');
    stage.innerHTML = `
      <div class="pf-proto__screen"><button class="pf-proto__device is-img" type="button" aria-label="Next step"><img src="${esc(stepImage(p, k || 0))}" alt=""></button></div>
      <div class="pf-proto__side">
        <div class="pf-proto__caption"></div>
        <div class="pf-proto__dots">${p.flow.map((s, n) => `<button type="button" data-dot="${n}" aria-label="Step ${n + 1}: ${esc(s.title)}"></button>`).join('')}</div>
        <div class="pf-proto__nav"><button type="button" data-prev>Back</button><button class="is-primary" type="button" data-fwd>Next</button></div>
        <p class="pf-proto__hint">Tap the screen, or use the arrow keys.</p>
      </div>`;
    walkStep(k || 0);
  }

  function walkStep(k) {
    const p = walkP;
    if (!p || protoLayer.hidden) return;
    const n = p.flow.length;
    pAt = Math.max(0, Math.min(n - 1, k));
    const s = p.flow[pAt];
    const cap = $('.pf-proto__caption', stage);
    cap.innerHTML = `<p class="pf-proto__count">Step ${pad(pAt + 1)} of ${pad(n)}</p><h4 class="pf-proto__title">${esc(s.title)}</h4><p class="pf-proto__text">${esc(s.text)}</p>`;
    cap.style.animation = 'none'; void cap.offsetWidth; cap.style.animation = '';
    const shot = $('.pf-proto__device img', stage);
    if (shot.getAttribute('src') !== stepImage(p, pAt)) {
      shot.src = stepImage(p, pAt);
      if (!reduceMotion) shot.animate([{ opacity: 0, transform: 'translateX(16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    stage.querySelectorAll('[data-dot]').forEach((d, m) => d.classList.toggle('is-on', m === pAt));
    $('[data-prev]', stage).disabled = pAt === 0;
    $('[data-fwd]', stage).textContent = pAt === n - 1 ? 'Start over' : 'Next';
  }

  stage.addEventListener('click', e => {
    if (!walkP) return;
    if (e.target.closest('[data-prev]')) walkStep(pAt - 1);
    else if (e.target.closest('[data-fwd], .pf-proto__device')) walkStep(pAt === walkP.flow.length - 1 ? 0 : pAt + 1);
    else if (e.target.closest('[data-dot]')) walkStep(+e.target.closest('[data-dot]').dataset.dot);
  });

  function closeProto() {
    protoLayer.hidden = true;
    stage.innerHTML = '';
    walkP = null;
    if (protoFrom && protoFrom.isConnected) protoFrom.focus({ preventScroll: true });
    protoFrom = null;
  }
  protoLayer.addEventListener('click', e => { if (e.target.closest('[data-pf-dismiss]')) closeProto(); });

  // ------------------------------------------------------------ search: type a tool, a company or a term
  const find = document.createElement('div');
  find.className = 'pf-layer pf-find'; find.hidden = true;
  find.innerHTML = `<div class="pf-find__glow" aria-hidden="true"></div><div class="pf-layer__scrim" data-find-close></div>
    <div class="pf-find__panel" role="dialog" aria-modal="true" aria-label="Search the portfolio">
      <label class="pf-find__field">${LENS}<input type="search" autocomplete="off" spellcheck="false" placeholder="A tool, a company, a term…" aria-describedby="pf-find-status"><kbd data-find-close>Esc</kbd></label>
      <div class="pf-find__chips" aria-label="Suggestions"></div>
      <p class="pf-find__status" id="pf-find-status" aria-live="polite"></p>
      <ol class="pf-find__results"></ol>
    </div>`;
  shell.append(find);
  const fIn = $('input', find), fList = $('.pf-find__results', find), fStatus = $('.pf-find__status', find), fChips = $('.pf-find__chips', find);
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '');
  // what each project can be found by, strongest first
  let index = null;
  function buildIndex() {
    index = P.map((p, i) => {
      const text = [p.summary, p.headline, p.challenge, p.platform, p.insight && p.insight.text, p.insight && p.insight.note,
        ...(p.goals || []).flatMap(g => [g.title, g.text]), ...(p.outcomes || []), ...(p.facts || []).map(f => f[1]),
        ...(p.story || []).flatMap(b => [b.kicker, b.title, b.quote, ...(b.text || []), ...(b.list || []), ...(b.images || []).map(m => m.caption)]),
        ...(p.flow || []).flatMap(f => [f.title, f.text]), ...(p.details || []).flatMap(d => [d.title, ...d.notes.map(n => n.label)])].filter(Boolean);
      return { i, fields: [
        ['tool', 100, p.tools || []], ['company', 90, [p.company, p.client]], ['project', 80, [p.name]],
        ['tag', 70, p.tags || []], ['role', 50, [p.position, p.role]], ['text', 20, text]] };
    });
  }
  function search(q) {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length || norm(q).trim().length < 2) return [];
    const hits = [];
    index.forEach(({ i, fields }) => {
      let best = null;
      for (const [kind, w, vals] of fields) {
        for (const v of vals) {
          if (!v) continue;
          const n = norm(v);
          if (words.every(x => n.includes(x))) {
            const exact = n === words.join(' ') ? 10 : 0;
            if (!best || w + exact > best.score) best = { kind, score: w + exact, v };
          }
        }
        if (best && best.kind !== 'text') break;
      }
      if (!best) { // words spread over the whole project
        const all = fields.flatMap(f => f[2]).filter(Boolean).map(norm).join(' ');
        if (words.every(x => all.includes(x))) best = { kind: 'text', score: 10, v: '' };
      }
      if (best) hits.push({ i, ...best });
    });
    // a tool is a fact, not a mention: "Figma" lists only the projects made with it
    if (hits.some(h => h.kind === 'tool' && norm(h.v) === words.join(' '))) return hits.filter(h => h.kind === 'tool').sort((a, b) => a.i - b.i);
    return hits.sort((a, b) => b.score - a.score || a.i - b.i);
  }
  const snippet = (v, q) => {
    const n = norm(v), w = norm(q).split(/\s+/).filter(Boolean)[0], k = n.indexOf(w);
    if (k < 0) return esc(v.slice(0, 120));
    const a = Math.max(0, k - 50), b = Math.min(v.length, k + w.length + 70);
    return (a ? '…' : '') + esc(v.slice(a, k)) + `<mark>${esc(v.slice(k, k + w.length))}</mark>` + esc(v.slice(k + w.length, b)) + (b < v.length ? '…' : '');
  };
  const why = (h, q) => h.kind === 'tool' ? `Made with ${esc(h.v)}` : h.kind === 'company' ? 'Company' : h.kind === 'project' ? 'Project'
    : h.kind === 'tag' ? esc(h.v) : h.kind === 'role' ? esc(h.v) : h.v ? snippet(h.v, q) : 'Mentioned across the project';
  function runFind() {
    const q = fIn.value, hits = search(q);
    find.classList.toggle('has-query', !!q.trim());
    find.classList.remove('is-pulse'); void find.offsetWidth; find.classList.add('is-pulse');
    if (!q.trim()) { fStatus.textContent = ''; fList.innerHTML = ''; return; }
    const top = hits[0];
    fStatus.textContent = !hits.length ? `Nothing in the portfolio matches “${q.trim()}” yet.`
      : top.kind === 'tool' && hits.every(h => h.kind === 'tool') ? `${hits.length} ${hits.length === 1 ? 'project was' : 'projects were'} made with ${top.v}.`
      : `${hits.length} ${hits.length === 1 ? 'project' : 'projects'} for “${q.trim()}”.`;
    fList.innerHTML = hits.map((h, n) => {
      const p = P[h.i], c = C[companyOf(h.i)], logo = c.items.map(i => P[i].logo).find(Boolean);
      return `<li style="--d:${n * 40}ms"><button type="button" data-hit="${h.i}">
        ${logo ? `<img src="${esc(logo)}" alt="" width="36" height="36">` : '<span class="pf-find__dot"></span>'}
        <span><b>${esc(p.name)}</b><small>${esc(c.name)}${P[c.items[0]].position || p.role ? ` · ${esc(P[c.items[0]].position || p.role)}` : ''}</small></span>
        <em class="${h.kind === 'text' ? 'is-text' : ''}">${why(h, q)}</em>
      </button></li>`;
    }).join('');
  }
  function openFind() {
    if (!P.length) return;
    if (!index) buildIndex();
    if (!fChips.innerHTML) {
      const tools = [...new Set(P.flatMap(p => p.tools || []))];
      const sug = [...tools, 'Design System', 'FinTech', 'Mobile', 'AI', 'Feedzai'].filter((v, k, a) => a.indexOf(v) === k).slice(0, 7);
      fChips.innerHTML = sug.map(v => `<button type="button" data-q="${esc(v)}">${esc(v)}</button>`).join('');
    }
    find.hidden = false;
    if (!reduceMotion) $('.pf-find__panel', find).animate([{ opacity: 0, transform: 'translateY(-12px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    fIn.value = ''; runFind();
    setTimeout(() => fIn.focus(), 30);
  }
  function closeFind() { find.hidden = true; const b = $('[data-find]', crumbs); if (b) b.focus({ preventScroll: true }); }
  fIn.addEventListener('input', runFind);
  fIn.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const b = $('[data-hit]', fList); if (b) b.click(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); const b = $('[data-hit]', fList); if (b) b.focus(); }
  });
  find.addEventListener('keydown', e => {
    if (!e.target.closest('[data-hit]') || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    const li = e.target.closest('li'), to = e.key === 'ArrowDown' ? li.nextElementSibling : li.previousElementSibling;
    if (to) $('button', to).focus(); else if (e.key === 'ArrowUp') fIn.focus();
  });
  find.addEventListener('click', e => {
    if (e.target.closest('[data-find-close]')) { closeFind(); return; }
    const chip = e.target.closest('[data-q]');
    if (chip) { fIn.value = chip.dataset.q; runFind(); fIn.focus(); return; }
    const hit = e.target.closest('[data-hit]');
    if (hit) { const i = +hit.dataset.hit; find.hidden = true; show(companyOf(i), P[i].id); }
  });

  // ------------------------------------------------------------ image viewer (the album)
  const zoom = document.createElement('div');
  zoom.className = 'pf-layer pf-zoom';
  zoom.hidden = true;
  zoom.setAttribute('role', 'dialog');
  zoom.setAttribute('aria-modal', 'true');
  zoom.setAttribute('aria-label', 'Images');
  zoom.innerHTML = `<div class="pf-layer__scrim" data-pf-dismiss></div>
    <figure class="pf-zoom__fig"><img alt=""><figcaption><span class="pf-zoom__cap"></span><span class="pf-zoom__n"></span></figcaption></figure>
    <button class="pf-zoom__nav is-prev" type="button" data-zprev aria-label="Previous image">${ICON.left}</button>
    <button class="pf-zoom__nav is-next" type="button" data-znext aria-label="Next image">${ICON.right}</button>
    <button class="modal__close pf-zoom__close" type="button" data-pf-dismiss aria-label="Close images"><kbd>Esc</kbd><span class="only-fine">to close</span><span class="only-touch">Close</span></button>`;
  shell.appendChild(zoom);
  let zoomFrom = null, zAt = 0;

  function zoomTo(n, dir) {
    if (!gallery.length) return;
    zAt = (n + gallery.length) % gallery.length;
    const g = gallery[zAt];
    const im = $('img', zoom);
    im.src = g.src; im.alt = g.cap;
    $('.pf-zoom__cap', zoom).textContent = g.cap;
    $('.pf-zoom__n', zoom).textContent = gallery.length > 1 ? `${zAt + 1} / ${gallery.length}` : '';
    zoom.classList.toggle('is-single', gallery.length < 2);
    if (dir && !reduceMotion) im.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
  function openZoom(n, from) {
    zoomFrom = from;
    zoom.hidden = false;
    zoomTo(n);
    if (!reduceMotion && from) {
      const r = from.getBoundingClientRect(), fig = $('.pf-zoom__fig', zoom).getBoundingClientRect();
      $('.pf-zoom__fig', zoom).animate([{ transform: `translate(${r.left + r.width / 2 - (fig.left + fig.width / 2)}px, ${r.top + r.height / 2 - (fig.top + fig.height / 2)}px) scale(${Math.max(0.1, r.width / fig.width)})`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    $('.pf-zoom__close', zoom).focus({ preventScroll: true });
  }
  function closeZoom() {
    zoom.hidden = true;
    if (zoomFrom && zoomFrom.isConnected) zoomFrom.focus({ preventScroll: true });
    zoomFrom = null;
  }
  zoom.addEventListener('click', e => {
    if (e.target.closest('[data-zprev]')) zoomTo(zAt - 1, -1);
    else if (e.target.closest('[data-znext]')) zoomTo(zAt + 1, 1);
    else if (e.target.closest('[data-pf-dismiss]')) closeZoom();
  });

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
      root.classList.remove('is-stacked');
      if (!(window.LandingModal && window.LandingModal.open) && !(window.LandingResume && window.LandingResume.isOpen)) document.documentElement.classList.remove('modal-open');
    };
    lockLayer.hidden = true;
    root.classList.remove('is-gated');
    protoLayer.hidden = true;
    find.hidden = true;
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
    const top = !zoom.hidden ? zoom : !lockLayer.hidden ? lockLayer : !protoLayer.hidden ? protoLayer : !find.hidden ? find : shell;
    if (top === shell && P.length && ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/INPUT|TEXTAREA/.test(e.target.tagName)))) { e.preventDefault(); openFind(); return; }
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (top === find) closeFind(); else if (top === zoom) closeZoom(); else if (top === protoLayer) closeProto(); else close();
      return;
    }
    if (top === zoom && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault(); const d = e.key === 'ArrowRight' ? 1 : -1; zoomTo(zAt + d, d); return;
    }
    if (top === protoLayer && walkP && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault(); walkStep(pAt + (e.key === 'ArrowRight' ? 1 : -1)); return;
    }
    if (top === shell && e.target.tagName !== 'INPUT' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.closest('.pf__tabs')) {
      e.preventDefault();
      show(step(e.key === 'ArrowRight' ? 1 : -1));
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
