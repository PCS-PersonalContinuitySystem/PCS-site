/* PCS website: point the download links at the newest PCS release on GitHub.
   Every link in the HTML already goes to https://github.com/PCS-PersonalContinuitySystem/PCS/releases/latest,
   which always works. This script asks GitHub once per visit which release is newest and, if the answer is
   complete and every address in it is a PCS release address, sets the links straight to its files:
     <a data-pcs-release="windows|source|checksums|page">   the Windows ZIP, Source ZIP, checksums, release page
     <span data-pcs-version="PCS {v}">                       text replaced with the template, {v} = version
     <input data-pcs-version-value="PCS {v}">                value filled in only while the field is empty
     <span data-pcs-size="windows">                          "about N MiB" for the Windows ZIP
   On any failure nothing on the page changes. Nothing personal is sent: no cookies, no referrer. */
(function (root) {
  'use strict';
  var API = 'https://api.github.com/repos/PCS-PersonalContinuitySystem/PCS/releases/latest';
  var PREFIX = 'https://github.com/PCS-PersonalContinuitySystem/PCS/releases/';
  var CACHE_KEY = 'pcs.latestRelease.v1';
  var PATTERNS = {windows: /-Windows-x64\.zip$/, source: /-Source\.zip$/, checksums: /-SHA256SUMS\.txt$/};

  function safeUrl(value) {
    if (typeof value !== 'string' || value.length > 300 || value.indexOf(PREFIX) !== 0) return null;
    if (/[\s"'<>\\]/.test(value) || value.indexOf('..') !== -1) return null;
    return value;
  }

  // Tag "v.0.9.224" (or "v0.9.224") -> "0.9.224".
  function versionOf(tag) {
    if (typeof tag !== 'string') return null;
    var match = /^v\.?(\d{1,4}(?:\.\d{1,4}){1,3})$/.exec(tag.trim());
    return match ? match[1] : null;
  }

  function sizeText(bytes) {
    if (typeof bytes !== 'number' || !isFinite(bytes) || bytes < 1048576) return null;
    var mib = bytes / 1048576;
    return 'about ' + (mib < 10 ? mib.toFixed(1) : String(Math.round(mib))) + ' MiB';
  }

  // The API answer -> {version, links: {windows, source, checksums, page}, sizes: {windows}}, or null when
  // anything needed is missing or not a PCS release address.
  function parseRelease(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    if (data.draft === true || data.prerelease === true) return null;
    var version = versionOf(data.tag_name), page = safeUrl(data.html_url);
    if (!version || !page || !Array.isArray(data.assets)) return null;
    var links = {page: page}, sizes = {};
    for (var kind in PATTERNS) {
      var found = null;
      for (var i = 0; i < data.assets.length; i++) {
        var asset = data.assets[i];
        if (asset && typeof asset.name === 'string' && PATTERNS[kind].test(asset.name)) { found = asset; break; }
      }
      var url = found && safeUrl(found.browser_download_url);
      if (!url) return null;
      links[kind] = url;
      if (kind === 'windows') { var size = sizeText(found.size); if (size) sizes.windows = size; }
    }
    return checkInfo({version: version, links: links, sizes: sizes});
  }

  // A cached or parsed result is checked again before use.
  function checkInfo(info) {
    if (!info || typeof info !== 'object' || !versionOf('v' + info.version) || !info.links) return null;
    var links = {};
    for (var kind in {windows: 1, source: 1, checksums: 1, page: 1}) {
      var url = safeUrl(info.links[kind]);
      if (!url) return null;
      links[kind] = url;
    }
    var sizes = {};
    if (info.sizes && typeof info.sizes.windows === 'string' && /^about \d+(\.\d)? MiB$/.test(info.sizes.windows)) sizes.windows = info.sizes.windows;
    return {version: info.version, links: links, sizes: sizes};
  }

  function fill(template, version) {
    return String(template).split('{v}').join(version);
  }

  // Changes the page; returns how many places were set.
  function apply(doc, info) {
    info = checkInfo(info);
    if (!info || !doc || typeof doc.querySelectorAll !== 'function') return 0;
    var count = 0, i, el;
    var anchors = doc.querySelectorAll('a[data-pcs-release]');
    for (i = 0; i < anchors.length; i++) {
      el = anchors[i];
      var url = info.links[el.getAttribute('data-pcs-release')];
      if (url) { el.setAttribute('href', url); count++; }
    }
    var texts = doc.querySelectorAll('[data-pcs-version]');
    for (i = 0; i < texts.length; i++) { texts[i].textContent = fill(texts[i].getAttribute('data-pcs-version'), info.version); count++; }
    var inputs = doc.querySelectorAll('input[data-pcs-version-value]');
    for (i = 0; i < inputs.length; i++) {
      if (!inputs[i].value) { inputs[i].value = fill(inputs[i].getAttribute('data-pcs-version-value'), info.version); count++; }
    }
    var sizes = doc.querySelectorAll('[data-pcs-size]');
    for (i = 0; i < sizes.length; i++) {
      var size = info.sizes[sizes[i].getAttribute('data-pcs-size')];
      if (size) { sizes[i].textContent = size; count++; }
    }
    return count;
  }

  function readCache(storage) {
    try { var raw = storage && storage.getItem(CACHE_KEY); return raw ? checkInfo(JSON.parse(raw)) : null; } catch (e) { return null; }
  }
  function writeCache(storage, info) {
    try { if (storage) storage.setItem(CACHE_KEY, JSON.stringify(info)); } catch (e) { /* this visit only */ }
  }

  // Resolves to the checked info, or rejects. fetchImpl and storage can be given for tests.
  function load(fetchImpl, storage) {
    var cached = readCache(storage);
    if (cached) return Promise.resolve(cached);
    if (typeof fetchImpl !== 'function') return Promise.reject(new Error('no fetch'));
    var options = {credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache', headers: {Accept: 'application/vnd.github+json'}};
    var timer = null;
    if (typeof AbortController === 'function') {
      var abort = new AbortController();
      options.signal = abort.signal;
      timer = setTimeout(function () { abort.abort(); }, 8000);
    }
    return Promise.resolve(fetchImpl(API, options)).then(function (response) {
      if (timer) clearTimeout(timer);
      if (!response || !response.ok) throw new Error('HTTP ' + (response ? response.status : 'error'));
      return response.json();
    }, function (error) { if (timer) clearTimeout(timer); throw error; }).then(function (data) {
      var info = parseRelease(data);
      if (!info) throw new Error('unexpected answer');
      writeCache(storage, info);
      return info;
    });
  }

  function start(win) {
    var doc = win.document;
    if (!doc.querySelector('[data-pcs-release],[data-pcs-version],[data-pcs-version-value],[data-pcs-size]')) return;
    var storage = null;
    try { storage = win.sessionStorage; } catch (e) { storage = null; }
    load(win.fetch ? win.fetch.bind(win) : null, storage).then(function (info) { apply(doc, info); }, function (error) {
      if (win.console && win.console.warn) win.console.warn('PCS download links: kept the links to the latest release page (' + (error && error.message || 'failed') + ').');
    });
  }

  var api = {parseRelease: parseRelease, checkInfo: checkInfo, apply: apply, load: load, safeUrl: safeUrl, versionOf: versionOf, sizeText: sizeText, API: API, PREFIX: PREFIX, CACHE_KEY: CACHE_KEY};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else if (root && root.document) {
    root.PCSLatestRelease = api;
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', function () { start(root); });
    else start(root);
  }
})(typeof window !== 'undefined' ? window : null);
