/* ==========================================================================
   Gayatri lungs
   A bronchial tree grown procedurally (seeded, so it is identical on every
   visit) inside two hand-drawn lung outlines.

   GayatriLungs.create(host, { theme, seed, maxGen, id, hidden })
     theme  "dark"  luminous version for the home-page hero
            "light" calm anatomy diagram; regions are highlighted by setting
                    data-active="airways|tissue|infection|pleura|breathing"
                    on the surrounding .lungs element (see style.css)
     hidden true to start undrawn, then call .draw() (needs GSAP)
   ========================================================================== */
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var W = 600;
  var H = 640;

  /* The viewer's left is the patient's right lung (no cardiac notch). These
     paths use only absolute M and C commands so they can be sampled without
     relying on browser geometry APIs. */
  var OUTLINE_RIGHT = 'M236 88C196 94 158 142 138 204C116 268 102 346 98 424C95 484 100 526 112 558C152 540 204 524 244 526C262 528 276 534 284 540C284 472 282 404 278 334C274 294 270 264 272 232C274 182 262 122 236 88Z';
  var OUTLINE_LEFT = 'M364 88C404 94 442 142 462 204C484 268 498 346 502 424C505 484 500 526 488 558C452 546 404 530 364 528C352 528 344 524 340 518C368 492 384 452 370 414C360 386 330 370 326 334C324 296 330 266 328 232C326 182 338 122 364 88Z';

  var TRACHEA = 'M300 22L300 196';
  var MAIN_BRONCHI = [
    { d: 'M300 196Q290 214 270 242', w: 8 },
    { d: 'M300 196Q316 218 344 250', w: 7 }
  ];
  var DIAPHRAGM = 'M96 574C142 548 206 530 252 534C278 537 292 546 300 552C308 546 324 534 350 532C400 530 458 548 504 574';
  var LARYNX = 'M287 30C287 13 313 13 313 30';
  var EFFUSION = 'M80 448C138 470 212 502 300 514L300 620L80 620Z';
  var MENISCUS = 'M80 448C138 470 212 502 300 514';

  /* Lobar bronchi: angle in degrees, 0 = straight down, negative = viewer's left. */
  var SEEDS = [
    { lung: 0, x: 270, y: 242, a: -150, len: 60, w: 5 },
    { lung: 0, x: 270, y: 242, a: -114, len: 56, w: 4.6 },
    { lung: 0, x: 270, y: 242, a: -68, len: 64, w: 4.8 },
    { lung: 0, x: 270, y: 242, a: -34, len: 84, w: 5.2 },
    { lung: 0, x: 270, y: 242, a: -8, len: 94, w: 5.4 },
    { lung: 1, x: 344, y: 250, a: 150, len: 58, w: 4.8 },
    { lung: 1, x: 344, y: 250, a: 112, len: 56, w: 4.4 },
    { lung: 1, x: 344, y: 250, a: 70, len: 62, w: 4.6 },
    { lung: 1, x: 344, y: 250, a: 34, len: 82, w: 5 },
    { lung: 1, x: 344, y: 250, a: 10, len: 90, w: 5.2 }
  ];

  /* Airway colour by depth on the dark theme: pale aqua at the trachea,
     breath aqua through the bronchi, rose at the alveoli (as in the badge). */
  var DARK_STOPS = [
    [0, [234, 251, 252]],
    [0.3, [143, 227, 230]],
    [0.55, [95, 210, 215]],
    [0.82, [156, 155, 230]],
    [1, [240, 86, 127]]
  ];

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function make(name, attrs, parent) {
    var node = document.createElementNS(NS, name);
    if (attrs) {
      for (var key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key) && attrs[key] != null) node.setAttribute(key, attrs[key]);
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function round(n) { return Math.round(n * 10) / 10; }

  function bezierPolygon(d, perCurve) {
    var nums = d.match(/-?\d*\.?\d+/g).map(Number);
    var pts = [];
    var x0 = nums[0];
    var y0 = nums[1];
    for (var i = 2; i + 5 < nums.length; i += 6) {
      var x1 = nums[i], y1 = nums[i + 1], x2 = nums[i + 2], y2 = nums[i + 3], x3 = nums[i + 4], y3 = nums[i + 5];
      for (var s = 0; s < perCurve; s++) {
        var t = s / perCurve;
        var mt = 1 - t;
        pts.push([
          mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3,
          mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3
        ]);
      }
      x0 = x3;
      y0 = y3;
    }
    return pts;
  }

  function inside(x, y, poly) {
    var hit = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }

  function mix(stops, t) {
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i];
        var k = (t - a[0]) / (b[0] - a[0]);
        var c = a[1].map(function (v, n) { return Math.round(v + (b[1][n] - v) * k); });
        return 'rgb(' + c.join(',') + ')';
      }
    }
    return 'rgb(' + stops[stops.length - 1][1].join(',') + ')';
  }

  function grow(rand, polys, maxGen) {
    var segs = [];
    var tips = [];

    function branch(lung, x, y, ang, len, w, gen) {
      var poly = polys[lung];
      var ex = x;
      var ey = y;
      var ok = false;
      for (var k = 0; k < 4 && len >= 5; k++) {
        ex = x + Math.sin(ang) * len;
        ey = y + Math.cos(ang) * len;
        if (inside(ex, ey, poly) && inside(ex + Math.sin(ang) * 8, ey + Math.cos(ang) * 8, poly)) {
          ok = true;
          break;
        }
        len *= 0.66;
      }
      if (!ok) {
        if (gen > 2) tips.push({ x: x, y: y, gen: gen });
        return;
      }
      var bend = (rand() - 0.5) * 0.3 * len;
      segs.push({
        x: x,
        y: y,
        cx: (x + ex) / 2 + Math.cos(ang) * bend,
        cy: (y + ey) / 2 - Math.sin(ang) * bend,
        ex: ex,
        ey: ey,
        w: w,
        gen: gen
      });
      if (gen >= maxGen || len < 9) {
        tips.push({ x: ex, y: ey, gen: gen });
        return;
      }
      var side = rand() < 0.5 ? -1 : 1;
      var spread = 0.36 + rand() * 0.28;
      branch(lung, ex, ey, ang + side * spread * 0.55, len * (0.8 + rand() * 0.08), w * 0.76, gen + 1);
      branch(lung, ex, ey, ang - side * spread * 1.15, len * (0.62 + rand() * 0.1), w * 0.62, gen + 1);
    }

    SEEDS.forEach(function (s) {
      branch(s.lung, s.x, s.y, (s.a * Math.PI) / 180, s.len, s.w, 1);
    });
    return { segs: segs, tips: tips };
  }

  function create(host, options) {
    var o = Object.assign({ theme: 'dark', seed: 7, maxGen: 6, id: 'lungs', hidden: false }, options || {});
    var dark = o.theme === 'dark';
    var rand = rng(o.seed);
    var polys = [bezierPolygon(OUTLINE_RIGHT, 18), bezierPolygon(OUTLINE_LEFT, 18)];
    var grown = grow(rand, polys, o.maxGen);
    var pid = o.id;
    var ink = dark ? '#5fd2d7' : '#393c7f';

    var svg = make('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'lungs-svg', 'aria-hidden': 'true', focusable: 'false' });
    var defs = make('defs', null, svg);

    var tissueGrad = make('radialGradient', { id: pid + '-tissue', cx: dark ? '50%' : '45%', cy: dark ? '55%' : '42%', r: dark ? '65%' : '72%' }, defs);
    if (dark) {
      make('stop', { offset: '0%', 'stop-color': '#5fd2d7', 'stop-opacity': '0.22' }, tissueGrad);
      make('stop', { offset: '65%', 'stop-color': '#5fd2d7', 'stop-opacity': '0.07' }, tissueGrad);
      make('stop', { offset: '100%', 'stop-color': '#5fd2d7', 'stop-opacity': '0.02' }, tissueGrad);
    } else {
      make('stop', { offset: '0%', 'stop-color': '#f4fbfb' }, tissueGrad);
      make('stop', { offset: '100%', 'stop-color': '#d8eef0' }, tissueGrad);
    }
    var infGrad = make('radialGradient', { id: pid + '-infection' }, defs);
    make('stop', { offset: '0%', 'stop-color': '#f0567f', 'stop-opacity': '0.78' }, infGrad);
    make('stop', { offset: '68%', 'stop-color': '#f0567f', 'stop-opacity': '0.2' }, infGrad);
    make('stop', { offset: '100%', 'stop-color': '#f0567f', 'stop-opacity': '0' }, infGrad);
    var clip = make('clipPath', { id: pid + '-clip' }, defs);
    make('path', { d: OUTLINE_RIGHT }, clip);

    /* Layers, bottom to top */
    var tissue = make('g', { class: 'lg-layer lg-tissue' }, svg);
    [OUTLINE_RIGHT, OUTLINE_LEFT].forEach(function (d) {
      make('path', { d: d, fill: 'url(#' + pid + '-tissue)' }, tissue);
    });

    var tissueHi = null;
    if (!dark) {
      tissueHi = make('g', { class: 'lg-layer lg-tissue-hi' }, svg);
      [OUTLINE_RIGHT, OUTLINE_LEFT].forEach(function (d) {
        make('path', { d: d, fill: '#bfe8ea' }, tissueHi);
      });
    }

    /* Disease overlays exist only on the diagram, where tabs reveal them. */
    if (!dark) {
      var effusion = make('g', { class: 'lg-layer lg-effusion', 'clip-path': 'url(#' + pid + '-clip)' }, svg);
      make('path', { d: EFFUSION, fill: '#5fd2d7', 'fill-opacity': 0.5 }, effusion);
      make('path', { d: MENISCUS, fill: 'none', stroke: '#0e6f75', 'stroke-width': 1.6, 'stroke-opacity': 0.8 }, effusion);

      var infection = make('g', { class: 'lg-layer lg-infection' }, svg);
      make('ellipse', { cx: 200, cy: 172, rx: 46, ry: 38, fill: 'url(#' + pid + '-infection)' }, infection);
      make('ellipse', { cx: 434, cy: 452, rx: 56, ry: 44, fill: 'url(#' + pid + '-infection)' }, infection);
    }

    var diaphragm = make('g', { class: 'lg-layer lg-diaphragm' }, svg);
    var diaphragmPath = make('path', {
      d: DIAPHRAGM, fill: 'none', stroke: ink, 'stroke-width': 1.4, 'stroke-linecap': 'round',
      'stroke-opacity': dark ? 0.3 : 0.55, pathLength: 1
    }, diaphragm);

    var pleura = make('g', { class: 'lg-layer lg-pleura' }, svg);
    var pleuraPaths = [OUTLINE_RIGHT, OUTLINE_LEFT].map(function (d) {
      return make('path', {
        d: d, fill: 'none', stroke: ink, 'stroke-width': dark ? 1.3 : 1.4,
        'stroke-opacity': dark ? 0.5 : 0.42, 'stroke-linejoin': 'round', pathLength: 1
      }, pleura);
    });

    var airways = make('g', { class: 'lg-layer lg-tree' }, svg);
    var glow = dark ? make('g', { class: 'lg-glow' }, airways) : null;
    var byGen = [];
    for (var g = 0; g <= o.maxGen; g++) byGen.push([]);

    function airway(d, w, gen) {
      var t = gen / o.maxGen;
      var color = dark ? mix(DARK_STOPS, t) : '#393c7f';
      var opacity = dark ? 0.95 - t * 0.2 : 0.88 - t * 0.4;
      var path = make('path', {
        d: d, fill: 'none', stroke: color, 'stroke-width': Math.max(0.6, w).toFixed(2),
        'stroke-linecap': 'round', 'stroke-opacity': opacity.toFixed(2), pathLength: 1, 'data-gen': gen
      }, airways);
      byGen[gen].push(path);
      if (glow && gen <= 2) {
        byGen[gen].push(make('path', {
          d: d, fill: 'none', stroke: '#5fd2d7', 'stroke-width': (w * 3.4).toFixed(2),
          'stroke-linecap': 'round', 'stroke-opacity': 0.1, pathLength: 1
        }, glow));
      }
      return path;
    }

    airway(TRACHEA, 11, 0);
    var tracheaPaths = byGen[0].slice();
    MAIN_BRONCHI.forEach(function (b) { airway(b.d, b.w, 0); });
    var mainPaths = byGen[0].slice(tracheaPaths.length);
    grown.segs.forEach(function (s) {
      airway('M' + round(s.x) + ' ' + round(s.y) + 'Q' + round(s.cx) + ' ' + round(s.cy) + ' ' + round(s.ex) + ' ' + round(s.ey), s.w, s.gen);
    });

    var upper = make('g', { class: 'lg-layer lg-upper' }, svg);
    var upperPaths = [make('path', {
      d: LARYNX, fill: 'none', stroke: dark ? '#eafbfc' : '#393c7f', 'stroke-width': 2,
      'stroke-linecap': 'round', 'stroke-opacity': dark ? 0.55 : 0.85, pathLength: 1
    }, upper)];
    for (var ry = 46; ry <= 184; ry += 15) {
      upperPaths.push(make('path', {
        d: 'M291 ' + ry + 'H309', fill: 'none', stroke: dark ? '#15174a' : '#ffffff',
        'stroke-width': 2.4, 'stroke-opacity': dark ? 0.55 : 0.9, pathLength: 1
      }, upper));
    }

    /* Alveoli live in their own SVG so the hero can fade them as it breathes
       without repainting the whole tree. */
    var tipsSvg = make('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'lungs-svg lg-layer lg-tips', 'aria-hidden': 'true', focusable: 'false' });
    var tipCircles = [];
    grown.tips.forEach(function (tip) {
      if (tip.gen < 3) return;
      var r = (dark ? 1.3 : 1.7) + rand() * 1.4;
      if (dark && rand() < 0.22) {
        tipCircles.push(make('circle', { cx: round(tip.x), cy: round(tip.y), r: round(r * 3.2), fill: '#f0567f', 'fill-opacity': 0.12 }, tipsSvg));
      }
      tipCircles.push(make('circle', {
        cx: round(tip.x), cy: round(tip.y), r: round(r),
        fill: dark ? '#f0567f' : '#c42e5c', 'fill-opacity': dark ? 0.85 : 0.6
      }, tipsSvg));
    });

    host.appendChild(svg);
    host.appendChild(tipsSvg);

    var strokes = [].concat(pleuraPaths, [diaphragmPath], upperPaths);
    byGen.forEach(function (list) { strokes = strokes.concat(list); });

    if (o.hidden) {
      strokes.forEach(function (p) {
        p.style.strokeDasharray = '1';
        p.style.strokeDashoffset = '1';
      });
      tissue.style.opacity = '0';
      tipsSvg.style.opacity = '0';
    }

    function draw() {
      var gsap = global.gsap;
      if (!gsap) {
        strokes.forEach(function (p) { p.style.strokeDashoffset = '0'; });
        tissue.style.opacity = '';
        tipsSvg.style.opacity = '';
        return null;
      }
      var tl = gsap.timeline();
      var dash = function (targets, duration, ease, at, stagger) {
        tl.to(targets, { strokeDashoffset: 0, duration: duration, ease: ease, stagger: stagger || 0 }, at);
      };
      tl.to(tissue, { opacity: 1, duration: 1.8, ease: 'power1.out' }, 0.1);
      dash(pleuraPaths, 2.1, 'power2.inOut', 0);
      dash([diaphragmPath], 1.4, 'power2.out', 0.5);
      dash(upperPaths, 0.8, 'power2.out', 0, 0.03);
      dash(tracheaPaths, 0.6, 'power2.in', 0);
      dash(mainPaths, 0.5, 'power1.out', 0.5);
      for (var gen = 1; gen <= o.maxGen; gen++) {
        if (!byGen[gen].length) continue;
        dash(byGen[gen], 0.45 + (o.maxGen - gen) * 0.06, 'power1.out', 0.7 + (gen - 1) * 0.2, { amount: 0.25, from: 'random' });
      }
      var tipsAt = 0.7 + (o.maxGen - 1) * 0.2 + 0.2;
      tl.set(tipsSvg, { opacity: 1 }, tipsAt);
      tl.fromTo(tipCircles, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power1.out', stagger: { amount: 0.7, from: 'random' } }, tipsAt);
      /* Hand opacity back to the stylesheet so region highlights keep working. */
      tl.set([tissue, tipsSvg], { clearProps: 'opacity' });
      return tl;
    }

    return {
      svg: svg,
      tips: tipsSvg,
      draw: draw,
      count: grown.segs.length
    };
  }

  global.GayatriLungs = { create: create };
})(window);
