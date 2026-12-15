import http from 'node:http';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {validate} from './validation.mjs';
import {startMailer} from './mail.mjs';
import {member} from './member.mjs';
import {admin} from './admin.mjs';
import {publicEvent} from './public-event.mjs';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:3000,statement_timeout:5000});
const page=await readFile(new URL('./join.html',import.meta.url));
const origin='https://thegirlsclubtampa.com';
const limits=new Map();
const timer=setInterval(()=>{const now=Date.now();for(const [k,v] of limits)if(v.until<=now)limits.delete(k)},60000);timer.unref();
function limited(ip){const now=Date.now();let x=limits.get(ip);if(!x||x.until<=now){if(limits.size>=10000)return true;x={count:0,until:now+600000};limits.set(ip,x)}return ++x.count>8}
function send(res,status,body,type='application/json; charset=utf-8'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; worker-src 'self'; manifest-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(body)}
const json=(r,s,o)=>send(r,s,JSON.stringify(o));
const server=http.createServer(async(req,res)=>{
 try{
 if(await publicEvent(req,res,pool,send,json))return;
 if(await admin(req,res,pool,send,json))return;
 if(await member(req,res,pool,send,json))return;
 const path=new URL(req.url,'http://localhost').pathname;
 if(req.method==='GET'&&path==='/health'){await pool.query('SELECT 1');return json(res,200,{status:'ok'})}
 if(req.method==='GET'&&(path==='/join'||path==='/join/'))return send(res,200,page,'text/html; charset=utf-8');
 if(req.method!=='POST'||path!=='/api/members/register')return json(res,404,{error:'Not found'});
 if(![origin,'https://www.thegirlsclubtampa.com'].includes(req.headers.origin))return json(res,403,{error:'Request not allowed'});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return json(res,415,{error:'Unsupported content type'});
 if(limited(req.headers['x-real-ip']||req.socket.remoteAddress))return json(res,429,{error:'Please try again in a few minutes.'});
 let data='',size=0;for await(const chunk of req){size+=chunk.length;if(size>8192){json(res,413,{error:'Request too large'});return}data+=chunk.toString('utf8')}
 let input;try{input=JSON.parse(data)}catch{return json(res,400,{error:'Invalid request'})}
 const v=validate(input);if(!v)return json(res,400,{error:'Please check your details and consent.'});
 await pool.query("WITH inserted AS (INSERT INTO members (full_name,email,phone) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING id) INSERT INTO notification_outbox (member_id,kind) SELECT id,kind FROM inserted CROSS JOIN (VALUES ('owner'),('member')) AS kinds(kind)",[v.name,v.email,v.phone]);
 return json(res,200,{ok:true});
 }catch(e){console.error('Registration service error:',e.code||e.name);if(!res.headersSent)json(res,503,{error:'Service temporarily unavailable. Please try again.'});else res.end()}
});
server.requestTimeout=15000;server.headersTimeout=10000;
server.listen(3600,'127.0.0.1');
const mailTimer=startMailer(pool);
process.on('SIGTERM',()=>{clearInterval(mailTimer);server.close(()=>pool.end().finally(()=>process.exit(0)))});
