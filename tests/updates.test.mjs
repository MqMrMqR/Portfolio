import test, {afterEach} from 'node:test';
import assert from 'node:assert/strict';
import proxy from '../deployment/device-session-worker.mjs';

const url='https://mqmr.bio/api/updates/v1/vellayer/windows-x64/stable.json';
const repo='https://github.com/MqMrMqR/Vellayer/releases/';
const api='https://api.github.com/repos/MqMrMqR/Vellayer/releases/latest';
const published='2026-12-29T06:12:47Z';
const files=['Vellayer-Setup-x64.msi','Vellayer-Portable-x64.zip','Vellayer.exe'];
function release(tag='v0.5.0'){
  return {
    tag_name:tag, html_url:repo+'tag/'+tag, draft:false, prerelease:false, published_at:published,
    name:'Release title',body:'Links and markdown must stay off the wire.',
    assets:files.map(name=>({
      name, state:'uploaded', size:123, browser_download_url:repo+'download/'+tag+'/'+name
    }))
  };
}
const original=globalThis.fetch;
const originalCache=globalThis.caches;
afterEach(()=>{
  globalThis.fetch=original;
  if(originalCache===undefined)delete globalThis.caches;
  else globalThis.caches=originalCache;
});
const get=(options={},target=url,ctx)=>proxy.fetch(new Request(target,options),{},ctx);

test('one Vellayer release page for all tools, with no upstream request identity or executable URL',async()=>{
  let calls=0;
  globalThis.fetch=async (target,options)=>{
    calls++;
    const req=new Request(target,options);
    if(target===repo+'tag/v0.5.0'){
      assert.equal(req.method,'HEAD');
      assert.equal(req.redirect,'manual');
      assert.deepEqual([...req.headers.keys()],['user-agent']);
      return new Response(null);
    }
    assert.equal(target,api);
    assert.equal(req.method,'GET');
    assert.equal(req.redirect,'manual');
    assert.deepEqual([...req.headers.keys()],['accept','user-agent']);
    return Response.json(release());
  };
  const r=await get({headers:{cookie:'session=private',authorization:'Bearer private','user-agent':'private'}});
  assert.equal(calls,2);
  assert.equal(r.status,200);
  assert.ok(!r.headers.has('set-cookie'));
  assert.match(r.headers.get('content-type'),/^application\/json/);
  assert.match(r.headers.get('cache-control'),/no-cache/);
  assert.ok(r.headers.get('strict-transport-security'));
  assert.deepEqual(await r.json(),{
    schemaVersion:1, appId:'vellayer', platform:'windows-x64',channel:'stable',
    version:'0.5.0',releaseUrl:repo+'tag/v0.5.0'
  });
});

test('unknown apps, tools, platforms, query strings and writes never touch Pages or GitHub',async()=>{
  let calls=0;
  globalThis.fetch=async()=>{calls++;return Response.json(release());};
  for(const target of [
    url.replace('vellayer','nib'),url.replace('vellayer','matte'),url.replace('vellayer','present'),url.replace('vellayer','unknown'),
    url.replace('windows-x64','macos'),url.replace('stable','beta'),url.replace('v1','v2')
  ]) assert.equal((await get({},target)).status,404);
  assert.equal((await get({},url+'?id=test')).status,400);
  const write=await get({method:'POST',body:'{}'});
  assert.equal(write.status,405);
  assert.equal(write.headers.get('allow'),'GET, HEAD');
  assert.equal(calls,0);
});

test('reject drafts, prereleases, invalid tags and assets from other releases or hosts',async()=>{
  for(const mutate of [
    r=>r.draft=true, r=>r.prerelease=true, r=>r.published_at=null,
    r=>r.assets.pop(), r=>r.assets[0].state='new', r=>r.assets[1].size=0,
    r=>r.assets[0].browser_download_url='https://invalid.example/foo',
    r=>r.html_url=repo+'tag/v2.0.0', r=>r.html_url='https://example.org/',
  ]){
    const data=release();mutate(data);
    globalThis.fetch=async()=>Response.json(data);
    assert.equal((await get()).status,503);
  }
  for(const tag of ['v0.6.0-beta.1','v01.0.1','v0.00.1','v0.1.00','v1.2.3+win','v5.0','v1.0.0/..','main']){
    globalThis.fetch=async()=>Response.json(release(tag));
    assert.equal((await get()).status,503);
  }
});

test('network errors produce retryable responses, never a false no-update result',async()=>{
  for(const source of [
    async()=>{throw Error('offline');},
    async()=>new Response('bad data'),
    async()=>Response.redirect('https://example.org/',302),
    async()=>new Response(null,{status:429})
  ]){
    globalThis.fetch=source;
    const r=await get();
    assert.equal(r.status,503);
    assert.equal(r.headers.get('retry-after'),'900');
    assert.equal(r.headers.get('cache-control'),'no-store');
    assert.deepEqual(await r.json(),{error:'release_unavailable'});
  }
});

