/* Madin Kebaya: motion dan interaksi. Vanilla JS, tanpa dependensi.
   Kelas .m-on dipasang di <head>; tanpa JS atau dengan reduced motion, semua konten tetap tampil. */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const motion = root.classList.contains('m-on');

  /* ---------- Teks: pecah per kata ---------- */
  const splitWords = (el, make) => {
    const words = [];
    [...el.childNodes].forEach(node => {
      if (node.nodeType === 1) return void words.push(...splitWords(node, make));
      if (node.nodeType !== 3 || !node.textContent.trim()) return;
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (!part.trim()) return void frag.append(' ');
        const [outer, word] = make(part);
        frag.append(outer);
        words.push(word);
      });
      node.replaceWith(frag);
    });
    return words;
  };
  const span = (cls, content = '') => {
    const s = document.createElement('span');
    s.className = cls;
    s.append(content);
    return s;
  };

  /* Judul hero: kata naik satu per satu. Pembaca layar mendapat kalimat utuh. */
  const splitHero = () => {
    const hero = $('.hero-title');
    if (!hero) return;
    const visible = span('m-vis');
    visible.setAttribute('aria-hidden', 'true');
    const full = span('sr-only', hero.textContent.trim().replace(/\s+/g, ' '));
    visible.append(...hero.childNodes);
    hero.append(full, visible);
    splitWords(visible, text => {
      const word = span('m-word', text);
      return [span('m-mask', word), word];
    }).forEach((w, i) => w.style.setProperty('--i', i));
    hero.classList.add('m-split');
  };

  /* ---------- Reveal saat masuk layar: [selector, efek, opsi] ---------- */
  const REVEALS = [
    ['.header-row > .logo, .site-nav a, .header-actions > .btn', 'drop', { stagger: true }],
    ['.menu-toggle', 'drop', { delay: 150 }],
    ['.hero-intro', 'fade', { delay: 450 }],
    ['.strip', 'fade', { delay: 650 }],
    ['.rule', 'rule'],
    ['.label-row', 'fade'],
    ['main h2:not(.sr-only)', 'fade'],
    ['.split-head > p', 'fade', { delay: 100 }],
    ['.k-head .h1', 'fade'],
    ['.arrow-down', 'fade', { delay: 200 }],
    ['.slider, .gallery-info', 'fade', { stagger: true }],
    ['.quote-text', 'fade'],
    ['.attribution', 'fade', { delay: 150 }],
    ['.frame', 'image'],
    ['.case-text', 'fade', { delay: 200 }],
    ['.step', 'fade', { stagger: true }],
    ['.tab-title', 'fade', { stagger: true }],
    ['.faq details', 'fade', { stagger: true }],
    ['.visit-body', 'fade', { delay: 150 }],
    ['.cta-row > *', 'fade', { stagger: true }],
    ['.wordmark', 'mask'],
    ['.footer-body', 'fade', { delay: 150 }],
  ];

  const setupReveals = () => {
    const reveal = el => {
      if (el.classList.contains('is-in')) return;
      void getComputedStyle(el).opacity; /* gambar keadaan awal dulu supaya transisinya berjalan */
      el.classList.add('is-in');
      io.unobserve(el);
      const wait = 1400 + (parseFloat(el.style.getPropertyValue('--delay')) || 0) + (parseFloat(el.style.getPropertyValue('--i')) || 0) * 80;
      setTimeout(() => {
        el.removeAttribute('data-m');
        el.classList.remove('is-in');
        el.style.removeProperty('--i');
        el.style.removeProperty('--delay');
      }, wait);
    };
    /* Elemen yang sudah terlewati (lompat lewat anchor) ikut ditampilkan */
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting || e.boundingClientRect.bottom < 0) reveal(e.target);
    }), { rootMargin: '0px 0px -10% 0px' });

    REVEALS.forEach(([selector, effect, { delay, stagger } = {}]) => {
      const counts = new Map();
      $$(selector).forEach(el => {
        if (el.closest('[data-m]')) return;
        el.dataset.m = effect;
        if (delay) el.style.setProperty('--delay', `${delay}ms`);
        if (stagger) {
          const group = el.closest('section, header, footer');
          const i = counts.get(group) || 0;
          counts.set(group, i + 1);
          el.style.setProperty('--i', Math.min(i, 7));
        }
        io.observe(el);
      });
    });
    document.addEventListener('focusin', e => {
      const el = e.target.closest?.('[data-m]');
      if (el) reveal(el);
    });
  };

  /* Label tombol: teks bergulir ke atas saat hover */
  const setupRolls = () => $$('.btn > span:first-child').forEach(label => {
    const text = label.textContent.trim();
    const copy = span('', text);
    copy.setAttribute('aria-hidden', 'true');
    const roll = span('m-roll', span('', text));
    roll.append(copy);
    label.replaceChildren(roll);
  });

  /* Kalimat besar: kata menyala mengikuti scroll */
  const setupFills = () => {
    const fills = $$('.statement').map(p => ({
      p, lit: -1,
      words: splitWords(p, text => { const s = span('m-fill', text); return [s, s]; }),
    }));
    let ticking = false;
    const update = () => {
      ticking = false;
      const start = innerHeight * 0.85, end = innerHeight * 0.4;
      fills.forEach(f => {
        const r = f.p.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, (start - r.top) / (r.height + start - end)));
        const lit = Math.round(progress * f.words.length);
        if (lit === f.lit) return;
        f.words.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
        f.lit = lit;
      });
    };
    const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    addEventListener('scroll', request, { passive: true });
    addEventListener('resize', request);
    update();
  };

  /* ---------- Strip foto ---------- */
  const SPEED = 24; /* px per detik */

  const duplicate = track => {
    const originals = [...track.children];
    const setWidth = track.scrollWidth || 1;
    const sets = Math.min(6, Math.max(1, Math.ceil(Math.max(innerWidth, screen.width) / setWidth)));
    for (let i = 1; i < sets * 2; i++) originals.forEach(item => {
      const copy = item.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      if (copy.matches('a')) copy.tabIndex = -1;
      track.append(copy);
    });
  };

  const setupStrip = () => {
    const strip = $('.strip'), track = $('.strip-track');
    if (!strip) return [];
    const base = track.children.length;
    duplicate(track);
    const copies = track.children.length / base;
    let size = 0, half = 0;
    const measure = () => {
      /* Dari variabel CSS, bukan lebar kartu, karena kartu yang di-hover sedang melebar */
      size = parseFloat(getComputedStyle(track.firstElementChild).height);
      half = size * base * copies / 2;
    };
    measure();
    addEventListener('resize', measure);
    let x = -half, velocity = 0, dragging = false, moved = false, hovering = false;
    let startX = 0, startPos = 0, lastX = 0, lastT = 0, last = performance.now();

    const tick = now => {
      const dt = Math.min(now - last, 100) / 1000;
      last = now;
      if (!dragging) {
        if (Math.abs(velocity) > 5) {
          x += velocity * dt;
          velocity *= Math.pow(0.04, dt);
        } else {
          velocity = 0;
          if (!strip.classList.contains('is-paused') && !hovering && !strip.contains(document.activeElement)) x += SPEED * dt;
        }
      }
      if (half) { while (x > 0) x -= half; while (x <= -half) x += half; }
      track.style.transform = `translate3d(${x}px, 0, 0)`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    strip.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      velocity = 0;
      startX = lastX = e.clientX;
      startPos = x;
      lastT = e.timeStamp;
    });
    strip.addEventListener('pointermove', e => {
      if (!dragging) return;
      if (!moved && Math.abs(e.clientX - startX) > 6) {
        moved = true;
        strip.setPointerCapture(e.pointerId); /* baru ditangkap setelah benar-benar digeser, supaya klik tetap sampai ke tautan */
        strip.classList.add('is-dragging');
      }
      x = startPos + (e.clientX - startX);
      const dt = (e.timeStamp - lastT) / 1000;
      if (dt > 0) velocity = (e.clientX - lastX) / dt;
      lastX = e.clientX;
      lastT = e.timeStamp;
    });
    const release = e => {
      if (!dragging) return;
      dragging = false;
      strip.classList.remove('is-dragging');
      velocity = !moved || e.timeStamp - lastT > 100 ? 0 : Math.max(-2500, Math.min(2500, velocity));
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => strip.addEventListener(t, release));
    strip.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hovering = true; });
    strip.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovering = false; if (!moved) dragging = false; } });
    strip.addEventListener('dragstart', e => e.preventDefault());
    strip.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
    strip.addEventListener('focusin', e => {
      const card = e.target.closest('.strip-card');
      if (card?.matches(':focus-visible')) { velocity = 0; x = -[...track.children].indexOf(card) * size; }
    });
    strip.classList.add('is-draggable');
    return [strip];
  };

  const setupSliders = () => $$('.slider').map(slider => {
    const slides = $$('.slide', slider);
    let current = 0;
    const show = n => {
      current = (n + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === current));
      slider.classList.remove('is-running');
      void slider.offsetWidth; /* mulai ulang garis progres */
      slider.classList.add('is-running');
    };
    slider.addEventListener('animationend', e => { if (e.animationName === 'slider-progress') show(current + 1); });
    const [prev, next] = $$('.slider-nav button', slider);
    prev.addEventListener('click', () => show(current - 1));
    next.addEventListener('click', () => show(current + 1));
    slides[0].classList.add('is-active');
    slider.classList.add('is-slider', 'is-offscreen');
    new IntersectionObserver(([e]) => {
      slider.classList.toggle('is-offscreen', !e.isIntersecting);
      if (e.isIntersecting && !slider.classList.contains('is-running')) show(0);
    }).observe(slider);
    return slider;
  });

  /* ---------- Kartu acara: tiga foto naik di atas foto utama ---------- */
  const setupFrames = () => $$('.frame').forEach(frame => {
    const toggle = $('.round-toggle', frame);
    const name = toggle.dataset.name;
    const HOLD = 7000;
    let inView = false, userPaused = false, done = false, startTimer, endTimer;
    const label = () => toggle.setAttribute('aria-label', `${frame.classList.contains('is-paused') ? 'Putar' : 'Jeda'} foto ${name}`);
    const stop = () => { clearTimeout(startTimer); clearTimeout(endTimer); frame.classList.remove('is-playing'); };
    const play = () => {
      clearTimeout(startTimer);
      clearTimeout(endTimer);
      frame.classList.remove('is-paused');
      frame.classList.add('is-playing');
      label();
      endTimer = setTimeout(() => { done = true; stop(); frame.classList.add('is-paused'); label(); }, HOLD);
    };
    toggle.addEventListener('click', () => {
      userPaused = !frame.classList.contains('is-paused');
      if (userPaused) { stop(); frame.classList.add('is-paused'); label(); } else play();
    });
    frame.closest('.case').addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && !userPaused && !frame.classList.contains('is-playing')) play();
    });
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (!inView) stop();
      else if (!done && !userPaused) startTimer = setTimeout(() => { if (inView) play(); }, 2000);
    }, { threshold: 0.5 }).observe(frame);
    frame.classList.add('is-enhanced');
    label();
  });

  /* ---------- Layanan: satu panel tampil ---------- */
  const setupTabs = () => {
    const tabs = $('.tabs');
    if (!tabs) return;
    const items = $$('.tab', tabs);
    const hoverable = matchMedia('(min-width: 1025px) and (hover: hover)');
    const stacked = matchMedia('(max-width: 1024px)');
    const select = i => items.forEach((item, j) => {
      item.classList.toggle('is-active', i === j);
      $('button', item).setAttribute('aria-expanded', String(i === j));
    });
    items.forEach((item, i) => {
      $('button', item).addEventListener('click', e => {
        if (stacked.matches && item.classList.contains('is-active')) return void select(-1);
        /* Panel di atasnya menutup: jaga judul yang disentuh tetap di tempat */
        const button = e.currentTarget, top = button.getBoundingClientRect().top;
        select(i);
        if (stacked.matches) scrollBy({ top: button.getBoundingClientRect().top - top, behavior: 'instant' });
      });
      $('.tab-title', item).addEventListener('mouseenter', () => { if (hoverable.matches) select(i); });
    });
    select(0);
    tabs.classList.add('is-enhanced');
  };

  /* ---------- Header dan menu ---------- */
  const setupHeader = () => {
    const header = $('.header');
    let lastY = scrollY, ticking = false;
    const update = () => {
      ticking = false;
      const y = Math.max(0, scrollY), delta = y - lastY;
      header.classList.toggle('is-stuck', y > 0);
      if (y <= header.offsetHeight) header.classList.remove('is-hidden');
      else if (delta > 6 && !root.classList.contains('menu-open') && !header.querySelector(':focus-visible')) header.classList.add('is-hidden');
      else if (delta < -6) header.classList.remove('is-hidden');
      if (Math.abs(delta) > 6) lastY = y;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
    update();
  };

  const setupMenu = () => {
    const toggle = $('.menu-toggle'), overlay = $('.menu-overlay'), main = $('main'), footer = $('.footer');
    const isOpen = () => root.classList.contains('menu-open');
    const set = (open, focus = true) => {
      root.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      main.inert = footer.inert = open;
      if (focus) (open ? $('.menu-close') : toggle).focus();
    };
    $$('.menu-links a').forEach((a, i) => a.style.setProperty('--n', i));
    toggle.addEventListener('click', () => set(true));
    $('.menu-close').addEventListener('click', () => set(false));
    overlay.addEventListener('click', e => { if (e.target.closest('a')) set(false, false); });
    matchMedia('(min-width: 1025px)').addEventListener('change', e => { if (e.matches && isOpen()) set(false, false); });
    document.addEventListener('keydown', e => {
      if (!isOpen()) return;
      if (e.key === 'Escape') return void set(false);
      if (e.key !== 'Tab') return;
      const f = $$('a, button', overlay), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  };

  /* ---------- Mulai ---------- */
  setupHeader();
  setupMenu();
  setupTabs();
  if (!motion) return;

  splitHero();
  setupRolls();
  const strips = [...setupStrip(), ...setupSliders()];
  setupFrames();
  setupReveals();
  setupFills();

  const pause = $('.strip-wrap > .round-toggle');
  pause?.addEventListener('click', () => {
    const paused = !strips[0].classList.contains('is-paused');
    [pause.parentElement, ...strips].forEach(s => s.classList.toggle('is-paused', paused));
    pause.setAttribute('aria-label', paused ? 'Putar animasi' : 'Jeda animasi');
  });
  root.classList.add('m-ready');
})();
