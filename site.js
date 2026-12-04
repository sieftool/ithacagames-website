/* Ithaca Games: shared behaviour for every page. */
(function () {
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  /* News: one card per post, newest first. A post without a picture shows the studio mark. */
  function renderNews() {
    var list = document.getElementById('posts');
    if (!list || list.children.length) return;
    var posts = (window.ITHACA_NEWS || []).slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
    var limit = parseInt(list.getAttribute('data-limit'), 10);
    if (limit) posts = posts.slice(0, limit);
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
     the bar once the hero has gone by (and lowers it while the page's own Gamefound panel is on screen). */
  var refreshLiving = (function () {
    var root = document.documentElement;
    var mq = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
    var calm = mq('(prefers-reduced-motion:reduce)');
    var raf = window.requestAnimationFrame;
    var promo = document.querySelector('.promo');
    var cine, video, cast, hero, plaque;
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
      var pr = plaque ? plaque.getBoundingClientRect() : null;
      var same = !!pr && pr.height > 0 && pr.top < window.innerHeight - 60 && pr.bottom > 60;
      /* and it keeps out of the way of the trailer while that is playing */
      var cr = cine && cine.classList.contains('is-playing') ? cine.getBoundingClientRect() : null;
      var watching = !!cr && cr.top < window.innerHeight - 60 && cr.bottom > 60;
      var up = !closed && past && !same && !watching;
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
      var line = cast.querySelector('.cast-line');
      var pick = function (k) {
        Array.prototype.forEach.call(cast.querySelectorAll('[data-k]'), function (n) {
          n.classList.toggle('is-on', !!k && n.getAttribute('data-k') === k);
        });
        line.classList.toggle('has-on', !!k);
      };
      var keyOf = function (t) { var n = t && t.closest ? t.closest('[data-k]') : null; return n ? n.getAttribute('data-k') : ''; };
      var onOne = function (e) { return !!(e.target.closest && e.target.closest('.hit,.cast-names button')); };
      cast.addEventListener('mouseover', function (e) { if (onOne(e)) pick(keyOf(e.target)); });
      cast.addEventListener('mouseout', function (e) { if (onOne(e)) pick(''); });
      cast.addEventListener('focusin', function (e) { if (onOne(e)) pick(keyOf(e.target)); });
      cast.addEventListener('focusout', function () { pick(''); });
      cast.addEventListener('click', function (e) {
        if (!onOne(e)) return;
        var k = keyOf(e.target), cur = cast.querySelector('li.is-on');
        var same = cur && cur.getAttribute('data-k') === k;
        /* with a mouse the pointer is already resting on it; on a touch screen a second tap lets it go */
        pick(same && !mq('(hover:hover)') ? '' : k);
      });
    }

    /* called at start-up and again whenever the preview swaps another page in */
    var refresh = function () {
      cine = document.querySelector('.cine');
      video = cine ? cine.querySelector('video') : null;
      cast = document.querySelector('.cast');
      hero = document.querySelector('main .hero');
      plaque = document.querySelector('.plaque');
      root.classList.toggle('has-promo', !!hero);
      setUpCast();
      if (raf) request(); else if (promo) promoTick();
    };
    refresh.again = request;
    return refresh;
  })();

  /* Touch screens have no hover. There, whatever sits on the middle of the screen is lifted the way a
     pointer would lift it, and a finished tap pops the button, icon, link or card that was tapped.
     The looks are in styles.css (.is-focus, .is-pop); this only adds and removes those two classes. */
  var refreshMotion = (function () {
    var mq = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
    if (!mq('(hover:none),(pointer:coarse)') || mq('(prefers-reduced-motion:reduce)')) return null;
    if (!window.requestAnimationFrame || !document.documentElement.closest) return null;

    var CARDS = '.post:not(.empty),.paths li,.part .shot,.kingdom,.boxshot img';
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

  function init() {
    renderNews();
    setUpTrailer();
    refreshLiving();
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
