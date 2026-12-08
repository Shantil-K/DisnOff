/*
 * DisnOff rules for Disney+ on LG webOS (cd-dmgz.bamgrid.com web player).
 * Ported 1:1 from the standalone DisnOff 0.1.0 user script.
 *
 * Scope (matching the Morphe Disney+ Android TV patches):
 *  1. Pre-roll & mid-roll ads: empties insertion points and ranges in playback
 *     responses (Morphe: Insertion.getPoints() / getRanges() -> []) and clears
 *     ad cue arrays (adBreaks, interstitials, cuePoints, adPods, ...).
 *  2. Pause ads: blocks the pause-ad decision / image / beacon hosts
 *     (Morphe: MediaXPauseSession.started() -> return-void), nulls pause-ad
 *     metadata objects and hides pause-ad overlays with CSS.
 *  3. VAST / VMAP ad payloads are emptied (OffCore).
 */
var DO = (function () {
  var isArray = OffCore.util.isArray;
  var hasOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  var CUE_KEYS = [
    'insertionPoints', 'insertion_points',
    'adBreaks', 'ad_breaks',
    'interstitials',
    'adPods', 'ad_pods',
    'cuePoints', 'cue_points',
    'adSchedule', 'ad_schedule'
  ];
  var PAUSE_KEYS = [
    'pauseData', 'pause_data',
    'MediaXPause', 'mediax_pause',
    'pauseAd', 'pause_ad',
    'pauseSession', 'pause_session',
    'pauseEvent', 'pause_event'
  ];
  var api = null;

  function count(k) { if (api) api.count(k); }

  // { points: [...], ranges: [...] } and the cue array variants
  function sanitizeInsertion(node) {
    var changed = false;
    if (hasOwn(node, 'points') && isArray(node.points) && node.points.length > 0) { node.points = []; changed = true; }
    if (hasOwn(node, 'ranges') && isArray(node.ranges) && node.ranges.length > 0) { node.ranges = []; changed = true; }
    for (var i = 0; i < CUE_KEYS.length; i++) {
      var k = CUE_KEYS[i];
      if (hasOwn(node, k) && isArray(node[k]) && node[k].length > 0) { node[k] = []; changed = true; }
    }
    return changed;
  }

  function sanitizePauseAds(node) {
    var changed = false;
    for (var i = 0; i < PAUSE_KEYS.length; i++) {
      var k = PAUSE_KEYS[i];
      if (hasOwn(node, k) && node[k] != null) { node[k] = null; changed = true; }
    }
    return changed;
  }

  function sanitize(node, depth) {
    if (!node || typeof node !== 'object' || depth > 40) return false;
    var changed = false;
    if (sanitizeInsertion(node)) { count('insertion'); changed = true; }
    if (sanitizePauseAds(node)) { count('pause'); changed = true; }
    if (isArray(node)) {
      for (var i = node.length - 1; i >= 0; i--) {
        if (node[i] && typeof node[i] === 'object' && sanitize(node[i], depth + 1)) changed = true;
      }
      return changed;
    }
    for (var k in node) {
      if (!hasOwn(node, k)) continue;
      var v = node[k];
      if (v && typeof v === 'object' && sanitize(v, depth + 1)) changed = true;
    }
    return changed;
  }

  return { setApi: function (a) { api = a; }, sanitize: sanitize };
})();

OffCore.run({
  name: 'DisnOff',
  version: SERVICE_VERSION,
  pages: /(^|\.)(disneyplus|bamgrid|dssott)\.com$/i,

  // Pause-ad decision, pause image origin, beacons and ad measurement:
  // answered empty (XHR to 127.0.0.1:9, fetch 204, beacon true).
  telemetry: /ads\.digital\.disneyadvertising\.com|beacons\.digital\.disneyadvertising\.com|prod-frida-origin\.bamgrid\.com|ad\.doubleclick\.net|pubads\.g\.doubleclick\.net|securepubads\.g\.doubleclick\.net/i,

  json: [{
    url: /disneyplus\.com|bamgrid\.com|dssott\.com/i,
    name: 'sanitize',
    fn: function (obj) { return DO.sanitize(obj, 0); }
  }],

  css: '[data-testid*="pause-ad"],[class*="PauseAd"],[class*="pause-ad"],[id*="pause-ad"],' +
    '[class*="MediaXPause"],[data-testid*="MediaXPause"],.pause-ad-overlay' +
    '{display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important}',

  init: function (api) {
    DO.setApi(api);
    api.disnoff = DO; // debug / tests
  }
});
