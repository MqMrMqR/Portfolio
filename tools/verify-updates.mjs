// Run explicitly after deploying the Worker. No device IDs, credentials or downloads.
import assert from 'node:assert/strict';

const endpoint = 'https://mqmr.bio/api/updates/v1/vellayer/windows-x64/stable.json';
const releases = 'https://github.com/MqMrMqR/Vellayer/releases/';
const api = 'https://api.github.com/repos/MqMrMqR/Vellayer/';

async function check(url, status, options = {}) {
  const res = await fetch(url, {
    ...options, signal:AbortSignal.timeout(8000), redirect:'manual', credentials:'omit'
  });
  assert.equal(res.status, status, url + ' returned ' + res.status);
  assert.equal(res.headers.has('location'), false);
  assert.equal(res.headers.has('cf-mitigated'), false);
  if (url === endpoint) {
    assert.equal(res.headers.has('set-cookie'), false);
    if (status === 200) assert.match(res.headers.get('content-type'), /^application\/json\b/i);
  }
  return res;
}

const first = await check(endpoint, 200, {headers:{'accept-encoding':'identity'}});
const body = await first.text();
const bytes = Buffer.byteLength(body);
assert.ok(bytes <= 16384);
const data = JSON.parse(body);
assert.match(data.version, /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/);
const tag = 'v' + data.version;
assert.deepEqual(data, {
  schemaVersion:1, appId:'vellayer', platform:'windows-x64', channel:'stable',
  version:data.version, releaseUrl:releases+'tag/'+tag
});
const etag = first.headers.get('etag');
assert.match(etag, /^W\/"[0-9a-f]{64}"$/);
for (const encoding of ['gzip', 'br']) {
  const response = await check(endpoint, 200, {
    headers:{'accept-encoding':encoding, 'if-none-match':'"outdated"'}
  });
  assert.equal(response.headers.get('etag'), etag);
  assert.equal(await response.text(), body);
}
const head = await check(endpoint, 200, {method:'HEAD'});
assert.equal(head.headers.get('etag'), etag);
assert.equal(await head.text(), '');
for (const validator of [etag, etag.slice(2)]) {
  const same = await check(endpoint, 304, {headers:{'if-none-match':validator}});
  assert.equal(same.headers.get('etag'), etag);
  assert.equal(await same.text(), '');
}
console.log('Feed OK:', tag, bytes, 'bytes, 200/HEAD/304, stable validator');

const ref = await (await check(api+'git/ref/tags/'+tag, 200)).json();
assert.equal(ref.ref, 'refs/tags/'+tag);
const latest = await (await check(api+'releases/latest', 200)).json();
assert.equal(latest.tag_name, tag, 'Check again after the five-minute edge TTL if a release just went live');
assert.equal(latest.html_url, data.releaseUrl);
assert.equal(latest.draft, false);
assert.equal(latest.prerelease, false);
assert.ok(Number.isFinite(Date.parse(latest.published_at)));
await check(data.releaseUrl, 200, {method:'HEAD'});
for (const name of ['Vellayer-Setup-x64.msi','Vellayer-Portable-x64.zip','Vellayer.exe']) {
  const asset = latest.assets.find(file => file.name === name);
  assert.equal(asset?.state, 'uploaded', name);
  assert.ok(Number.isSafeInteger(asset.size) && asset.size > 0);
  assert.equal(asset.browser_download_url, releases+'download/'+tag+'/'+name);
  console.log(name, asset.size, 'bytes');
}
