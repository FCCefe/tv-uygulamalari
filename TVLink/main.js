/* TV - Turkiye kanallari (iptv-org acik listesi), kumandayla kullanim icin.
 * Oklar: gezin | OK: izle | Sari: favori | Izlerken CH+/CH-: kanal degistir | Geri: listeye don
 */
(function () {
  'use strict';

  var PLAYLIST_URL = 'https://iptv-org.github.io/iptv/countries/tr.m3u';
  var COLS = 6;
  var ROW_H = 250 + 34;
  var VISIBLE_ROWS = 2;
  var STALL_MS = 15000;

  // Gosterilecek kanallar (bu sirayla). keys: iptv-org'daki ad ya da tvg-id karsiliklari.
  var POPULAR = [
    { name: 'TRT 1', keys: ['trt1'] },
    { name: 'ATV', keys: ['atv'] },
    { name: 'Show TV', keys: ['showtv'] },
    { name: 'Star TV', keys: ['startv'] },
    { name: 'Kanal D', keys: ['kanald'] },
    { name: 'NOW', keys: ['now', 'nowtv', 'foxtv', 'fox'] },
    { name: 'TV8', keys: ['tv8'] },
    { name: 'Kanal 7', keys: ['kanal7'] },
    { name: 'Beyaz TV', keys: ['beyaztv'] },
    { name: 'Teve2', keys: ['teve2'] },
    { name: 'TRT 2', keys: ['trt2'] },
    { name: 'TRT Haber', keys: ['trthaber'] },
    { name: 'NTV', keys: ['ntv'] },
    { name: 'CNN Türk', keys: ['cnnturk'] },
    { name: 'Habertürk', keys: ['haberturk', 'haberturktv'] },
    { name: 'Halk TV', keys: ['halktv'] },
    { name: 'Sözcü TV', keys: ['sozcutv', 'sozcu'] },
    { name: 'A Haber', keys: ['ahaber'] },
    { name: 'TRT Spor', keys: ['trtspor'] },
    { name: 'TRT Çocuk', keys: ['trtcocuk'] }
  ];

  var KEY = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13,
    BACK: 10009, ESC: 27, BACKSPACE: 8,
    YELLOW: 405, CH_UP: 427, CH_DOWN: 428, PAGE_UP: 33, PAGE_DOWN: 34
  };

  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var favs = store.get('favs', []);
  var channels = [];
  var focus = 0;
  var playing = -1;
  var streamIndex = 0;
  var stallTimer = null;
  var osdTimer = null;

  var $ = function (id) { return document.getElementById(id); };
  var grid = $('grid');
  var video = $('video');

  // ---------- Yardimcilar ----------
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.className = 'show';
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.className = ''; }, 2500);
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function tick() {
    var d = new Date();
    $('clock').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  tick();
  setInterval(tick, 10000);

  try {
    ['ColorF2Yellow', 'ChannelUp', 'ChannelDown'].forEach(function (k) {
      tizen.tvinputdevice.registerKey(k);
    });
  } catch (e) {}

  // ---------- M3U ayristirma ----------
  function attr(line, name) {
    var m = line.match(new RegExp(name + '="([^"]*)"'));
    return m ? m[1] : '';
  }

  function norm(text) {
    return (text || '').toLowerCase()
      .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/\u0307/g, '')
      .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
      .replace(/[^a-z0-9]/g, '');
  }

  function cleanName(raw) {
    return raw
      .replace(/\s*\((\d{3,4}p|SD|HD|FHD|UHD|4K)\)/gi, '')
      .replace(/\s*\[[^\]]*\]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseM3U(text) {
    var lines = text.split(/\r?\n/);
    var byKey = {};
    var list = [];
    var info = null;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line.indexOf('#EXTINF') === 0) {
        var comma = line.lastIndexOf(',');
        var raw = comma >= 0 ? line.slice(comma + 1) : '';
        info = {
          id: attr(line, 'tvg-id'),
          logo: attr(line, 'tvg-logo'),
          name: cleanName(raw) || raw.trim(),
          geo: /geo-blocked/i.test(raw),
          notAlways: /not 24\/7/i.test(raw)
        };
      } else if (line && line.charAt(0) !== '#' && info) {
        var key = (info.id || info.name).toLowerCase();
        var ch = byKey[key];
        if (!ch) {
          ch = {
            key: key,
            name: info.name,
            logo: info.logo,
            urls: [],
            geo: info.geo,
            notAlways: info.notAlways,
            match: [norm(info.name), norm(info.id.split('.')[0])]
          };
          byKey[key] = ch;
          list.push(ch);
        } else if (!ch.logo && info.logo) {
          ch.logo = info.logo;
        }
        // Ayni kanalin farkli kaliteleri: biri acilmazsa digeri denenir.
        if (ch.urls.indexOf(line) === -1) ch.urls.push(line);
        info = null;
      }
    }
    return list;
  }

  function pickPopular(list) {
    var picked = [];
    POPULAR.forEach(function (want, rank) {
      for (var i = 0; i < list.length; i++) {
        var ch = list[i];
        var hit = want.keys.some(function (k) { return ch.match.indexOf(k) !== -1; });
        if (hit && picked.indexOf(ch) === -1) {
          ch.name = want.name;
          ch.rank = rank;
          picked.push(ch);
          return;
        }
      }
    });
    return picked;
  }

  function sortChannels(list) {
    return list.slice().sort(function (a, b) {
      var fa = favs.indexOf(a.key), fb = favs.indexOf(b.key);
      if (fa !== -1 || fb !== -1) {
        if (fa === -1) return 1;
        if (fb === -1) return -1;
        return fa - fb;
      }
      return a.rank - b.rank;
    });
  }

  // ---------- Liste yukleme ----------
  function load() {
    var cached = store.get('playlist', null);
    if (cached) useText(cached, true);

    var xhr = new XMLHttpRequest();
    xhr.open('GET', PLAYLIST_URL);
    xhr.timeout = 15000;
    xhr.onload = function () {
      if (xhr.status === 200 && xhr.responseText.indexOf('#EXTM3U') === 0) {
        store.set('playlist', xhr.responseText);
        useText(xhr.responseText, false);
      } else if (!cached) {
        $('sub').textContent = 'Kanal listesi alınamadı (' + xhr.status + ').';
      }
    };
    xhr.onerror = xhr.ontimeout = function () {
      if (!cached) $('sub').textContent = 'Kanal listesi alınamadı. İnternet bağlantısını kontrol et.';
    };
    xhr.send();
  }

  function useText(text, fromCache) {
    var currentKey = channels[focus] && channels[focus].key;
    channels = sortChannels(pickPopular(parseM3U(text)));
    if (currentKey) {
      for (var i = 0; i < channels.length; i++) if (channels[i].key === currentKey) { focus = i; break; }
    }
    if (focus >= channels.length) focus = 0;
    $('sub').textContent = 'Popüler ' + channels.length + ' kanal' + (fromCache ? ' · güncelleniyor…' : '');
    render();
  }

  // ---------- Cizim ----------
  function logoNode(ch) {
    var box = document.createElement('div');
    box.className = 'logo';
    var initial = document.createElement('div');
    initial.className = 'initial';
    initial.textContent = (ch.name || '?').charAt(0).toUpperCase();
    if (ch.logo) {
      var img = document.createElement('img');
      img.alt = '';
      img.src = ch.logo;
      img.onerror = function () { box.replaceChild(initial, img); };
      box.appendChild(img);
    } else {
      box.appendChild(initial);
    }
    return box;
  }

  function render() {
    grid.innerHTML = '';
    for (var i = 0; i < channels.length; i++) {
      var ch = channels[i];
      var tile = document.createElement('div');
      tile.className = 'tile' + (i === focus ? ' focused' : '');
      tile.appendChild(logoNode(ch));
      var name = document.createElement('div');
      name.className = 'name';
      name.textContent = ch.name;
      tile.appendChild(name);
      if (favs.indexOf(ch.key) !== -1) {
        var dot = document.createElement('div');
        dot.className = 'fav';
        tile.appendChild(dot);
      }
      grid.appendChild(tile);
    }
    scrollToFocus();
  }

  function scrollToFocus() {
    var row = Math.floor(focus / COLS);
    var top = Math.max(0, row - (VISIBLE_ROWS - 1));
    grid.style.transform = 'translateY(' + (-top * ROW_H) + 'px)';
  }

  function moveFocus(delta) {
    var next = focus + delta;
    if (next < 0 || next >= channels.length) {
      if (delta === COLS && channels.length) next = channels.length - 1; // son satira in
      else return;
    }
    if (next === focus) return;
    var tiles = grid.children;
    if (tiles[focus]) tiles[focus].className = tiles[focus].className.replace(' focused', '');
    focus = next;
    if (tiles[focus]) tiles[focus].className += ' focused';
    scrollToFocus();
  }

  function toggleFav() {
    var ch = channels[focus];
    if (!ch) return;
    var i = favs.indexOf(ch.key);
    if (i === -1) { favs.push(ch.key); toast(ch.name + ' favorilere eklendi'); }
    else { favs.splice(i, 1); toast(ch.name + ' favorilerden çıkarıldı'); }
    store.set('favs', favs);
    var key = ch.key;
    channels = sortChannels(channels);
    for (var j = 0; j < channels.length; j++) if (channels[j].key === key) { focus = j; break; }
    render();
  }

  // ---------- Oynatici ----------
  function showOsd(state) {
    var ch = channels[playing];
    if (!ch) return;
    $('osdName').textContent = ch.name;
    $('osdState').textContent = state;
    var logo = $('osdLogo');
    logo.style.display = ch.logo ? '' : 'none';
    if (ch.logo) logo.src = ch.logo;
    var osd = $('osd');
    osd.className = '';
    clearTimeout(osdTimer);
    osdTimer = setTimeout(function () { osd.className = 'hide'; }, 4000);
  }

  function armStall() {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(function () { failStream('zaman aşımı'); }, STALL_MS);
  }

  function play(index) {
    if (index < 0 || index >= channels.length) return;
    playing = index;
    streamIndex = 0;
    $('player').hidden = false;
    startStream();
  }

  function startStream() {
    var ch = channels[playing];
    showOsd('Bağlanıyor…' + (ch.urls.length > 1 ? ' (' + (streamIndex + 1) + '/' + ch.urls.length + ')' : ''));
    video.src = ch.urls[streamIndex];
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
    armStall();
  }

  function failStream(reason) {
    clearTimeout(stallTimer);
    var ch = channels[playing];
    if (!ch) return;
    if (streamIndex + 1 < ch.urls.length) {
      streamIndex++;
      startStream();
      return;
    }
    toast(ch.name + ' şu an açılmıyor' + (ch.geo ? ' (bölge kısıtlı)' : '') + '.');
    stop();
  }

  function stop() {
    clearTimeout(stallTimer);
    video.pause();
    video.removeAttribute('src');
    try { video.load(); } catch (e) {}
    $('player').hidden = true;
    if (playing >= 0) {
      var tiles = grid.children;
      if (tiles[focus]) tiles[focus].className = tiles[focus].className.replace(' focused', '');
      focus = playing;
      if (tiles[focus]) tiles[focus].className += ' focused';
      scrollToFocus();
    }
    playing = -1;
  }

  function zap(delta) {
    if (!channels.length) return;
    var next = (playing + delta + channels.length) % channels.length;
    clearTimeout(stallTimer);
    play(next);
  }

  video.addEventListener('playing', function () {
    clearTimeout(stallTimer);
    if (playing >= 0) showOsd('Canlı');
  });
  video.addEventListener('waiting', armStall);
  video.addEventListener('error', function () { failStream('hata'); });

  // ---------- Tuslar ----------
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    var inPlayer = playing >= 0;

    if (k === KEY.BACK || k === KEY.ESC || k === KEY.BACKSPACE) {
      e.preventDefault();
      if (inPlayer) stop();
      else { try { tizen.application.getCurrentApplication().exit(); } catch (err) {} }
      return;
    }

    if (inPlayer) {
      if (k === KEY.CH_UP || k === KEY.UP || k === KEY.PAGE_UP) zap(-1);
      else if (k === KEY.CH_DOWN || k === KEY.DOWN || k === KEY.PAGE_DOWN) zap(1);
      else if (k === KEY.ENTER || k === KEY.LEFT || k === KEY.RIGHT) showOsd(video.paused ? 'Bağlanıyor…' : 'Canlı');
      e.preventDefault();
      return;
    }

    switch (k) {
      case KEY.LEFT: moveFocus(-1); break;
      case KEY.RIGHT: moveFocus(1); break;
      case KEY.UP: moveFocus(-COLS); break;
      case KEY.DOWN: moveFocus(COLS); break;
      case KEY.CH_UP: case KEY.PAGE_UP: moveFocus(-COLS * VISIBLE_ROWS); break;
      case KEY.CH_DOWN: case KEY.PAGE_DOWN: moveFocus(COLS * VISIBLE_ROWS); break;
      case KEY.ENTER: play(focus); break;
      case KEY.YELLOW: toggleFav(); break;
      default: return;
    }
    e.preventDefault();
  });

  // Uygulama arka plana gidince yayini durdur.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && playing >= 0) stop();
  });

  // Test icin disari ac (tarayicida onizleme).
  window.__tv = { parseM3U: parseM3U, pickPopular: pickPopular, norm: norm };

  load();
})();
