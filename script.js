// BodyBuddy — sticky phone chapters, drifting screen wall, scroll-linked details.

// A refresh always opens at the top of the page. A direct link to a section (/#faq) is honoured.
const navEntry = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
const deepLink = !!location.hash && !(navEntry && navEntry.type === 'reload');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!deepLink) {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);
}

document.addEventListener('DOMContentLoaded', () => {
  if (!deepLink) window.scrollTo(0, 0);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const desktop = window.matchMedia('(min-width: 901px)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- Analytics: count Google Play button clicks as a key event ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href*="play.google.com"]');
    if (a && typeof window.gtag === 'function') window.gtag('event', 'play_store_click', { link_url: a.href });
  });

  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Hero wall: duplicate each track so the drift loops seamlessly ---------- */
  $$('.col-track').forEach((track) => {
    Array.from(track.children).forEach((img) => {
      const c = img.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    });
  });

  /* ---------- About: words light up as you read ---------- */
  const about = $('#aboutText');
  const words = [];
  if (about) {
    const walk = (node, accent) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((tok) => {
            if (!tok.trim()) { frag.appendChild(document.createTextNode(tok)); return; }
            const s = document.createElement('span');
            s.className = 'w' + (accent ? ' accent-text' : '');
            s.textContent = tok;
            words.push(s);
            frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) {
          walk(n, accent || n.classList.contains('accent-text'));
        }
      });
    };
    walk(about, false);
  }

  /* ---------- Chapters: build the phone's screen stack from the steps ---------- */
  const chapters = $$('.chapter').map((chapter) => {
    const steps = $$('.step', chapter);
    const screen = $('.phone-screen', chapter);
    const stack = steps.map((step, i) => {
      const src = $('.step-shot', step);
      // the inline screenshot is hidden once the sticky phone takes over, and the phone is decorative:
      // keep the screenshot's description available to screen readers as text in the step
      if (src && src.alt) {
        const desc = document.createElement('p');
        desc.className = 'visually-hidden';
        desc.textContent = 'צילום מסך: ' + src.alt;
        $('.step-copy', step).appendChild(desc);
      }
      const img = document.createElement('img');
      img.className = 'scr' + (i === 0 ? ' is-active' : '');
      // lazy only so the screens don't compete with the hero on first paint; warmed up right after load (below)
      img.loading = 'lazy';
      if (src.srcset) { img.srcset = src.srcset; img.sizes = src.sizes; }
      img.src = src.getAttribute('src');
      img.alt = '';
      img.decoding = 'async';
      screen.appendChild(img);
      return img;
    });
    return { chapter, steps, stack, current: 0, target: 0, stepsEl: $('.steps', chapter), phone: $('.phone', chapter), head: $('.chapter-head', chapter) };
  });

  const ready = (img) => img.complete && img.naturalWidth > 0;
  const swap = (c, idx) => {
    if (idx === c.current) return;
    const prev = c.stack[c.current];
    c.stack.forEach((s) => s.classList.remove('was-active'));
    prev.classList.remove('is-active');
    prev.classList.add('was-active');
    c.stack[idx].classList.add('is-active');
    c.current = idx;
    setTimeout(() => { if (c.current === idx) prev.classList.remove('was-active'); }, 950);
  };
  // the step text follows at once; the screen only changes once its image is decoded,
  // so a slow network keeps the previous screen up instead of showing an empty phone
  const show = (c, idx) => {
    if (idx === c.target) return;
    c.target = idx;
    c.steps.forEach((s, i) => s.classList.toggle('is-active', i === idx));
    const img = c.stack[idx];
    if (ready(img)) { swap(c, idx); return; }
    img.loading = 'eager';
    img.fetchPriority = 'high';
    const go = () => { if (c.target === idx) swap(c, idx); };
    (img.decode ? img.decode() : Promise.reject()).then(go, () => img.addEventListener('load', go, { once: true }));
  };

  // warm every chapter screen once the page has loaded, so they're cached before the reader scrolls to them
  const warm = () => chapters.forEach((c) => c.stack.forEach((img, i) => {
    if (i === 0) img.fetchPriority = 'high';
    img.loading = 'eager';
  }));
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  if (document.readyState === 'complete') idle(warm);
  else window.addEventListener('load', () => idle(warm), { once: true });

  /* ---------- Reveal ---------- */
  const reveals = [...$$('.reveal'), ...$$('.chapter-head')];
  if ('IntersectionObserver' in window) {
    const ro = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); ro.unobserve(e.target); }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach((el) => ro.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  /* ---------- Scroll-linked ---------- */
  const barbell = $('#barbell');
  const barFill = $('#barbellFill');
  const plates = $$('.bb-plate');
  const download = $('#download');
  const header = $('#siteHeader');
  let ticking = false;

  const update = () => {
    ticking = false;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);

    // barbell: the shaft fills with the page, a plate pair loads as each chapter starts, the last one at the download
    if (barbell) {
      barFill.style.setProperty('--p', clamp(window.scrollY / max).toFixed(3));
      const marks = [...chapters.map((c) => c.chapter.getBoundingClientRect().top < window.innerHeight * 0.5),
        download.getBoundingClientRect().top < window.innerHeight * 0.75 || window.scrollY >= max - 2];
      plates.forEach((p, i) => p.classList.toggle('on', marks[i]));
      const full = marks.every(Boolean);
      if (full && !barbell.classList.contains('is-lifted') && !reduced) barbell.classList.add('is-lifted');
      if (!full) barbell.classList.remove('is-lifted');
    }

    chapters.forEach((c) => {
      const r = c.stepsEl.getBoundingClientRect();
      const f = clamp((window.innerHeight * 0.5 - r.top) / r.height);
      c.stepsEl.style.setProperty('--fill', f.toFixed(3));
      c.chapter.style.setProperty('--draw', reduced ? '1' : f.toFixed(3));
      // which step is being read: the one under the probe line (middle of the screen on desktop, just under the pinned phone on mobile)
      const col = c.phone.parentElement.getBoundingClientRect();
      const probe = desktop.matches ? window.innerHeight * 0.5 : col.bottom + 90;
      let idx = -1;
      c.steps.forEach((st, i) => { const sr = st.getBoundingClientRect(); if (sr.top <= probe && sr.bottom > probe) idx = i; });
      if (idx >= 0) show(c, idx);
      // the phone slowly turns as you move through the chapter
      if (!reduced) c.phone.style.setProperty('--ry', `${((desktop.matches ? -10 : -6) + f * (desktop.matches ? 20 : 12)).toFixed(1)}deg`);
    });

    if (words.length) {
      if (reduced) { words.forEach((w) => w.classList.add('on')); return; }
      const r = about.getBoundingClientRect();
      const start = window.innerHeight * 0.85;
      const end = window.innerHeight * 0.3;
      const prog = clamp((start - r.top) / (start - end + r.height * 0.6));
      const n = Math.round(prog * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    }
  };

  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  /* ---------- Hero: logo follows the pointer a little ---------- */
  const hero = $('#hero');
  const logo = $('#heroLogo');
  if (hero && logo && !reduced && fine) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      logo.style.setProperty('--lx', `${(x * 22).toFixed(1)}px`);
      logo.style.setProperty('--ly', `${(y * 14).toFixed(1)}px`);
    });
    hero.addEventListener('pointerleave', () => {
      logo.style.removeProperty('--lx');
      logo.style.removeProperty('--ly');
    });
  }

  /* ---------- Magnetic primary button ---------- */
  if (!reduced && fine) {
    $$('.magnetic').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        btn.style.transform = `translate(${(x * 0.18).toFixed(1)}px, ${(y * 0.28).toFixed(1)}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });
  }
});
