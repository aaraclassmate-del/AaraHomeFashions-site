(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Curtain intro ----------
     The inline script in <head> has already decided whether to play (html.is-intro).
     The drapes are drawn on the GPU by cloth.js; without WebGL the CSS drapes run instead. */
  window.aaraReady = true;
  const root = document.documentElement;
  // smooth scrolling is for clicks on this page; links from elsewhere land at once
  window.addEventListener('load', () => setTimeout(() => root.classList.add('can-glide'), 100));
  const curtain = document.getElementById('curtain');
  const skipBtn = document.getElementById('skipIntro');
  let hurry = null;   // set while playing; opens the drapes at once

  const play = () => {
    const HOLD = 2000, OPEN = 2500, CLEAR = 800;
    root.classList.add('is-intro');
    root.classList.remove('is-revealing');
    curtain.classList.remove('is-open', 'is-gone', 'has-gl', 'is-hurried');
    const canvas = document.createElement('canvas');
    canvas.className = 'curtain__gl';
    curtain.prepend(canvas);
    const cloth = window.AaraCloth?.curtain(canvas);
    if (cloth) curtain.classList.add('has-gl');

    const start = performance.now();
    let openAt = start + HOLD, openFor = OPEN, clearFor = CLEAR, frame = 0;
    const smooth = (x) => { const c = Math.min(Math.max(x, 0), 1); return c * c * (3 - 2 * c); };
    const tick = (now) => {
      const t = now - openAt;
      if (t >= 0 && !root.classList.contains('is-revealing')) {
        curtain.classList.add('is-open');
        root.classList.add('is-revealing');
      }
      const clear = t - openFor * 0.84;
      if (clear >= 0) curtain.classList.add('is-gone');
      cloth?.draw((now - start) / 1000, Math.min(Math.max(t / openFor, 0), 1), smooth(clear / clearFor));
      if (clear > clearFor + 60) { finish(); return; }
      frame = requestAnimationFrame(tick);
    };
    const finish = () => {
      cancelAnimationFrame(frame);
      hurry = null;
      cloth?.destroy();
      canvas.remove();
      root.classList.remove('is-intro', 'is-revealing');
      try { sessionStorage.setItem('aara-intro', '1'); } catch (e) { /* private mode */ }
    };
    hurry = () => { if (performance.now() < openAt) { openAt = performance.now(); openFor = 320; clearFor = 160; curtain.classList.add('is-hurried'); } };
    frame = requestAnimationFrame(tick);
  };

  // hold the page still behind the closed drapes, without removing the scrollbar (which would shift the layout)
  const hold = (e) => { if (hurry && !root.classList.contains('is-revealing')) e.preventDefault(); };
  window.addEventListener('wheel', hold, { passive: false });
  window.addEventListener('touchmove', hold, { passive: false });

  if (root.classList.contains('is-intro')) play();
  skipBtn.addEventListener('click', () => hurry?.());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hurry?.(); });

  const replay = document.getElementById('replayIntro');
  if (reduceMotion) replay.hidden = true;
  replay.addEventListener('click', () => {
    if (hurry) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    play();
  });

  /* ---------- Mobile nav ---------- */
  const toggle = document.querySelector('.nav__toggle');
  const list = document.getElementById('navList');
  const setNav = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    list.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', () => setNav(toggle.getAttribute('aria-expanded') !== 'true'));
  list.addEventListener('click', (e) => { if (e.target.closest('a')) setNav(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setNav(false); toggle.focus(); }
  });

  /* ---------- Hotel ledger: choose a product, crossfade the photo ----------
     All photos are stacked; switching only toggles a class, so rapid hovering
     retargets the CSS transitions instead of queueing src swaps. */
  const ledger = document.querySelector('[data-ledger]');
  if (ledger) {
    const imgs = [...ledger.querySelectorAll('[data-ledger-img]')];
    const items = [...ledger.querySelectorAll('.ledger__item')];
    const select = (btn) => {
      const idx = Number(btn.dataset.index);
      items.forEach((b) => { const on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
      imgs.forEach((im, i) => im.classList.toggle('is-active', i === idx));
    };
    const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    // on small screens every photo sits in its own row, so there is nothing to choose
    const stacked = window.matchMedia('(max-width: 960px)');
    const setStacked = () => items.forEach((b) => { b.disabled = stacked.matches; });
    stacked.addEventListener('change', setStacked);
    setStacked();
    items.forEach((b) => {
      b.addEventListener('click', () => select(b));
      b.addEventListener('pointerenter', () => { if (fineHover.matches) select(b); });
    });
    // start loading the other photos once the section is near, so the first hover is instant
    new IntersectionObserver((entries, obs) => {
      if (entries[0].isIntersecting) { imgs.forEach((im) => { im.loading = 'eager'; }); obs.disconnect(); }
    }, { rootMargin: '400px' }).observe(ledger);
  }

  /* ---------- Tabs (WAI-ARIA pattern), used by the kitchen designs and the room range ----------
     Pointer switches animate; keyboard switches are instant (no motion on key-driven actions). */
  document.querySelectorAll('[data-tabs]').forEach((tabsRoot) => {
    const tabs = [...tabsRoot.querySelectorAll('[role="tab"]')];
    const stage = tabsRoot.querySelector('.kstage');
    const activate = (tab, fromKeyboard) => {
      tabsRoot.classList.toggle('is-instant', Boolean(fromKeyboard));
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (stage && tab.dataset.tint) stage.style.setProperty('--tint', tab.dataset.tint);
      tabsRoot.dispatchEvent(new CustomEvent('tabchange', { detail: tab }));
      if (fromKeyboard) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', (e) => activate(t, e.detail === 0));
      t.addEventListener('keydown', (e) => {
        const map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
        if (e.key in map) {
          e.preventDefault();
          activate(tabs[(map[e.key] + tabs.length) % tabs.length], true);
        }
      });
    });
  });

  /* ---------- Process: stitch the thread in once, when the steps come into view ---------- */
  const thread = document.querySelector('[data-thread]');
  if (thread && !reduceMotion && 'IntersectionObserver' in window) {
    thread.classList.add('is-waiting');
    new IntersectionObserver((entries, obs) => {
      if (entries[0].isIntersecting) { thread.classList.remove('is-waiting'); obs.disconnect(); }
    }, { threshold: 0.25 }).observe(thread);
  }

  /* ---------- Header: lift it off the page once scrolled ---------- */
  const header = document.querySelector('.site-header');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- WhatsApp bubble: out of the way of the page's own controls ---------- */
  const bubble = document.querySelector('.wa-float');
  const busy = new Set();
  const aside = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? busy.add(e.target) : busy.delete(e.target)));
    bubble.classList.toggle('is-aside', busy.size > 0);
  }, { rootMargin: '-55% 0px 0px 0px' });
  ['design', 'quantities', 'contact'].forEach((id) => aside.observe(document.getElementById(id)));

  /* ---------- Enquiry form: WhatsApp or email ---------- */
  const form = document.getElementById('enquiry');
  const note = document.getElementById('formNote');

  /* Things picked elsewhere on the page (a design, a linen list, a kitchen set) travel with the enquiry */
  const attached = new Map();
  const box = document.getElementById('attached');
  const boxList = document.getElementById('attachedList');
  const showAttached = () => {
    boxList.replaceChildren(...[...attached].map(([key, item]) => {
      const li = document.createElement('li');
      const text = document.createElement('span');
      text.textContent = item.label;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${item.label}`);
      remove.addEventListener('click', () => {
        attached.delete(key);
        showAttached();
        window.dispatchEvent(new CustomEvent('enquiryremove', { detail: key }));
        note.textContent = `Removed: ${item.label}`;
        (boxList.querySelector('button') || document.getElementById('fMsg')).focus();
      });
      li.append(text, remove);
      return li;
    }));
    box.hidden = attached.size === 0;
    try { sessionStorage.setItem('aara-enquiry', JSON.stringify([...attached])); } catch (e) { /* private mode */ }
  };
  try { JSON.parse(sessionStorage.getItem('aara-enquiry') || '[]').forEach(([k, v]) => attached.set(k, v)); } catch (e) { /* start empty */ }
  showAttached();
  window.AaraEnquiry = {
    has: (key) => attached.has(key),
    // keeps an item that is already attached in step with the tool it came from
    sync(key, label, text) {
      if (!attached.has(key)) return;
      if (label) attached.set(key, { label, text }); else attached.delete(key);
      showAttached();
    },
    add(key, label, text, statusEl) {
      attached.set(key, { label, text });
      showAttached();
      const go = document.createElement('a');
      go.href = '#enquiry';
      go.textContent = 'Go to the form';
      statusEl.replaceChildren(key.startsWith('kitchen') ? 'Added to your enquiry. ' : 'In your enquiry. Any change here updates it. ', go);
    },
  };
  let sendVia = 'whatsapp';
  form.querySelectorAll('[data-send]').forEach((b) => b.addEventListener('click', () => { sendVia = b.dataset.send; }));

  const reachable = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || (/^[\d\s()+.\-\/]+$/.test(v) && v.replace(/\D/g, '').length >= 8);
  const check = (input, errEl) => {
    const v = input.value.trim();
    const ok = input.id === 'fPhone' ? reachable(v) : v.length > 1;
    input.setAttribute('aria-invalid', String(!ok));
    if (ok) input.removeAttribute('aria-describedby'); else input.setAttribute('aria-describedby', errEl.id);
    errEl.hidden = ok;
    return ok;
  };
  const nameIn = document.getElementById('fName');
  const phoneIn = document.getElementById('fPhone');
  const nameErr = document.getElementById('fNameErr');
  const phoneErr = document.getElementById('fPhoneErr');
  nameIn.addEventListener('blur', () => nameIn.value && check(nameIn, nameErr));
  phoneIn.addEventListener('blur', () => phoneIn.value && check(phoneIn, phoneErr));
  // once a field has been marked wrong, clear it as soon as it is right
  [[nameIn, nameErr], [phoneIn, phoneErr]].forEach(([el, err]) => el.addEventListener('input', () => { if (!err.hidden) check(el, err); }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const okName = check(nameIn, nameErr);
    const okPhone = check(phoneIn, phoneErr);
    if (!okName || !okPhone) { (okName ? phoneIn : nameIn).focus(); note.textContent = ''; return; }

    const data = new FormData(form);
    const needs = data.getAll('need');
    const lines = [
      `Enquiry from ${data.get('name')}${data.get('org') ? `, ${data.get('org')}` : ''}`,
      `Contact: ${data.get('contact')}`,
      needs.length ? `Looking for: ${needs.join(', ')}` : '',
      data.get('message') ? `Details: ${data.get('message')}` : '',
      ...[...attached.values()].map((item) => `\n${item.text}`),
    ].filter(Boolean).join('\n');

    if (sendVia === 'email') {
      window.location.href = `mailto:info@aarahomefashions.com?subject=${encodeURIComponent('Quote request')}&body=${encodeURIComponent(lines)}`;
      note.textContent = 'Your email app is opening with the enquiry filled in.';
    } else {
      window.open(`https://wa.me/918838479961?text=${encodeURIComponent(lines)}`, '_blank', 'noopener');
      note.textContent = 'WhatsApp is opening with your enquiry filled in.';
    }
  });

  document.getElementById('year').textContent = new Date().getFullYear();
})();
