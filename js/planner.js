/* Linen designer, quantity calculator and "add to my enquiry" buttons */
(() => {
  const $ = (id) => document.getElementById(id);
  const enquiry = window.AaraEnquiry;

  /* ---------- Linen designer ---------- */
  const studio = document.querySelector('[data-studio]');
  const form = $('studioForm');
  const canvas = $('linenCanvas');
  const WEAVES = {
    percale: { id: 0, name: 'percale', note: 'Percale: one thread over, one under. Crisp, cool and matt.' },
    sateen: { id: 1, name: 'sateen', note: 'Sateen: long threads float on top. Smooth, with a soft sheen.' },
    stripe: { id: 2, name: 'satin stripe', note: 'Satin stripe: bands of matt and sheen, woven in, not printed.' },
    dobby: { id: 3, name: 'dobby', note: 'Dobby: a small figure woven into the cloth.' },
  };
  const BARE_THREAD = '#8C7A5B';   // lettering colour when there is no piping

  // remember the tools' settings for this visit, so a reload doesn't lose them
  const STORE = 'aara-tools';
  const fields = [...form.querySelectorAll('input'), ...document.querySelectorAll('#qty input')];
  const keyOf = (el) => (el.type === 'radio' ? `${el.name}=${el.value}` : el.id || el.getAttribute('aria-label'));
  const isTick = (el) => el.type === 'radio' || el.type === 'checkbox';
  const remember = () => {
    try { sessionStorage.setItem(STORE, JSON.stringify(Object.fromEntries(fields.map((el) => [keyOf(el), isTick(el) ? el.checked : el.value])))); } catch (e) { /* private mode */ }
  };
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) || '{}');
    fields.forEach((el) => { const v = saved[keyOf(el)]; if (v !== undefined) { if (isTick(el)) el.checked = v; else el.value = v; } });
  } catch (e) { /* keep the defaults */ }

  const read = () => {
    const ownLogo = $('ownLogo').checked;
    const pick = (n) => form.querySelector(`input[name="${n}"]:checked`);
    const cloth = pick('cloth'), trim = pick('trim');
    return {
      weaveKey: pick('weave').value,
      clothName: cloth.value, cloth: cloth.dataset.hex,
      trimName: trim.value, trim: trim.dataset.hex || null,
      ink: trim.dataset.hex || BARE_THREAD,
      ownLogo,
      text: ownLogo ? 'LOGO' : $('initials').value.trim().toUpperCase(),
    };
  };
  const describe = (s) => {
    const parts = [`${s.clothName} ${WEAVES[s.weaveKey].name}`];
    parts.push(s.trim ? `${s.trimName.toLowerCase()} piping` : 'no piping');
    if (s.ownLogo) parts.push('our own logo to follow'); else if (s.text) parts.push(`initials ${s.text}`);
    return parts.join(', ');
  };

  /* The magnifier: which thread passes on top at each crossing */
  const over = {
    percale: (x, y) => (x + y) % 2 === 0,
    sateen: (x, y) => (x * 2 + y) % 5 === 0,
    stripe: (x, y) => (x % 10 < 5 ? (x + y) % 2 === 0 : (x * 2 + y) % 5 === 0),
    dobby: (x, y) => (Math.abs((x % 10) - 5) + Math.abs((y % 10) - 5) < 4 ? (x * 2 + y) % 5 === 0 : (x + y) % 2 === 0),
  };
  const drawWeave = (s) => {
    const el = $('weaveCanvas'), pen = el.getContext('2d');
    const n = s.weaveKey === 'percale' || s.weaveKey === 'sateen' ? 10 : 20;
    const c = el.width / n, gap = c * 0.1;
    pen.fillStyle = '#5B4C43';
    pen.fillRect(0, 0, el.width, el.height);
    const thread = (x, y, w, h, across) => {
      pen.fillStyle = s.cloth;
      pen.fillRect(x, y, w, h);
      const g = across ? pen.createLinearGradient(0, y, 0, y + h) : pen.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(43,29,21,.42)'); g.addColorStop(0.45, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(43,29,21,.48)');
      pen.fillStyle = g;
      pen.fillRect(x, y, w, h);
    };
    for (let y = 0; y < n; y += 1) thread(0, y * c + gap, el.width, c - 2 * gap, true);
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        // lengthwise thread on top, unless the crosswise one wins this crossing
        if (!over[s.weaveKey](x, y)) thread(x * c + gap, y * c - gap * 0.6, c - 2 * gap, c + gap * 1.2, false);
      }
    }
  };

  let view = null, lastText = null, queued = false;
  const light = { x: 0, y: 0, tx: 0, ty: 0 };
  const paint = () => {
    queued = false;
    const s = read();
    light.x += (light.tx - light.x) * 0.14;
    light.y += (light.ty - light.y) * 0.14;
    if (view) {
      if (s.text !== lastText) { view.setText(s.text || ' '); lastText = s.text; }
      view.draw({ ...s, weave: WEAVES[s.weaveKey].id }, light.x, light.y);
    }
    if (Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.004) queue();
  };
  const queue = () => { if (!queued && view) { queued = true; requestAnimationFrame(paint); } };

  const update = () => {
    const s = read(), about = describe(s);
    canvas.setAttribute('aria-label', `Preview of your pillowcase and towels: ${about}`);
    $('weaveNote').textContent = WEAVES[s.weaveKey].note;
    const flat = studio.querySelector('.studio__flat');
    flat.style.setProperty('--cloth', s.cloth);
    flat.style.setProperty('--trim', s.trim || s.cloth);
    flat.style.setProperty('--ink-thread', s.ink);
    flat.firstElementChild.textContent = s.text;
    $('initials').disabled = s.ownLogo;
    drawWeave(s);
    queue();
  };

  const begin = async () => {
    try { await document.fonts.load('40px "Young Serif"'); } catch (e) { /* Georgia is the fallback */ }
    view = window.AaraCloth?.linen(canvas) || null;
    if (!view) { studio.classList.add('is-flat'); $('saveDesign').hidden = true; }
    update();
  };
  // set up the preview when it is nearly on screen, not during the curtain
  new IntersectionObserver((entries, obs) => {
    if (entries.some((e) => e.isIntersecting)) { obs.disconnect(); begin(); }
  }, { rootMargin: '600px' }).observe(studio);
  update();

  const clean = () => {
    const el = $('initials'), v = el.value.replace(/[^\p{L}\p{N}&]/gu, '');
    if (v !== el.value) el.value = v;
  };
  form.addEventListener('input', (e) => {
    if (e.target.id === 'initials' && !e.isComposing) clean();
    update();
    const about = describe(read());
    enquiry.sync('design', `Design: ${about}`, `My design: ${about}`);
    if (!enquiry.has('design')) $('studioStatus').textContent = '';
    remember();
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  new ResizeObserver(queue).observe(canvas);
  canvas.addEventListener('webglcontextlost', () => { view = null; studio.classList.add('is-flat'); $('saveDesign').hidden = true; });
  // the light follows the mouse, so sateen shows its sheen the way it does in the hand
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const stage = studio.querySelector('.studio__stage');
    stage.addEventListener('pointermove', (e) => {
      const b = stage.getBoundingClientRect();
      light.tx = ((e.clientX - b.left) / b.width) * 2 - 1;
      light.ty = 1 - ((e.clientY - b.top) / b.height) * 2;
      queue();
    });
    stage.addEventListener('pointerleave', () => { light.tx = 0; light.ty = 0; queue(); });
  }

  $('addDesign').addEventListener('click', () => {
    const about = describe(read());
    enquiry.add('design', `Design: ${about}`, `My design: ${about}`, $('studioStatus'));
    remember();
  });
  $('saveDesign').addEventListener('click', () => {
    if (!view) return;
    paint();   // draw and read back in the same task, before the buffer is cleared
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'aara-linen-design.jpg';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      $('studioStatus').textContent = 'Picture saved. You can attach it on WhatsApp or email.';
    }, 'image/jpeg', 0.92);
  });

  /* ---------- Kitchen sets ---------- */
  const sets = document.querySelector('[data-kitchen]');
  const setName = () => sets.querySelector('[aria-selected="true"] .kset__name').textContent;
  sets.addEventListener('tabchange', () => {
    $('addKitchen').textContent = `Add ${setName()} to my enquiry`;
    $('kitchenStatus').textContent = '';
  });
  $('addKitchen').addEventListener('click', () => {
    enquiry.add(`kitchen-${setName()}`, `Kitchen set: ${setName()}`, `Kitchen linen set: ${setName()}`, $('kitchenStatus'));
  });

  /* ---------- Quantity calculator ---------- */
  const qty = $('qty');
  const fmt = new Intl.NumberFormat('en-IN');
  const whole = (el) => Math.min(Math.max(Math.round(Number(el.value) || 0), Number(el.min)), Number(el.max));
  const work = () => {
    const king = whole($('qKing')), twin = whole($('qTwin')), par = whole($('qPar')), spare = whole($('qSpare'));
    const rows = [];
    qty.querySelectorAll('[data-row]').forEach((tr) => {
      const sets = tr.dataset.par === '1' ? par : 1;
      const count = (roomsOf, sel) => roomsOf * whole(tr.querySelector(sel)) * sets;
      const withSpares = (n) => Math.ceil((n * (100 + spare)) / 100);
      const k = count(king, '[data-king]'), t = count(twin, '[data-twin]');
      // king and twin sheets are different products, so they are never added together
      if ('sized' in tr.dataset) rows.push([`${tr.dataset.row}, king`, withSpares(k)], [`${tr.dataset.row}, twin`, withSpares(t)]);
      else rows.push([tr.dataset.row, withSpares(k + t)]);
    });
    return { king, twin, par, spare, rows: rows.filter(([, n]) => n > 0).map(([name, total]) => ({ name, total })) };
  };
  const plural = (n, one, many) => `${fmt.format(n)} ${n === 1 ? one : many}`;
  const rooms = (w) => [
    w.king ? plural(w.king, 'king room', 'king rooms') : '', w.twin ? plural(w.twin, 'twin room', 'twin rooms') : '',
    `${plural(w.par, 'set', 'sets')} per room`, w.spare ? `${w.spare}% spares` : 'no spares',
  ].filter(Boolean).join(', ');
  const asItem = (w) => (w.rows.length ? [`Linen list: ${rooms(w)}`,
    [`Linen list (estimate) for ${rooms(w)}:`, ...w.rows.map((x) => `- ${x.name}: ${fmt.format(x.total)}`)].join('\n')] : [null, null]);
  const show = () => {
    const w = work(), any = w.rows.length > 0;
    $('slipRooms').textContent = any ? rooms(w) : '';
    $('slipList').replaceChildren(...w.rows.map((x) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = x.name;
      dd.textContent = fmt.format(x.total);
      row.append(dt, dd);
      return row;
    }));
    $('addQty').disabled = !any;
    enquiry.sync('quantities', ...asItem(w));
    if (!any) $('qtyStatus').textContent = 'Enter at least one room to see a list.';
    else if (!enquiry.has('quantities')) $('qtyStatus').textContent = '';
  };
  qty.addEventListener('input', () => { show(); remember(); });
  qty.addEventListener('change', (e) => { if (e.target.matches('input[type="number"]')) { e.target.value = whole(e.target); show(); remember(); } });
  qty.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
    const el = $(b.dataset.for), by = Number(b.dataset.step) * (el.id === 'qPar' ? 1 : 5);
    el.value = Math.min(Math.max(whole(el) + by, Number(el.min)), Number(el.max));
    show();
    remember();
  }));
  $('addQty').addEventListener('click', () => { enquiry.add('quantities', ...asItem(work()), $('qtyStatus')); remember(); });
  window.addEventListener('enquiryremove', (e) => {
    if (e.detail === 'design') $('studioStatus').textContent = '';
    if (e.detail === 'quantities') $('qtyStatus').textContent = '';
  });
  show();
})();
