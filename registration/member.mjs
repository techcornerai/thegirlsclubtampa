import {randomInt,randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {transport,mailConfigured} from './mail.mjs';
const page=await readFile(new URL('./member.html',import.meta.url));
const hash=x=>createHash('sha256').update(x).digest('hex');
const pinHash=(id,pin)=>createHmac('sha256',process.env.GC_OTP_SECRET).update(id+':'+pin).digest('hex');
const cookie=(v,age)=>'__Host-gc_member='+v+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
const limits=new Map();
setInterval(()=>{for(const [k,v] of limits)if(v.until<Date.now())limits.delete(k)},60000).unref();
function limited(k,max){let v=limits.get(k);if(!v||v.until<Date.now()){if(limits.size>=20000)return true;v={n:0,until:Date.now()+900000};limits.set(k,v)}return ++v.n>max}
async function read(req){let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>4096)throw Error('size');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
async function sendPin(email,pin){const t=transport();try{await t.sendMail({from:{name:'The Girls Club Tampa',address:process.env.MAIL_FROM},to:email,subject:'The Girls Club Tampa | Tu código de acceso',text:'Tu código de acceso / Your login code: '+pin+'\nVálido por 10 minutos. Do not share this code.',html:'<div style="background:#171717;color:#f6f1e9;padding:30px;font-family:Arial"><div style="background:#232123;padding:25px;border-top:6px solid #8c1049"><h1 style="font-family:Georgia">The Girls Club Tampa</h1><p>Tu código de acceso / Your login code</p><p style="font-size:36px;letter-spacing:8px;color:#f2a7c9">'+pin+'</p><p>Válido por 10 minutos. Expires in 10 minutes. No compartas este código.</p></div></div>'})}finally{t.close()}}
export async function member(req,res,pool,send,json){
 const p=new URL(req.url,'http://localhost').pathname;
 if(!['/community','/community/','/api/member/code','/api/member/verify','/api/member/me','/api/member/logout'].includes(p))return false;
 const reply=(status,data)=>{json(res,status,data);return true};
 if(p==='/community'||p==='/community/'){if(req.method!=='GET')return reply(405,{});send(res,200,page,'text/html; charset=utf-8');return true}
 if(req.method==='POST'&&(!['https://thegirlsclubtampa.com','https://www.thegirlsclubtampa.com'].includes(req.headers.origin)||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')))return reply(403,{});
 const ip=req.headers['x-real-ip']||req.socket.remoteAddress;
 if(p==='/api/member/code'&&req.method==='POST'){
 if(!mailConfigured()||!process.env.GC_OTP_SECRET)return reply(503,{error:'Unavailable'});
 if(limited('send:'+ip,8))return reply(429,{});
 let b;try{b=await read(req)}catch{return reply(400,{})}
 const email=typeof b?.email==='string'?b.email.trim().toLowerCase():'';
 if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return reply(400,{});
 if(limited('email:'+hash(email),4))return reply(429,{});
 const pin=String(randomInt(0,1000000)).padStart(6,'0'),id=randomBytes(16).toString('hex');
 const r=await pool.query("INSERT INTO member_codes(member_id,challenge,code_hash,expires_at) SELECT id,$2,$3,now()+interval '10 minutes' FROM members WHERE email=$1 AND status<>'disabled' ON CONFLICT(member_id) DO UPDATE SET challenge=excluded.challenge,code_hash=excluded.code_hash,expires_at=excluded.expires_at,attempts=0,issued_at=now() WHERE member_codes.issued_at < now()-interval '60 seconds' RETURNING member_id",[email,id,pinHash(id,pin)]);
 if(r.rowCount){try{await sendPin(email,pin)}catch(e){console.error('PIN email failure:',e.code||e.name);await pool.query('DELETE FROM member_codes WHERE challenge=$1',[id])}}
 return reply(200,{ok:true})
 }
 if(p==='/api/member/verify'&&req.method==='POST'){
 if(!process.env.GC_OTP_SECRET)return reply(503,{});
 if(limited('verify:'+ip,25))return reply(429,{});
 let b;try{b=await read(req)}catch{return reply(400,{})}
 const email=typeof b?.email==='string'?b.email.trim().toLowerCase():'';
 if(email.length>254||typeof b?.pin!=='string'||!/^\d{6}$/.test(b.pin))return reply(400,{});
 const c=await pool.connect();let committed=false;try{await c.query('BEGIN');const {rows}=await c.query("SELECT c.* FROM member_codes c JOIN members m ON m.id=c.member_id WHERE m.email=$1 AND m.status<>'disabled' AND c.expires_at>now() AND c.attempts<5 FOR UPDATE OF c",[email]);const r=rows[0];if(!r){await c.query('ROLLBACK');return reply(401,{})}
 if(!timingSafeEqual(Buffer.from(r.code_hash,'hex'),Buffer.from(pinHash(r.challenge,b.pin),'hex'))){await c.query('UPDATE member_codes SET attempts=attempts+1 WHERE member_id=$1',[r.member_id]);await c.query('COMMIT');committed=true;return reply(401,{})}
 const token=randomBytes(32).toString('hex');await c.query('DELETE FROM member_codes WHERE member_id=$1',[r.member_id]);const changed=await c.query("UPDATE members SET email_verified_at=COALESCE(email_verified_at,now()) WHERE id=$1 AND status<>'disabled' RETURNING id",[r.member_id]);if(!changed.rowCount){await c.query('ROLLBACK');return reply(401,{})}
 await c.query("DELETE FROM member_sessions WHERE expires_at<=now() OR member_id=$1",[r.member_id]);await c.query("INSERT INTO member_sessions(token_hash,member_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[hash(token),r.member_id]);await c.query('COMMIT');committed=true;res.setHeader('Set-Cookie',cookie(token,2592000));return reply(200,{ok:true})
 }finally{if(!committed)await c.query('ROLLBACK').catch(()=>{});c.release()}
 }
 const token=(req.headers.cookie||'').match(/(?:^|;\s*)__Host-gc_member=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!token)return reply(401,{});
 if(p==='/api/member/logout'&&req.method==='POST'){await pool.query('DELETE FROM member_sessions WHERE token_hash=$1',[hash(token)]);res.setHeader('Set-Cookie',cookie('',0));return reply(200,{ok:true})}
 if(p==='/api/member/me'&&req.method==='GET'){const {rows}=await pool.query("SELECT m.full_name,m.email,m.status,m.email_verified_at FROM members m JOIN member_sessions s ON s.member_id=m.id WHERE s.token_hash=$1 AND s.expires_at>now() AND m.status<>'disabled'",[hash(token)]);return rows.length?reply(200,rows[0]):reply(401,{})}
 return reply(405,{})
}
