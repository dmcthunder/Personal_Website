/* Resume: the CV told as a story, in the same shell as the portfolio.
 *
 *  - Public on purpose: everything here is already in the PDF resume, so no vault.
 *  - Hero with the headline and a few figures, then a career strip (every role on one
 *    time axis) that sticks while you scroll through the roles, one chapter each.
 *    The strip, the progress bar and the accent follow the role on screen.
 *  - Roles with work in the portfolio get a "See the work" link into it.
 *  - Side projects follow on a lane of their own, then skills, learning and education, and a way to get in touch.
 *
 * Opens from the Resume pill and from links like /#resume or /#resume/feedzai.
 */
(function () {
  'use strict';

  const root = document.getElementById('rs');
  if (!root) return;

  const PDF = 'https://drive.google.com/file/d/1DkPLhMT8ySsHna5M7xYUCqnrsxX_Ha30/view?usp=share_link';
  const EMAIL = 'diogomaiacaetano@icloud.com';

  // ------------------------------------------------------------ the CV (from Resume_DiogoMaiaCaetano.pdf)
  const CV = {
    name: 'Diogo Maia Caetano',
    title: 'Lead Product Designer specialized in Enterprise SaaS and Design Systems',
    summary: 'Passionate about crafting intuitive user experiences, scalable design systems, and product strategies that bridge business goals with user needs. 11+ years leading end-to-end Product Design, UX/UI Design, prototyping, user research, and interaction design for pharma, retail, and communications platforms. Expert in cross-functional collaboration, stakeholder management, Agile environments, accessibility (WCAG), and delivering measurable impact through human-centered solutions.',
    stats: [
      ['11', '+', 'years leading end-to-end product design'],
      ['200', '+', 'person product org built on a design system he set up'],
      ['5', '', 'design systems and UI kits, from first token to adoption']
    ],
    skills: ['Enterprise SaaS', 'Design Systems', 'Figma', 'Prototyping', 'User Research', 'Usability Testing', 'Interaction Design', 'Wireframing', 'User Flows', 'Responsive Design', 'Accessibility (WCAG)', 'Design Thinking', 'A/B Testing', 'Information Architecture', 'Cross-functional Collaboration', 'Stakeholder Management', 'Agile/Scrum', 'Google Workspace', 'Salesforce', 'Microsoft Integrations'],
    top: 3, // the first skills are the ones he leads with
    jobs: [
      { id: 'taste-labs', co: 'Taste Labs', role: 'Integrated Designer (Critique & Art Direction)', from: '07/2026', to: null, place: 'Remote', logo: 'assets/logos/taste-labs.png', accent: '#ffffff', industry: 'AI',
        story: 'Evaluate AI-generated digital products and visual design outputs, including websites, web apps, presentations, SVG graphics and motion.',
        notes: ['Create detailed prompts and iterative design tasks to test AI model capabilities.', 'Compare and evaluate model outputs using structured design criteria including layout, hierarchy, typography, colour, accessibility, usability and visual execution.', 'Provide structured feedback, ratings and rationales to support model evaluation and improvement.'] },
      { id: 'astrazeneca', co: 'AstraZeneca', role: 'Product Designer', from: '12/2025', to: '06/2026', place: 'Lisbon, PT · Remote', logo: 'assets/logos/astrazeneca.png', accent: '#D7B8FF', industry: 'Pharma', work: 'astrazeneca',
        story: 'Providing design guidance and solutions across multiple pharma industry initiatives, translating complex clinical and operational workflows into clear, human-centred digital experiences.' },
      { id: 'sensei', co: 'Sensei', role: 'Product Designer', from: '05/2025', to: '12/2025', place: 'Lisbon, PT', logo: 'assets/logos/sensei.png', accent: '#E5F28A', industry: 'Retail', work: 'sensei',
        story: 'Led the redesign of the FAST Platform and in-store retail app, spearheading a scalable Design System adopted across all product lines. Enhanced operational efficiency and usability for food retail staff through user-centered research and prototyping.',
        proof: 'Design system adopted across all product lines' },
      { id: '8x8', co: '8x8', role: 'Lead Product Designer', from: '12/2022', to: '09/2024', place: 'Remote', logo: 'assets/logos/8x8.png', accent: '#E4002B', industry: 'Communications', work: '8x8-store-of-the-future',
        story: 'Led design for Work App, Jitsi, Oxygen Design System, and key integrations (Google Workspace, Microsoft, Salesforce). Designed and shipped the Store of the Future concept and Google Workspace Integration, streamlining customer onboarding and significantly reducing time-to-value for enterprise users.',
        tags: ['Google', 'Microsoft', 'Salesforce'] },
      { id: 'feedzai', co: 'Feedzai', role: 'Senior Product Designer', from: '07/2021', to: '12/2022', place: 'Lisbon, PT', logo: 'assets/logos/feedzai.png', accent: '#B9FF8D', industry: 'FinTech', work: 'feedzai',
        story: 'Co-created the Feedzai RiskOps Studio and established the company’s flagship Design System as the foundation for a 200+ person product organization. Defined new design principles that improved consistency, scalability, and usability across the risk intelligence platform.',
        proof: 'DS foundation for 200+ person product org' },
      { id: 'outsystems', co: 'OutSystems', role: 'UX/UI Designer', from: '06/2020', to: '12/2020', place: 'Lisbon, PT', logo: 'assets/logos/outsystems.png', accent: '#ffffff',
        notes: ["Be an advocate for the user experience and user interface design practices in the R&D area, and voice our users' needs to help build a better product;",
          "Collaborate with cross-functional teams, within an Agile approach, to drive the design process from ideation to product delivery and launch;",
          "Head user and product research, lead ideation processes, detail end-to-end mockup solutions/prototypes, and drive user testing sessions in iteration for proven great solution;",
          "Get into our clients' shoes to effectively find issues and draw pragmatic solutions;",
          "Be driven, flexible and enthusiastic, bringing new inspiring ideas to the teams."] },
      { id: 'papersoft', co: 'Papersoft', role: 'Senior Product Designer', from: '08/2019', to: '06/2020', place: 'Lisbon, PT', logo: 'assets/logos/papersoft.png', accent: '#00B4E0', work: 'papersoft',
        story: 'Developed a cohesive UI Kit, unifying design efforts while fostering creativity across teams.' },
      { id: 'apiax', co: 'Apiax', role: 'Product Designer', from: '10/2018', to: '08/2019', place: 'Lisbon, PT', logo: 'assets/logos/apiax.png', accent: '#ffffff', industry: 'RegTech',
        story: 'Developed a cohesive UI Kit, ensuring a unified design language across products.' },
      { id: 'anybrain', co: 'AnyBrain', role: 'Founding Product Designer', from: '03/2017', to: '10/2018', place: 'Braga, PT', logo: 'assets/logos/anybrain.png', accent: '#3ED29C', work: 'performetric' },
      { id: 'quizlyse', co: 'Quizlyse', role: 'Trainee UX/UI', from: '01/2016', to: '06/2016', place: 'Barcelona, ES', accent: '#ffffff' }
    ],
    // side projects share the career strip, on a lane of their own (dates and copy from his LinkedIn)
    sides: [
      { id: 'jammin', co: 'Jammin’', role: 'Founder & CEO', from: '10/2024', to: null, place: 'Lisbon, PT · Remote', logo: 'assets/logos/jammin.png', accent: '#FF76A2', industry: 'Music', work: 'jammin',
        story: 'Built and shipped a collaborative music platform from 0→1, letting musicians connect and play together in real time, wherever they are.',
        notes: ['#6 Product of the Day on Product Hunt.', 'Considered one of the most promising startups in Portugal, which earned an invitation to Web Summit 2025.', 'Partnerships with LX Music Network, Music Tech Hub Barcelona and Unicorn Factory.'],
        tags: ['Product Strategy', 'UX', 'UI', 'Research', 'Branding', 'Go-to-market', 'Fundraising', 'Growth', 'Analytics', 'Product Management', 'Front-end collaboration'] },
      { id: 'papertray', co: 'Papertray', role: 'Creator', from: '2026', to: null, place: 'Lisbon, PT · Remote', logo: 'assets/logos/papertray.png', accent: '#4E9EF2', industry: 'Productivity', work: 'papertray',
        story: 'Papertray is a calm to-do app for you and the people you share your life or work with. Your own lists stay yours; any project or area can be shared, handed off and tracked as a ring.' },
      { id: 'mcds', co: 'MCDS', role: 'Founder & Designer', from: '05/2025', to: null, place: 'Lisbon, PT · Remote', logo: 'assets/logos/mcds.png', accent: '#F2C94C' },
      { id: 'newsub', co: 'NewSub', role: 'Founder & CEO', from: '08/2023', to: '07/2024', place: 'Lisbon, PT · Remote', logo: 'assets/logos/newsub.png', accent: '#ffffff' },
      { id: 'ux-collective', co: 'UX Collective', role: 'Writing about Design', own: false, // a publication he writes for, not one he founded
        from: '01/2021', to: '12/2025', place: 'Remote', logo: 'assets/logos/ux-collective.png', accent: '#01CCFF',
        story: 'Occasional articles for Bootcamp, a UX Collective publication of resources and opinion pieces about UX, UI and products.' },
      { id: 'the-anti-dogma', co: 'The Anti Dogma', role: 'Founder & CEO', from: '01/2021', to: '06/2021', place: 'Lisbon, PT · Remote', logo: 'assets/logos/the-anti-dogma.png', accent: '#ffffff',
        story: 'Six months in an acceleration program to create a startup. The project failed, but it was a significant lesson in what to improve as a business owner, and in what the goals are.' }
    ],
    courses: { school: 'Interaction Design Foundation', meta: '6 courses · 2021 – 2023',
      list: ['UX Management: Strategy and Tactics', 'How to Design for Augmented and Virtual Reality', 'Mobile User Experience (UX) Design', 'Emotional Design: How to Make Products People Will Love', 'Accessibility: How to Design for All', 'Interaction Design for Usability'] },
    cert: { name: 'Enterprise Design Thinking Practitioner', meta: 'IBM Certificate · 2020' },
    education: [
      { level: 'Masters', name: 'Multimedia Design', school: 'Universidade da Beira Interior', when: '09/2014 – 03/2017' },
      { level: 'Bachelors', name: 'Communication Design', school: 'ARCA-EUAC', when: '09/2011 – 06/2014' }
    ]
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = root) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date();
  const ym = s => { if (!s) return now.getFullYear() * 12 + now.getMonth(); if (!s.includes('/')) return +s * 12; const [m, y] = s.split('/'); return +y * 12 + (+m - 1); };
  const label = s => { if (!s) return 'Now'; if (!s.includes('/')) return s; const [m, y] = s.split('/'); return `${MON[+m - 1]} ${y}`; };
  function span(j) {
    if (!j.from.includes('/')) return ''; // only the year is known
    const n = ym(j.to) - ym(j.from) + 1;
    const y = Math.floor(n / 12), m = n % 12;
    return [y ? `${y} yr${y > 1 ? 's' : ''}` : '', m ? `${m} mo${m > 1 ? 's' : ''}` : ''].filter(Boolean).join(' ');
  }

  const ICON = {
    arrow: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M8 24h32M28 12l12 12-12 12"/></svg>',
    check: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M8 0.8 9.9 2.2l2.3-.1.7 2.2 1.9 1.4-.8 2.2.8 2.2-1.9 1.4-.7 2.2-2.3-.1L8 15.2l-1.9-1.4-2.3.1-.7-2.2L1.2 10.3 2 8.1l-.8-2.2 1.9-1.4.7-2.2 2.3.1L8 .8Z"/><path fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="m5.3 8.2 1.8 1.8 3.6-3.8"/></svg>'
  };

  const shell = $('.pf__shell');
  const scroller = $('.pf__scroll');
  const story = $('.pf__story');
  const bar = $('.pf__progress span');
  let opener = null;
  let cleanups = [];

  function letters(text) {
    let k = 0;
    return text.split(' ').map(w => `<span class="pf-word">${[...w].map(c => `<span style="animation-delay:${80 + (k++) * 30}ms">${esc(c)}</span>`).join('')}</span>`).join(' ');
  }
  const pills = (list, cls) => `<ul class="tags rs-tags ${cls || ''}">${list.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  const workBtn = (id, co) => `<button class="rs-work" type="button" data-rs-work="${esc(id)}"><span>See the work at ${esc(co)}</span>${ICON.arrow}</button>`;

  // ------------------------------------------------------------ building blocks
  // the figures up top follow the data: side projects count as experiences too
  function stats() {
    const founded = CV.sides.filter(j => /founder/i.test(j.role)).length;
    const mine = CV.sides.filter(j => j.own !== false).length;
    const [years, ...rest] = CV.stats;
    return [years,
      [String(CV.jobs.length + CV.sides.length), '', `experiences: ${CV.jobs.length} companies, ${mine} ventures of his own and writing for UX Collective`],
      [String(founded), '', `startups and ventures founded`]].concat(rest);
  }

  function hero() {
    const first = CV.jobs[CV.jobs.length - 1];
    return `<header class="rs-hero">
        <p class="pf-hero__count"><img src="assets/avatar.png" alt="" width="32" height="32"><span>Resume</span> ${label(first.from).split(' ')[1]} – today</p>
        <h2 class="pf-hero__name" id="rs-title">${letters(CV.name)}</h2>
        <p class="pf-headline" data-reveal>${esc(CV.title)}</p>
        <p class="pf-hero__summary" data-reveal>${esc(CV.summary)}</p>
        <dl class="rs-stats">${stats().map(([n, plus, t], k) => `<div data-reveal style="transition-delay:${k * 90}ms"><dt><span data-count="${n}">0</span>${plus}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>
      </header>`;
  }

  // every role on one time axis: the bar's length is the time spent there
  function strip() {
    const all = CV.jobs.concat(CV.sides);
    const a = Math.min(...all.map(j => ym(j.from))), b = ym(null) + 1, total = b - a;
    const years = [];
    for (let y = Math.ceil(a / 12); y * 12 < b; y++) years.push(y);
    // one row for the jobs, then one row per side project
    const rows = [{ name: 'Work', items: CV.jobs.slice().reverse() }].concat(CV.sides.map(j => ({ name: j.co, items: [j], side: true })));
    const bar = (j, side) => {
      const l = (ym(j.from) - a) / total * 100, w = (ym(j.to) - ym(j.from) + 1) / total * 100;
      return `<a class="rs-strip__job ${side ? 'is-side' : ''}" href="#resume/${esc(j.id)}" data-rs-jump="${esc(j.id)}" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%;--c:${esc(j.accent)}" aria-label="${esc(j.co)}, ${esc(label(j.from))} to ${esc(label(j.to))}"><i></i><b>${esc(j.co)}</b></a>`;
    };
    return `<nav class="rs-strip" aria-label="Career, oldest to newest">
        <div class="rs-strip__track" style="--rows:${rows.length}">
          ${years.map(y => `<span class="rs-strip__year" style="left:${((y * 12 - a) / total * 100).toFixed(2)}%">${y % 2 ? '' : y}</span>`).join('')}
          ${rows.map((r, k) => `<div class="rs-strip__row ${r.side ? 'is-side' : ''}" style="--k:${k}"><span class="rs-strip__lane">${esc(r.name)}</span>${r.items.map(j => bar(j, r.side)).join('')}</div>`).join('')}
        </div>
      </nav>`;
  }

  function chapter(j, n, side) {
    const logo = j.logo ? `<img src="${esc(j.logo)}" alt="" width="48" height="48">` : `<span class="rs-job__mono" aria-hidden="true">${esc(j.co[0])}</span>`;
    return `<section class="rs-job ${j.story || j.notes ? '' : 'is-short'} ${side ? 'is-side' : ''}" id="rs-${esc(j.id)}" data-rs-job="${esc(j.id)}" style="--c:${esc(j.accent)}">
        <p class="rs-job__when" data-reveal>
          <small>${pad(n)}</small>
          <b>${esc(label(j.from))} – ${esc(label(j.to))}</b>
          <span>${esc(span(j))}</span>
          <span>${esc(j.place)}</span>
        </p>
        <div class="rs-job__body" data-reveal>
          <h3 class="rs-job__co">${logo}${esc(j.co)}${j.to ? '' : '<em>Now</em>'}</h3>
          <p class="rs-job__role">${esc(j.role)}${j.industry ? ` <span>· ${esc(j.industry)}</span>` : ''}</p>
          ${j.story ? `<p class="rs-job__story">${esc(j.story)}</p>` : ''}
          ${j.notes ? `<ul class="rs-job__notes">${j.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
          ${j.proof ? `<p class="rs-proof">${ICON.check}${esc(j.proof)}</p>` : ''}
          ${j.tags ? pills(j.tags) : ''}
          ${j.work ? workBtn(j.work, j.co) : ''}
        </div>
      </section>`;
  }

  function skills() {
    return `<section class="pf-ch rs-sec" id="rs-skills">
        <p class="pf-ch__label" data-reveal>Skills</p>
        <div data-reveal>${`<ul class="tags rs-tags rs-skills">${CV.skills.map((t, k) => `<li class="${k < CV.top ? 'is-top' : ''}" style="--d:${k * 25}ms">${esc(t)}</li>`).join('')}</ul>`}</div>
      </section>`;
  }

  function learning() {
    const c = CV.courses;
    return `<section class="pf-ch rs-sec" id="rs-learning">
        <p class="pf-ch__label" data-reveal>Always learning</p>
        <div class="rs-learn">
          <div data-reveal>
            <h4>${esc(c.school)}</h4><p class="rs-muted">${esc(c.meta)}</p>
            <ol class="rs-courses">${c.list.map(l => `<li>${esc(l)}</li>`).join('')}</ol>
          </div>
          <div data-reveal style="transition-delay:90ms">
            <div class="rs-card"><h4>${esc(CV.cert.name)}</h4><p class="rs-muted">${esc(CV.cert.meta)}</p></div>
            ${CV.education.map(e => `<div class="rs-card"><p class="rs-level">${esc(e.level)}</p><h4>${esc(e.name)}</h4><p>${esc(e.school)}</p><p class="rs-muted">${esc(e.when)}</p></div>`).join('')}
          </div>
        </div>
      </section>`;
  }

  function outro() {
    return `<footer class="rs-outro" data-reveal>
        <p class="rs-outro__line">Let’s make something<br>a little simpler.</p>
        <div class="rs-outro__ctas">
          <a class="cta cta--primary" href="mailto:${EMAIL}"><span class="cta__track"><svg class="cta__icon" width="16" height="16" aria-hidden="true"><use href="#i-email"/></svg><span class="cta__label">Send email</span><svg class="cta__icon" width="16" height="16" aria-hidden="true"><use href="#i-open"/></svg></span></a>
          <a class="cta" href="${PDF}" target="_blank" rel="noopener"><span class="cta__track"><svg class="cta__icon" width="16" height="16" aria-hidden="true"><use href="#i-news"/></svg><span class="cta__label">Download PDF</span><svg class="cta__icon" width="16" height="16" aria-hidden="true"><use href="#i-open"/></svg></span></a>
        </div>
      </footer>`;
  }

  function render() {
    return `${hero()}
      <div class="rs-career">
        <h3 class="rs-kicker" data-reveal>Experience <sup>${CV.jobs.length + CV.sides.length}</sup></h3>
        ${strip()}
        ${CV.jobs.map((j, k) => chapter(j, CV.jobs.length - k)).join('')}
        <h3 class="rs-kicker rs-kicker--side" id="rs-side" data-reveal>On the side <sup>${CV.sides.length}</sup></h3>
        ${CV.sides.map((j, k) => chapter(j, CV.sides.length - k, true)).join('')}
      </div>
      ${skills()}
      ${learning()}
      ${outro()}`;
  }

  // ------------------------------------------------------------ motion
  function countUp(el) {
    const to = +el.dataset.count;
    if (reduceMotion) { el.textContent = to; return; }
    const t0 = performance.now(), d = 1100;
    const tick = t => {
      const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(to * e);
      if (k < 1) el._raf = requestAnimationFrame(tick);
    };
    el._raf = requestAnimationFrame(tick);
  }

  let active = null;
  function setActive(id) {
    if (id === active) return;
    active = id;
    const j = CV.jobs.concat(CV.sides).find(x => x.id === id);
    root.style.setProperty('--loader', j ? j.accent : '#ffffff');
    story.querySelectorAll('.rs-strip__job').forEach(a => a.classList.toggle('is-on', a.dataset.rsJump === id));
    story.querySelectorAll('.rs-job').forEach(s => s.classList.toggle('is-on', s.dataset.rsJob === id));
    if (id) {
      const h = '#resume/' + id;
      if (location.hash !== h && !root.hidden) history.replaceState(null, '', h);
    }
  }

  function wire() {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in'); io.unobserve(e.target);
      e.target.querySelectorAll('[data-count]').forEach(countUp);
    }), { root: scroller, threshold: 0.12 });
    story.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
    cleanups.push(() => io.disconnect());

    // the role crossing the middle of the screen leads the strip and the colours
    const jobs = [...story.querySelectorAll('.rs-job')];
    const career = $('.rs-career', story);
    const pick = () => {
      const r = scroller.getBoundingClientRect(), mid = r.top + r.height * 0.45;
      const c = career.getBoundingClientRect();
      if (c.top > mid || c.bottom < mid) { setActive(null); return; }
      let on = jobs[0];
      jobs.forEach(s => { if (s.getBoundingClientRect().top <= mid) on = s; });
      setActive(on.dataset.rsJob);
    };
    scroller.addEventListener('scroll', pick, { passive: true });
    cleanups.push(() => scroller.removeEventListener('scroll', pick));
    pick();
  }

  function jump(id, instant) {
    const sec = story.querySelector(`#rs-${CSS.escape(id)}`);
    if (!sec) return;
    const st = $('.rs-strip', story);
    story.querySelectorAll('[data-reveal]').forEach(el => { if (el.getBoundingClientRect().top < sec.getBoundingClientRect().bottom) el.classList.add('is-in'); });
    const top = sec.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - (st && sec.classList.contains('rs-job') ? st.offsetHeight + 8 : 0);
    scroller.scrollTo({ top, behavior: instant || reduceMotion ? 'auto' : 'smooth' });
  }

  story.addEventListener('click', e => {
    const j = e.target.closest('[data-rs-jump]');
    if (j) { e.preventDefault(); jump(j.dataset.rsJump); return; }
    const w = e.target.closest('[data-rs-work]');
    // the portfolio opens on top of the resume: its password asks right here, and closing
    // either the question or the portfolio lands back on this role
    if (w && window.LandingPortfolio) {
      document.getElementById('pf').classList.add('is-stacked');
      window.LandingPortfolio.open(w.dataset.rsWork, w);
    }
  });

  // ------------------------------------------------------------ open / close
  function onScroll() {
    const max = scroller.scrollHeight - scroller.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? scroller.scrollTop / max : 0})`;
  }
  scroller.addEventListener('scroll', onScroll, { passive: true });

  function open(id, from) {
    // a badge window may be open underneath: close it first
    const win = document.querySelector('.modal:not([hidden]):not(.pf) [data-close]');
    if (win) win.click();
    if (window.LandingPortfolio && window.LandingPortfolio.isOpen) window.LandingPortfolio.close();
    opener = from || null;
    root.hidden = false;
    document.documentElement.classList.add('modal-open');
    active = null;
    root.style.setProperty('--loader', '#ffffff');
    story.innerHTML = render();
    story.classList.remove('is-entering');
    if (!reduceMotion) {
      void story.offsetWidth; story.classList.add('is-entering');
      shell.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    scroller.scrollTop = 0;
    wire();
    if (id) {
      jump(id, true);
      // fonts and logos can shift the page while they load: land on the role again once they have
      const again = () => { if (!root.hidden) jump(id, true); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
      if (document.readyState !== 'complete') window.addEventListener('load', again, { once: true });
    }
    onScroll();
    if (!id && location.hash !== '#resume') history.replaceState(null, '', '#resume');
    shell.focus({ preventScroll: true });
  }

  function close(instant) {
    if (root.hidden) return;
    const done = () => {
      root.hidden = true;
      cleanups.forEach(f => f()); cleanups = [];
      story.querySelectorAll('[data-count]').forEach(el => cancelAnimationFrame(el._raf));
      story.innerHTML = '';
      if (!(window.LandingModal && window.LandingModal.open)) document.documentElement.classList.remove('modal-open');
    };
    if (location.hash.startsWith('#resume')) history.replaceState(null, '', location.pathname + location.search);
    if (opener && instant !== true) opener.focus({ preventScroll: true });
    if (reduceMotion || instant === true) { done(); return; }
    const a = shell.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(24px)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = () => { a.cancel(); done(); };
  }

  $('[data-rs-close]').addEventListener('click', () => close());

  document.querySelectorAll('[data-resume]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault();
    open(b.dataset.resume, b.closest('.modal') ? document.querySelector('.ctas [data-resume]') : b);
  }));

  function focusables(el) {
    return [...el.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(n => !n.closest('[hidden]') && n.getClientRects().length);
  }

  document.addEventListener('keydown', e => {
    if (root.hidden || (window.LandingPortfolio && window.LandingPortfolio.isOpen)) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'Tab') {
      const f = focusables(shell);
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !shell.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !shell.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    }
  }, true);

  // deep links: /#resume or /#resume/feedzai
  const m = location.hash.match(/^#resume(?:\/([\w-]+))?$/);
  if (m) open(m[1], document.querySelector('.ctas [data-resume]'));

  window.LandingResume = { open, close, get isOpen() { return !root.hidden; } };
})();
