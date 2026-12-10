/* ══════════════════════════════════════════════════════════════════
   🧾 nd-acct.js — หน้า "งานบัญชี" (นักบัญชี + แอดมินใช้หน้าเดียวกัน)
   • ดึงผลจากระบบเดิม (ใบสำคัญจ่าย · 50 ทวิ · รอบรายเดือน · งวดรับเงิน · ค่าใช้จ่ายบริษัท) มาเช็กเป็นขั้น ๆ ต่อเดือน
   • นักบัญชี = ทีมงานที่แอดมินติ๊กให้ (admin_config/accountants/<uid> = true) · ดูได้ทั้งหมด แก้/จ่ายเงินไม่ได้
   • สิ่งที่นักบัญชีบันทึกได้: ✓ ตรวจแล้ว / หมายเหตุ / ไฟล์แนบ (misc/acct_<YYYY-MM>) และ "คำขอให้เจ้าของโอน" (misc/payreqs)
   ══════════════════════════════════════════════════════════════════ */
(function(){
const $=id=>document.getElementById(id);
const safe=(f,d)=>{ try{ const v=f(); return v===undefined?d:v; }catch(e){ return d; } };
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const B=n=>safe(()=>fmtB(n),'฿'+(+n||0).toLocaleString());
const arr=v=>Array.isArray(v)?v.filter(Boolean):Object.values(v||{}).filter(Boolean);
const iso=v=>safe(()=>_anyDateIso(v),String(v||'').slice(0,10));
const ym=v=>{ const s=String(v||''); if(!s) return ''; return iso(s).slice(0,7); };
const TM=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const mLabel=k=>{ const [y,m]=String(k).split('-'); return TM[(+m||1)-1]+' '+((+y||0)+543); };
const isAdm=()=>safe(()=>currentUser.role==='admin',false);
const isAcct=()=>isAdm()||safe(()=>!!currentUser.acct,false);
const me=()=>safe(()=>currentUser.nickname||currentUser.email,'');
const SSO_RATE=0.05;
// 🛡️ ฐานค่าจ้างสูงสุดของประกันสังคม "ตามช่วงเวลา" (acct_cfg.ssoCaps = [{from:'YYYY-MM', cap}])
//    ค่าตั้งต้น: ถึง ธ.ค. 2568 = 15,000 · ตั้งแต่ ม.ค. 2569 = 17,500 (ตามกฎกระทรวงที่ปรับเพดานค่าจ้าง) · แก้/เพิ่มช่วงใหม่ได้ที่ปุ่ม "แก้"
function ssoCapFor(M){
  const cfg=(D&&D.cfg)||{}, L=(Array.isArray(cfg.ssoCaps)?cfg.ssoCaps:[]).filter(x=>x&&x.from&&+x.cap>0).sort((a,b)=>String(a.from).localeCompare(String(b.from)));
  const hit=L.filter(x=>x.from<=M).pop();
  if(hit) return {cap:+hit.cap, note:'ใช้ตั้งแต่ '+mLabel(hit.from)};
  if(+cfg.ssoCap>0 && !L.length) return {cap:+cfg.ssoCap, note:'ค่าที่ตั้งไว้'};
  return M>='2026-01'?{cap:17500, note:'ค่าตั้งต้น ตั้งแต่ ม.ค. 2569'}:{cap:15000, note:'ค่าตั้งต้น ก่อนปี 2569'};
}

const lk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');   // เดือนตามเวลาไทยในเครื่อง
const NOWM=()=>lk(new Date());
let MONTH=NOWM(), YEAR=+MONTH.slice(0,4), SEL=new Set(), D=null, A={}, OPEN=new Set(['s1']), BUSY=false, HIST={};

/* ── ข้อมูล ── */
// ⚡ โหลดพร้อมกันทุกก้อน (เดิมรอทีละก้อน ~12 รอบ) · จำข้อมูลหลักไว้ 5 นาที · สลับเดือนไม่ต้องโหลดใหม่
let BASE=null, BASE_AT=0, MON_AT=0;
const K=async k=>{ try{ return await fbLoadKeyed(k); }catch(e){ return null; } };
async function loadBase(force){
  if(BASE && !force && Date.now()-BASE_AT<300000) return;
  const db=safe(()=>_fbDatabase,null), out={vouchers:[],invoices:[],receipts:[],projects:[],priv:{}}, jobs=[];
  if(isAdm() || !db){   // แอดมิน = ใช้ข้อมูลที่โหลดไว้แล้ว · ไม่มีฐานข้อมูล (เดโม่) = ใช้ในเครื่อง
    out.vouchers=arr(safe(()=>getDocsStore('vouchers'),[])); out.invoices=arr(safe(()=>getDocsStore('invoices'),[])); out.receipts=arr(safe(()=>getDocsStore('receipts'),[]));
    out.projects=arr(safe(()=>getProjects(),[]));
  } else {
    jobs.push(db.ref('docs').get().then(sn=>{ const d=sn.val()||{}; out.vouchers=arr(d.vouchers); out.invoices=arr(d.invoices); out.receipts=arr(d.receipts); })
      .catch(()=>{ out.err='อ่านเอกสารไม่ได้ — แอดมินต้องอัปเดตกฎ Firebase (สิทธิ์นักบัญชี)'; }));
    const lp=arr(safe(()=>getProjects(),[]));   // เมเนเจอร์มีโปรเจกต์ในเครื่องอยู่แล้ว → ไม่ต้องโหลดซ้ำ
    if(lp.length) out.projects=lp; else jobs.push(db.ref('projects').get().then(sn=>{ out.projects=arr(sn.val()); }).catch(()=>{}));
    jobs.push(db.ref('staffPrivate').get().then(sn=>{ out.priv=sn.val()||{}; }).catch(()=>{}));
  }
  jobs.push(K('wht_docs').then(v=>{ out.wht=arr(v); }), K('company_expenses').then(v=>{ out.exp=arr(v); }),
            K('payroll_profiles').then(v=>{ out.payroll=v||{}; }), K('acct_cfg').then(v=>{ out.cfg=v||{}; }), K('acct_drive').then(v=>{ out.drive=v||{}; }));
  await Promise.all(jobs);
  BASE=out; BASE_AT=Date.now();
}
// สถานะงานบัญชี 6 เดือนล่าสุด (ไฟล์เล็ก ดึงพร้อมกัน)
const yearMonths=y=>Array.from({length:12},(_,i)=>y+'-'+String(i+1).padStart(2,'0'));
const YEAR_AT={};
async function loadMonths(force){
  if(!force && YEAR_AT[YEAR] && Date.now()-YEAR_AT[YEAR]<60000) return;
  const ks=yearMonths(YEAR).filter(k=>k<=NOWM()); const vals=await Promise.all(ks.map(k=>K('acct_'+k)));
  ks.forEach((k,i)=>{ HIST[k]=vals[i]||{}; }); YEAR_AT[YEAR]=Date.now(); MON_AT=Date.now();
}
// ปีที่มีข้อมูล (ตั้งแต่ปีแรกที่มีใบสำคัญจ่าย/50 ทวิ ถึงปีนี้)
function years(){ const now=new Date().getFullYear(); let mn=now;
  if(D){ [...D.vouchers.map(v=>v.date||v.createdAt), ...D.wht.map(w=>w.payDate), ...D.exp.map(x=>x.date)].forEach(d=>{ const y=+ym(d).slice(0,4); if(y>2000&&y<mn) mn=y; }); }
  const out=[]; for(let y=now;y>=mn;y--) out.push(y); return out; }
async function load(force){ await Promise.all([loadBase(force), loadMonths(force)]); D=BASE; A=HIST[MONTH]||{}; }
function lastMonths(n){ const out=[], d=new Date(); d.setDate(1); for(let i=0;i<n;i++){ out.push(lk(d)); d.setMonth(d.getMonth()-1); } return out; }
async function saveA(){ A.updatedAt=new Date().toISOString(); A.by=me(); HIST[MONTH]=A; try{ await fbSaveKeyed('acct_'+MONTH, A); }catch(e){ toast('บันทึกไม่สำเร็จ: '+e.message,'error'); } }
const staffOf=id=>{ const s=safe(()=>getStaffById(id),null)||{}; const p=(D.priv||{})[id]||{}; return Object.assign({}, s, s.profile||{}, p, p.profile||{}); };
const taxOfItem=it=>{ if(it.taxPct!=null&&it.taxPct!=='') return +it.taxPct||0; const p=D.projects.find(x=>x.id===it.projId); return p?(parseFloat((p.tax||{})[String(it.slot||'').split('-')[0]])||0):0; };
function vStats(v){ let g=0,t=0; (v.items&&v.items.length?v.items:[{amount:v.amount}]).forEach(it=>{ const a=+it.amount||0, p=taxOfItem(it); g+=a; t+=it.taxAmt!=null?(+it.taxAmt||0):(a-Math.round(a*(1-p/100))); }); return {gross:g, tax:t, net:g-t}; }

/* ── คำนวณแต่ละขั้น ── */
function compute(Mx){
  const M=Mx||MONTH, vs=D.vouchers.filter(v=>!v.cancelled&&ym(v.date||v.createdAt)===M);
  const rounds=[1,2].map(r=>{ const L=vs.filter(v=>((+iso(v.date||v.createdAt).slice(8,10))<=15)===(r===1));
    return {r, list:L, people:new Set(L.map(v=>v.staffId)).size, wht:L.filter(v=>v.whtNo).length, needWht:L.filter(v=>vStats(v).tax>0).length,
      sent:L.filter(v=>v.emailStatus==='sent').length, noMail:L.filter(v=>v.emailStatus==='noemail'||v.emailStatus==='failed').length,
      net:L.reduce((a,v)=>a+vStats(v).net,0)}; });
  const salaried=Object.entries(D.payroll||{}).filter(([,p])=>p&&(p.payType==='salary'||p.payType==='hybrid')&&!(p.salaryFrom&&M<p.salaryFrom)).map(([id,p])=>{ const s=staffOf(id), base=parseFloat(p.baseSalary)||0, cap=ssoCapFor(M).cap;
    return {id, name:s.nickname||s.name||id, base, allow:parseFloat(p.allowance)||0, sso:Math.round(Math.min(base,cap)*SSO_RATE)}; });
  const missing=[]; const seen=new Set();
  vs.forEach(v=>{ const s=staffOf(v.staffId), st=vStats(v), n=s.nickname||s.name||v.staffNickname||v.staffId;
    if(st.tax>0 && !seen.has(v.staffId)){ seen.add(v.staffId); const lack=[]; if(!(s.taxId||s.taxid||s.idCard)) lack.push('เลขผู้เสียภาษี'); if(!(s.addr||s.address)) lack.push('ที่อยู่'); if(lack.length) missing.push({who:n, what:lack.join(' + ')+' (ใช้ใน 50 ทวิ)'}); }
    if(v.emailStatus==='noemail') missing.push({who:n, what:'อีเมล — ส่งใบสำคัญจ่าย '+v.docNo+' ไม่ได้'});
    if(v.emailStatus==='failed') missing.push({who:n, what:'ส่งเมลไม่สำเร็จ '+v.docNo+' (ส่งซ้ำได้ที่หน้าเอกสาร)'}); });
  const inc=[]; D.projects.forEach(p=>(arr(p.income)).forEach(r=>{ if(r.paidAt&&ym(r.paidAt)===M) inc.push({client:p.client||'(ไม่ระบุลูกค้า)', code:safe(()=>projCode(p),'')||p.name, amount:+r.amount||0, wht:+r.wht||0}); }));
  const byClient={}; inc.forEach(x=>{ const c=byClient[x.client]=byClient[x.client]||{client:x.client, codes:new Set(), amount:0, wht:0}; c.codes.add(x.code); c.amount+=x.amount; c.wht+=x.wht; });
  const receipts=D.receipts.filter(r=>ym(r.date||r.createdAt)===M), invoices=D.invoices.filter(r=>ym(r.date||r.createdAt)===M);
  const exp=D.exp.filter(x=>ym(x.date)===M);
  const wht=D.wht.filter(d=>ym(d.payDate)===M), pnd1=wht.filter(d=>String(d.incomeType)==='401'), pnd3=wht.filter(d=>String(d.incomeType)!=='401');
  const sum=a=>a.reduce((s,d)=>s+(+d.tax||0),0);
  return {vs, rounds, salaried, missing, clients:Object.values(byClient), receipts, invoices, exp, wht, pnd1, pnd3,
    t:{income:inc.reduce((a,x)=>a+x.amount,0), team:vs.reduce((a,v)=>a+vStats(v).net,0), wht:sum(wht), pnd3:sum(pnd3), pnd1:sum(pnd1), exp:exp.reduce((a,x)=>a+(+x.amount||0),0),
       sso:salaried.reduce((a,x)=>a+x.sso*2,0), salary:salaried.reduce((a,x)=>a+x.base+x.allow,0)}};
}

/* ── หน้าจอ ── */
const CSS=`
#nd-acct-body{max-width:1180px}
.ac-mo{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.ac-mo button{font-family:Kanit;border:1px solid var(--border2);background:var(--bg2);color:var(--text);border-radius:10px;padding:5px 12px;cursor:pointer;font-size:12.5px;text-align:center;line-height:1.3}
.ac-mo button small{display:block;font-size:10px;color:var(--text2)} .ac-mo button.on{background:var(--accent);border-color:var(--accent);color:#fff} .ac-mo button.on small{color:#dfe9ff}
.ac-mo button.done{border-color:rgba(0,223,160,.45)} .ac-mo button.done small{color:var(--green)}
.ac-mo{display:grid;grid-template-columns:repeat(12,1fr)} @media(max-width:900px){.ac-mo{grid-template-columns:repeat(6,1fr)}}
.ac-mo button{position:relative;padding:6px 4px 5px}
.ac-sel{position:absolute;top:1px;left:4px;font-size:12px;line-height:1;color:var(--text2)} .ac-sel.on{color:var(--green)}
.ac-yr{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px} .ac-yr select{width:auto;padding:5px 30px 5px 10px;margin:0}
.ac-prog{position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:6000;display:flex;align-items:center;justify-content:center}
.ac-prog>div{background:var(--card);border:1px solid var(--border2);border-radius:16px;padding:18px 20px;width:min(420px,92vw);font-family:Kanit}
.ac-bar{height:8px;border-radius:5px;background:var(--bg2);overflow:hidden;margin:10px 0} .ac-bar i{display:block;height:100%;background:var(--accent);transition:width .2s}
.ac-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:12px} @media(max-width:800px){.ac-kpi{grid-template-columns:1fr 1fr}}
.ac-kpi div{background:var(--bg2);border:1px solid var(--border2);border-radius:12px;padding:10px 12px} .ac-kpi small{color:var(--text2);font-size:11px;display:block} .ac-kpi b{font-size:18px}
.ac-card{background:var(--card);border:1px solid var(--border2);border-radius:14px;margin-bottom:12px;overflow:hidden}
.ac-st{border-top:1px solid var(--border2)} .ac-st:first-child{border-top:0}
.ac-sh{display:grid;grid-template-columns:30px 1fr auto auto;gap:10px;align-items:center;padding:11px 14px;cursor:pointer}
.ac-sh:hover{background:rgba(255,255,255,.025)}
.ac-ic{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:14px;background:var(--bg2)}
.ac-st.ok .ac-ic{background:rgba(0,223,160,.18)} .ac-st.warn .ac-ic{background:rgba(255,158,0,.2)}
.ac-sh b{font-weight:600} .ac-sh small{display:block;color:var(--text2);font-size:11.5px}
.ac-pill{font-size:11px;border-radius:8px;padding:2px 8px;font-weight:600;white-space:nowrap}
.ac-g{background:rgba(0,223,160,.15);color:var(--green)} .ac-o{background:rgba(255,158,0,.15);color:var(--orange)} .ac-n{background:var(--bg2);color:var(--text2)}
.ac-sb{display:none;padding:2px 14px 14px 54px} .ac-st.open .ac-sb{display:block}
@media(max-width:700px){.ac-sb{padding-left:14px}}
.ac-sb table{width:100%;border-collapse:collapse;font-size:12.5px} .ac-sb th{text-align:left;color:var(--text2);font-weight:600;font-size:11.5px;padding:5px 6px;border-bottom:1px solid var(--border2)} .ac-sb td{padding:5px 6px;border-bottom:1px solid var(--border2)}
.ac-sb td.r,.ac-sb th.r{text-align:right;font-variant-numeric:tabular-nums}
.ac-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}
.ac-chk{display:inline-flex;gap:6px;align-items:center;font-size:12.5px;border:1px solid var(--border2);border-radius:9px;padding:4px 10px;cursor:pointer;background:var(--bg2)}
.ac-chk.on{border-color:rgba(0,223,160,.5);color:var(--green)}
.ac-mut{color:var(--text2);font-size:12px}
.ac-trk td.c,.ac-trk th.c{text-align:center}
`;
function ensurePage(){
  if($('page-nd-acct')) return;
  const mc=document.querySelector('.main-content'); if(!mc) return;
  if(!$('ac-css')){ const st=document.createElement('style'); st.id='ac-css'; st.textContent=CSS; document.head.appendChild(st); }
  const d=document.createElement('div'); d.id='page-nd-acct'; d.className='page hidden';
  d.innerHTML=`<div class="page-header"><div class="page-title">🧾 งานบัญชี</div><div class="page-subtitle">เช็กงานบัญชีรายเดือนจากข้อมูลจริงของระบบ · โหลดเอกสาร · ส่งคำขอให้เจ้าของโอนภาษี/ประกันสังคม</div></div><div id="nd-acct-body"></div>`;
  mc.appendChild(d);
  new MutationObserver(()=>{ if(!d.classList.contains('hidden')) open(); }).observe(d,{attributes:true,attributeFilter:['class']});
}
async function open(force){ const b=$('nd-acct-body'); if(!b) return;
  if(!isAcct()){ b.innerHTML='<div class="ac-mut" style="padding:40px;text-align:center">🔒 สำหรับนักบัญชีและแอดมิน</div>'; return; }
  if(BUSY) return; BUSY=true; if(!D) b.innerHTML='<div class="ac-mut" style="padding:30px">กำลังโหลดข้อมูลบัญชี…</div>';
  try{ if(D && !force) render(); await load(force); render(); }catch(e){ b.innerHTML='<div class="ac-mut" style="padding:30px">โหลดไม่สำเร็จ: '+E(e.message)+'</div>'; } finally{ BUSY=false; } }
const stepDone=k=>!!(A.steps&&A.steps[k]);
// 💼 ค่าตอบแทนพนักงาน (แอดมินตั้งที่เทมเพลตราคา) + ค่าเมเนเจอร์ / ค่านายหน้าจากโปรเจกต์ที่ส่งงานเดือนนี้
function empPay(){ const PR=D.payroll||{}, ST=safe(()=>getAllStaff(),[])||[], seen=new Set(), emps=ST.filter(s=>s&&s.id&&(s.employee||s.category==='manager')&&!seen.has(s.id)&&seen.add(s.id));
  if(!emps.length) return ''; const T={project:'ฟรีแลนซ์ (ต่องาน)', salary:'เงินเดือน', hybrid:'เงินเดือน + ต่องาน'}, nm=id=>{ const s=ST.find(x=>x.id===id); return s?(s.nickname||s.name):id; };
  const jobs={}; (safe(()=>getProjects(),[])||[]).forEach(p=>{ if(!p||p.projStatus==='cancelled'||String(p.deadline||p.date||'').slice(0,7)!==MONTH) return;
    (p.workers||[]).forEach(w=>{ if(!w||String(w.slot||'').split('-')[0]!=='mgr') return; (jobs[w.id]=jobs[w.id]||[]).push({p, w}); }); });
  return `<div style="margin-top:12px"><b>💼 ค่าตอบแทนพนักงาน</b> <span class="ac-mut">(ตั้งโดยเจ้าของ · งานที่ส่ง ${E(mLabel(MONTH))})</span></div>
   <table><tr><th>พนักงาน</th><th>แบบ</th><th class="r">เงินเดือน</th><th class="r">ค่าเมเนเจอร์/งาน</th><th>งานเดือนนี้</th><th class="r">รวมต่องาน</th></tr>${emps.map(s=>{ const x=PR[s.id]||{}, J=jobs[s.id]||[], tot=J.reduce((a,j)=>a+(+j.w.amount||0),0);
     return `<tr><td>${E(s.nickname||s.name)}</td><td>${E(T[x.payType||'project']||'')}${x.salaryFrom&&MONTH<x.salaryFrom?` <span class="ac-pill ac-o">เริ่ม ${E(x.salaryFrom)}</span>`:''}</td><td class="r">${x.baseSalary?B(x.baseSalary):'—'}</td><td class="r">${x.jobFee?B(x.jobFee):'—'}</td>
       <td style="font-size:12px">${J.map(j=>`${E(safe(()=>projDisp(j.p),j.p.name||''))} ${j.w.slot==='mgr-comm'?`<b style="color:#1fb57a">+${E(j.w.commPct||String(j.w.comment||'').replace(/[^\d.]/g,''))}% ค่านายหน้า</b>`:'ค่าเมเนเจอร์'} ${B(j.w.amount)}`).join('<br>')||'—'}</td><td class="r">${tot?B(tot):'—'}</td></tr>`; }).join('')}</table>`; }
function render(){ const b=$('nd-acct-body'); if(!b||!D) return; const C=compute();
  const chk=(k,lbl)=>`<span class="ac-chk ${stepDone(k)?'on':''}" onclick="ACCT.tick('${k}')">${stepDone(k)?'✅':'⬜'} ${lbl||'ตรวจแล้ว'}${stepDone(k)?` <small class="ac-mut">${E(A.steps[k].by||'')} ${E(String(A.steps[k].at||'').slice(5,10))}</small>`:''}</span>`;
  const st=(k,ic,title,src,pill,cls,body)=>`<div class="ac-st ${stepDone(k)?'ok':cls||''} ${OPEN.has(k)?'open':''}"><div class="ac-sh" onclick="ACCT.tog('${k}')"><div class="ac-ic">${stepDone(k)?'✓':ic}</div><div><b>${title}</b><small>${src}</small></div>${pill}<span class="ac-mut">${OPEN.has(k)?'▾':'▸'}</span></div><div class="ac-sb">${body}<div class="ac-row">${chk(k)}</div></div></div>`;
  const P=(t,c)=>`<span class="ac-pill ${c||'ac-n'}">${t}</span>`;
  const steps=['s1','s2','s3','s4','s5','s6'], done=steps.filter(stepDone).length;
  // 1 รอบจ่ายทีมงาน
  const s1=`<table><tr><th>รอบ</th><th class="r">คน</th><th class="r">ใบสำคัญจ่าย</th><th class="r">50 ทวิ</th><th class="r">ส่งเมลแล้ว</th><th class="r">โอนสุทธิ</th></tr>${C.rounds.map(r=>`<tr><td>${r.r===1?'1–15':'16–สิ้นเดือน'} ${E(mLabel(MONTH))}</td><td class="r">${r.people}</td><td class="r">${r.list.length}</td><td class="r">${r.wht}/${r.needWht}</td><td class="r">${r.sent}/${r.list.length}</td><td class="r">${B(r.net)}</td></tr>`).join('')}</table>
    <div class="ac-row"><button class="btn btn-sm btn-outline" onclick="ACCT.zip()">⬇️ ใบสำคัญจ่ายทั้งเดือน (ZIP)</button><button class="btn btn-sm btn-outline" onclick="VBATCH.open()">⬇️ เลือกโหลดตามวัน</button><button class="btn btn-sm btn-outline" onclick="ACCT.csvPay()">⬇️ สรุปการโอนจ่าย (Excel/CSV)</button></div>`;
  const s1ok=C.vs.length&&C.rounds.every(r=>r.wht>=r.needWht);
  // 2 เงินเดือน
  const s2=C.salaried.length?`<table><tr><th>พนักงาน</th><th class="r">เงินเดือน</th><th class="r">ค่าอื่น</th><th class="r">สปส. ลูกจ้าง 5%</th><th class="r">สปส. นายจ้าง 5%</th></tr>${C.salaried.map(x=>`<tr><td>${E(x.name)}${x.base?'':' <span class="ac-pill ac-o">ยังไม่ใส่เงินเดือน</span>'}</td><td class="r">${B(x.base)}</td><td class="r">${B(x.allow)}</td><td class="r">${B(x.sso)}</td><td class="r">${B(x.sso)}</td></tr>`).join('')}</table>
    <div class="ac-mut" style="margin-top:6px">ฐานคำนวณประกันสังคมสูงสุด ${B(ssoCapFor(MONTH).cap)} <span class="ac-mut">(${E(ssoCapFor(MONTH).note)})</span> ${isAcct()?`<a href="javascript:void 0" onclick="ACCT.cap()">แก้</a>`:''} · บันทึกจ่ายจริงที่หน้า "รอบจ่ายรายเดือน"</div>`
    :'<div class="ac-mut">ยังไม่มีพนักงานประเภท "เงินเดือนประจำ/ผสม" — ตั้งได้ที่หน้ารอบจ่ายรายเดือน › ประเภทจ่าย/โบนัส</div>';
  // 3 ข้อมูลที่ขาด
  const s3=C.missing.length?`<table><tr><th>ของใคร</th><th>ขาดอะไร</th></tr>${C.missing.map(m=>`<tr><td>${E(m.who)}</td><td>${E(m.what)}</td></tr>`).join('')}</table><div class="ac-row"><button class="btn btn-sm btn-outline" onclick="ACCT.copyMissing()">📋 คัดลอกรายการ (ส่งให้แอดมิน/ทีมงาน)</button></div>`:'<div class="ac-mut">✅ ข้อมูลครบ</div>';
  // 4 รายรับ & 50 ทวิลูกค้า
  const cw=A.clientWht||{};
  const s4=`${C.clients.length?`<table><tr><th>ลูกค้า</th><th>งาน</th><th class="r">รับเงิน</th><th class="r">ถูกหัก</th><th>50 ทวิ จากลูกค้า</th></tr>${C.clients.map(c=>{ const g=cw[c.client]||{}; return `<tr><td><b>${E(c.client)}</b></td><td class="ac-mut">${E([...c.codes].join(', '))}</td><td class="r">${B(c.amount)}</td><td class="r">${B(c.wht)}</td><td>${!c.wht?'<span class="ac-mut">ไม่หัก</span>':g.got?`✅ ได้รับ${g.url?` · <a href="${E(g.url)}" target="_blank">เปิด</a>`:''}`:`<span class="ac-pill ac-o">รอ</span> <button class="btn btn-xs btn-outline" onclick="ACCT.clientWht('${E(encodeURIComponent(c.client))}')">📎 แนบ/ได้รับแล้ว</button>`}</td></tr>`; }).join('')}</table>`:'<div class="ac-mut">ไม่มีงวดรับเงินที่ลงวันรับเงินในเดือนนี้</div>'}
    <div class="ac-mut" style="margin-top:6px">ใบแจ้งหนี้ ${C.invoices.length} · ใบเสร็จ ${C.receipts.length} ใบในเดือนนี้</div>`;
  const s4wait=C.clients.filter(c=>c.wht&&!(cw[c.client]||{}).got).length;
  // 5 ค่าใช้จ่าย
  const ef=A.expFiles||{};
  const s5=C.exp.length?`<table><tr><th>วันที่</th><th>รายการ</th><th>หมวด</th><th class="r">ยอด</th><th>ใบเสร็จ</th></tr>${C.exp.map(x=>{ const f=ef[x.id]; return `<tr><td>${E(iso(x.date).slice(8,10)+'/'+iso(x.date).slice(5,7))}</td><td>${E(x.label||'')}</td><td class="ac-mut">${E(x.cat||'')}</td><td class="r">${B(x.amount)}</td><td>${f?`✅ <a href="${E(f.url)}" target="_blank">เปิด</a>`:`<button class="btn btn-xs btn-outline" onclick="ACCT.expFile('${E(x.id)}')">📎 แนบ</button>`}</td></tr>`; }).join('')}</table>`:'<div class="ac-mut">ไม่มีค่าใช้จ่ายบริษัทในเดือนนี้ (แอดมินบันทึกที่หน้าสรุปการเงิน › ค่าใช้จ่ายบริษัท)</div>';
  const s5miss=C.exp.filter(x=>!ef[x.id]).length;
  // 6 ภาษี + ประกันสังคม
  const fl=A.filed||{};
  const fileRow=(k,lbl,amt,extra)=>`<tr><td>${lbl}</td><td class="r">${B(amt)}</td><td>${extra||''}</td><td>${amt>0?`<button class="btn btn-xs btn-outline" onclick="ACCT.payReq('${k}',${amt})">💳 ขอให้เจ้าของโอน</button>`:'<span class="ac-mut">ไม่มียอด</span>'}</td><td>${fl[k]?`✅ ${fl[k].url?`<a href="${E(fl[k].url)}" target="_blank">ใบเสร็จการยื่น</a>`:'ยื่นแล้ว'}`:`<button class="btn btn-xs btn-outline" onclick="ACCT.filed('${k}')">📎 ยื่นแล้ว + แนบใบเสร็จ</button>`}</td></tr>`;
  const s6=`<table><tr><th>รายการ</th><th class="r">ยอด</th><th>ไฟล์</th><th>จ่าย</th><th>ยื่นแล้ว</th></tr>
    ${fileRow('pnd3',`ภ.ง.ด.3 — หัก ณ ที่จ่ายบุคคล (${C.pnd3.length} ใบ)`,C.t.pnd3,`<button class="btn btn-xs btn-outline" onclick="ACCT.csvWht('pnd3')">⬇️ ใบแนบ</button>`)}
    ${fileRow('pnd1',`ภ.ง.ด.1 — เงินเดือน (${C.pnd1.length} ใบ)`,C.t.pnd1,C.pnd1.length?`<button class="btn btn-xs btn-outline" onclick="ACCT.csvWht('pnd1')">⬇️ ใบแนบ</button>`:'')}
    ${fileRow('sso',`ประกันสังคม (${C.salaried.length} คน · ลูกจ้าง+นายจ้าง)`,C.t.sso,'')}
    </table><div class="ac-mut" style="margin-top:6px">ภ.ง.ด.1/3/53 ยื่นภายในวันที่ 7 ของเดือนถัดไป (ยื่นออนไลน์ +8 วัน) · ประกันสังคมภายในวันที่ 15 · ภ.ง.ด.53 = ใช้เมื่อจ่ายนิติบุคคลแล้วหัก ณ ที่จ่าย</div>`;
  const allOk=done===steps.length;
  const trk=isAdm()?`<div class="ac-card"><div style="padding:10px 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--border2)"><b>👑 ติดตามงานบัญชี</b><span class="ac-mut">ขั้นที่นักบัญชีติ๊ก "ตรวจแล้ว" · ปี ${YEAR+543}</span><button class="btn btn-xs btn-outline" style="margin-left:auto" onclick="ACCT.setAcct()">👤 ตั้งนักบัญชี</button></div>
    <div style="padding:8px 14px;overflow:auto"><table class="ac-trk" style="width:100%;border-collapse:collapse;font-size:12.5px"><tr><th style="text-align:left">เดือน</th>${['รอบจ่าย','เงินเดือน','ข้อมูลขาด','รายรับ','ค่าใช้จ่าย','ภาษี/สปส.'].map(x=>`<th class="c">${x}</th>`).join('')}<th class="c">ส่งบริษัท/ปิดเดือน</th></tr>
    ${yearMonths(YEAR).filter(k=>k<=NOWM()).reverse().map(k=>{ const h=HIST[k]||{}; return `<tr><td>${E(mLabel(k))}</td>${steps.map(s=>`<td class="c">${h.steps&&h.steps[s]?'<span style="color:var(--green)">✓</span>':'<span class="ac-mut">—</span>'}</td>`).join('')}<td class="c">${h.closedAt?'<span style="color:var(--green)">✓ '+E(String(h.closedAt).slice(5,10))+'</span>':'<span class="ac-mut">—</span>'}</td></tr>`; }).join('')}</table></div></div>`:'';
  b.innerHTML=`${D.err?`<div class="ac-card" style="padding:12px 14px;border-color:rgba(255,64,64,.4)">⚠️ ${E(D.err)}</div>`:''}
   <div class="ac-yr"><select class="form-input form-select" onchange="ACCT.year(+this.value)">${years().map(y=>`<option value="${y}"${y===YEAR?' selected':''}>ปี ${y+543}</option>`).join('')}</select>
     <span class="ac-mut">กดเดือน = เปิดดู · ติ๊ก ☐ = เลือกโหลดเอกสาร</span>
     <span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-sm btn-outline" onclick="ACCT.dlYear()">⬇️ เอกสารทั้งปี ${YEAR+543}</button><button class="btn btn-sm ${SEL.size?'btn-blue':'btn-outline'}" ${SEL.size?'':'disabled style="opacity:.5"'} onclick="ACCT.dlSel()">⬇️ เดือนที่ติ๊ก (${SEL.size})</button>${SEL.size?'<button class="btn btn-sm btn-outline" onclick="ACCT.selClear()">ล้าง</button>':''}<button class="btn btn-sm btn-outline" onclick="ACCT.reload()" title="โหลดข้อมูลใหม่">🔄</button></span></div>
   <div class="ac-mo">${yearMonths(YEAR).map(k=>{ const fut=k>NOWM(), h=HIST[k]||{}, n=steps.filter(s=>h.steps&&h.steps[s]).length;
      return `<button class="${k===MONTH?'on':''} ${h.closedAt?'done':''}" ${fut?'disabled style="opacity:.35;cursor:default"':`onclick="ACCT.month('${k}')"`}>${fut?'':`<span class="ac-sel ${SEL.has(k)?'on':''}" onclick="event.stopPropagation();ACCT.sel('${k}')">${SEL.has(k)?'☑':'☐'}</span>`}${TM[+k.slice(5,7)-1]}<small>${fut?'—':h.closedAt?'✓ ปิดแล้ว':n?n+'/6':'—'}</small></button>`; }).join('')}</div>
   <div class="ac-kpi"><div><small>รายรับ (รับเงินแล้ว)</small><b style="color:var(--green)">${B(C.t.income)}</b></div><div><small>จ่ายทีมงาน (โอนสุทธิ)</small><b>${B(C.t.team)}</b></div><div><small>ภาษีหัก ณ ที่จ่าย (ต้องนำส่ง)</small><b style="color:var(--orange)">${B(C.t.wht)}</b></div><div><small>ค่าใช้จ่ายบริษัท</small><b>${B(C.t.exp)}</b></div></div>
   ${(()=>{ const dv=drv(), y=dv.years&&dv.years[YEAR], mo=drMonth(MONTH);
      const openLinks=`${dv.root?`<a class="btn btn-sm btn-outline" href="${E(dv.root.link)}" target="_blank">📁 เปิด Drive บัญชี</a>`:''}${mo?`<a class="btn btn-sm btn-outline" href="${E(mo.link)}" target="_blank">📁 โฟลเดอร์ ${E(mLabel(MONTH))}</a>`:''}`;
      if(!isAdm()) return dv.root?`<div class="ac-card" style="padding:10px 14px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>🗂️ Drive บัญชี</b><span class="ac-mut">ไฟล์ที่ได้รับมา (สลิป · 50 ทวิ ลูกค้า · ใบเสร็จ · ใบเสร็จการยื่น) วางไว้ที่นี่</span><span style="margin-left:auto;display:flex;gap:6px">${openLinks}</span></div>`:'';
      return `<div class="ac-card" style="padding:10px 14px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>🗂️ Drive บัญชี</b>
        <span class="ac-mut">${dv.root?('เจ้าของไดรฟ์: '+E(dv.owner||'บัญชีที่ตั้งค่า Drive ไว้')+(dv.sharedTo&&dv.sharedTo.length?' · แชร์ให้ '+E(dv.sharedTo.join(', ')):' · ยังไม่ได้แชร์ให้นักบัญชี')):'ยังไม่ได้สร้าง — สร้างในไดรฟ์หลักของแอดมิน (ตัวเดียวกับหน้า 📂 จัดไฟล์งาน)'}</span>
        <span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap">${openLinks}<button class="btn btn-sm ${y?'btn-outline':'btn-blue'}" onclick="ACCT.driveSetup()">${y?'🧹 จัดโฟลเดอร์ปี '+(YEAR+543)+' ให้เป็นแบบใหม่':'🗂️ สร้างโฟลเดอร์ปี '+(YEAR+543)}</button>${dv.root?'<button class="btn btn-sm btn-outline" onclick="ACCT.driveShare()">🔗 แชร์ให้นักบัญชี</button>':''}</span></div></div>`; })()}
   ${trk}
   <div class="ac-card">
    ${st('s1','💸','1. รอบจ่ายทีมงาน','มาจาก: หน้าเอกสาร › ใบสำคัญจ่ายทีม (ออกใบ & ส่งเมล)',C.vs.length?P(C.vs.length+' ใบ',s1ok?'ac-g':'ac-o'):P('ยังไม่มีใบ'),s1ok?'':'warn',s1)}
    ${st('s2','🗓️','2. เงินเดือนพนักงานประจำ','มาจาก: รอบจ่ายรายเดือน · ค่าตอบแทนพนักงาน (เทมเพลตราคา)',P(C.salaried.length+' คน'),'',s2+empPay())}
    ${st('s3','⚠️','3. ข้อมูลที่ยังขาด','ระบบรวมให้จากข้อ 1',C.missing.length?P('ขาด '+C.missing.length,'ac-o'):P('ครบ','ac-g'),C.missing.length?'warn':'',s3)}
    ${st('s4','💰','4. รายรับ & 50 ทวิ จากลูกค้า','มาจาก: งวดรับเงินในโปรเจกต์ · นับตามชื่อลูกค้า',s4wait?P('รอ 50 ทวิ '+s4wait,'ac-o'):P(C.clients.length+' ลูกค้า'),s4wait?'warn':'',s4)}
    ${st('s5','🧾','5. ค่าใช้จ่ายบริษัท','มาจาก: ค่าใช้จ่ายบริษัท · แนบใบเสร็จ',s5miss?P('ขาดใบเสร็จ '+s5miss,'ac-o'):P(C.exp.length+' รายการ'),s5miss?'warn':'',s5)}
    ${st('s6','🏛️','6. ภาษี + ประกันสังคม','ยอดจาก 50 ทวิ ที่ออกในเดือนนี้ · เจ้าของเป็นคนโอน',P(B(C.t.wht+C.t.sso)),'',s6)}
    <div class="ac-st"><div class="ac-sh" style="cursor:default"><div class="ac-ic">📤</div><div><b>7. ส่งบริษัทบัญชี & ปิดเดือน</b><small>${A.closedAt?'ปิดเดือนแล้ว โดย '+E(A.closedBy||'')+' · '+E(String(A.closedAt).slice(0,10)):'กดได้เมื่อติ๊ก "ตรวจแล้ว" ครบ 6 ขั้น'}</small></div>
     ${A.closedAt?P('✓ ปิดแล้ว','ac-g'):`<button class="btn btn-sm ${allOk?'btn-green':'btn-outline'}" ${allOk?'':'disabled style="opacity:.5"'} onclick="ACCT.close()">📤 ส่งแล้ว + ปิดเดือน</button>`}<span></span></div></div>
   </div>
   <div style="height:20px"></div>`;
}

/* ── ไฟล์ ── */
function dl(name, text){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['﻿'+text],{type:'text/csv;charset=utf-8'})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500); }
const csv=rows=>rows.map(r=>r.map(c=>{ const s=String(c==null?'':c); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }).join(',')).join('\n');
function pickFile(){ return new Promise(res=>{ const i=document.createElement('input'); i.type='file'; i.accept='image/*,.pdf'; i.onchange=()=>res(i.files[0]||null); i.click(); }); }
/* ── 🗂️ Drive บัญชี (ไดรฟ์หลักของแอดมิน = ตัวเชื่อม "📂 จัดไฟล์งาน" เดิม) ──
   Guin บัญชี › ปี 2569 › 10 ต.ค. 2569 › 01 สลิปโอนเงิน · 02 50ทวิ จากลูกค้า · 03 ใบเสร็จค่าใช้จ่าย · 04 ใบเสร็จการยื่นภาษี-สปส · 05 Statement ธนาคาร · 06 อื่นๆ
   เก็บรหัสโฟลเดอร์ที่ misc/acct_drive · ไฟล์เป็นของบัญชี Google ที่ตั้งค่าไว้ (เจ้าของไดรฟ์) เสมอ */
const DR_ROOT='Guin บัญชี (เอกสารบริษัท)';
const DR_SUB=['01 สลิปโอนเงิน','02 50ทวิ จากลูกค้า','03 ใบเสร็จค่าใช้จ่าย','04 ใบเสร็จการยื่นภาษี-สปส','05 Statement ธนาคาร','06 อื่นๆ'];
const KIND_SUB={wht_client:DR_SUB[1], expense:DR_SUB[2], tax:DR_SUB[3]};
const monName=k=>safe(()=>acctMonthName(k), k.slice(5,7)+' '+mLabel(k));   // "ตุลาคม" — ชื่อเดือนอย่างเดียว (อยู่ในโฟลเดอร์ปีแล้ว)
const drv=()=>(D&&D.drive)||{};
const drMonth=k=>{ const y=(drv().years||{})[k.slice(0,4)]; return y&&(y.months||{})[k]; };
async function saveDrive(){ try{ await fbSaveKeyed('acct_drive', D.drive); }catch(e){ toast('บันทึกข้อมูล Drive ไม่สำเร็จ: '+e.message,'error'); } }
async function drCall(payload){ if(typeof callDrive!=='function') throw new Error('ยังไม่ได้เชื่อม Google Drive'); return callDrive(payload); }
// แอดมิน: สร้างโฟลเดอร์หลัก + ปี (เดือน/หัวข้อสร้างเองตอนมีไฟล์อัป) · กดซ้ำ = จัดโฟลเดอร์เดิมให้เป็นแบบใหม่
//    เปลี่ยนชื่อเดือนเดิม "11 พ.ย. 2569" → "พฤศจิกายน" · หัวข้อที่สร้างไว้ล่วงหน้าแต่ยังว่าง → ย้ายลงถังขยะ (กู้คืนได้ 30 วัน)
async function driveSetupYear(y){
  if(!isAdm()) return; showLoader(true);
  try{
    D.drive=D.drive||{};
    if(!D.drive.root){ const r=await drCall({action:'create', parentId:'root', name:DR_ROOT}); D.drive.root={id:r.id, link:r.link}; }
    try{ const pg=await drCall({action:'ping'}); if(pg&&pg.email) D.drive.owner=pg.email; }catch(e){}
    D.drive.years=D.drive.years||{}; const old=D.drive.years[y]||{};
    const yf=await drCall({action:'create', parentId:D.drive.root.id, name:'ปี '+(y+543)});
    const yr=D.drive.years[y]={id:yf.id, link:yf.link, months:old.months||{}};
    let ren=0, trashed=0, oldScript=false;
    for(const [k,mo] of Object.entries(yr.months)){ if(!mo||!mo.id) continue;
      if(mo.name!==monName(k)){ try{ await drCall({action:'rename', id:mo.id, name:monName(k)}); mo.name=monName(k); ren++; }catch(e){ oldScript=true; } }
      for(const n of DR_SUB){ const sf=(mo.sub||{})[n]; if(sf&&sf.files) continue;
        try{ const r=await drCall({action:'trashEmpty', parentId:mo.id, name:n}); if(r&&r.trashed){ trashed++; if(mo.sub) delete mo.sub[n]; } }catch(e){ oldScript=true; break; } } }
    D.drive.updatedAt=new Date().toISOString();
    await saveDrive();
    toast('🗂️ Drive บัญชี ปี '+(y+543)+' พร้อมแล้ว'+(ren?' · เปลี่ยนชื่อเดือน '+ren:'')+(trashed?' · เก็บหัวข้อว่าง '+trashed+' โฟลเดอร์ลงถังขยะ':'')+(oldScript?' · ⚠️ อัปเดต Apps Script จัดไฟล์ไดรฟ์ ก่อน จึงจะจัดโฟลเดอร์เดิมได้':''), oldScript?'warn':'success'); render();
  }catch(e){ toast('สร้างโฟลเดอร์ไม่สำเร็จ: '+e.message+' (ตั้งค่า Drive ที่หน้า 📂 จัดไฟล์งาน › 🔧 ตั้งค่า Drive)','error'); }
  finally{ showLoader(false); }
}
// แอดมิน: แชร์โฟลเดอร์หลักให้ทุกบัญชีที่เป็นนักบัญชี (สิทธิ์แก้ไข)
async function driveShare(){
  if(!isAdm()||!drv().root) return; const db=safe(()=>_fbDatabase,null); if(!db) return;
  let users={}, acc={}; try{ users=(await db.ref('users').get()).val()||{}; acc=(await db.ref('admin_config/accountants').get()).val()||{}; }catch(e){ toast('อ่านรายชื่อนักบัญชีไม่ได้: '+e.message,'error'); return; }
  const emails=Object.keys(acc).filter(u=>acc[u]===true&&users[u]&&users[u].email).map(u=>users[u].email);
  if(!emails.length){ toast('ยังไม่มีนักบัญชี — ติ๊ก "🧾 นักบัญชี" ในโปรไฟล์ทีมงานก่อน','warn'); return; }
  showLoader(true);
  try{ const r=await drCall({action:'share', folderId:drv().root.id, emails}); D.drive.sharedTo=emails; D.drive.sharedAt=new Date().toISOString(); await saveDrive();
    toast('🔗 แชร์ให้ '+emails.join(', ')+(r.failed&&r.failed.length?' · ไม่สำเร็จ '+r.failed.length:''),'success'); render(); }
  catch(e){ toast('แชร์ไม่สำเร็จ: '+e.message,'error'); } finally{ showLoader(false); }
}
// อัปไฟล์เข้าโฟลเดอร์ย่อยของเดือน · คืน {url, name}
async function upFile(kind, base){
  const mo=drMonth(MONTH), subName=KIND_SUB[kind]||DR_SUB[5];
  if(!mo && !isAdm()){ toast('ยังไม่มีโฟลเดอร์ของเดือนนี้ใน Drive บัญชี — แจ้งแอดมิน (โฟลเดอร์จะถูกสร้างเมื่อแอดมินอัปไฟล์ครั้งแรก)','warn'); return null; }
  if(!isAdm()){   // นักบัญชี: เปิดโฟลเดอร์ใน Drive แล้ววางไฟล์เอง (โฟลเดอร์แชร์ให้แล้ว) → ติ๊กว่าแนบแล้ว
    window.open(mo.link,'_blank');
    return confirm('เปิดโฟลเดอร์ "'+monName(MONTH)+'" ใน Google Drive แล้ว\nวางไฟล์ในโฟลเดอร์ "'+subName+'"\n\nกด OK เมื่อวางไฟล์เรียบร้อย')?{url:mo.link, name:'(วางใน Drive)'}:null; }
  const f=await pickFile(); if(!f) return null;
  showLoader(true);
  try{
    const data=await new Promise(r=>{ const fr=new FileReader(); fr.onload=e=>r(e.target.result); fr.onerror=()=>r(''); fr.readAsDataURL(f); });
    const name=(base+'_'+f.name).replace(/[\\\/:*?"<>|\s]+/g,'_');
    const up=await acctUpload(name, data, MONTH, subName, f.type||'application/octet-stream');   // เดือน/หัวข้อยังไม่มี → สร้างให้ตอนนี้
    D.drive=(await fbLoadKeyed('acct_drive'))||D.drive;
    toast('☁️ อัปขึ้น Drive แล้ว · '+monName(MONTH)+' › '+subName,'success'); return {url:up.url, name:f.name};
  }catch(e){ toast('อัปไฟล์ไม่สำเร็จ: '+e.message,'error'); return null; }
  finally{ showLoader(false); }
}

// ── ข้อความ CSV ของ 1 เดือน ──
function csvPayText(C){ const rows=[['วันที่','เลขที่ใบสำคัญจ่าย','ชื่อเล่น','ชื่อ-นามสกุล','เลขผู้เสียภาษี','ยอดก่อนหัก','หัก ณ ที่จ่าย','โอนสุทธิ','ธนาคาร','เลขบัญชี','เลข 50 ทวิ','ส่งเมล']];
  C.vs.forEach(v=>{ const s=staffOf(v.staffId), t=vStats(v); rows.push([iso(v.date), v.docNo, s.nickname||v.staffNickname||'', ((s.name||v.staffName||'')+' '+(s.lastName||v.staffLastName||'')).trim(), s.taxId||s.taxid||'', t.gross, t.tax, t.net, v.bank||s.bank||'', v.account||s.account||'', v.whtNo||'', v.emailStatus||'']); });
  return csv(rows); }
function csvWhtText(C,k){ const L=k==='pnd1'?C.pnd1:C.pnd3; const rows=[['ลำดับ','เลขประจำตัวผู้เสียภาษี','ชื่อผู้มีเงินได้','ที่อยู่','วันที่จ่าย','ประเภทเงินได้','อัตราภาษี (%)','จำนวนเงินที่จ่าย','ภาษีที่หัก','เงื่อนไข','เลขที่ 50 ทวิ']];
  L.slice().sort((a,b)=>String(a.payDate).localeCompare(String(b.payDate))).forEach((d,i)=>{ const pe=d.payee||{}; rows.push([i+1, pe.taxid||'', pe.name||'', pe.addr||'', iso(d.payDate), {'401':'40(1)','402':'40(2)','408':'3 เตรส (ค่าจ้างทำของ/ค่าบริการ)'}[String(d.incomeType)]||String(d.incomeType||''), d.taxPct||'', +d.amount||0, +d.tax||0, '1 (หัก ณ ที่จ่าย)', d.docNo||'']); });
  return csv(rows); }
function csvIncomeText(C){ const rows=[['ลูกค้า','งาน','รับเงิน','ลูกค้าหัก ณ ที่จ่าย','50 ทวิ จากลูกค้า']]; const cw=(HIST[C.month]||{}).clientWht||{};
  C.clients.forEach(c=>rows.push([c.client,[...c.codes].join(' '),c.amount,c.wht,c.wht?((cw[c.client]||{}).got?'ได้รับแล้ว':'ยังไม่ได้รับ'):'ไม่หัก'])); return csv(rows); }
function csvExpText(C){ const rows=[['วันที่','รายการ','หมวด','ยอด','ใบเสร็จ']]; const ef=(HIST[C.month]||{}).expFiles||{};
  C.exp.forEach(x=>rows.push([iso(x.date),x.label||'',x.cat||'',+x.amount||0,(ef[x.id]||{}).url||''])); return csv(rows); }
// ── 📦 ZIP หลายเดือน: โฟลเดอร์ละเดือน (ใบสำคัญจ่าย + 50 ทวิ เป็น PDF · สรุปเป็น CSV เปิดใน Excel ได้) ──
let ZIP_STOP=false;
async function zipMonths(keys, name){
  if(!window.GDOC){ toast('ตัวสร้าง PDF ยังไม่พร้อม — รีเฟรชหน้าเว็บ','warn'); return; }
  const Cs=keys.map(k=>Object.assign(compute(k),{month:k}));
  const total=Cs.reduce((a,C)=>a+C.vs.length+C.wht.length,0);
  if(!total && !Cs.some(C=>C.clients.length||C.exp.length)){ toast('ไม่มีเอกสารในเดือนที่เลือก','info'); return; }
  if(total>120 && !confirm('มีเอกสาร '+total+' ใบ — ใช้เวลาประมาณ '+Math.ceil(total*0.6/60)+' นาที (เปิดหน้านี้ค้างไว้ระหว่างสร้าง) · ทำต่อไหม?')) return;
  ZIP_STOP=false; const ov=document.createElement('div'); ov.className='ac-prog';
  ov.innerHTML='<div><b>📦 กำลังรวมเอกสาร</b><div class="ac-mut" id="ac-pg-t">เตรียม…</div><div class="ac-bar"><i id="ac-pg-b" style="width:0"></i></div><button class="btn btn-sm btn-outline" onclick="ACCT._stop()">หยุด</button></div>';
  document.body.appendChild(ov); const T=$('ac-pg-t'), BAR=$('ac-pg-b'); let done=0;
  const step=t=>{ done++; if(T) T.textContent=t+' ('+done+'/'+total+')'; if(BAR) BAR.style.width=Math.round(done/Math.max(1,total)*100)+'%'; };
  const clean=x=>String(x).replace(/[\\\/:*?"<>|\s]+/g,'_');
  try{
    await _loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'); const zip=new JSZip();
    for(const C of Cs){ const fd=zip.folder(clean((+C.month.slice(0,4)+543)+'-'+C.month.slice(5,7)+'_'+TM[+C.month.slice(5,7)-1]));
      fd.file('สรุปการโอนจ่าย.csv','\ufeff'+csvPayText(C)); fd.file('ใบแนบ_ภงด3.csv','\ufeff'+csvWhtText(C,'pnd3'));
      if(C.pnd1.length) fd.file('ใบแนบ_ภงด1.csv','\ufeff'+csvWhtText(C,'pnd1'));
      if(C.clients.length) fd.file('รายรับ_50ทวิลูกค้า.csv','\ufeff'+csvIncomeText(C)); if(C.exp.length) fd.file('ค่าใช้จ่ายบริษัท.csv','\ufeff'+csvExpText(C));
      for(const v of C.vs){ if(ZIP_STOP) throw new Error('หยุดแล้ว'); const s=staffOf(v.staffId);
        const o={vNo:v.docNo, staff:Object.assign({name:v.staffName,lastName:v.staffLastName,nickname:v.staffNickname,bank:v.bank,account:v.account},s), items:v.items||[], date:v.date, note:v.note||'', whtNo:v.whtNo||''};
        const r=await GDOC.voucherPages(o); fd.file('ใบสำคัญจ่าย/'+clean(v.docNo+'_'+(s.nickname||v.staffNickname||''))+'.pdf', await GDOC.toBlob(r.pages)); step(mLabel(C.month)+' · ใบสำคัญจ่าย'); }
      for(const w of C.wht){ if(ZIP_STOP) throw new Error('หยุดแล้ว'); fd.file('50ทวิ/'+clean(w.docNo+'_'+((w.payee||{}).name||''))+'.pdf', await GDOC.whtBlob(w)); step(mLabel(C.month)+' · 50 ทวิ'); } }
    if(T) T.textContent='กำลังบีบอัดไฟล์…';
    const blob=await zip.generateAsync({type:'blob'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=clean(name)+'.zip'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500);
    toast('📦 รวมเอกสาร '+keys.length+' เดือน · '+total+' ไฟล์ PDF + สรุป Excel','success');
  }catch(e){ toast(e.message==='หยุดแล้ว'?'หยุดรวมเอกสารแล้ว':'รวมเอกสารไม่สำเร็จ: '+e.message, e.message==='หยุดแล้ว'?'info':'error'); }
  finally{ ov.remove(); }
}
window.ACCT={
  _stop(){ ZIP_STOP=true; },
  driveSetup(){ return driveSetupYear(YEAR); },
  driveShare(){ return driveShare(); },
  tog(k){ OPEN.has(k)?OPEN.delete(k):OPEN.add(k); render(); },
  month(k){ MONTH=k; A=HIST[k]||{}; render(); },
  async reload(){ await open(true); },
  async tick(k){ A.steps=A.steps||{}; if(A.steps[k]) delete A.steps[k]; else A.steps[k]={by:me(), at:new Date().toISOString()}; await saveA(); render(); },
  // แก้ฐานประกันสังคม = มีผลตั้งแต่เดือนที่เลือกเป็นต้นไป · เดือนก่อนหน้าคงค่าเดิม (ไม่เปลี่ยนย้อนหลัง)
  async cap(){ let v=null, f=null; const cur=ssoCapFor(MONTH);
    try{ v=prompt('ฐานค่าจ้างสูงสุดสำหรับคิดประกันสังคม (บาท)', cur.cap); }catch(e){} if(v==null) return; const n=parseFloat(String(v).replace(/,/g,'')); if(!(n>0)){ toast('ใส่ตัวเลขให้ถูกต้อง','warn'); return; }
    try{ f=prompt('มีผลตั้งแต่เดือนไหน? (เดือน/ปี พ.ศ. เช่น 1/2569) — เดือนก่อนหน้านั้นยังใช้ค่าเดิม',(+MONTH.slice(5,7))+'/'+(+MONTH.slice(0,4)+543)); }catch(e){} if(f==null) return;
    const m=String(f).trim().match(/^(\d{1,2})\s*\/\s*(\d{4})$/); if(!m||+m[1]<1||+m[1]>12){ toast('รูปแบบเดือนไม่ถูก — พิมพ์เช่น 1/2569','warn'); return; }
    let y=+m[2]; if(y>2400) y-=543; const from=y+'-'+String(+m[1]).padStart(2,'0');
    const L=(Array.isArray(D.cfg.ssoCaps)?D.cfg.ssoCaps:[]).filter(x=>x&&x.from!==from); L.push({from, cap:n, by:me(), at:new Date().toISOString()}); L.sort((a,b)=>String(a.from).localeCompare(String(b.from)));
    D.cfg.ssoCaps=L; delete D.cfg.ssoCap; try{ await fbSaveKeyed('acct_cfg', D.cfg); }catch(e){ toast('บันทึกไม่สำเร็จ: '+e.message,'error'); return; }
    toast('บันทึกฐาน '+B(n)+' — มีผลตั้งแต่ '+mLabel(from)+' เป็นต้นไป','success'); render(); },
  copyMissing(){ const C=compute(); const t=mLabel(MONTH)+' — ข้อมูลที่ยังขาด\n'+C.missing.map(m=>'• '+m.who+': '+m.what).join('\n'); try{ navigator.clipboard.writeText(t); toast('คัดลอกแล้ว','success'); }catch(e){ toast(t,'info'); } },
  async clientWht(enc){ const c=decodeURIComponent(enc); toast('เลือกไฟล์ 50 ทวิ ที่ลูกค้าส่งมา (หรือกดยกเลิกถ้าแค่จะติ๊กว่าได้รับแล้ว)','info');
    const f=await upFile('wht_client', 'WHT-'+c+'-'+MONTH); A.clientWht=A.clientWht||{}; A.clientWht[c]={got:true, url:(f&&f.url)||'', at:new Date().toISOString(), by:me()}; await saveA(); render(); },
  async expFile(id){ const f=await upFile('expense', 'EXP-'+id); if(!f) return; if(!f.url){ toast('อัปไฟล์ไม่สำเร็จ','warn'); return; } A.expFiles=A.expFiles||{}; A.expFiles[id]={url:f.url, name:f.name, at:new Date().toISOString(), by:me()}; await saveA(); render(); },
  async filed(k){ toast('เลือกไฟล์ใบเสร็จการยื่น (หรือกดยกเลิกถ้ายังไม่มีไฟล์)','info'); const f=await upFile('tax', k+'-'+MONTH); A.filed=A.filed||{}; A.filed[k]={at:new Date().toISOString(), by:me(), url:(f&&f.url)||''}; await saveA(); render(); },
  payReq(k, amt){ const L={pnd3:'ภาษีหัก ณ ที่จ่าย ภ.ง.ด.3',pnd1:'ภาษีเงินเดือน ภ.ง.ด.1',sso:'เงินสมทบประกันสังคม'}[k]||k;
    safe(()=>_askPayRequest([{kind:k, staffId:'_'+k, staffName:L+' '+mLabel(MONTH), projId:'', projName:L, slot:'', amount:amt}], 'งานบัญชี · '+mLabel(MONTH)),null); },
  async close(){ if(!confirm('ยืนยันว่าส่งเอกสาร '+mLabel(MONTH)+' ให้บริษัทบัญชีแล้ว และปิดเดือน?')) return; A.closedAt=new Date().toISOString(); A.closedBy=me(); await saveA(); render(); toast('📤 ปิดเดือน '+mLabel(MONTH)+' แล้ว','success'); },
  zip(){ zipMonths([MONTH], 'เอกสารบัญชี_'+MONTH); },
  csvPay(){ dl('สรุปการโอนจ่าย_'+MONTH+'.csv', csvPayText(compute())); },
  csvWht(k){ dl((k==='pnd1'?'ใบแนบ_ภงด1_':'ใบแนบ_ภงด3_')+MONTH+'.csv', csvWhtText(compute(),k)); },
  async year(y){ YEAR=y; SEL.clear(); const cur=NOWM(); MONTH=String(y)===cur.slice(0,4)?cur:(y+'-12'); render(); await loadMonths(); A=HIST[MONTH]||{}; render(); },
  sel(k){ SEL.has(k)?SEL.delete(k):SEL.add(k); render(); },
  selClear(){ SEL.clear(); render(); },
  async dlYear(){ await loadMonths(); zipMonths(yearMonths(YEAR).filter(k=>k<=NOWM()), 'เอกสารบัญชี_ปี'+(YEAR+543)); },
  dlSel(){ const ks=[...SEL].sort(); if(!ks.length) return; zipMonths(ks, 'เอกสารบัญชี_'+(ks.length===1?ks[0]:ks[0]+'_ถึง_'+ks[ks.length-1])); },
  async setAcct(){ if(!isAdm()) return; const db=safe(()=>_fbDatabase,null); if(!db){ toast('ยังไม่ได้เชื่อมฐานข้อมูล','warn'); return; }
    let users={}, cur={}; try{ users=(await db.ref('users').get()).val()||{}; cur=(await db.ref('admin_config/accountants').get()).val()||{}; }catch(e){ toast('อ่านรายชื่อไม่ได้: '+e.message,'error'); return; }
    const list=Object.entries(users).filter(([,u])=>u&&u.staffId).map(([uid,u])=>({uid, name:(u.nickname||'')+' · '+(u.email||''), on:!!cur[uid]}));
    const ov=document.createElement('div'); ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:5000;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML=`<div style="background:var(--card);border:1px solid var(--border2);border-radius:16px;max-width:460px;width:100%;max-height:80vh;overflow:auto;padding:16px"><b>👤 ตั้งนักบัญชี</b><div class="ac-mut" style="margin:4px 0 10px">ติ๊กทีมงานที่เป็นนักบัญชี — เขายังใช้หน้าทีมงานปกติได้ (รับงาน ยืนยันยอด) และเห็นเมนู "งานบัญชี" เพิ่ม · ดูได้อย่างเดียว โอน/แก้ไม่ได้</div>
      ${list.map(u=>`<label style="display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--border2);font-size:13px"><input type="checkbox" data-uid="${E(u.uid)}" ${u.on?'checked':''}> ${E(u.name)}</label>`).join('')||'<div class="ac-mut">ไม่มีผู้ใช้ที่ผูกกับทีมงาน</div>'}
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn btn-outline" data-x>ยกเลิก</button><button class="btn btn-blue" data-ok>บันทึก</button></div></div>`;
    document.body.appendChild(ov); ov.querySelector('[data-x]').onclick=()=>ov.remove();
    ov.querySelector('[data-ok]').onclick=async()=>{ const upd={}; ov.querySelectorAll('input[data-uid]').forEach(i=>{ upd[i.dataset.uid]=i.checked?true:null; });
      try{ await db.ref('admin_config/accountants').update(upd); toast('บันทึกนักบัญชีแล้ว — เขาต้องรีเฟรชหน้าเว็บ 1 ครั้ง','success'); ov.remove(); }catch(e){ toast('บันทึกไม่สำเร็จ: '+e.message,'error'); } };
  },
};

