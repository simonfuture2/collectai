import { test } from 'node:test';
import assert from 'node:assert/strict';
import { belongsToGame, matchLevel, normalizedName, samePrinting, finishOf, desiredFinish, matchingOptions } from '../_shared/cardMatching.ts';
const read = { game: 'pokemon', name: "Arven's Toedscruel", collector_number: '110', variant: 'reverse holo' };
const normal = { name: "Arven's Toedscruel #110", number: '110', set: 'Pokemon Destined Rivals' };
test('exact requires the full name and number within the game', () => {
  assert.equal(matchLevel(normal, read), 'EXACT');
  assert.equal(matchLevel({ ...normal, name: 'Doublade #110' }, read), 'NONE');
  assert.equal(matchLevel({ ...normal, number: '111' }, read), 'NONE');
  assert.equal(matchLevel({ ...normal, set: 'Marvel 1995 Ultra' }, read), 'NONE');
  assert.equal(matchLevel({ name: 'Fake Parents #81', number: '81', set: 'Lorcana Shimmering Skies' }, { game:'pokemon', name:'Fake' }), 'NONE');
});
test('apostrophes, accents and leading zeros normalize without matching a single word', () => {
  assert.equal(normalizedName("Arven’s Toédscruel [Reverse Holo] #110"), normalizedName("Arven's Toedscruel"));
  assert.equal(matchLevel({ ...normal, name: "Arven’s Toédscruel [Reverse Holo] #110", number:'0110' }, read), 'EXACT');
  assert.equal(matchLevel(normal, { ...read, name: 'Toedscruel' }), 'NONE');
});
test('partial allows only a missing field, not a conflicting readable field', () => {
  assert.equal(matchLevel(normal, { ...read, collector_number: '' }), 'PARTIAL');
  assert.equal(matchLevel(normal, { ...read, name: '' }), 'PARTIAL');
  assert.equal(matchLevel(normal, { game: 'pokemon', name: '', collector_number:'' }), 'NONE');
  assert.equal(matchLevel(normal, { ...read, collector_number:'111' }), 'NONE');
  assert.equal(matchLevel(normal, { ...read, game:'' }), 'NONE');
});
test('every supported family excludes other games', () => {
  for (const [game, console] of [['pokemon','Pokemon Japanese Base'],['magic','Magic Foundations'],['yugioh','YuGiOh Metal Raiders'],['one piece','One Piece Romance Dawn'],['lorcana','Lorcana Shimmering Skies'],['dragon ball','Dragon Ball Super'],['baseball','Baseball 2025 Topps'],['basketball','Basketball 2025 Panini'],['football','Football 2025'],['hockey','Hockey 2025'],['soccer','Soccer 2025']]) {
    assert.equal(belongsToGame(console,game),true);
    assert.equal(belongsToGame('PC Games',game),false);
  }
});
test('finish options are set-aware and never mislabel reverse holo as normal', () => {
  assert.equal(samePrinting(normal,{ ...normal,name:"Arven's Toedscruel [Reverse Holo] #110" }),true);
  assert.equal(samePrinting(normal,{ ...normal,set:'Pokemon Other Set' }),false);
  assert.equal(finishOf(normal.name),'Normal');
  assert.equal(finishOf("Arven's Toedscruel [Reverse Holo] #110"),'Reverse Holo');
  assert.equal(desiredFinish(read.variant),'Reverse Holo');
  assert.equal(desiredFinish(''),'Normal');
});

test('main selection follows the read finish, defaults only to Normal, and never prices a partial', () => {
  const reverse = { ...normal, name: "Arven's Toedscruel [Reverse Holo] #110" };
  assert.equal(matchingOptions([normal,reverse],read).selected?.name, reverse.name);
  assert.equal(matchingOptions([reverse,normal],{...read,variant:''}).selected?.name,normal.name);
  assert.equal(matchingOptions([normal],read).selected,null);
  assert.equal(matchingOptions([normal,reverse],{...read,collector_number:''}).selected,null);
  assert.equal(matchingOptions([{...normal,number:'111'}],read).level,'NONE');
});
test('complete options stay within one set but unreadable-number options can show other printings', () => {
  const other = {...normal,set:'Pokemon Other Set',number:'12',name:"Arven's Toedscruel #12"};
  assert.equal(matchingOptions([normal,other],{...read,variant:''}).options.length,1);
  assert.equal(matchingOptions([normal,other],{...read,collector_number:''}).options.length,2);
});
