/* Congerencia · propuesta de rediseño
   JS mínimo y con degradación elegante: si GSAP no carga o el usuario pide
   movimiento reducido, la página sigue siendo completa y legible. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ── Menú móvil ── */
  const btn = $('.menu-btn');
  const menu = $('#menu');
  const setMenu = (open) => {
    btn?.setAttribute('aria-expanded', String(open));
    menu?.classList.toggle('open', open);
  };
  btn?.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
  menu?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* ── Línea fina bajo la barra al hacer scroll ── */
  const nav = $('.nav');
  const onScroll = () => nav.classList.toggle('is-stuck', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ── Entrada del hero (cuando la tipografía ya cargó, con tope de 1.2 s) ── */
  const hero = $('.hero');
  const ready = () => hero.classList.add('is-ready');
  if (document.fonts?.ready) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]).then(ready);
  } else {
    ready();
  }

  /* ── Aparición de bloques ── */
  const reveals = $$('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach((el) => io.observe(el));
  }

  /* ── Formulario (prototipo: aún no envía nada) ── */
  const form = $('#form');
  const status = $('#form-status');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      const first = form.querySelector(':invalid');
      status.textContent = 'Por favor completa los campos para poder responderte.';
      first?.focus();
      return;
    }
    status.textContent = 'Gracias. (Prototipo: aquí se conectará el envío real con verificación anti-spam.)';
    form.reset();
  });

  /* ── Líneas laterales: ondas finas que fluyen con el scroll ──
     Decoración pura (sin interacción). Cada línea se desplaza a su propia velocidad
     (efecto de profundidad) y se curva según el "retraso" del scroll: al bajar rápido
     se doblan y al detenerte se relajan. Estáticas si se pide menos movimiento. */
  const rails = $$('.rail');
  if (rails.length) {
    const NS = 'http://www.w3.org/2000/svg';
    const ancho = matchMedia('(min-width: 1100px)');
    // [x (fracción del ancho), amplitud, periodo, fase, factor de scroll, curvatura, color, grosor, opacidad]
    const trazos = [
      [0.10, 14, 760, 0.0, 0.22, 1.0, '--plata',   1.2, 0.60],
      [0.24, 22, 620, 1.7, 0.38, 1.5, '--cobalto', 1.2, 0.38],
      [0.38, 12, 880, 3.1, 0.30, 0.8, '--tinta',   1.0, 0.24],
      [0.52, 26, 700, 4.4, 0.50, 1.2, '--cobre',   1.3, 0.42],
      [0.66, 16, 540, 5.2, 0.18, 0.6, '--plata',   1.0, 0.50],
    ];
    let lineas = [], actual = scrollY, corriendo = false;
    const token = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

    const pintar = (curva) => {
      lineas.forEach((l) => {
        const ty = -((actual * l.f) % l.P);
        l.path.style.transform = `translate(${(curva * l.k).toFixed(2)}px, ${ty.toFixed(2)}px)`;
      });
    };

    const construir = () => {
      lineas = [];
      rails.forEach((rail, lado) => {
        rail.replaceChildren();
        if (!ancho.matches) return;
        const W = rail.clientWidth, vh = innerHeight, id = `fadeRail${lado}`;
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('width', W);
        svg.setAttribute('height', vh);
        svg.setAttribute('viewBox', `0 0 ${W} ${vh}`);
        // Desvanecido vertical fijo respecto a la pantalla (arriba y abajo)
        svg.innerHTML =
          `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1">` +
          `<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".16" stop-color="#fff"/>` +
          `<stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
          `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${vh}">` +
          `<rect width="${W}" height="${vh}" fill="url(#${id}g)"/></mask></defs>`;
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('mask', `url(#${id})`);
        svg.appendChild(g);

        trazos.forEach(([fx, A, P, fase, f, k, col, w, op]) => {
          let d = '';
          for (let y = 0; y <= vh + P * 2; y += 12) {          // cubre la pantalla + dos periodos
            const x = W * fx + A * Math.sin((y / P) * Math.PI * 2 + fase + lado * 1.3);
            d += (y ? ' L' : 'M') + x.toFixed(1) + ' ' + y;
          }
          const path = document.createElementNS(NS, 'path');
          path.setAttribute('d', d);
          path.setAttribute('stroke', token(col));
          path.setAttribute('stroke-width', w);
          path.setAttribute('opacity', op);
          g.appendChild(path);
          lineas.push({ path, f, k, P });
        });
        rail.appendChild(svg);
      });
      actual = scrollY;
      pintar(0);
    };

    const cuadro = () => {
      const meta = scrollY;
      actual += (meta - actual) * 0.085;                 // inercia suave
      const retraso = meta - actual;                     // >0 al bajar, <0 al subir
      pintar(Math.max(-18, Math.min(18, retraso * 0.06)));
      if (Math.abs(retraso) > 0.3) requestAnimationFrame(cuadro);
      else { corriendo = false; pintar(0); }
    };
    const despertar = () => {
      if (reduce || corriendo || !lineas.length) return;
      corriendo = true;
      requestAnimationFrame(cuadro);
    };

    construir();
    addEventListener('scroll', despertar, { passive: true });
    let tr;
    addEventListener('resize', () => { clearTimeout(tr); tr = setTimeout(construir, 250); });
    ancho.addEventListener?.('change', construir);
  }

  /* ── Todo lo que sigue necesita GSAP ── */
  if (!window.gsap || reduce) {
    // Sin movimiento: el hilo queda dibujado completo en reposo.
    window.addEventListener('load', () => buildThread(false));
    return;
  }
  gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

  /* Palabras de la frase central: se "encienden" con el scroll */
  const foco = $('#foco-text');
  if (foco) {
    const words = splitWords(foco);
    gsap.fromTo(words, { opacity: 0.16 }, {
      opacity: 1, ease: 'none', stagger: 0.12,
      scrollTrigger: { trigger: foco, start: 'top 80%', end: 'bottom 55%', scrub: true },
    });
  }

  /* Retrato: la mancha de color se desplaza un poco distinto a la foto */
  gsap.to('.sobre .blob-back', {
    yPercent: -9, ease: 'none',
    scrollTrigger: { trigger: '.sobre', start: 'top bottom', end: 'bottom top', scrub: true },
  });

  /* Hilo de vapor */
  let ctx;
  const rebuild = () => {
    ctx?.revert();
    ctx = gsap.context(() => buildThread(true));
    ScrollTrigger.refresh();
  };
  window.addEventListener('load', rebuild);
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(rebuild, 250); });

  /* ───────── utilidades ───────── */

  function splitWords(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const words = [];
    nodes.forEach((n) => {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const s = document.createElement('span');
        s.className = 'word';
        s.textContent = part;
        frag.appendChild(s);
        words.push(s);
      });
      n.replaceWith(frag);
    });
    return words;
  }

  /* El hilo nace en el plato de la taza, pasa por detrás de la foto y baja por los
     márgenes de la página. Solo cruza de un lado a otro en el hueco vacío entre
     secciones, así nunca atraviesa el texto. Se calcula con el layout real. */
  function buildThread(animate) {
    const main = $('#contenido');
    const svg = $('.thread', main);
    const path = $('path', svg);
    if (!svg || innerWidth < 961) return;

    const W = main.clientWidth;
    const H = main.clientHeight;
    const mTop = main.getBoundingClientRect().top + scrollY;
    const rel = (el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top + scrollY - mTop, bottom: r.bottom + scrollY - mTop, left: r.left, width: r.width, height: r.height };
    };
    const sec = (sel) => rel($(sel, main));

    const trab = sec('.trabajo'), sobre = sec('.sobre'), foco = sec('.foco'),
          blog = sec('.blog'), cont = sec('.contacto'), cup = rel($('.vapor', main));

    const R = W * 0.968;   // margen derecho
    const L = W * 0.032;   // margen izquierdo
    const x0 = cup.left + cup.width * 0.838;   // extremo derecho del plato
    const y0 = cup.top + cup.height * 0.897;

    // Cada tramo: ['v', y] baja por el mismo margen · ['x', x, y] cruza al otro lado
    let d = `M${x0.toFixed(1)} ${y0.toFixed(1)}`;
    let x = x0, y = y0, wob = 1;
    const f = (n) => n.toFixed(1);

    const first = (tx, ty) => {            // sale en horizontal (por detrás de la foto) y baja
      const dx = tx - x, dy = ty - y;
      d += ` C${f(x + dx * 0.55)} ${f(y)} ${f(tx)} ${f(ty - dy * 0.6)} ${f(tx)} ${f(ty)}`;
      x = tx; y = ty;
    };
    const down = (ty) => {                 // bajada ondulada por el margen
      const dy = ty - y, amp = 12 * wob; wob *= -1;
      d += ` C${f(x + amp)} ${f(y + dy * 0.33)} ${f(x - amp)} ${f(y + dy * 0.66)} ${f(x)} ${f(ty)}`;
      y = ty;
    };
    const cross = (tx, ty) => {            // cruce en S con tangentes verticales
      const dy = ty - y;
      d += ` C${f(x)} ${f(y + dy * 0.55)} ${f(tx)} ${f(ty - dy * 0.55)} ${f(tx)} ${f(ty)}`;
      x = tx; y = ty;
    };

    first(R, trab.top + 50);
    down(trab.bottom - 50);
    cross(L, sobre.top + 40);
    down(sobre.bottom - 30);
    cross(R, foco.top + 90);
    down(foco.bottom - 60);
    cross(L, blog.top + 40);
    down(blog.bottom - 10);
    cross(W * 0.3, cont.top - 36);

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    path.setAttribute('d', d);

    if (animate) {
      gsap.fromTo(path, { drawSVG: '0%' }, {
        drawSVG: '100%', ease: 'none',
        scrollTrigger: { trigger: main, start: 'top 25%', end: 'bottom 85%', scrub: 0.9 },
      });
    }
  }
})();
