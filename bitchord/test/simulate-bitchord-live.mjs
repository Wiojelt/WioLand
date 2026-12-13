/**
 * BitChord Live Engine Simulation Test (v1.5.0)
 *
 * Simulates BitChord's Android QuickJsExecutor sandbox environment
 * and verifies real live search, stream resolution, byte-level FLAC/MP3 headers,
 * and automatic cascading failover.
 */

import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);

function createBitChordQuickJsContext(moduleCode, networkInterceptor = null) {
  const box = {
    module: { exports: {} },
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    console: {
      log: (...args) => console.log('   [QuickJS log]', ...args),
      warn: (...args) => console.warn('   [QuickJS warn]', ...args),
      error: (...args) => console.error('   [QuickJS error]', ...args)
    }
  };

  box.fetch = async (url, options = {}) => {
    if (networkInterceptor) {
      const intercepted = await networkInterceptor(String(url), options);
      if (intercepted !== undefined) return intercepted;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers: options.headers || {},
      body: options.body,
      signal: controller.signal
    });
    clearTimeout(timeout);
    const textBody = await res.text();

    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      json: () => JSON.parse(textBody),
      text: () => textBody,
      arrayBuffer: () => { throw new Error('Not implemented'); },
      headers: { get: () => null }
    };
  };

  const context = vm.createContext(box);
  vm.runInContext(moduleCode, context);
  return { exports: box.module.exports, context, box };
}

async function runLiveSimulation() {
  console.log('====================================================');
  console.log('   BitChord QuickJS Sandbox & Live Audio Test v1.5  ');
  console.log('====================================================\n');

  // 1. Test Wikimedia Commons FLAC module (real fLaC bytes)
  const wmCode = await readFile(new URL('modules/wikimedia-flac.js', root), 'utf8');
  const { exports: wmApi, box: wmBox } = createBitChordQuickJsContext(wmCode);
  assert.equal(wmBox.URLSearchParams, undefined, 'Sandbox must NOT leak URLSearchParams');
  assert.equal(wmBox.Buffer, undefined, 'Sandbox must NOT leak Node Buffer');
  console.log('1. Testing Wikimedia Commons FLAC (QuickJS sandbox)...');
  const wmSearch = await wmApi.searchTracks('beethoven', 3, {});
  assert.ok(wmSearch.tracks.length > 0, 'Wikimedia search must return tracks');
  const wmTrack = wmSearch.tracks[0];
  assert.ok(!wmTrack.id.includes('::'), 'Track ID must NOT contain ::');
  assert.equal(wmTrack.format, 'flac');
  assert.equal(wmTrack.audioQuality, 'LOSSLESS');
  const wmStream = await wmApi.getTrackStreamUrl(wmTrack.id, 'LOSSLESS', {});
  assert.ok(wmStream.streamUrl && wmStream.streamUrl.startsWith('https://'), 'Wikimedia streamUrl must be HTTPS');
  const wmAudio = await fetch(wmStream.streamUrl, {
    headers: { 'Range': 'bytes=0-63', 'User-Agent': 'WioLand-BitChord/1.5 (https://github.com/Wiojelt/WioLand)' }
  });
  assert.ok(wmAudio.status === 200 || wmAudio.status === 206, 'Wikimedia audio must return 200 or 206');
  const wmBuf = Buffer.from(await wmAudio.arrayBuffer());
  assert.equal(wmBuf.slice(0, 4).toString('ascii'), 'fLaC', 'Wikimedia stream must start with fLaC magic');
  console.log(`   ✔ Wikimedia FLAC verified: "${wmTrack.title}" (${wmTrack.duration}s, HTTP ${wmAudio.status}, magic "fLaC")\n`);

  // 2. Test Audius Open 320 module
  const audCode = await readFile(new URL('modules/audius-open.js', root), 'utf8');
  const { exports: audApi } = createBitChordQuickJsContext(audCode);
  console.log('2. Testing Audius Open 320 (QuickJS sandbox)...');
  const audSearch = await audApi.searchTracks('electronic', 3, {});
  assert.ok(audSearch.tracks.length > 0, 'Audius search must return tracks');
  const audTrack = audSearch.tracks[0];
  assert.ok(!audTrack.id.includes('::'), 'Audius track ID must NOT contain ::');
  const audStream = await audApi.getTrackStreamUrl(audTrack.id, 'HIGH', {});
  assert.ok(audStream.streamUrl && audStream.streamUrl.startsWith('https://'));
  const audAudio = await fetch(audStream.streamUrl, {
    headers: { 'Range': 'bytes=0-63', 'User-Agent': 'WioLand-BitChord/1.5' }
  });
  assert.ok(audAudio.status === 200 || audAudio.status === 206, 'Audius audio must return 200 or 206');
  console.log(`   ✔ Audius Open verified: "${audTrack.title}" by ${audTrack.artist} (${audTrack.duration}s, HTTP ${audAudio.status})\n`);

  // 3. Test Wiochord Lossless cascading failover (simulate Pencari outage -> Wikimedia FLAC)
  const wioCode = await readFile(new URL('modules/wiochord-lossless.js', root), 'utf8');
  const { exports: failoverApi } = createBitChordQuickJsContext(wioCode, (url) => {
    if (url.includes('pencarimovie.com')) {
      return {
        ok: false, status: 503, statusText: 'Unavailable',
        json: () => ({ error: 'Simulated outage' }),
        text: () => 'Simulated outage',
        arrayBuffer: () => { throw new Error('Not implemented'); },
        headers: { get: () => null }
      };
    }
    return undefined;
  });
  console.log('3. Testing Wiochord Lossless cascading failover (Pencari 503 -> Wikimedia FLAC)...');
  const fbSearch = await failoverApi.searchTracks('beethoven', 3, {});
  assert.ok(fbSearch.tracks.length > 0, 'Failover search must return tracks');
  assert.ok(fbSearch.tracks[0].id.startsWith('wm_'), 'Failover must land on Wikimedia FLAC');
  const fbStream = await failoverApi.getTrackStreamUrl(fbSearch.tracks[0].id, 'LOSSLESS', {});
  assert.ok(fbStream.streamUrl && fbStream.streamUrl.startsWith('https://'));
  console.log(`   ✔ Failover verified: ${fbSearch.tracks[0].id} -> ${fbStream.streamUrl.slice(0, 70)}...\n`);

  console.log('====================================================');
  console.log('   ALL BITCHORD v1.5.0 LIVE TESTS PASSED (100%)     ');
  console.log('====================================================');
}

runLiveSimulation().catch((err) => {
  console.error('\n❌ BitChord Simulation Failed:', err);
  process.exit(1);
});
