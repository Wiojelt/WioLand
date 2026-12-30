(function () {
'use strict';
var config = {"id":"wiochord-lossless","name":"⚡ Wiochord Lossless ⚡","type":"wiochord-lossless","url":"https://stream.pencarimovie.com/66ff097863dedb7ccd8401d5ffe616f3/music","speed":"⚡ Otomatik Failover (Pencari + KHInsider + Musopen 24-bit + Wikimedia + Archive + Audius + HearThis)","latency":"~600ms"};
function setting(context, key, fallback) {
  var value = context && context.settings && context.settings[key];
  if (value && typeof value === 'object') value = value.value;
  return value == null || value === '' ? fallback : value;
}

function query(path, values) {
  var pairs = [];
  Object.keys(values).forEach(function (key) {
    if (values[key] != null) pairs.push(encodeURIComponent(key) + '=' + encodeURIComponent(values[key]));
  });
  return path + (path.indexOf('?') < 0 ? '?' : '&') + pairs.join('&');
}

var UA = 'WioLand-BitChord/1.5 (https://github.com/Wiojelt/WioLand)';
var PENCARI_BASE = 'https://stream.pencarimovie.com/66ff097863dedb7ccd8401d5ffe616f3/music';
var KHI_BASE = 'https://khinsider.squid.wtf';
var AUDIUS_BASE = 'https://api.audius.co/v1';
var RADIOBROWSER_BASE = 'https://de1.api.radio-browser.info/json/stations/search';
var HEARTHIS_BASE = 'https://api-v2.hearthis.at';
var MUSOPEN_ITEM = 'musopen-dvd-in-lossless-flac-format';
var musopenCache = null;

async function json(url, headers, timeoutMs) {
  var h = { 'Accept': 'application/json', 'User-Agent': UA };
  if (headers) for (var k in headers) h[k] = headers[k];
  var opts = { headers: h };
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) {
    opts.signal = AbortSignal.timeout(timeoutMs || 8000);
  }
  var response = await fetch(url, opts);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return await response.json();
}

function sleep(ms) {
  return new Promise(function (resolve) {
    if (typeof setTimeout === 'function') setTimeout(resolve, ms);
    else resolve();
  });
}

function parsePencariTrack(t) {
  var dur = Number(t.duration) || 0;
  if (dur > 10000) dur = Math.round(dur / 1000);
  return {
    id: 'pm_' + encodeURIComponent(String(t.id)),
    title: String(t.title || ''),
    artist: String(t.artist || ''),
    album: String(t.album || ''),
    albumCover: t.artworkURL || null,
    duration: Math.max(0, Math.round(dur)),
    audioQuality: String(t.audioQuality || 'LOSSLESS'),
    format: String(t.format || 'flac')
  };
}

function parseWikimediaPage(p) {
  var info = p && p.imageinfo && p.imageinfo[0];
  if (!info || !info.url) return null;
  var cleanName = String(p.title || '')
    .replace(/^File:/i, '')
    .replace(/\.flac$/i, '')
    .replace(/_/g, ' ')
    .trim();
  var artist = 'Wikimedia Commons';
  var title = cleanName;
  var dashIdx = cleanName.indexOf(' - ');
  if (dashIdx > 0) {
    artist = cleanName.slice(0, dashIdx).trim();
    title = cleanName.slice(dashIdx + 3).trim();
  }
  var dur = Math.max(0, Math.round(Number(info.duration) || 0));
  return {
    id: 'wm_' + encodeURIComponent(String(p.pageid)),
    title: title || cleanName,
    artist: artist,
    album: 'Wikimedia Commons FLAC',
    albumCover: null,
    duration: dur,
    audioQuality: 'LOSSLESS',
    format: 'flac'
  };
}

function parseArchiveTrack(doc, flacFile) {
  var dur = 0;
  if (flacFile && flacFile.length) {
    dur = Math.round(parseFloat(flacFile.length) || 0);
  }
  var id = 'ia_' + encodeURIComponent(doc.identifier) + (flacFile ? '___' + encodeURIComponent(flacFile.name) : '');
  return {
    id: id,
    title: String((flacFile && flacFile.title) || doc.title || ''),
    artist: String(doc.creator || doc.artist || ''),
    album: String(doc.title || ''),
    albumCover: 'https://archive.org/services/img/' + encodeURIComponent(doc.identifier),
    duration: dur,
    audioQuality: 'LOSSLESS',
    format: 'flac'
  };
}

function parseAudiusTrack(t) {
  var artwork = (t.artwork && (t.artwork['480x480'] || t.artwork['150x150'] || t.artwork['1000x1000'])) || null;
  var dur = Math.max(0, Math.round(Number(t.duration) || 0));
  return {
    id: 'aud_' + encodeURIComponent(String(t.id)),
    title: String(t.title || ''),
    artist: String((t.user && t.user.name) || ''),
    album: String(t.genre || ''),
    albumCover: artwork,
    duration: dur,
    audioQuality: 'HIGH',
    format: 'mp3'
  };
}

async function fetchPencari(text, limit) {
  try {
    var searchLimit = Math.max(1, Math.min(30, limit || 15));
    var res = await json(query(PENCARI_BASE + '/search', { q: text }), null, 7000);
    var rows = res.tracks || [];
    if (Array.isArray(rows) && rows.length > 0) {
      return rows.filter(function (t) {
        return t && t.id && t.title;
      }).slice(0, searchLimit).map(parsePencariTrack);
    }
  } catch (_) {}
  return [];
}

function parseDurationText(str) {
  if (!str) return 0;
  var parts = String(str).split(':');
  if (parts.length === 2) return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
  if (parts.length === 3) return (Number(parts[0]) || 0) * 3600 + (Number(parts[1]) || 0) * 60 + (Number(parts[2]) || 0);
  return Math.max(0, Math.round(Number(str) || 0));
}

async function fetchKhinsider(text, limit) {
  try {
    var searchLimit = Math.max(1, Math.min(20, limit || 10));
    var sRes = await json(query(KHI_BASE + '/api/search', { q: text }), null, 7000);
    var items = (sRes && sRes.items) || [];
    if (!Array.isArray(items) || items.length === 0) return [];
    var tracks = [];
    for (var i = 0; i < Math.min(2, items.length) && tracks.length < searchLimit; i++) {
      var albumUrl = items[i].url || ('https://downloads.khinsider.com' + items[i].id);
      try {
        var alb = await json(query(KHI_BASE + '/api/album', { url: albumUrl }), null, 7000);
        var hasFlac = Array.isArray(alb.availableFormats) && alb.availableFormats.some(function (f) {
          return String(f).toUpperCase() === 'FLAC';
        });
        var rows = (alb && alb.tracks) || [];
        var artist = alb.primaryArtist || alb.albumArtist || (Array.isArray(alb.composers) && alb.composers.join(', ')) || items[i].title || 'KHInsider';
        var cover = alb.coverUrl || items[i].icon || null;
        for (var j = 0; j < rows.length && tracks.length < searchLimit; j++) {
          var r = rows[j];
          if (!r || !r.url || !r.title) continue;
          tracks.push({
            id: 'khi_' + encodeURIComponent(String(r.url)),
            title: String(r.title),
            artist: String(artist),
            album: String(alb.name || items[i].title || ''),
            albumCover: cover,
            duration: parseDurationText(r.duration),
            audioQuality: hasFlac ? 'LOSSLESS' : 'HIGH',
            format: hasFlac ? 'flac' : 'mp3'
          });
        }
      } catch (_) {}
    }
    return tracks;
  } catch (_) {}
  return [];
}

async function fetchMusopen(text, limit) {
  try {
    var searchLimit = Math.max(1, Math.min(20, limit || 10));
    if (!musopenCache) {
      var mRes = await json('https://archive.org/metadata/' + MUSOPEN_ITEM, null, 8000);
      var files = (mRes && mRes.files) || [];
      musopenCache = files.filter(function (f) {
        return f && f.name && /\.flac$/i.test(f.name);
      });
    }
    var terms = String(text || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var matched = musopenCache.filter(function (f) {
      var hay = String(f.name + ' ' + (f.title || '') + ' ' + (f.creator || '')).toLowerCase();
      return terms.every(function (w) { return hay.indexOf(w) >= 0; });
    });
    if (matched.length === 0) {
      matched = musopenCache.filter(function (f) {
        var hay = String(f.name + ' ' + (f.title || '') + ' ' + (f.creator || '')).toLowerCase();
        return terms.some(function (w) { return w.length > 2 && hay.indexOf(w) >= 0; });
      });
    }
    return matched.slice(0, searchLimit).map(function (f) {
      var parts = String(f.name).split('/');
      var fileBase = parts[parts.length - 1].replace(/\.flac$/i, '');
      var folder = parts.length > 1 ? parts[0] : 'Musopen Symphony';
      var artist = f.creator || (folder.indexOf(' - ') > 0 ? folder.split(' - ')[0].trim() : 'Musopen Symphony');
      var dur = Math.max(0, Math.round(parseFloat(f.length) || 0));
      return {
        id: 'mus_' + encodeURIComponent(String(f.name)),
        title: String(f.title || fileBase),
        artist: String(artist),
        album: String(folder),
        albumCover: 'https://archive.org/services/img/' + MUSOPEN_ITEM,
        duration: dur,
        audioQuality: 'LOSSLESS',
        format: 'flac'
      };
    });
  } catch (_) {}
  return [];
}

async function fetchWikimedia(text, limit) {
  try {
    var searchLimit = Math.max(1, Math.min(15, limit || 10));
    var wUrl = query('https://commons.wikimedia.org/w/api.php', {
      action: 'query',
      generator: 'search',
      gsrsearch: 'filetype:audio flac ' + text,
      gsrnamespace: 6,
      prop: 'imageinfo',
      iiprop: 'url|size|mime',
      format: 'json',
      gsrlimit: searchLimit
    });
    var res = await json(wUrl, null, 7000);
    var pages = (res && res.query && res.query.pages) || {};
    var tracks = [];
    Object.keys(pages).forEach(function (k) {
      var parsed = parseWikimediaPage(pages[k]);
      if (parsed) tracks.push(parsed);
    });
    return tracks.slice(0, searchLimit);
  } catch (_) {}
  return [];
}

async function fetchArchive(text, limit) {
  try {
    var searchLimit = Math.max(1, Math.min(10, limit || 5));
    var sUrl = 'https://archive.org/advancedsearch.php?q=mediatype:(audio)+AND+format:(Flac)+AND+' +
      encodeURIComponent('(' + text + ')') + '&fl[]=identifier,title,creator,year&rows=' + searchLimit + '&output=json';
    var res = await json(sUrl, null, 7000);
    var docs = (res.response && res.response.docs) || [];
    var tracks = [];
    for (var i = 0; i < docs.length; i++) {
      tracks.push(parseArchiveTrack(docs[i], null));
    }
    return tracks;
  } catch (_) {}
  return [];
}

async function fetchRadioBrowser(text, limit) {
  try {
    var searchLimit = Math.max(1, Math.min(20, limit || 10));
    var params = { codec: 'FLAC', limit: searchLimit, order: 'votes', reverse: 'true', hidebroken: 'true' };
    if (text && String(text).trim()) params.name = String(text).trim();
    var rows = await json(query(RADIOBROWSER_BASE, params), null, 7000);
    if (!Array.isArray(rows) || rows.length === 0) {
      rows = await json(query(RADIOBROWSER_BASE, { codec: 'FLAC', limit: searchLimit, order: 'votes', reverse: 'true', hidebroken: 'true' }), null, 7000);
    }
    if (!Array.isArray(rows)) return [];
    return rows.filter(function (s) {
      return s && s.url_resolved && /^https:\/\//.test(s.url_resolved) && s.name;
    }).slice(0, searchLimit).map(function (s) {
      return {
        id: 'rb_' + encodeURIComponent(String(s.url_resolved)),
        title: String(s.name).trim(),
        artist: String(s.country || s.tags || 'FLAC Radio').trim(),
        album: 'Radio-Browser FLAC',
        albumCover: (s.favicon && /^https:\/\//.test(s.favicon)) ? s.favicon : null,
        duration: 0,
        audioQuality: 'LOSSLESS',
        format: 'flac'
      };
    });
  } catch (_) {}
  return [];
}

async function fetchHearThis(text, limit) {
  try {
    var searchLimit = Math.max(1, Math.min(20, limit || 10));
    var rows = await json(query(HEARTHIS_BASE + '/search/', { t: text, count: searchLimit }), null, 7000);
    if (!Array.isArray(rows)) return [];
    return rows.filter(function (t) {
      return t && t.stream_url && /^https:\/\//.test(t.stream_url) && t.title;
    }).slice(0, searchLimit).map(function (t) {
      return {
        id: 'ht_' + encodeURIComponent(String(t.stream_url)),
        title: String(t.title || ''),
        artist: String((t.user && t.user.username) || 'HearThis.at'),
        album: String(t.genre || 'HearThis.at'),
        albumCover: t.artwork_url || t.thumb || null,
        duration: Math.max(0, Math.round(Number(t.duration) || 0)),
        audioQuality: 'HIGH',
        format: 'mp3'
      };
    });
  } catch (_) {}
  return [];
}

async function fetchAudius(text, limit) {
  try {
    var searchLimit = Math.max(1, Math.min(20, limit || 10));
    var aUrl = query(AUDIUS_BASE + '/tracks/search', { query: text, app_name: 'Wiochord' });
    var res = await json(aUrl, null, 7000);
    var rows = (res && res.data) || [];
    if (Array.isArray(rows) && rows.length > 0) {
      return rows.filter(function (t) {
        return t && t.id && t.title && t.is_streamable !== false;
      }).slice(0, searchLimit).map(parseAudiusTrack);
    }
  } catch (_) {}
  return [];
}

async function searchTracks(text, limit, context) {
  var searchLimit = Math.max(1, Math.min(30, limit || 15));
  try {
    if (config.type === 'wiochord-lossless') {
      // 1. Primary: PencariMusic Hi-Res 24-bit FLAC
      var pTracks = await fetchPencari(text, searchLimit);
      if (pTracks && pTracks.length > 0) {
        return { tracks: pTracks, total: pTracks.length };
      }

      // 2. Secondary: KHInsider OST FLAC
      var kTracks = await fetchKhinsider(text, searchLimit);
      if (kTracks && kTracks.length > 0) {
        return { tracks: kTracks, total: kTracks.length };
      }

      // 2b. Musopen 24-bit Studio Master FLAC
      var musTracks = await fetchMusopen(text, searchLimit);
      if (musTracks && musTracks.length > 0) {
        return { tracks: musTracks, total: musTracks.length };
      }

      // 3. Tertiary: Wikimedia Commons FLAC
      var wTracks = await fetchWikimedia(text, searchLimit);
      if (wTracks && wTracks.length > 0) {
        return { tracks: wTracks, total: wTracks.length };
      }

      // 4. Internet Archive FLAC
      var iaTracks = await fetchArchive(text, searchLimit);
      if (iaTracks && iaTracks.length > 0) {
        return { tracks: iaTracks, total: iaTracks.length };
      }

      // 5. Open 320kbps fallback: Audius -> HearThis.at
      var audTracks = await fetchAudius(text, searchLimit);
      if (audTracks && audTracks.length > 0) {
        return { tracks: audTracks, total: audTracks.length };
      }
      var htTracks = await fetchHearThis(text, searchLimit);
      return { tracks: htTracks, total: htTracks.length };
    } else if (config.type === 'pencarimusic') {
      var pTracks = await fetchPencari(text, searchLimit);
      return { tracks: pTracks, total: pTracks.length };
    } else if (config.type === 'khinsider') {
      var kTracks = await fetchKhinsider(text, searchLimit);
      return { tracks: kTracks, total: kTracks.length };
    } else if (config.type === 'musopen') {
      var musTracks = await fetchMusopen(text, searchLimit);
      return { tracks: musTracks, total: musTracks.length };
    } else if (config.type === 'wikimedia') {
      var wTracks = await fetchWikimedia(text, searchLimit);
      return { tracks: wTracks, total: wTracks.length };
    } else if (config.type === 'radiobrowser') {
      var rbTracks = await fetchRadioBrowser(text, searchLimit);
      return { tracks: rbTracks, total: rbTracks.length };
    } else if (config.type === 'archive') {
      var iaTracks = await fetchArchive(text, searchLimit);
      return { tracks: iaTracks, total: iaTracks.length };
    } else if (config.type === 'audius') {
      var audTracks = await fetchAudius(text, searchLimit);
      return { tracks: audTracks, total: audTracks.length };
    } else if (config.type === 'hearthis') {
      var htTracks = await fetchHearThis(text, searchLimit);
      return { tracks: htTracks, total: htTracks.length };
    }
    return { tracks: [], total: 0 };
  } catch (_) {
    return { tracks: [], total: 0 };
  }
}

async function resolvePencariStream(cleanPmId, originalId) {
  var url = PENCARI_BASE + '/stream/' + encodeURIComponent(cleanPmId);
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      var pmRes = await json(url, null, 8000);
      if (pmRes && pmRes.url) {
        var meta = {
          id: String(originalId),
          audioQuality: String(pmRes.audioQuality || 'LOSSLESS'),
          mimeType: (pmRes.mimeType === 'audio/x-flac' ? 'audio/flac' : pmRes.mimeType) || 'audio/flac',
          bitDepth: Number(pmRes.bitDepth) || 24,
          sampleRate: Number(pmRes.sampleRate) || 96000,
          audioModes: ['STEREO']
        };
        if (Number(pmRes.bitrate) > 0) meta.bitrate = Math.round(Number(pmRes.bitrate));
        return { streamUrl: pmRes.url, track: meta };
      }
    } catch (_) {}
    if (attempt === 0) await sleep(1200);
  }
  return { streamUrl: null };
}

async function resolveKhinsiderStream(trackUrl, originalId) {
  var res = await json(query(KHI_BASE + '/api/resolve', { url: trackUrl }), null, 8000);
  var flacUrl = res && (res.flac || (res.directUrl && /\.flac(\?|$)/i.test(res.directUrl) ? res.directUrl : null));
  if (flacUrl) {
    return {
      streamUrl: flacUrl,
      track: {
        id: String(originalId),
        audioQuality: 'LOSSLESS',
        mimeType: 'audio/flac',
        bitDepth: 16,
        sampleRate: 44100,
        audioModes: ['STEREO']
      }
    };
  }
  var mp3Url = res && (res.mp3 || res.directUrl);
  if (mp3Url) {
    return {
      streamUrl: mp3Url,
      track: {
        id: String(originalId),
        audioQuality: 'HIGH',
        mimeType: 'audio/mpeg',
        bitrate: 320,
        audioModes: ['STEREO']
      }
    };
  }
  return { streamUrl: null };
}

async function resolveWikimediaStream(pageId, originalId) {
  var wUrl = query('https://commons.wikimedia.org/w/api.php', {
    action: 'query',
    pageids: pageId,
    prop: 'imageinfo',
    iiprop: 'url|size|mime',
    format: 'json'
  });
  var res = await json(wUrl, null, 8000);
  var page = res && res.query && res.query.pages && res.query.pages[String(pageId)];
  var info = page && page.imageinfo && page.imageinfo[0];
  if (info && info.url) {
    return {
      streamUrl: info.url,
      track: {
        id: String(originalId),
        audioQuality: 'LOSSLESS',
        mimeType: 'audio/flac',
        bitDepth: 16,
        sampleRate: 44100,
        audioModes: ['STEREO']
      }
    };
  }
  return { streamUrl: null };
}

async function resolveArchiveStream(clean, originalId) {
  var sep = clean.indexOf('___') >= 0 ? '___' : '::';
  var parts = clean.split(sep);
  var iaId = parts[0];
  var fileName = parts[1];
  if (!fileName) {
    var mRes = await json('https://archive.org/metadata/' + encodeURIComponent(iaId), null, 8000);
    var files = (mRes && mRes.files) || [];
    var flac = files.find(function (f) {
      return (f.format === 'Flac' || (f.name && f.name.toLowerCase().endsWith('.flac')));
    });
    if (flac) fileName = flac.name;
  }
  if (fileName) {
    return {
      streamUrl: 'https://archive.org/download/' + encodeURIComponent(iaId) + '/' + encodeURIComponent(fileName),
      track: {
        id: String(originalId),
        audioQuality: 'LOSSLESS',
        mimeType: 'audio/flac',
        bitDepth: 16,
        sampleRate: 44100,
        audioModes: ['STEREO']
      }
    };
  }
  return { streamUrl: null };
}

async function getTrackStreamUrl(id, quality, context) {
  try {
    var rawId = decodeURIComponent(String(id));
    if (rawId.indexOf('pm_') === 0 || rawId.indexOf('pm::') === 0) {
      return await resolvePencariStream(rawId.replace(/^(pm_|pm::)/, ''), id);
    }
    if (rawId.indexOf('khi_') === 0) {
      return await resolveKhinsiderStream(rawId.replace(/^khi_/, ''), id);
    }
    if (rawId.indexOf('mus_') === 0) {
      var musFile = rawId.replace(/^mus_/, '');
      var encodedPath = musFile.split('/').map(encodeURIComponent).join('/');
      return {
        streamUrl: 'https://archive.org/download/' + MUSOPEN_ITEM + '/' + encodedPath,
        track: {
          id: String(id),
          audioQuality: 'LOSSLESS',
          mimeType: 'audio/flac',
          bitDepth: 24,
          sampleRate: 48000,
          audioModes: ['STEREO']
        }
      };
    }
    if (rawId.indexOf('wm_') === 0) {
      return await resolveWikimediaStream(rawId.replace(/^wm_/, ''), id);
    }
    if (rawId.indexOf('ia_') === 0 || rawId.indexOf('ia::') === 0) {
      return await resolveArchiveStream(rawId.replace(/^(ia_|ia::)/, ''), id);
    }
    if (rawId.indexOf('rb_') === 0) {
      return {
        streamUrl: rawId.replace(/^rb_/, ''),
        track: {
          id: String(id),
          audioQuality: 'LOSSLESS',
          mimeType: 'audio/flac',
          bitDepth: 16,
          sampleRate: 44100,
          audioModes: ['STEREO']
        }
      };
    }
    if (rawId.indexOf('ht_') === 0) {
      return {
        streamUrl: rawId.replace(/^ht_/, ''),
        track: {
          id: String(id),
          audioQuality: 'HIGH',
          mimeType: 'audio/mpeg',
          bitrate: 320,
          audioModes: ['STEREO']
        }
      };
    }
    if (rawId.indexOf('aud_') === 0) {
      var audId = rawId.replace(/^aud_/, '');
      return {
        streamUrl: AUDIUS_BASE + '/tracks/' + encodeURIComponent(audId) + '/stream?app_name=Wiochord',
        track: {
          id: String(id),
          audioQuality: 'HIGH',
          mimeType: 'audio/mpeg',
          bitrate: 320,
          audioModes: ['STEREO']
        }
      };
    }
    return { streamUrl: null };
  } catch (_) {
    return { streamUrl: null };
  }
}

module.exports = {
  searchTracks: searchTracks,
  getTrackStreamUrl: getTrackStreamUrl
};

})();
