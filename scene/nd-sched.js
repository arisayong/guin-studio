/* ══════════════════════════════════════════════════════════════
   ⏰ nd-sched.js — หน้า "ตั้งเวลาโพสต์" Discord (แอดมิน + เมเนเจอร์) · ธ.ค. 2569
   คิวอยู่ที่ Cloudflare (บอทถามคิว · cloudflare-worker/worker.js คำสั่ง sched*) บอทโพสต์เองแม้ปิดเว็บ
   หน้านี้แค่แสดงและสั่งงานผ่าน callAppsScript · เวลาเป็นเวลาไทย (+7) เสมอ ไม่ขึ้นกับเครื่องที่เปิด
   ทดสอบ: ทดสอบระบบ/test-schedule.mjs (บอท) · mock-sched.js (หน้าเว็บ)
   ══════════════════════════════════════════════════════════════ */
(function(){
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=(f,d)=>{ try{ const v=f(); return v==null?d:v; }catch(e){ return d; } };
const canUse=()=>['admin','manager'].includes(safe(()=>currentUser.role,''));
const MIN=6e4, DAY=864e5, DN=['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'], DF=['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
const ST={wait:'รอโพสต์',sending:'กำลังโพสต์',off:'หยุดชั่วคราว',bad:'ไม่สำเร็จ',done:'โพสต์แล้ว'}, TABS=['wait','off','bad','done'];
let L=null, HIST={}, TICK=0, shift=0, err='', tab='all', open=new Set(), D=null, busy=false, loading=false, REF=null;   // REF = {rooms, tags:[{n,v,k}]}
const now=()=>Date.now()+shift, iso=t=>new Date(t+7*36e5).toISOString().slice(0,10), hm=t=>new Date(t+7*36e5).toISOString().slice(11,16), at=(d,h)=>Date.parse(d+'T'+h+':00+07:00');
const dText=t=>new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',weekday:'short',day:'numeric',month:'short',year:'2-digit'}).format(t);
const dRel=t=>({0:'วันนี้',1:'พรุ่งนี้','-1':'เมื่อวาน'})[Math.round((at(iso(t),'00:00')-at(iso(now()),'00:00'))/DAY)]||'';
const next=(days,time)=>{ for(let i=0;i<8;i++){ const d=iso(now()+i*DAY), t=at(d,time); if(t>now()&&days.includes(new Date(d+'T00:00Z').getUTCDay())) return t; } return 0; };
const rep=days=>days.length===7?'ทุกวัน':days.length===1?'ทุกวัน'+DF[days[0]]:'ทุก '+[...days].sort((a,b)=>(a||7)-(b||7)).map(d=>DN[d]).join(' ');
// แบ่งข้อความ — ต้องเหมือน schedSplit() ใน worker.js
function split(txt){ const N=1900, out=[]; let cur=''; const push=x=>{ if(x.trim()) out.push(x); };
  for(let line of String(txt||'').split('\n')){ while(line.length>N){ push(cur); cur=''; let k=line.lastIndexOf(' ',N); if(k<1500) k=N; if(/[\uD800-\uDBFF]/.test(line[k-1])) k--; push(line.slice(0,k)); line=line.slice(k); }
    if(cur.length+1+line.length>N){ push(cur); cur=line; } else cur=cur?cur+'\n'+line:line; }
  push(cur); return out; }
// "@ชื่อ" → รหัสแท็กที่ Discord เตือนได้จริง (ยศ <@&id> · คน <@id>) · ชื่อยาวก่อน กัน "@นักพากย์" กิน "@นักพากย์หญิง"
const reOf=T=>T.length?new RegExp('@('+T.map(t=>t.n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).sort((a,b)=>b.length-a.length).join('|')+')','g'):null;
const tagged=t=>{ const T=REF?REF.tags:[], re=reOf(T); return re?t.replace(re,(_,n)=>T.find(x=>x.n===n).v):t; };
const rich=t=>{ const T=[...(REF?REF.tags:[]).map(x=>({n:E(x.n)})),{n:'everyone'},{n:'here'}]; return E(t).replace(reOf(T),'<span class="sch-at">@$1</span>'); };
const unTag=t=>REF?t.replace(/<@&?\d+>/g,m=>{ const x=REF.tags.find(y=>y.v===m); return x?'@'+x.n:m; }):t;

const CSS=`
#sch{max-width:1000px;display:grid;grid-template-columns:minmax(0,1fr);gap:14px} #sch .btn,.sch-dlg .btn{justify-content:center;text-align:center} :root:not([data-theme="light"]) .sch-dlg{color-scheme:dark} #sch p,.sch-dlg p{margin:0} .sch-dim{color:var(--text2)} .sch-s{font-size:12.5px} .sch-n{font-variant-numeric:tabular-nums}
.sch-top{display:flex;flex-wrap:wrap;gap:10px;align-items:center} .sch-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin-right:auto;padding:2px}
.sch-tabs button{font:inherit;font-size:13px;border:1px solid var(--border2);background:var(--card);color:var(--text2);border-radius:99px;padding:6px 14px;min-height:38px;white-space:nowrap;cursor:pointer} .sch-tabs [aria-pressed=true],.sch-seg [aria-pressed=true],.sch-days [aria-pressed=true]{background:#1668b8;border-color:#1668b8;color:#fff}
.sch-list{display:grid;gap:10px;list-style:none;margin:0;padding:0} .sch-it{background:var(--card);border:1px solid var(--border2);border-radius:14px;display:grid;grid-template-columns:158px minmax(0,1fr);overflow:hidden}
.sch-when{background:var(--bg2);padding:14px 16px;display:flex;flex-direction:column;gap:2px;font-size:13.5px} .sch-when b{font-size:25px;line-height:1.15}
.sch-bd{padding:13px 16px;display:grid;gap:8px;min-width:0;font-size:14px} .sch-row{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center} .sch-st{font-weight:600;display:inline-flex;gap:7px;align-items:center} .sch-st:before{content:"";width:9px;height:9px;border-radius:50%;background:currentColor}
.sch-wait,.sch-sending{color:var(--accent2,#4db8ff)} .sch-done{color:var(--green)} .sch-bad{color:var(--red)} .sch-off{color:var(--text2)}
.sch-msg{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6} .sch-cut{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden} .sch-why{background:rgba(255,80,80,.1);border-radius:8px;padding:8px 11px;overflow-wrap:anywhere} .sch-at{background:rgba(88,101,242,.24);border-radius:4px;padding:0 3px}
.sch-acts{display:flex;flex-wrap:wrap;gap:6px} .sch-hist{margin:0;padding:8px 0 0;list-style:none;border-top:1px solid var(--border2)} .sch-none,.sch-warn{padding:18px;border:1px dashed var(--border2);border-radius:14px;background:var(--card);line-height:1.7} .sch-none{padding:38px 16px;text-align:center} .sch-warn{border-style:solid;border-left:4px solid var(--orange)}
.sch-dlg{background:var(--card);color:var(--text);border:1px solid var(--border2);border-radius:16px;width:min(920px,96vw);max-height:92vh;margin:auto;padding:0;overflow:auto;font:400 14px/1.55 Kanit,sans-serif} .sch-dlg .btn:disabled{opacity:.45;cursor:default} .sch-dlg::backdrop{background:rgba(0,0,0,.68)}
.sch-dh,.sch-df{position:sticky;background:var(--card);padding:14px 18px;display:flex;gap:10px;align-items:center;z-index:2} .sch-dh{top:0;border-bottom:1px solid var(--border2)} .sch-dh b{font-size:17px;margin-right:auto} .sch-df{bottom:0;border-top:1px solid var(--border2);justify-content:flex-end;flex-wrap:wrap} .sch-df p{margin-right:auto;flex:1;min-width:200px}
.sch-ed{display:grid;grid-template-columns:1fr 1fr;gap:20px;padding:18px} .sch-ed>div{display:grid;gap:15px;align-content:start;min-width:0} .sch-lb{display:block;font-weight:600;margin-bottom:5px}
.sch-dlg input,.sch-dlg select,.sch-dlg textarea{font:inherit;color:var(--text);width:100%;box-sizing:border-box;background:var(--bg2);border:1px solid var(--border2);border-radius:9px;padding:9px 11px;min-height:42px} .sch-dlg textarea{min-height:170px;resize:vertical;line-height:1.6}
.sch-seg{display:grid;grid-template-columns:1fr 1fr;background:var(--bg2);border-radius:10px;padding:3px} .sch-seg button,.sch-days button{font:inherit;color:var(--text2);border:1px solid transparent;background:none;border-radius:8px;min-height:42px;padding:0;cursor:pointer} .sch-days{display:grid;grid-template-columns:repeat(7,1fr);gap:5px} .sch-days button{border-color:var(--border2);background:var(--bg2);color:var(--text)}
.sch-two{display:grid;grid-template-columns:1fr 1fr;gap:10px} .sch-lnk{font:inherit;background:none;border:0;color:var(--accent2,#4db8ff);padding:8px 0;cursor:pointer}
.sch-pick{border:1px solid var(--border2);border-radius:10px;padding:10px;display:grid;gap:8px} .sch-pick div{display:flex;flex-wrap:wrap;gap:6px;max-height:170px;overflow:auto} .sch-pick div button{font:inherit;font-size:13px;color:var(--text);border:1px solid rgba(88,101,242,.5);background:rgba(88,101,242,.16);border-radius:99px;padding:5px 12px;min-height:36px;cursor:pointer}
.sch-dc{background:#313338;border-radius:12px;padding:14px;color:#dbdee1;max-height:360px;overflow:auto;display:grid;gap:12px} .sch-dc .m{display:grid;grid-template-columns:36px minmax(0,1fr);gap:10px} .sch-dc i{width:36px;height:36px;border-radius:50%;background:#1668e3;display:grid;place-content:center;color:#fff;font-style:normal;font-weight:700} .sch-dc small{color:#a3a8b0} .sch-dc .sch-at{background:rgba(88,101,242,.4);color:#d5dbff}
.sch-dlg [hidden],#sch [hidden]{display:none!important} #sch :focus-visible,.sch-dlg :focus-visible{outline:2px solid var(--accent2,#4db8ff);outline-offset:2px}
@media(max-width:700px){.sch-it{grid-template-columns:1fr}.sch-when{flex-direction:row;align-items:baseline;gap:10px;padding:10px 14px;flex-wrap:wrap}.sch-when b{font-size:20px}.sch-ed{grid-template-columns:1fr}.sch-dlg{width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0;border:0;margin:0}.sch-acts .btn{min-height:42px}.sch-df p{flex-basis:100%}.sch-df .btn{flex:1;min-height:44px}.sch-top .btn{flex:1;min-height:44px}.sch-tabs{flex-basis:100%}}`;

async function load(quiet){ if(!canUse()) return draw(); if(loading) return; loading=true; if(!quiet){ err=''; draw(); }
  try{ const r=await callAppsScript({action:'schedList'}); shift=r.now-Date.now(); TICK=r.tick; HIST={}; r.hist.forEach(h=>(HIST[h.parent]=HIST[h.parent]||[]).push(h.at)); L=r.posts.map(p=>({...p,days:String(p.days||'').split('').map(Number)})); err=''; }
  catch(e){ const m=String(e&&e.message||e); if(!quiet||!L) err=/ไม่รู้จักคำสั่ง/.test(m)?'บอทใน Cloudflare ยังเป็นโค้ดรุ่นเก่า ต้องวางโค้ดใหม่ก่อน':m; }
  loading=false; draw(); }
// Discord จำกัดการถามรายชื่อเซิร์ฟเวอร์ราววินาทีละครั้ง (ทั้งห้องและยศต้องถามก่อน) → เรียกทีละอย่าง โดนจำกัดก็รอแล้วลองใหม่
async function ask(action){ for(let i=0;;i++) try{ return await callAppsScript({action}); }catch(e){ if(i>=4||!/ถี่เกินไป/.test(e.message)) throw e; await new Promise(r=>setTimeout(r,1200+i*800)); } }
let refP=null;
const loadRef=()=>REF?Promise.resolve(REF):refP||(refP=readRef().finally(()=>{ refP=null; }));
async function readRef(){ const c=await ask('discordChannels'), r=await ask('discordRoles');
  const tags=r.roles.map(x=>({n:String(x.name).trim(),v:'<@&'+x.id+'>',k:'ยศ'})).filter(t=>t.n), names=new Set(tags.map(t=>t.n)), ids=new Set();
  safe(()=>getAllStaff(),[]).forEach(s=>{ if(!s||!/^\d{15,22}$/.test(s.discordId||'')||ids.has(s.discordId)) return; let n=String(s.nickname||s.name||'').trim(); if(!n) return; if(names.has(n)) n+=' ('+String(s.name||s.discordName||s.discordId.slice(-4)).trim()+')'; if(names.has(n)) return; ids.add(s.discordId); names.add(n); tags.push({n,v:'<@'+s.discordId+'>',k:'คน'}); });
  return REF={rooms:c.channels,tags}; }

function draw(){ const b=$('sch'); if(!b) return; if(!canUse()){ b.innerHTML='<div class="sch-none">หน้านี้สำหรับแอดมินและเมเนเจอร์</div>'; return; }
  const adm=safe(()=>currentUser.role,'')==='admin';
  if(err&&!L){ b.innerHTML=`<div class="sch-warn" role="alert"><b>ยังใช้ตั้งเวลาโพสต์ไม่ได้</b><p>${E(err)}</p><p class="sch-dim">${adm?'ถ้ายังไม่เคยตั้งค่า ให้ทำตามไฟล์ "วิธีเปิดตั้งเวลาโพสต์.md" ในโฟลเดอร์ cloudflare-worker':'แจ้งแอดมินให้ตรวจการตั้งค่าบอท'}</p><p style="margin-top:10px"><button class="btn btn-blue btn-sm" data-a="reload">ลองใหม่</button></p></div>`; return; }
  if(!L){ b.innerHTML='<div class="sch-none sch-dim">กำลังโหลดคิวโพสต์…</div>'; return; }
  const late=now()-TICK>5*MIN, cnt=k=>L.filter(p=>p.st===k||(k==='wait'&&p.st==='sending')).length;
  const O={bad:0,sending:1,wait:1,off:2,done:3}, V=L.filter(p=>tab==='all'||p.st===tab||(tab==='wait'&&p.st==='sending')).sort((x,y)=>O[x.st]-O[y.st]||(['done','bad'].includes(x.st)?y.at-x.at:x.at-y.at));
  b.innerHTML=`${late?`<div class="sch-warn" role="alert"><b>บอทยังไม่ได้ตรวจคิว${TICK?'ตั้งแต่ '+dText(TICK)+' '+hm(TICK)+' น.':''}</b><p>โพสต์ที่ตั้งไว้จะยังไม่ออก ${adm?'ตรวจ Cron Trigger ใน Cloudflare (ถ้าเพิ่งเปิด รอได้ถึง 15 นาที)':'แจ้งแอดมินให้ตรวจบอท'}</p></div>`:''}${err?`<div class="sch-warn" role="alert">${E(err)}</div>`:''}
  <div class="sch-top"><div class="sch-tabs" role="group" aria-label="กรองตามสถานะ">${[['all','ทั้งหมด'],...TABS.map(k=>[k,ST[k]])].map(([k,l])=>`<button data-tab="${k}" aria-pressed="${tab===k}">${l} <span class="sch-n">${k==='all'?L.length:cnt(k)}</span></button>`).join('')}</div><button class="btn btn-outline" data-a="reload">${loading?'กำลังโหลด…':'รีเฟรช'}</button><button class="btn btn-blue" data-a="new">ตั้งโพสต์ใหม่</button></div>
  <ul class="sch-list">${V.map(p=>{ const R=p.days.length>0, o=open.has(p.id), h=HIST[p.id]||[], B=(a,l,c='btn-outline')=>`<button class="btn btn-sm ${c}" data-a="${a}" data-id="${E(p.id)}">${l}</button>`, n=split(p.msg).length;
    return `<li class="sch-it"><div class="sch-when"><b class="sch-n">${hm(p.at)}</b><span>${R?rep(p.days):dText(p.at)}</span><span class="sch-dim sch-s">${R?(p.st==='off'?'ไม่โพสต์จนกว่าจะกดทำต่อ':'ครั้งหน้า '+(dRel(p.at)||dText(p.at))):dRel(p.at)}</span></div>
    <div class="sch-bd"><div class="sch-row"><span class="sch-st sch-${p.st}">${ST[p.st]}</span><b>#${E(p.room)}</b><span class="sch-dim sch-s">${p.parent?'จากโพสต์ซ้ำ · ':''}ตั้งโดย ${E(p.by||'ไม่ทราบชื่อ')}${n>1?` · แบ่งส่ง ${n} ส่วน`:''}</span></div>
    ${p.why?`<p class="sch-why">${E(p.why)}</p>`:''}<p class="sch-msg ${o?'':'sch-cut'}">${rich(o?p.msg:p.msg.replace(/\n\s*\n/g,'\n'))}</p>
    ${o&&R?`<ul class="sch-hist sch-s">${h.slice(0,10).map(t=>`<li class="sch-dim">${dText(t)} ${hm(t)} น. <span class="sch-done">โพสต์แล้ว</span></li>`).join('')||'<li class="sch-dim">ยังไม่เคยโพสต์</li>'}</ul>`:''}
    <div class="sch-acts">${p.st==='bad'?B('retry',p.sent?'ส่งส่วนที่เหลือ':'โพสต์ตอนนี้','btn-blue'):''}${['wait','off','bad'].includes(p.st)&&!p.sent?B('edit',p.st==='bad'?'แก้ไขหรือเลื่อนเวลา':'แก้ไข'):''}${p.st==='wait'?B('pause','หยุดชั่วคราว'):p.st==='off'?B('play','ทำต่อ','btn-blue'):''}${B('open',o?'ย่อ':R?'ดูข้อความและประวัติ':'ดูทั้งหมด')}${['wait','off'].includes(p.st)?B('del','ยกเลิกโพสต์'):p.st==='bad'?B('del','ลบรายการ'):''}</div></div></li>`; }).join('')
    ||`<li class="sch-none"><p>${tab==='all'?'ยังไม่มีโพสต์ที่ตั้งเวลาไว้':'ไม่มีโพสต์ในสถานะนี้'}</p>${tab==='all'?'<p class="sch-dim">กด "ตั้งโพสต์ใหม่" เพื่อเริ่ม</p>':''}</li>`}</ul>
  ${TICK&&!late?`<p class="sch-dim sch-s">บอทตรวจคิวล่าสุด ${hm(TICK)} น. ตรวจทุก 1 นาที · เก็บประวัติ 60 วัน</p>`:''}`; }

/* ── ตั้งใหม่ / แก้ไข ── */
async function edit(p){ if(busy) return; busy=true; const nb=$('sch').querySelector('[data-a=new]'); if(!REF&&nb){ nb.disabled=true; nb.textContent='กำลังโหลดรายชื่อห้อง…'; } try{ await loadRef(); }catch(e){ toast('โหลดรายชื่อห้องและยศไม่ได้: '+e.message,'error'); return; }finally{ busy=false; draw(); }
  const tm=at(iso(now()+DAY),'10:00'), R=!!(p&&p.days.length), t=p&&!R?(p.at>now()?p.at:at(iso(now()+DAY),hm(p.at))):tm;
  D={ id:p?p.id:(Date.now().toString(36)+Math.random().toString(36).slice(2,6)).slice(0,12), ver:p?p.ver:0, off:p&&p.st==='off', channel:p?p.channel:'', msg:p?p.msg:'', mode:R?'rep':'one', days:R?[...p.days]:[1], date:iso(t), time:R?p.time:hm(t) }; D.old=JSON.stringify(D);
  const d=$('sch-dlg'), miss=D.channel&&!REF.rooms.some(r=>r.id===D.channel);
  d.innerHTML=`<div class="sch-dh"><b id="sch-dt">${p?'แก้ไขโพสต์':'ตั้งโพสต์ใหม่'}</b><button class="btn btn-outline btn-sm" data-x>ปิด</button></div><div class="sch-ed"><div>
  <div><label class="sch-lb" for="sch-room">ห้องที่จะโพสต์</label><select id="sch-room"><option value="">เลือกห้อง</option>${miss?`<option value="${E(D.channel)}" selected>#${E(p.room)} (บอทมองไม่เห็นห้องนี้แล้ว)</option>`:''}${REF.rooms.map(r=>`<option value="${E(r.id)}" ${r.id===D.channel?'selected':''}>#${E(r.name)}</option>`).join('')}</select></div>
  <div><label class="sch-lb" for="sch-msg">ข้อความ</label><textarea id="sch-msg" placeholder="พิมพ์ข้อความที่จะให้บอทโพสต์">${E(D.msg)}</textarea><div class="sch-row"><button class="sch-lnk" id="sch-tagb" aria-expanded="false">แท็กคนหรือยศ</button><span class="sch-dim sch-s sch-n" id="sch-cnt" style="margin-left:auto"></span></div>
  <div class="sch-pick" id="sch-pick" hidden><input id="sch-q" aria-label="ค้นชื่อคนหรือยศ" placeholder="ค้นชื่อคนหรือยศ"><div id="sch-tags"></div></div></div></div>
  <div><div><span class="sch-lb">โพสต์เมื่อไหร่</span><div class="sch-seg" id="sch-mode"><button data-m="one">ครั้งเดียว</button><button data-m="rep">โพสต์ซ้ำ</button></div></div>
  <div id="sch-dw"><span class="sch-lb">วันที่โพสต์ซ้ำ</span><div class="sch-days" id="sch-days">${[1,2,3,4,5,6,0].map(x=>`<button data-d="${x}" aria-label="วัน${DF[x]}">${DN[x]}</button>`).join('')}</div><button class="sch-lnk" id="sch-all7">เลือกทุกวัน</button></div>
  <div class="sch-two"><div id="sch-datew"><label class="sch-lb" for="sch-date">วันที่</label><input type="date" id="sch-date" min="${iso(now())}" value="${D.date}"></div><div><label class="sch-lb" for="sch-time">เวลาไทย</label><input type="time" id="sch-time" value="${D.time}"></div></div>
  <div><span class="sch-lb">หน้าตาใน Discord</span><div class="sch-dc" id="sch-pv"></div></div></div></div>
  <div class="sch-df"><p id="sch-sum" aria-live="polite"></p><button class="btn btn-outline" data-x>ไม่บันทึก</button><button class="btn btn-blue" id="sch-save">${p?'บันทึกการแก้ไข':'ตั้งเวลาโพสต์'}</button></div>`;
  tags(''); sync(); d.showModal(); if(!p) $('sch-room').focus(); }
function tags(q){ q=q.trim().toLowerCase(); $('sch-tags').innerHTML=REF.tags.map((t,i)=>t.n.toLowerCase().includes(q)?`<button data-t="${i}">@${E(t.n)} <span class="sch-dim sch-s">${t.k}</span></button>`:'').join('')||'<span class="sch-dim">ไม่พบชื่อนี้ คนที่จะแท็กได้ต้องผูกบัญชี Discord แล้ว</span>'; }
const runAt=()=>D.mode==='rep'?(D.days.length&&D.time?next(D.days,D.time):0):(D.date&&D.time?at(D.date,D.time):0);
const problem=n=>!D.channel?'เลือกห้องก่อน':!D.msg.trim()?'พิมพ์ข้อความก่อน':n>10?'ข้อความยาวเกินไป ตัดให้เหลือไม่เกิน 10 ส่วน':D.mode==='rep'&&!D.days.length?'เลือกวันอย่างน้อย 1 วัน':!runAt()?'ใส่วันและเวลาให้ครบ':runAt()<=now()?'เวลานี้ผ่านไปแล้ว เลือกเวลาใหม่':'';
function sync(){ D.channel=$('sch-room').value; D.msg=$('sch-msg').value; D.date=$('sch-date').value; D.time=$('sch-time').value; const n=split(tagged(D.msg.trim())), t=runAt(), e=problem(n.length), room=(REF.rooms.find(r=>r.id===D.channel)||{}).name;
  $('sch-mode').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===D.mode)); $('sch-days').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',D.days.includes(+b.dataset.d)));
  $('sch-dw').hidden=D.mode!=='rep'; $('sch-datew').hidden=D.mode==='rep'; $('sch-cnt').textContent=D.msg.length.toLocaleString()+' ตัวอักษร'+(n.length>1?` แบ่งส่ง ${n.length} ส่วนตามลำดับ`:'');
  $('sch-pv').innerHTML=n.map((x,i)=>`<div class="m"><i>G</i><div><b>Guin BOT</b> <small>${t?hm(t):''}${n.length>1?` ส่วนที่ ${i+1} จาก ${n.length}`:''}</small><div class="sch-msg">${rich(unTag(x))}</div></div></div>`).join('')||'<small>พิมพ์ข้อความแล้วจะเห็นตัวอย่างตรงนี้</small>';
  const s=$('sch-sum'); s.textContent=e||(D.mode==='rep'?rep(D.days)+' เวลา '+D.time+' น. ครั้งแรก '+dText(t):'โพสต์ '+dText(t)+' เวลา '+D.time+' น.')+' ที่ #'+(room||'')+(D.off?' (ยังหยุดชั่วคราวอยู่)':''); s.className=e?'sch-dim':''; $('sch-save').disabled=!!e||busy; }
function shut(){ if(busy) return; const {old,...r}=D; if(JSON.stringify(r)===old||confirm('ยังไม่ได้บันทึก ปิดแล้วข้อความที่แก้จะหาย')) $('sch-dlg').close(); }
async function save(){ if(busy||problem(split(tagged(D.msg.trim())).length)) return; const msg=D.msg.trim(), btn=$('sch-save'), lb=btn.textContent;
  if(/@(everyone|here)\b/.test(msg)&&!confirm('ข้อความนี้แท็กทุกคนในเซิร์ฟเวอร์ ตั้งเวลาต่อไหม')) return;
  busy=true; btn.disabled=true; btn.textContent='กำลังบันทึก…'; let fail='';
  try{ await callAppsScript({action:'schedSave',byName:safe(()=>currentUser.nickname||currentUser.name||currentUser.email,''),post:{id:D.id,ver:D.ver,channel:D.channel,msg,content:tagged(msg),...(D.mode==='rep'?{days:D.days,time:D.time}:{at:runAt()})}}); }
  catch(e){ fail=e.message==='Failed to fetch'?'ต่อบอทไม่ได้ ตรวจอินเทอร์เน็ตแล้วกดบันทึกอีกครั้ง (กดซ้ำไม่ทำให้โพสต์ซ้อน)':e.message; }
  busy=false; btn.textContent=lb; sync(); if(fail){ const s=$('sch-sum'); s.textContent=fail; s.className='sch-bad'; return; }
  safe(()=>logAudit('discord.schedule',D.ver?'แก้ไข':'ตั้งใหม่',msg.slice(0,80))); $('sch-dlg').close(); tab='all'; toast(D.ver?'บันทึกการแก้ไขแล้ว':'ตั้งเวลาแล้ว บอทจะโพสต์ให้เอง','success'); await load(true); }
async function act(a,id,btn){ const p=L.find(x=>x.id===id); if(!p) return; if(a==='edit') return edit(p); if(a==='open'){ open.has(id)?open.delete(id):open.add(id); return draw(); }
  if(a==='play'&&!p.days.length&&p.at<=now()){ toast('เลยเวลาเดิมแล้ว เลือกเวลาใหม่ก่อน','warn'); return edit(p); }
  if(a==='retry'&&!confirm((p.sent?'ส่งเฉพาะส่วนที่ยังไม่ได้ส่ง':'โพสต์ข้อความนี้ตอนนี้')+' ไปที่ #'+p.room+' ใช่ไหม')) return;
  if(a==='del'&&!confirm(p.st==='bad'?'ลบรายการนี้ออกจากหน้านี้ ใช่ไหม':p.days.length?'ยกเลิกโพสต์ซ้ำนี้ทุกครั้งที่เหลือ ใช่ไหม':'ยกเลิกโพสต์นี้ ใช่ไหม')) return;
  if(busy) return; busy=true; btn.disabled=true; const A={pause:['schedPause','หยุดชั่วคราวแล้ว'],play:['schedResume','กลับมาทำงานแล้ว'],del:['schedDelete',p.st==='bad'?'ลบแล้ว':'ยกเลิกแล้ว'],retry:['schedRetry','โพสต์แล้ว']}[a];
  try{ await callAppsScript({action:A[0],id}); toast(A[1],'success'); if(a!=='pause'&&a!=='play') safe(()=>logAudit('discord.schedule',A[1],p.msg.slice(0,80))); }catch(e){ toast('ไม่สำเร็จ: '+e.message,'error'); }
  busy=false; await load(true); }

function ensurePage(){ if($('page-nd-sched')) return; const mc=document.querySelector('.main-content'); if(!mc) return;
  const st=document.createElement('style'); st.textContent=CSS; document.head.append(st);
  const pg=document.createElement('div'); pg.id='page-nd-sched'; pg.className='page hidden';
  pg.innerHTML='<div class="page-header"><div class="page-title">ตั้งเวลาโพสต์ Discord</div><div class="page-subtitle">บอทโพสต์ให้ตามเวลาไทย แม้ปิดคอมอยู่</div></div><div id="sch"></div><dialog class="sch-dlg" id="sch-dlg" aria-labelledby="sch-dt"></dialog>';
  mc.append(pg); let was=false;
  new MutationObserver(()=>{ const on=!pg.classList.contains('hidden'); if(on&&!was){ REF=null; load(); if(canUse()) loadRef().then(draw,()=>{}); } if(!on&&was&&$('sch-dlg').open) $('sch-dlg').close(); was=on; }).observe(pg,{attributes:true,attributeFilter:['class']});
  setInterval(()=>{ if(was&&!document.hidden&&!busy&&!$('sch-dlg').open) load(true); },30000);
  $('sch').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.tab){ tab=b.dataset.tab; return draw(); } const a=b.dataset.a; if(a==='reload') return load(); if(a==='new') return edit(); if(a) act(a,b.dataset.id,b); });
  const d=$('sch-dlg'); d.addEventListener('cancel',e=>{ e.preventDefault(); shut(); }); d.addEventListener('input',e=>e.target.id==='sch-q'?tags(e.target.value):sync());
  d.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||busy) return; const s=b.dataset; if('x' in s) return shut(); if(b.id==='sch-save') return save();
    if(s.m) D.mode=s.m; if(s.d){ const n=+s.d; D.days=D.days.includes(n)?D.days.filter(x=>x!==n):[...D.days,n].sort(); } if(b.id==='sch-all7') D.days=[0,1,2,3,4,5,6];
    if(b.id==='sch-tagb'){ const h=$('sch-pick').hidden=!$('sch-pick').hidden; b.setAttribute('aria-expanded',!h); if(!h) $('sch-q').focus(); }
    if(s.t){ const m=$('sch-msg'), i=m.selectionStart, pre=i&&!/\s$/.test(m.value.slice(0,i))?' ':''; m.setRangeText(pre+'@'+REF.tags[+s.t].n+' ',i,m.selectionEnd,'end'); m.focus(); }
    sync(); }); }
window.NDSCHED={split,load};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',ensurePage); else ensurePage();
})();
