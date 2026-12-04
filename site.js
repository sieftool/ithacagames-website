/* Ithaca Games: shared behaviour for every page. */
(function () {
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  /* A short fingerprint of the posts on show. It changes whenever a post is added, removed or edited. */
  function newsStamp(posts) {
    var s = JSON.stringify(posts.map(function (p) {
      return [p.date, p.title, p.text, p.link, p.linkLabel, p.image];
    }));
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return posts.length + '-' + h.toString(36);
  }

  /* News: one card per post, newest first. A post without a picture shows the studio mark.
     news.html already holds the cards as plain HTML, so they can be read without this script.
     While that copy matches news.js it is left alone; once news.js changes, the cards are redrawn from it. */
  function renderNews() {
    var list = document.getElementById('posts');
    if (!list) return;
    if (!window.ITHACA_NEWS && list.children.length) return;   // news.js did not load: keep the copy
    var posts = (window.ITHACA_NEWS || []).slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
    var limit = parseInt(list.getAttribute('data-limit'), 10);
    if (limit) posts = posts.slice(0, limit);
    var stamp = newsStamp(posts);
    if (list.children.length && list.getAttribute('data-stamp') === stamp) return;
    list.textContent = '';
    list.setAttribute('data-stamp', stamp);
    var fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

    if (!posts.length) list.appendChild(el('li', 'post empty', 'No news yet. Check back soon.'));

    posts.forEach(function (p) {
      var li = el('li', 'post');

      var media = el('div', 'post-media');
      if (p.image) {
        var img = el('img');
        img.src = p.image;
        img.alt = '';
        img.loading = 'lazy';
        media.appendChild(img);
      }
      li.appendChild(media);

      var body = el('div', 'post-body');
      var day = new Date(p.date + 'T00:00:00Z');
      var time = el('time', '', isNaN(day) ? p.date : fmt.format(day));
      time.setAttribute('datetime', p.date);
      body.appendChild(time);
      body.appendChild(el('h3', '', p.title));
      String(p.text || '').split(/\n\s*\n/).forEach(function (para) {
        if (para.trim()) body.appendChild(el('p', '', para.trim()));
      });
      if (p.link) {
        var a = el('a', 'more', p.linkLabel || 'Read more');
        a.href = p.link;
        a.rel = 'noopener';
        body.appendChild(a);
      }
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  var framed = true;
  try { framed = window.self !== window.top; } catch (e) {}

  /* Trailer: on the live site the video plays in place, over the stilled clip; anywhere it cannot,
     the link opens YouTube. */
  function setUpTrailer() {
    var link = document.querySelector('.cine-link');
    if (!link || framed || !/^https?:$/.test(location.protocol)) return;
    link.addEventListener('click', function (ev) {
      ev.preventDefault();
      var frame = document.createElement('iframe');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + link.getAttribute('data-video') + '?autoplay=1&rel=0';
      frame.title = 'Assertion: The Three Kingdoms trailer';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      var band = link.closest ? link.closest('.cine') : null;
      if (band) {
        band.classList.add('is-playing');
        var clip = band.querySelector('video');
        if (clip) clip.pause();
      }
      link.parentNode.replaceChild(frame, link);
      refreshLiving.again();
    });
  }

  /* The living page: the clip behind the trailer button, the characters' band and the Gamefound bar.
     The looks are in styles.css. This plays the clip only while its band is on screen, lets the characters
     walk in the first time their band is reached, answers a pointer or a tap on a character, and raises
     the bar once the hero has gone by (it stays up from there to the foot of the page). */
  var refreshLiving = (function () {
    var root = document.documentElement;
    var mq = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
    var calm = mq('(prefers-reduced-motion:reduce)');
    var raf = window.requestAnimationFrame;
    var promo = document.querySelector('.promo');
    var cine, video, cast, hero;
    var closed = false, waiting = false;
    try { closed = window.sessionStorage.getItem('ithaca-bar-closed') === '1'; } catch (e) {}

    function videoTick() {
      if (!video) return;
      var r = cine.getBoundingClientRect();
      var seen = !calm && !cine.classList.contains('is-playing') && r.height > 0 && r.bottom > 80 && r.top < window.innerHeight - 80;
      if (seen && video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      if (!seen && !video.paused) video.pause();
    }
    function castTick() {
      if (!cast || cast.classList.contains('is-in')) return;
      var r = cast.getBoundingClientRect();
      if (r.height > 0 && r.top < window.innerHeight * 0.72 && r.bottom > 0) cast.classList.add('is-in');
    }
    function promoTick() {
      if (!promo) return;
      var past = !!hero && hero.getBoundingClientRect().bottom < 120;
      /* once up it stays up to the foot of the page; it only keeps out of the way of the trailer while that is playing */
      var cr = cine && cine.classList.contains('is-playing') ? cine.getBoundingClientRect() : null;
      var watching = !!cr && cr.top < window.innerHeight - 60 && cr.bottom > 60;
      var up = !closed && past && !watching;
      promo.classList.toggle('is-up', up);
      /* room under the footer, so the bar never covers its last lines */
      document.body.style.paddingBottom = up ? promo.querySelector('.promo-bar').offsetHeight + 'px' : '';
    }
    function tick() { waiting = false; videoTick(); castTick(); promoTick(); }
    function request() { if (raf && !waiting) { waiting = true; raf(tick); } }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    window.addEventListener('load', request);
    if (promo) promo.querySelector('.promo-close').addEventListener('click', function () {
      closed = true;
      try { window.sessionStorage.setItem('ithaca-bar-closed', '1'); } catch (e) {}
      request();
    });

    function setUpCast() {
      if (!cast || !root.closest) return;
      if (!calm && raf) cast.classList.add('cast-pre');
      var line = cast.querySelector('.cast-line'), say = cast.querySelector('.cast-say');
      /* the figure, its name and its own words light up together; the heading steps aside for the words */
      var pick = function (k) {
        Array.prototype.forEach.call(cast.querySelectorAll('[data-k]'), function (n) {
          n.classList.toggle('is-on', !!k && n.getAttribute('data-k') === k);
        });
        line.classList.toggle('has-on', !!k);
        if (say) say.classList.toggle('has-on', !!k);
      };
      var keyOf = function (t) { var n = t && t.closest ? t.closest('[data-k]') : null; return n ? n.getAttribute('data-k') : ''; };
      var onOne = function (e) { return !!(e.target.closest && e.target.closest('.hit,.cast-names button')); };
      cast.addEventListener('mouseover', function (e) { if (onOne(e)) pick(keyOf(e.target)); });
      cast.addEventListener('mouseout', function (e) { if (onOne(e)) pick(''); });
      cast.addEventListener('focusin', function (e) { if (onOne(e)) pick(keyOf(e.target)); });
      cast.addEventListener('focusout', function () { pick(''); });
      /* with a mouse the pointer is already resting on it, so a click keeps it; on a touch screen a tap picks it and
         a tap on the one already picked lets it go. Whether it was picked is noted as the finger comes down,
         before the browser's own pretend mouse-over has had its say. */
      var down = null;
      cast.addEventListener('pointerdown', function (e) {
        var k = onOne(e) && e.pointerType !== 'mouse' ? keyOf(e.target) : '';
        var cur = k ? cast.querySelector('.cast-line li.is-on') : null;
        down = k ? { k: k, on: !!cur && cur.getAttribute('data-k') === k } : null;
      });
      cast.addEventListener('click', function (e) {
        if (!onOne(e)) return;
        var k = keyOf(e.target);
        pick(down && down.k === k && down.on ? '' : k);
        down = null;
      });
    }

    /* called at start-up and again whenever the preview swaps another page in */
    var refresh = function () {
      cine = document.querySelector('.cine');
      video = cine ? cine.querySelector('video') : null;
      cast = document.querySelector('.cast');
      hero = document.querySelector('main .hero');
      root.classList.toggle('has-promo', !!hero);
      setUpCast();
      if (raf) request(); else if (promo) promoTick();
    };
    refresh.again = request;
    return refresh;
  })();

  /* The first screen and the About band. The looks are in styles.css. This scatters the sparks over the hero
     painting, moves its two layers a little with the pointer and the scroll, lets the box land when it comes
     on screen and the components fly out of it once the table does, and lights a component and its note
     together from either one. */
  var refreshFirst = (function () {
    var mq = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
    var calm = mq('(prefers-reduced-motion:reduce)');
    var fine = mq('(hover:hover) and (pointer:fine)');
    var raf = window.requestAnimationFrame;
    var hero, art, band, table, doneTimer = 0, going = false, boxAt = 0;
    var tx = 0, ty = 0, cx = 0, cy = 0, running = false, t0 = 0, waiting = false;
    var clamp = function (v) { return v < -1 ? -1 : v > 1 ? 1 : v; };

    /* each spark gets its own start, drift, size, pace and place in its cycle */
    function sparks() {
      var box = document.querySelector('.embers');
      if (!box || box.firstChild || calm) return;
      var n = window.innerWidth < 700 ? 16 : 30, r = Math.random, i, e, d;
      for (i = 0; i < n; i++) {
        e = document.createElement('i');
        d = 5 + r() * 6;
        e.style.cssText = '--x:' + (30 + r() * 40).toFixed(1) + '%;--y:' + (14 + r() * 40).toFixed(1) + '%;--s:' + (3.5 + r() * 5).toFixed(1) +
          'px;--dx:' + ((r() - 0.5) * 130).toFixed(0) + 'px;--dy:' + (-(110 + r() * 170)).toFixed(0) + 'px;--d:' + d.toFixed(2) +
          's;--w:' + (-r() * d).toFixed(2) + 's;--o:' + (0.62 + r() * 0.38).toFixed(2);
        box.appendChild(e);
      }
    }

    /* the two layers follow the pointer a little, in opposite directions, and sway slowly on their own */
    function frame(now) {
      running = false;
      if (!art || calm || document.hidden) return;
      var r = hero.getBoundingClientRect();
      var seen = r.bottom > 0 && r.top < window.innerHeight;
      hero.classList.toggle('is-away', !seen);
      if (!seen) return;
      if (!t0) t0 = now;
      var t = now - t0;
      cx += (clamp(tx + Math.sin(t / 2600) * 0.34) - cx) * 0.06;
      cy += (clamp(ty + Math.cos(t / 3300) * 0.26) - cy) * 0.06;
      art.style.setProperty('--px', cx.toFixed(3));
      art.style.setProperty('--py', cy.toFixed(3));
      art.style.setProperty('--sy', Math.max(0, Math.min(1, -r.top / Math.max(1, r.height))).toFixed(3));
      kick();
    }
    function kick() { if (raf && !running) { running = true; raf(frame); } }
    window.addEventListener('pointermove', function (e) {
      if (!fine || !hero || e.pointerType === 'touch') return;
      var r = hero.getBoundingClientRect();
      if (r.bottom < 0) return;
      tx = clamp((e.clientX - (r.left + r.width * 0.6)) / (r.width * 0.5));
      ty = clamp((e.clientY - (r.top + r.height * 0.5)) / (r.height * 0.6));
    }, { passive: true });
    document.addEventListener('visibilitychange', kick);

    function arm() {
      if (!band) return;
      window.clearTimeout(doneTimer); going = false;
      band.classList.remove('unbox-pre', 'box-go', 'unbox-go');
      if (calm || !raf) return;
      band.classList.add('unbox-pre');
    }
    /* on screen whole (or mostly, on a short screen), or already scrolled past: a visitor who jumps down the page
       must never be left with the box and the components still waiting to appear */
    function inView(r) { return r.bottom < window.innerHeight - 70 || r.top < window.innerHeight * 0.22; }
    function unboxTick() {
      if (!band || !band.classList.contains('unbox-pre') || going) return;
      var boxEl = band.querySelector('.boxshot'), show = band.querySelector('.showcase');
      /* the box picture loads only when it is near: until it has, there is nothing to land, so look again when it arrives */
      var pic = boxEl ? boxEl.querySelector('img') : null;
      if (pic && !pic.complete) {
        if (!pic.getAttribute('data-waited')) { pic.setAttribute('data-waited', '1'); pic.addEventListener('load', onScroll); pic.addEventListener('error', onScroll); }
        var pr = pic.getBoundingClientRect();
        if (pr.bottom >= 0 && pr.top < window.innerHeight) return;   /* it is on screen: wait for it; above the screen: carry on */
      }
      if (boxEl && !band.classList.contains('box-go') && inView(boxEl.getBoundingClientRect())) { band.classList.add('box-go'); boxAt = Date.now(); }
      if (boxEl && !band.classList.contains('box-go')) return;
      if (!inView(show.getBoundingClientRect())) return;
      var from = (boxEl || show).getBoundingClientRect();
      var fx = from.left + from.width / 2, fy = from.top + from.height * 0.55;
      Array.prototype.forEach.call(show.querySelectorAll('.shot'), function (p, i) {
        var sr = p.getBoundingClientRect();
        p.style.setProperty('--tx', Math.round(fx - (sr.left + sr.width / 2)) + 'px');
        p.style.setProperty('--ty', Math.round(fy - (sr.top + sr.height / 2)) + 'px');
        p.style.setProperty('--rot', (i % 2 ? -14 : 12) + 'deg');
        p.style.setProperty('--n', i);
      });
      Array.prototype.forEach.call(band.querySelectorAll('.notes li'), function (p, i) { p.style.setProperty('--n', i); });
      /* if the box has only just landed, the components wait for it */
      band.style.setProperty('--d0', boxEl && Date.now() - boxAt < 500 ? '.62s' : '.08s');
      going = true;
      /* let the start position take hold for one frame before the flight begins */
      raf(function () { raf(function () {
        band.classList.add('unbox-go');
        doneTimer = window.setTimeout(function () { band.classList.remove('unbox-pre', 'box-go', 'unbox-go'); going = false; }, 2900);
      }); });
    }

    /* a component and its note light up together, from either one; on a touch screen a tap does it */
    function link() {
      if (!table || table.getAttribute('data-linked') || !document.documentElement.closest) return;
      table.setAttribute('data-linked', '1');
      var pick = function (k) {
        Array.prototype.forEach.call(table.querySelectorAll('[data-k]'), function (n) { n.classList.toggle('is-on', !!k && n.getAttribute('data-k') === k); });
      };
      var keyOf = function (e) { var n = e.target.closest('[data-k]'); return n ? n.getAttribute('data-k') : ''; };
      table.addEventListener('mouseover', function (e) { var k = keyOf(e); if (k) pick(k); });
      table.addEventListener('mouseout', function (e) { if (keyOf(e)) pick(''); });
      table.addEventListener('click', function (e) {
        var k = keyOf(e); if (!k || fine) return;
        var cur = table.querySelector('.is-on');
        pick(cur && cur.getAttribute('data-k') === k ? '' : k);
      });
    }

    function tick() { waiting = false; unboxTick(); kick(); }
    function onScroll() { if (raf && !waiting) { waiting = true; raf(tick); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('load', onScroll);

    /* called at start-up and again whenever the preview swaps another page in */
    return function () {
      hero = document.querySelector('main .hero');
      art = hero ? hero.querySelector('.hero-art') : null;
      band = document.querySelector('main > .band-coffee');
      table = band ? band.querySelector('.table') : null;
      if (!table) band = null;
      link(); sparks(); arm(); kick(); onScroll();
    };
  })();

  /* Touch screens have no hover. There, whatever sits on the middle of the screen is lifted the way a
     pointer would lift it, and a finished tap pops the button, icon, link or card that was tapped.
     The looks are in styles.css (.is-focus, .is-pop); this only adds and removes those two classes. */
  var refreshMotion = (function () {
    var mq = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
    if (!mq('(hover:none),(pointer:coarse)') || mq('(prefers-reduced-motion:reduce)')) return null;
    if (!window.requestAnimationFrame || !document.documentElement.closest) return null;

    var CARDS = '.post:not(.empty),.paths li,.kingdom,.boxshot img';
    var FOCUS = CARDS + ',.cine-link';
    var TAP = '.btn,.follow a,.site-footer li a.with-ico,.site-nav a:not(.btn),' + CARDS;

    var waiting = false;
    function request() {
      if (waiting) return;
      waiting = true;
      window.requestAnimationFrame(frame);
    }
    function frame() {
      waiting = false;
      var head = document.querySelector('.site-header');
      var top = head ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
      var mid = (top + window.innerHeight) / 2;   // the middle of what shows below the header
      var items = Array.prototype.slice.call(document.querySelectorAll(FOCUS));
      var rects = items.map(function (n) { return n.getBoundingClientRect(); });
      items.forEach(function (n, i) {
        var r = rects[i];
        if (!r.width && !r.height) return;
        var has = n.classList.contains('is-focus');
        /* a lifted card sits a few pixels higher than at rest, so it gets that much slack before it lets go */
        var hit = r.top <= mid && r.bottom + (has ? 8 : 0) >= mid;
        if (hit !== has) n.classList.toggle('is-focus', hit);
      });
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    window.addEventListener('load', request);

    /* a tap, not a scroll: the finger comes up close to where it went down, and soon */
    var down = null;
    document.addEventListener('pointerdown', function (ev) {
      down = ev.pointerType === 'mouse' ? null : { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: Date.now() };
    }, { passive: true });
    document.addEventListener('pointercancel', function () { down = null; }, { passive: true });
    document.addEventListener('pointerup', function (ev) {
      var d = down;
      down = null;
      if (!d || d.id !== ev.pointerId) return;
      if (Math.abs(ev.clientX - d.x) > 12 || Math.abs(ev.clientY - d.y) > 12 || Date.now() - d.t > 700) return;
      var n = ev.target && ev.target.closest ? ev.target.closest(TAP) : null;
      if (!n) return;
      n.classList.remove('is-pop');
      void n.offsetWidth;   // restart the pop if it was still running
      n.classList.add('is-pop');
    }, { passive: true });
    document.addEventListener('animationend', function (ev) {
      if (String(ev.animationName).indexOf('tap-') !== 0) return;
      var n = ev.target.closest ? ev.target.closest('.is-pop') : null;
      if (n) n.classList.remove('is-pop');
    });

    return request;
  })();

  /* The Studio sheet. The looks are in styles.css. This scatters the sparks that rise from the foot of the
     sheet, and stops them, the glow and the mist while the sheet is off screen. */
  var refreshStudio = (function () {
    var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);
    var raf = window.requestAnimationFrame;
    var sec = null, waiting = false;

    /* each spark gets its own start, drift, size, pace and place in its cycle */
    function sparks() {
      var box = sec.querySelector('.st-embers');
      if (!box || box.firstChild || calm) return;
      var n = window.innerWidth < 700 ? 14 : 26, r = Math.random, i, e, d;
      for (i = 0; i < n; i++) {
        e = document.createElement('i');
        d = 6 + r() * 7;
        e.style.cssText = '--x:' + (r() * 100).toFixed(1) + '%;--b:' + (10 + r() * 90).toFixed(0) + 'px;--s:' + (3.2 + r() * 3.8).toFixed(1) +
          'px;--dx:' + ((r() - 0.38) * 190).toFixed(0) + 'px;--dy:' + (-(240 + r() * 420)).toFixed(0) + 'px;--d:' + d.toFixed(2) +
          's;--w:' + (-r() * d).toFixed(2) + 's;--sw:' + (0.9 + r() * 1.6).toFixed(2) + 's;--a:' + (4 + r() * 11).toFixed(1) +
          'px;--o:' + (0.72 + r() * 0.28).toFixed(2);
        box.appendChild(e);
      }
    }
    function tick() {
      waiting = false;
      if (!sec) return;
      var r = sec.getBoundingClientRect();
      sec.classList.toggle('st-away', !(r.bottom > 0 && r.top < window.innerHeight));
    }
    function request() { if (raf && !waiting) { waiting = true; raf(tick); } }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);

    /* called at start-up and again whenever the preview swaps another page in */
    return function () {
      sec = document.querySelector('main .studio');
      if (!sec) return;
      sparks(); request();
    };
  })();

  function init() {
    renderNews();
    setUpTrailer();
    refreshLiving();
    refreshFirst();
    refreshStudio();
    if (refreshMotion) refreshMotion();
    var year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
  }
  init();

  /* When the site is shown inside a preview frame, moving between pages by a normal
     link may be blocked, so the next page is fetched and swapped in. On the live site
     this block does nothing and every link is an ordinary page load. */
  if (framed && window.fetch && window.DOMParser) {
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a) return;
      var href = a.getAttribute('href');
      if (!/^[a-z0-9-]+\.html(#[\w-]*)?$/i.test(href)) return;
      ev.preventDefault();
      var parts = href.split('#');
      fetch(parts[0]).then(function (r) {
        if (!r.ok) throw new Error('not found');
        return r.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        ['.site-header', 'main', '.site-footer'].forEach(function (sel) {
          var from = doc.querySelector(sel), to = document.querySelector(sel);
          if (from && to) to.innerHTML = from.innerHTML;
        });
        document.title = doc.title;
        init();
        var target = parts[1] ? document.getElementById(parts[1]) : null;
        if (target) target.scrollIntoView();
        else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }).catch(function () { location.href = href; });
    });
  }
})();
