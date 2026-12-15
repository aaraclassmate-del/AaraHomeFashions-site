(() => {
  const body = document.body;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Curtain intro ---------- */
  const curtain = document.getElementById('curtain');
  const skipBtn = document.getElementById('skipIntro');
  const timers = [];
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    body.classList.remove('is-intro');
    curtain?.remove();
    skipBtn?.remove();
  };

  const play = () => {
    timers.push(setTimeout(() => { curtain.classList.add('is-open'); body.classList.add('is-revealing'); }, 2700));     // drapes gather
    timers.push(setTimeout(() => body.classList.remove('is-intro'), 3800));   // page appears behind
    timers.push(setTimeout(() => curtain.classList.add('is-gone'), 4600));    // drapes draw away
    timers.push(setTimeout(finish, 5600));
  };

  if (!curtain || reduceMotion) {
    finish();
  } else {
    play();
    skipBtn.addEventListener('click', () => {
      curtain.classList.add('is-open', 'is-gone');
      body.classList.remove('is-intro');
      setTimeout(finish, 700);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !finished) skipBtn.click(); });
  }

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

  /* ---------- Hotel ledger: choose a product, swap the photo ---------- */
  const ledger = document.querySelector('[data-ledger]');
  if (ledger) {
    const img = ledger.querySelector('[data-ledger-img]');
    const items = [...ledger.querySelectorAll('.ledger__item')];
    // warm the cache so swaps are instant
    items.forEach((b) => { const i = new Image(); i.src = b.dataset.img; });
    const select = (btn) => {
      if (btn.classList.contains('is-active')) return;
      items.forEach((b) => { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
      img.classList.add('is-swapping');
      setTimeout(() => { img.src = btn.dataset.img; img.classList.remove('is-swapping'); }, reduceMotion ? 0 : 220);
    };
    items.forEach((b) => {
      b.addEventListener('click', () => select(b));
      b.addEventListener('mouseenter', () => { if (window.matchMedia('(hover: hover)').matches) select(b); });
    });
  }

  /* ---------- Room tabs (WAI-ARIA tabs pattern) ---------- */
  const tabsRoot = document.querySelector('[data-tabs]');
  if (tabsRoot) {
    const tabs = [...tabsRoot.querySelectorAll('[role="tab"]')];
    const activate = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => activate(t));
      t.addEventListener('keydown', (e) => {
        const map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
        if (e.key in map) {
          e.preventDefault();
          activate(tabs[(map[e.key] + tabs.length) % tabs.length], true);
        }
      });
    });
  }

  /* ---------- Enquiry form: WhatsApp or email ---------- */
  const form = document.getElementById('enquiry');
  const note = document.getElementById('formNote');
  let sendVia = 'whatsapp';
  form.querySelectorAll('[data-send]').forEach((b) => b.addEventListener('click', () => { sendVia = b.dataset.send; }));

  const check = (input, errEl) => {
    const ok = input.value.trim().length > 1;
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
