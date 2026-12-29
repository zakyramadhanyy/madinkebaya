/* Halaman katalog: render kartu, filter warna dan harga, urutan, dan detail model.
   Data ada di katalog-data.js. Filter tersimpan di URL (?warna=pink&harga=300-399), detail di #id. */
(() => {
  const DATA = window.KATALOG;
  const WA = '6282120000979';
  const PAGE = 24;
  const COLORS = [
    ['pink', 'Pink', '#dba5a6'], ['nude', 'Nude & krem', '#dcc7ae'], ['kuning', 'Kuning', '#e9d38c'],
    ['cokelat', 'Cokelat', '#6b4030'], ['maroon', 'Maroon', '#6e1423'], ['ungu', 'Mauve', '#a98299'],
    ['biru', 'Biru', '#93b4cf'], ['navy', 'Navy', '#1f2a4d'], ['hijau', 'Hijau', '#1f5a50'],
    ['abu', 'Abu-abu', '#a3a3a5'], ['hitam', 'Hitam', '#1c1a1b'],
  ];
  const PRICES = [
    ['0-299', 'Di bawah Rp300rb', 0, 299999], ['300-399', 'Rp300rb - 399rb', 300000, 399999],
    ['400-499', 'Rp400rb - 499rb', 400000, 499999], ['500-up', 'Rp500rb ke atas', 500000, Infinity],
  ];
  const SIZES = [['dada', 'Lingkar dada'], ['pinggang', 'Lingkar pinggang'], ['panggul', 'Lingkar panggul'], ['kerung', 'Kerung lengan'], ['lengan', 'Panjang lengan'], ['bahu', 'Bahu'], ['depan', 'Panjang depan'], ['belakang', 'Panjang belakang'], ['baju', 'Panjang baju']];
  const SORTS = {
    nama: (a, b) => a.nama.localeCompare(b.nama, 'id') || a.warna.localeCompare(b.warna, 'id'),
    murah: (a, b) => a.harga - b.harga || SORTS.nama(a, b),
    mahal: (a, b) => b.harga - a.harga || SORTS.nama(a, b),
  };

  const $ = s => document.querySelector(s);
  const rupiah = n => 'Rp' + n.toLocaleString('id-ID');
  const photo = (item, n) => `assets/katalog/${item.id}-${n + 1}.webp`;
  const el = (tag, cls, ...kids) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.append(...kids);
    return e;
  };
  const img = (item, n, alt) => {
    const i = el('img');
    i.loading = 'lazy';
    i.decoding = 'async';
    [i.width, i.height] = item.foto[n];
    i.alt = alt;
    i.src = photo(item, n);
    return i;
  };

  const grid = $('.k-grid'), more = $('.k-more'), empty = $('.k-empty'), count = $('.k-count'), reset = $('.k-reset'), sort = $('#urut');
  const state = { warna: new Set(), harga: new Set(), urut: 'nama', shown: PAGE };

  /* ---------- URL ---------- */
  const query = new URLSearchParams(location.search);
  const read = (key, list) => (query.get(key) || '').split(',').filter(v => list.some(x => x[0] === v)).forEach(v => state[key].add(v));
  read('warna', COLORS);
  read('harga', PRICES);
  if (Object.hasOwn(SORTS, query.get('urut') || '')) state.urut = query.get('urut');
  sort.value = state.urut;
  const setURL = (hash = '') => {
    const parts = [];
    if (state.warna.size) parts.push('warna=' + [...state.warna].join(','));
    if (state.harga.size) parts.push('harga=' + [...state.harga].join(','));
    if (state.urut !== 'nama') parts.push('urut=' + state.urut);
    try { history.replaceState(null, '', location.pathname + (parts.length ? '?' + parts.join('&') : '') + hash); } catch { /* file:// */ }
  };

  /* ---------- Filter ---------- */
  const okColor = o => !state.warna.size || o.filter.some(c => state.warna.has(c));
  const inPrice = (o, key) => { const p = PRICES.find(x => x[0] === key); return o.harga >= p[2] && o.harga <= p[3]; };
  const okPrice = o => !state.harga.size || [...state.harga].some(k => inPrice(o, k));

  const chips = [];
  const makeChips = (box, list, key, matches, others) => list.forEach(([value, text, swatch]) => {
    const n = el('span', 'k-n');
    const b = el('button', 'k-chip');
    b.type = 'button';
    if (key === 'warna') {
      const dot = el('span', 'k-dot');
      dot.style.background = swatch;
      b.append(dot);
    }
    b.append(el('span', '', text), n);
    b.addEventListener('click', () => {
      state[key].has(value) ? state[key].delete(value) : state[key].add(value);
      state.shown = PAGE;
      render();
      toTop();
    });
    chips.push(() => {
      const total = DATA.filter(o => matches(o, value) && others(o)).length;
      const on = state[key].has(value);
      n.textContent = total;
      b.setAttribute('aria-pressed', String(on));
      b.disabled = !total && !on;
    });
    box.append(b);
  });
  makeChips($('#filter-warna'), COLORS, 'warna', (o, v) => o.filter.includes(v), okPrice);
  makeChips($('#filter-harga'), PRICES, 'harga', inPrice, okColor);

  /* ---------- Kartu ---------- */
  const cards = new Map(DATA.map(o => {
    const media = el('span', 'k-media', img(o, 0, `Kebaya ${o.nama} warna ${o.warna}`));
    if (o.foto.length > 1) media.append(img(o, 1, ''));
    const a = el('a', 'k-card', media,
      el('span', 'k-info', el('span', 'k-name', o.nama), el('span', 'k-price', rupiah(o.harga)), el('span', 'k-color', o.warna)));
    a.href = '#' + o.id;
    a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); open(o); });
    return [o.id, el('li', '', a)];
  }));

  const render = () => {
    const list = DATA.filter(o => okColor(o) && okPrice(o)).sort(SORTS[state.urut]);
    const visible = list.slice(0, state.shown);
    grid.replaceChildren(...visible.map((o, i) => {
      const li = cards.get(o.id);
      li.style.setProperty('--c', i % PAGE % 6);
      return li;
    }));
    chips.forEach(update => update());
    count.textContent = `${list.length} kebaya`;
    reset.hidden = !state.warna.size && !state.harga.size;
    empty.hidden = list.length > 0;
    more.hidden = list.length <= state.shown;
    $('.k-progress').textContent = `${visible.length} dari ${list.length} kebaya`;
    setURL();
  };
  /* Setelah filter berubah, kembalikan pandangan ke awal hasil bila sudah terlewati */
  const toTop = () => {
    const offset = matchMedia('(max-width: 1024px)').matches ? $('.k-filters').offsetHeight + 68 : 84;
    const top = $('.k-bar').getBoundingClientRect().top;
    if (top < offset) scrollTo({ top: scrollY + top - offset, behavior: 'instant' });
  };
  const clear = () => { state.warna.clear(); state.harga.clear(); state.shown = PAGE; render(); };
  reset.addEventListener('click', () => { clear(); $('.k-chip').focus({ preventScroll: true }); });
  empty.querySelector('button').addEventListener('click', clear);
  sort.addEventListener('change', () => { state.urut = sort.value; state.shown = PAGE; render(); });
  more.querySelector('button').addEventListener('click', () => {
    const first = state.shown;
    state.shown += PAGE;
    render();
    grid.children[first]?.querySelector('a').focus({ preventScroll: true });
  });

  /* ---------- Detail ---------- */
  const dialog = $('.k-dialog');
  const open = o => {
    const name = `${o.nama} ${o.warna}`;
    $('.k-photos').replaceChildren(...o.foto.map((_, n) => img(o, n, n ? `Detail ${n} kebaya ${name}` : `Kebaya ${name}`)));
    $('.k-photos').scrollLeft = 0;
    $('.k-d-label').textContent = o.label ? `Koleksi ${o.label}` : 'Koleksi Madin';
    $('.k-d-name').textContent = o.nama;
    $('.k-d-color').textContent = o.warna;
    $('.k-d-price').textContent = rupiah(o.harga);
    $('.k-d-note').textContent = o.catatan || '';
    $('.k-d-note').hidden = !o.catatan;
    $('.k-d-set').textContent = o.isi.join(', ');
    $('.k-d-sizes').replaceChildren(...SIZES.filter(([k]) => o.ukuran[k]).map(([k, label]) => el('div', '', el('dt', '', label), el('dd', '', `${o.ukuran[k]} cm`))));
    const text = `Halo Madin Kebaya, saya tertarik menyewa kebaya ${name} (${rupiah(o.harga)}). Apakah tersedia untuk tanggal acara saya?`;
    $('.k-d-wa').href = `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    document.documentElement.classList.add('k-open');
    setURL('#' + o.id);
  };
  dialog.addEventListener('close', () => { document.documentElement.classList.remove('k-open'); setURL(); });
  dialog.addEventListener('click', e => { if (e.target === dialog || e.target.closest('.k-close')) dialog.close(); });
  const fromHash = () => {
    const o = DATA.find(x => x.id === decodeURIComponent(location.hash.slice(1)));
    if (o) open(o);
  };

  const hash = location.hash;
  render();
  if (hash) { setURL(hash); fromHash(); }
  addEventListener('hashchange', fromHash);
})();
