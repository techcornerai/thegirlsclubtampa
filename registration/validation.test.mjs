import test from 'node:test';import assert from 'node:assert/strict';import {validate} from './validation.mjs';
const valid={name:' Jane Doe ',email:'JANE@example.com',phone:'(813) 555-0100',consent:true};
test('normalizes email and US phone',()=>assert.deepEqual(validate(valid),{name:'Jane Doe',email:'jane@example.com',phone:'+18135550100'}));
test('accepts international number',()=>assert.equal(validate({...valid,phone:'+44 7700 900123'}).phone,'+447700900123'));
test('rejects missing consent, invalid fields and honeypot',()=>{for(const x of [{...valid,consent:false},{...valid,email:'bad'},{...valid,phone:'123'},{...valid,name:'x'},{...valid,website:'spam'}])assert.equal(validate(x),null)});
