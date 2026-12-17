/* Galeri - dunyaca unlu tablolar, cerceveli ve tam ekran.
 * Sol/Sag: onceki/sonraki tablo | Yukari/Asagi: tablo bilgisini goster/gizle
 * OK: otomatik gecisi ac/kapat | Geri: cikis
 * Gorseller Wikipedia/Wikimedia Commons'tan (kamu malı eserler) acilista alinir.
 */
(function () {
  'use strict';

  var AUTO_MS = 90000;      // otomatik gecis suresi
  var INFO_MS = 6000;       // etiketin ekranda kalma suresi
  var THUMB = 1920;         // istenen gorsel boyutu

  var PAINTINGS = [
    { wiki: 'Mona_Lisa', title: 'Mona Lisa', artist: 'Leonardo da Vinci', year: 'y. 1503–1519' },
    { wiki: 'The_Starry_Night', title: 'Yıldızlı Gece', artist: 'Vincent van Gogh', year: '1889' },
    { wiki: 'Girl_with_a_Pearl_Earring', title: 'İnci Küpeli Kız', artist: 'Johannes Vermeer', year: 'y. 1665' },
    { wiki: 'The_Great_Wave_off_Kanagawa', title: "Kanagawa'da Büyük Dalga", artist: 'Katsushika Hokusai', year: 'y. 1831' },
    { wiki: 'The_Birth_of_Venus', title: "Venüs'ün Doğuşu", artist: 'Sandro Botticelli', year: 'y. 1485' },
    { wiki: 'The_Night_Watch', title: 'Gece Devriyesi', artist: 'Rembrandt', year: '1642' },
    { wiki: 'The_Kiss_(Klimt)', title: 'Öpücük', artist: 'Gustav Klimt', year: '1907–1908' },
    { wiki: 'The_Scream', title: 'Çığlık', artist: 'Edvard Munch', year: '1893' },
    { wiki: 'Wanderer_above_the_Sea_of_Fog', title: 'Sis Denizi Üzerindeki Gezgin', artist: 'Caspar David Friedrich', year: 'y. 1818' },
    { wiki: 'Impression,_Sunrise', title: 'İzlenim, Gün Doğumu', artist: 'Claude Monet', year: '1872' },
    { wiki: 'The_Tortoise_Trainer', title: 'Kaplumbağa Terbiyecisi', artist: 'Osman Hamdi Bey', year: '1906' },
    { wiki: 'A_Sunday_Afternoon_on_the_Island_of_La_Grande_Jatte', title: 'Grande Jatte Adasında Bir Pazar Öğleden Sonrası', artist: 'Georges Seurat', year: '1884–1886' },
    { wiki: 'The_Hunters_in_the_Snow', title: 'Karda Avcılar', artist: 'Pieter Bruegel', year: '1565' },
    { wiki: 'Café_Terrace_at_Night', title: 'Gece Kafe Terası', artist: 'Vincent van Gogh', year: '1888' },
    { wiki: 'The_Hay_Wain', title: 'Saman Arabası', artist: 'John Constable', year: '1821' },
    { wiki: 'The_Fighting_Temeraire', title: 'Savaş Gemisi Temeraire', artist: 'J. M. W. Turner', year: '1839' },
    { wiki: 'Las_Meninas', title: 'Nedimeler', artist: 'Diego Velázquez', year: '1656' },
    { wiki: 'Arnolfini_Portrait', title: 'Arnolfini Portresi', artist: 'Jan van Eyck', year: '1434' },
    { wiki: 'Bal_du_moulin_de_la_Galette', title: 'Moulin de la Galette’de Balo', artist: 'Pierre-Auguste Renoir', year: '1876' },
    { wiki: 'The_Tower_of_Babel_(Bruegel)', title: 'Babil Kulesi', artist: 'Pieter Bruegel', year: 'y. 1563' },
    { wiki: 'Irises_(painting)', title: 'Süsenler', artist: 'Vincent van Gogh', year: '1889' },
    { wiki: 'Almond_Blossoms', title: 'Badem Çiçekleri', artist: 'Vincent van Gogh', year: '1890' },
    { wiki: 'The_School_of_Athens', title: 'Atina Okulu', artist: 'Raffaello', year: '1509–1511' },
    { wiki: 'The_Milkmaid_(Vermeer)', title: 'Sütçü Kız', artist: 'Johannes Vermeer', year: 'y. 1658' }
  ];

  // Cerceveler: fw = cerceve kalinligi, mw = paspartu kalinligi (px)
  var FRAMES = [
    { cls: 'f-gold', fw: 34, mw: 26 },
    { cls: 'f-baroque', fw: 56, mw: 18 },
    { cls: 'f-walnut', fw: 30, mw: 30 },
    { cls: 'f-oak', fw: 24, mw: 34 },
    { cls: 'f-silver', fw: 28, mw: 26 },
    { cls: 'f-black', fw: 14, mw: 44 },
    { cls: 'f-white', fw: 16, mw: 36 },
    { cls: 'f-canvas', fw: 0, mw: 0 }
  ];
  var SCREEN_W = 1920;
  var SCREEN_H = 1080;
  var MARGIN = 18;          // cerceve ile ekran kenari arasi
  var lastFrame = -1;

  var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009, ESC: 27, BACKSPACE: 8,
    PLAY: 415, PAUSE: 19, PLAY_PAUSE: 10252, CH_UP: 427, CH_DOWN: 428 };

  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage');

  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var items = [];                     // gorseli bulunan tablolar
  var index = store.get('index', 0);
  var auto = store.get('auto', true);
  var current = null;
  var autoTimer = null;
  var infoTimer = null;
  var token = 0;

  // ---------- Ekran acik kalsin, renkli tuslar ----------
  try { tizen.power.request('SCREEN', 'SCREEN_NORMAL'); } catch (e) {}
  try {
    ['MediaPlay', 'MediaPause', 'MediaPlayPause', 'ChannelUp', 'ChannelDown'].forEach(function (k) {
      tizen.tvinputdevice.registerKey(k);
    });
  } catch (e) {}

  // ---------- Gorsel adreslerini Wikipedia'dan al ----------
  function resolveImages(done) {
    var cached = store.get('images', null);
    if (cached && cached.v === 1 && cached.size === THUMB) {
      done(cached.map);
      refresh(false);   // arka planda tazele
      return;
    }
    refresh(true);

    function refresh(first) {
      var titles = PAINTINGS.map(function (p) { return p.wiki; }).join('|');
      var url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1' +
        '&prop=pageimages&piprop=thumbnail|original&pithumbsize=' + THUMB +
        '&titles=' + encodeURIComponent(titles);
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url);
      xhr.timeout = 15000;
      xhr.onload = function () {
        var map = null;
        try { map = parseQuery(JSON.parse(xhr.responseText)); } catch (e) {}
        if (map && Object.keys(map).length) {
          store.set('images', { v: 1, size: THUMB, map: map });
          if (first) done(map);
        } else if (first) {
          $('status').textContent = 'Tablolar alınamadı.';
        }
      };
      xhr.onerror = xhr.ontimeout = function () {
        if (first) $('status').textContent = 'Tablolar alınamadı. İnternet bağlantısını kontrol et.';
      };
      xhr.send();
    }
  }

  // Wikipedia yaniti: istedigimiz baslik -> gorsel adresi
  function parseQuery(data) {
    var q = data.query || {};
    var alias = {};
    (q.normalized || []).concat(q.redirects || []).forEach(function (r) { alias[r.from] = r.to; });
    var byTitle = {};
    var pages = q.pages || {};
    Object.keys(pages).forEach(function (id) {
      var p = pages[id];
      var src = (p.thumbnail && p.thumbnail.source) || (p.original && p.original.source);
      if (src) byTitle[p.title] = src;
    });
    var map = {};
    PAINTINGS.forEach(function (p) {
      var t = p.wiki.replace(/_/g, ' ');
      var seen = 0;
      while (alias[t] && seen++ < 5) t = alias[t];
      if (byTitle[t]) map[p.wiki] = byTitle[t];
    });
    return map;
  }

  // ---------- Gosterim ----------
  function randomFrame() {
    var i;
    do { i = Math.floor(Math.random() * FRAMES.length); } while (i === lastFrame && FRAMES.length > 1);
    lastFrame = i;
    return FRAMES[i];
  }

  // Tabloyu cerceveyle birlikte ekrana sigacak en buyuk boyuta getir.
  function fit(img, f) {
    var border = 2 * (f.fw + f.mw) + 2 * MARGIN;
    var maxW = SCREEN_W - border;
    var maxH = SCREEN_H - border;
    var nw = img.naturalWidth || maxW;
    var nh = img.naturalHeight || maxH;
    var scale = Math.min(maxW / nw, maxH / nh);
    img.style.width = Math.round(nw * scale) + 'px';
    img.style.height = Math.round(nh * scale) + 'px';
  }

  function build(item) {
    var f = randomFrame();
    var art = document.createElement('div');
    art.className = 'artwork';
    var frame = document.createElement('div');
    frame.className = 'frame ' + f.cls;
    frame.style.padding = f.fw + 'px';
    var mat = document.createElement('div');
    mat.className = 'mat';
    mat.style.padding = f.mw + 'px';
    var img = document.createElement('img');
    img.alt = item.title;
    mat.appendChild(img);
    frame.appendChild(mat);
    art.appendChild(frame);
    return { el: art, img: img, frame: f };
  }

  function show(i) {
    if (!items.length) return;
    index = (i + items.length) % items.length;
    store.set('index', index);
    var item = items[index];
    var my = ++token;
    var next = build(item);
    next.img.onload = function () {
      if (my !== token) return;
      $('status').textContent = '';
      fit(next.img, next.frame);
      stage.appendChild(next.el);
      // bir sonraki karede gecis animasyonu
      setTimeout(function () { next.el.className = 'artwork show'; }, 30);
      var old = current;
      current = next;
      if (old) {
        old.el.className = 'artwork';
        setTimeout(function () { if (old.el.parentNode) old.el.parentNode.removeChild(old.el); }, 1300);
      }
      showInfo();
      preload(index + 1);
    };
    next.img.onerror = function () {
      if (my !== token) return;
      // Bu tablo yuklenemediyse atla.
      items.splice(index, 1);
      if (!items.length) { $('status').textContent = 'Tablolar yüklenemedi.'; return; }
      show(index);
    };
    next.img.src = item.src;
    scheduleAuto();
  }

  function preload(i) {
    if (!items.length) return;
    var item = items[(i + items.length) % items.length];
    var im = new Image();
    im.src = item.src;
  }

  function showInfo() {
    var item = items[index];
    $('pTitle').textContent = item.title;
    $('pArtist').textContent = item.artist + ', ' + item.year;
    $('counter').textContent = (index + 1) + ' / ' + items.length;
    $('mode').textContent = auto ? '▶ Otomatik geçiş açık' : '❚❚ Otomatik geçiş kapalı';
    $('plaque').className = 'show';
    $('hud').className = 'show';
    clearTimeout(infoTimer);
    infoTimer = setTimeout(hideInfo, INFO_MS);
  }

  function hideInfo() {
    clearTimeout(infoTimer);
    $('plaque').className = '';
    $('hud').className = '';
  }

  function toggleInfo() {
    if ($('plaque').className === 'show') hideInfo();
    else showInfo();
  }

  function scheduleAuto() {
    clearTimeout(autoTimer);
    if (auto) autoTimer = setTimeout(function () { show(index + 1); }, AUTO_MS);
  }

  function toggleAuto() {
    auto = !auto;
    store.set('auto', auto);
    scheduleAuto();
    showInfo();
  }

  // ---------- Tuslar ----------
  document.addEventListener('keydown', function (e) {
    switch (e.keyCode) {
      case KEY.RIGHT: case KEY.CH_UP: show(index + 1); break;
      case KEY.LEFT: case KEY.CH_DOWN: show(index - 1); break;
      case KEY.UP: case KEY.DOWN: toggleInfo(); break;
      case KEY.ENTER: case KEY.PLAY: case KEY.PAUSE: case KEY.PLAY_PAUSE: toggleAuto(); break;
      case KEY.BACK: case KEY.ESC: case KEY.BACKSPACE:
        try { tizen.power.release('SCREEN'); } catch (err) {}
        try { tizen.application.getCurrentApplication().exit(); } catch (err) {}
        break;
      default: return;
    }
    e.preventDefault();
  });

  // ---------- Baslat ----------
  resolveImages(function (map) {
    items = PAINTINGS.filter(function (p) { return map[p.wiki]; }).map(function (p) {
      return { title: p.title, artist: p.artist, year: p.year, src: map[p.wiki] };
    });
    if (!items.length) { $('status').textContent = 'Tablolar alınamadı.'; return; }
    if (index >= items.length) index = 0;
    show(index);
  });

  window.__galeri = { parseQuery: parseQuery, PAINTINGS: PAINTINGS, FRAMES: FRAMES };
})();
