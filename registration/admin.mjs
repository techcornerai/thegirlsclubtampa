import {readFile} from 'node:fs/promises';
import {createHash,timingSafeEqual,randomBytes,scryptSync} from 'node:crypto';
const page=await readFile(new URL('./admin.html',import.meta.url));
const sessions=new Map(),failures=new Map();
const digest=v=>createHash('sha256').update(v).digest();
const equal=(a,b)=>timingSafeEqual(digest(a),digest(b));
const ttl=8*3600000;
const cookie=(v,age)=>'__Host-gc_admin='+v+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
function session(req){const t=(req.headers.cookie||'').match(/(?:^|;\s*)__Host-gc_admin=([a-f0-9]{64})(?:;|$)/)?.[1];const key=t&&digest(t).toString('hex');return key&&sessions.get(key)>Date.now()?key:null}
setInterval(()=>{const n=Date.now();for(const [k,v] of sessions)if(v<=n)sessions.delete(k);for(const [k,v] of failures)if(v.until<=n)failures.delete(k)},60000).unref();
async function body(req){let n=0;const chunks=[];for await(const c of req){n+=c.length;if(n>4096)throw Error('size');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
function csvCell(v){let s=String(v??'');if(/^[\s]*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export async function admin(req,res,pool,send,json){
 const url=new URL(req.url,'http://localhost'),p=url.pathname;
 if(p!=='/admin'&&p!=='/admin/'&&!p.startsWith('/api/admin/'))return false;
 const reply=(s,o)=>json(res,s,o);
 if(p==='/admin'||p==='/admin/'){if(req.method!=='GET')reply(405,{error:'Method not allowed'});else send(res,200,page,'text/html; charset=utf-8');return true}
 if(req.method==='POST'&&(!['https://thegirlsclubtampa.com','https://www.thegirlsclubtampa.com'].includes(req.headers.origin)||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))){reply(403,{error:'Forbidden'});return true}
 if(p==='/api/admin/login'&&req.method==='POST'){
 const ip=req.headers['x-real-ip']||req.socket.remoteAddress,n=Date.now();let v=failures.get(ip);if(!v||v.until<n){if(failures.size>=10000){reply(429,{error:'Try later'});return true}v={count:0,until:n+900000};failures.set(ip,v)}
 if(++v.count>5){reply(429,{error:'Try later'});return true}
 const configured=process.env.GC_ADMIN_HASH||'',salt=process.env.GC_ADMIN_SALT||'';
 if(!/^[a-f0-9]{128}$/.test(configured)||!/^[a-f0-9]{32}$/.test(salt)){reply(503,{error:'Admin not configured'});return true}
 let b;try{b=await body(req)}catch{reply(400,{error:'Invalid request'});return true}
 if(typeof b?.password!=='string'||b.password.length>256||!equal(scryptSync(b.password,salt,64).toString('hex'),configured)){reply(401,{error:'Invalid password'});return true}
 if(sessions.size>=1000){reply(503,{error:'Try later'});return true}
 const token=randomBytes(32).toString('hex');sessions.set(digest(token).toString('hex'),n+ttl);failures.delete(ip);res.setHeader('Set-Cookie',cookie(token,28800));reply(200,{ok:true});return true
 }
 const key=session(req);if(!key){reply(401,{error:'Unauthorized'});return true}
 if(p==='/api/admin/logout'&&req.method==='POST'){sessions.delete(key);res.setHeader('Set-Cookie',cookie('',0));reply(200,{ok:true});return true}
 if(p==='/api/admin/members'&&req.method==='GET'){
 const q=(url.searchParams.get('q')||'').slice(0,120),status=url.searchParams.get('status')||'',offset=Math.min(1000000,Math.max(0,parseInt(url.searchParams.get('offset'))||0));
 const where="WHERE ($1='' OR strpos(lower(full_name),lower($1))>0 OR strpos(lower(email),lower($1))>0 OR strpos(phone,$1)>0) AND ($2='' OR status=$2)";
 const [members,counts,mail,total]=await Promise.all([pool.query("SELECT id,full_name,email,phone,status,created_at FROM members "+where+" ORDER BY id DESC LIMIT 50 OFFSET $3",[q,status,offset]),pool.query("SELECT status,count(*)::int AS count FROM members GROUP BY status"),pool.query("SELECT count(*) FILTER(WHERE sent_at IS NOT NULL)::int AS sent,count(*) FILTER(WHERE sent_at IS NULL AND attempts<8)::int AS queued,count(*) FILTER(WHERE sent_at IS NULL AND attempts>=8)::int AS failed FROM notification_outbox"),pool.query("SELECT count(*)::int AS count FROM members "+where,[q,status])]);reply(200,{members:members.rows,counts:counts.rows,mail:mail.rows[0],total:total.rows[0].count});return true
 }
 if(p==='/api/admin/export'&&req.method==='GET'){const {rows}=await pool.query('SELECT id,full_name,email,phone,status,created_at FROM members ORDER BY id DESC LIMIT 100000');res.setHeader('Content-Disposition','attachment; filename="girlsclub-members.csv"');send(res,200,'\uFEFF'+['id,full_name,email,phone,status,created_at',...rows.map(r=>[r.id,r.full_name,r.email,r.phone,r.status,r.created_at.toISOString()].map(csvCell).join(','))].join('\r\n'),'text/csv; charset=utf-8');return true}
 reply(404,{error:'Not found'});return true
}