/* ── สิทธิ์นักบัญชี + เมนู ── */
async function detect(){
  const cu=safe(()=>currentUser,null), db=safe(()=>_fbDatabase,null); if(!cu) return false;
  // ถามฐานข้อมูลครั้งแรก แล้วทุก 60 วินาที (แอดมินติ๊กให้ระหว่างเปิดเว็บอยู่ ก็ขึ้นเองไม่ต้องรีเฟรช)
  if(cu.role!=='admin' && cu.uid && db && (cu._acctChecked!==cu.uid || Date.now()-(cu._acctAt||0)>60000)){ cu._acctChecked=cu.uid; cu._acctAt=Date.now();
    const was=!!cu.acct;
    try{ const v=(await db.ref('admin_config/accountants/'+cu.uid).get()).val(); cu.acct=v===true; }catch(e){ console.warn('🧾 เช็กสิทธิ์นักบัญชีไม่ได้:', e&&e.message); }
    if(cu.acct && !was) safe(()=>toast('🧾 บัญชีนี้มีสิทธิ์นักบัญชี — เมนู "งานบัญชี" อยู่ใต้ "เอกสารของฉัน"','success'),null);
    // 🤝 General Manager: ใบเสนอราคา + สมุดลูกค้า
    if(cu.role==='manager'){ try{ cu.gm=(await db.ref('admin_config/gms/'+cu.uid).get()).val()===true; }catch(e){ cu.gm=false; }
      } }
  document.querySelectorAll('.nd-gm-nav').forEach(w=>{ w.style.display=(cu.role==='manager'&&cu.gm)?'':'none'; });
  // เมนู "งานบัญชี" ของทีมงาน/เมเนเจอร์ที่เป็นนักบัญชี (แอดมินมีในกลุ่มบัญชีอยู่แล้ว)
  document.querySelectorAll('.nd-acct-nav').forEach(w=>{ w.style.display=(cu.role!=='admin'&&cu.acct)?'':'none'; });
  return true; }