test('HEAD, GET and conditional requests share a full cached document and a new version changes the tag',async()=>{
  let stored, pending, calls=0;
  const ctx={waitUntil(p){pending=p;}};
  globalThis.caches={default:{
    async match(key){
      assert.equal(key.url,url);assert.equal(key.method,'GET');assert.deepEqual([...key.headers],[]);
      return stored?.clone();
    },
    async put(_,res){stored=res;}
  }};
  globalThis.fetch=async target=>target===api
    ? Response.json(release(++calls===1?'v0.5.0':'v0.10.0'))
    : new Response(null);
  const head=await get({method:'HEAD'},url,ctx);
  await pending;
  assert.match(stored.headers.get('cache-control'),/max-age=300/);
  assert.match(head.headers.get('cache-control'),/no-cache/);
  const tag=head.headers.get('etag');
  assert.match(tag,/^W\/"[0-9a-f]{64}"$/);
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
  assert.equal((await (await get()).json()).version,'0.5.0');
  const opts={headers:{'if-none-match':tag}};
  for(const value of [tag.slice(2),'"other", '+tag,'*']){
    const response=await get({headers:{'if-none-match':value}});
    assert.equal(response.status,304);
    assert.equal(response.headers.get('etag'),tag);
  }
  assert.equal((await get({headers:{'if-none-match':'"other"'}})).status,200);
  stored.headers.set('etag',tag);
  const same=await get(opts);
  assert.equal(same.status,304);assert.equal(await same.text(),'');
  assert.equal(calls,1);
  stored=undefined;
  const next=await get(opts,url,ctx);
  assert.equal(next.status,200);assert.notEqual(next.headers.get('etag'),tag);
  assert.equal((await next.json()).version,'0.10.0');
  await pending;
});

test('if the API quota is exhausted, require a canonical public release and all three download redirects',async()=>{
  let tag='v0.10.0',missing=false;
  const paths=[], signals=[];
  globalThis.fetch=async (target,opts)=>{
    signals.push(opts.signal);
    if(target===api)return new Response('Rate limited',{status:403});
    assert.equal(opts.method,'HEAD');
    assert.equal(opts.redirect,'manual');
    assert.ok(target.startsWith(repo));
    paths.push(target);
    if(target===repo+'latest')return Response.redirect(repo+'tag/'+tag,302);
    if(target===repo+'tag/'+tag)return new Response(null);
    if(missing&&target.endsWith('.zip'))return new Response(null,{status:404});
    return Response.redirect('https://release-assets.githubusercontent.com/github-production-release-asset/123/456?temporary=1',302);
  };
  const r=await get();
  assert.equal(r.status,200);
  const data=await r.json();
  assert.equal(data.version,'0.10.0');
  assert.equal(data.releaseUrl,repo+'tag/v0.10.0');
  assert.deepEqual(paths,[repo+'latest',...files.map(name=>repo+'download/'+tag+'/'+name),repo+'tag/'+tag]);
  assert.ok(signals[0] instanceof AbortSignal);
  assert.equal(new Set(signals).size,1);
  assert.ok(!JSON.stringify(data).includes('temporary'));
  missing=true;
  assert.equal((await get()).status,503);
  missing=false;
  tag='v0.11.0-preview';
  assert.equal((await get()).status,503);
});

test('an unpublished or redirected release page is never announced or cached',async()=>{
  for(const status of [301,302,403,404,503]){
    let writes=0;
    globalThis.caches={default:{async match(){},async put(){writes++;}}};
    globalThis.fetch=async target=>target===api
      ? Response.json(release())
      : new Response(null,{status});
    const r=await get({},url,{waitUntil(){}});
    assert.equal(r.status,503);
    assert.equal(r.headers.get('retry-after'),'900');
    assert.equal(writes,0);
  }
});

test('the same release from REST and the public fallback produces identical bytes and validators',async()=>{
  const data=release();
  for(const limit of [403,429]){
    let limited=false;
    globalThis.fetch=async target=>{
      if(target===api)return limited ? new Response(null,{status:limit}) : Response.json(data);
      if(target===repo+'latest')return Response.redirect(data.html_url,302);
      if(target===data.html_url)return new Response(null);
      return Response.redirect('https://release-assets.githubusercontent.com/github-production-release-asset/123/456',302);
    };
    const primary=await get();
    limited=true;
    const fallback=await get();
    assert.equal(primary.status,200);
    assert.equal(fallback.status,200);
    assert.equal(primary.headers.get('etag'),fallback.headers.get('etag'));
    assert.equal(await primary.text(),await fallback.text());
  }
});
