// The website announces releases. Only the release page can be opened by a
// client. No release notes, commands or direct download links cross this API.
export const updatesPrefix = '/api/updates/';
const feeds = new Map();
function register(appId, platform, repo, requiredFiles) {
  const path = updatesPrefix + 'v1/' + appId + '/' + platform + '/stable.json';
  feeds.set(path, {appId, platform, repo, requiredFiles});
}

// Matte, Nib and Present are tools inside Vellayer and ship on its release cycle.
register('vellayer', 'windows-x64', 'MqMrMqR/Vellayer', [
  'Vellayer-Setup-x64.msi', 'Vellayer-Portable-x64.zip', 'Vellayer.exe'
]);

const stableTag = /^v(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;
function manifest(feed, release) {
  const {repo, requiredFiles} = feed;
  const tag = release?.tag_name;
  if (typeof tag !== 'string' || !stableTag.test(tag) ||
      release.draft !== false || release.prerelease !== false ||
      typeof release.published_at !== 'string' || !Number.isFinite(Date.parse(release.published_at))) return;
  const root = 'https://github.com/' + repo + '/releases/';
  const releaseUrl = root + 'tag/' + tag;
  if (release.html_url !== releaseUrl || !Array.isArray(release.assets)) return;
  // Avoid announcing a tag while its builds are still being uploaded.
  const ready = requiredFiles.every(name => release.assets.some(file =>
    file?.name === name && file.state === 'uploaded' && Number.isSafeInteger(file.size) && file.size > 0 &&
    file.browser_download_url === root + 'download/' + tag + '/' + name));
  if (!ready) return;
  return documentFor(feed, tag);
}

function documentFor({appId,platform,repo}, tag) {
  return {
    schemaVersion:1, appId, platform, channel:'stable', version:tag.slice(1),
    releaseUrl:'https://github.com/' + repo + '/releases/tag/' + tag
  };
}

// Public release links remain usable when the shared REST quota is exhausted.
// Only inspect redirects from the configured repository. Never fetch, store
// or return a signed asset URL. Fail closed if GitHub changes this convention.
async function releaseLinks(feed, signal) {
  const root = 'https://github.com/' + feed.repo + '/releases/';
  async function locationAt(path) {
    const response = await fetch(root + path, {
      method:'HEAD', redirect:'manual', signal, headers:{'User-Agent':'MqMr-Updates/1.0'}
    });
    return response.status === 302 ? response.headers.get('Location') || '' : '';
  }
  const link = await locationAt('latest');
  if (!link.startsWith(root + 'tag/')) return;
  const tag = link.slice((root + 'tag/').length);
  if (!stableTag.test(tag)) return;
  const ready = await Promise.all(feed.requiredFiles.map(async name=>{
    const location = await locationAt('download/' + tag + '/' + name);
    return location.startsWith('https://release-assets.githubusercontent.com/github-production-release-asset/');
  }));
  if (ready.every(Boolean)) return documentFor(feed, tag);
}

async function latest(feed) {
  // One budget for every upstream call, including quota fallback. The desktop
  // client has eight seconds for the full round trip and reading the body.
  const signal = AbortSignal.timeout(6000);
  const response = await fetch('https://api.github.com/repos/' + feed.repo + '/releases/latest', {
    redirect:'manual', signal,
    headers:{'Accept':'application/vnd.github+json', 'User-Agent':'MqMr-Updates/1.0'}
  });
  const limited = response.status === 429 || response.status === 403;
  let data;
  if (limited) {
    await response.body?.cancel();
    data = await releaseLinks(feed, signal);
  } else if (response.status === 200) {
    data = manifest(feed, await response.json());
  }
  if (!data) throw new Error(limited ? 'links' : response.status===200 ? 'incomplete' : 'upstream');
  // Verify the exact public destination before announcing it. Do not forward
  // the visitor's headers or follow redirects to a different release.
  const page = await fetch(data.releaseUrl, {
    method:'HEAD', redirect:'manual', signal, headers:{'User-Agent':'MqMr-Updates/1.0'}
  });
  if (page.status !== 200) throw new Error('incomplete');
  const body = JSON.stringify(data);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
  const etag = '"' + Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,'0')).join('') + '"';
  return new Response(body, {headers:{
    'Content-Type':'application/json; charset=utf-8',
    'X-Release-Source':limited ? 'github-links' : 'github-api',
    'Cache-Control':'public, max-age=300, must-revalidate', 'ETag':etag
  }});
}

export async function updateFeed(request, url, ctx, hsts) {
  const head = request.method === 'HEAD';
  const common = {
    'Strict-Transport-Security':hsts, 'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
    'Access-Control-Allow-Origin':'*', 'Access-Control-Expose-Headers':'ETag, Retry-After'
  };
  function failure(status, error, extra={}) {
    return new Response(head ? null : JSON.stringify({error}), {status, headers:{
      ...common, ...extra, 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'
    }});
  }
  const feed = feeds.get(url.pathname);
  if (!feed) return failure(404, 'unknown_feed');
  if (!head && request.method !== 'GET') return failure(405, 'read_only', {Allow:'GET, HEAD'});
  if (url.search) return failure(400, 'unexpected_parameters');

  // Always cache a complete GET, regardless of the caller's headers or method.
  const key = new Request(url.origin + url.pathname);
  const cache = globalThis.caches?.default;
  let response;
  if (cache) {
    try { response = await cache.match(key); } catch { /* The cache is optional. */ }
  }
  if (!response?.headers.get('ETag')) {
    try {
      response = await latest(feed);
    } catch (error) {
      const reason = ['links','incomplete','upstream'].includes(error.message) ? error.message : 'network';
      return failure(503, 'release_unavailable', {'Retry-After':'900', 'X-Release-Error':reason});
    }
    if (cache && ctx) ctx.waitUntil(cache.put(key, response.clone()).catch(()=>{}));
  }
  const headers = new Headers(response.headers);
  for (const [name,value] of Object.entries(common)) headers.set(name, value);
  // Keep the five-minute TTL inside the edge cache. The zone otherwise
  // extends the browser's max-age to four hours, even for a manual check.
  headers.set('Cache-Control','no-cache, must-revalidate');
  // Compression can change a strong validator to a weak one at the edge.
  // Use the same weak tag for every encoding and accept old strong tags.
  const etag = headers.get('ETag').replace(/^W\//,'');
  headers.set('ETag','W/' + etag);
  const match = request.headers.get('If-None-Match')?.split(',').some(part =>
    part.trim()==='*' || part.trim().replace(/^W\//,'')===etag);
  if (match) {
    headers.delete('Content-Length');
    return new Response(null, {status:304, headers});
  }
  return new Response(head ? null : response.body, {headers});
}
