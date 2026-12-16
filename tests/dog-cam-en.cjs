'use strict';
// Run after node scripts/site-release-gate.cjs build
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..', 'public-build');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const base = 'https://silentcoastasset.com/tanuki-dog-cam';
const en = read('tanuki-dog-cam-en.html'), ja = read('tanuki-dog-cam.html');
const sitemap = read('sitemap.xml');
for (const [lang, html, url] of [['ja', ja, base], ['en', en, base+'-en']]) {
    assert.ok(html.includes('<html lang="'+lang+'">'));
    assert.ok(html.includes('rel="canonical" href="'+url+'"'));
    assert.equal(sitemap.split('<loc>'+url+'</loc>').length,2);
    for (const ref of ['ja','en','x-default']) {
        assert.ok(html.includes('hreflang="'+ref+'" href="'+base+(ref==='ja'?'':'-en')+'"'));
    }
    assert.ok(html.includes('id=com.silentcoastasset.dogcam'));
    assert.ok(!html.includes('noindex'));
}
assert.ok(ja.includes('href="/tanuki-dog-cam-en"'));
assert.ok(en.includes('href="/tanuki-dog-cam?lang=ja"'));
assert.ok(en.includes('support@silentcoastasset.com'));
assert.ok(en.includes('tanuki-dog-cam-android-privacy.html#en'));
assert.ok(read('tanuki-dog-cam-android-privacy.html').includes('id="en"'));
assert.ok(en.includes('up to 10 seconds'));
assert.ok(!en.includes('10-second'));
assert.ok(en.includes('property="og:url" content="'+base+'-en"'));
assert.equal(JSON.parse(en.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]).url, base+'-en');
for (const view of ['front','side','back']) assert.ok(en.includes('data-view="'+view+'"'));
for(const f of ['front.webp','side.webp','back.webp','wordmark.svg','still.jpg','dogcam.jpg','walk.mp4','press.zip']){
    const b=fs.readFileSync(path.join(root,'assets/dog-cam/en',f));
    assert.ok(b.length>300,f);
    if(f.endsWith('mp4')) assert.equal(b.toString('ascii',4,8),'ftyp');
    if(f.endsWith('zip')) assert.equal(b.toString('ascii',0,2),'PK');
}
console.log('DOG_CAM_PASS ja/en, language switch, canonical, hreflang, sitemap, Play ID, privacy, support, social card, three views, press and video');
