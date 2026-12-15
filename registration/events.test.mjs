import test from 'node:test';import assert from 'node:assert/strict';import {eventInput,validId} from './events.mjs';
const v={title:'Brunch',date:'2027-02-28',time:'11:30',location:'Tampa',description:'Meet the club'};
test('accept valid event',()=>assert.deepEqual(eventInput(v),v));
test('reject impossible dates and times',()=>{for(const bad of [{date:'2027-02-30'},{time:'25:00'},{location:''},{title:''}])assert.equal(eventInput({...v,...bad}),null)});
test('strict ids',()=>{assert.equal(validId('12'),true);for(const id of [12,'0','1 OR 1=1','-1',null])assert.equal(validId(id),false)});
