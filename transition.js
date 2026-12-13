// ===== 페이지 전환 (멈춤 없이 이어지게) =====
// 링크를 누르면 다음 페이지를 미리 받아 두고, 글자가 층층이 덮는 동안 화면 내용을 통째로 바꿔 끼워요.
// 페이지를 새로 여는 게 아니라서 중간에 멈추는 순간이 없어요.
// 전환을 쓰고 싶은 링크에 data-glitch 를 붙이면 돼요.
(() => {
  if (window.__glitch) return;               // 이미 켜져 있으면 다시 실행하지 않아요
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&@*+=-/|<>[]{}()!?;:.,^~_';
  const DUR = 750, RAMP = 220, DENS = .5, CW = 11, LH = 15, SOFT = 16, SPAN = DUR - RAMP;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const cache = {};
  let busy = false;

  const pick = () => CH[Math.random() * CH.length | 0];
  const clamp = v => Math.max(0, Math.min(1, v));
  const mask = g => { const b = document.body; if (b) { b.style.webkitMaskImage = g; b.style.maskImage = g; } };

  function makeCanvas() {
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9999;pointer-events:none';
    root.appendChild(cv);                      // body 바깥: 화면 내용을 바꿔도 이 캔버스는 그대로 남아요
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '13px "Courier New",monospace'; ctx.textBaseline = 'top'; ctx.fillStyle = '#111';
    return { cv, ctx, W, H, cols: Math.ceil(W / CW), rows: Math.ceil(H / LH) };
  }
  function draw(c, t, out) {
    c.ctx.clearRect(0, 0, c.W, c.H);
    for (let r = 0; r < c.rows; r++) {
      const k = clamp((t - r / c.rows * SPAN) / RAMP), d = out ? k : 1 - k;
      if (d <= 0) continue;
      for (let x = 0; x < c.cols; x++) if (Math.random() < DENS * d) c.ctx.fillText(pick(), x * CW, r * LH);
    }
  }

  const load = url => cache[url] || (cache[url] = fetch(url).then(r => { if (!r.ok) throw 0; return r.text(); })
    .then(t => new DOMParser().parseFromString(t, 'text/html')));

  // 받아 둔 페이지로 화면 내용을 바꿔 끼워요
  async function swap(doc) {
    document.title = doc.title;
    const keep = [...doc.head.children].filter(n => n.tagName !== 'SCRIPT').map(n => document.importNode(n, true));
    document.head.replaceChildren(...keep);
    // 새 스타일시트가 다 읽힐 때까지 기다려요 (최대 0.4초)
    const sheets = keep.filter(n => n.tagName === 'LINK' && /stylesheet/.test(n.rel) && !n.sheet);
    await Promise.race([Promise.all(sheets.map(l => new Promise(r => { l.onload = l.onerror = r; }))), new Promise(r => setTimeout(r, 400))]);
    const nb = document.importNode(doc.body, true);
    const scripts = [...nb.querySelectorAll('script')];
    scripts.forEach(s => s.remove());
    nb.style.webkitMaskImage = nb.style.maskImage = 'linear-gradient(transparent,transparent)';
    document.body.replaceWith(nb);
    for (const s of scripts) {
      if (s.src && /transition\.js/.test(s.src)) continue;
      const n = document.createElement('script');
      for (const a of s.attributes) n.setAttribute(a.name, a.value);
      if (s.src) { await new Promise(res => { n.onload = n.onerror = res; document.body.appendChild(n); }); }
      else { n.textContent = s.textContent; document.body.appendChild(n); }
    }
    bind();
  }

  function go(href, push) {
    if (busy) return; busy = true;
    if (reduce) { location.href = href; return; }
    const page = load(href).catch(() => null);
    const c = makeCanvas(), t0 = performance.now();
    let swapped = false, t1 = 0;
    (function frame(now) {
      if (!swapped) {
        const t = now - t0;
        draw(c, Math.min(t, DUR), true);
        const cut = clamp(t / SPAN) * (100 + SOFT);
        mask(`linear-gradient(to bottom, transparent ${cut - SOFT}%, #000 ${cut}%)`);
        if (t >= SPAN) {
          swapped = 'wait';
          page.then(async doc => {
            if (!doc) { location.href = href; return; }   // 받아 오기에 실패하면 그냥 넘어가요
            await swap(doc);
            if (push) history.pushState({ glitch: 1 }, '', href);
            scrollTo(0, 0);
            swapped = true; t1 = performance.now();
          });
        }
        requestAnimationFrame(frame); return;
      }
      if (swapped === 'wait') { draw(c, DUR, true); requestAnimationFrame(frame); return; }  // 받아 오는 동안에도 글자는 계속 움직여요
      const t = now - t1;
      draw(c, t, false);
      const cut = clamp(t / SPAN) * (100 + SOFT);
      mask(`linear-gradient(to bottom, #000 ${cut - SOFT}%, transparent ${cut}%)`);
      if (t < DUR) requestAnimationFrame(frame);
      else { c.cv.remove(); mask(''); busy = false; }
    })(t0);
  }

  function bind() {
    for (const a of document.querySelectorAll('a[data-glitch]')) {
      if (a.__g) continue; a.__g = 1;
      a.addEventListener('click', e => { e.preventDefault(); go(a.href, true); });
      load(a.href).catch(() => {});            // 다음 페이지를 미리 받아 둬요
    }
  }

  addEventListener('popstate', () => go(location.href, false));   // 브라우저 뒤로가기도 같은 전환으로
  window.__glitch = { go };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', bind); else bind();
})();
