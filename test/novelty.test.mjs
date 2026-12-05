import test from 'node:test';
import assert from 'node:assert/strict';
import { getSiteConfig } from '../src/ts/domains/config.ts';
import { ECOSYSTEM_ENHANCEMENTS, arrivingLine, parseDomainNoveltyInput } from '../src/ts/domains/novelty.ts';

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

test('lore.land takes its chapters, sections and pages as lines, its books in thirteens', () => {
  assert.equal(parseDomainNoveltyInput('lore.land').line, '~lore.land{book; characters; almanac}');
  assert.equal(parseDomainNoveltyInput('https://lore.land/book/chapter/01/').line, '~chapter[1](book.1)<lore.land>');
  assert.equal(parseDomainNoveltyInput('https://lore.land/book/chapter/13/').line, '~chapter[13](book.1)<lore.land>');
  assert.equal(parseDomainNoveltyInput('lore.land/book/chapter/14').line, '~chapter[14](book.2)<lore.land>');
  assert.equal(parseDomainNoveltyInput('https://lore.land/characters/boof.html').line, '~boof[characters]<lore.land>');
  assert.equal(parseDomainNoveltyInput('https://lore.land/world/civic-magic.html').line, '~civic-magic[world]<lore.land>');
  assert.equal(parseDomainNoveltyInput('https://lore.land/pie/unlocks/groove/').line, '~groove[unlocks](pie)<lore.land>');
  assert.equal(parseDomainNoveltyInput('https://lore.land/almanac/').line, '~almanac<lore.land>');
  assert.equal(parseDomainNoveltyInput('https://lore.land/').line, '~lore.land{book; characters; almanac}');
  const chapter = parseDomainNoveltyInput('https://lore.land/book/chapter/26/');
  assert.equal(chapter.line, '~chapter[26](book.2)<lore.land>');
  assert.ok(chapter.unlocks.includes('chapter-sequence'));
  // Each line names lore.land as its concept, so a title or a held line reads as the site's again.
  assert.equal(parseDomainNoveltyInput(chapter.line).host, 'lore.land');
  assert.equal(arrivingLine('', 'lore.land'), '~lore.land{book; characters; almanac}');
  assert.equal(arrivingLine('https://lore.land/characters/boof.html', ''), '~boof[characters]<lore.land>');
});

test('a site with no reader of its own keeps its route as the line, under its mark', () => {
  assert.equal(parseDomainNoveltyInput('https://boon.land/seeds/2026%20spring.html').line, '*seeds.2026_spring<boon.land>');
  assert.equal(parseDomainNoveltyInput('https://bone.land/a/b?x=1').line, '#a.b<bone.land>');
  assert.equal(parseDomainNoveltyInput('https://factshift.center/learn').line, 'learn<factshift.center>');
  // The root keeps the site's own line.
  assert.equal(parseDomainNoveltyInput('https://boon.land/').line, '*boon.land');
  // That line names the site as its concept, so it reads as the site's line again, as written.
  const route = parseDomainNoveltyInput('~books.one<lore.land>');
  assert.equal(route.host, 'lore.land');
  assert.equal(route.sourceKind, 'line');
  assert.equal(route.line, '~books.one<lore.land>');
  // A concept that names no site, or a site named only inside a body, is no site's line.
  assert.equal(parseDomainNoveltyInput('garden{seed}<atlas>'), null);
  assert.equal(parseDomainNoveltyInput('garden{lore.land}'), null);
});

test('an address arrives as the line its ecosystem title or carried URL brings', () => {
  // A carried site address reads as that site's line.
  assert.equal(arrivingLine('https://spw.quest/pivot?line=a%7Bb%7D', ''), 'a{b}');
  assert.equal(arrivingLine('https://bone.land/a/b', 'anything'), '#a.b<bone.land>');
  // A written line stays as written, whatever the title says.
  assert.equal(arrivingLine('garden{seed}', 'spw.quest'), 'garden{seed}');
  assert.equal(arrivingLine('spw.quest', ''), 'spw.quest');
  // With no line, a title naming a site brings the site's line.
  assert.equal(arrivingLine('', 'spw.quest'), '?spw.quest{guide; pivot; shelf}');
  assert.equal(arrivingLine('', 'https://texture.website/vellum?light=lamp'), '^vellum[material]{lamp}<texture.website>');
  // A title that names nothing in the ecosystem brings no line.
  assert.equal(arrivingLine('', 'my notes'), '');
  assert.equal(arrivingLine('', ''), '');
});
