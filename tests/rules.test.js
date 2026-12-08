// DisnOff rule tests (ported from the standalone 0.1.0 suite). Run: node tests/rules.test.js
'use strict';
const assert = require('assert');
const path = require('path');
const { load } = require('../core/test/harness');

const ROOT = path.join(__dirname, '..');

(async function () {
  const t = load(ROOT, {
    hostname: 'cd-dmgz.bamgrid.com',
    responses: [
      { match: /vast/, body: '<?xml version="1.0"?><VAST version="3.0"><Ad id="1"><InLine/></Ad></VAST>', type: 'application/xml' },
      { match: /bamgrid\.com/, body: { playback: {
        insertion: { points: [{ id: 'ad_cue_1', type: 'preroll' }], ranges: [{ id: 'range_1', start: 0, end: 15 }] },
        pauseData: { image: 'ad.jpg' } } } }
    ]
  });
  const api = t.api, I = api.internal;
  assert(api && api.disnoff, 'debug handle');
  assert.deepStrictEqual(t.svc.target.appIds, ['com.disney.disneyplus-prod', 'com.disney.disneyplus', 'disneyplus']);
  assert(t.src.indexOf('DisnOff user script') > 0 && t.src.indexOf('__DISNOFF__') > 0, 'marker + global');

  // Pre-roll / mid-roll insertion stripping (Morphe parity)
  const playback = { scenario: 'playback', stream: {
    insertion: { points: [{ id: 'preroll_1', timestamp: 0 }, { id: 'midroll_1', timestamp: 300 }],
      ranges: [{ id: 'r1', start: 0, duration: 15 }, { id: 'r2', start: 300, duration: 30 }] },
    adBreaks: [{ id: 'ab1', start: 600 }], interstitials: [{ id: 'in1' }], cuePoints: [0, 300, 600],
    sources: [{ complete: { url: 'https://vod.bamgrid.com/x.m3u8' } }] } };
  const sp = JSON.parse(I.transformText('https://playback.edge.bamgrid.com/v1/play', JSON.stringify(playback)));
  assert.deepStrictEqual(sp.stream.insertion.points, []);
  assert.deepStrictEqual(sp.stream.insertion.ranges, []);
  assert.deepStrictEqual(sp.stream.adBreaks, []);
  assert.deepStrictEqual(sp.stream.interstitials, []);
  assert.deepStrictEqual(sp.stream.cuePoints, []);
  assert.strictEqual(sp.stream.sources[0].complete.url, 'https://vod.bamgrid.com/x.m3u8', 'stream kept');

  // Pause ad stripping (Morphe parity)
  const pause = { player: { state: 'paused',
    pauseData: { creativeId: 'disney_pause_promo_1', assetUrl: 'https://prod-frida-origin.bamgrid.com/img.jpg' },
    MediaXPause: { session: 'active' }, pause_ad: { duration: 30 } } };
  const ps = JSON.parse(I.transformText('https://disneyplus.com/api/v1/player', JSON.stringify(pause)));
  assert.strictEqual(ps.player.pauseData, null);
  assert.strictEqual(ps.player.MediaXPause, null);
  assert.strictEqual(ps.player.pause_ad, null);
  assert.strictEqual(ps.player.state, 'paused');

  // VAST / VMAP
  const vast = I.transformText('https://ads.digital.disneyadvertising.com/vast', '<?xml version="1.0"?><VAST version="4.0"><Ad id="test"><InLine/></Ad></VAST>');
  assert(vast.includes('<VAST version="4.0"></VAST>') && !vast.includes('<InLine/>'));
  const vmap = I.transformText('https://ads.digital.disneyadvertising.com/vmap', '<vmap:VMAP xmlns:vmap="http://www.iab.net/videosuite/vmap" version="1.0"><vmap:AdBreak/></vmap:VMAP>');
  assert(vmap.includes('<vmap:VMAP') && !vmap.includes('<vmap:AdBreak/>'));

  // Non-target / unchanged JSON untouched
  assert.strictEqual(I.transformText('https://example.com/api', '{"points":[1]}'), null);
  assert.strictEqual(I.transformText('https://disneyplus.com/api', '{"some":"data"}'), null);

  // Ad hosts
  assert(I.isTelemetry('https://us-east-2.ads.digital.disneyadvertising.com/ad'));
  assert(I.isTelemetry('https://prod-frida-origin.bamgrid.com/image.png'));
  assert(I.isTelemetry('https://beacons.digital.disneyadvertising.com/impression'));
  assert(I.isTelemetry('https://ad.doubleclick.net/pixel'));
  assert(!I.isTelemetry('https://playback.edge.bamgrid.com/v1/play'));
  assert(!I.isTelemetry('https://disneyplus.com/home'));

  // XHR
  assert(t.xhr('GET', 'https://prod-frida-origin.bamgrid.com/pause_banner.png').openedUrl.includes('127.0.0.1:9'));
  const xp = t.xhr('GET', 'https://playback.edge.bamgrid.com/media', { text: { insertion: { points: [{ id: 1 }], ranges: [{ id: 2 }] } } });
  const xr = JSON.parse(xp.responseText);
  assert.deepStrictEqual(xr.insertion.points, []); assert.deepStrictEqual(xr.insertion.ranges, []);

  // sendBeacon
  assert.strictEqual(t.win.navigator.sendBeacon('https://beacons.digital.disneyadvertising.com/track'), true);
  assert.strictEqual(t.win.navigator.sendBeacon('https://disneyplus.com/telemetry-normal'), 'orig');

  // fetch
  assert.strictEqual((await t.fetch('https://us-east-2.ads.digital.disneyadvertising.com/decision')).status, 204);
  const pd = await (await t.fetch('https://playback.edge.bamgrid.com/v1/play')).json();
  assert.deepStrictEqual(pd.playback.insertion.points, []); assert.strictEqual(pd.playback.pauseData, null);
  assert(/<VAST version="4.0"><\/VAST>/.test(await (await t.fetch('https://adserver.test/vast')).text()));

  // CSS fallback
  assert(t.head.children.some(e => e.children.some(c => /MediaXPause/.test(c.text))));

  console.log('DisnOff: ALL TESTS PASSED', JSON.stringify(api.stats));
})().catch(function (e) { console.error(e); process.exit(1); });
