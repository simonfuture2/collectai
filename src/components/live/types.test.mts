import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDuplicateTile, selectedOf, type LiveTile } from './types.ts';
const candidate = { productId:1,name:'Minun #61',number:'61',set:'Pokemon Paradox Rift',ladder:{ungraded:0.25},url:'https://www.pricecharting.com/game/1' };
const tile: LiveTile = { id:'check',kind:'card',status:'nomatch',preview:null,imagePath:null,candidates:[candidate],selectedId:null,language:'english',savedCardId:null,at:0,needsConfirmation:true,matchLevel:'PARTIAL' };
test('unconfirmed partial never selects first candidate or exposes its value to tray consumers', () => {
 assert.equal(selectedOf(tile),null);
 assert.equal(selectedOf({...tile,needsConfirmation:false,selectedId:1})?.ladder.ungraded,0.25);
});

test('duplicate identity uses PriceCharting id and finish, not just the card name', () => {
 const exact = {...tile,status:'done' as const,needsConfirmation:false,selectedId:1};
 assert.equal(isDuplicateTile([exact],exact),true);
 assert.equal(isDuplicateTile([exact],{...exact,id:'other',candidates:[{...candidate,name:'Minun [Reverse Holo] #61'}]}),false);
 assert.equal(isDuplicateTile([exact],{...exact,id:'other',candidates:[{...candidate,productId:2}]}),false);
});
