(function () {
  'use strict';

  var root = document.documentElement;
  var nav = document.querySelector('.site-nav');
  var navList = nav.querySelector('ul');
  var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
  var sections = links
    .map(function (link) { return document.getElementById(link.getAttribute('href').slice(1)); })
    .filter(Boolean);

  // ----- Theme toggle -----

  var toggle = document.querySelector('.theme-toggle');
  var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function currentTheme() {
    return root.getAttribute('data-theme') || (darkQuery.matches ? 'dark' : 'light');
  }

  toggle.addEventListener('click', function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) { }
  });

  // ----- Highlight the section currently being read -----

  var activeId = null;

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
          navList.scrollTo({ left: target, behavior: 'smooth' });
        }
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function updateActive() {
    var marker = window.innerHeight * 0.3;
    var current = sections[0];
    sections.forEach(function (section) {
      if (section.getBoundingClientRect().top <= marker) current = section;
    });
    // The closing sections are short, so at the bottom of the page they never
    // reach the marker: prefer the one that was just clicked, else the last.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      current = clicked || sections[sections.length - 1];
    }
    setActive(current.id);
  }

  var clicked = null;
  links.forEach(function (link, index) {
    link.addEventListener('click', function () {
      clicked = sections[index];
      onScroll(); // the page may already be at the bottom, where no scroll event follows
    });
  });
  ['wheel', 'touchmove', 'keydown'].forEach(function (type) {
    window.addEventListener(type, function () { clicked = null; }, { passive: true });
  });

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      updateActive();
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  updateActive();

  // ----- Fade sections in as they enter the viewport -----

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
})();
