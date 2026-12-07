(function () {
  'use strict';

  var root = document.documentElement;
  var nav = document.querySelector('.site-nav');
  var navList = nav.querySelector('ul');
  var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
  var sections = links
    .map(function (link) { return document.getElementById(link.getAttribute('href').slice(1)); })
    .filter(Boolean);
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ----- Theme toggle (dark unless the visitor chose light) -----

  var toggle = document.querySelector('.theme-toggle');
  var themeListeners = [];

  toggle.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) { }
    themeListeners.forEach(function (listener) { listener(); });
  });

  // ----- Highlight the section being read, and fill the progress bar -----

  var activeId = null;
  var clicked = null;

  function setActive(id) {
    if (id === activeId) return;
    activeId = id;
    links.forEach(function (link) {
      var isActive = link.getAttribute('href') === '#' + id;
      if (isActive) {
        link.setAttribute('aria-current', 'true');
        // Keep the active item in view in the horizontal strip on small screens.
        if (navList.scrollWidth > navList.clientWidth) {
          var target = link.offsetLeft - (navList.clientWidth - link.offsetWidth) / 2;
          navList.scrollTo({ left: target, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function update() {
    var scrollable = root.scrollHeight - window.innerHeight;
    var atBottom = window.scrollY >= scrollable - 4;
    root.style.setProperty('--progress', scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0);

    var marker = window.innerHeight * 0.3;
    var current = sections[0];
    sections.forEach(function (section) {
      if (section.getBoundingClientRect().top <= marker) current = section;
    });
    // The closing sections are short, so at the bottom of the page they never
    // reach the marker: prefer the one that was just clicked, else the last.
    if (atBottom) current = clicked || sections[sections.length - 1];
    setActive(current.id);
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      update();
    });
  }

  links.forEach(function (link, index) {
    link.addEventListener('click', function () {
      clicked = sections[index];
      onScroll(); // the page may already be at the bottom, where no scroll event follows
    });
  });
  ['wheel', 'touchmove', 'keydown'].forEach(function (type) {
    window.addEventListener(type, function () { clicked = null; }, { passive: true });
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  // ----- Fade sections in as they enter the viewport -----

  if ('IntersectionObserver' in window && !reduceMotion) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });

    Array.prototype.forEach.call(document.querySelectorAll('main section'), function (section) {
      // Sections already on screen stay as they are; only later ones animate in.
      if (section.getBoundingClientRect().top < window.innerHeight) return;
      section.classList.add('reveal');
      observer.observe(section);
    });
  }

  // ----- Card spotlight that follows the pointer -----

  Array.prototype.forEach.call(document.querySelectorAll('.pub, .interest-grid li, .award-list li'), function (card) {
    card.addEventListener('pointermove', function (event) {
      var rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
      card.style.setProperty('--my', (event.clientY - rect.top) + 'px');
    });
  });

  // ----- Typed research topics in the sidebar -----

  var typedText = document.querySelector('.typed-text');
  var phrases = [
    'multi-turn coding agents',
    'code generation with LLMs',
    'natural language processing',
    'artificial general intelligence'
  ];

  if (typedText && !reduceMotion) {
    var phraseIndex = 0;
    var charCount = phrases[0].length;
    var deleting = true;

    var tick = function () {
      var delay;
      if (deleting) {
        charCount -= 1;
        delay = 28;
        if (charCount === 0) {
          deleting = false;
          phraseIndex = (phraseIndex + 1) % phrases.length;
          delay = 350;
        }
      } else {
        charCount += 1;
        delay = 55;
        if (charCount === phrases[phraseIndex].length) {
          deleting = true;
          delay = 2600;
        }
      }
      typedText.textContent = phrases[phraseIndex].slice(0, charCount);
      window.setTimeout(tick, delay);
    };
    // Hold the first phrase on screen for a moment before editing it.
    window.setTimeout(tick, 2600);
  }

  // ----- Background network of drifting, linked nodes -----

  var canvas = document.querySelector('.network');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;

  if (ctx) {
    var LINK = 150;
    var nodes = [];
    var width = 0;
    var height = 0;
    var rgb = '125, 211, 252';
    var pointer = null;
    var frame = null;

    var readColour = function () {
      rgb = getComputedStyle(root).getPropertyValue('--node-rgb').trim() || rgb;
    };

    var resize = function () {
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      var wanted = Math.max(18, Math.min(72, Math.round(width * height / 21000)));
      while (nodes.length < wanted) {
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          r: Math.random() * 1.3 + 0.7
        });
      }
      nodes.length = wanted;
    };

    var draw = function () {
      ctx.clearRect(0, 0, width, height);
      var i, j, a, b, dx, dy, dist;

      for (i = 0; i < nodes.length; i++) {
        a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < -20) a.x = width + 20; else if (a.x > width + 20) a.x = -20;
        if (a.y < -20) a.y = height + 20; else if (a.y > height + 20) a.y = -20;
      }

      ctx.lineWidth = 1;
      for (i = 0; i < nodes.length; i++) {
        a = nodes[i];
        for (j = i + 1; j < nodes.length; j++) {
          b = nodes[j];
          dx = a.x - b.x;
          dy = a.y - b.y;
          dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < LINK) {
            ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.2 * (1 - dist / LINK)).toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
        if (pointer) {
          dx = a.x - pointer.x;
          dy = a.y - pointer.y;
          dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < LINK * 1.3) {
            ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.4 * (1 - dist / (LINK * 1.3))).toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      ctx.fillStyle = 'rgba(' + rgb + ',0.55)';
      for (i = 0; i < nodes.length; i++) {
        a = nodes[i];
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    var loop = function () {
      draw();
      frame = window.requestAnimationFrame(loop);
    };

    var start = function () {
      if (frame === null && !reduceMotion && !document.hidden) frame = window.requestAnimationFrame(loop);
    };

    var stop = function () {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
    };

    readColour();
    resize();
    draw(); // one static frame, which is all that reduced-motion visitors get
    start();

    themeListeners.push(function () {
      readColour();
      draw();
    });
    window.addEventListener('resize', function () {
      resize();
      draw();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    window.addEventListener('pointermove', function (event) {
      pointer = event.pointerType === 'mouse' ? { x: event.clientX, y: event.clientY } : null;
    }, { passive: true });
    document.addEventListener('pointerleave', function () { pointer = null; });
  }
})();
