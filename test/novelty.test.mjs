import test from 'node:test';
import assert from 'node:assert/strict';
import { getSiteConfig } from '../src/ts/domains/config.ts';
import { ECOSYSTEM_ENHANCEMENTS, parseDomainNoveltyInput } from '../src/ts/domains/novelty.ts';

test('SITE_CONFIGS & ECOSYSTEM_ENHANCEMENTS cover all core ecosystem domains with aligned hues', () => {
  const expectedHosts = [
    'factshift.center',
    'attention.productions',
    'mutex.buzz',
    'tealstripesvibes.com',
    'spw.quest',
    'wap.mom',
    'texture.website',
    'autonomous.feedback',
    'spwashi.com',
    'lore.land',
    'boon.land',
    'bane.land',
    'bone.land',
  ];
  for (const host of expectedHosts) {
    assert.ok(ECOSYSTEM_ENHANCEMENTS[host], `missing enhancement profile for ${host}`);
    const siteCfg = getSiteConfig(`www.${host.toUpperCase()}:8787`);
    assert.equal(siteCfg.site, host);
    assert.equal(siteCfg.accentHue, ECOSYSTEM_ENHANCEMENTS[host].accentHue);
  }
});

test('parseDomainNoveltyInput recognizes bare domains and unlocks presets + canonical lines', () => {
  const tex = parseDomainNoveltyInput('texture.website');
  assert.ok(tex);
  assert.equal(tex.host, 'texture.website');
  assert.equal(tex.sourceKind, 'domain');
  assert.equal(tex.recommendedMode, 'color');
  assert.equal(tex.prefersParticles, true);
  assert.equal(tex.line, '^vellum[paper]{tooth, translucency, ink}<texture.website>');
  assert.ok(tex.unlocks.includes('material-grain'));

  const wap = parseDomainNoveltyInput('wap.mom');
  assert.ok(wap);
  assert.equal(wap.line, '.pi[record]{decimals ~> figure}<wap.mom>');
  assert.equal(wap.fetchUrl, 'https://wap.mom/now.json');

  assert.equal(parseDomainNoveltyInput('plain english words'), null);
});

test('parseDomainNoveltyInput configures tools and CORS endpoints from ecosystem URLs', () => {
  const teal = parseDomainNoveltyInput('https://tealstripesvibes.com/beacon/pramgs/golden,hush');
  assert.ok(teal);
  assert.equal(teal.host, 'tealstripesvibes.com');
  assert.equal(teal.sourceKind, 'url');
  assert.equal(teal.line, '~beacon[pramgs]{golden, hush}<tealstripesvibes.com>');
  assert.equal(teal.arrangement, 'ring');
  assert.equal(teal.physicsPatch.velocityDecay, 0.78);
  assert.ok(teal.unlocks.includes('hush-calm'));
  assert.ok(teal.unlocks.includes('golden-phyllotaxis'));
  assert.equal(teal.fetchUrl, 'https://tealstripesvibes.com/tuple?seed=beacon&mask=pramgs&filter=golden%2Chush');

  const quest = parseDomainNoveltyInput('https://spw.quest/?line=%3Fnode%5Bmode%5D%7Bbody%7D');
  assert.ok(quest);
  assert.equal(quest.line, '?node[mode]{body}');
  assert.equal(quest.fetchUrl, 'https://spw.quest/card.txt?line=%3Fnode%5Bmode%5D%7Bbody%7D');
  assert.ok(quest.unlocks.includes('card-fetch'));
  assert.ok(quest.unlocks.includes('pivot-ready'));

  const vellum = parseDomainNoveltyInput('https://texture.website/vellum?light=warm&process=pressed');
  assert.ok(vellum);
  assert.equal(vellum.line, '^vellum[material]{warm, pressed}<texture.website>');
  assert.equal(vellum.fetchUrl, 'https://texture.website/vellum.spw');
  assert.ok(vellum.unlocks.includes('material-taxonomy'));
});

test('parseDomainNoveltyInput preserves marked domain lines and decodes #spw64 URLs safely', () => {
  const encoded = Buffer.from('^boon[edge]{a ~> b}', 'utf8').toString('base64url');
  const fromHash = parseDomainNoveltyInput(`https://spw.quest/#spw64=${encoded}`);
  assert.ok(fromHash);
  assert.equal(fromHash.line, '^boon[edge]{a ~> b}');
  assert.equal(fromHash.script, '^boon[edge]{a ~> b}');

  const markedLine = parseDomainNoveltyInput('~tealstripesvibes.com[pramgs]{hush, golden}');
  assert.ok(markedLine);
  assert.equal(markedLine.sourceKind, 'line');
  assert.equal(markedLine.line, '~tealstripesvibes.com[pramgs]{hush, golden}');
  assert.equal(markedLine.arrangement, 'ring');
  assert.equal(markedLine.physicsPatch.velocityDecay, 0.78);
  assert.ok(markedLine.unlocks.includes('hush-calm'));
});
