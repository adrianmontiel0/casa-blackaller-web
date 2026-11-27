/* Casa Blackaller — interacciones del sitio estático.
   Sin dependencias. Cada bloque se activa solo si su marcado existe en la página. */
(function () {
  'use strict';
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Carruseles: [data-carousel] con [data-slide], [data-dot], [data-prev], [data-next] */
  $$('[data-carousel]').forEach(function (c) {
    var slides = $$('[data-slide]', c), dots = $$('[data-dot]', c), i = 0;
    function go(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.hidden = k !== i; });
      dots.forEach(function (d, k) { d.classList.toggle('on', k === i); d.setAttribute('aria-current', k === i ? 'true' : 'false'); });
    }
    dots.forEach(function (d, k) { d.addEventListener('click', function () { go(k); }); });
    $$('[data-prev]', c).forEach(function (b) { b.addEventListener('click', function () { go(i - 1); }); });
    $$('[data-next]', c).forEach(function (b) { b.addEventListener('click', function () { go(i + 1); }); });
  });

  /* Pestañas genéricas: botones [data-KEY] muestran [data-KEY-panel] */
  function tabs(key, onPick) {
    var btns = $$('[data-' + key + ']'), panels = $$('[data-' + key + '-panel]');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-' + key);
        btns.forEach(function (x) {
          var on = x === b;
          x.classList.toggle('on', on);
          x.setAttribute(x.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', on ? 'true' : 'false');
        });
        panels.forEach(function (p) { p.hidden = p.getAttribute('data-' + key + '-panel') !== v; });
        if (onPick) onPick(b);
      });
    });
  }
  tabs('spot');
  tabs('room');
  /* Galería por temperatura del día: además cambia el color de la sección */
  tabs('tod', function (b) {
    var sec = b.closest('[data-gallery]');
    if (!sec) return;
    sec.style.setProperty('--c', b.getAttribute('data-bg'));
    sec.style.color = b.getAttribute('data-fg');
  });

  /* Contadores de personas */
  $$('[data-stepper]').forEach(function (s) {
    var out = s.querySelector('output'), input = s.querySelector('input'),
        min = +s.getAttribute('data-min') || 1, max = +s.getAttribute('data-max') || 99;
    $$('[data-step]', s).forEach(function (b) {
      b.addEventListener('click', function () {
        var v = Math.min(max, Math.max(min, (+input.value || min) + (+b.getAttribute('data-step'))));
        input.value = v; out.textContent = v;
      });
    });
  });

  /* Experiencias: "Solicitar información" en una tarjeta preselecciona el paquete */
  $$('[data-pick-pkg]').forEach(function (b) {
    b.addEventListener('click', function () {
      var sel = document.querySelector('select[name="paquete"]');
      if (sel) sel.value = b.getAttribute('data-pick-pkg');
      $$('[data-pkg]').forEach(function (c) { c.classList.toggle('on', c.contains(b)); });
      var f = document.getElementById('solicitar');
      if (f) f.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* Compartir postales (Web Share API, con copia de enlace como respaldo) */
  $$('[data-share]').forEach(function (b) {
    b.addEventListener('click', function () {
      var url = b.getAttribute('data-share') ? new URL(b.getAttribute('data-share'), location.href).href : location.href;
      var title = b.getAttribute('data-title') || document.title;
      if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); }
      else if (navigator.clipboard) { navigator.clipboard.writeText(url); b.textContent = 'Enlace copiado'; }
    });
  });
  $$('[data-print]').forEach(function (b) { b.addEventListener('click', function () { window.print(); }); });

  /* Selector de idioma (visual). TODO: conectar a /en/, /fr/, /de/ o a un sistema i18n. */
  $$('.lang').forEach(function (g) {
    $$('button', g).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('button', g).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      });
    });
  });

  /* Menú móvil */
  var menu = document.querySelector('[data-menu]');
  $$('[data-menu-open]').forEach(function (b) { b.addEventListener('click', function () { if (menu) { menu.hidden = false; document.body.style.overflow = 'hidden'; } }); });
  $$('[data-menu-close], [data-menu] a').forEach(function (b) { b.addEventListener('click', function () { if (menu) { menu.hidden = true; document.body.style.overflow = ''; } }); });

  /* Página de confirmación: rellena la postal con los datos del formulario */
  var q = new URLSearchParams(location.search);
  $$('[data-q]').forEach(function (el) { var v = q.get(el.getAttribute('data-q')); if (v) el.textContent = v; });
  $$('[data-today]').forEach(function (el) { el.textContent = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }); });

  /* Fundidos suaves al entrar en pantalla */
  if (!reduce && 'IntersectionObserver' in window) {
    var els = $$('.sec h2, .sec figure, .post, .card, .world');
    els.forEach(function (e) { e.classList.add('reveal'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }
})();
