import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const portals=[
 {file:'admin.html',nav:'studioNav',attr:'studio',fn:'studioTab',copy:'studioComingCopy',end:"document.querySelectorAll('[data-close]')",panel:'studioComing',title:'studioComingTitle',active:{home:'studioHome',members:'directory',requests:'directory',calendar:'studioEvents',events:'studioEvents',notifications:'studioMail'},planned:['categories','roles','spaces','announcements','content','post-approval','filters','reports','attendance','analytics','audit','settings']},
 {file:'member.html',nav:'memberNav',attr:'tab',fn:'tab',copy:'memberComingCopy',end:"document.querySelectorAll('#memberNav button[data-tab]')",panel:'comingpanel',title:'comingTitle',active:{home:'homepanel',profile:'profilepanel',calendar:'eventsPanel',events:'eventsPanel'},planned:['announcements','discussions','members','support','messages','my-events','resources','workshops','settings']}
];
for(const p of portals){
 test(p.file+' scripts parse, sections exist, navigation selects correct view',()=>{
  const html=read(p.file);
  for(const [,script] of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(script);
  const nav=html.match(new RegExp('<nav id="'+p.nav+'"[^>]*>([\\s\\S]*?)</nav>'))[1];
  const entries=[...nav.matchAll(new RegExp('<button[^>]*data-'+p.attr+'="([^"]+)"([^>]*)>[\\s\\S]*?<span>([^<]+)</span></button>','g'))];
  const buttons=entries.map(([,key,attrs,label])=>({dataset:{[p.attr]:key},planned:attrs.includes('data-upcoming'),label,hasAttribute(n){return n==='data-upcoming'&&this.planned},querySelector(s){return s==='span'?{textContent:this.label}:null},setAttribute(k,v){this[k]=v}}));
  assert.equal(buttons.length,new Set(buttons.map(b=>b.dataset[p.attr])).size);
  assert.deepEqual(buttons.filter(b=>b.planned).map(b=>b.dataset[p.attr]).sort(),p.planned.toSorted());
  const ids=new Map();for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){if(!ids.has(id))ids.set(id,{hidden:false,value:'',textContent:'',replaceChildren(){},append(){},onclick:null})}
  const $=id=>{assert.ok(ids.has(id),'Missing element '+id);return ids.get(id)};
  if(p.attr==='tab')$('profileForm').hidden=true;
  const context=vm.createContext({$,document:{querySelector(s){const match=s.match(/data-(?:studio|tab)="([^"]+)"/);return match&&!s.endsWith(' svg')?buttons.find(b=>b.dataset[p.attr]===match[1])||null:null},querySelectorAll(){return buttons}},window:{scrollTo(){}},savingProfile:false,editing:false,studioCurrent:'home',offset:0,load(){context.loads++},loadEvents(){context.events++},memberEvents(){context.events++},loads:0,events:0});
  const start=html.indexOf('const '+p.copy+'=');
  const fnStart=html.indexOf('function '+p.fn+'(t)',start);
  let end;
  if(p.attr==='studio')end=html.indexOf(p.end,fnStart);
  else end=html.indexOf('window.scrollTo(0,0)}',fnStart)+'window.scrollTo(0,0)}'.length;
  assert.ok(start>=0&&fnStart>start&&end>fnStart);
  vm.runInContext(html.slice(start,end),context);
  for(const b of buttons){
   const key=b.dataset[p.attr];
   vm.runInContext(p.fn+'('+JSON.stringify(key)+')',context);
   assert.equal(b['aria-current'],'true');
   assert.equal(buttons.filter(x=>x['aria-current']==='true').length,1);
   const visible=b.planned?p.panel:p.active[key];
   assert.ok(visible,'Unmapped '+key);
   assert.equal($(visible).hidden,false);
   for(const id of new Set([p.panel,...Object.values(p.active)])){
    if(id===visible||p.attr==='studio'&&key==='home'&&id==='studioMail')continue;
    assert.equal($(id).hidden,true,id+' must be hidden on '+key);
   }
   if(b.planned)assert.equal($(p.title).textContent,b.label);
  }
  if(p.attr==='studio'){
   buttons.find(b=>b.dataset.studio==='requests').onclick();
   assert.equal($('status').value,'pending_verification');
   buttons.find(b=>b.dataset.studio==='members').onclick();
   assert.equal($('status').value,'');
   assert.equal(context.loads,2);
  }
  assert.equal(context.events,2);
  assert.match(nav,/id="sidebarLogout"/);
 });
}
