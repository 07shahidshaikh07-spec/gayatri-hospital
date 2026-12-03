/* ==========================================================================
   Gayatri Super Speciality Hospital: site interactions
   Content stays visible without JavaScript. Reveals, including the headline
   words, are CSS transitions switched on by IntersectionObserver, so the GPU
   runs them; GSAP adds the lungs drawing and scroll-linked effects; Lenis
   adds smooth wheel scrolling on computers. Work below the fold waits until
   the browser is idle. Visitors who ask for reduced motion get a still page.
   ========================================================================== */
(function () {
  'use strict';

  /* The hospital's WhatsApp number (+91 90499 40101), country code first,
     digits only. The booking form sends requests here. */
  var WHATSAPP_NUMBER = '919049940101';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  var hasGsap = !!(gsap && ScrollTrigger) && !reduceMotion;

  if (gsap && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  if (reduceMotion) root.classList.add('no-motion');

  var isIntro = root.classList.contains('is-intro');
  var isArriving = root.classList.contains('is-arriving');

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

  /* Seconds until the page is uncovered by the intro or the page curtain. */
  function revealDelay() {
    var target = isIntro ? 2.0 : isArriving ? 0.55 : 0.15;
    return Math.max(0.08, target - performance.now() / 1000);
  }

  /* Run one feature; if it fails, show everything rather than leave it hidden. */
  function safe(fn) {
    try { fn(); } catch (err) {
      root.classList.add('no-motion');
      if (gsap) gsap.set('.sw > span', { clearProps: 'transform' });
      if (window.console) console.error(err);
    }
  }

  function fontsReady(timeout) {
    var loads = [];
    if (document.fonts && document.fonts.load) {
      loads.push(document.fonts.load('400 1em Marcellus'), document.fonts.load('400 1em Mukta'));
    }
    var ready = Promise.all(loads).then(function () { return document.fonts.ready; }, function () {});
    return Promise.race([ready, wait(timeout)]);
  }

  /* ---------------------------------------------------------------------
     One-shot reveals. IntersectionObserver needs no measuring, so reveals
     never go stale. Anything still waiting when the reader reaches the
     bottom of the page is revealed then.
     --------------------------------------------------------------------- */
  /* One shared observer per margin keeps this cheap on phones, even with a
     hundred elements waiting to be revealed. */
  var pending = [];
  var observers = {};
  function runReveal(item) {
    if (item.done) return;
    item.done = true;
    var list = item.group.items.get(item.el);
    if (list) {
      list.splice(list.indexOf(item), 1);
      if (!list.length) { item.group.items.delete(item.el); item.group.io.unobserve(item.el); }
    }
    item.fn();
  }
  function onceVisible(el, fn, margin) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    margin = margin || '0px 0px -8% 0px';
    var group = observers[margin];
    if (!group) {
      group = observers[margin] = { items: new Map(), io: null };
      group.io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var list = group.items.get(entry.target);
          if (list) list.slice().forEach(runReveal);
        });
      }, { rootMargin: margin });
    }
    var item = { el: el, fn: fn, done: false, group: group };
    var list = group.items.get(el);
    if (!list) { list = []; group.items.set(el, list); group.io.observe(el); }
    list.push(item);
    pending.push(item);
  }
  /* The page's scroll length, measured on load and whenever the page or the
     window changes size, never during scrolling: reading layout inside a
     scroll handler can force the browser to recalculate it mid-frame. */
  var maxScroll = 1;
  function measureScroll() {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }
  function flushAtBottom(y) {
    if (y >= maxScroll - 4) pending.forEach(runReveal);
  }

  /* ---------------------------------------------------------------------
     Smooth scrolling
     --------------------------------------------------------------------- */
  /* Phones and touch screens get a lighter motion profile. */
  var lite = window.matchMedia('(max-width: 960px), (hover: none)').matches;
  if (hasGsap) ScrollTrigger.config({ ignoreMobileResize: true });

  /* Smooth wheel scrolling is for mouse and trackpad only. Touch screens
     already scroll smoothly, and skipping it there saves a script running
     on every frame. */
  var lenis = null;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (hasGsap && finePointer && typeof window.Lenis === 'function') {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  function scrollToTarget(target) {
    if (lenis) lenis.scrollTo(target, { offset: -100, duration: 1.4 });
    else target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------------------------------------------------------------------
     Header, progress bar and back-to-top
     --------------------------------------------------------------------- */
  var header = $('#site-header');

  /* The compact top bar: on the home page it waits until the hero (with its
     vertical navigation panel) has scrolled away on wide screens. On phones
     and tablets it slides away while the reader scrolls down, so the page
     has the whole screen, and comes back as soon as they scroll up. */
  function initScrollUI() {
    var bar = $('.progress');
    var toTop = $('.to-top');
    var sideNav = $('.side-nav');
    var wide = window.matchMedia('(min-width: 1181px)');
    var narrow = window.matchMedia('(max-width: 960px)');
    var ticking = false;
    var lastY = window.scrollY;
    var tucked = false;

    function update() {
      ticking = false;
      var y = window.scrollY;
      var progress = Math.min(1, Math.max(0, y / maxScroll));
      if (bar) bar.style.transform = 'scaleX(' + progress + ')';
      if (toTop) {
        toTop.classList.toggle('is-on', y > 700);
        toTop.style.setProperty('--p', progress.toFixed(3));
      }
      if (header) {
        /* Direction changes count only after 8px, so small jitters from
           touch scrolling or the page bouncing at either end are ignored. */
        if (Math.abs(y - lastY) > 8) {
          tucked = y > lastY;
          lastY = y;
        }
        if (!narrow.matches || y < 140) tucked = false;
        var waitForHero = sideNav && wide.matches;
        var show = (!waitForHero || y > 420) && !tucked;
        header.classList.toggle('is-on', show || header.contains(document.activeElement));
      }
      flushAtBottom(y);
    }

    /* One update per frame at most (Lenis scrolls the window too, so the
       native scroll event covers it). */
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', function () { measureScroll(); update(); });
    if ('ResizeObserver' in window) new ResizeObserver(measureScroll).observe(document.body);
    measureScroll();
    if (header) {
      header.addEventListener('focusin', function () { header.classList.add('is-on'); });
      header.addEventListener('focusout', function () { setTimeout(update, 0); });
    }
    if (toTop) {
      toTop.addEventListener('click', function () {
        if (lenis) lenis.scrollTo(0, { duration: 1.6 });
        else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        var skip = $('.skip-link');
        if (skip) skip.focus({ preventScroll: true });
      });
    }
    update();
  }

  /* ---------------------------------------------------------------------
     Mobile menu: opens as a circle that grows from the menu button.
     --------------------------------------------------------------------- */
  var setMenu = function () {};

  function initMenu() {
    var menu = $('#site-menu');
    var toggle = $('.menu-toggle');
    if (!menu || !toggle) return;
    var shut = [$('main'), $('.site-footer')].filter(Boolean);

    setMenu = function (open, keepFocus) {
      root.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (open) menu.removeAttribute('inert'); else menu.setAttribute('inert', '');
      shut.forEach(function (node) {
        if (open) node.setAttribute('inert', ''); else node.removeAttribute('inert');
      });
      if (lenis) { if (open) lenis.stop(); else lenis.start(); }
      root.style.overflow = open ? 'hidden' : '';
      if (open) {
        setTimeout(function () {
          var first = $('a', menu);
          if (first) first.focus({ preventScroll: true });
        }, 380);
      } else if (!keepFocus) {
        toggle.focus();
      }
    };

    toggle.addEventListener('click', function () { setMenu(!root.classList.contains('menu-open')); });
    menu.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) setMenu(false, true);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('menu-open')) setMenu(false);
    });
    window.matchMedia('(min-width: 1181px)').addEventListener('change', function (e) {
      if (e.matches && root.classList.contains('menu-open')) setMenu(false, true);
    });
  }

  /* ---------------------------------------------------------------------
     Page transitions: a night-indigo curtain rises, the next page loads
     behind it, and the curtain lifts away (see style.css).
     --------------------------------------------------------------------- */
  function clearNavFlag() {
    try { sessionStorage.removeItem('gx-nav'); } catch (err) { /* storage unavailable */ }
  }

  function initTransitions() {
    if (isIntro) {
      /* Remove the intro when its lift-away animation ends. The timer is a
         fallback in case animations do not run (a background tab, say). */
      var endIntro = function () {
        if (!root.classList.contains('is-intro')) return;
        root.classList.remove('is-intro');
        document.dispatchEvent(new Event('gx:introdone'));
      };
      var intro = $('.intro');
      if (intro) intro.addEventListener('animationend', function (e) { if (e.animationName === 'intro-out') endIntro(); });
      setTimeout(endIntro, 4000);
    }
    if (isArriving) setTimeout(function () { root.classList.remove('is-arriving'); }, 1100);

    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      root.classList.remove('is-leaving', 'is-arriving', 'is-intro');
      clearNavFlag();
      if (root.classList.contains('menu-open')) setMenu(false, true);
    });

    if (reduceMotion) return;

    document.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('a[href]') : null;
      if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (link.target && link.target !== '_self') return;
      if (link.hasAttribute('download')) return;
      var href = link.getAttribute('href');
      if (!href || href.charAt(0) === '#' || /^(tel|mailto|sms|https?):/i.test(href)) return;
      var url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (!/(\.html|\/)$/.test(url.pathname)) return;
      if (url.pathname === window.location.pathname && url.hash) return;
      e.preventDefault();
      try { sessionStorage.setItem('gx-nav', '1'); } catch (err) { /* no curtain on arrival */ }
      root.classList.add('is-leaving');
      setTimeout(function () { window.location.href = link.href; }, 520);
      /* If the navigation never replaces this page, uncover it again. */
      setTimeout(function () { root.classList.remove('is-leaving'); clearNavFlag(); }, 4000);
    });
  }

  /* In-page anchors scroll smoothly and move keyboard focus to the target. */
  function initAnchors() {
    $$('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        var id = link.getAttribute('href');
        if (id.length < 2) return;
        var target = document.getElementById(id.slice(1));
        if (!target) return;
        e.preventDefault();
        scrollToTarget(target);
        if (history.pushState && window.location.hash !== id) history.pushState(null, '', id);
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      });
    });
  }

  /* ---------------------------------------------------------------------
     Headline words rise out of individual masks, one line at a time.
     --------------------------------------------------------------------- */
  function wrapWords(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var grad = node.parentNode && node.parentNode.closest ? node.parentNode.closest('.text-grad') : null;
      var frag = document.createDocumentFragment();
      node.textContent.split(/([ \t\n\r\f]+)/).forEach(function (part) {
        if (!part) return;
        if (/^[ \t\n\r\f]+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        var outer = document.createElement('span');
        var inner = document.createElement('span');
        outer.className = 'sw';
        if (grad) inner.className = 'text-grad';
        inner.textContent = part;
        outer.appendChild(inner);
        frag.appendChild(outer);
      });
      node.parentNode.replaceChild(frag, node);
    });
    el.classList.add('is-split');
    return $$('.sw > span', el);
  }

  /* The rise itself is a CSS transition (.is-risen in style.css), which the
     GPU runs even while scripts are busy. Here each word only learns which
     line it sits on, for the line-by-line stagger. */
  function initHeadings() {
    var headings = $$('[data-split]');
    // Wrap every heading first, then measure them all at once: alternating
    // writes and reads would make the browser lay the page out each time.
    var words = headings.map(wrapWords);
    if (reduceMotion) return;
    var rows = words.map(function (list) {
      var top = null;
      var row = -1;
      return list.map(function (word) {
        var t = word.parentNode.offsetTop;
        if (top === null || Math.abs(t - top) > 4) { row += 1; top = t; }
        return row;
      });
    });
    headings.forEach(function (el, h) {
      words[h].forEach(function (word, i) { if (rows[h][i]) word.style.setProperty('--row', rows[h][i]); });
      var rise = function () { el.classList.add('is-risen'); };
      if (el.closest('.hero, .page-hero')) setTimeout(rise, revealDelay() * 1000);
      else onceVisible(el, rise);
    });
  }

  /* Fade, slide, zoom and clip reveals (CSS transitions; see style.css). */
  function initReveals() {
    if (reduceMotion) return;
    $$('[data-stagger]').forEach(function (group) {
      Array.prototype.forEach.call(group.children, function (child, i) {
        if (!child.hasAttribute('data-reveal')) child.setAttribute('data-reveal', 'card');
        child.style.setProperty('--d', (Math.min(i, 8) * 0.09).toFixed(2) + 's');
      });
    });
    var heroDelay = revealDelay() * 1000;
    $$('[data-reveal], .wipe').forEach(function (el) {
      if (el.closest('.hero, .page-hero')) {
        setTimeout(function () { el.classList.add('is-in'); }, heroDelay);
        return;
      }
      onceVisible(el, function () { el.classList.add('is-in'); });
    });
  }

  /* Numbers count up the first time they are seen. */
  function initCounters() {
    $$('[data-count]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-count'));
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduceMotion || isNaN(target)) return;
      el.textContent = '0' + suffix;
      onceVisible(el, function () {
        var start = performance.now();
        var duration = 1800;
        var finished = false;
        (function tick(now) {
          if (finished) return;
          var p = Math.min(1, (now - start) / duration);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * eased) + suffix;
          if (p < 1) requestAnimationFrame(tick);
          else finished = true;
        })(start);
        /* If frames are throttled (a background tab), still land on the number. */
        setTimeout(function () { finished = true; el.textContent = target + suffix; }, duration + 250);
      });
    });
  }

  /* ---------------------------------------------------------------------
     Scroll-linked motion. Everything here moves transform or opacity only,
     so the browser can hand it to the GPU. scrub: 0.6 adds a short glide so
     the motion trails the scroll smoothly instead of jumping with it.
     --------------------------------------------------------------------- */
  function initScrollMotion() {
    if (!hasGsap) return;
    var glide = lite ? true : 0.6;

    /* Hero: the photo sinks slower than the page; the card lifts and fades. */
    var hero = $('.hero, .page-hero');
    if (hero) {
      var bg = $('.hero-bg', hero);
      /* Phones and tablets show the home photos in a rounded frame, so the
         photos drift inside the frame (within their 1.08 scale) instead.
         --hy is set on the frame and inherited by both photos. */
      var framed = hero.classList.contains('hero') && window.matchMedia('(max-width: 960px)').matches;
      if (framed && bg) {
        gsap.fromTo(bg, { '--hy': '0%' }, {
          '--hy': '3.5%',
          ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: glide }
        });
      } else if (bg) {
        gsap.to(bg, {
          yPercent: lite ? 10 : 18,
          ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: glide }
        });
      }
      var inner = $('.hero-inner', hero) || $('.wrap', hero);
      if (inner && !lite) {
        gsap.to(inner, {
          y: -80,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: glide }
        });
      }
    }

    /* Waves swell gently as each band passes through the screen. Computers
       only: on phones every scroll frame stays free for the scroll itself. */
    if (!lite) $$('.band > .wave, .site-footer > .wave').forEach(function (wave) {
      var isTop = wave.classList.contains('wave--top');
      gsap.fromTo(wave, { scaleY: 0.55 }, {
        scaleY: 1.2,
        ease: 'none',
        transformOrigin: isTop ? '50% 100%' : '50% 0%',
        scrollTrigger: { trigger: wave, start: 'top bottom', end: 'bottom top', scrub: glide }
      });
    });

    /* Large photos drift inside their frames. Phones get only the main ones.
       The drift runs through a CSS variable feeding the separate `translate`
       property, so it never fights the hover zoom on `scale`. */
    var drifting = lite ? '.drift-main' : '.drift-main, .drift';
    $$(drifting).forEach(function (img) {
      var frame = img.closest('.band-photo, .photo, .cap-img, .cond-img') || img.parentElement;
      gsap.fromTo(img, { '--dy': '-6%' }, {
        '--dy': '6%',
        ease: 'none',
        scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: glide }
      });
    });
  }

  /* Education timeline fills as the reader scrolls. */
  function initTimeline() {
    if (!hasGsap) return;
    $$('.timeline').forEach(function (list) {
      gsap.fromTo(list, { '--progress': 0 }, {
        '--progress': 1,
        ease: 'none',
        scrollTrigger: { trigger: list, start: 'top 75%', end: 'bottom 60%', scrub: true }
      });
    });
  }

  /* ---------------------------------------------------------------------
     Breathe with us: luminous lungs that follow pursed-lip breathing,
     in for two counts and out for four.
     --------------------------------------------------------------------- */
  function initPacer() {
    var pacer = $('[data-pacer]');
    if (!pacer) return;
    var host = $('[data-lungs]', pacer);
    if (host && window.GayatriLungs) {
      /* Drawing the airways stroke by stroke repaints ~150 paths every
         frame, so phones show the finished lungs instead. */
      var drawIn = hasGsap && !lite;
      var lungs = window.GayatriLungs.create(host, { theme: 'dark', seed: 7, maxGen: 6, id: 'pacer-lungs', hidden: drawIn });
      var draw = drawIn ? lungs.draw() : null;
      if (draw) {
        draw.pause();
        onceVisible(host, function () { draw.play(); }, '0px 0px -15% 0px');
      }
    }

    var button = $('[data-pacer-toggle]');
    if (!button) return;
    var phase = $('.pacer-phase', pacer);
    var count = $('.pacer-count', pacer);
    var label = $('[data-pacer-label]', button);
    var icon = $('use', button);
    var status = $('[data-pacer-status]');
    var steps = [['in', 1, 2], ['in', 2, 2], ['out', 1, 4], ['out', 2, 4], ['out', 3, 4], ['out', 4, 4]];
    var index = 0;
    var timer = null;

    function tick() {
      var step = steps[index];
      pacer.classList.toggle('is-in', step[0] === 'in');
      pacer.classList.toggle('is-out', step[0] === 'out');
      phase.textContent = step[0] === 'in' ? 'Breathe in' : 'Breathe out';
      count.textContent = step[1] + ' of ' + step[2];
      index = (index + 1) % steps.length;
    }
    function start() {
      index = 0;
      pacer.classList.add('is-running');
      tick();
      timer = setInterval(tick, 1000);
      if (label) label.textContent = 'Pause the exercise';
      if (icon) icon.setAttribute('href', '#i-pause');
      if (status) status.textContent = 'Exercise started. Breathe in for two counts, then out for four.';
    }
    function stop() {
      clearInterval(timer);
      timer = null;
      pacer.classList.remove('is-running', 'is-in', 'is-out');
      phase.textContent = 'Paused';
      count.textContent = 'Start again whenever you like';
      if (label) label.textContent = 'Start the exercise';
      if (icon) icon.setAttribute('href', '#i-play');
      if (status) status.textContent = 'Exercise paused.';
    }
    button.addEventListener('click', function () { if (timer) stop(); else start(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) { if (!entry.isIntersecting && timer) stop(); });
      }).observe(pacer);
    }
  }

  /* ---------------------------------------------------------------------
     Facilities: a photo stage beside an accordion. While the showcase is on
     screen it moves to the next facility when the ring around the pause
     button fills. The ring is a CSS animation, so pausing it (pause button,
     pointer or keyboard focus in the list, off screen) also pauses the
     timer. Choosing a facility stops the tour.
     --------------------------------------------------------------------- */
  function initFacShow() {
    $$('[data-facshow]').forEach(function (box) {
      var items = $$('.fac-item', box);
      var tabs = $$('.fac-tab', box);
      var slides = $$('.fac-frame img', box);
      var list = $('.fac-list', box);
      var toggle = $('.fac-toggle', box);
      var ring = toggle && $('.fac-ring-bar', toggle);
      var count = items.length;
      if (!count || tabs.length !== count || slides.length !== count) return;

      var current = 0;
      items.forEach(function (item, i) { if (item.classList.contains('is-active')) current = i; });
      var auto = !reduceMotion && !!ring;

      function restartTimer() {
        if (!auto) return;
        box.classList.remove('is-timing');
        void box.offsetWidth; // restart the ring animation from empty
        box.classList.add('is-timing');
      }

      function select(index) {
        current = (index + count) % count;
        items.forEach(function (item, i) {
          var on = i === current;
          item.classList.toggle('is-active', on);
          slides[i].classList.toggle('is-active', on);
          tabs[i].setAttribute('aria-expanded', on ? 'true' : 'false');
          // The open panel cannot be closed, only replaced by another one.
          if (on) tabs[i].setAttribute('aria-disabled', 'true');
          else tabs[i].removeAttribute('aria-disabled');
        });
        restartTimer();
      }

      function setPaused(paused) {
        box.classList.toggle('is-paused', paused);
        toggle.setAttribute('aria-label', paused ? 'Play the facility slideshow' : 'Pause the facility slideshow');
      }

      /* Keep the list one height whichever facility is open (the closed
         rows plus the longest description), so nothing below it jumps when
         the tour moves on. Works mid-transition too. */
      function reserveHeight() {
        var gap = parseFloat(getComputedStyle(list).rowGap) || 0;
        var closed = gap * (count - 1);
        var tallest = 0;
        items.forEach(function (item) {
          var panel = $('.fac-panel', item);
          closed += item.getBoundingClientRect().height - panel.getBoundingClientRect().height;
          tallest = Math.max(tallest, panel.firstElementChild.scrollHeight);
        });
        list.style.minHeight = Math.ceil(closed + tallest) + 'px';
      }
      var resizeTimer = null;
      window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(reserveHeight, 150);
      });
      fontsReady(1500).then(reserveHeight);

      tabs.forEach(function (tab, i) {
        tab.addEventListener('click', function () {
          if (auto) setPaused(true);
          if (i !== current) select(i);
        });
        tab.addEventListener('keydown', function (e) {
          var keys = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: count - 1 };
          if (!Object.prototype.hasOwnProperty.call(keys, e.key)) return;
          e.preventDefault();
          tabs[(keys[e.key] + count) % count].focus();
        });
      });
      select(current);

      if (!auto) return;
      toggle.hidden = false;
      toggle.addEventListener('click', function () { setPaused(!box.classList.contains('is-paused')); });
      ring.addEventListener('animationend', function () {
        if (!box.classList.contains('is-paused')) select(current + 1);
      });

      /* Hold the tour while someone points at or tabs through the list. */
      list.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') box.classList.add('is-held'); });
      list.addEventListener('pointerleave', function () { box.classList.remove('is-held'); });
      list.addEventListener('focusin', function () { box.classList.add('is-held'); });
      list.addEventListener('focusout', function () { box.classList.remove('is-held'); });

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) { box.classList.toggle('is-visible', entry.isIntersecting); });
        }, { threshold: 0.35 }).observe(box);
      } else {
        box.classList.add('is-visible');
      }
    });
  }

  /* ---------------------------------------------------------------------
     Booking form: validates, then opens WhatsApp with the request written
     out, ready for the patient to send.
     --------------------------------------------------------------------- */
  function isoToday() {
    var d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }

  function readableDate(value) {
    var d = new Date(value + 'T00:00:00');
    if (isNaN(d.getTime())) return value;
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  function normalisePhone(value) {
    var digits = value.replace(/\D/g, '');
    if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
    if (digits.length === 11 && digits.charAt(0) === '0') digits = digits.slice(1);
    return digits;
  }

  function initForms() {
    $$('form[data-booking]').forEach(function (form) {
      var status = $('.form-status', form);
      if (form.elements.date) form.elements.date.min = isoToday();
      var attempted = false;

      var rules = {
        name: function (el) { return el.value.trim().length >= 2 ? '' : 'Enter the patient’s full name.'; },
        phone: function (el) { return /^[6-9]\d{9}$/.test(normalisePhone(el.value)) ? '' : 'Enter a 10-digit mobile number, for example 98765 43210.'; },
        date: function (el) { return !el.value || el.value >= isoToday() ? '' : 'Choose today or a later date.'; },
        consent: function (el) { return el.checked ? '' : 'Tick this box so the hospital can call you back.'; }
      };

      function check(name) {
        var el = form.elements[name];
        if (!el || !rules[name]) return '';
        var message = rules[name](el);
        var error = document.getElementById(el.id + '-error');
        el.setAttribute('aria-invalid', message ? 'true' : 'false');
        if (error) error.textContent = message;
        return message;
      }

      Object.keys(rules).forEach(function (name) {
        var el = form.elements[name];
        if (!el) return;
        el.addEventListener(el.type === 'checkbox' ? 'change' : 'blur', function () { if (attempted) check(name); });
        el.addEventListener('input', function () {
          if (attempted && el.getAttribute('aria-invalid') === 'true') check(name);
        });
      });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        attempted = true;
        var firstInvalid = null;
        Object.keys(rules).forEach(function (name) {
          if (check(name) && !firstInvalid) firstInvalid = form.elements[name];
        });
        if (firstInvalid) {
          status.classList.add('is-error');
          status.textContent = 'Check the highlighted fields, then send again.';
          firstInvalid.focus();
          return;
        }

        var data = new FormData(form);
        var text = [
          'Hello, I would like to book a consultation at Gayatri Super Speciality Hospital, Latur.',
          '',
          'Patient name: ' + String(data.get('name')).trim(),
          'Mobile: ' + normalisePhone(String(data.get('phone')))
        ];
        if (data.get('date')) text.push('Preferred date: ' + readableDate(String(data.get('date'))));
        if (data.get('time')) text.push('Preferred time: ' + data.get('time'));
        if (data.get('reason')) text.push('Reason for visit: ' + data.get('reason'));
        var notes = String(data.get('notes') || '').trim();
        if (notes) text.push('Notes: ' + notes);

        var url = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(text.join('\n'));
        var win = window.open(url, '_blank');
        if (win) {
          win.opener = null;
          status.classList.remove('is-error');
          status.textContent = 'WhatsApp has opened with your request. Press send there, and the hospital will call you to confirm a time.';
        } else {
          status.classList.add('is-error');
          status.textContent = 'Your browser blocked WhatsApp from opening. Allow pop-ups and send again, or call the hospital to book.';
        }
      });
    });
  }

  function setYear() {
    $$('[data-year]').forEach(function (node) { node.textContent = String(new Date().getFullYear()); });
  }

  /* Re-measure scrubbed effects whenever the page height changes. */
  function watchHeight() {
    if (!hasGsap || !('ResizeObserver' in window)) return;
    var lastHeight = document.documentElement.scrollHeight;
    var timer = null;
    new ResizeObserver(function () {
      var height = document.documentElement.scrollHeight;
      if (Math.abs(height - lastHeight) < 2) return;
      lastHeight = height;
      clearTimeout(timer);
      timer = setTimeout(function () { ScrollTrigger.refresh(); }, 120);
    }).observe(document.body);
  }

  /* Sections off screen are marked .is-idle, which pauses their decorative
     loops (see style.css), so phones animate only what can be seen. */
  function initIdleSections() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { entry.target.classList.toggle('is-idle', !entry.isIntersecting); });
    }, { rootMargin: '150px 0px' });
    $$('main > section, .site-footer').forEach(function (section) { io.observe(section); });
  }

  /* Run work the visitor cannot see yet when the browser is idle, and on the
     first visit only after the intro has lifted, so it never competes with
     an animation that is playing. */
  function afterIntro(fn) {
    if (!root.classList.contains('is-intro')) { fn(); return; }
    var ran = false;
    var run = function () { if (!ran) { ran = true; fn(); } };
    document.addEventListener('gx:introdone', run, { once: true });
    setTimeout(run, 4500);
  }
  function whenIdle(fn) {
    if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 1200 });
    else setTimeout(fn, 250);
  }

  /* ---------------------------------------------------------------------
     Start
     --------------------------------------------------------------------- */
  try { sessionStorage.setItem('gx-seen', '1'); } catch (err) { /* intro may replay */ }

  [initScrollUI, initMenu, initTransitions, initAnchors, initForms, setYear, initReveals, initCounters, initFacShow, initIdleSections].forEach(safe);

  fontsReady(1500).then(function () {
    safe(initHeadings);
    afterIntro(function () {
      whenIdle(function () {
        [initPacer, initScrollMotion, initTimeline].forEach(safe);
        if (hasGsap) {
          safe(function () { ScrollTrigger.refresh(); });
          safe(watchHeight);
        }
      });
    });
  });
})();