// เช็กตลอด (ถามฐานข้อมูลแค่ครั้งเดียวต่อบัญชี) — เมนูถูกสร้างใหม่/สลับบัญชี ก็ยังขึ้นถูก
setInterval(()=>{ try{ ensurePage(); }catch(e){ console.warn('nd-acct page',e); } detect().catch(e=>console.warn('nd-acct detect',e)); }, 2500);
// 🔍 ตรวจสิทธิ์นักบัญชี: เปิดเว็บด้วย ?acct=debug → กล่องแสดงค่าที่ระบบเห็นจริง (ใช้ตอนเมนูไม่ขึ้น)
if(/[?&]acct=debug/.test(location.search)) setTimeout(async function dbg(){
  const cu=safe(()=>currentUser,null), db=safe(()=>_fbDatabase,null); let val='—', err='';
  if(cu&&cu.uid&&db){ try{ val=JSON.stringify((await db.ref('admin_config/accountants/'+cu.uid).get()).val()); }catch(e){ err=e.message; } }
  let all=''; if(db){ try{ all=JSON.stringify((await db.ref('admin_config/accountants').get()).val()); }catch(e){ all='อ่านทั้งหมดไม่ได้: '+e.message; } }
  const navs=[...document.querySelectorAll('.nd-acct-nav')].map(w=>(w.closest('[id$="-nav"]')||{}).id+':'+getComputedStyle(w).display).join(', ');
  let box=$('acct-dbg'); if(!box){ box=document.createElement('div'); box.id='acct-dbg'; box.style.cssText='position:fixed;right:12px;bottom:12px;z-index:99999;background:#111;color:#0f0;font:12px monospace;padding:10px 12px;border-radius:10px;max-width:440px;white-space:pre-wrap;word-break:break-all;box-shadow:0 6px 24px #000'; document.body.appendChild(box); }
  box.textContent=['🧾 acct debug (build '+(window.UPD_BUILD||'?')+')',
    'user: '+(cu?(cu.email+' · role='+cu.role+' · uid='+cu.uid):'ยังไม่ล็อกอิน'), 'db: '+(db?'ok':'none'),
    'ค่าของบัญชีนี้: '+val+(err?' · error: '+err:''), 'ทั้งหมด: '+all, 'cu.acct: '+(cu&&cu.acct), 'เมนู: '+(navs||'ไม่พบ .nd-acct-nav')].join('\n');
  setTimeout(dbg, 4000); }, 6000);
