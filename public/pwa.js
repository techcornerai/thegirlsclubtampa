(()=>{
const es=()=>document.documentElement.lang==='es';
const words=(a,b)=>es()?a:b;
let registration,lastCheck=0,lastData=0,checking=false,refreshing=false;
const bar=document.createElement('div');bar.className='app-update';bar.hidden=true;
const msg=document.createElement('span'),apply=document.createElement('button');apply.type='button';bar.append(msg,apply);document.body.prepend(bar);
const pull=document.createElement('div');pull.className='app-pull';pull.hidden=true;pull.setAttribute('aria-hidden','true');document.body.append(pull);
function showUpdate(){msg.textContent=words('Nueva versión disponible','New version available');apply.textContent=words('Actualizar','Update');bar.hidden=false}
function data(){if(document.hidden||!navigator.onLine||Date.now()-lastData<1000)return;lastData=Date.now();window.dispatchEvent(new Event('gc:refresh'))}
async function check(force=false){if(checking||!navigator.onLine||(!force&&Date.now()-lastCheck<20000))return;checking=true;lastCheck=Date.now();try{const r=await fetch('/app-version.json?t='+Date.now(),{cache:'no-store'});if(r.ok){const v=await r.json();if(v.version!==document.body.dataset.appRelease)showUpdate()}}catch{}finally{checking=false}registration?.update().catch(()=>{})}
if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(r=>{registration=r;r.update().catch(()=>{})}).catch(()=>{})}
function resume(){if(!document.hidden){data();check()}}
document.addEventListener('visibilitychange',resume);window.addEventListener('pageshow',resume);window.addEventListener('focus',resume);window.addEventListener('online',resume);setInterval(resume,30000);resume();
function hasInput(){return Array.from(document.querySelectorAll('form input,form textarea,form select')).some(e=>e.type==='checkbox'||e.type==='radio'?e.checked!==e.defaultChecked:e.value!==e.defaultValue)||!!document.querySelector('form button:disabled')}
async function refresh(){if(refreshing)return;if(hasInput()&&!confirm(words('Hay datos sin guardar. ¿Actualizar la aplicación?','You have unsaved input. Refresh the app?')))return;refreshing=true;const button=document.getElementById('app-refresh');if(button)button.disabled=true;apply.disabled=true;const label=document.getElementById('app-refresh-label');if(label)label.textContent=words('Actualizando…','Refreshing…');try{await Promise.race([Promise.resolve(registration?.update()).catch(()=>{}),new Promise(r=>setTimeout(r,1000))])}finally{const u=new URL(location.href);u.searchParams.set('_refresh',Date.now().toString());location.replace(u.href)}}
document.getElementById('app-refresh')?.addEventListener('click',refresh);apply.addEventListener('click',refresh);
let start=null;document.addEventListener('touchstart',e=>{if(window.scrollY<=0&&e.touches.length===1&&!e.target.closest('input,textarea,select,button,a,[contenteditable]'))start={x:e.touches[0].clientX,y:e.touches[0].clientY};else start=null},{passive:true});
document.addEventListener('touchmove',e=>{if(!start)return;const dy=e.touches[0].clientY-start.y,dx=Math.abs(e.touches[0].clientX-start.x);if(dx>45||dy<0||window.scrollY>0){start=null;pull.hidden=true;return}pull.hidden=dy<45;pull.textContent=dy>105?words('Suelta para actualizar','Release to refresh'):words('Desliza para actualizar','Pull to refresh');start.ready=dy>105},{passive:true});
document.addEventListener('touchend',()=>{const ready=start?.ready;start=null;pull.hidden=true;if(ready){if(document.querySelector('#dashboard:not([hidden]),#account:not([hidden])')){data();check(true)}else refresh()}},{passive:true});document.addEventListener('touchcancel',()=>{start=null;pull.hidden=true},{passive:true});
})();