document.addEventListener('DOMContentLoaded', ensurePage);
window.addEventListener('load', ensurePage);
})();

/* ═══ ⬇️ โหลดใบสำคัญจ่ายย้อนหลัง (เลือกวันที่ออกใบ → โหลดทั้งหมด หรือเลือกเฉพาะบางใบ) ═══
   ใช้ตอนส่งเมล/ส่งใบไปแล้วลืมโหลดเก็บ · สร้าง PDF ใหม่จากข้อมูลใบเดิม (เลขที่ / ยอด / รายการเหมือนเดิม) */
(function(){
const safe=(f,d)=>{ try{ const v=f(); return v==null?d:v; }catch(e){ return d; } };
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TM=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const pad=n=>String(n).padStart(2,'0'), ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dayOf=v=>{ const c=Date.parse(v.createdAt||''); if(!isNaN(c)) return ymd(new Date(c)); const m=String(v.date||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m?m[1]+'-'+m[2]+'-'+m[3]:''; };
const thD=k=>{ const [y,m,d]=k.split('-').map(Number); return d+' '+TM[m-1]+' '+(y+543); };
const B=n=>'฿'+Math.round(+n||0).toLocaleString();
const clean=x=>String(x).replace(/[\\\/:*?"<>|\s]+/g,'_');
let ST={day:'', sel:{}, wht:true};
const all=()=>(safe(()=>getDocsStore('vouchers'),[])||[]).filter(v=>v&&v.docNo&&!v.cancelled&&!v.voided);
function days(){ const m={}; all().forEach(v=>{ const k=dayOf(v); if(k) m[k]=(m[k]||0)+1; }); return Object.keys(m).sort().reverse().map(k=>({k, n:m[k]})); }
function listOf(k){ return all().filter(v=>dayOf(v)===k).sort((a,b)=>String(a.docNo).localeCompare(String(b.docNo))); }
function nick(v){ const s=safe(()=>getStaffById(v.staffId),null)||{}; return s.nickname||v.staffNickname||v.staffName||''; }
function render(){ const ov=document.getElementById('vb-ov'); if(!ov) return; const D=days(); if(!ST.day&&D.length) ST.day=D[0].k;
  const L=ST.day?listOf(ST.day):[], nSel=L.filter(v=>ST.sel[v.docNo]!==false).length, today=ymd(new Date()), yest=ymd(new Date(Date.now()-864e5));
  const lbl=k=>k===today?'วันนี้':k===yest?'เมื่อวาน':thD(k);
  ov.querySelector('.vb-b').innerHTML=`
    <div style="font-size:12.5px;color:var(--text2);margin-bottom:6px">เลือกวันที่ออกใบ / ส่งใบ (ขึ้นเฉพาะวันที่มีใบ)</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px">${D.slice(0,10).map(d=>`<button class="btn btn-sm ${ST.day===d.k?'btn-blue':'btn-outline'}" onclick="VBATCH.day('${d.k}')">${lbl(d.k)} <span style="opacity:.75">(${d.n})</span></button>`).join('')||'<span style="color:var(--text2)">ยังไม่มีใบสำคัญจ่ายที่บันทึกไว้</span>'}
      <input type="date" value="${E(ST.day)}" onchange="VBATCH.day(this.value)" style="padding:5px 8px;background:var(--bg2);border:1px solid var(--border2);border-radius:8px;color:var(--text);font-family:Kanit" title="เลือกวันอื่น"></div>
    ${ST.day?`<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b>${lbl(ST.day)} · ${L.length} ใบ</b>${L.length?`<label style="margin-left:auto;font-size:12.5px;cursor:pointer"><input type="checkbox" ${nSel===L.length?'checked':''} onchange="VBATCH.all(this.checked)"> เลือกทั้งหมด</label>`:''}</div>
    <div style="max-height:46vh;overflow:auto;border:1px solid var(--border2);border-radius:10px">${L.map(v=>{ const on=ST.sel[v.docNo]!==false, it=(v.items||[]);
      return `<label style="display:flex;gap:10px;align-items:center;padding:9px 12px;border-bottom:1px solid var(--border2);cursor:pointer"><input type="checkbox" ${on?'checked':''} onchange="VBATCH.tog('${E(v.docNo)}',this.checked)" style="width:17px;height:17px">
        <div style="flex:1;min-width:0"><div><b style="color:var(--accent2)">${E(v.docNo)}</b> · <b>${E(nick(v))}</b></div><div style="font-size:11.5px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${it.length?E(it.map(x=>x.projName||'').filter(Boolean).slice(0,3).join(' · '))+(it.length>3?' +'+(it.length-3):''):E(v.note||'')}</div></div>
        <b>${B(v.totalAmount||v.amount)}</b><button class="btn btn-xs btn-outline" onclick="event.preventDefault();VBATCH.one('${E(v.docNo)}')" title="โหลดใบนี้ใบเดียว">⬇️</button></label>`; }).join('')||'<div style="padding:16px;text-align:center;color:var(--text2)">ไม่มีใบสำคัญจ่ายในวันนี้</div>'}</div>
    <label style="display:flex;gap:6px;align-items:center;margin-top:10px;font-size:12.5px;cursor:pointer"><input type="checkbox" ${ST.wht?'checked':''} onchange="VBATCH.wht(this.checked)"> รวมหนังสือรับรอง 50 ทวิ ของใบเหล่านี้ด้วย (ถ้ามี)</label>`:''}`;
  ov.querySelector('.vb-f').innerHTML=ST.day&&L.length?`<button class="btn btn-sm btn-outline" ${nSel&&nSel<L.length?'':'disabled'} onclick="VBATCH.go(0)">⬇️ โหลดเฉพาะที่เลือก (${nSel})</button><button class="btn btn-sm btn-blue" onclick="VBATCH.go(1)">⬇️ โหลดทั้งหมด (${L.length} ใบ)</button>`:'';
}
async function pdfOf(v){ const s=safe(()=>getStaffById(v.staffId),null)||{};
  const o={vNo:v.docNo, staff:Object.assign({name:v.staffName,lastName:v.staffLastName,nickname:v.staffNickname,bank:v.bank,account:v.account}, s), items:v.items||[], date:v.date, note:v.note||'', whtNo:v.whtNo||''};
  const r=await GDOC.voucherPages(o); return GDOC.toBlob(r.pages); }
function save(blob,name){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500); }
async function build(vs){ if(!window.GDOC){ toast('ตัวสร้าง PDF ยังไม่พร้อม — รีเฟรชหน้าเว็บ','warn'); return; } if(!vs.length) return;
  const W0=ST.wht?(safe(()=>ls('wht_docs'),[])||[]):[], W=Array.isArray(W0)?W0:Object.values(W0), wl=vs.map(v=>v.whtNo&&W.find(w=>w&&w.docNo===v.whtNo)).filter(Boolean);
  safe(()=>showLoader(true));
  try{ await GDOC.prep();
    if(vs.length===1&&!wl.length){ save(await pdfOf(vs[0]), clean(vs[0].docNo+'_'+nick(vs[0]))+'.pdf'); toast('⬇️ โหลด '+vs[0].docNo+' แล้ว','success'); return; }
    await _loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'); const zip=new JSZip();
    for(const v of vs) zip.file('ใบสำคัญจ่าย/'+clean(v.docNo+'_'+nick(v))+'.pdf', await pdfOf(v));
    for(const w of wl) zip.file('50ทวิ/'+clean(w.docNo+'_'+((w.payee||{}).name||''))+'.pdf', await GDOC.whtBlob(w));
    save(await zip.generateAsync({type:'blob'}), 'ใบสำคัญจ่าย_'+ST.day+'_'+vs.length+'ใบ.zip');
    toast('📦 โหลดใบสำคัญจ่าย '+vs.length+' ใบ'+(wl.length?' + 50 ทวิ '+wl.length+' ใบ':'')+' แล้ว','success');
  }catch(e){ toast('สร้างไฟล์ไม่สำเร็จ: '+e.message,'error'); } finally{ safe(()=>showLoader(false)); } }
window.VBATCH={
  open(){ document.getElementById('vb-ov')?.remove(); ST={day:'', sel:{}, wht:ST.wht};
    const ov=document.createElement('div'); ov.id='vb-ov'; ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:4000;display:flex;align-items:center;justify-content:center;padding:14px';
    ov.onclick=e=>{ if(e.target===ov) ov.remove(); };
    ov.innerHTML=`<div style="background:var(--card);border:1px solid var(--border2);border-radius:14px;width:min(640px,100%);max-height:90vh;display:flex;flex-direction:column;font-family:Kanit;overflow:hidden">
      <div style="display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid var(--border2)"><b style="font-size:16px">⬇️ โหลดใบสำคัญจ่ายย้อนหลัง</b><button class="btn btn-sm btn-outline" style="margin-left:auto" onclick="document.getElementById('vb-ov').remove()">✕ ปิด</button></div>
      <div class="vb-b" style="padding:12px 16px;overflow:auto;flex:1"></div>
      <div class="vb-f" style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--border2)"></div></div>`;
    document.body.appendChild(ov); render(); },
  day(k){ if(!k) return; ST.day=k; ST.sel={}; render(); },
  tog(no,on){ ST.sel[no]=on; render(); }, all(on){ listOf(ST.day).forEach(v=>{ ST.sel[v.docNo]=on; }); render(); }, wht(on){ ST.wht=on; },
  go(everything){ const L=listOf(ST.day); build(everything?L:L.filter(v=>ST.sel[v.docNo]!==false)); },
  one(no){ const v=all().find(x=>x.docNo===no); if(v) build([v]); }
};
// ปุ่มในหน้าประวัติเอกสาร (หน้าเอกสาร › ประวัติ)
setInterval(()=>{ const h=document.getElementById('docs-history'); if(h&&!document.getElementById('vb-btn')){ const row=h.querySelector('div'); if(row){ const b=document.createElement('button'); b.id='vb-btn'; b.className='btn btn-sm btn-blue'; b.textContent='⬇️ โหลดใบสำคัญจ่ายย้อนหลัง'; b.onclick=()=>VBATCH.open(); row.appendChild(b); } } },1500);
})();
