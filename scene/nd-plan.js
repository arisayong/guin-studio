/* ══════════════════════════════════════════════════════════════════
   🗓️ วางแผนงาน + 💲 เทมเพลตราคา
   • หน้าเดียวจัดการทั้งโปรเจกต์: ข้อมูลงาน · หน้าที่ · คน · ราคา · เวลา · โฟลเดอร์ไดรฟ์ · ห้อง Discord
   • แทนหน้า จัดสรรคน / จัดไฟล์งาน / ห้องโปรเจกต์
   • บันทึกผ่าน saveProjectMerge (ดึงของล่าสุดจากเซิร์ฟเวอร์ก่อนเขียน — ไม่ทับข้อมูลช่องอื่น)
   • เฉพาะแอดมิน/เมเนเจอร์ · เมเนเจอร์ไม่เห็น/แก้ชื่อลูกค้า
   ══════════════════════════════════════════════════════════════════ */
(function(){
const $=id=>document.getElementById(id);
const CU=()=>{ try{ return (typeof currentUser!=='undefined'&&currentUser)||null; }catch(e){ return null; } };
const role=()=>(CU()&&CU().role)||'staff';
const isAdm=()=>role()==='admin';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=(f,d)=>{ try{ const v=f(); return v==null?d:v; }catch(e){ return d; } };
const say=(m,t)=>safe(()=>toast(m,t||'info'));
const busy=v=>safe(()=>showLoader(v));
const audit=(a,t,d)=>safe(()=>logAudit(a,t,d));
const B=n=>'฿'+Math.round(+n||0).toLocaleString();
const TM=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'], DW=['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'];
const fd=s=>{ const d=new Date(s); return (!s||isNaN(d))?'—':DW[d.getDay()]+' '+d.getDate()+' '+TM[d.getMonth()]; };
const dOnly=s=>String(s||'').slice(0,10);
const UNITS=safe(()=>PRICE_UNITS,['นาที','เหมา','โปรเจกต์','ชั่วโมง','หน้า','วัน','บท']);
const QTYU=safe(()=>PRICE_QTY_UNITS,['ชั่วโมง','หน้า','วัน','บท']);
// ลำดับหน้าที่ — นักแปลบนสุด (ต้องทำก่อนงานอื่น)
const R={trn:['นักแปล','🌐','#FF6FAE','translation'],adp:['เกลาบท','✍️','#00B4FF','adaptation'],dub:['พากย์','🎤','#FF9E00','dubbing'],mix:['มิกซ์','🎧','#00DFA0','mix'],qc:['QC','✅','#9B6FFF','qc'],sub:['ซับ & วิดีโอ','🎬','#E5484D','subVideo']};
const ORDER=Object.keys(R);
const ST=[['none','รอเริ่ม'],['briefed','บรีฟแล้ว'],['doing','กำลังทำ'],['done','ส่งแล้ว ✓']];
const AVC=['#1565FF','#00A878','#E67E00','#9B6FFF','#E5484D','#0090D6','#C2185B','#7a5af8'];
const av=n=>n?`<span class="pl-av" style="background:${AVC[[...n].reduce((a,c)=>a+c.charCodeAt(0),0)%AVC.length]}">${esc(n[0])}</span>`:'<span class="pl-av empty">?</span>';
const preOf=w=>String((w&&w.slot)||'').split('-')[0];
// เหมือน calcWorkerAmt เดิม: นาที = ราคา × ความยาวงาน · หน่วยนับ = ราคา × จำนวน · เหมา = ราคา
const amtOf=(rate,unit,qty,dur)=>{ rate=+rate||0; if(unit==='นาที') return dur>0?rate*dur:rate; if(QTYU.includes(unit)) return rate*(+qty||0); return rate; };

/* ── สไตล์ (ใช้สี/ตัวแปรของเว็บ) ── */
const CSS=`
.pl-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.pl-jump.fix{position:fixed;top:8px;margin:0}
.pl-jump{position:relative;z-index:40;display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:7px 10px;margin:0 0 12px;border-radius:14px;background:color-mix(in srgb,var(--card) 92%,transparent);border:1px solid var(--border2);backdrop-filter:blur(8px);box-shadow:0 6px 18px rgba(0,0,0,.25)}
.pl-jl{font-size:12.5px;padding:4px 10px;border-radius:9px;cursor:pointer;color:var(--text2);border:1px solid transparent}
.pl-jl:hover{background:rgba(255,255,255,.06);color:var(--text)} .pl-jr{border-color:color-mix(in srgb,var(--c) 45%,transparent);color:var(--text)}
.pl-jw{display:inline-flex;min-width:18px;height:18px;border-radius:9px;background:var(--orange);color:#1a1000;font-size:11px;font-weight:700;align-items:center;justify-content:center;margin-left:4px;padding:0 5px}
.pl-anchor{scroll-margin-top:72px}
#nd-plan-body .pl-acc{scroll-margin-top:72px}
.pl-ov .pl-ovh{display:flex;gap:14px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;margin-bottom:10px}
.pl-ovw{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.pl-ovw span{font-size:12px;border-radius:9px;padding:4px 9px;background:rgba(255,158,0,.13);border:1px solid rgba(255,158,0,.4);color:var(--orange);cursor:pointer}
.pl-ovw.ok span{background:rgba(0,223,160,.12);border-color:rgba(0,223,160,.4);color:var(--green);cursor:default}
.pl-ovt{width:100%;border-collapse:collapse;font-size:13px}
.pl-ovt th{font-size:11.5px;color:var(--text2);font-weight:500;text-align:left;padding:6px 8px;border-bottom:1px solid var(--border2)}
.pl-ovt td{padding:8px;border-bottom:1px dashed var(--border2);vertical-align:top}
.pl-ovt tr:not(:first-child){cursor:pointer} .pl-ovt tr:not(:first-child):hover td{background:rgba(255,255,255,.04)}
.pl-ovr{font-weight:700;border-left:4px solid var(--c);padding-left:7px;white-space:nowrap}
.pl-ovp{display:inline-flex;align-items:center;gap:5px;margin:0 8px 4px 0;font-size:12.5px}
.pl-ovp .pl-av{width:22px;height:22px;font-size:10.5px}
.pl-ovs{margin-top:10px;cursor:pointer}
.pl-ovpost{margin-top:8px;border:1px solid var(--border2);border-left:4px solid #5865F2;border-radius:10px;background:rgba(88,101,242,.06)}
.pl-ovph{font-size:12.5px;padding:6px 12px;border-bottom:1px solid var(--border2)}
.pl-ovpt{white-space:pre-wrap;word-break:break-word;line-height:1.65;font-size:13.5px;padding:10px 12px}
.pl-time{text-align:center;font-variant-numeric:tabular-nums}
.pl-ovg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
.pl-ovg>div{border:1px solid var(--border2);border-radius:12px;padding:9px 11px;cursor:pointer}
.pl-ovg>div:hover{background:rgba(255,255,255,.04)}
@media(max-width:800px){ .pl-ovg{grid-template-columns:1fr} .pl-ovt th:nth-child(4),.pl-ovt td:nth-child(4){display:none} }
.pl-info{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:8px 10px}
.pl-info>div{min-width:0}.pl-c1{grid-column:span 1}.pl-c2{grid-column:span 2}.pl-c3{grid-column:span 3}.pl-c4{grid-column:span 4}.pl-c5{grid-column:span 5}.pl-c6{grid-column:span 6}.pl-c8{grid-column:span 8} .pl-c12{grid-column:1/-1}
#page-nd-plan .pl-info .form-input{padding:6px 9px;font-size:13px}
.pl-inc{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;padding:7px 12px;border-radius:12px;background:rgba(0,223,160,.06);border:1px solid rgba(0,223,160,.25);font-size:12.5px}
.pl-draftbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;border-radius:12px;padding:8px 12px;margin-bottom:10px;background:rgba(155,111,255,.12);border:1px solid rgba(155,111,255,.4);font-size:13px}
.pl-pres{border-radius:12px;padding:7px 12px;margin-bottom:10px;background:rgba(255,158,0,.12);border:1px solid rgba(255,158,0,.4);color:var(--orange);font-size:12.5px}
.pl-dlbox{border:1px solid var(--border2);border-radius:12px;padding:8px 10px;margin-bottom:10px;background:rgba(255,255,255,.02)}
.pl-dlbox.linked{border-style:dashed}
.pl-lnk select{width:100%;padding:4px 8px!important;font-size:12px!important}.pl-lnk.on select{border-color:var(--accent2)!important;color:var(--accent2)}
.pl-dlr{display:grid;grid-template-columns:minmax(110px,1fr) 150px 128px 118px minmax(150px,190px) minmax(80px,auto) 20px;gap:6px;align-items:center;margin-bottom:6px}
.pl-dlr input:disabled{opacity:.55}
.pl-st{display:flex;align-items:center;gap:6px;margin-bottom:6px}.pl-st>span{min-width:52px}.pl-st input[type=date]{width:150px}.pl-st input[type=time]{width:128px}.pl-st input:disabled{opacity:.55}
.pl-dur2{font-size:11.5px;color:var(--text2);text-align:right}.pl-dur2 b{color:var(--accent2)}
.pl-step{display:inline-flex;align-items:center;border:1px solid var(--border2);border-radius:8px;overflow:hidden;height:30px}
.pl-step button{width:26px;height:100%;border:0;background:rgba(255,255,255,.05);color:var(--text);cursor:pointer;font-size:15px}
.pl-step button:disabled{opacity:.4;cursor:default}
.pl-step input{width:44px;border:0;background:transparent;color:var(--text);text-align:center;font-family:Kanit;font-size:12.5px}
.pl-step span{font-size:11px;color:var(--text2);padding-right:6px}
.pl-same{display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer}
.pl-dirty{font-size:12px;color:var(--orange)}
.pl-grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:14px;align-items:start}
.pl-right{position:sticky;top:12px;display:flex;flex-direction:column;gap:12px}
.pl-card{background:var(--card);border:1px solid var(--border2);border-radius:16px;margin-bottom:14px}
.pl-right .pl-card{margin-bottom:0}
.pl-ch{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 16px;border-bottom:1px solid var(--border2)}
.pl-ch h3{margin:0;font-size:15px;font-weight:800}
.pl-cb{padding:14px 16px}
.pl-mut{color:var(--text2);font-size:12px}
.pl-ok{color:var(--green)} .pl-warn{color:var(--orange)} .pl-bad{color:var(--red)}
.pl-l{display:block;font-size:11.5px;color:var(--text2);margin-bottom:3px}
#page-nd-plan .form-input,#page-nd-price .form-input{margin:0}
.pl-f{display:grid;gap:10px}
.pl-g6{grid-template-columns:90px 70px 1fr 160px} .pl-g4{grid-template-columns:repeat(4,1fr)} .pl-g3{grid-template-columns:repeat(3,1fr)}
.pl-dt{display:flex;gap:6px} .pl-dt input[type=time]{width:132px;flex-shrink:0} .pl-dt input[type=date]{min-width:0}
#page-nd-plan input[type=date],#page-nd-plan input[type=time]{cursor:pointer}
:root:not([data-theme="light"]) #page-nd-plan input[type=date]::-webkit-calendar-picker-indicator,:root:not([data-theme="light"]) #page-nd-plan input[type=time]::-webkit-calendar-picker-indicator{filter:invert(.85) sepia(1) saturate(4) hue-rotate(170deg);opacity:1;cursor:pointer}
#page-nd-plan select option,#page-nd-price select option{background:var(--card);color:var(--text)}
.pl-lock{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--text2);background:var(--item,rgba(255,255,255,.05));border:1px dashed var(--border2);border-radius:10px;padding:8px 10px}
.pl-bud{display:grid;grid-template-columns:110px 1fr 90px;gap:6px}
.pl-ded{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.pl-ded .d{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--border2);border-radius:10px;padding:5px 9px;font-size:12.5px}
.pl-ded .d.on{border-color:var(--accent2);background:rgba(0,180,255,.1)}
.pl-rp{display:flex;gap:8px;flex-wrap:wrap}
.pl-rp span{display:flex;align-items:center;gap:7px;border:1.5px solid var(--border2);border-radius:14px;padding:7px 13px;cursor:pointer;font-size:13.5px;color:var(--text2)}
.pl-rp span.on{border-color:var(--c);color:var(--text);background:color-mix(in srgb,var(--c) 16%,transparent)}
.pl-rp i{width:18px;height:18px;border-radius:5px;border:2px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:11px;font-style:normal}
.pl-rp span.on i{background:var(--c);border-color:var(--c);color:#fff}
.pl-acc{border:1px solid var(--border2);border-radius:14px;margin-bottom:8px;background:rgba(255,255,255,.03)}
:root[data-theme="light"] .pl-acc{background:#f6f9fd}
.pl-ah{display:grid;grid-template-columns:36px 1fr auto auto auto 18px;gap:10px;align-items:center;padding:9px 12px;cursor:pointer;border-left:5px solid var(--c);border-radius:14px}
.pl-ic{width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:16px;background:color-mix(in srgb,var(--c) 22%,transparent)}
.pl-ah b{font-size:15px} .pl-ah small{display:block;font-size:11.5px;color:var(--text2)}
.pl-faces{display:flex} .pl-faces .pl-av{margin-left:-6px;border:2px solid var(--card)} .pl-faces .pl-av:first-child{margin-left:0}
.pl-ab{padding:12px 14px;border-top:1px solid var(--border2);background:var(--card);border-radius:0 0 14px 14px}
.pl-acc.open{border-color:color-mix(in srgb,var(--c) 60%,transparent)}
.pl-stt{font-size:11.5px;border-radius:10px;padding:3px 10px;font-weight:600;cursor:pointer;white-space:nowrap}
.s-none{background:rgba(125,156,192,.16);color:var(--text2)} .s-briefed{background:rgba(0,180,255,.16);color:var(--accent2)} .s-doing{background:rgba(255,158,0,.18);color:var(--orange)} .s-done{background:rgba(0,223,160,.16);color:var(--green)}
.pl-rnd{display:grid;grid-template-columns:1fr 1fr 170px 22px;gap:10px;align-items:center;margin-bottom:8px;padding-left:10px;border-left:3px solid color-mix(in srgb,var(--c) 45%,transparent)}
.pl-dur{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:var(--text2);margin:-2px 0 10px}
.pl-dur b{color:var(--accent2)}
.pl-tl .lane u{position:absolute;top:-3px;bottom:-3px;width:3px;margin-left:-1px;border-radius:2px;background:#fff;opacity:.85}
.pl-phase{display:grid;grid-template-columns:1fr 1fr 170px;gap:10px;margin-bottom:10px;align-items:end}
.pl-cnt{display:flex;align-items:center;border:1px solid var(--border2);border-radius:10px;height:38px;width:fit-content}
.pl-cnt button{width:34px;height:100%;border:0;background:transparent;color:var(--text);cursor:pointer;font-size:17px}
.pl-cnt b{min-width:38px;text-align:center}
.pl-rate{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:10px;padding:8px 10px;border-radius:12px;background:color-mix(in srgb,var(--c) 9%,transparent);border:1px solid color-mix(in srgb,var(--c) 30%,transparent)}
.pl-rate .t{display:flex;align-items:center;gap:4px;background:var(--card);border-radius:9px;padding:3px 7px;font-size:12px}
.pl-rate .t b{color:var(--c)}
.pl-rate input{width:64px!important;padding:3px 6px!important;font-size:12.5px!important} .pl-rate select{width:auto!important;padding:3px 6px!important;font-size:12.5px!important}
.pl-wk{display:grid;gap:8px;align-items:center;padding:7px 0;border-bottom:1px dashed var(--border2)}
.pl-wk.hd{font-size:11px;color:var(--text2);border-bottom:1px solid var(--border2);padding-top:0}
.pl-wk-adp{grid-template-columns:minmax(170px,1.4fr) 1fr 90px 100px 100px 22px}
.pl-wk-dub{grid-template-columns:minmax(170px,1.4fr) 170px 100px 100px 22px}
.pl-wk-std{grid-template-columns:minmax(170px,1.6fr) 1fr 100px 100px 22px}
.pl-wk input,.pl-wk select{padding:4px 7px!important;font-size:13px!important}
.pl-amt{text-align:right;font-weight:700} .pl-x{opacity:.4;cursor:pointer;text-align:center} .pl-x:hover{opacity:1;color:var(--red)}
.pl-hrs{font-size:11.5px;color:var(--text2);text-align:right} .pl-hrs b{color:var(--accent2);font-size:13px}
.pl-paid{font-size:10px;color:var(--green)}
.pl-nb{display:flex;align-items:center;gap:7px;padding:3px 6px;border-radius:10px;cursor:pointer;position:relative;min-width:0}
.pl-nb:hover{background:rgba(255,255,255,.06)}
.pl-nb b{font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-dd{position:absolute;left:0;top:calc(100% + 4px);z-index:30;width:250px;max-height:300px;overflow:auto;background:var(--card);border:1px solid var(--border2);border-radius:12px;box-shadow:0 14px 34px rgba(0,0,0,.45);padding:6px;cursor:default}
.pl-dd .op{display:flex;align-items:center;gap:7px;padding:6px;border-radius:8px;cursor:pointer;font-size:13px}
.pl-dd .op:hover{background:rgba(21,101,255,.16)} .pl-dd .op small{margin-left:auto;font-size:10.5px}
.pl-av{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:700;color:#fff;flex-shrink:0}
.pl-av.empty{background:transparent!important;border:1.5px dashed var(--border2);color:var(--text2)}
.pl-foot{display:flex;align-items:center;gap:10px;margin-top:8px;flex-wrap:wrap}
.pl-std{font-size:10.5px;color:var(--text2)} .pl-std.chg{color:var(--orange);cursor:pointer;text-decoration:underline dotted}
.pl-mrow{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.pl-mrow div{background:var(--card);border:1px solid var(--border2);border-radius:12px;padding:6px 9px;min-width:0}
.pl-mrow span{display:block;font-size:10.5px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-mrow b{font-size:13.5px;white-space:nowrap}
.pl-tl .row{display:grid;grid-template-columns:76px 1fr;align-items:center;height:24px;cursor:pointer}
.pl-tl .row span{font-size:11.5px;color:var(--text2);white-space:nowrap;overflow:hidden}
.pl-tl .lane{position:relative;height:12px;border-radius:6px;background:rgba(255,255,255,.06)}
.pl-tl .lane i{position:absolute;top:0;bottom:0;border-radius:6px}
.pl-tl .wrap{position:relative;padding-bottom:18px}
.pl-tl .vl{position:absolute;top:0;bottom:16px;width:2px}
.pl-tl .dl{position:absolute;bottom:0;font-size:9.5px;color:var(--text2);transform:translateX(-50%)}
.pl-pk{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;padding:7px 5px;border-radius:10px;cursor:pointer}
.pl-pk:hover{background:rgba(255,255,255,.06)} .pl-pk.in{background:rgba(21,101,255,.12)}
.pl-pk b{font-weight:600;font-size:13px}
.pl-qh{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--c);padding:8px 5px 3px;border-bottom:1px solid color-mix(in srgb,var(--c) 35%,transparent);margin-bottom:2px;cursor:pointer;position:sticky;top:-6px;background:var(--card);z-index:1}
.pl-qh span{font-size:10.5px;color:var(--text2);font-weight:600}
.pl-busy{font-size:10.5px;margin-top:2px;color:var(--orange);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%} .pl-busy.hot{color:var(--red);font-weight:600}
.pl-pk>div{min-width:0}
.pl-pk .msg{font-size:11px;color:var(--text2);font-style:italic}
.pl-tag{font-size:10.5px;border-radius:8px;padding:2px 7px;font-weight:600;white-space:nowrap}
.t-y{background:rgba(0,223,160,.15);color:var(--green)} .t-n{background:rgba(255,64,64,.15);color:var(--red)} .t-p{background:rgba(255,158,0,.15);color:var(--orange)}
.pl-tree{background:rgba(255,255,255,.04);border:1px solid var(--border2);border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.8}
.pl-fl{max-height:210px;overflow:auto;margin-top:6px}
.pl-fl div{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:8px;cursor:pointer;font-size:13px}
.pl-fl div:hover{background:rgba(31,164,99,.15)}
.pl-crumb{display:flex;gap:4px;flex-wrap:wrap;align-items:center;font-size:12px;margin-top:6px}
.pl-crumb a{cursor:pointer;color:var(--accent2)}
.pl-2col{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.pl-dcw{display:grid;grid-template-columns:1fr 1.9fr;gap:14px}
.pl-mem{display:flex;gap:6px;flex-wrap:wrap}
.pl-dm{display:inline-flex;align-items:center;gap:5px;border-radius:15px;padding:2px 9px 2px 2px;font-size:12.5px;cursor:pointer;border:1.5px solid transparent}
.pl-dm.in{background:rgba(0,223,160,.12)} .pl-dm.add{background:rgba(0,180,255,.12);border-color:rgba(0,180,255,.55)} .pl-dm.rm{background:rgba(255,64,64,.14);border-color:var(--red);color:var(--red)}
.pl-dm.nod{opacity:.55;border-style:dashed;border-color:var(--border2)}
.pl-dm.pick{box-shadow:0 0 0 3px rgba(255,64,64,.4)}
.pl-chip{display:inline-block;border-radius:8px;padding:2px 7px;margin:2px;font-size:12px;cursor:pointer;border:1px solid}
.k-p{background:rgba(0,180,255,.13);border-color:rgba(0,180,255,.45);color:#7fd6ff}.k-d{background:rgba(255,158,0,.13);border-color:rgba(255,158,0,.45);color:#ffc56b}
.k-m{background:rgba(0,223,160,.13);border-color:rgba(0,223,160,.45);color:#5ff0c3}.k-l{background:rgba(155,111,255,.16);border-color:rgba(155,111,255,.5);color:#c4a8ff}
.k-t{background:rgba(255,111,174,.14);border-color:rgba(255,111,174,.45);color:#ff9cc8}.k-x{background:rgba(255,64,64,.16);border-color:rgba(255,64,64,.5);color:#ff9b9b}
.pl-tpls{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px}
.pl-tpls span{border:1px solid var(--border2);border-radius:10px;padding:4px 10px;font-size:12.5px;cursor:pointer}
.pl-tpls span.on{border-color:#5865F2;background:rgba(88,101,242,.2)}
#pl-ed{min-height:300px;line-height:1.65;resize:vertical;overflow:hidden;border-left:4px solid #5865F2!important;font-family:Kanit,sans-serif}
.pl-at{position:fixed;z-index:9999;background:var(--card);border:1px solid var(--border2);border-radius:10px;box-shadow:0 12px 30px rgba(0,0,0,.45);padding:5px;min-width:180px;max-height:240px;overflow:auto}
.pl-at div{display:flex;gap:7px;align-items:center;padding:5px 7px;border-radius:7px;cursor:pointer;font-size:13px}
.pl-at div.on,.pl-at div:hover{background:rgba(88,101,242,.22)}
.pl-gd{background:linear-gradient(90deg,rgba(31,164,99,.22),transparent)} .pl-dch{background:linear-gradient(90deg,rgba(88,101,242,.25),transparent)}
.pl-trow{display:grid;grid-template-columns:150px 1fr;gap:10px;align-items:center;padding:9px 0;border-bottom:1px dashed var(--border2)}
.pl-tx{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.pl-tx .t{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.05);border-radius:9px;padding:4px 8px;font-size:12.5px}
.pl-tx input{width:70px!important;padding:3px 6px!important} .pl-tx select{width:auto!important;padding:3px 6px!important}
@media(max-width:1250px){ .pl-info>div{grid-column:span 6} .pl-dlr{grid-template-columns:1fr 1fr}  .pl-rnd{grid-template-columns:1fr}  .pl-grid{grid-template-columns:1fr} .pl-right{position:static} .pl-dcw,.pl-2col{grid-template-columns:1fr} .pl-g6,.pl-g4{grid-template-columns:1fr 1fr} .pl-phase{grid-template-columns:1fr} .pl-wk{grid-template-columns:1fr 1fr!important} .pl-wk.hd{display:none} }
`;

/* ── สถานะของหน้า ── */
let S=null, dirty=false, saving=false, PRICE={}, WK=null, pcSel='', pcNew=false, dd=null, ddQ='', pkRole='all', pkAll=false, pkQ='', openA=-1, infoOpen=true;
let edText=null, edPost='', tplSel='', edFromTpl=false;
let DC={room:{}, keep:{}, pick:null};
const DR0=()=>({cur:'', path:[], folders:null, err:'', tpl:'', edit:false, editText:null, name:''});
let DR=DR0();

/* ── ข้อมูลพื้นฐาน ── */
// ทุกงานอยู่ครบ — งานที่ยกเลิกแล้วอยู่ท้ายรายการ (เมเนเจอร์เห็นเฉพาะงานที่ตัวเองดูแล)
const myProjects=()=>{ const all=(safe(()=>getProjects(),[])||[]).filter(p=>p&&p.id);
  const mine=role()==='manager'?all.filter(p=>p.managerId===(CU()&&CU().uid)||p.managerId==='*'):all;
  return mine.filter(p=>p.projStatus!=='cancelled').concat(mine.filter(p=>p.projStatus==='cancelled')); };
const staff=id=>id?safe(()=>getStaffById(id),null):null;
const nickOf=id=>{ const s=staff(id); return s?(s.nickname||s.name||id):(id?'('+id+')':''); };
const managers=()=>safe(()=>getAllManagerUsers(),[])||[];
const mgrName=uid=>{ if(!uid) return 'แอดมินดูแลเอง'; if(uid==='*') return '🔄 ทุกเมเนเจอร์ (แบ่งกะ)'; const m=managers().find(x=>x.uid===uid); if(m) return m.nickname||m.email; const uc=safe(()=>ls('mgr_users_cache'),{})||{}; const u=uc[uid]||{}; return u.nickname||(u.staffId&&nickOf(u.staffId))||u.email||'—'; };
const mgrStaff=uid=>{ const sid=uid?safe(()=>_mgrStaffIdOf(uid),''):''; return staff(sid); };
const PCODE=()=>String(S&&S.code||'').trim().toUpperCase();
const STD=()=>PRICE[PCODE()]||null;
const fresh=()=>(safe(()=>getProjects(),[])||[]).find(x=>x.id===S.id)||S.src;
const same=(a,b)=>Math.round(+a||0)===Math.round(+b||0);

/* 🛡️ หลักกันข้อมูลงานเก่าหาย/เปลี่ยนเอง:
   • บันทึกเฉพาะส่วนที่ผู้ใช้แก้จริง (S.t = ช่องข้อมูลที่แตะ · S.rolesT = แตะส่วนคน/ราคา/เวลา · S.dedT = แตะหัก ณ ที่จ่าย)
   • คนที่เรท/หน่วยไม่ตรงกับเรทของหน้าที่ → เก็บเป็น "เรทเฉพาะคน" (s.cu) ไม่ถูกปัดเป็นเรทเดียวกัน
   • ยอดเงินเดิมที่ไม่ตรงสูตร (เคยแก้มือ) → คงยอดเดิม (s.fix) จนกว่าจะแก้ราคาของคนนั้น/หน้าที่นั้นเอง */
function loadProject(id){
  const p=myProjects().find(x=>x.id===id)||myProjects()[0]; if(!p){ S=null; return; }
  const ph=p.phases||{}, ws=(p.workers||[]).filter(Boolean), dur=+p.duration||0;
  const roles={};
  ORDER.forEach(k=>{
    const mine=ws.filter(w=>preOf(w)===k); const key=R[k][3], pp=ph[key]||{};
    const r={k, on:!!(mine.length||ph[key]), st:pp.status||'none',
      start:dOnly(pp.startDate), stime:pp.startTime||'', end:dOnly(pp.deadline), etime:pp.submitTime||'', slots:[],
      endLabel:pp.endLabel||'', sameAs:pp.sameAs||'', note:pp.note||'', step:{}, endLink:pp.endLink||null,
      rounds:Array.isArray(pp.rounds)?pp.rounds.filter(Boolean).map(x=>({label:x.label||'',date:dOnly(x.date),time:x.time||'',...(x.link?{link:x.link}:{})})):(pp.deadline2?[{label:'รอบ 2',date:dOnly(pp.deadline2),time:pp.submitTime2||''}]:[])};
    const base=w=>({n:nickOf(w.id), id:w.id, slot:w.slot, paid:w.status==='paid', ep:w.ep||'', old:+w.amount||0});
    if(k==='dub'){
      r.tiers=(Array.isArray(p.dubTiers)&&p.dubTiers.length?p.dubTiers:[{rate:'',unit:'นาที',qty:0}]).map(t=>({rate:+(t&&t.rate)||0, blank:!t||t.rate===''||t.rate==null, unit:(t&&t.unit)||'นาที', qty:+(t&&t.qty)||0}));
      r.slots=mine.map(w=>{ const s=base(w); let ti=+w.tier||0; if(ti>r.tiers.length) ti=0;
        const fits=t=>t&&!t.blank&&same(t.rate,w.ratePerUnit)&&t.unit===(w.unit||'นาที')&&(!QTYU.includes(t.unit)||same(t.qty,w.qty));
        if(ti&&!fits(r.tiers[ti-1])) ti=0;
        if(!ti){ const f=r.tiers.findIndex(fits); ti=f>=0?f+1:0; }
        s.tier=ti||1; if(!ti) s.cu={rate:+w.ratePerUnit||0, unit:w.unit||'นาที', qty:+w.qty||0};
        return s; });
    } else if(k==='adp'){
      const f=mine.find(w=>(w.unit||'นาที')==='นาที')||mine[0]; r.rate=f?(+f.ratePerUnit||0):0;
      r.slots=mine.map(w=>{ const s=base(w), u=w.unit||'นาที';
        s.min=u==='นาที'?((+w.minWorked||0)||dur):0;
        if(u!=='นาที') s.cu={rate:+w.ratePerUnit||0, unit:u, qty:+w.qty||0};
        else if(!same(w.ratePerUnit,r.rate)) s.cu={rate:+w.ratePerUnit||0, unit:'นาที', qty:0};
        return s; });
    } else {
      const f=mine[0]; r.rate=f?(+f.ratePerUnit||0):0; r.unit=(f&&f.unit)||'นาที'; r.qty=f?(+f.qty||0):0;
      r.slots=mine.map(w=>{ const s=base(w); if(!same(w.ratePerUnit,r.rate)||(w.unit||'นาที')!==r.unit||(QTYU.includes(r.unit)&&!same(w.qty,r.qty))) s.cu={rate:+w.ratePerUnit||0, unit:w.unit||'นาที', qty:+w.qty||0}; return s; });
    }
    if(!r.slots.length) r.slots=[k==='adp'?{n:'',ep:'',min:0}:k==='dub'?{n:'',tier:1}:{n:''}];
    roles[k]=r;
  });
  const dl=String(p.deadline||'');
  const tax=p.tax||{}, taxVals=ORDER.filter(k=>roles[k].on).map(k=>+tax[k]||0), maxTax=Math.max(0,...taxVals);
  const isNew=!ws.some(w=>ORDER.includes(preOf(w)));
  S={id:p.id, src:p, code:p.clientCode||'', seq:p.seq||'', name:p.name||'', type:p.type||'', minutes:dur, eps:+p.episodes||0,
     start:dOnly(p.startDate), deadline:dOnly(dl), dtime:p.deadlineTime||(dl.includes('T')?dl.slice(11,16):''), dlT:dl.includes('T'),
     budType:p.budgetType||'flat', budRate:+p.budgetRate||+p.budgetGross||+p.budget||0, budQty:+p.budgetQty||0, cdp:+p.clientDedPct||0,
     client:p.client||'', link:p.downloadLink||'', secret:p.secretKey||'', mgrId:p.managerId||'',
     ded:(Array.isArray(p.deductions)&&p.deductions.length)?p.deductions.map(d=>({label:d.label||'',pct:+d.pct||0,on:!!d.on}))
         :[{label:'หัก ณ ที่จ่าย (บริษัท)',pct:maxTax||3,on:maxTax>0||isNew}],
     legacyTax:!Array.isArray(p.deductions)&&!isNew&&new Set(taxVals).size>1 ? tax : null,
     isNew, roles, t:{}, rolesT:false, dedT:false, note:p.note||'',
     mgrFee:(()=>{ const ms=mgrStaff(p.managerId); const w=ws.find(x=>preOf(x)==='mgr'&&(!ms||x.id===ms.id)); return w?(+w.amount||0):0; })()};
  // ยอดเดิมที่ไม่ตรงสูตร → คงไว้ (ไม่เปลี่ยนเงินใครถ้าไม่ได้แก้)
  ORDER.forEach(k=>{ const r=roles[k]; r.slots.forEach(s=>{ if(s.id && !same(calc(r,s),s.old)) s.fix=s.old; }); });
  // ห้อง Discord: ใครมีสิทธิ์อยู่แล้ว (บันทึกไว้ตอนอัปเดตสิทธิ์ · ห้องเก่า = ถือว่าทีมในโปรเจกต์อยู่ในห้อง)
  DC={room:{}, keep:{}, pick:null};
  if(p.discordChannelId){ const was=Array.isArray(p.discordRoomMembers)?p.discordRoomMembers:[...new Set(ws.filter(w=>preOf(w)!=='mgr').map(w=>w.id))]; was.forEach(sid=>{ if(sid) DC.room[sid]='in'; }); }
  edText=null; edPost=(safe(()=>_prPosts(p),[])[0]||{}).id||''; tplSel=p.postTplId||''; dd=null; dirty=false;
  DR=DR0(); S.loadedAt=p.updatedAt||''; S.draft=null;
  S.base0=Object.fromEntries(ORDER.map(k=>[k,roleSig(roles[k])])); S.st0=Object.fromEntries(ORDER.map(k=>[k,roles[k].st]));
  if(openA<0 || !S.roles[ORDER[openA]]||!S.roles[ORDER[openA]].on) openA=ORDER.findIndex(k=>S.roles[k].on);
  checkDraft(p.id);
  safe(()=>claimPresence(p.id,'viewing'));
}
// 🔗 "ใช้เดดไลน์เดียวกับ …" — ก๊อปวันเวลาทุกรอบจากหน้าที่ต้นทาง (ชั้นเดียว ไม่ไล่ต่อกันเป็นทอด)
// 🔗 แถวเดดไลน์ที่ "ส่งพร้อม" แถวของหน้าที่อื่น → ใช้วันเวลาเดียวกัน (แถวอื่นของหน้าที่นี้ตั้งเองได้ตามปกติ)
const rowOf=(k,i)=>{ const r=S.roles[k]; if(!r) return null; return i<0?{d:r.end,t:r.etime,lb:r.endLabel||'เดทไลน์'}:(r.rounds&&r.rounds[i]?{d:r.rounds[i].date,t:r.rounds[i].time,lb:r.rounds[i].label||('รอบ '+(i+2))}:null); };
function syncLinks(){ for(let pass=0;pass<3;pass++) ORDER.forEach(k=>{ const r=S.roles[k];
  const fix=(lnk,set)=>{ if(!lnk||!S.roles[lnk.k]||!S.roles[lnk.k].on) return; const x=rowOf(lnk.k,+lnk.i); if(x) set(x); };
  fix(r.endLink, x=>{ r.end=x.d||''; r.etime=x.t||''; });
  (r.rounds||[]).forEach(o=>fix(o.link, x=>{ o.date=x.d||''; o.time=x.t||''; })); }); }
function syncSame(){ if(!S) return; syncLinks(); ORDER.forEach(k=>{ const r=S.roles[k], src=r.sameAs&&S.roles[r.sameAs]; if(!src||src.sameAs) return;
  r.start=src.start; r.stime=src.stime; r.end=src.end; r.etime=src.etime; r.endLabel=src.endLabel; r.rounds=JSON.parse(JSON.stringify(src.rounds||[])); }); }
const on=()=>ORDER.map(k=>S.roles[k]).filter(r=>r.on);
const planIds=()=>[...new Set(on().flatMap(r=>r.slots.map(s=>s.id).filter(Boolean)))];
const WHT=()=>S.ded.filter(d=>d.on).reduce((a,d)=>a+(+d.pct||0),0);
const taxOf=k=>(S.legacyTax&&!S.dedT)?(+S.legacyTax[k]||0):WHT();
// วัน/เวลาที่ยังไม่ได้ตั้ง → ใช้วันของโปรเจกต์แทนตอนคำนวณ/แสดงไทม์ไลน์ (ไม่เขียนลงข้อมูล)
const rS=r=>r.start||S.start||S.deadline, rE=r=>r.end||S.deadline, rST=r=>r.stime||'00:00', rET=r=>r.etime||'23:59';
const hoursOf=r=>{ const a=new Date(rS(r)+'T'+rST(r)), b=new Date(rE(r)+'T'+rET(r)); return (isNaN(a)||isNaN(b))?0:Math.max(0,Math.round((b-a)/36e5)); };
const fmtH=h=>{ h=Math.max(0,Math.round(+h||0)); if(h<24) return h+' ชม.'; const d=Math.floor(h/24), r=h%24; return d+' วัน'+(r?' '+r+' ชม.':''); };
const rds=r=>(r.rounds||[]).filter(x=>x.date);
const hoursTo=(r,date,time)=>{ const a=new Date(rS(r)+'T'+rST(r)), b=new Date(date+'T'+(time||'23:59')); return (isNaN(a)||isNaN(b))?0:Math.max(0,Math.round((b-a)/36e5)); };
const lastEnd=r=>{ const x=rds(r); return x.length?{date:x[x.length-1].date,time:x[x.length-1].time||'23:59'}:{date:rE(r),time:rET(r)}; };
const isLate=r=>!!S.deadline&&[r.end,...rds(r).map(x=>x.date)].some(d=>d&&d>S.deadline);
const tierAmt=t=>amtOf(t.rate,t.unit,t.qty,S.minutes);
const roleUnit=r=>amtOf(r.rate,r.unit,r.qty,S.minutes);
function calc(r,s){ const c=s.cu;
  if(r.k==='adp') return Math.round(c&&c.unit!=='นาที'?amtOf(c.rate,c.unit,c.qty,S.minutes):(+s.min||0)*(c?+c.rate:+r.rate||0));
  if(c) return Math.round(amtOf(c.rate,c.unit,c.qty,S.minutes));
  if(r.k==='dub'){ const t=r.tiers[(s.tier||1)-1]||r.tiers[0]; return Math.round(tierAmt(t)); }
  return Math.round(roleUnit(r)); }
const amt=(r,s)=>s.fix!=null?s.fix:calc(r,s);
const subTot=r=>r.slots.reduce((a,s)=>a+(s.id?amt(r,s):0),0);
const budGross=()=>Math.round(safe(()=>calcBudgetTotal(+S.budRate||0,S.budType,S.minutes,+S.budQty||0),+S.budRate||0));
// ✂️ ลูกค้าหักเงิน % → Budget ที่ใช้คิดกำไร = ยอดหลังหัก
const budget=()=>Math.round(budGross()*(1-Math.min(100,Math.max(0,+S.cdp||0))/100));
const stdHint=(cur,std,fn)=>std==null?'':(+cur!==+std?`<span class="pl-std chg" title="กดเพื่อใช้ราคามาตรฐาน" onclick="${fn}">↺ มาตรฐาน ${std}</span>`:'<span class="pl-std">✓ มาตรฐาน</span>');
// ป้ายบอกในแถวคน: เรทเฉพาะคน / ยอดเดิม
const slotTag=(k,j)=>{ const s=S.roles[k].slots[j]; const out=[];
  if(s.cu) out.push(`<span class="pl-std chg" title="คนนี้ใช้เรทของตัวเอง (ไม่ตรงกับเรทของหน้าที่) — กดเพื่อใช้เรทของหน้าที่" onclick="event.stopPropagation();NDP.unCu('${k}',${j})">เรทเฉพาะคน ${B(s.cu.rate)}/${esc(s.cu.unit)}</span>`);
  if(s.fix!=null) out.push(`<span class="pl-std chg" title="ยอดที่บันทึกไว้เดิมไม่ตรงกับสูตร — คงยอดเดิมไว้ · กดเพื่อคิดใหม่ตามสูตร (${B(calc(S.roles[k],s))})" onclick="event.stopPropagation();NDP.unFix('${k}',${j})">ยอดเดิม</span>`);
  return out.length?'<div style="line-height:1.2">'+out.join(' ')+'</div>':''; };

/* ── ประกอบข้อมูลที่จะบันทึก (ใช้ทั้งตอนบันทึกจริงและตอนเติมข้อความโพสต์) ── */
function buildWorkers(){
  const out=[];
  on().forEach(r=>r.slots.forEach(s=>{ if(!s.id) return;
    const base={id:s.id, slot:s.slot||(r.k==='dub'?'dub-main':r.k+'-only'), amount:amt(r,s), ...(s.ep?{ep:s.ep}:{})};
    const c=s.cu;
    if(r.k==='adp'){ if(c&&c.unit!=='นาที') out.push({...base, ratePerUnit:c.rate, unit:c.unit, qty:c.qty});
      else out.push({...base, ratePerUnit:c?c.rate:(+r.rate||0), unit:'นาที', qty:+s.min||0, minWorked:+s.min||0}); }
    else if(r.k==='dub'){ const t=r.tiers[(s.tier||1)-1]||r.tiers[0]; out.push(c?{...base, ratePerUnit:c.rate, unit:c.unit, qty:c.qty}:{...base, ratePerUnit:+t.rate||0, unit:t.unit, qty:+t.qty||0, tier:s.tier||1}); }
    else out.push(c?{...base, ratePerUnit:c.rate, unit:c.unit, qty:c.qty}:{...base, ratePerUnit:+r.rate||0, unit:r.unit||'นาที', qty:+r.qty||0});
  }));
  return out;
}
// ลายเซ็นของแต่ละหน้าที่ตอนเปิด — หน้าที่ที่ไม่ได้แตะ จะไม่เขียนทับของล่าสุดบนเซิร์ฟเวอร์ (คน/ราคา/เดดไลน์/สถานะ)
function roleSig(r){ const o={...r}; delete o.step; return JSON.stringify(o); }
const roleTouched=k=>!S.base0 || S.t.minutes || roleSig(S.roles[k])!==S.base0[k];
window.S_cdp=v=>{ const n=Math.min(100,Math.max(0,+v||0)); if(n) S.cdpLast=n; NDP.set('cdp',n); };
function applyPlan(f){
  const T=S.t, resend=[];
  // ข้อมูลโปรเจกต์ — เขียนเฉพาะช่องที่แก้
  if(T.code) f.clientCode=PCODE();
  if(T.seq) f.seq=parseInt(S.seq)||0;
  if(T.name||T.code||T.seq) f.name=String(S.name||'').trim()||safe(()=>projCode(f),'')||f.name||'';
  if(T.type) f.type=S.type;
  if(T.minutes) f.duration=+S.minutes||0;
  if(T.eps) f.episodes=+S.eps||0;
  if(T.start) f.startDate=S.start||'';
  if(T.deadline||T.dtime){ if(S.dlT){ f.deadline=S.deadline?(S.deadline+(S.dtime?'T'+S.dtime:'')):''; } else { f.deadline=S.deadline||''; if(S.dtime) f.deadlineTime=S.dtime; } }
  if(T.budType||T.budRate||T.budQty||T.cdp||(T.minutes&&S.budType==='per-minute')){ f.budgetType=S.budType; f.budgetRate=+S.budRate||0; f.budgetQty=+S.budQty||0; f.budgetGross=budGross(); f.clientDedPct=+S.cdp||0; f.budget=budget(); }
  if(T.link) f.downloadLink=S.link||'';
  if(T.secret) f.secretKey=S.secret||'';
  if(isAdm()){ if(T.client) f.client=S.client; if(T.mgrId) f.managerId=S.mgrId||''; }
  if(T.note) f.note=S.note||'';
  // 💰 ค่าเหมา Manager (แอดมินเท่านั้น) = รายการในหมวด mgr ของเมเนเจอร์คนนั้น · ระบบเดิมของหน้าโปรเจกต์ใช้ชุดเดียวกัน
  if(isAdm() && (T.mgrFee||T.mgrId)){ const ms=mgrStaff(S.mgrId), fee=+S.mgrFee||0; f.workers=(f.workers||[]).filter(Boolean);
    if(T.mgrId){ const prev=mgrStaff(S.src.managerId); if(prev&&(!ms||prev.id!==ms.id)) f.workers=f.workers.filter(w=>!(preOf(w)==='mgr'&&w.id===prev.id&&w.status!=='paid')); }
    if(ms){ const i=f.workers.findIndex(w=>preOf(w)==='mgr'&&w.slot!=='mgr-comm'&&w.id===ms.id);
      if(fee>0){ if(i>=0) Object.assign(f.workers[i],{amount:fee, ratePerUnit:fee, unit:'เหมา'}); else f.workers.push({id:ms.id, slot:'mgr-only', amount:fee, ratePerUnit:fee, unit:'เหมา', qty:0, status:'pending', note:'', comment:'', confirmStatus:'none'}); }
      else if(i>=0 && f.workers[i].status!=='paid') f.workers.splice(i,1); } }
  // คน · ราคา · เวลา — เขียนเฉพาะเมื่อแตะส่วนนี้
  if(S.rolesT){
    const old=(f.workers||[]).filter(Boolean), TK=new Set(ORDER.filter(roleTouched)), nw=buildWorkers().filter(w=>TK.has(preOf(w))), used=new Set();
    const merged=nw.map(w=>{ const i=old.findIndex((x,ix)=>!used.has(ix)&&x.id===w.id&&x.slot===w.slot); const ex=i>=0?old[i]:null; if(i>=0) used.add(i);
      if(!ex) return {...w, status:'pending', note:'', comment:'', confirmStatus:'none'};
      const m={...ex, ...w};
      if(!same(ex.amount,w.amount) && ['sent','confirmed','rejected'].includes(ex.confirmStatus)){
        m.confirmStatus='none'; m.confirmSentAt=null; m.confirmRespondedAt=null; m.confirmRejectReason=null; resend.push({id:w.id,slot:w.slot}); }
      return m; });
    // หน้าที่ที่แตะ = ใช้ของในหน้านี้ · หน้าที่ที่ไม่ได้แตะ = คงของล่าสุด (เผื่อคนอื่นแก้หลังเราเปิด) · ค่าเมเนเจอร์ (mgr) และหมวดอื่นคงเดิม
    f.workers=[...ORDER.flatMap(k=>TK.has(k)?merged.filter(w=>preOf(w)===k):old.filter(w=>preOf(w)===k)), ...old.filter(w=>!ORDER.includes(preOf(w)))];
    const d=S.roles.dub; if(TK.has('dub')) f.dubTiers=d.tiers.map(t=>({rate:t.blank?'':(+t.rate||0), unit:t.unit||'นาที', qty:+t.qty||0}));
    const ph={...(f.phases||{})};
    ORDER.forEach(k=>{ const r=S.roles[k], key=R[k][3]; if(!TK.has(k)) return;
      const stKeep=S.st0&&r.st===S.st0[k]&&ph[key]&&ph[key].status;   // ไม่ได้กดเปลี่ยนสถานะ → คงสถานะล่าสุด (หน้าติดตามงานอาจอัปเดต)
      if(r.on && (ph[key] || r.start || r.end || r.etime || r.stime || r.note || r.endLabel || r.sameAs || (r.rounds||[]).length || (r.st&&r.st!=='none'))){ const o=ph[key]||{}; ph[key]={...o, startDate:r.start||'', deadline:r.end||'', submitTime:r.etime||'', status:stKeep||r.st||'none', note:r.note||''}; if(r.stime) ph[key].startTime=r.stime;
        if(r.endLabel) ph[key].endLabel=r.endLabel; else delete ph[key].endLabel;
        if(r.sameAs) ph[key].sameAs=r.sameAs; else delete ph[key].sameAs;
        if(r.endLink) ph[key].endLink=r.endLink; else delete ph[key].endLink;
        // 🏁 เดดไลน์รอบถัดไป (รอบ 2/ไฟนอล ฯลฯ) · รอบแรกที่เพิ่ม = deadline2 ให้ระบบเดิม (บรีฟ/ติดตามงาน) อ่านได้
        const rs=(r.rounds||[]).filter(x=>x.date||x.link).map(x=>({label:String(x.label||'').trim()||'รอบถัดไป', date:x.date||'', time:x.time||'', ...(x.link?{link:x.link}:{})}));
        if(rs.length||o.rounds||o.deadline2){ ph[key].rounds=rs; if(rs[0]){ ph[key].deadline2=rs[0].date; if(rs[0].time) ph[key].submitTime2=rs[0].time; else delete ph[key].submitTime2; } else { delete ph[key].deadline2; delete ph[key].submitTime2; } } }
      else if(!r.on) delete ph[key]; });
    f.phases=ph;
    if(merged.length && !['done','cancelled','inprogress'].includes(f.projStatus) && !(f.projStatus==='paid' && (f.workers||[]).every(w=>!w||w.status==='paid'))) f.projStatus='inprogress';   // งานจ่ายครบแล้ว เปิดดู/บันทึกแผน สถานะไม่ถอยกลับ
  }
  // หัก ณ ที่จ่าย — งานเดิมที่หักแยกตามหน้าที่ไว้ ไม่แตะจนกว่าจะแก้ช่องนี้เอง · งานใหม่ใช้ค่าเริ่มต้น 3%
  if(S.dedT || (S.isNew && S.rolesT) || Array.isArray(f.deductions)){
    if(S.dedT || !S.legacyTax){ const tx={...(f.tax||{})}; ORDER.forEach(k=>{ tx[k]=WHT(); }); f.tax=tx; f.deductions=S.ded.map(d=>({label:d.label, pct:+d.pct||0, on:!!d.on})); }
  }
  return resend;
}
function previewProj(){ syncSame(); const f=JSON.parse(JSON.stringify(S.src)); applyPlan(f); return f; }

/* ── 📝 แบบร่าง (เก็บในระบบ misc/plandraft_<id> — ทีม/คิวจ่ายเงินยังไม่เห็น · ทุกคนที่เปิดงานนี้เห็นแถบแบบร่าง) ── */
const DKEY=id=>'plandraft_'+id;
const packS=()=>{ const o={...S}; delete o.src; delete o.draft; return JSON.parse(JSON.stringify(o)); };
async function checkDraft(id){ let d=safe(()=>ls(DKEY(id)),null); try{ const v=await fbLoadKeyed(DKEY(id)); if(v!==undefined) d=v; }catch(e){}
  if(!S||S.id!==id) return; S.draft=(d&&d.data&&d.at)?d:null; render(); }
async function saveDraftNow(){ if(!S) return; syncSame();
  const me=safe(()=>_meForPresence(),null)||{}; const d={at:new Date().toISOString(), by:me.email||'', byName:me.nickname||'', data:packS(), base:S.loadedAt||''};
  await fbSaveKeyed(DKEY(S.id), d); S.draft=d; dirty=false; say('📝 บันทึกแบบร่างแล้ว — ยังไม่บันทึกจริง (ทีมยังไม่เห็น)','success'); render(); }
async function dropDraft(id){ try{ await fbSaveKeyed(DKEY(id), null); }catch(e){} if(S&&S.id===id) S.draft=null; }
function openDraft(){ const d=S&&S.draft; if(!d) return; const keep={src:S.src, id:S.id, loadedAt:S.loadedAt};
  S={...d.data, ...keep, draft:d}; dirty=true; say('📝 เปิดแบบร่างของ '+(d.byName||'')+' แล้ว — กด ✅ บันทึกโปรเจกต์ เมื่อพร้อม','info'); render(); }

/* ── ⚠️ ชนกัน: เตือนเฉพาะเมื่อ "คนอื่น" บันทึกงานนี้หลังจากเราเปิด · คนเดิมบันทึกเอง = ผ่านเลย ── */
async function remoteCopy(id){ try{ if(typeof _fbDatabase!=='undefined'&&_fbDatabase){ const sn=await _fbDatabase.ref('projects/'+id).get(); if(sn.exists()) return sn.val(); } }catch(e){} return fresh(); }
function diffSummary(a,b){ const out=[], L={name:'ชื่อ',deadline:'เดดไลน์ลูกค้า',budget:'Budget',duration:'นาที',episodes:'ตอน',managerId:'Manager',downloadLink:'ลิงก์งาน',note:'หมายเหตุ'};
  Object.keys(L).forEach(k=>{ if(String((a||{})[k]??'')!==String((b||{})[k]??'')) out.push(L[k]); });
  const wk=x=>((x&&x.workers)||[]).filter(Boolean).map(w=>w.id+':'+w.slot+':'+w.amount).sort().join('|'); if(wk(a)!==wk(b)) out.push('คน/ราคา');
  if(JSON.stringify((a||{}).phases||{})!==JSON.stringify((b||{}).phases||{})) out.push('เดดไลน์หน้าที่');
  return out.join(' · ')||'รายละเอียดย่อย'; }
function conflictAsk(remote){ return new Promise(res=>{
  const who=remote._lastSavedBy||'คนอื่น', when=safe(()=>_prTimeAgo(remote.updatedAt),'');
  safe(()=>_tagOverlayShow('⚠️ มีคนบันทึกงานนี้หลังจากคุณเปิด', `<div style="background:var(--bg2,rgba(255,255,255,.05));border-radius:10px;padding:9px 11px;font-size:13px;line-height:1.8">👤 <b>${esc(who)}</b> บันทึกเมื่อ <b>${esc(when)}</b><br>เขาแก้: ${esc(diffSummary(S.src,remote))}</div>
    <div class="pl-mut" style="margin:8px 0;line-height:1.7">ถ้าบันทึกทับ ส่วนที่ <b>${esc(who)}</b> แก้ในช่องเดียวกันจะถูกแทนด้วยของคุณ</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end"><button class="btn btn-outline" id="cf-x">ยกเลิก</button><button class="btn btn-outline" id="cf-load">🔄 โหลดของ ${esc(who)} มาดู</button><button class="btn btn-blue" id="cf-draft">📝 เก็บของฉันเป็นแบบร่าง</button><button class="btn btn-outline" id="cf-over" style="border-color:var(--orange);color:var(--orange)">บันทึกทับ</button></div>`, 560));
  setTimeout(()=>{ const ov=()=>document.getElementById('tag-overlay'); const done=v=>{ ov()?.remove(); res(v); };
    [['cf-x','cancel'],['cf-load','load'],['cf-draft','draft'],['cf-over','over']].forEach(([id,v])=>{ const b=$(id); if(b) b.onclick=()=>done(v); }); },50); }); }

async function save(quiet){
  if(!S||saving) return false;
  if(!String(S.name||'').trim() && !(PCODE()&&S.seq)){ say('กรอกชื่อโปรเจกต์ หรือรหัสงาน + ลำดับ','error'); return false; }
  const nw=buildWorkers();
  const gone=(S.src.workers||[]).filter(w=>w&&ORDER.includes(preOf(w))&&w.status==='paid'&&!nw.some(x=>x.id===w.id&&x.slot===w.slot));
  if(gone.length && !confirm('⚠️ เอาคนที่ "จ่ายเงินแล้ว" ออกจากงาน: '+gone.map(w=>nickOf(w.id)).join(', ')+'\nรายการจ่ายของคนนี้จะหายจากโปรเจกต์ — ยืนยัน?')) return false;
  const chg=(S.src.workers||[]).filter(w=>w&&w.status==='paid').map(w=>({w, n:nw.find(x=>x.id===w.id&&x.slot===w.slot)})).filter(o=>o.n&&(+o.n.amount||0)!==(+o.w.amount||0));
  if(chg.length && !confirm('⚠️ ยอดของคนที่ "จ่ายเงินแล้ว" จะเปลี่ยน:\n'+chg.map(o=>'• '+nickOf(o.w.id)+' '+B(o.w.amount)+' → '+B(o.n.amount)).join('\n')+'\n\nยืนยันบันทึก?')) return false;
  syncSame();
  // ⚠️ มีคนอื่นบันทึกหลังจากเราเปิดไหม (คนเดิม = ผ่าน)
  { const remote=await remoteCopy(S.id), me=(safe(()=>_meForPresence(),null)||{}).email||'~';
    if(remote && (remote.updatedAt||'')!==(S.loadedAt||'') && (remote._lastSavedByEmail||'')!==me){
      const ch=await conflictAsk(remote);
      if(ch==='cancel') return false;
      if(ch==='draft'){ await saveDraftNow(); return false; }
      if(ch==='load'){ if(dirty && !confirm('โหลดของล่าสุดมาแทน — สิ่งที่แก้ค้างไว้จะหาย (ถ้าอยากเก็บ กดยกเลิก แล้วบันทึกแบบร่างก่อน)')) return false; loadProject(S.id); render(); return false; } } }
  saving=true; busy(true);
  let resend=[];
  try{
    const res=await saveProjectMerge(S.id, f=>{ resend=applyPlan(f); });
    if(!res||res.ok===false){ say('บันทึกไม่สำเร็จ: '+((res&&res.error&&res.error.message)||''),'error'); return false; }
    const saved=res.saved||fresh();
    safe(()=>syncPhasesToTrkCard(S.id, saved.phases));
    if(role()==='manager') safe(()=>notifyAdmin('project-updated',{projId:S.id, projName:saved.name}));
    else if(saved.managerId && saved.managerId!=='*' && saved.managerId!==(S.src.managerId||'')) safe(()=>addNotification({type:'project',title:'🗂️ คุณได้รับมอบหมายโปรเจกต์ใหม่',text:`${saved.name} — เข้าไปวางแผนงานได้เลย`,recipientUid:saved.managerId,projId:S.id}));
    audit('project.plan', saved.name, 'บันทึกจากหน้าวางแผนงาน ('+nw.length+' คน)');
    if(S.draft) await dropDraft(S.id);
    const keep={openA, infoOpen, edText, edPost, tplSel, DC, DR};
    loadProject(S.id); ({openA, infoOpen, edText, edPost, tplSel, DC, DR}=keep);
    if(!quiet) say('💾 บันทึกแล้ว','success');
    if(resend.length && isAdm()) safe(()=>_promptResendConfirms(S.id, resend));
    safe(()=>{ renderProjects(); renderDash(); updateQueueBadge(); });
    return true;
  }catch(e){ say('บันทึกไม่สำเร็จ: '+e.message,'error'); return false; }
  finally{ saving=false; busy(false); render(); }
}

/* ── คนในทีม + รอบลงคิว ── */
const teamOf=k=>{ const cat=R[k][3]; const seen=new Set();
  return (safe(()=>getAllStaff(),[])||[]).filter(s=>s&&s.id&&!seen.has(s.id)&&seen.add(s.id)&&safe(()=>isStaffAssignable(s),true)&&!safe(()=>_isAdminStaff(s.id),false))
    .filter(s=>(s.categories&&s.categories.length?s.categories:[s.category]).includes(cat))
    .sort((a,b)=>String(a.nickname||a.name||'').localeCompare(String(b.nickname||b.name||''),'th')); };
// ห้องลงคิวที่ใช้ร่วมกัน (บท+QC · มิกซ์+ซับ) → คำตอบจากห้องเดียวกันนับให้ทุกหน้าที่ในห้องนั้น
function catGroup(cat){ const ch=safe(()=>getDiscordCfg().channels,{})||{}, av=safe(()=>AV_CATS,{})||{};
  const g=new Set([cat]); Object.keys(av).forEach(c=>{ if(c===cat) return;
    if((ch[cat]&&ch[c]&&ch[cat]===ch[c]) || (av[cat]&&av[c]&&av[cat].channel&&av[cat].channel!=='-'&&av[cat].channel===av[c].channel)) g.add(c); });
  return g; }
// 🔄 ดึงคำตอบจาก Discord อัตโนมัติ (ตอนเปิดหน้า + ทุก 2 นาทีระหว่างเปิดหน้าอยู่) — ใช้ตัวดึงเดิมของหน้าลงคิว
let QP={busy:false, at:0, err:''};
async function pullQueue(force){
  if(QP.busy) return; if(!force && Date.now()-QP.at<60000) return;
  const rounds=safe(()=>getRounds().filter(r=>r.status==='open'),[])||[]; if(!rounds.length) return;
  if(typeof pullFromDiscord!=='function') return;
  QP.busy=true; QP.err=''; let keep=null; try{ keep=_avRoundId; }catch(e){}
  // ⚡ ดึงทุกรอบพร้อมกัน (ตัวดึงอ่าน _avRoundId ตอนเริ่มทันที ก่อนรอเน็ต — สลับรอบแล้วเรียกต่อกันได้)
  try{ const jobs=rounds.map(r=>{ _avRoundId=r.id; return Promise.resolve(pullFromDiscord(true)).then(st=>{ if(st&&st.error) QP.err=st.error; }).catch(e=>{ QP.err=String(e.message||e); }); });
    render(); await Promise.all(jobs); }
  finally{ try{ _avRoundId=keep; }catch(e){} QP.busy=false; QP.at=Date.now(); }
  const pg=$('page-nd-plan'); if(!pg||pg.classList.contains('hidden')) return;
  const ae=document.activeElement; if(dd||pjOpen||(ae&&pg.contains(ae)&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)&&ae.id!=='pl-pkq')) return;
  render();
}
setInterval(()=>{ const pg=$('page-nd-plan'); if(pg&&!pg.classList.contains('hidden')&&!document.hidden) pullQueue(true); }, 120000);
function queue(){ // คำตอบจากรอบลงคิวที่เปิดอยู่ (ไม่มีแอดมิน — _alcPeople กรองไว้แล้ว)
  const ppl=safe(()=>_alcPeople(),[])||[], rounds=safe(()=>getRounds().filter(r=>r.status==='open'),[])||[];
  return {rounds, ppl:ppl.map(o=>({n:o.staff.nickname||o.staff.name, id:o.sid, cats:[...new Set(o.replies.map(x=>x.cat))], free:o.replies.some(x=>x.status!=='unavailable'&&x.status!=='declined'), msg:(o.replies.map(x=>x.freeText).filter(Boolean).pop()||'')}))}; }
const roundLabel=rs=>[...new Set(rs.map(r=>safe(()=>_roundRangeLabel(r),'')).filter(x=>x&&x!=='—'))].join(' · ');

/* ── ข้อมูลโปรเจกต์ ── */
function infoHTML(){ const adm=isAdm(), ms=mgrStaff(S.mgrId);
  const C=(n,lbl,body,cls='')=>`<div class="pl-c${n} ${cls}"><label class="pl-l">${lbl}</label>${body}</div>`;
  return `<div class="pl-info">
   ${C(1,'รหัส',`<input class="form-input" style="font-weight:800" value="${esc(S.code)}" onchange="NDP.set('code',this.value.toUpperCase())">`)}
   ${C(1,'ลำดับ',`<input class="form-input" style="font-weight:800" value="${esc(S.seq)}" onchange="NDP.set('seq',this.value)">`)}
   ${C(4,'ชื่อโปรเจกต์ *',`<input class="form-input" value="${esc(S.name)}" onchange="NDP.set('name',this.value)">`)}
   ${C(2,'ประเภทงาน',`<select class="form-input form-select" onchange="NDP.set('type',this.value)">${[...new Set(['',S.type,'หนัง','ซีรีย์','อนิเมะ','อนิเมชัน','หนังแนวตั้ง','เกม','โฆษณา','บรรยาย','หนังสือเสียง','เพลง','มิกซ์'])].map(t=>`<option${t===S.type?' selected':''}>${esc(t)}</option>`).join('')}</select>`)}
   ${C(1,'นาที',`<input class="form-input" type="number" step="any" value="${S.minutes||''}" placeholder="—" onchange="NDP.set('minutes',+this.value||0)">`)}
   ${C(1,'ตอน (Ep.)',`<input class="form-input" type="number" value="${S.eps||''}" placeholder="—" onchange="NDP.set('eps',+this.value||0)">`)}
   ${C(2,'🗂️ Manager',adm?`<select class="form-input form-select" onchange="NDP.set('mgrId',this.value)"><option value="">— แอดมินดูแลเอง —</option><option value="*"${S.mgrId==='*'?' selected':''}>🔄 ทุกเมเนเจอร์ (แบ่งกะ)</option>${managers().map(m=>`<option value="${esc(m.uid)}"${m.uid===S.mgrId?' selected':''}>${esc(m.nickname||m.email)}</option>`).join('')}</select>`:`<div class="pl-lock">${esc(mgrName(S.mgrId))}</div>`)}

   ${C(2,'วันเริ่มงาน',`<input class="form-input" type="date" value="${esc(S.start)}" onchange="NDP.set('start',this.value)">`)}
   ${C(4,'🏁 Deadline ลูกค้า',`<div class="pl-dt"><input class="form-input" type="date" value="${esc(S.deadline)}" onchange="NDP.set('deadline',this.value)"><input class="form-input pl-time" type="text" inputmode="numeric" maxlength="5" placeholder="--:--" autocomplete="off" value="${esc(S.dtime)}" onchange="NDP.tm(this,v=>NDP.set('dtime',v))"></div>`)}
   ${C(3,'Budget จากลูกค้า',`<div class="pl-dt"><select class="form-input form-select" style="width:92px;flex-shrink:0" onchange="NDP.set('budType',this.value)">${[['flat','เหมา'],['per-minute','นาที'],['per-hour','ชั่วโมง'],['per-page','หน้า'],['per-day','วัน'],['per-episode','บท'],['per-project','โปรเจกต์']].map(([v,l])=>`<option value="${v}"${v===S.budType?' selected':''}>${l}</option>`).join('')}</select><input class="form-input" type="number" step="any" value="${S.budRate||''}" onchange="NDP.set('budRate',+this.value||0)">${['flat','per-minute','per-project'].includes(S.budType)?'':`<input class="form-input" type="number" step="any" style="width:72px;flex-shrink:0" value="${S.budQty||''}" placeholder="จำนวน" onchange="NDP.set('budQty',+this.value||0)">`}</div><div class="pl-cdp" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:5px;font-size:12px"><label style="display:flex;align-items:center;gap:5px;cursor:pointer" title="ลูกค้าหักเงินจากงบ → Budget ลดตาม % · กำไรคิดจากยอดหลังหัก"><input type="checkbox" ${S.cdp?'checked':''} onchange="NDP.set('cdp',this.checked?(S.cdpLast||3):0)"> ✂️ ลูกค้าหักเงิน</label>${S.cdp?`<input class="form-input" type="number" min="0" max="100" step="any" style="width:64px;padding:3px 6px;text-align:center" value="${S.cdp}" onchange="S_cdp(this.value)">%<span style="color:var(--orange)">หัก ${B(budGross()-budget())} → เหลือ <b style="color:var(--accent2)">${B(budget())}</b></span>`:''}</div>`)}
   ${C(3,adm?'ชื่อ / URL ลูกค้า':'ลูกค้า',adm?`<input class="form-input" value="${esc(S.client)}" onchange="NDP.set('client',this.value)">`:'<div class="pl-lock">🔒 เฉพาะแอดมิน</div>')}

   ${C(3,'🔗 Link โหลดงาน',`<input class="form-input" value="${esc(S.link)}" placeholder="https://…" onchange="NDP.set('link',this.value)">`)}
   ${C(2,'🔑 Secret key',`<input class="form-input" value="${esc(S.secret)}" placeholder="เห็นเฉพาะทีมที่เกี่ยวข้อง" onchange="NDP.set('secret',this.value)">`)}
   ${C(4,'🧾 หัก ณ ที่จ่าย (จากค่าจ้างทีม · ค่าเริ่มต้น 3%)',`<div class="pl-ded">${S.ded.map((d,j)=>`<span class="d ${d.on?'on':''}"><input type="checkbox" ${d.on?'checked':''} onchange="NDP.ded(${j},'on',this.checked)">${j===0?`<b>${d.pct}%</b> ${esc(d.label)}`:`<input class="form-input" style="width:96px;padding:3px 6px" value="${esc(d.label)}" onchange="NDP.ded(${j},'label',this.value)"><input class="form-input" style="width:46px;padding:3px 6px" value="${d.pct}" onchange="NDP.ded(${j},'pct',+this.value||0)">% <a style="cursor:pointer;opacity:.6" onclick="NDP.ded(${j},'del')">✕</a>`}</span>`).join('')}<button class="btn btn-outline btn-sm" title="เพิ่มรายการหักอื่น" onclick="NDP.ded(-1,'add')">＋</button></div>
     <div class="pl-mut" style="margin-top:3px">${S.legacyTax&&!S.dedT?`<span class="pl-warn">งานเดิมหักแยกตามหน้าที่ (${ORDER.filter(k=>S.roles[k].on).map(k=>R[k][0]+' '+(+S.legacyTax[k]||0)+'%').join(' · ')}) — คงไว้ตามเดิม · แก้ช่องนี้ = ใช้ค่าเดียวทุกหน้าที่</span>`:WHT()?`รวมหัก <b>${WHT()}%</b> จากค่าจ้างทุกคนในงานนี้`:'<span class="pl-warn">ไม่หัก — เช่น งานสั่งในชื่อส่วนตัว</span>'}</div>`)}

   ${C(3,'💰 ค่าเหมา Manager'+(adm?'':' <span class="pl-mut">(แอดมินตั้ง)</span>'),!S.mgrId?'<div class="pl-lock">— เลือก Manager ก่อน —</div>':adm?(ms?`<div class="pl-dt"><input class="form-input" type="number" step="any" value="${S.mgrFee||''}" placeholder="0" onchange="NDP.set('mgrFee',+this.value||0)"><span class="pl-mut" style="align-self:center;white-space:nowrap">฿ / งาน</span></div>`:'<div class="pl-lock pl-warn">เมเนเจอร์คนนี้ยังไม่ผูกกับรายชื่อทีม</div>'):`<div class="pl-lock">${S.mgrFee?B(S.mgrFee):'—'}</div>`)}
   ${C(12,'📝 หมายเหตุ (การหัก / เงื่อนไข)',`<textarea class="form-input note-grow" rows="2" style="resize:vertical;overflow:hidden;line-height:1.55" placeholder="— (Enter = ขึ้นบรรทัดใหม่)" onchange="NDP.set('note',this.value)">${esc(S.note)}</textarea>`)}
  </div>
  `; }

/* ── หน้าที่ · คน · ราคา · เวลา ── */
function nameBtn(k,j){ const r=S.roles[k], s=r.slots[j], open=dd&&dd.k===k&&dd.j===j;
  const pool=teamOf(k), q=ddQ.trim().toLowerCase(), BZd=open?busyMap():{};
  return `<div class="pl-nb" onclick="event.stopPropagation();NDP.dd('${k}',${j})">${av(s.n)}<div style="min-width:0">${s.n?`<b>${esc(s.n)}</b>${s.paid?' <span class="pl-paid">✓ จ่ายแล้ว</span>':''}`:'<span class="pl-mut">กดเพื่อเลือกคน…</span>'}</div>
   ${open?`<div class="pl-dd" onclick="event.stopPropagation()"><input class="form-input" id="pl-ddq" style="padding:4px 8px;margin-bottom:5px" placeholder="🔍 พิมพ์ชื่อ…" value="${esc(ddQ)}" oninput="NDP.ddq(this.value)"><div id="pl-ddlist">
     ${pool.filter(x=>!q||String((x.nickname||'')+' '+(x.name||'')).toLowerCase().includes(q)).slice(0,60).map(x=>`<div class="op" onclick="NDP.pick('${k}',${j},'${esc(x.id)}')">${av(x.nickname||x.name)}${esc(x.nickname||x.name)}<small class="pl-mut">${esc(x.name&&x.nickname?x.name:'')}${x.discordId?'':' · ไม่มีดิส'}</small>${safe(()=>staffDemoChip(x,10),'')}${(BZd[x.id]||[]).length?`<small style="color:var(--orange);margin-left:4px" title="${esc(BZd[x.id].map(y=>y.code+' · '+R[y.c][0]+' · ส่ง '+dmy(y.dl)).join('\n'))}">⏳ ติด ${BZd[x.id].length} งาน</small>`:''}</div>`).join('')||'<div class="pl-mut" style="padding:6px">ไม่พบชื่อ (ดูเฉพาะคนในทีมหน้าที่นี้)</div>'}</div>
     ${s.n?`<div class="op" style="color:var(--red)" onclick="NDP.pick('${k}',${j},'')">✕ เอาชื่อออก (เก็บช่องไว้)</div>`:''}</div>`:''}</div>`; }

function bodyHTML(k){ syncSame(); const r=S.roles[k], hr=hoursOf(r), st=STD();
  const late=r.end&&S.deadline&&r.end>S.deadline, multi=(r.rounds||[]).length>0;
  const lk=r.sameAs&&S.roles[r.sameAs]?r.sameAs:'', dis=lk?'disabled':'';
  // ⏱ ชั่วโมงทำงาน (เริ่ม → ส่งรอบนี้) · กด −/+ = ลด/เพิ่มทีละ 1 ชม. · พิมพ์ตัวเลข = ตั้งเวลาส่งเป็นเริ่ม + กี่ชม.
  const step=(i,d,t)=>{ const h=d?hoursTo(r,d,t):''; return `<span class="pl-step" title="ชั่วโมงทำงาน (เริ่ม → ส่ง) · กด −/+ ทีละ 1 ชม. หรือพิมพ์จำนวนชั่วโมง"><button ${dis} onclick="NDP.shift('${k}',${i},-1)">−</button><input ${dis} value="${h}" placeholder="—" onchange="NDP.setHrs('${k}',${i},this.value)"><span>ชม.</span><button ${dis} onclick="NDP.shift('${k}',${i},1)">+</button></span>`; };
  const opts=ORDER.filter(x=>x!==k&&S.roles[x].on).flatMap(x=>[-1,...(S.roles[x].rounds||[]).map((_,j)=>j)].map(j=>({v:x+'|'+j, l:R[x][1]+' '+R[x][0]+' · '+((rowOf(x,j)||{}).lb||'')})));
  const linkCtl=(i,lnk)=>{ const cur=lnk?lnk.k+'|'+lnk.i:''; if(!opts.length) return '<span></span>';
    return `<span class="pl-lnk ${cur?'on':''}" title="ส่งรอบนี้พร้อมเดดไลน์ของหน้าที่อื่น (วันเวลาตามกันอัตโนมัติ)"><select class="form-input form-select" ${dis} onchange="NDP.rowLink('${k}',${i},this.value)"><option value="">🔗 ส่งพร้อม…</option>${opts.map(o=>`<option value="${esc(o.v)}"${o.v===cur?' selected':''}>🔗 ${esc(o.l)}</option>`).join('')}</select></span>`; };
  const dlRow=(i,lbl,d,t,late)=>{ const h=d?hoursTo(r,d,t):null, lnk=i<0?r.endLink:((r.rounds||[])[i]||{}).link, ld=(dis||lnk)?'disabled':'';
    return `<div class="pl-dlr"><input class="form-input" ${dis} value="${esc(lbl)}" placeholder="${i<0?'เดทไลน์':'ชื่อรอบ เช่น Final'}" onchange="NDP.dlSet('${k}',${i},'label',this.value)"><input class="form-input" type="date" ${ld} value="${esc(d)}" style="${late?'border-color:var(--red)':''}" onchange="NDP.dlSet('${k}',${i},'date',this.value)"><input class="form-input pl-time" type="text" inputmode="numeric" maxlength="5" placeholder="--:--" autocomplete="off" ${ld} value="${esc(t)}" onchange="NDP.tm(this,v=>NDP.dlSet('${k}',${i},'time',v))">${lnk?'<span class="pl-mut" style="font-size:11px;text-align:center">ตามหน้าที่ที่เลือก</span>':step(i,d,t)}${linkCtl(i,lnk)}<span class="pl-dur2">${h==null?'⏱ —':'⏱ <b>'+fmtH(h)+'</b>'}${late?' <span class="pl-bad">เลยเดดไลน์ลูกค้า</span>':''}</span>${i<0?'<span></span>':`<span class="pl-x" title="ลบรอบนี้" ${lk?'style="visibility:hidden"':''} onclick="NDP.rndDel('${k}',${i})">✕</span>`}</div>`; };
  const time=`<div class="pl-dlbox ${lk?'linked':''}">
    <div class="pl-st"><span class="pl-mut">📅 เริ่ม</span><input class="form-input" type="date" ${dis} value="${esc(r.start)}" onchange="NDP.r('${k}','start',this.value)"><input class="form-input pl-time" type="text" inputmode="numeric" maxlength="5" placeholder="--:--" autocomplete="off" ${dis} value="${esc(r.stime)}" onchange="NDP.tm(this,v=>NDP.r('${k}','stime',v))"></div>
    <div class="pl-mut" style="margin:6px 0 4px">🏁 เดดไลน์ — ตั้งชื่อแต่ละรอบเองได้ (ชื่อนี้ขึ้นในโพสต์ใต้หัวข้อ "${esc(R[k][0])}")</div>
    ${dlRow(-1, r.endLabel||'', r.end, r.etime, late)}
    ${(r.rounds||[]).map((x,i)=>dlRow(i, x.label, x.date, x.time, x.date&&S.deadline&&x.date>S.deadline)).join('')}
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px">${lk?'':`<button class="btn btn-outline btn-sm" onclick="NDP.rndAdd('${k}')">＋ เพิ่มเดดไลน์</button>`}
      ${lk?`<span class="pl-mut">🔗 เดดไลน์ทั้งหมดตาม ${esc(R[lk][0])} (ตั้งไว้แบบเดิม)</span><button class="btn btn-outline btn-sm" onclick="NDP.same('${k}','')">ยกเลิก · ตั้งเองทีละรอบ</button>`:'<span class="pl-mut">🔗 ส่งพร้อมหน้าที่อื่น = เลือกที่ช่อง "ส่งพร้อม…" ท้ายแต่ละรอบ</span>'}
      <span style="flex:1"></span><span class="pl-mut">👥 คน</span><div class="pl-cnt"><button onclick="NDP.cnt('${k}',-1)">−</button><b>${r.slots.length}</b><button onclick="NDP.cnt('${k}',1)">+</button></div></div>
    <input class="form-input" style="margin-top:8px" value="${esc(r.note||'')}" placeholder="📝 โน้ตแบ่งงาน เช่น ใช้ 4 คน · คนที่1 Ep.1-21" onchange="NDP.r('${k}','note',this.value)"></div>`;
  const unitSel=(v,fn)=>`<select class="form-input form-select" onchange="${fn}">${UNITS.map(u=>`<option${u===v?' selected':''}>${u}</option>`).join('')}</select>`;
  const qtyIn=(u,q,fn)=>QTYU.includes(u)?`× <input class="form-input" style="width:54px!important" type="number" step="any" value="${q||''}" onchange="${fn}">`:(u==='นาที'?`<span class="pl-mut">× ${S.minutes||0} นาที</span>`:'');
  let rate='', head='', rows='';
  if(k==='adp'){ const sm=r.slots.reduce((a,s)=>a+(+s.min||0),0);
    rate=`<div class="pl-rate"><b style="font-size:12.5px">💰 เรทเกลาบท</b><span class="t"><input class="form-input" type="number" step="any" value="${r.rate}" onchange="NDP.r('${k}','rate',+this.value||0)"> ฿ / นาทีที่ทำจริง ${st&&st.adp?stdHint(r.rate,st.adp.rate,`NDP.std('adp')`):''}</span><span class="pl-mut">รวมนาทีทุกคน <b class="${S.minutes&&Math.abs(sm-S.minutes)>0.5?'pl-warn':'pl-ok'}">${sm} / ${S.minutes||'—'}</b></span></div>`;
    head=`<div class="pl-wk pl-wk-adp hd"><span>คนทำงาน</span><span>Ep ที่ต้องทำ</span><span style="text-align:right">นาทีที่ทำ</span><span style="text-align:right">มีเวลาทำ</span><span style="text-align:right">ค่าตอบแทน</span><span></span></div>`;
    rows=r.slots.map((s,j)=>`<div class="pl-wk pl-wk-adp"><div>${nameBtn(k,j)}${slotTag(k,j)}</div><input class="form-input" value="${esc(s.ep)}" placeholder="เช่น 1–25" onchange="NDP.s('${k}',${j},'ep',this.value)"><input class="form-input" style="text-align:right" type="number" step="any" value="${s.min||''}" placeholder="0" onchange="NDP.s('${k}',${j},'min',+this.value||0)"><span class="pl-hrs"><b>${fmtH(hr)}</b></span><span class="pl-amt">${B(amt(r,s))}</span><span class="pl-x" onclick="NDP.rm('${k}',${j})">✕</span></div>`).join('');
  } else if(k==='dub'){
    rate=`<div class="pl-rate"><b style="font-size:12.5px">💰 เรทพากย์</b>${r.tiers.map((t,j)=>`<span class="t"><b>พากย์${j+1}</b><input class="form-input" type="number" step="any" value="${t.rate}" onchange="NDP.tier(${j},'rate',+this.value||0)">฿/${unitSel(t.unit,`NDP.tier(${j},'unit',this.value)`)}${qtyIn(t.unit,t.qty,`NDP.tier(${j},'qty',+this.value||0)`)} = <b style="color:var(--text)">${B(tierAmt(t))}</b> ${st&&st.dub&&st.dub[j]?stdHint(t.rate,st.dub[j].rate,`NDP.std('dub',${j})`):''}${j===r.tiers.length-1&&j>0&&!r.slots.some(s=>s.tier===j+1)?` <a style="cursor:pointer;opacity:.6" title="ลบเบอร์นี้" onclick="NDP.tier(${j},'del')">✕</a>`:''}</span>`).join('')}<button class="btn btn-outline btn-sm" onclick="NDP.tier(-1,'add')">＋ พากย์${r.tiers.length+1}</button></div>`;
    head=`<div class="pl-wk pl-wk-dub hd"><span>นักพากย์</span><span>ใช้เรท</span><span style="text-align:right">มีเวลาทำ</span><span style="text-align:right">ค่าตอบแทน</span><span></span></div>`;
    rows=r.slots.map((s,j)=>`<div class="pl-wk pl-wk-dub"><div>${nameBtn(k,j)}${slotTag(k,j)}</div><select class="form-input form-select" onchange="NDP.s('${k}',${j},'tier',+this.value)">${r.tiers.map((t,i)=>`<option value="${i+1}"${(s.tier||1)===i+1?' selected':''}>พากย์${i+1} · ${B(tierAmt(t))}</option>`).join('')}</select><span class="pl-hrs"><b>${fmtH(hr)}</b></span><span class="pl-amt">${B(amt(r,s))}</span><span class="pl-x" onclick="NDP.rm('${k}',${j})">✕</span></div>`).join('');
  } else {
    rate=`<div class="pl-rate"><b style="font-size:12.5px">💰 ราคาต่อคน</b><span class="t"><input class="form-input" type="number" step="any" value="${r.rate}" onchange="NDP.r('${k}','rate',+this.value||0)">฿/${unitSel(r.unit,`NDP.r('${k}','unit',this.value)`)}${qtyIn(r.unit,r.qty,`NDP.r('${k}','qty',+this.value||0)`)}</span><span class="pl-mut">= <b style="color:var(--text)">${B(roleUnit(r))}</b> ต่อคน · เพิ่มคนแล้วราคาต่อคนคงเดิม</span> ${st&&st[k]?stdHint(r.rate,st[k].rate,`NDP.std('${k}')`):''}</div>`;
    head=`<div class="pl-wk pl-wk-std hd"><span>คนทำงาน</span><span></span><span style="text-align:right">มีเวลาทำ</span><span style="text-align:right">ค่าตอบแทน</span><span></span></div>`;
    rows=r.slots.map((s,j)=>`<div class="pl-wk pl-wk-std"><div>${nameBtn(k,j)}${slotTag(k,j)}</div><span></span><span class="pl-hrs"><b>${fmtH(hr)}</b></span><span class="pl-amt">${B(amt(r,s))}</span><span class="pl-x" onclick="NDP.rm('${k}',${j})">✕</span></div>`).join('');
  }
  const w=taxOf(k);
  return time+rate+head+rows+`<div class="pl-foot"><span class="pl-mut">⏱ ทุกคนในหน้าที่นี้มีเวลาทำ <b style="color:var(--accent2)">${fmtH(hr)}</b></span><span style="flex:1"></span><span class="pl-mut">🧾 ${w?`หัก ณ ที่จ่าย ${w}% · โอนจริง ${B(subTot(r)*(1-w/100))}`:'ไม่หัก ณ ที่จ่าย'}</span><b>รวม ${B(subTot(r))}</b></div>`; }

function leftHTML(){ const c=PCODE()+(S.seq?String(S.seq).padStart(2,'0'):''), st=STD();
  return `<div class="pl-card"><div class="pl-ch" style="cursor:pointer" onclick="NDP.info()"><h3>📋 ข้อมูลโปรเจกต์</h3>
     ${infoOpen?`<span class="pl-mut">แก้ได้ทุกช่องเหมือนหน้าโปรเจกต์${role()==='manager'?' · ยกเว้นชื่อลูกค้า':''}</span>`:`<span class="pl-mut"><b style="color:var(--accent2)">${esc(c)}</b> ${esc(S.name)} · ${esc(S.type||'-')} · ${S.eps||'-'} ตอน · ${S.minutes||'-'} นาที · 🏁 ${fd(S.deadline)}</span>`}
     <span class="btn btn-outline btn-sm" style="margin-left:auto">${infoOpen?'▴ พับเก็บ':'▾ แก้ข้อมูล'}</span></div>${infoOpen?`<div class="pl-cb">${infoHTML()}</div>`:''}</div>
   <div class="pl-card"><div class="pl-ch"><h3>① เลือกหน้าที่ที่งานนี้ใช้</h3><span class="pl-mut">ติ๊กเฉพาะที่ใช้ — กรอบหน้าที่ขึ้นด้านล่าง</span></div>
    <div class="pl-cb"><div class="pl-rp">${ORDER.map(k=>`<span class="${S.roles[k].on?'on':''}" style="--c:${R[k][2]}" onclick="NDP.tog('${k}')"><i>${S.roles[k].on?'✓':''}</i>${R[k][1]} ${R[k][0]}</span>`).join('')}</div></div></div>
<!--ROLES-->   <div class="pl-card"><div class="pl-ch"><h3>② หน้าที่ · คน · ราคา · เวลา</h3><span class="pl-mut">กดแถบเพื่อเปิดแก้ทีละหน้าที่</span>
     ${st?`<span class="pl-tag" style="margin-left:auto;background:rgba(21,101,255,.16);color:var(--accent2)">💲 ราคามาตรฐานรหัส ${esc(PCODE())}</span>`:`<span class="pl-tag t-p" style="margin-left:auto">ยังไม่มีเทมเพลตราคารหัส ${esc(PCODE()||'-')}</span>`}</div><div class="pl-cb">
    ${ORDER.map((k,i)=>{ const r=S.roles[k]; if(!r.on) return ''; const o=i===openA, named=r.slots.filter(s=>s.id).length, late=isLate(r);
      return `<div class="pl-acc ${o?'open':''}" style="--c:${R[k][2]}"><div class="pl-ah" onclick="NDP.open(${i})"><span class="pl-ic">${R[k][1]}</span>
        <div><b>${R[k][0]}</b><small>${r.sameAs&&S.roles[r.sameAs]?'🔗 เดดไลน์เดียวกับ '+esc(R[r.sameAs][0])+' · ':''}${!r.end&&!rds(r).length?'<span class="pl-mut">— ยังไม่ตั้งเดดไลน์ —</span>':`${r.endLabel?esc(r.endLabel)+' ':''}<span class="${late?'pl-bad':''}">${fd(r.end)} ${esc(r.etime)}</span>${rds(r).map(x=>` · ${esc(x.label||'รอบถัดไป')} <span class="${S.deadline&&x.date>S.deadline?'pl-bad':''}">${fd(x.date)} ${esc(x.time)}</span>`).join('')} · ${fmtH(hoursOf(r))}`} · ${r.slots.length} คน${r.slots.length>named?` <span class="pl-warn">(ว่าง ${r.slots.length-named} ช่อง)</span>`:''}</small></div>
        <span class="pl-faces">${r.slots.map(s=>av(s.n)).join('')}</span><b>${B(subTot(r))}</b><span class="pl-stt s-${esc(r.st)}" title="กดเพื่อเปลี่ยนสถานะ" onclick="event.stopPropagation();NDP.stt('${k}')">${(ST.find(x=>x[0]===r.st)||ST[0])[1]}</span><span class="pl-mut">${o?'▴':'▾'}</span></div>
        ${o?`<div class="pl-ab">${bodyHTML(k)}</div>`:''}</div>`; }).join('')||'<div class="pl-mut">ยังไม่ได้เลือกหน้าที่</div>'}
   </div></div>`; }

function rightHTML(){ const cost=on().reduce((a,r)=>a+subTot(r),0), bud=budget(), w=WHT(), wht=Math.round(cost*w/100), pf=bud-cost;
  const s0=+new Date(S.start||S.deadline), e0=+new Date(S.deadline)+864e5, span=Math.max(1,e0-s0), x=d=>{ const t=+new Date(d); return isNaN(t)?0:Math.max(0,Math.min(100,(t-s0)/span*100)); };
  const days=[]; if(!isNaN(s0)&&!isNaN(e0)) for(let t=s0;t<e0&&days.length<60;t+=864e5) days.push(new Date(t));
  return `<div class="pl-mrow" title="จ่ายทีม ${B(cost)} = โอนจริง ${B(cost-wht)} + หัก ณ ที่จ่าย ${w}% ${B(wht)}"><div><span>💰 Budget${S.cdp?` (ลูกค้าหัก ${S.cdp}%)`:''}</span><b>${B(bud)}</b></div><div><span>👥 จ่ายทีม${w?` (หัก ${w}% ${B(wht)})`:' (ไม่หัก)'}</span><b>${B(cost)}</b></div><div><span>📈 กำไร ${bud?Math.round(pf/bud*100):0}%</span><b class="${pf<0?'pl-bad':'pl-ok'}">${B(pf)}</b></div></div>
   <div class="pl-card"><div class="pl-ch"><h3>📅 ไทม์ไลน์</h3></div><div class="pl-cb pl-tl">${isNaN(s0)||isNaN(e0)?'<div class="pl-mut">ใส่วันเริ่มงาน + Deadline ก่อน</div>':`<div class="wrap">${on().map(rr=>`<div class="row" onclick="NDP.open(${ORDER.indexOf(rr.k)})"><span>${R[rr.k][1]} ${R[rr.k][0]}</span><div class="lane"><i style="left:${x(rS(rr)+'T'+rST(rr))}%;width:${Math.max(3,x(lastEnd(rr).date+'T'+lastEnd(rr).time)-x(rS(rr)+'T'+rST(rr)))}%;background:${R[rr.k][2]};${isLate(rr)?'box-shadow:0 0 0 2px var(--red)':''}"></i>${rds(rr).length?[{date:rE(rr),time:rET(rr),label:'รอบ 1'},...rds(rr)].map(d=>`<u title="${esc(d.label||'')} ${fd(d.date)} ${esc(d.time||'')}" style="left:${x(d.date+'T'+(d.time||'23:59'))}%"></u>`).join(''):''}</div></div>`).join('')}
     <div class="vl" style="left:calc(76px + (100% - 76px)*${x(new Date())/100});background:var(--accent2)"></div><div class="vl" style="left:calc(76px + (100% - 76px)*${x(S.deadline+'T'+(S.dtime||'23:59'))/100});border-left:2px dashed var(--red);width:0"></div>
     ${days.filter((d,i)=>days.length<=10||i%Math.ceil(days.length/10)===0).map(d=>`<span class="dl" style="left:calc(76px + (100% - 76px)*${x(+d+12*36e5)/100})">${d.getDate()}</span>`).join('')}</div>`}</div></div>
   ${queueHTML()}`; }


/* ── 🙋 คนที่ลงคิว — ดูทุกทีม (แยกหัวข้อตามทีม) หรือเลือกทีมเดียว ── */
const roleOfStaff=s=>{ const cs=(s&&(s.categories&&s.categories.length?s.categories:[s.category]))||[]; return ORDER.find(k=>cs.includes(R[k][3]))||''; };
function queueRole(o){ // คนนี้ควรอยู่หัวข้อทีมไหน: ทีมในทะเบียนที่ตรงกับห้องที่ตอบก่อน · ไม่งั้นตามห้องที่ตอบ
  const s=staff(o.id), cs=(s&&(s.categories&&s.categories.length?s.categories:[s.category]))||[];
  return ORDER.find(k=>cs.includes(R[k][3])&&o.cats.some(c=>catGroup(R[k][3]).has(c)))
      || ORDER.find(k=>o.cats.includes(R[k][3])) || ORDER.find(k=>o.cats.some(c=>catGroup(R[k][3]).has(c))) || roleOfStaff(s); }
// คนนี้ขึ้นในหน้าที่ k ไหม = ต้องมีหน้าที่นั้นติ๊กไว้ในทะเบียนทีม (หลังบ้าน) เท่านั้น — ไม่ดูห้อง Discord ที่ตอบ (เจ้าของ 21 ต.ค. 2569)
const catsOfStaff=s=>((s&&(s.categories&&s.categories.length?s.categories:[s.category]))||[]).filter(Boolean);
function roleShows(o,k){ return catsOfStaff(staff(o.id)).includes(R[k][3]); }
// ⏳ ใครติดงานอื่นอยู่ — งานที่ยังไม่ปิด + หน้าที่นั้นยังไม่ "เสร็จ" (เดดไลน์เลยมาเกิน 7 วันถือว่าค้างลืมปิด ไม่นับ)
let _bzC=null;
function busyMap(){ const ps=safe(()=>getProjects(),[])||[]; if(_bzC&&_bzC.ps===ps&&_bzC.id===S.id&&Date.now()-_bzC.at<5000) return _bzC.m; const m=_busyMap(); _bzC={ps,id:S.id,at:Date.now(),m}; return m; }
function _busyMap(){ const m={}, today=new Date().toISOString().slice(0,10), old=new Date(Date.now()-7*864e5).toISOString().slice(0,10);
  (safe(()=>getProjects(),[])||[]).forEach(p=>{ if(!p||p.id===S.id||['done','cancelled','paid'].includes(p.projStatus)) return;
    (p.workers||[]).forEach(w=>{ if(!w||!w.id) return; const c=safe(()=>preOf(w),''); if(!R[c]) return;
      const ph=(p.phases||{})[R[c][3]]||{}; if(ph.status==='done') return;
      const dl=dOnly(ph.deadline||p.deadline||''); if(dl&&dl<old) return;
      const L=m[w.id]=m[w.id]||[]; if(L.some(x=>x.p===p.id&&x.c===c)) return;
      L.push({p:p.id, c, code:safe(()=>projCode(p),'')||p.name||'', name:p.name||'', st:dOnly(ph.startDate||''), dl, late:!!(dl&&dl<today)}); }); });
  Object.values(m).forEach(L=>L.sort((a,b)=>String(a.dl||'9').localeCompare(String(b.dl||'9')))); return m; }
const dmy=d=>d?d.slice(8,10)+'/'+d.slice(5,7):'—';
function busyChip(L,k){ if(!L||!L.length) return ''; const r=S.roles[k]||{}, a=r.start||S.start||'', b=r.end||S.deadline||'';   // หน้าที่ยังไม่ตั้งวัน → ใช้ช่วงของทั้งงาน
  // ชน = ช่วงงานอื่นคาบเกี่ยวช่วงของหน้าที่นี้ในงานนี้ (ถ้ามีวันครบ)
  const clash=x=>!!(a&&b&&x.dl&&x.dl>=a&&(x.st||x.dl)<=b);
  const n=L.filter(clash).length, tip=L.map(x=>`${x.code} · ${R[x.c][0]} · ส่ง ${dmy(x.dl)}${x.late?' (เลยกำหนด)':''}${clash(x)?' ⚠️ ชนช่วงนี้':''}`).join('\n');
  return `<div class="pl-busy ${n?'hot':''}" title="${esc(tip)}">${n?'⚠️ ชน '+n+' งาน':'⏳ ติด '+L.length+' งาน'} · ${L.slice(0,3).map(x=>esc(x.code)+' '+R[x.c][1]+' '+dmy(x.dl)).join(' · ')}${L.length>3?' · +'+(L.length-3):''}</div>`; }
let pkMode='free', pkQT=null;
// ค้นชื่อ: อัปเดตเฉพาะรายชื่อในกล่อง (ไม่วาดทั้งหน้าใหม่ทุกตัวอักษร = ไม่หน่วง ช่องพิมพ์ไม่หลุดโฟกัส)
function pkQuick(){ const box=$('pl-pkbody'); if(!box||!S){ render(); return; }
  const t=document.createElement('div'); t.innerHTML=queueHTML(); const nb=t.querySelector('#pl-pkbody'); if(nb){ box.innerHTML=nb.innerHTML; box.scrollTop=0; } else render(); }   // free = แจ้งสะดวก · all = ทุกคนที่ตอบ · team = ทุกคนในทีม (รวมคนที่ไม่ได้ลงคิว)
function queueHTML(){
  const q=queue(), qq=pkQ.trim().toLowerCase(), hit=n=>String(n||'').toLowerCase().includes(qq), ALL=pkRole==='all', TEAM=pkMode==='team';
  const ok=o=>(qq||pkMode!=='free'||o.free)&&(!qq||hit(o.n));
  const rows=[];   // {o, k}
  const keys=ALL?ORDER:[pkRole];
  if(TEAM){ const byId={}; q.ppl.forEach(o=>{ byId[o.id]=o; });
    keys.forEach(k=>teamOf(k).forEach(st=>{ const n=st.nickname||st.name; if(qq&&!(hit(st.nickname)||hit(st.name))) return;
      rows.push({o:byId[st.id]||{n, id:st.id, noQ:true}, k}); })); }
  else keys.forEach(k=>q.ppl.filter(o=>ok(o)&&roleShows(o,k)).forEach(o=>rows.push({o,k})));
  // 🔍 ค้นชื่อ = ค้นทุกคนในทีมด้วย (ใส่คนที่ไม่ได้มาลงคิวได้ เช่น ติดต่อส่วนตัวด่วน)
  if(qq && !TEAM){ const seen=new Set(rows.map(x=>x.o.id)), uniq=new Set(), extra=[];
    (safe(()=>getAllStaff(),[])||[]).forEach(s=>{ if(!s||!s.id||uniq.has(s.id)||seen.has(s.id)) return; uniq.add(s.id);
      if(!safe(()=>isStaffAssignable(s),true)||safe(()=>_isAdminStaff(s.id),false)) return;
      if(!(hit(s.nickname)||hit(s.name))) return;
      const mine=ORDER.filter(k=>catsOfStaff(s).includes(R[k][3]));
      if(ALL) mine.forEach(k=>extra.push({o:{n:s.nickname||s.name, id:s.id, noQ:true}, k}));
      else extra.push({o:{n:s.nickname||s.name, id:s.id, noQ:true, other:!mine.includes(pkRole)}, k:pkRole}); });
    extra.sort((a,b)=>(a.o.other-b.o.other)||String(a.o.n).localeCompare(String(b.o.n),'th')); rows.push(...extra.slice(0,60)); }
  const BZ=busyMap();
  const row=({o,k})=>{ const r=S.roles[k], inn=r&&r.slots.some(s=>s.id===o.id);
    return `<div class="pl-pk ${inn?'in':''}" title="กดเพื่อใส่ในหน้าที่ ${R[k][0]}" onclick="NDP.fromQ('${esc(o.id)}','${k}')">${av(o.n)}<div><b>${esc(o.n)}</b> ${safe(()=>staffDemoChip(staff(o.id),10),'')}${o.msg?`<div class="msg">“${esc(String(o.msg).slice(0,60))}”</div>`:''}${busyChip(BZ[o.id],k)}</div><span class="pl-tag ${inn?'t-y':o.noQ?'t-p':o.free?'t-y':'t-n'}">${inn?'✓ ใส่แล้ว':o.noQ?(o.other?'ทีมอื่น · ไม่ได้ลงคิว':'ไม่ได้ลงคิว'):o.free?'ว่าง':'ไม่ว่าง'}</span></div>`; };
  const body=ALL
    ? ORDER.map(k=>{ const rs=rows.filter(x=>x.k===k); if(!rs.length) return '';
        return `<div class="pl-qh" style="--c:${R[k][2]}" onclick="NDP.pk('${k}')" title="ดูเฉพาะทีมนี้">${R[k][1]} ${R[k][0]} <span>${rs.length}</span></div>${rs.map(row).join('')}`; }).join('')
    : rows.map(row).join('');
  const empty=qq?'ไม่พบชื่อ "'+esc(pkQ)+'"':TEAM?'ยังไม่มีคนในทีมหน้าที่นี้':!q.rounds.length?'ยังไม่มีรอบลงคิวที่เปิดอยู่ — ค้นชื่อด้านบนเพื่อใส่คนได้':QP.busy&&!QP.at?'กำลังดึงคำตอบจาก Discord…':(ALL?'ยังไม่มีคนแจ้งสะดวก':'ยังไม่มีคนแจ้งสะดวกในทีมนี้')+' — ค้นชื่อด้านบนเพื่อใส่คนที่ไม่ได้ลงคิว';
  const cnt=k=>TEAM?teamOf(k).length:q.ppl.filter(o=>(pkMode!=='free'||o.free)&&roleShows(o,k)).length;
  const allCnt=TEAM?new Set(ORDER.flatMap(k=>teamOf(k).map(x=>x.id))).size:q.ppl.filter(o=>(pkMode!=='free'||o.free)&&ORDER.some(k=>roleShows(o,k))).length;
  return `<div class="pl-card"><div class="pl-ch" style="display:block"><h3>🙋 คนที่ลงคิว</h3>
     <div style="display:flex;gap:6px;margin-top:8px"><select class="form-input form-select" style="padding:5px 8px" onchange="NDP.pk(this.value)"><option value="all"${ALL?' selected':''}>👥 ทุกทีม (${allCnt})</option>${ORDER.map(k=>`<option value="${k}"${k===pkRole?' selected':''}>${R[k][1]} ${R[k][0]} (${cnt(k)})</option>`).join('')}</select>
       <select class="form-input form-select" style="padding:5px 8px;width:auto" onchange="NDP.pkMode(this.value)"><option value="free">แจ้งสะดวก</option><option value="all"${pkMode==='all'?' selected':''}>ทุกคนที่ตอบ</option><option value="team"${pkMode==='team'?' selected':''}>ทุกคนในทีม</option></select></div>
     <input class="form-input" id="pl-pkq" style="padding:5px 9px;margin-top:6px" placeholder="🔍 ค้นชื่อ — ค้นได้ทุกคนในทีม (รวมคนที่ไม่ได้ลงคิว)" value="${esc(pkQ)}" oninput="NDP.pkQ(this.value)"></div>
    <div class="pl-cb" id="pl-pkbody" style="padding:6px 8px;max-height:420px;overflow:auto">${body||`<div class="pl-mut" style="padding:10px">${empty}</div>`}</div>
    <div class="pl-cb pl-mut" style="padding-top:0;font-size:11px">🗓️ ${q.rounds.length?'รอบลงคิว '+esc(roundLabel(q.rounds)||'ที่เปิดอยู่'):'ไม่มีรอบลงคิวที่เปิดอยู่'}${QP.busy?' · <span>กำลังดึงคำตอบใหม่…</span>':''}${QP.err?` · <span class="pl-warn" title="${esc(QP.err)}">ดึงคำตอบไม่สำเร็จ</span>`:''}</div></div>`; }

/* ── 📂 โฟลเดอร์งาน (Google Drive) ── */
const drCfg=()=>safe(()=>getDriveCfg(),{})||{};
const drParents=()=>{ const c=drCfg(); return c[safe(()=>_drParentsKey(),'parents')]||[]; };
const drReady=()=>{ const c=drCfg(); return !!String((role()==='manager'&&c.mgrGasUrl)?c.mgrGasUrl:(c.gasUrl||'')).trim(); };
function drTplOptions(){ const c=drCfg(), out=[['role','🎬 ตามหน้าที่ที่เลือก'],['central','📁 เทมเพลตกลาง']];
  Object.keys(c.tplByCode||{}).sort().forEach(k=>out.push(['code:'+k,'📁 เทมเพลตรหัส '+k])); return out; }
function drTplKey(){ if(DR.tpl) return DR.tpl; const c=drCfg(); return (PCODE()&&c.tplByCode&&c.tplByCode[PCODE()]!=null)?'code:'+PCODE():'central'; }
function drTplText(key){ const c=drCfg(); key=key||drTplKey();
  if(key==='role') return on().map((r,j)=>String(j+1).padStart(2,'0')+' '+R[r.k][0]).join('\n');
  if(key.startsWith('code:')) return String((c.tplByCode||{})[key.slice(5)]||'');
  return String(c.tpl||safe(()=>_DR_TPL_DEFAULT,'')); }
const drCode=()=>(PCODE()+(S.seq?String(S.seq).padStart(2,'0'):''))||S.name;
const drFolderName=()=>String(DR.name||(drCode()+(S.name&&S.name!==drCode()?' '+S.name:''))).trim();
const drItems=()=>safe(()=>_drParseTpl(DR.edit&&DR.editText!=null?DR.editText:drTplText(), drCode(), S.name),[]);
function driveHTML(){ const p=S.src, linked=!!p.driveFolderId, ready=drReady();
  const head=`<div class="pl-ch pl-gd"><h3>📂 โฟลเดอร์งาน (Google Drive)</h3><span class="pl-mut">${linked?'ผูกโฟลเดอร์แล้ว':'ยังไม่มีโฟลเดอร์ของงานนี้'}</span>
    ${linked?`<a class="btn btn-outline btn-sm" style="margin-left:auto" href="${esc(p.driveFolderLink||('https://drive.google.com/drive/folders/'+p.driveFolderId))}" target="_blank" rel="noopener">↗ เปิดในไดรฟ์</a>`:''}</div>`;
  if(!ready) return `<div class="pl-card">${head}<div class="pl-cb pl-mut">ยังไม่ได้ตั้งค่าการเชื่อมไดรฟ์ ${isAdm()?'— <a style="cursor:pointer;color:var(--accent2)" onclick="openDriveSetup()">🔧 ตั้งค่า Drive</a>':'— ให้แอดมินตั้งค่า Drive ก่อน'}</div></div>`;
  const people=planIds().map(staff).filter(Boolean), noMail=people.filter(s=>!(s.email||'').trim());
  if(linked){
    const ok=DR.done&&DR.done.ok?`<div id="pl-drdone" style="margin:0 14px 2px;scroll-margin:90px;padding:10px 12px;border-radius:10px;background:rgba(0,223,160,.1);border:1px solid rgba(0,223,160,.4);font-size:12.5px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <span style="font-size:18px">✅</span><div style="flex:1;min-width:200px"><b>สร้างโฟลเดอร์ "${esc(DR.done.name)}" เสร็จแล้ว</b><div class="pl-mut">ใน "${esc(DR.done.where)}" · โฟลเดอร์ย่อย ${DR.done.n} โฟลเดอร์${DR.done.share?' · '+esc(DR.done.share):''}</div></div>
      <a class="btn btn-sm btn-green" href="${esc(DR.done.link)}" target="_blank" rel="noopener">↗ เปิดในไดรฟ์</a><button class="btn btn-sm btn-outline" onclick="NDP.drDoneClose()">✕</button></div>`:'';
    return `<div class="pl-card">${head}${ok}<div class="pl-cb pl-2col"><div><div class="pl-tree">📁 <b>${esc(p.driveFolderName||drFolderName())}</b>${DR.folders&&DR.cur===p.driveFolderId?'<br>'+(DR.folders.map(f=>'&nbsp;&nbsp;&nbsp;&nbsp;📁 '+esc(f.name)).join('<br>')||'<span class="pl-mut">(ว่าง)</span>'):''}</div>
       <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn btn-outline btn-sm" onclick="NDP.drInside()">🔄 ดูโฟลเดอร์ข้างใน</button><button class="btn btn-outline btn-sm" onclick="NDP.drUnlink()">🔗 เปลี่ยนโฟลเดอร์</button></div>
       <div style="margin-top:12px"><label class="pl-l">📄 ไฟล์บท (ชีทสคริปต์)</label>${p.scriptLink?`<div style="display:flex;gap:6px;flex-wrap:wrap"><a class="btn btn-outline btn-sm" href="${esc(p.scriptLink)}" target="_blank" rel="noopener">↗ เปิด ${esc(p.scriptName||'ไฟล์บท')}</a><button class="btn btn-outline btn-sm" onclick="NDP.drScript()">＋ สร้างอีกไฟล์</button></div>`
         :drCfg().scriptTplId?`<button class="btn btn-green btn-sm" onclick="NDP.drScript()">📄 สร้างไฟล์บท Script/CV_${esc(drCode())}</button><div class="pl-mut" style="margin-top:4px">ก๊อปจากไฟล์บทต้นฉบับ ไว้ในโฟลเดอร์งานนี้</div>`
         :`<div class="pl-mut">ยังไม่ได้ตั้งไฟล์บทต้นฉบับ ${isAdm()?'— <a style="cursor:pointer;color:var(--accent2)" onclick="openDriveSetup()">🔧 ตั้งค่า Drive</a> (ช่อง "ไฟล์เทมเพลตบท")':'— ให้แอดมินตั้งที่ 🔧 ตั้งค่า Drive'}</div>`}</div></div>
      <div><label class="pl-l">🔐 สิทธิ์ของทีม</label><div class="pl-mut" style="line-height:1.7">เพิ่มสิทธิ์แก้ไขเงียบ ๆ ให้คนในแผน <b>${people.length}</b> คน — เฉพาะคนที่อีเมลยังไม่มีสิทธิ์ · ไม่ส่งอีเมลแจ้งเตือน${noMail.length?`<br><span class="pl-warn">ไม่มีอีเมลในทะเบียน: ${noMail.map(s=>esc(s.nickname||s.name)).join(', ')}</span>`:''}</div>
       <button class="btn btn-green" style="margin-top:8px;width:100%" onclick="NDP.drShare()">🔐 เพิ่มสิทธิ์ให้คนในแผน</button>${p.driveSharedAt?`<div class="pl-mut" style="margin-top:5px">เพิ่มสิทธิ์ล่าสุด ${esc(safe(()=>_prTimeAgo(p.driveSharedAt),''))}</div>`:''}</div></div></div>`;
  }
  const parents=drParents(), cur=DR.cur, tplKey=drTplKey(), items=drItems(), here=(DR.path[DR.path.length-1]||{}).name||'';
  return `<div class="pl-card">${head}<div class="pl-cb pl-2col"><div><label class="pl-l">📍 เลือกที่วาง — กดโฟลเดอร์เพื่อเข้าไปดูข้างใน</label>
     <div style="display:flex;gap:6px"><select class="form-input form-select" onchange="NDP.drRoot(this.value)"><option value="">— โฟลเดอร์หลัก —</option>${parents.map(x=>`<option value="${esc(x.id)}"${DR.path[0]&&DR.path[0].id===x.id?' selected':''}>📂 ${esc(x.name)}</option>`).join('')}</select>
      <button class="btn btn-outline btn-sm" title="เปิดดูจากไดรฟ์ทั้งหมด" onclick="NDP.drRoot('root')">🗂️</button></div>
     <div style="display:flex;gap:6px;margin-top:6px"><input id="pl-drlink" class="form-input" placeholder="🔗 หรือวางลิงก์โฟลเดอร์ Google Drive ที่อยากให้สร้างงานไว้ข้างใน" onkeydown="if(event.key==='Enter'){event.preventDefault();NDP.drPaste(this.value)}" onpaste="setTimeout(()=>NDP.drPaste(this.value),0)"><button class="btn btn-outline btn-sm" onclick="NDP.drPaste(document.getElementById('pl-drlink').value)">ไป</button></div>
     ${cur?`<div class="pl-crumb">${DR.path.map((x,i)=>`${i?'›':''}<a onclick="NDP.drUp(${i})">${esc(x.name)}</a>`).join(' ')}</div>
      <div class="pl-fl">${DR.err?`<div class="pl-bad" style="cursor:default">โหลดไม่ได้: ${esc(DR.err)}</div>`:DR.folders==null?'<div class="pl-mut" style="cursor:default">กำลังโหลด…</div>':((DR.loading?'<div class="pl-mut" style="cursor:default">⏳ กำลังโหลด…</div>':'')+DR.folders.map((f,i)=>f._old?`<div style="opacity:.35;pointer-events:none">📁 ${esc(f.name)}</div>`:`<div onclick="NDP.drIn(${i})">📁 ${esc(f.name)}</div>`).join('')||'<div class="pl-mut" style="cursor:default">ไม่มีโฟลเดอร์ย่อย</div>')}</div>
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn btn-outline btn-sm" onclick="NDP.drNew()">＋ โฟลเดอร์ใหม่ที่นี่</button>${cur!=='root'?`<button class="btn btn-outline btn-sm" onclick="NDP.drLink()">🔗 ใช้ "${esc(here)}" เป็นโฟลเดอร์งาน</button>`:''}</div>
      <div class="pl-mut" style="margin-top:6px">จะสร้างไว้ใน: <b>${esc(here)}</b></div>`:`<div class="pl-mut" style="margin-top:8px">${parents.length?'เลือกโฟลเดอร์หลักก่อน':'ยังไม่มีโฟลเดอร์หลัก — กด 🗂️ เพื่อเปิดดูไดรฟ์'}</div>`}</div>
    <div><label class="pl-l">🧩 เทมเพลตโครงโฟลเดอร์</label><div style="display:flex;gap:6px"><select class="form-input form-select" onchange="NDP.drTpl(this.value)">${drTplOptions().map(([v,l])=>`<option value="${esc(v)}"${v===tplKey?' selected':''}>${esc(l)}</option>`).join('')}</select><button class="btn btn-outline btn-sm" onclick="NDP.drEdit()">${DR.edit?'✕ ปิด':'✏️ แก้'}</button></div>
     <input class="form-input" style="margin-top:8px" value="${esc(drFolderName())}" placeholder="ชื่อโฟลเดอร์งาน" onchange="NDP.drName(this.value)">
     ${DR.edit?`<textarea class="form-input" style="margin-top:8px;min-height:150px;font-family:monospace;font-size:12.5px" oninput="NDP.drEditTxt(this.value)">${esc(DR.editText!=null?DR.editText:drTplText())}</textarea>
       <div class="pl-mut" style="margin:4px 0">1 บรรทัด = 1 โฟลเดอร์ · ขึ้นต้น "-" = โฟลเดอร์ย่อยของบรรทัดบน · {รหัส} = รหัสงาน</div>
       <div style="display:flex;gap:6px;flex-wrap:wrap">${tplKey!=='role'?`<button class="btn btn-outline btn-sm" onclick="NDP.drSaveTpl('over')">💾 บันทึกทับ</button>`:''}<button class="btn btn-outline btn-sm" onclick="NDP.drSaveTpl('new')">📄 บันทึกเป็นเทมเพลตรหัส ${esc(PCODE()||'…')}</button></div>`
      :`<div class="pl-tree" style="margin-top:8px">📁 <b>${esc(drFolderName())}</b><br>${items.map(it=>`&nbsp;&nbsp;&nbsp;&nbsp;📁 ${esc(it.name)}${(it.children||[]).map(c=>'<br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;📁 '+esc(c)).join('')}`).join('<br>')||'<span class="pl-mut">(ไม่มีโฟลเดอร์ย่อย)</span>'}</div>`}
     ${DR.done&&!DR.done.ok?`<div style="margin-top:10px;padding:9px 12px;border-radius:9px;background:rgba(255,64,64,.1);border:1px solid rgba(255,64,64,.35);font-size:12.5px">❌ สร้างไม่สำเร็จ: ${esc(DR.done.err)}</div>`:''}
     <button class="btn btn-green" style="width:100%;margin-top:10px" ${DR.creating?'disabled':cur&&cur!=='root'?'':'disabled title="เลือกที่วางก่อน"'} onclick="NDP.drCreate()">${DR.creating?esc(DR.creating):'📂 สร้างตามเทมเพลต + เพิ่มสิทธิ์ทีม'}</button>
     <div class="pl-mut" style="margin-top:6px">🔐 เพิ่มสิทธิ์เงียบ ๆ เฉพาะคนในแผนที่อีเมลยังไม่มีสิทธิ์ · ไม่แจ้งเตือน</div></div></div></div>`; }
async function drList(id){ DR.err=''; DR.loading=id; if(DR.listOf!==id && DR.folders) DR.folders=DR.folders.map(f=>({...f, _old:1})); render(); try{ const d=await callDrive({action:'list', parentId:id}); if(DR.cur===id){ DR.folders=d.folders||[]; DR.listOf=id; } }catch(e){ if(DR.cur===id) DR.err=String(e.message||e); } if(DR.loading===id) DR.loading=''; render(); }
function drShareEmails(){ const ids=[...planIds()]; const m=mgrStaff(S.mgrId); if(m) ids.push(m.id);
  return [...new Set(ids.map(staff).filter(Boolean).map(s=>String(s.email||'').trim().toLowerCase()).filter(e=>/@/.test(e)))]; }
async function drShare(folderId, quiet){
  const emails=drShareEmails(); if(!emails.length){ if(!quiet) say('คนในแผนยังไม่มีอีเมลในทะเบียน','warn'); return; }
  try{ const d=await callDrive({action:'share', folderId, emails});
    await saveProjectMerge(S.id, f=>{ f.driveSharedAt=new Date().toISOString(); });
    const fl=(d.failed||[]).length;
    const msg='🔐 เพิ่มสิทธิ์ '+((d.added||[]).length)+' คน · มีสิทธิ์อยู่แล้ว '+((d.already||[]).length)+(fl?' · ไม่สำเร็จ '+fl:'');
    if(!quiet) say(msg, fl?'warn':'success'); return msg;
  }catch(e){ say(/ไม่รู้จัก|unknown/i.test(e.message)?'Apps Script ไดรฟ์ยังเป็นเวอร์ชันเก่า — วางโค้ด AppsScript-จัดไฟล์ไดรฟ์.gs ล่าสุดแล้ว Deploy ใหม่ก่อน':'เพิ่มสิทธิ์ไม่สำเร็จ: '+e.message,'error'); }
}

/* ── 💬 ห้อง Discord ── */
function syncRoom(){ const want=new Set(planIds());
  Object.keys(DC.room).forEach(id=>{ const s=DC.room[id]; if(s==='add'&&!want.has(id)) delete DC.room[id]; else if(s==='in'&&!want.has(id)&&!DC.keep[id]) DC.room[id]='rm'; else if(s==='rm'&&want.has(id)) DC.room[id]='in'; });
  want.forEach(id=>{ if(!DC.room[id]) DC.room[id]='add'; }); }
const posts=()=>safe(()=>_prPosts(S.src),[])||[];
const tpls=()=>safe(()=>getPostTpls(),[])||[];
/* ══ 📋 เทมเพลตโพสต์อัจฉริยะ v2 — อ่าน "ตามหัวข้อ" ══
   • เลือกเทมเพลต → เติมข้อมูลงานปัจจุบันจากแผนด้านบน (รหัส ตอน ลิงก์ คน Ep นาที ราคา เรทพากย์ เดดไลน์ทุกรอบตามชื่อ)
   • บันทึก/แปลงเทมเพลต → ระบบดูว่าบรรทัดอยู่ใต้หัวข้อไหน (เกลา · พากย์ · Sub · มิกซ์ · QC · แปล) แล้วเปลี่ยนข้อมูลที่ค้างเป็นช่องเติม
     ใช้ได้ทั้งเทมเพลตของงานที่เปิดอยู่ และเทมเพลตเก่าที่จำไม่ได้ว่ามาจากงานไหน (อ่านจาก "รูปแบบ" เช่น Ep. 1-26 · 38 นาที · 💵570)
   ช่องที่ใช้ได้:
     งาน: {รหัส} {ชื่อเรื่อง} {ไฟล์} {ลิงก์โหลด} {ตอน} {นาที} {เดทไลน์} {เวลาส่งลูกค้า} {เมเนเจอร์}
     ต่อหน้าที่ (แปล · เกลา · พากย์ · มิกซ์ · QC · ซับ): {จำนวนเกลา} {ทีมเกลา} {ราคาเกลา} {เดทไลน์เกลา} {เวลาเกลา} {เดทไลน์มิกซ์:Final}
     เดดไลน์ทุกรอบ (ซ้ำตามรอบในแผน): {ทุกรอบ:มิกซ์} … {ชื่อรอบ} {วันรอบ} {เวลารอบ} … {/ทุกรอบ}
     ต่อคน (ซ้ำตามคน): {ทุกคน:เกลา} … {ลำดับ} {คน} {ชื่อคน} {Ep} {นาทีคน} {ราคาคน} {เรทพากย์} … {/ทุกคน}
     เรทพากย์ (ซ้ำตามเบอร์): {ทุกเรท:พากย์} … {เบอร์} {ราคาเบอร์} … {/ทุกเรท} · {นักพากย์หญิง} {นักพากย์ชาย} */
const RK={trn:'แปล',adp:'เกลา',dub:'พากย์',mix:'มิกซ์',qc:'QC',sub:'ซับ'};
const RKW={trn:['แปล'],adp:['เกลา','บท'],dub:['พากย์'],mix:['มิกซ์','mix'],qc:['qc','คิวซี'],sub:['ซับ','sub']};
const keyOfRole=w=>{ w=String(w||'').trim().toLowerCase(); return ORDER.find(k=>RK[k].toLowerCase()===w)||ORDER.find(k=>RKW[k].some(x=>w.includes(x)))||''; };
const tagOfS=s=>s?(s.discordId?'<@'+s.discordId+'>':'@'+(s.nickname||s.name||'')):'';
const fmtD=d=>d?safe(()=>fmtDate(d),fd(d)):'—';
const fmtN=n=>Math.round(+n||0).toLocaleString('en-US');
const numFmts=n=>{ n=Math.round(+n||0); return n?[...new Set([n.toLocaleString('en-US'),String(n)])]:[]; };
const dateFmts=d=>{ if(!d) return []; const x=new Date(d); if(isNaN(x)) return [];
  const th=safe(()=>fmtDate(d),''), D=x.getDate(), M=x.getMonth()+1, Y=x.getFullYear(), BE=Y+543;
  return [...new Set([th, D+'/'+M+'/'+BE, D+'/'+M+'/'+Y, String(D).padStart(2,'0')+'/'+String(M).padStart(2,'0')+'/'+BE, D+' '+TM[M-1]+' '+String(BE).slice(2), D+' '+TM[M-1], fd(d)].filter(Boolean))].sort((a,b)=>b.length-a.length); };
const timeFmts=t=>t?[t, t.replace(':','.')]:[];
const DATE_RE=/(?:(?:อา|จ|อ|พ|พฤ|ศ|ส)\.\s*)?\d{1,2}\s*(?:ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.|มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)(?:\s*\d{2,4})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/;
const TIME_RE=/\d{1,2}[:.]\d{2}(?:\s*น\.)?/;
const DRIVE_RE=/https?:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/[\w-]+(?:\?[^\s)]*)?/g;
const escRe=s=>String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const swap=(txt,from,to)=>from?txt.split(from).join(to):txt;
// ข้อมูลของแต่ละคนในหน้าที่ (จากแผนตอนนี้)
function pplOf(k){ const r=S.roles[k]; if(!r||!r.on) return [];
  return r.slots.filter(s=>s.id).map((s,i)=>{ const st=staff(s.id)||{};
    return {i:i+1, id:s.id, s:st, tag:tagOfS(st), name:st.nickname||st.name||'', ep:s.ep||'', min:k==='adp'?(+s.min||0):0, amt:amt(r,s), tier:k==='dub'?(s.tier||1):0}; }); }
// รอบเดดไลน์ทั้งหมดของหน้าที่ (รอบหลัก + รอบถัดไป) ตามชื่อที่ตั้งในแผน
function roundsOf(k){ syncSame(); const r=S.roles[k]; if(!r||!r.on) return [];
  return [{label:String(r.endLabel||'').trim()||'เดทไลน์', date:r.end, time:r.etime}, ...(r.rounds||[]).filter(x=>x&&(x.date||x.label)).map((x,i)=>({label:String(x.label||'').trim()||('รอบ '+(i+2)), date:x.date, time:x.time}))]; }
function fillVals(){ const v={};
  v['รหัส']=drCode(); v['ชื่อเรื่อง']=S.name||''; v['ไฟล์']=S.src.driveFolderLink||S.link||'—'; v['ลิงก์โหลด']=S.link||S.src.driveFolderLink||'—';
  v['ตอน']=S.eps||'—'; v['นาที']=S.minutes||'—'; v['เดทไลน์']=fmtD(S.deadline); v['เวลาส่งลูกค้า']=S.dtime||'—';
  const ms=mgrStaff(S.mgrId); v['เมเนเจอร์']=ms?tagOfS(ms):mgrName(S.mgrId);
  ORDER.forEach(k=>{ const n=RK[k], r=S.roles[k], ppl=pplOf(k);
    v['จำนวน'+n]=ppl.length||'—'; v['ทีม'+n]=ppl.map(p=>p.tag).join(' ')||'—';
    v['ราคา'+n]=[...new Set(ppl.map(p=>fmtN(p.amt)))].join(' / ')||(r.on&&k!=='dub'&&k!=='adp'&&+r.rate?fmtN(roleUnit(r)):'—');
    v['เดทไลน์'+n]=r.on?fmtD(r.end):'—'; v['เวลา'+n]=r.on&&r.etime?r.etime:'—';
    (r.rounds||[]).forEach((x,i)=>{ const lb=String(x.label||'').trim();
      [...new Set([lb, lb.toLowerCase(), lb.replace(/\s+/g,''), lb.toLowerCase().replace(/\s+/g,''), 'รอบ'+(i+2), String(i+2)])].filter(Boolean).forEach(nm=>{ v['เดทไลน์'+n+':'+nm]=fmtD(x.date); v['เวลา'+n+':'+nm]=x.time||'—'; }); }); });
  return v; }
// (เทมเพลตแบบเก่า) เดดไลน์รอบอื่นที่ยังไม่ได้เขียนถึง → เติมบรรทัดต่อจากเดดไลน์หลักให้เอง
function addRoundLines(t){
  ORDER.forEach(k=>{ const n=RK[k], r=S.roles[k], rs=r.on?(r.rounds||[]).filter(x=>x.date):[]; if(!rs.length) return;
    if(t.includes('{เดทไลน์'+n+':')||t.includes('{ทุกรอบ:'+n+'}')) return;
    t=t.split('\n').map(line=>{ if(!line.includes('{เดทไลน์'+n+'}')) return line;
      return [line, ...rs.map((x,i)=>{ const nm=String(x.label||'').trim()||('รอบ'+(i+2));
        let c=line.split('{เดทไลน์'+n+'}').join('{เดทไลน์'+n+':'+nm+'}').split('{เวลา'+n+'}').join('{เวลา'+n+':'+nm+'}');
        let done=false; c=c.split(/(\{[^{}]*\})/).map(part=>{ if(done||/^\{/.test(part)) return part; const m=part.match(/เดทไลน์|เดดไลน์|deadline/i); if(!m) return part; done=true; return part.replace(m[0], m[0]+' '+nm); }).join('');
        return done?c:nm+' '+c; })].join('\n'); }).join('\n'); });
  return t; }
const loopRe=tag=>new RegExp('\\{'+tag+':([^}]+)\\}[^\\S\\n]*\\n?([\\s\\S]*?)\\{\\/'+tag+'\\}[^\\S\\n]*\\n?','g');
function fillPlan(text){
  let t=addRoundLines(String(text||''));
  // 🎙️ เรทพากย์ทุกเบอร์
  t=t.replace(loopRe('ทุกเรท'),(m,rk,body)=>{ const r=S.roles.dub; if(!r||!r.on) return '';
    return r.tiers.map((x,i)=>body.split('{เบอร์}').join(String(i+1)).split('{ราคาเบอร์}').join(fmtN(tierAmt(x)))).join(''); });
  // 📆 เดดไลน์ทุกรอบ ตามชื่อรอบในแผน
  t=t.replace(loopRe('ทุกรอบ'),(m,rk,body)=>{ const k=keyOfRole(rk); if(!k) return m; const L=roundsOf(k); if(!L.length) return '';
    return L.map(x=>body.split('{ชื่อรอบ}').join(x.label).split('{วันรอบ}').join(fmtD(x.date)).split('{เวลารอบ}').join(x.time||'—')).join(''); });
  // 👥 บล็อกต่อคน
  t=t.replace(loopRe('ทุกคน'),(m,rk,body)=>{ const k=keyOfRole(rk); if(!k) return m;
    const ppl=pplOf(k); if(!ppl.length) return '';
    return ppl.map(p=>{ let b=body; const pv={'ลำดับ':p.i,'คน':p.tag,'ชื่อคน':p.name,'Ep':p.ep||'—','นาทีคน':p.min||'—','ราคาคน':fmtN(p.amt),'เรทพากย์':p.tier?'พากย์'+p.tier:''};
      Object.entries(pv).forEach(([a,c])=>{ b=b.split('{'+a+'}').join(String(c)); }); return b; }).join(''); });
  const v=fillVals();
  Object.keys(v).sort((a,b)=>b.length-a.length).forEach(k=>{ t=t.split('{'+k+'}').join(String(v[k])); });
  // ชื่อรอบที่งานนี้ไม่มี (เช่น {เดทไลน์มิกซ์:Final} แต่งานนี้ไม่ได้ตั้งรอบ Final) → ขีด —
  t=t.replace(/\{(?:เดทไลน์|เวลา)(?:แปล|เกลา|พากย์|มิกซ์|QC|ซับ):[^{}\n]+\}/g,'—');
  // ช่องมาตรฐานเดิมของระบบ (ทีมบท นักพากย์ชาย/หญิง ฯลฯ) — ใช้ตัวเติมเดิมต่อ
  return safe(()=>_prFillTpl(previewProj(), t), t);
}
// ข้อความโพสต์ของงานนี้ → เทมเพลต (แทนค่าของงานนี้ด้วยช่อง { })
function toTemplateV1(text){
  let L=String(text||'').split('\n');
  const hasKw=(line,k)=>RKW[k].some(w=>line.toLowerCase().includes(w));
  const isSep=l=>/^[\s—\-_=─━]{3,}$/.test(l)||!l.trim();
  // 1) บล็อกต่อคน → {ทุกคน:…}
  const ranges=[];
  ORDER.forEach(k=>{ const ppl=pplOf(k); if(!ppl.length) return;
    const tags=p=>[p.tag, p.s.discordId?'<@!'+p.s.discordId+'>':'', '@'+p.name].filter(x=>x&&x!=='@');
    const found=ppl.map(p=>({p, at:L.findIndex(l=>tags(p).some(tg=>l.includes(tg)))})).filter(x=>x.at>=0).sort((a,b)=>a.at-b.at);
    if(!found.length) return;
    // บรรทัดเดียวที่แท็กหลายคน (เช่น "🎙 : @a / @b") — ไม่ใช่บล็อกต่อคน ข้ามไป (ช่อง {ทีม…} จัดการให้)
    if(found.length>1 && found[0].at===found[1].at) return;
    const start=found[0].at; let len=found.length>1?found[1].at-found[0].at:0;
    // คนเดียว: เป็นบล็อกต่อคนเฉพาะเมื่อบรรทัดถัดไปมีข้อมูลของคนนั้น (Ep/นาที/ราคา) — ไม่งั้นใช้ {ทีม…} แทน
    if(!len){ const p0=found[0].p, mine=l=>(p0.ep&&l.includes(p0.ep))||numFmts(p0.amt).some(a=>new RegExp('(^|[^\\d,])'+escRe(a)+'(?![\\d,])').test(l))||(p0.min&&new RegExp('(^|[^\\d.])'+p0.min+'\\s*นาที').test(l));
      len=1; while(start+len<L.length && !isSep(L[start+len]) && mine(L[start+len])) len++;
      if(len===1 && !mine(L[start])) return; }
    const lastAt=found[found.length-1].at, end=Math.min(L.length, lastAt+len);
    if(ranges.some(g=>!(end<=g.start||start>=g.end))) return;
    let block=L.slice(start, start+len).join('\n'); const p=found[0].p;
    tags(p).forEach(tg=>{ block=swap(block,tg,'{คน}'); });
    if(p.ep) [p.ep, p.ep.replace(/-/g,'–'), p.ep.replace(/–/g,'-')].forEach(e=>{ block=swap(block,e,'{Ep}'); });
    numFmts(p.amt).forEach(a=>{ block=block.replace(new RegExp('(^|[^\\d,])'+escRe(a)+'(?![\\d,])','g'),'$1{ราคาคน}'); });
    if(p.min) block=block.replace(new RegExp('(^|[^\\d.])'+escRe(String(p.min))+'(?=\\s*นาที)','g'),'$1{นาทีคน}');
    if(p.tier) block=block.replace(new RegExp('พากย์\\s*'+p.tier+'(?!\\d)','g'),'{เรทพากย์}');
    block=block.replace(new RegExp('(^|[^\\d])'+p.i+'(\\s*[:：.)])'),'$1{ลำดับ}$2');
    ranges.push({start, end, lines:['{ทุกคน:'+RK[k]+'}', ...block.split('\n'), '{/ทุกคน}']});
  });
  ranges.sort((a,b)=>b.start-a.start).forEach(g=>{ L.splice(g.start, g.end-g.start, ...g.lines); });
  // 2) ค่าระดับงาน + เดดไลน์แยกตามหน้าที่ (ดูหัวข้อหน้าที่ที่อยู่ด้านบนบรรทัดนั้น)
  const v=fillVals(); let ctx=[], inLoop=false;
  const roleDates=k=>{ const r=S.roles[k], n=RK[k]; if(!r.on) return [];
    return [{d:r.end, t:r.etime, dk:'เดทไลน์'+n, tk:'เวลา'+n}, ...(r.rounds||[]).filter(x=>x.date).map((x,i)=>{ const nm=String(x.label||'').trim()||('รอบ'+(i+2)); return {d:x.date, t:x.time, dk:'เดทไลน์'+n+':'+nm, tk:'เวลา'+n+':'+nm}; })]; };
  L=L.map(line=>{
    if(/^\{ทุกคน:/.test(line)){ inLoop=true; return line; } if(/^\{\/ทุกคน\}/.test(line)){ inLoop=false; return line; }
    const kws=ORDER.filter(k=>hasKw(line,k)); if(kws.length && !inLoop) ctx=kws;
    let out=line;
    // เดดไลน์: หน้าที่ในหัวข้อปัจจุบันก่อน แล้วค่อยหน้าที่อื่น · สุดท้าย = เดดไลน์ลูกค้า
    const own=kws.length?kws:ctx, order=own.length?own:ORDER;   // หัวข้อของบรรทัดนี้/หัวข้อด้านบน — ไม่เอาวันของหน้าที่อื่นมาปน
    const dlLine=/เดทไลน์|เดดไลน์|deadline|ส่งงาน|ส่ง\s*[:—-]|final|ไฟนอล|รอบ\s*\d/i.test(out);
    let hitDate=null;
    for(const k of order){ for(const x of roleDates(k)){ const f=dateFmts(x.d).find(s=>out.includes(s)); if(f){ out=swap(out,f,'{'+x.dk+'}'); hitDate=x; break; } } if(hitDate) break; }
    if(!hitDate && !own.length){ const f=dateFmts(S.deadline).find(s=>out.includes(s)); if(f){ out=swap(out,f,'{เดทไลน์}'); hitDate={t:S.dtime, tk:'เวลาส่งลูกค้า'}; } }
    if(hitDate&&hitDate.t){ const tf=timeFmts(hitDate.t).find(s=>out.includes(s)); if(tf) out=swap(out,tf,'{'+hitDate.tk+'}'); }
    if(!hitDate && dlLine && own.length && !/\{เดทไลน์/.test(out)){
      const m=out.match(DATE_RE); if(m){ const k=own[0], n=RK[k], r=S.roles[k];
        const lm=out.match(/final|ไฟนอล|รอบ\s*\d+/i); let nm='';
        if(lm){ const w=lm[0].toLowerCase().replace(/\s+/g,''); const hit=(r.rounds||[]).find(x=>String(x.label||'').toLowerCase().replace(/\s+/g,'').includes(w)); nm=hit?String(hit.label).trim():lm[0].replace(/\s+/g,''); if(/^รอบ1$/.test(nm)) nm=''; }
        out=out.replace(m[0],'{เดทไลน์'+n+(nm?':'+nm:'')+'}');
        const tm=out.match(/\d{1,2}[:.]\d{2}(\s*น\.)?/); if(tm) out=out.replace(tm[0],'{เวลา'+n+(nm?':'+nm:'')+'}'); } }
    // จำนวนคนของหน้าที่ในหัวข้อนี้
    if(/จำนวน/.test(out) && ctx.length===1){ const n=pplOf(ctx[0]).length; if(n) out=out.replace(new RegExp('(^|[^\\d])'+n+'(?!\\d)'),'$1{จำนวน'+RK[ctx[0]]+'}'); }
    // ตอน / นาทีรวม
    if(!inLoop && S.eps && /ep|ตอน/i.test(out) && !/\{ตอน\}/.test(out)) out=out.replace(new RegExp('(^|[^\\d])'+S.eps+'(?!\\d)'),'$1{ตอน}');
    if(!inLoop && S.minutes && /นาที|เวลารวม|time/i.test(out)) out=out.replace(new RegExp('(^|[^\\d.])'+escRe(String(S.minutes))+'(?![\\d.])'),'$1{นาที}');
    return out; });
  let t=L.join('\n');
  // ลิงก์/รหัส/ชื่อเรื่อง/แท็กทีมทั้งหน้าที่ (เรียงยาวก่อน กันชนกัน)
  const reps=[[S.src.driveFolderLink,'{ไฟล์}'],[S.link&&S.link!==S.src.driveFolderLink?S.link:'','{ลิงก์โหลด}'],[drCode(),'{รหัส}'],[S.name&&S.name.length>=3&&S.name!==drCode()?S.name:'','{ชื่อเรื่อง}']];
  ORDER.forEach(k=>{ const tg=pplOf(k).map(p=>p.tag).join(' '); if(pplOf(k).length>1) reps.push([tg,'{ทีม'+RK[k]+'}']); });
  const ms=mgrStaff(S.mgrId); if(ms) reps.push([tagOfS(ms),'{เมเนเจอร์}']);
  reps.filter(x=>x[0]&&String(x[0]).trim()).sort((a,b)=>String(b[0]).length-String(a[0]).length).forEach(([a,b])=>{ t=swap(t,String(a),b); });
  // คนที่ยังเหลือเป็นแท็กเดี่ยว (นอกบล็อก) → {ทีม…} ของหน้าที่นั้น
  ORDER.forEach(k=>{ pplOf(k).forEach(p=>{ if(p.tag&&t.includes(p.tag)) t=swap(t,p.tag,'{ทีม'+RK[k]+'}'); }); });
  return t;
}

// ── ขั้นที่ 2: อ่านตามหัวข้อ + รูปแบบ (ไม่ต้องรู้ว่าเทมเพลตมาจากงานไหน) ──
const isHeadLine=l=>{ const x=String(l||'').trim(); if(!x||x.length>60) return false; if(DATE_RE.test(x)||/\{(?:เดทไลน์|วันรอบ|คน|Ep)/.test(x)) return false;
  if(/<@|^[^:]*\d+\s*[:：]/.test(x)) return false; return ORDER.some(k=>RKW[k].some(w=>x.toLowerCase().includes(w))); };
const headRoles=l=>ORDER.filter(k=>RKW[k].some(w=>String(l).toLowerCase().includes(w)));
const isDlLine=l=>{ const x=String(l||''); return (DATE_RE.test(x)||/\{(?:เดทไลน์)[^}]*\}/.test(x)) && !/\{ทุก/.test(x); };
function genPersonBody(body){ let b=body;
  b=b.replace(/<@!?\d+>|@(?![{])[^\s@:|/]+/g,'{คน}');
  b=b.replace(/(Ep\.?\s*)(\d+\s*[-–]\s*\d+|\d+)/gi,'$1{Ep}');
  b=b.replace(/(\d+(?:\.\d+)?)(\s*นาที)/g,'{นาทีคน}$2');
  b=b.replace(/(💵|฿|ราคา[^\d\n{]*)\s*([\d,]{2,}(?:\.\d+)?)/g,'$1{ราคาคน}');
  b=b.replace(/(^|\n)([^\n{]*?)(\d{1,2})(\s*[:：])/,'$1$2{ลำดับ}$4');
  return b; }
function tplPatterns(text){
  const L=String(text||'').split('\n'), out=[]; let ctx=[], inLoop='', i=0;
  const put=(...a)=>out.push(...a);
  while(i<L.length){ let line=L[i];
    const lm=line.match(/^\s*\{(ทุกคน|ทุกรอบ|ทุกเรท):([^}]+)\}/); if(lm){ inLoop=lm[1]; put(line); i++; continue; }
    if(/^\s*\{\/(ทุกคน|ทุกรอบ|ทุกเรท)\}/.test(line)){ inLoop=''; put(line); i++; continue; }
    if(inLoop==='ทุกคน'){ put(genPersonBody(line)); i++; continue; }
    if(inLoop){ put(line); i++; continue; }
    // หัวข้อหน้าที่
    if(isHeadLine(line)){ ctx=headRoles(line);
      if(ctx.length===1 && /\|\s*$/.test(line)) line=line.replace(/\|\s*$/,'| {ทีม'+RK[ctx[0]]+'}');
      else if(ctx.length===1) line=line.replace(/<@!?\d+>(\s*<@!?\d+>)*/g,'{ทีม'+RK[ctx[0]]+'}');
      put(line); i++; continue; }
    // ลิงก์โฟลเดอร์ไดรฟ์ของงาน · รหัสงาน · จำนวนตอน (ส่วนหัวโพสต์)
    if(/drive\.google\.com\/drive\//.test(line) && !/docs\.google|spreadsheets/.test(line)) line=line.replace(DRIVE_RE,'{ไฟล์}');
    line=line.replace(/((?:project|โปรเจกต์|รหัส)\s*[—–:\-]+\s*)([A-Z]{1,4}\d{1,4})\b/i,'$1{รหัส}');
    if(!ctx.length && /\b(ep|ตอน)\b|🎞/i.test(line) && !/\{ตอน\}/.test(line)) line=line.replace(/((?:ep|ตอน)[^\d\n{]*)(\d+)/i,'$1{ตอน}');
    const k=ctx[0];
    if(k){
      // 📆 บรรทัดเดดไลน์ติดกัน → บรรทัดเดียวที่ซ้ำตามรอบในแผน (ใส่ชื่อรอบให้เอง)
      if(isDlLine(line)){ const grp=[line]; let j=i+1; while(j<L.length && isDlLine(L[j])) grp.push(L[j++]);
        const f=grp[0], tok=(f.match(/\{เดทไลน์[^}]*\}/)||f.match(DATE_RE)||[''])[0], at=f.indexOf(tok);
        const pre=f.slice(0,at), post=f.slice(at+tok.length), pm=pre.match(/^(\s*[^\wก-๙{]*\s*)(.*?)(\s*[—–\-:|]+\s*)$/);
        let rest=post.replace(/\{เวลา[^}]*\}/,'{เวลารอบ}'); if(!/\{เวลารอบ\}/.test(rest)) rest=rest.replace(TIME_RE,'{เวลารอบ}');
        put('{ทุกรอบ:'+RK[k]+'}', (pm?pm[1]:pre)+'{ชื่อรอบ}'+(pm?pm[3]:' — ')+'{วันรอบ}'+rest, '{/ทุกรอบ}'); i=j; continue; }
      // 🎙️ เรทพากย์ทีละเบอร์
      if(k==='dub' && /ราคา|💵|฿/.test(line) && /\d/.test(line) && !/\{ราคา/.test(line)){ const grp=[line]; let j=i+1; while(j<L.length && /ราคา|💵|฿/.test(L[j]) && /\d/.test(L[j]) && !isDlLine(L[j])) grp.push(L[j++]);
        let b=grp[0].replace(/(\D)(\d{1,2})(?=\D)/,'$1{เบอร์}'); const nums=b.match(/[\d,]{2,}(?:\.\d+)?/g); if(nums) b=b.slice(0,b.lastIndexOf(nums[nums.length-1]))+'{ราคาเบอร์}'+b.slice(b.lastIndexOf(nums[nums.length-1])+nums[nums.length-1].length);
        put('{ทุกเรท:พากย์}', b, '{/ทุกเรท}'); i=j; continue; }
      if(k==='dub' && /🙍‍♀️|👩|♀|หญิง/.test(line) && /[:：]/.test(line) && !/\{นักพากย์/.test(line)){ put(line.replace(/([:：]).*$/,'$1 {นักพากย์หญิง}')); i++; continue; }
      if(k==='dub' && /🙎‍♂️|👨|♂|ชาย/.test(line) && /[:：]/.test(line) && !/\{นักพากย์/.test(line)){ put(line.replace(/([:：]).*$/,'$1 {นักพากย์ชาย}')); i++; continue; }
      // 🙋 จำนวนคน
      if(/จำนวน/.test(line) && !/\{จำนวน/.test(line)) line=line.replace(/(\d+)/,'{จำนวน'+RK[k]+'}');
      // 👥 บล็อกต่อคนที่ยังเป็นข้อความ (เช่น "ทีมเกลา 1: @นก / Ep. 1-26 | 38 นาที / 💵570")
      if(/\d+\s*[:：]\s*(<@|@|\{คน\})/.test(line)){ const st=i; let j=i+1;
        while(j<L.length && L[j].trim() && !isHeadLine(L[j]) && !/^[\s—\-_=─━]{3,}$/.test(L[j]) && !/\d+\s*[:：]\s*(<@|@|\{คน\})/.test(L[j])) j++;
        let end=j; while(end<L.length && /\d+\s*[:：]\s*(<@|@|\{คน\})/.test(L[end])){ let e=end+1; while(e<L.length && L[e].trim() && !isHeadLine(L[e]) && !/^[\s—\-_=─━]{3,}$/.test(L[e]) && !/\d+\s*[:：]\s*(<@|@|\{คน\})/.test(L[e])) e++; end=e; while(end<L.length && !L[end].trim() && end+1<L.length && /\d+\s*[:：]\s*(<@|@|\{คน\})/.test(L[end+1])) end++; }
        put('{ทุกคน:'+RK[k]+'}', ...genPersonBody(L.slice(st,j).join('\n')).split('\n'), '{/ทุกคน}'); i=end; continue; }
      // 💵 ราคาของหน้าที่ (ไม่ใช่ต่อคน)
      if(/💵|ราคา|฿/.test(line) && !/\{ราคา/.test(line)){ const nums=line.match(/[\d,]{2,}(?:\.\d+)?/g); if(nums){ const n=nums[nums.length-1], at=line.lastIndexOf(n); line=line.slice(0,at)+'{ราคา'+RK[k]+'}'+line.slice(at+n.length); } }
    }
    put(line); i++; }
  return out.join('\n'); }
function toTemplate(text){ return tplPatterns(toTemplateV1(text)); }
// ข้อมูลที่ยังค้างในเทมเพลต (วันที่ · แท็กคนตายตัว · ลิงก์โฟลเดอร์ · ราคา) — ไว้เตือน/ให้แก้มือ
function leftovers(text){ const t=String(text||'').replace(/\{[^{}\n]*\}/g,' '), out=[];
  (t.match(new RegExp(DATE_RE.source,'g'))||[]).forEach(x=>out.push({k:'วันที่',v:x.trim()}));
  (t.match(/<@!?\d+>/g)||[]).forEach(x=>out.push({k:'แท็กคนตายตัว',v:x}));
  (t.match(DRIVE_RE)||[]).forEach(x=>out.push({k:'ลิงก์โฟลเดอร์',v:x}));
  (t.match(/(?:💵|฿)\s*[\d,]{2,}/g)||[]).forEach(x=>out.push({k:'ราคา',v:x.trim()}));
  const seen=new Set(); return out.filter(x=>!seen.has(x.v)&&seen.add(x.v)); }
const SLOTS=[['งาน','p',['รหัส','ชื่อเรื่อง','ไฟล์','ลิงก์โหลด','ตอน','นาที','เมเนเจอร์','เดทไลน์','เวลาส่งลูกค้า']],
  ['ต่อหน้าที่','m',['จำนวน@','ทีม@','ราคา@']],['เดดไลน์ (ซ้ำตามรอบ)','d',['ทุกรอบ:@','ชื่อรอบ','วันรอบ','เวลารอบ','/ทุกรอบ']],
  ['ต่อคน (ซ้ำตามคน)','l',['ทุกคน:@','ลำดับ','คน','ชื่อคน','Ep','นาทีคน','ราคาคน','/ทุกคน']],['พากย์','t',['ทุกเรท:พากย์','เบอร์','ราคาเบอร์','/ทุกเรท','นักพากย์หญิง','นักพากย์ชาย']]];
// <@id> ↔ @ชื่อเล่น (เฉพาะชื่อที่ไม่ซ้ำกันในทีมที่ผูก Discord)
let _dcNameCache=null, _dcNameAt=0;
function dcNames(){ if(_dcNameCache&&Date.now()-_dcNameAt<5000) return _dcNameCache; const byId={}, byNick={}, cnt={};
  (safe(()=>getAllStaff(),[])||[]).forEach(s=>{ if(!s||!s.discordId) return; const n=String(s.nickname||s.name||'').trim(); if(!n) return; byId[String(s.discordId)]=n; cnt[n]=(cnt[n]||0)+(byNick[n]===String(s.discordId)?0:1); byNick[n]=String(s.discordId); });
  Object.keys(cnt).forEach(n=>{ if(cnt[n]>1) delete byNick[n]; });
  _dcNameCache={byId, byNick, nicks:Object.keys(byNick).sort((a,b)=>b.length-a.length)}; _dcNameAt=Date.now(); return _dcNameCache; }
function toDisp(t){ const d=dcNames(); return String(t==null?'':t).replace(/<@!?(\d+)>/g,(m,id)=>{ const n=d.byId[id]; return n&&d.byNick[n]===id?'@'+n:m; }); }
function fromDisp(t){ const d=dcNames(); let s2=String(t==null?'':t);
  d.nicks.forEach(n=>{ s2=s2.replace(new RegExp('@'+escRe(n)+'(?![ก-๙A-Za-z0-9_])','g'),'<@'+d.byNick[n]+'>'); }); return s2; }
const slotCount=t=>(String(t).match(/\{[^{}\n]+\}/g)||[]).length;

function tplFill(t){ return safe(()=>fillPlan((t&&t.text)||''), String((t&&t.text)||'')); }
function edDefault(){ const p=posts().find(x=>x.id===edPost); if(p) return String(p.text||''); return tplFill(tpls().find(x=>x.id===tplSel)||tpls()[0]); }
function dcHTML(){ const p=S.src, has=!!p.discordChannelId;
  syncRoom(); const ids=Object.keys(DC.room), cnt=k=>ids.filter(id=>DC.room[id]===k&&(staff(id)||{}).discordId).length; if(edText==null){ edText=edDefault(); edFromTpl=!posts().some(x=>x.id===edPost); }
  else if(edFromTpl){ const t=tpls().find(x=>x.id===tplSel)||(!tplSel&&tpls()[0]); if(t) edText=tplFill(t); }
  const ms=mgrStaff(S.mgrId), noDc=planIds().filter(id=>!(staff(id)||{}).discordId);
  const left=has?`<div class="pl-tree"><b>📂 ${esc(p.discordCategoryName||'(หมวดหมู่)')}</b><br>&nbsp;&nbsp;#${esc(p.discordChannelName||'📁│project')} ${p.discordReadOnly?'<span class="pl-tag" style="background:rgba(88,101,242,.2);color:#aab3ff">🔒 ทีมอ่านอย่างเดียว</span>':`<a class="pl-tag t-p" style="cursor:pointer" title="ตอนนี้ทีมพิมพ์ในห้องนี้ได้ — กดเพื่อให้พิมพ์ได้เฉพาะแอดมิน/เมเนเจอร์" onclick="NDP.dcRO()">🔓 ตั้งให้ทีมอ่านอย่างเดียว</a>`}${p.discordTalkId?'<br>&nbsp;&nbsp;#🎙│พูดคุย':''}</div>
     <div style="margin:12px 0 6px;font-weight:600;font-size:13px">👥 สิทธิ์เข้าห้อง</div>
     <div class="pl-mem">${ids.map(id=>{ const s=staff(id)||{}, n=s.nickname||s.name||id, nod=!s.discordId; return `<span class="pl-dm ${DC.room[id]} ${nod?'nod':''}" title="${nod?'ยังไม่ผูก Discord — ดึงเข้าห้องไม่ได้':''}" onclick="NDP.dc('${esc(id)}')">${av(n)}${esc(n)}${DC.room[id]==='add'?' <small style="color:var(--accent2)">+ เข้า</small>':DC.room[id]==='rm'?' <small>− ออก</small>':''}${nod?' ⚠️':''}</span>`; }).join('')||'<span class="pl-mut">ยังไม่มีคนในแผน</span>'}</div>
     ${ms?`<div class="pl-mut" style="margin-top:6px">🗂️ เมเนเจอร์ ${esc(ms.nickname||ms.name)} พิมพ์ได้ทุกห้องเสมอ</div>`:''}
     <div class="pl-mut" style="margin-top:8px;line-height:1.6"><b style="color:var(--accent2)">ฟ้า</b> = จะดึงเข้า · <b class="pl-bad">แดง</b> = จะเอาออก (คนที่ไม่อยู่ในแผนแล้ว — กดซ้ำ = เก็บไว้) · กดชื่อเขียว = จะเอาออก</div>
     <button class="btn btn-blue" style="margin-top:10px;width:100%;background:#5865F2;border-color:#5865F2" onclick="NDP.dcSync()">🔄 อัปเดตสิทธิ์ห้อง · ดึงเข้า ${cnt('add')} · เอาออก ${cnt('rm')}</button>`
   :`<label class="pl-l">ชื่อหมวดหมู่</label><input class="form-input" id="pl-dccat" value="${esc(DC.cat!=null?DC.cat:('🟡'+drCode()+(ms?' | '+(ms.nickname||ms.name)+' ดูแล':'')))}" oninput="NDP.dcCat(this.value)">
     <div class="pl-tree" style="margin-top:8px">&nbsp;&nbsp;#📁│project <span class="pl-tag" style="background:rgba(88,101,242,.2);color:#aab3ff">🔒 ทีมอ่านอย่างเดียว</span><br>&nbsp;&nbsp;#🎙│พูดคุย</div>
     <label style="display:flex;gap:7px;align-items:center;font-size:12.5px;margin-top:8px;cursor:pointer"><input type="checkbox" ${DC.priv!==false?'checked':''} onchange="NDP.dcPriv(this.checked)"> ห้องส่วนตัว — เห็นเฉพาะคนในแผน</label>
     <div class="pl-mut" style="margin-top:6px">ดึงคนในแผนเข้า ${planIds().length-noDc.length} คน${noDc.length?` · <span class="pl-warn">ยังไม่ผูกดิส: ${noDc.map(id=>esc(nickOf(id))).join(', ')}</span>`:''}</div>
     <button class="btn btn-blue" style="margin-top:10px;width:100%;background:#5865F2;border-color:#5865F2" onclick="NDP.dcCreate()">🏗️ สร้างห้อง + ดึงทีม + โพสต์บรีฟ</button>
     <button class="btn btn-outline btn-sm" style="margin-top:6px;width:100%" onclick="NDP.dcLink()">🔗 ผูกห้องที่มีอยู่แล้ว</button>`;
  const P=posts(), cur=P.find(x=>x.id===edPost), posted=cur&&Array.isArray(cur.msgIds)&&cur.msgIds.length;
  return `<div class="pl-card"><div class="pl-ch pl-dch"><h3>💬 ห้อง Discord</h3><span class="pl-mut">${has?'ผูกห้องแล้ว · ชื่อคนมาจากแผนด้านบน':'ยังไม่มีห้อง — สร้างจากข้อมูลด้านบน'}</span></div>
   <div class="pl-cb pl-dcw"><div>${left}</div>
    <div><div class="pl-tpls">${P.length?`<select class="form-input form-select" style="width:auto;padding:4px 8px" title="เลือกโพสต์ที่จะแก้" onchange="NDP.post(this.value)">${P.map(x=>`<option value="${esc(x.id)}"${x.id===edPost?' selected':''}>${esc((x.emoji||'📝')+' '+(x.title||'โพสต์'))}${x.msgIds&&x.msgIds.length?' · โพสต์แล้ว':' · ร่าง'}</option>`).join('')}<option value=""${!cur?' selected':''}>＋ ข้อความใหม่</option></select>`:''}
      ${(()=>{ const L=tpls(), c=L.find(t=>t.id===tplSel); return `<select class="form-input form-select" style="width:auto;max-width:280px;padding:4px 8px" title="ดึงข้อความจากเทมเพลต (เติมข้อมูลจากแผนให้)" onchange="NDP.tpl(this.value)"><option value="" selected>📋 ${c?'เทมเพลต: '+esc(c.name||'เทมเพลต')+' — เลือกเพื่อดึงข้อความ':'ดึงข้อความจากเทมเพลต…'}</option>${L.map(t=>`<option value="${esc(t.id)}">${t.id===tplSel?'✓ ':''}${esc(t.name||'เทมเพลต')}</option>`).join('')}</select>${isAdm()?`<button class="btn btn-outline btn-sm" style="padding:4px 9px" title="จัดการเทมเพลต (เปลี่ยนชื่อ · แก้ข้อความ · ลบ)" onclick="NDP.tplMgr()">⚙️</button>`:''}`; })()}<span style="flex:1"></span><button class="btn btn-outline btn-sm" onclick="NDP.saveTpl()">💾 บันทึกเป็นเทมเพลต</button></div>
     <textarea class="form-input" id="pl-ed" oninput="NDP.ed(this)" onkeydown="NDP.edKey(event)" onblur="setTimeout(()=>NDP.atClose(),150)">${esc(toDisp(edText))}</textarea>
     <div style="display:flex;gap:6px;margin-top:8px;align-items:center;flex-wrap:wrap"><span class="pl-mut">พิมพ์ @ เพื่อแท็กคนในแผน · ${cur?(posted?'โพสต์นี้อยู่ในห้องแล้ว':'ร่าง — ยังไม่โพสต์'):'ข้อความใหม่'}</span><span style="flex:1"></span>
      ${posted?`<button class="btn btn-sm" style="background:#5865F2;color:#fff" onclick="NDP.send('update')">📣 อัปเดตโพสต์</button>`:''}<button class="btn ${posted?'btn-outline':''} btn-sm" style="${posted?'':'background:#5865F2;color:#fff'}" ${has?'':'disabled title="สร้างห้องก่อน"'} onclick="NDP.send('new')">📤 โพสต์ใหม่</button></div></div></div></div>`; }

const dcTargets=p=>[[p.discordCategoryId,false],[p.discordChannelId,!!p.discordReadOnly],[p.discordTalkId,false]];
async function dcAllow(s, p, mgr){ let ok=0, fail=0;
  for(const [ch,read] of dcTargets(p)){ if(!ch) continue; try{ await callProjBot({action:'discordAllowMember', channelId:ch, userId:s.discordId, mode:(read&&!mgr)?'read':'full'}); ok++; }catch(e){ fail++; } }
  return {ok,fail}; }
async function postText(raw, mode){
  const p=fresh(); if(!p||!p.discordChannelId){ say('ยังไม่มีห้อง — สร้างห้องก่อน','warn'); return; }
  raw=String(raw||'').trim(); if(!raw){ say('ข้อความว่าง','error'); return; }
  let txt=raw; try{ txt=_prApplyRoleMentions(txt, await _prRoleMap()); }catch(e){}
  const chunks=_prChunks(txt); const post=mode==='update'?_prPosts(p).find(x=>x.id===edPost):null;
  const oldIds=post&&Array.isArray(post.msgIds)?[...post.msgIds]:[]; const newIds=[];
  for(let i=0;i<Math.max(chunks.length,oldIds.length);i++){ const content=chunks[i]||'—';
    if(oldIds[i]){ try{ await callProjBot({action:'discordEdit', channelId:p.discordChannelId, messageId:oldIds[i], content}); if(chunks[i]!==undefined) newIds.push(oldIds[i]); }
      catch(e){ if(String(e.message||'').includes('ไม่พบห้อง')) throw e; if(chunks[i]!==undefined){ const r=await callProjBot({action:'discordPost', channelId:p.discordChannelId, content}); newIds.push(r.messageId); } } }
    else if(chunks[i]!==undefined){ const r=await callProjBot({action:'discordPost', channelId:p.discordChannelId, content}); newIds.push(r.messageId); } }
  const id=post?post.id:('post_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  const first=(raw.split('\n').find(l=>l.trim())||'โพสต์').replace(/[*_`#>]/g,'').trim().slice(0,40);
  await saveProjectMerge(S.id, f=>{ const arr=_prEnsurePosts(f); let pp=arr.find(x=>x.id===id);
    if(!pp){ pp={id, title:first||'โพสต์', emoji:'📣', tplId:tplSel||'', postedAt:''}; arr.push(pp); }
    pp.text=raw; pp.msgIds=newIds; pp.updatedAt=new Date().toISOString(); if(!pp.postedAt) pp.postedAt=pp.updatedAt;
    if(arr[0]&&arr[0].id===pp.id){ f.discordMsgId=newIds[0]||''; f.discordMsgIds=newIds; f.postDraft=raw; }
    if(tplSel) f.postTplId=tplSel; });
  edPost=id; edText=null; audit('project.discord', p.name, (post?'อัปเดต':'โพสต์')+'ในห้องโปรเจกต์ ('+chunks.length+' ก้อน)');
  say('📣 '+(post?'อัปเดตโพสต์แล้ว':'โพสต์แล้ว')+(chunks.length>1?' ('+chunks.length+' ก้อน)':''),'success');
}

/* ── @ แท็กคนในแผน ── */
let AT=null;
function atList(q){ const ids=[...planIds()]; const m=mgrStaff(S.mgrId); if(m&&!ids.includes(m.id)) ids.push(m.id);
  q=String(q||'').toLowerCase(); return ids.map(staff).filter(Boolean).filter(s=>!q||String((s.nickname||'')+' '+(s.name||'')).toLowerCase().includes(q)).slice(0,10); }
function atRender(ta){ document.getElementById('pl-at')?.remove(); if(!AT||!AT.list.length) return;
  const rc=ta.getBoundingClientRect(); const d=document.createElement('div'); d.className='pl-at'; d.id='pl-at';
  d.style.left=(rc.left+12)+'px'; d.style.top=Math.max(8,Math.min(window.innerHeight-250,rc.top+40))+'px';
  d.innerHTML=AT.list.map((s,i)=>`<div class="${i===AT.i?'on':''}" onmousedown="event.preventDefault();NDP.atPick(${i})">${av(s.nickname||s.name)}${esc(s.nickname||s.name)}${s.discordId?'':' <small class="pl-mut">(ไม่มีดิส)</small>'}</div>`).join('');
  document.body.appendChild(d); }

/* ── ตัวเลือกโปรเจกต์ (ค้นชื่อ/รหัสได้) ── */
let pjOpen=false, pjQ='';
const pjLabel=p=>safe(()=>projDisp(p),p.name)||p.name||p.id;
const pjCode=p=>String(safe(()=>projCode(p),'')||'');
function projPicker(projs){ const cur=projs.find(p=>p.id===S.id)||S.src;
  const q=pjQ.trim().toLowerCase(), adm=isAdm();
  const hit=p=>!q||[pjLabel(p),pjCode(p),p.name,p.clientCode,adm?p.client:''].some(v=>String(v||'').toLowerCase().includes(q));
  const list=projs.filter(hit).sort((a,b)=>(a.projStatus==='cancelled')-(b.projStatus==='cancelled')||String(b.deadline||'').localeCompare(String(a.deadline||'')));
  const stLbl=p=>p.projStatus==='cancelled'?'<small class="pl-bad">ยกเลิก</small>':(p.projStatus==='done'||p.projStatus==='paid')?'<small class="pl-ok">เสร็จแล้ว</small>':(p.deadline?`<small>🏁 ${fd(dOnly(p.deadline))}</small>`:'');
  return `<div style="position:relative;width:420px;max-width:100%" onclick="event.stopPropagation()">
    <div class="form-input form-select" style="cursor:pointer;display:flex;align-items:center;gap:8px" onclick="NDP.pjToggle()"><b style="color:var(--accent2)">${esc(pjCode(cur))}</b><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(cur.name&&cur.name!==pjCode(cur)?cur.name:'')}</span></div>
    ${pjOpen?`<div class="pl-dd" style="width:100%;max-height:380px">
      <input class="form-input" id="pl-pjq" style="padding:6px 9px;margin-bottom:5px" placeholder="🔍 ค้นชื่อเรื่อง หรือรหัส (เช่น M06)${adm?' / ลูกค้า':''}" value="${esc(pjQ)}" oninput="NDP.pjQ(this.value)" onkeydown="if(event.key==='Enter'){const f=document.querySelector('#nd-plan-body .pl-dd .op');if(f)f.click();}else if(event.key==='Escape')NDP.pjToggle()">
      ${list.slice(0,80).map(p=>`<div class="op" style="${p.id===S.id?'background:rgba(21,101,255,.16)':''}" onclick="NDP.proj('${esc(p.id)}')"><b style="color:var(--accent2);min-width:44px">${esc(pjCode(p))}</b><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name&&p.name!==pjCode(p)?p.name:'')}</span>${stLbl(p)}</div>`).join('')||'<div class="pl-mut" style="padding:8px">ไม่พบงาน</div>'}
      ${list.length>80?`<div class="pl-mut" style="padding:6px">แสดง 80 จาก ${list.length} งาน — พิมพ์ค้นให้แคบลง</div>`:''}</div>`:''}</div>`; }

/* ── 👁️ ภาพรวมทั้งหน้า + แถบนำทาง (กดไปส่วนที่ต้องการ ไม่ต้องเลื่อนหา) ── */
function jumpBar(){ const has=k=>S.roles[k].on;
  const warn=overviewWarnings().length;
  return `<div id="pl-jumpwrap"><div class="pl-jump"><button class="btn btn-blue btn-sm" onclick="NDP.overview()">👁️ ดูภาพรวมทั้งหมด${warn?` <span class="pl-jw">${warn}</span>`:''}</button>
    <span class="pl-jl" onclick="NDP.go('info')">📋 ข้อมูลโปรเจกต์</span><span class="pl-jl" onclick="NDP.go('roles')">👥 หน้าที่ · คน · เวลา</span>
    ${ORDER.filter(has).map(k=>`<span class="pl-jl pl-jr" style="--c:${R[k][2]}" onclick="NDP.goRole('${k}')">${R[k][1]} ${R[k][0]}</span>`).join('')}
    <span class="pl-jl" onclick="NDP.go('drive')">📂 ไฟล์งาน</span><span class="pl-jl" onclick="NDP.go('dc')">💬 Discord</span></div></div>`; }
// 📌 แถบนำทางติดขอบบนตอนเลื่อน (หน้าเว็บเลื่อนที่ตัวเอกสาร ไม่ใช่กล่องเนื้อหา → ใช้ position:fixed ตามตำแหน่งจริง)
function pinJump(){ const w=$('pl-jumpwrap'), b=w&&w.firstElementChild, pg=$('page-nd-plan'); if(!w||!b) return;
  if(!pg||pg.classList.contains('hidden')){ b.classList.remove('fix'); return; }
  const r=w.getBoundingClientRect(); w.style.minHeight=b.offsetHeight+'px';
  if(r.top<8){ b.classList.add('fix'); b.style.left=r.left+'px'; b.style.width=r.width+'px'; } else { b.classList.remove('fix'); b.style.left=''; b.style.width=''; } }
window.addEventListener('scroll',pinJump,{passive:true}); window.addEventListener('resize',pinJump);
function overviewWarnings(){ const out=[]; if(!S) return out;
  if(!S.deadline) out.push(['info','ยังไม่ได้ตั้ง Deadline ลูกค้า']);
  on().forEach(r=>{ const n=R[r.k][0], empty=r.slots.filter(s=>!s.id).length;
    if(empty) out.push(['role:'+r.k, n+' ยังว่าง '+empty+' ช่อง']);
    if(!r.end && !rds(r).length) out.push(['role:'+r.k, n+' ยังไม่ตั้งเดดไลน์']);
    if(isLate(r)) out.push(['role:'+r.k, n+' เดดไลน์เลยวันส่งลูกค้า']);
    if(!subTot(r) && r.slots.some(s=>s.id)) out.push(['role:'+r.k, n+' ยังไม่ได้ใส่ราคา']); });
  const noDc=planIds().filter(id=>!(staff(id)||{}).discordId); if(noDc.length) out.push(['dc','ยังไม่ผูก Discord: '+noDc.map(nickOf).join(', ')]);
  if(!S.src.driveFolderId) out.push(['drive','ยังไม่มีโฟลเดอร์งานในไดรฟ์']);
  if(!S.src.discordChannelId) out.push(['dc','ยังไม่มีห้อง Discord']);
  return out; }
function overviewHTML(){ syncSame(); const cost=on().reduce((a,r)=>a+subTot(r),0), bud=budget(), pf=bud-cost, w=WHT(), warns=overviewWarnings();
  const P=posts(), posted=P.filter(x=>x.msgIds&&x.msgIds.length).length;
  const dl=r=>[{label:r.endLabel||'เดทไลน์',date:r.end,time:r.etime},...rds(r)].filter(x=>x.date).map(x=>`<div><span class="pl-mut">${esc(x.label)}</span> <b class="${S.deadline&&x.date>S.deadline?'pl-bad':''}">${fd(x.date)}</b> ${esc(x.time||'')}</div>`).join('')||'<span class="pl-mut">— ยังไม่ตั้ง —</span>';
  return `<div class="pl-ov">
   <div class="pl-ovh"><div><div style="font-size:18px;font-weight:800"><span style="color:var(--accent2)">${esc(drCode())}</span> ${esc(S.name)}</div>
     <div class="pl-mut">${esc(S.type||'—')} · ${S.eps||'—'} ตอน · ${S.minutes||'—'} นาที · 🏁 ส่งลูกค้า <b style="color:var(--text)">${fd(S.deadline)} ${esc(S.dtime||'')}</b> · 🗂️ ${esc(mgrName(S.mgrId))}</div></div>
     <div class="pl-mrow" style="min-width:330px"><div><span>💰 Budget${S.cdp?` (ลูกค้าหัก ${S.cdp}%)`:''}</span><b>${B(bud)}</b></div><div><span>👥 จ่ายทีม${w?' (หัก '+w+'%)':''}</span><b>${B(cost)}</b></div><div><span>📈 กำไร</span><b class="${pf<0?'pl-bad':'pl-ok'}">${B(pf)}</b></div></div></div>
   ${warns.length?`<div class="pl-ovw">${warns.map(([to,t])=>`<span onclick="NDP.ovGo('${to}')">⚠️ ${esc(t)}</span>`).join('')}</div>`:'<div class="pl-ovw ok"><span>✅ ข้อมูลครบ ไม่มีจุดที่ต้องเช็ก</span></div>'}
   <table class="pl-ovt"><tr><th>หน้าที่</th><th>คนทำงาน</th><th>เดดไลน์</th><th>สถานะ</th><th style="text-align:right">ค่าตอบแทน</th></tr>
    ${on().map(r=>`<tr onclick="NDP.ovGo('role:${r.k}')" title="กดเพื่อไปแก้หน้าที่นี้"><td style="--c:${R[r.k][2]}"><span class="pl-ovr">${R[r.k][1]} ${R[r.k][0]}</span>${r.sameAs&&S.roles[r.sameAs]?`<div class="pl-mut">🔗 ตาม${esc(R[r.sameAs][0])}</div>`:''}</td>
      <td>${r.slots.map(s=>s.id?`<span class="pl-ovp">${av(s.n)}${esc(s.n)}${s.ep?' <small class="pl-mut">Ep '+esc(s.ep)+'</small>':''}</span>`:'<span class="pl-ovp pl-warn">ว่าง</span>').join('')}</td>
      <td>${dl(r)}</td><td><span class="pl-stt s-${esc(r.st)}" style="cursor:default">${(ST.find(x=>x[0]===r.st)||ST[0])[1]}</span></td><td style="text-align:right"><b>${B(subTot(r))}</b></td></tr>`).join('')||'<tr><td colspan="5" class="pl-mut">ยังไม่ได้เลือกหน้าที่</td></tr>'}
   </table>
   <div class="pl-ovg">
    <div onclick="NDP.ovGo('drive')"><b>📂 ไฟล์งาน</b><div class="pl-mut">${S.src.driveFolderId?'✅ ผูกโฟลเดอร์แล้ว'+(S.src.scriptLink?' · 📄 มีไฟล์บท':''):'ยังไม่มีโฟลเดอร์'}</div></div>
    <div onclick="NDP.ovGo('dc')"><b>💬 ห้อง Discord</b><div class="pl-mut">${S.src.discordChannelId?'✅ '+esc(S.src.discordCategoryName||'มีห้องแล้ว')+' · โพสต์แล้ว '+posted+' โพสต์':'ยังไม่มีห้อง'}</div></div>
    <div onclick="NDP.ovGo('info')"><b>📋 ข้อมูลโปรเจกต์</b><div class="pl-mut">${S.link?'🔗 มีลิงก์โหลดงาน · ':''}🧾 ${S.legacyTax&&!S.dedT?'หักแยกหมวด (งานเดิม)':w?'หัก '+w+'%':'ไม่หัก'}${S.note?' · 📝 '+esc(String(S.note).slice(0,40)):''}</div></div>
   </div>
   ${(()=>{ const L=P.filter(x=>String(x.text||'').trim()), cur=String(edText||'').trim();
     const box=(t,head)=>`<div class="pl-ovpost"><div class="pl-ovph">${head}</div><div class="pl-ovpt">${esc(toDisp(t))}</div></div>`;
     const items=L.map(x=>box(x.id===edPost&&cur?edText:x.text, `${esc((x.emoji||'📝')+' '+(x.title||'โพสต์'))} · ${x.msgIds&&x.msgIds.length?'<span class="pl-ok">✅ โพสต์ในห้องแล้ว</span>':'<span class="pl-warn">ร่าง — ยังไม่โพสต์</span>'}${x.id===edPost&&cur&&cur!==String(x.text||'').trim()?' · <span class="pl-warn">มีแก้ในหน้ายังไม่อัปเดต</span>':''}`));
     if(!L.length && cur) items.push(box(edText,'📝 ข้อความในหน้า · <span class="pl-warn">ยังไม่โพสต์</span>'));
     return `<div class="pl-ovs" onclick="NDP.ovGo('dc')"><b>💬 โพสต์ Discord</b> <span class="pl-mut">(${items.length} โพสต์ · เต็มความยาว · กดเพื่อไปแก้)</span>${items.join('')||'<div class="pl-mut" style="margin-top:6px">ยังไม่มีโพสต์</div>'}</div>`; })()}
   <div class="pl-mut" style="margin-top:8px">กดแถวหรือกล่องไหนก็ได้ = ไปที่ส่วนนั้นของหน้า (เปิดแก้ให้เลย)</div></div>`; }
function edGrow(t){ const y=window.scrollY, mc=$('main-content'), my=mc?mc.scrollTop:0; t.style.height='auto'; t.style.height=Math.max(300,t.scrollHeight+4)+'px'; window.scrollTo(0,y); if(mc) mc.scrollTop=my; }
function goTo(id){ const el=$('pl-s-'+id); if(el) el.scrollIntoView({behavior:'smooth',block:'start'}); }

/* ── วาดหน้า ── */
// 📌 จำการ์ดที่ผู้ใช้กดล่าสุด (หัวข้อ h3) — render แล้วเลื่อนจอให้การ์ดนั้นอยู่ที่เดิม
let ANCHOR='';
document.addEventListener('pointerdown', e=>{ const c=e.target.closest&&e.target.closest('#nd-plan-body .pl-card'); ANCHOR=c?((c.querySelector('h3')||{}).textContent||''):''; }, true);
const cardTop=t=>{ if(!t) return null; const h=[...document.querySelectorAll('#nd-plan-body .pl-card h3')].find(x=>x.textContent===t); return h?h.closest('.pl-card').getBoundingClientRect().top:null; };
function render(){ const pg=$('nd-plan-body'); if(!pg) return;
  if(!['admin','manager'].includes(role())){ pg.innerHTML='<div class="pl-mut" style="padding:40px;text-align:center">🔒 สำหรับแอดมิน/เมเนเจอร์</div>'; return; }
  const projs=myProjects(); if(!S || !projs.find(p=>p.id===S.id)) loadProject(projs[0]&&projs[0].id);
  if(!S){ pg.innerHTML='<div class="pl-mut" style="padding:40px;text-align:center">ยังไม่มีโปรเจกต์ — สร้างที่หน้า 📋 มอบหมายงาน ก่อน</div>'; return; }
  const ae=document.activeElement, keepEd=ae&&ae.id==='pl-ed', selS=keepEd?ae.selectionStart:0, selE=keepEd?ae.selectionEnd:0;
  const y=window.scrollY, mc=$('main-content'), my=mc?mc.scrollTop:0;
  pg.style.minHeight=pg.offsetHeight+'px';   // 🧷 ล็อกความสูงไว้ระหว่างวาดใหม่ → จอไม่กระโดด
  const aTop=cardTop(ANCHOR);
  const flTop=(document.querySelector('#nd-plan-body .pl-fl')||{}).scrollTop||0, flOf=DR.cur;
  pg.innerHTML=`<div class="pl-top">${projPicker(projs)}
     ${dirty?'<span class="pl-dirty">● มีการแก้ไขที่ยังไม่บันทึก</span>':S.draft?`<span class="pl-mut">📝 แบบร่างล่าสุด ${esc(safe(()=>_prTimeAgo(S.draft.at),''))}</span>`:''}<span style="flex:1"></span><button class="btn btn-outline" onclick="NDP.draft()" title="เก็บไว้ก่อน — ยังไม่บันทึกจริง ทีมยังไม่เห็น">📝 บันทึกแบบร่าง</button><button class="btn btn-green" onclick="NDP.save()">✅ บันทึกโปรเจกต์</button></div>
   ${(()=>{ const ed=safe(()=>getOtherAdminsOnProject(S.id),[]).filter(u=>u&&u.action==='editing'); return ed.length?`<div class="pl-pres">👁️ <b>${esc(ed.map(u=>u.nickname).join(', '))}</b> กำลังเปิดแก้งานนี้อยู่ — ถ้าเขาบันทึกก่อน ระบบจะเตือนตอนคุณกดบันทึก</div>`:''; })()}
   ${S.draft&&!dirty?`<div class="pl-draftbar">📝 <span>มีแบบร่างที่ยังไม่บันทึกของงานนี้ — โดย <b>${esc(S.draft.byName||'—')}</b> · ${esc(safe(()=>_prTimeAgo(S.draft.at),''))}</span><span style="flex:1"></span><button class="btn btn-outline btn-sm" onclick="NDP.openDraft()">เปิดแบบร่าง</button><button class="btn btn-outline btn-sm" onclick="NDP.dropDraft()">ทิ้งแบบร่าง</button></div>`:''}
   ${jumpBar()}
   ${(()=>{ const [top,roles]=leftHTML().split('<!--ROLES-->'); return `<div id="pl-s-info" class="pl-anchor"></div>`+top+`<div id="pl-s-roles" class="pl-anchor"></div><div class="pl-grid"><div>${roles}</div><div class="pl-right">${rightHTML()}</div></div>`; })()}<div id="pl-s-drive" class="pl-anchor"></div>${driveHTML()}<div id="pl-s-dc" class="pl-anchor"></div>${dcHTML()}`;
  window.scrollTo(0,y); if(mc) mc.scrollTop=my;
  { const fl=document.querySelector('#nd-plan-body .pl-fl'); if(fl && flOf===DR.cur) fl.scrollTop=flTop; }   // รายการโฟลเดอร์ไม่เด้งกลับบนสุด
  const fixAnchor=()=>{ const t=cardTop(ANCHOR); if(aTop!=null && t!=null && Math.abs(t-aTop)>2) window.scrollBy(0,t-aTop); };
  fixAnchor();
  setTimeout(()=>{ pg.style.minHeight=''; window.scrollTo(0,y); fixAnchor(); },0);
  if(dd){ const q=$('pl-ddq'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } }
  else if(pjOpen){ const q=$('pl-pjq'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } }
  else if(ae&&ae.id==='pl-pkq'){ const q=$('pl-pkq'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } }
  { const t=$('pl-ed'); if(t) edGrow(t); }
  if(keepEd){ const t=$('pl-ed'); if(t){ t.focus(); t.setSelectionRange(selS,selE); } }
  pinJump();
}
const rr=()=>{ if(!dirty) safe(()=>claimPresence(S.id,'editing')); dirty=true; render(); };
const rt=()=>{ S.rolesT=true; rr(); };
// 🔗 ต่อหน้าที่อัตโนมัติ: ใส่เดดไลน์หน้าที่ไหน → วันเริ่มของหน้าที่ถัดไป (ที่เปิดอยู่) = วันนั้น · ยกเว้นที่ตั้งคาบเกี่ยวเองไว้แล้ว
const CHAIN=['trn','adp','dub','mix','qc','sub'];
function chainNext(k,old,v){ const i=CHAIN.indexOf(k); if(i<0||!v) return; const nk=CHAIN.slice(i+1).find(x=>S.roles[x]&&S.roles[x].on&&!S.roles[x].sameAs); if(!nk) return;
  const n=S.roles[nk]; if(n.start&&n.start!==old) return; n.start=v; say('🔗 '+R[nk][0]+' เริ่มต่อ '+fd(v)+' ให้แล้ว (แก้เองได้ถ้าจะให้คาบเกี่ยว)'); }
const unfixRole=k=>S.roles[k].slots.forEach(s=>{ delete s.fix; });

/* ── 💲 เทมเพลตราคา (misc/pricetpl = {รหัส:{name, adp, dub:[…], mix, qc, sub, trn}}) ── */
function codesInSystem(){ const m={}; (safe(()=>getProjects(),[])||[]).forEach(p=>{ const c=String(p&&p.clientCode||'').trim().toUpperCase(); if(c && !m[c]) m[c]=p.client||''; }); return m; }
const blankTpl=()=>({name:'',adp:{rate:0,unit:'นาที'},dub:[{rate:0,unit:'นาที'}],mix:{rate:0,unit:'นาที'},qc:{rate:0,unit:'เหมา'},sub:{rate:0,unit:'นาที'},trn:{rate:0,unit:'นาที'}});
async function loadPrice(){ const v=await safe(()=>fbLoadKeyed('pricetpl'),null); PRICE=(v&&typeof v==='object')?v:(safe(()=>ls('pricetpl'),null)||{}); }
function priceRender(){ const pg=$('nd-price-body'); if(!pg) return; const adm=isAdm(), sys=codesInSystem();
  if(!['admin','manager'].includes(role())){ pg.innerHTML='<div class="pl-mut" style="padding:40px;text-align:center">🔒 สำหรับแอดมิน</div>'; return; }
  const keys=Object.keys(PRICE).sort();
  if(!pcNew && !PRICE[pcSel]){ pcSel=keys[0]||''; WK=null; }
  if(!WK && pcSel && PRICE[pcSel]) WK=JSON.parse(JSON.stringify({...blankTpl(),...PRICE[pcSel]}));
  const dis=adm?'':'disabled';
  const unitSel=(v,fn)=>`<select class="form-input form-select" ${dis} onchange="${fn}">${UNITS.map(u=>`<option${u===v?' selected':''}>${u}</option>`).join('')}</select>`;
  const one=k=>`<span class="t"><input class="form-input" type="number" step="any" value="${WK[k].rate}" ${dis} onchange="NDP.pr('${k}','rate',+this.value||0)">฿ /${k==='adp'?' นาทีที่ทำจริง':' '+unitSel(WK[k].unit,`NDP.pr('${k}','unit',this.value)`)}</span>`;
  const _sp=spHTML();
  pg.innerHTML=`<div class="pl-card"><div class="pl-cb">
    <div class="pl-f" style="grid-template-columns:minmax(220px,320px) minmax(220px,320px) auto;align-items:end;margin-bottom:12px">
     <div><label class="pl-l">📂 เลือกเทมเพลต</label><select class="form-input form-select" onchange="NDP.pc(this.value)">${keys.map(k=>`<option value="${esc(k)}"${k===pcSel&&!pcNew?' selected':''}>${esc(k)}${PRICE[k].name&&adm?' · '+esc(PRICE[k].name):''}</option>`).join('')}${pcNew?`<option selected>${esc(pcSel)} (ใหม่ · ยังไม่บันทึก)</option>`:''}${!keys.length&&!pcNew?'<option>— ยังไม่มีเทมเพลต —</option>':''}</select></div>
     ${adm?`<div><label class="pl-l">＋ เพิ่มเทมเพลตจากรหัสในระบบ</label><select class="form-input form-select" onchange="NDP.pcAdd(this.value);this.value=''"><option value="">— เลือกรหัส · ลูกค้า —</option>${Object.entries(sys).sort().map(([k,n])=>`<option value="${esc(k)}">${esc(k)} · ${esc(n)}${PRICE[k]?' (มีแล้ว)':''}</option>`).join('')}<option value="__type">⌨️ พิมพ์รหัสเอง…</option></select></div>`:'<span></span>'}
     <span class="pl-mut">${WK&&pcNew?'ราคาเริ่มต้นคัดจากเทมเพลตที่เปิดอยู่':''}</span></div>
    ${!WK?'<div class="pl-mut" style="padding:20px 0">ยังไม่มีเทมเพลต'+(adm?' — เลือกรหัสจากดร็อปดาวน์ "เพิ่มเทมเพลต"':'')+'</div>':ORDER.map(k=>`<div class="pl-trow" style="--c:${R[k][2]}"><div style="display:flex;align-items:center;gap:8px;font-weight:600"><span class="pl-ic">${R[k][1]}</span>${R[k][0]}</div><div class="pl-tx">
      ${k==='dub'?WK.dub.map((t,j)=>`<span class="t"><b style="color:var(--orange)">พากย์${j+1}</b><input class="form-input" type="number" step="any" value="${t.rate}" ${dis} onchange="NDP.prd(${j},'rate',+this.value||0)">฿ / ${unitSel(t.unit,`NDP.prd(${j},'unit',this.value)`)}${adm&&j===WK.dub.length-1&&j>0?` <a style="cursor:pointer;opacity:.6" onclick="NDP.prd(${j},'del')">✕</a>`:''}</span>`).join('')+(adm?`<button class="btn btn-outline btn-sm" onclick="NDP.prd(-1,'add')">＋ พากย์${WK.dub.length+1}</button>`:''):one(k)}
      <span class="pl-mut">${k==='adp'?'คูณนาทีที่แต่ละคนทำ':k==='dub'?'ได้เบอร์เดียวกันได้เท่ากัน':'ต่อคน'}</span></div></div>`).join('')}
    ${WK?`<div class="pl-mut" style="margin-top:8px">🧾 ทุกราคาเป็นยอดก่อนหัก ณ ที่จ่าย (งานใหม่หัก 3% เป็นค่าเริ่มต้น · แก้ได้ต่องาน)</div>`:''}
    ${adm&&WK?`<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn btn-green" onclick="NDP.pcSave('over')">💾 ${pcNew?'บันทึกเทมเพลต '+esc(pcSel):'บันทึกทับ '+esc(pcSel)}</button><button class="btn btn-outline" onclick="NDP.pcSave('new')">📄 บันทึกเป็นเทมเพลตใหม่…</button><span style="flex:1"></span>${!pcNew?`<button class="btn btn-outline btn-sm" style="color:var(--red);border-color:rgba(255,64,64,.35)" onclick="NDP.pcDel()">🗑️ ลบเทมเพลต ${esc(pcSel)}</button>`:''}</div>`:(!adm?'<div class="pl-mut" style="margin-top:10px">🔒 แก้ได้เฉพาะแอดมิน</div>':'')}
   </div></div>${_sp}`; }
// 💼 ค่าตอบแทนพนักงาน (เฉพาะคนที่ไม่ใช่ทีมงานทั่วไป: พนักงานบริษัท · เมเนเจอร์ · บัญชี) — เก็บที่ payroll_profiles ชุดเดียวกับรอบจ่ายรายเดือน/หน้าบัญชี
let SP=null, SPcomm=10;
function empList(){ const seen=new Set(); return (safe(()=>getAllStaff(),[])||[]).filter(s=>s&&s.id&&(s.employee||s.category==='manager')&&!seen.has(s.id)&&seen.add(s.id)&&safe(()=>getStaffStatus(s),'active')!=='resigned').sort((a,b)=>String(a.nickname||a.name).localeCompare(String(b.nickname||b.name),'th')); }
async function loadSP(){ SP=JSON.parse(JSON.stringify(safe(()=>getPayrollProfiles(),{})||{})); const c=await safe(()=>fbLoadKeyed('comm_cfg'),null); SPcomm=(c&&+c.pct>0)?+c.pct:10;
  try{ const v=await fbLoadKeyed('payroll_profiles'); if(v&&typeof v==='object') SP=JSON.parse(JSON.stringify(v)); }catch(e){} }
function spHTML(){ if(!isAdm()) return ''; if(!SP) { loadSP().then(()=>priceRender()); return ''; } const L=empList(), T={project:'ฟรีแลนซ์ (ต่องาน)', salary:'เงินเดือน', hybrid:'เงินเดือน + ต่องาน'};
  const role=s=>s.category==='manager'?'🗂️ เมเนเจอร์':'💼 พนักงาน';
  return `<div class="pl-card" style="margin-top:14px"><div class="pl-cb">
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px"><b style="font-size:15px">💼 ค่าตอบแทนพนักงาน</b><span class="pl-mut">เฉพาะพนักงานบริษัท/เมเนเจอร์ · บัญชีเห็นยอดนี้ในหน้างานบัญชี</span></div>
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;min-width:640px"><tr style="color:var(--text2);font-size:11.5px;text-align:left"><th style="padding:6px">ชื่อ</th><th>แบบ</th><th>ค่าเมเนเจอร์ / งาน</th><th>เงินเดือน</th><th>เริ่มเงินเดือน (เดือน)</th></tr>
    ${L.map(st=>{ const x=SP[st.id]||{}, I=esc(st.id); return `<tr style="border-top:1px solid var(--border2)"><td style="padding:6px"><b>${esc(st.nickname||st.name)}</b> <span class="pl-mut" style="font-size:11px">${role(st)}</span></td>
      <td><select class="form-input form-select" style="padding:5px 26px 5px 8px" onchange="NDP.sp('${I}','payType',this.value)">${Object.entries(T).map(([k,n])=>`<option value="${k}"${(x.payType||'project')===k?' selected':''}>${n}</option>`).join('')}</select></td>
      <td><input class="form-input" type="number" min="0" step="any" style="width:110px;padding:5px 8px" value="${x.jobFee||''}" placeholder="฿" onchange="NDP.sp('${I}','jobFee',+this.value||0)"></td>
      <td><input class="form-input" type="number" min="0" step="any" style="width:120px;padding:5px 8px" value="${x.baseSalary||''}" placeholder="฿ / เดือน" ${(x.payType||'project')==='project'?'disabled':''} onchange="NDP.sp('${I}','baseSalary',+this.value||0)"></td>
      <td><input class="form-input" type="month" style="width:150px;padding:5px 8px" value="${esc(x.salaryFrom||'')}" ${(x.payType||'project')==='project'?'disabled':''} onchange="NDP.sp('${I}','salaryFrom',this.value)"></td></tr>`; }).join('')||'<tr><td colspan="5" class="pl-mut" style="padding:10px">ยังไม่มีพนักงานบริษัท — ติ๊ก "พนักงานบริษัท" ในโปรไฟล์ก่อน</td></tr>'}</table></div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px dashed var(--border2)"><b>💼 ค่านายหน้าเริ่มต้น</b><input class="form-input" type="number" min="0" max="100" step="any" style="width:80px;padding:5px 8px" value="${SPcomm}" onchange="NDP.spComm(+this.value)"><span>% ของ Budget</span><span class="pl-mut">— คนดูแลที่หางานเข้าบริษัท (ติ๊กในหน้าโปรเจกต์ · แก้ % ต่องานได้)</span></div>
    <div class="pl-mut" style="margin-top:8px">🗓️ ตั้ง "เงินเดือน" + เดือนเริ่ม (เช่น ม.ค.) ไว้ล่วงหน้าได้ — ก่อนถึงเดือนนั้นระบบยังนับเป็นฟรีแลนซ์ต่องาน</div>
   </div></div>`; }
function pickCodeDialog(title, cb){ const sys=codesInSystem();
  safe(()=>_tagOverlayShow(title, `<div class="pl-l">เลือกรหัสลูกค้าในระบบ หรือพิมพ์รหัสใหม่</div>
    <input class="form-input" id="pl-newcode" list="pl-codes" placeholder="เช่น M, G, H" style="text-transform:uppercase">
    <datalist id="pl-codes">${Object.entries(sys).map(([k,n])=>`<option value="${esc(k)}">${esc(k)} · ${esc(n)}${PRICE[k]?' (มีแล้ว)':''}</option>`).join('')}</datalist>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-green" style="flex:1" id="pl-newcode-ok">ตกลง</button><button class="btn btn-outline" onclick="document.getElementById('tag-overlay')?.remove()">ยกเลิก</button></div>`, 420));
  setTimeout(()=>{ const i=$('pl-newcode'), b=$('pl-newcode-ok'); if(i) i.focus(); if(b) b.onclick=()=>{ const v=String(i.value||'').trim().toUpperCase(); if(!v){ say('ใส่รหัสก่อน','warn'); return; } document.getElementById('tag-overlay')?.remove(); cb(v); }; },50); }

/* ── ตัวสั่งงาน ── */
const NDP=window.NDP={
  pjToggle(){ pjOpen=!pjOpen; pjQ=''; render(); }, pjQ(v){ pjQ=v; render(); },
  proj(id){ pjOpen=false; pjQ=''; if(S&&id===S.id){ render(); return; } if(dirty && !confirm('มีการแก้ไขที่ยังไม่บันทึก — ทิ้งการแก้ไขแล้วเปลี่ยนงาน?')){ render(); return; } loadProject(id); render(); },
  set(k,v){ S[k]=v; S.t[k]=1; if(k==='mgrId'){ const ms=mgrStaff(v), w=(S.src.workers||[]).find(x=>x&&preOf(x)==='mgr'&&ms&&x.id===ms.id); S.mgrFee=w?(+w.amount||0):0; } if(k==='code') DR.tpl=''; if(k==='minutes'){ S.rolesT=true; ORDER.forEach(x=>S.roles[x].slots.forEach(s=>{ delete s.fix; })); } rr(); }, info(){ infoOpen=!infoOpen; render(); },
  ded(j,k,v){ S.dedT=true; if(k==='add') S.ded.push({label:'หักเพิ่ม',pct:2,on:true}); else if(k==='del') S.ded.splice(j,1); else S.ded[j][k]=v; rr(); },
  tog(k){ const r=S.roles[k];
    if(r.on && r.slots.some(s=>s.paid) && !confirm('หน้าที่นี้มีคนที่จ่ายเงินแล้ว — ปิดหน้าที่นี้จะเอาคนออกจากงานตอนบันทึก ยืนยัน?')) return;
    r.on=!r.on; if(r.on){ openA=ORDER.indexOf(k); if(pkRole!=='all') pkRole=k; NDP.std(k,null,true); } rt(); },   // ⛔ ไม่เติมวันเวลาให้เอง — ว่าง "—" ไว้ก่อน
  open(i){ openA=openA===i?-1:i; if(i>=0&&pkRole!=='all') pkRole=ORDER[i]; render(); },
  stt(k){ const r=S.roles[k], i=ST.findIndex(x=>x[0]===r.st); r.st=ST[(i+1)%ST.length][0]; rt(); },
  r(k,f,v){ S.roles[k][f]=v; if(['rate','unit','qty'].includes(f)) unfixRole(k); rt(); },
  s(k,j,f,v){ const s=S.roles[k].slots[j]; s[f]=v; if(f==='min'||f==='tier'){ delete s.fix; if(f==='tier') delete s.cu; } rt(); },
  tier(j,f,v){ const r=S.roles.dub; if(f==='add') r.tiers.push({rate:0,unit:'นาที',qty:0}); else if(f==='del') r.tiers.splice(j,1); else { r.tiers[j][f]=v; r.tiers[j].blank=false; r.slots.forEach(s=>{ if((s.tier||1)===j+1&&!s.cu) delete s.fix; }); } rt(); },
  rndAdd(k){ const r=S.roles[k]; r.rounds=r.rounds||[]; const n=r.rounds.length;
    r.rounds.push({label:n?'รอบ '+(n+2):'Final', date:'', time:''}); rt(); },
  // แก้แถวเดดไลน์: i=-1 = รอบหลัก · i>=0 = รอบถัดไป
  dlSet(k,i,f,v){ const r=S.roles[k]; if(i<0){ if(f==='label') r.endLabel=v; else if(f==='date'){ const old=r.end||''; r.end=v; chainNext(k,old,v); } else r.etime=v; } else { r.rounds[i][f==='label'?'label':f==='date'?'date':'time']=v; } rt(); },
  stepSet(k,i,v){ const r=S.roles[k]; r.step=r.step||{}; r.step[i]=Math.max(1,parseFloat(v)||1); },
  // ⏩ เลื่อนเวลาส่งทีละ … ชม. (ไม่ต้องเปิดปฏิทิน) · ยังไม่ได้ตั้งวัน = เริ่มจากวันเริ่ม/ตอนนี้
  setHrs(k,i,v){ const r=S.roles[k], h=parseFloat(v); if(!(h>=0)){ render(); return; }
    let base=new Date(rS(r)+'T'+(r.stime||'00:00')); if(isNaN(base)){ say('ตั้งวันเริ่มก่อน แล้วค่อยใส่จำนวนชั่วโมง','warn'); render(); return; }
    base.setMinutes(base.getMinutes()+Math.round(h*60)); const p2=x=>String(x).padStart(2,'0');
    const d=base.getFullYear()+'-'+p2(base.getMonth()+1)+'-'+p2(base.getDate()), t=p2(base.getHours())+':'+p2(base.getMinutes());
    if(i<0){ r.end=d; r.etime=t; } else { r.rounds[i].date=d; r.rounds[i].time=t; } rt(); },
  shift(k,i,dir){ const r=S.roles[k], n=1, x=i<0?{d:r.end,t:r.etime}:{d:r.rounds[i].date,t:r.rounds[i].time};
    let base=new Date((x.d||r.start||S.start||new Date().toISOString().slice(0,10))+'T'+(x.t||(x.d?'00:00':'09:00'))); if(isNaN(base)) base=new Date();
    base.setMinutes(base.getMinutes()+Math.round(dir*n*60)); const p2=v=>String(v).padStart(2,'0');
    const d=base.getFullYear()+'-'+p2(base.getMonth()+1)+'-'+p2(base.getDate()), t=p2(base.getHours())+':'+p2(base.getMinutes());
    if(i<0){ r.end=d; r.etime=t; } else { r.rounds[i].date=d; r.rounds[i].time=t; } rt(); },
  same(k,v){ const r=S.roles[k]; r.sameAs=v||''; if(v) syncSame(); rt(); },
  rowLink(k,i,v){ const r=S.roles[k], lnk=v?{k:v.split('|')[0], i:+v.split('|')[1]}:null;
    if(lnk && lnk.k===k){ render(); return; }
    if(i<0) r.endLink=lnk; else if(r.rounds[i]){ if(lnk) r.rounds[i].link=lnk; else delete r.rounds[i].link; }
    syncSame(); rt(); },
  overview(){ safe(()=>_tagOverlayShow('👁️ ภาพรวมงาน '+esc(drCode()), overviewHTML(), 1100)); },
  ovGo(to){ document.getElementById('tag-overlay')?.remove(); if(to.startsWith('role:')) NDP.goRole(to.slice(5)); else { if(to==='info'&&!infoOpen){ infoOpen=true; render(); } setTimeout(()=>goTo(to),30); } },
  go(id){ if(id==='info'&&!infoOpen){ infoOpen=true; render(); } setTimeout(()=>goTo(id),30); },
  goRole(k){ const i=ORDER.indexOf(k); if(openA!==i){ openA=i; if(pkRole!=='all') pkRole=k; render(); } setTimeout(()=>{ const el=document.querySelector('#nd-plan-body .pl-acc.open'); if(el) el.scrollIntoView({behavior:'smooth',block:'start'}); },30); },
  openProj(){ if(dirty && !confirm('มีการแก้ไขที่ยังไม่บันทึก — เปิดหน้าโปรเจกต์ก่อน (สิ่งที่แก้ค้างไว้ในหน้านี้ยังอยู่)?')) return; safe(()=>openEditProject(S.id)); },
  draft(){ saveDraftNow(); }, openDraft(){ if(dirty && !confirm('แทนที่สิ่งที่แก้ค้างไว้ด้วยแบบร่าง?')) return; openDraft(); },
  dropDraft(){ if(!confirm('ทิ้งแบบร่างของงานนี้?')) return; dropDraft(S.id).then(render); },
  rnd(k,i,f,v){ S.roles[k].rounds[i][f]=v; rt(); },
  rndDel(k,i){ const x=S.roles[k].rounds[i]; if(x&&x.date&&!confirm('ลบเดดไลน์ "'+(x.label||'รอบนี้')+'"?')) return; S.roles[k].rounds.splice(i,1); rt(); },
  unCu(k,j){ const s=S.roles[k].slots[j]; if(!confirm('ให้ '+s.n+' ใช้เรทของหน้าที่แทนเรทเฉพาะตัว?')) return; delete s.cu; delete s.fix; rt(); },
  unFix(k,j){ const r=S.roles[k], s=r.slots[j]; if(!confirm('คิดยอดของ '+s.n+' ใหม่ตามสูตร: '+B(s.fix)+' → '+B(calc(r,s))+' ?')) return; delete s.fix; rt(); },
  // ↺ ใช้ราคามาตรฐานของรหัสนี้ · silent = ตอนเพิ่งเปิดหน้าที่ ใส่ให้เฉพาะช่องที่ยังเป็น 0
  std(k,j,silent){ const st=STD(); if(!st) return; const r=S.roles[k];
    if(k==='dub'){ (st.dub||[]).forEach((t,i)=>{ if(j!=null&&i!==j) return; const cur=r.tiers[i]; if(silent&&cur&&+cur.rate) return; if(!cur) r.tiers.push({rate:+t.rate||0,unit:t.unit||'นาที',qty:0}); else { cur.rate=+t.rate||0; cur.unit=t.unit||cur.unit; } }); }
    else if(st[k]){ if(silent&&+r.rate) return; r.rate=+st[k].rate||0; if(k!=='adp') r.unit=st[k].unit||r.unit; }
    if(k==='dub') r.tiers.forEach(t=>{ t.blank=false; });
    if(!silent){ unfixRole(k); rt(); } },
  cnt(k,d){ const r=S.roles[k]; if(d>0) r.slots.push(k==='adp'?{n:'',ep:'',min:0}:k==='dub'?{n:'',tier:r.tiers.length}:{n:''});
    else if(r.slots.length>1){ const i=r.slots.map(s=>!s.id).lastIndexOf(true); if(i<0 && !confirm('ทุกช่องมีคนแล้ว — เอาคนสุดท้ายออก?')) return; r.slots.splice(i>=0?i:r.slots.length-1,1); } rt(); },
  rm(k,j){ const r=S.roles[k], s=r.slots[j]; if(s.paid && !confirm(s.n+' จ่ายเงินแล้วในงานนี้ — เอาออก?')) return; r.slots.splice(j,1); if(!r.slots.length) r.slots.push(k==='adp'?{n:'',ep:'',min:0}:k==='dub'?{n:'',tier:1}:{n:''}); rt(); },
  dd(k,j){ dd=(dd&&dd.k===k&&dd.j===j)?null:{k,j}; ddQ=''; render(); }, ddq(v){ ddQ=v; clearTimeout(pkQT); pkQT=setTimeout(()=>{ const box=$('pl-ddlist'); if(!box||!dd){ render(); return; } const t=document.createElement('div'); t.innerHTML=nameBtn(dd.k,dd.j); const nb=t.querySelector('#pl-ddlist'); if(nb) box.innerHTML=nb.innerHTML; else render(); },100); },
  pick(k,j,id){ const r=S.roles[k], s=r.slots[j]; if(id&&r.slots.some((x,i)=>i!==j&&x.id===id)){ say(nickOf(id)+' อยู่ในหน้าที่นี้แล้ว','warn'); return; }
    if(s.id!==id){ s.slot=undefined; s.paid=false; delete s.fix; delete s.cu; } s.id=id||undefined; s.n=id?nickOf(id):''; dd=null; rt(); },
  pk(k){ pkRole=k; render(); }, pkAll(v){ pkMode=v?'all':'free'; render(); }, pkMode(v){ pkMode=v||'free'; render(); }, pkQ(v){ pkQ=v; clearTimeout(pkQT); pkQT=setTimeout(pkQuick,120); },
  fromQ(id,kk){ const k=kk||pkRole; if(k==='all') return; const r=S.roles[k], n=nickOf(id); if(r.slots.some(s=>s.id===id)) return; if(!r.on) NDP.tog(k);
    const e=r.slots.find(s=>!s.id); if(e){ e.n=n; e.id=id; } else r.slots.push(k==='adp'?{n,id,ep:'',min:0}:k==='dub'?{n,id,tier:r.tiers.length}:{n,id}); openA=ORDER.indexOf(k); rt(); },
  async save(){ await save(); },
  async saveSend(){ if(!await save(true)) return;
    S.src=fresh();
    if(!S.src.discordChannelId){ say('💾 บันทึกแล้ว — งานนี้ยังไม่มีห้อง Discord สร้างห้องด้านล่างเพื่อส่งบรีฟให้ทีม','info'); $('pl-dccat')?.scrollIntoView({behavior:'smooth',block:'center'}); return; }
    syncRoom(); const ids=Object.keys(DC.room), add=ids.filter(id=>DC.room[id]==='add').length, rm=ids.filter(id=>DC.room[id]==='rm').length;
    const cur=posts().find(x=>x.id===edPost), posted=cur&&cur.msgIds&&cur.msgIds.length;
    if(!confirm('💾 บันทึกแล้ว — ส่งให้ทีมต่อ:\n• อัปเดตสิทธิ์ห้อง (ดึงเข้า '+add+' · เอาออก '+rm+')\n• '+(posted?'อัปเดตโพสต์ "'+(cur.title||'')+'"':'โพสต์ข้อความในกล่องลงห้อง')+'\n\nยืนยัน?')){ render(); return; }
    await NDP.dcSync(); await NDP.send(posted?'update':'new', true); },
  // 💬 Discord
  dc(id){ const s=DC.room[id];
    if(s==='rm'){ DC.room[id]='in'; DC.keep[id]=1; }
    else if(s==='in'){ DC.room[id]='rm'; DC.keep[id]=0; } render(); },
  dcCat(v){ DC.cat=v; }, dcPriv(v){ DC.priv=v; },
  async dcSync(){ const p=fresh(); if(!p||!p.discordChannelId) return;
    syncRoom(); const ms=mgrStaff(p.managerId), add=[], rm=[], skip=[];
    Object.entries(DC.room).forEach(([id,st])=>{ const s=staff(id); if(st==='in') return; if(!s||!s.discordId){ if(st==='add') skip.push(s?(s.nickname||s.name):id); else delete DC.room[id]; return; } (st==='add'?add:rm).push(s); });
    busy(true); let fail=0;
    try{
      for(const s of add){ const r=await dcAllow(s, p, false); fail+=r.fail; if(!r.fail) DC.room[s.id]='in'; }
      for(const s of rm){ let f2=0; for(const [ch] of dcTargets(p)){ if(!ch) continue; try{ await callProjBot({action:'discordRemoveMember', channelId:ch, userId:s.discordId}); }catch(e){ fail++; f2++; } } if(!f2){ delete DC.room[s.id]; delete DC.keep[s.id]; } }
      if(ms&&ms.discordId) await dcAllow(ms, p, true);
      const members=Object.keys(DC.room).filter(id=>DC.room[id]==='in'||DC.room[id]==='rm');
      await saveProjectMerge(S.id, f=>{ f.discordRoomMembers=members; });
      S.src=fresh();
      audit('project.discord', p.name, 'อัปเดตสิทธิ์ห้อง: เข้า '+add.length+' ออก '+rm.length);
      say('👥 อัปเดตสิทธิ์ห้องแล้ว · เข้า '+add.length+' · ออก '+rm.length+(fail?' · พลาด '+fail:'')+(skip.length?' · ยังไม่ผูกดิส: '+skip.join(', '):''), fail||skip.length?'warn':'success');
    }catch(e){ say('อัปเดตสิทธิ์ไม่สำเร็จ: '+e.message,'error'); }
    finally{ busy(false); render(); } },
  async dcRO(){ const p=fresh(); if(!p.discordChannelId) return; const ms=mgrStaff(p.managerId);
    if(!confirm('ตั้งห้อง #'+(p.discordChannelName||'project')+' ให้ทีมอ่านอย่างเดียว?\nพิมพ์ได้เฉพาะแอดมินเซิร์ฟเวอร์ · เมเนเจอร์'+(ms?' ('+(ms.nickname||ms.name)+')':'')+' · บอท')) return;
    busy(true); try{ await callProjBot({action:'discordMakeReadOnly', channelId:p.discordChannelId, keepUserIds:(ms&&ms.discordId)?[ms.discordId]:[]});
      await saveProjectMerge(S.id, f=>{ f.discordReadOnly=true; }); S.src=fresh(); say('🔒 ตั้งห้องให้ทีมอ่านอย่างเดียวแล้ว','success'); }
    catch(e){ say(/ไม่รู้จักคำสั่ง/.test(e.message)?'บอทยังเป็นเวอร์ชันเก่า — Deploy worker.js ล่าสุดก่อน':'ไม่สำเร็จ: '+e.message,'error'); } finally{ busy(false); render(); } },
  async dcCreate(){ const cat=String(DC.cat!=null?DC.cat:($('pl-dccat')||{}).value||'').trim(); if(!cat){ say('ตั้งชื่อหมวดหมู่ก่อน','error'); return; }
    if(!planIds().length && !confirm('ยังไม่มีคนในแผน — สร้างห้องเปล่าไว้ก่อน?')) return;
    const txt=fromDisp(($('pl-ed')||{}).value||edText);
    if(dirty && !await save(true)) return;
    const priv=DC.priv!==false; busy(true);
    try{
      const c1=await callProjBot({action:'discordCreateChannel', categoryName:cat, channelName:'📁│project', readOnly:true, ...(priv?{private:true}:{})});
      let c2=null; try{ c2=await callProjBot({action:'discordCreateChannel', categoryName:cat, channelName:'🎙│พูดคุย', ...(priv?{private:true}:{})}); }catch(e){ say('⚠️ ห้องพูดคุยสร้างไม่สำเร็จ: '+e.message,'warn'); }
      await saveProjectMerge(S.id, f=>{ f.discordCategoryName=cat; f.discordCategoryId=c1.categoryId||''; f.discordChannelId=c1.channelId; f.discordChannelName=c1.channelName||'📁│project'; f.discordPrivate=priv; f.discordReadOnly=true; if(c2) f.discordTalkId=c2.channelId; f.discordRoomMembers=[]; });
      S.src=fresh(); DC.room={}; DC.keep={}; planIds().forEach(id=>DC.room[id]='add');
      audit('project.discord', cat, 'สร้างหมวด+ห้องโปรเจกต์จากหน้าวางแผนงาน');
      say('🏗️ สร้างห้องแล้ว — กำลังดึงทีมและโพสต์บรีฟ…','success');
      busy(false); await NDP.dcSync();
      if(String(txt||'').trim()){ busy(true); try{ await postText(txt,'new'); }finally{ busy(false); } }
    }catch(e){ say(/ไม่รู้จักคำสั่ง/.test(e.message)?'Worker ของบอทยังเป็นเวอร์ชันเก่า — Deploy worker.js ล่าสุดก่อน':'สร้างห้องไม่สำเร็จ: '+e.message,'error'); }
    finally{ busy(false); S.src=fresh(); render(); } },
  dcLink(){ if(dirty){ say('บันทึกแผนก่อน แล้วค่อยผูกห้อง','warn'); return; } safe(()=>prLinkExisting(S.id)); },
  post(id){ const cur=($('pl-ed')||{}).value; if(cur!=null && !edFromTpl && fromDisp(cur)!==edDefault() && !confirm('ทิ้งข้อความที่แก้ในกล่อง?')){ render(); return; } edPost=id; edText=null; render(); },
  tpl(id){ if(!id) return; const cur=($('pl-ed')||{}).value||''; if(cur.trim() && !edFromTpl && fromDisp(cur)!==edDefault() && !confirm('แทนที่ข้อความในกล่องด้วยเทมเพลตนี้?')){ render(); return; } tplSel=id; edText=tplFill(tpls().find(t=>t.id===id)); edFromTpl=true; render(); },

  // ⚙️ จัดการเทมเพลตโพสต์ (แอดมิน): ＋ ใหม่ · ✏️ แก้ชื่อ+ข้อความ · 🗑️ ลบ
  tplMgr(){ if(!isAdm()) return; const L=tpls();
    safe(()=>_tagOverlayShow('⚙️ จัดการเทมเพลตโพสต์', `<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><span class="pl-mut" style="flex:1">✏️ แก้ชื่อและข้อความโพสต์ · 🗑️ ลบ — ทุกคนเห็นชุดเดียวกัน</span><button class="btn btn-blue btn-sm" onclick="NDP.tplEdit('')">＋ เทมเพลตใหม่</button></div>
      <div style="max-height:440px;overflow:auto">${L.map(t=>{ const n=slotCount(t.text||''), lo=leftovers(t.text||'').length;
        return `<div style="display:flex;align-items:center;gap:6px;padding:7px 4px;border-top:1px solid var(--border2)">
        <span style="flex:1;min-width:0;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">📋 <b>${esc(t.name||'ไม่มีชื่อ')}</b>${t.id===tplSel?' <small class="pl-mut">(ใช้อยู่)</small>':''}</span>
        ${lo?`<span class="pl-tag t-p" title="ยังมีวันที่/ราคา/แท็กตายตัวค้าง — กด ✏️ แก้ แล้ว 🪄 แปลงอัตโนมัติ">⚠️ ข้อมูลค้าง ${lo} จุด</span>`:''}${n?`<span class="pl-tag t-y">✓ เติมอัตโนมัติ ${n} ช่อง</span>`:'<span class="pl-tag" style="color:var(--text2)">ข้อความล้วน</span>'}
        <button class="btn btn-outline btn-sm" title="แก้ชื่อ + ข้อความโพสต์" onclick="NDP.tplEdit('${esc(t.id)}')">✏️ แก้</button>
        <button class="btn btn-outline btn-sm" style="color:var(--red);border-color:rgba(255,64,64,.35)" title="ลบ" onclick="NDP.tplDel('${esc(t.id)}')">🗑️</button></div>`; }).join('')||'<div class="pl-mut" style="padding:12px">ยังไม่มีเทมเพลต</div>'}</div>
      <div style="display:flex;margin-top:10px"><button class="btn btn-outline" style="flex:1" onclick="document.getElementById('tag-overlay')?.remove()">ปิด</button></div>`, 640)); },
  async tplRen(id){ const L=tpls(), t=L.find(x=>x.id===id); if(!t) return; const nm=prompt('ชื่อเทมเพลตใหม่:', t.name||''); if(nm==null||!nm.trim()) return;
    if(L.some(x=>x.id!==id&&String(x.name||'').trim()===nm.trim()) && !confirm('มีเทมเพลตชื่อ "'+nm.trim()+'" อยู่แล้ว — ใช้ชื่อซ้ำ?')) return;
    t.name=nm.trim(); await savePostTpls(L); say('✏️ เปลี่ยนชื่อแล้ว','success'); NDP.tplMgr(); render(); },
  async tplDel(id){ const L=tpls(), t=L.find(x=>x.id===id); if(!t) return;
    if(!confirm('ลบเทมเพลต "'+(t.name||'')+'"?\n(โพสต์ที่โพสต์ไปแล้วไม่ถูกลบ)')) return;
    await savePostTpls(L.filter(x=>x.id!==id)); if(tplSel===id){ tplSel=''; edFromTpl=false; } say('🗑️ ลบเทมเพลตแล้ว','info'); NDP.tplMgr(); render(); },
  // ✏️ แก้/สร้างเทมเพลต — แถบช่องเติม (กดแทรก/แทนที่ข้อความที่เลือก) · 🪄 แปลงอัตโนมัติ · รายการข้อมูลที่ยังค้าง
  tplEdit(id){ const L=tpls(), t=id?L.find(x=>x.id===id):{id:'', name:'', text:''}; if(!t) return;
    const role=window._plSlotRole||'เกลา';
    const pal=SLOTS.map(([h,c,arr])=>`<div class="pl-mut" style="margin:8px 0 3px">${h}${c==='m'||c==='d'||c==='l'?` <select class="form-input form-select" style="width:auto;padding:1px 6px;font-size:11.5px;display:inline-block" onchange="window._plSlotRole=this.value;NDP.tplEditKeep('${esc(t.id)}')">${ORDER.map(k=>`<option${RK[k]===role?' selected':''}>${RK[k]}</option>`).join('')}</select>`:''}</div>`
      +arr.map(x=>{ const v=x.replace('@',role); return `<span class="pl-chip k-${c}" title="กดเพื่อแทรก {${esc(v)}}" onmousedown="event.preventDefault();NDP.slotIns('${esc(v)}')">${esc(v)}</span>`; }).join('')).join('');
    const lo=leftovers(t.text||'');
    safe(()=>_tagOverlayShow((id?'✏️ แก้เทมเพลต "'+esc(t.name||'')+'"':'＋ เทมเพลตใหม่'), `<div style="display:grid;grid-template-columns:200px minmax(0,1fr);gap:12px">
      <div style="max-height:470px;overflow:auto"><div class="pl-mut">🧩 ช่องเติม — กดเพื่อแทรกที่เคอร์เซอร์ (เลือกข้อความแล้วกด = แทนที่)</div>${pal}</div>
      <div><input id="pl-tename" class="form-input" value="${esc(t.name||'')}" placeholder="ชื่อเทมเพลต เช่น หนังแนวตั้ง M" style="margin-bottom:8px">
       <textarea id="pl-tetext" class="form-input" style="min-height:330px;font-size:12.5px;line-height:1.6;font-family:Kanit,sans-serif" oninput="NDP.loRefresh()">${esc(toDisp(t.text||''))}</textarea>
       <div id="pl-telo" style="margin-top:6px"></div>
       <div class="pl-mut" style="margin-top:6px;line-height:1.6">🪄 <b>แปลงอัตโนมัติ</b> อ่านตามหัวข้อ (เกลา · พากย์ · Sub · มิกซ์ · QC) — ไม่ต้องรู้ว่าเทมเพลตมาจากงานไหน · ข้อมูลของงานที่เปิดอยู่ (<b>${esc(drCode())}</b>) ในข้อความก็เปลี่ยนเป็นช่องให้ด้วย</div>
       <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn btn-green" style="flex:1" id="pl-tesave">💾 บันทึก</button><button class="btn btn-blue" id="pl-teauto">🪄 แปลงอัตโนมัติ</button><button class="btn btn-outline" id="pl-tepv">👀 ดูผลกับงาน ${esc(drCode())}</button><button class="btn btn-outline" onclick="NDP.tplMgr()">← กลับ</button></div>
       <div id="pl-tepvbox" class="pl-mut" style="display:none;white-space:pre-wrap;margin-top:8px;max-height:220px;overflow:auto;border:1px dashed var(--border2);border-radius:10px;padding:8px 10px;color:var(--text)"></div></div></div>`, 980));
    setTimeout(()=>{ NDP.loRefresh();
      const au=$('pl-teauto'); if(au) au.onclick=()=>{ const ta=$('pl-tetext'); const before=slotCount(ta.value); ta.value=toDisp(toTemplate(fromDisp(ta.value))); NDP.loRefresh(); say('🪄 แปลงแล้ว — ช่องเติม '+before+' → '+slotCount(ta.value)+' ช่อง (ตรวจก่อนกดบันทึก)','success'); };
      const pv=$('pl-tepv'); if(pv) pv.onclick=()=>{ const bx=$('pl-tepvbox'); bx.style.display=''; bx.textContent=toDisp(fillPlan(fromDisp($('pl-tetext').value))); };
      const b=$('pl-tesave'); if(b) b.onclick=async()=>{ const nm=String(($('pl-tename')||{}).value||'').trim(), tx=fromDisp(String(($('pl-tetext')||{}).value||''));
      if(!tx.trim()){ say('ข้อความว่าง','warn'); return; } if(!nm){ say('ตั้งชื่อเทมเพลตก่อน','warn'); $('pl-tename')?.focus(); return; }
      const L2=tpls(); let t2=id?L2.find(x=>x.id===id):null;
      if(!t2){ t2={id:'tpl_'+Date.now().toString(36), name:nm, text:tx}; L2.push(t2); } else { if(L2.some(x=>x.id!==id&&String(x.name||'').trim()===nm) && !confirm('มีเทมเพลตชื่อ "'+nm+'" อยู่แล้ว — ใช้ชื่อซ้ำ?')) return; t2.name=nm; t2.text=tx; }
      await savePostTpls(L2); say('💾 บันทึกเทมเพลตแล้ว','success'); if(tplSel===t2.id&&edFromTpl) edText=null; NDP.tplMgr(); render(); }; },60); },
  tplEditKeep(id){ const nm=($('pl-tename')||{}).value, tx=($('pl-tetext')||{}).value; NDP.tplEdit(id); setTimeout(()=>{ if($('pl-tename')) $('pl-tename').value=nm||''; if($('pl-tetext')) $('pl-tetext').value=tx||''; NDP.loRefresh(); },80); },
  slotIns(v){ const ta=$('pl-tetext'); if(!ta) return; const s0=ta.selectionStart??ta.value.length, e0=ta.selectionEnd??s0, ins='{'+v+'}';
    ta.value=ta.value.slice(0,s0)+ins+ta.value.slice(e0); ta.focus(); ta.setSelectionRange(s0+ins.length,s0+ins.length); NDP.loRefresh(); },
  loRefresh(){ const box=$('pl-telo'), ta=$('pl-tetext'); if(!box||!ta) return; const lo=leftovers(fromDisp(ta.value));
    box.innerHTML=lo.length?`<span class="pl-mut">⚠️ ยังค้าง ${lo.length} จุด — กดเพื่อเลือก แล้วกดช่องเติมทางซ้ายเพื่อแทนที่:</span> `+lo.map((x,i)=>`<span class="pl-chip k-x" title="${esc(x.k)}" onmousedown="event.preventDefault();NDP.loPick(${i})">${esc(toDisp(x.v).slice(0,40))}</span>`).join(''):'<span class="pl-ok" style="font-size:12px">✓ ไม่มีข้อมูลค้าง</span>';
    window._plLo=lo; },
  loPick(i){ const ta=$('pl-tetext'), x=(window._plLo||[])[i]; if(!ta||!x) return; const v=toDisp(x.v), at=ta.value.indexOf(v); if(at<0) return; ta.focus(); ta.setSelectionRange(at,at+v.length); },
  // 💾 บันทึกเทมเพลต: แปลงข้อมูลของงานนี้ในข้อความ → ช่องเติมอัตโนมัติ แล้วให้ตรวจก่อนบันทึก
  saveTpl(){ const raw=fromDisp(String(($('pl-ed')||{}).value||'').trim()); if(!raw){ say('กล่องข้อความว่าง','warn'); return; }
    const conv=safe(()=>toTemplate(raw), raw), n=slotCount(conv), list=tpls(), cur=list.find(t=>t.id===tplSel);
    const help=SLOTS.map(([h,,arr])=>'<b>'+h+'</b>: '+arr.map(x=>'{'+x.replace('@','เกลา')+'}').join(' ')).join('<br>')+'<br>หน้าที่: '+ORDER.map(k=>RK[k]).join(' · ');
    safe(()=>_tagOverlayShow('💾 บันทึกเป็นเทมเพลต', `<div class="pl-mut" style="line-height:1.7;margin-bottom:8px">ระบบอ่านข้อความแล้วแปลงข้อมูลของงาน <b style="color:var(--accent2)">${esc(drCode())}</b> เป็นช่องเติมอัตโนมัติ <b>${n}</b> ช่อง (ตัวใน { }) — ครั้งหน้าเลือกเทมเพลตนี้ ระบบจะเติมจากงานที่เปิดอยู่ให้เอง · ตรวจ/แก้ได้ก่อนบันทึก</div>
      <textarea id="pl-tplconv" class="form-input" style="min-height:320px;font-size:12.5px;line-height:1.6;font-family:Kanit,sans-serif">${esc(toDisp(conv))}</textarea>
      <details style="margin-top:6px"><summary class="pl-mut" style="cursor:pointer">📖 ช่องที่ใช้ได้</summary><div class="pl-mut" style="line-height:1.9;margin-top:4px">${help}</div></details>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center"><input id="pl-tplname" class="form-input" style="flex:1;min-width:180px" placeholder="ชื่อเทมเพลตใหม่ เช่น หนังแนวตั้ง M">
        <button class="btn btn-green" id="pl-tplnew">📄 บันทึกเป็นเทมเพลตใหม่</button>${cur&&isAdm()?`<button class="btn btn-outline" id="pl-tplover">💾 บันทึกทับ "${esc(cur.name)}"</button>`:''}
        <button class="btn btn-outline" onclick="document.getElementById('tag-overlay')?.remove()">ยกเลิก</button></div>`, 760));
    setTimeout(()=>{ const ta=$('pl-tplconv'), done=async()=>{ document.getElementById('tag-overlay')?.remove(); await savePostTpls(list); edFromTpl=true; edText=null; say('💾 บันทึกเทมเพลตแล้ว — เลือกใช้กับงานอื่นได้ ระบบเติมข้อมูลให้เอง','success'); render(); };
      const nb=$('pl-tplnew'), ob=$('pl-tplover');
      if(nb) nb.onclick=async()=>{ const nm=String(($('pl-tplname')||{}).value||'').trim(); if(!nm){ say('ตั้งชื่อเทมเพลตก่อน','warn'); $('pl-tplname')?.focus(); return; }
        const id='tpl_'+Date.now().toString(36); list.push({id,name:nm,text:fromDisp(ta.value)}); tplSel=id; await done(); };
      if(ob) ob.onclick=async()=>{ if(!confirm('บันทึกทับเทมเพลต "'+cur.name+'"?')) return; cur.text=fromDisp(ta.value); await done(); }; },60); },
  // ⌨️ พิมพ์เวลาได้เลย: 2359 · 23.59 · 23:59 · 9 · 930 → 23:59 / 09:00 / 09:30 · ผิด = คืนค่าเดิม
  tm(el,set){ const v=safe(()=>_tmNorm(el.value),null);
    if(v===null){ say('เวลาไม่ถูกต้อง — พิมพ์เช่น 2359 หรือ 23:59','error'); el.value=el.defaultValue; return; }
    el.value=v; set(v); },
  ed(ta){ edText=ta.value; edGrow(ta); edFromTpl=false; const pos=ta.selectionStart, m=ta.value.slice(0,pos).match(/@([^\s@<>]{0,20})$/);
    if(m){ AT={start:pos-m[0].length, end:pos, list:atList(m[1]), i:0}; atRender(ta); } else NDP.atClose(); },
  edKey(e){ if(!AT||!AT.list.length) return; if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); AT.i=(AT.i+(e.key==='ArrowDown'?1:-1)+AT.list.length)%AT.list.length; atRender(e.target); } else if(e.key==='Enter'||e.key==='Tab'){ e.preventDefault(); NDP.atPick(AT.i); } else if(e.key==='Escape') NDP.atClose(); },
  atPick(i){ const ta=$('pl-ed'); if(!ta||!AT) return; const s=AT.list[i]; if(!s) return; const tag='@'+(s.nickname||s.name)+' ';
    ta.value=ta.value.slice(0,AT.start)+tag+ta.value.slice(AT.end); const p=AT.start+tag.length; edText=ta.value; edFromTpl=false; NDP.atClose(); ta.focus(); ta.setSelectionRange(p,p); },
  atClose(){ AT=null; document.getElementById('pl-at')?.remove(); },
  async send(mode, noConfirm){ const txt=fromDisp(($('pl-ed')||{}).value||edText);
    if(dirty && !await save(true)) return;
    if(!noConfirm && mode==='new' && !confirm('โพสต์ข้อความนี้ลงห้อง #'+(S.src.discordChannelName||'project')+' เป็นข้อความใหม่?')) return;
    busy(true); try{ await postText(txt, mode); S.src=fresh(); }
    catch(e){ say(String(e.message||'').includes('ไม่พบห้อง')?'⚠️ ห้องนี้ถูกลบไปแล้วใน Discord — กด "🔗 ผูกห้องที่มีอยู่แล้ว" หรือสร้างห้องใหม่':'โพสต์ไม่สำเร็จ: '+e.message,'error'); }
    finally{ busy(false); render(); } },
  // 📂 Drive
  drRoot(id){ if(!id){ DR.cur=''; DR.path=[]; render(); return; } const x=id==='root'?{id:'root',name:'ไดรฟ์ของฉัน'}:drParents().find(p=>p.id===id); if(!x) return; DR.path=[{id:x.id,name:x.name}]; DR.cur=x.id; drList(x.id); },
  drIn(i){ const f=(DR.folders||[])[i]; if(!f) return; DR.path.push({id:f.id,name:f.name}); DR.cur=f.id; drList(f.id); },
  drUp(i){ DR.path=DR.path.slice(0,i+1); DR.cur=DR.path[i].id; drList(DR.cur); },
  // 🔗 วางลิงก์โฟลเดอร์ → เปิดโฟลเดอร์นั้นเป็นที่วาง (สร้างงานไว้ข้างใน หรือใช้เป็นโฟลเดอร์งานเลยก็ได้)
  async drPaste(v){ const raw=String(v||'').trim(); if(!raw) return; const m=raw.match(/folders\/([-\w]{20,})/)||raw.match(/[?&]id=([-\w]{20,})/)||raw.match(/^([-\w]{25,})$/);
    if(!m){ say('ลิงก์นี้ไม่ใช่โฟลเดอร์ Google Drive — คัดลอกลิงก์จากแถบที่อยู่ตอนเปิดโฟลเดอร์ (…/drive/folders/…)','warn'); return; }
    const id=m[1]; let name='📎 โฟลเดอร์จากลิงก์';
    try{ const r=await callDrive({action:'info', id}); if(r&&r.name) name=r.name; }catch(e){ /* สคริปต์รุ่นเก่ายังไม่มี info — ใช้ชื่อกลางไปก่อน */ }
    DR.path=[{id,name}]; DR.cur=id; const i=document.getElementById('pl-drlink'); if(i) i.value=''; drList(id); },
  async drNew(){ const nm=prompt('ชื่อโฟลเดอร์ใหม่ (สร้างใน "'+((DR.path[DR.path.length-1]||{}).name||'')+'"):'); if(!nm||!nm.trim()) return;
    busy(true); try{ const d=await callDrive({action:'create', parentId:DR.cur, name:nm.trim()}); DR.path.push({id:d.id,name:d.name||nm.trim()}); DR.cur=d.id; say('📁 สร้างโฟลเดอร์แล้ว','success'); busy(false); drList(d.id); }
    catch(e){ say('สร้างไม่ได้: '+e.message,'error'); } finally{ busy(false); } },
  async drLink(){ const x=DR.path[DR.path.length-1]; if(!x||x.id==='root') return; if(!confirm('ใช้โฟลเดอร์ "'+x.name+'" เป็นโฟลเดอร์งานของโปรเจกต์นี้?')) return;
    const link='https://drive.google.com/drive/folders/'+x.id;
    await saveProjectMerge(S.id, f=>{ f.driveFolderId=x.id; f.driveFolderLink=link; f.driveFolderName=x.name; if(!f.downloadLink) f.downloadLink=link; });
    S.src=fresh(); if(!S.link) S.link=S.src.downloadLink||''; say('🔗 ผูกโฟลเดอร์แล้ว','success');
    if(planIds().length && confirm('เพิ่มสิทธิ์ให้คนในแผนเลยไหม? (เงียบ ๆ ไม่แจ้งเตือน)')){ busy(true); try{ await drShare(x.id); S.src=fresh(); }finally{ busy(false); } } render(); },
  drTpl(v){ DR.tpl=v; DR.editText=null; render(); }, drName(v){ DR.name=v; render(); },
  drEdit(){ DR.edit=!DR.edit; DR.editText=null; render(); }, drEditTxt(v){ DR.editText=v; },
  async drSaveTpl(mode){ const txt=String(DR.editText!=null?DR.editText:drTplText()).split('\n').map(l=>l.replace(/\s+$/,'')).filter(l=>l.trim()).join('\n');
    const c=drCfg(), key=drTplKey();
    if(mode==='over'){ if(!confirm('บันทึกทับ "'+((drTplOptions().find(o=>o[0]===key)||[])[1]||'')+'"?')) return; if(key.startsWith('code:')){ c.tplByCode=c.tplByCode||{}; c.tplByCode[key.slice(5)]=txt; } else c.tpl=txt; }
    else { const code=PCODE(); if(!code){ say('งานนี้ยังไม่มีรหัสงาน','warn'); return; } c.tplByCode=c.tplByCode||{}; if(c.tplByCode[code]!=null && !confirm('มีเทมเพลตรหัส '+code+' อยู่แล้ว — บันทึกทับ?')) return; c.tplByCode[code]=txt; DR.tpl='code:'+code; }
    await saveDriveCfg(c); DR.edit=false; DR.editText=null; say('💾 บันทึกเทมเพลตโฟลเดอร์แล้ว','success'); render(); },
  async drCreate(){ const parent=DR.cur; if(!parent||parent==='root'){ say('เลือกที่วางก่อน','warn'); return; }
    const name=drFolderName(); if(!name){ say('ตั้งชื่อโฟลเดอร์ก่อน','error'); return; }
    const items=drItems();
    if(!confirm('สร้างโฟลเดอร์ "'+name+'" ใน "'+(DR.path[DR.path.length-1]||{}).name+'" + โฟลเดอร์ย่อย '+items.length+' โฟลเดอร์?')) return;
    const step=t=>{ DR.creating=t; render(); };
    let shareMsg='';
    try{ step('⏳ 1/3 สร้างโฟลเดอร์งาน…'); const root=await callDrive({action:'create', parentId:parent, name});
      if(items.length){ step('⏳ 2/3 สร้างโฟลเดอร์ย่อย '+items.length+' โฟลเดอร์…'); await callDrive({action:'tree', parentId:root.id, items}); }
      await saveProjectMerge(S.id, f=>{ f.driveFolderId=root.id; f.driveFolderLink=root.link||''; f.driveFolderName=root.name||name; if(!f.downloadLink) f.downloadLink=root.link||''; });
      S.src=fresh(); if(!S.link) S.link=S.src.downloadLink||'';
      audit('project.drive', S.name, 'สร้างโฟลเดอร์งานจากหน้าวางแผนงาน ('+items.length+' โฟลเดอร์)');
      if(planIds().length){ step('⏳ 3/3 เพิ่มสิทธิ์ให้ทีม…'); shareMsg=await drShare(root.id, true)||''; S.src=fresh(); }
      DR.done={ok:true, name:root.name||name, link:root.link||('https://drive.google.com/drive/folders/'+root.id), n:items.length, share:shareMsg, where:(DR.path[DR.path.length-1]||{}).name||''};
      say('✅ สร้างโฟลเดอร์ "'+name+'" เสร็จแล้ว','success');
    }catch(e){ DR.done={ok:false, err:String(e.message||e)}; say('สร้างไม่สำเร็จ: '+e.message,'error'); }
    finally{ DR.creating=''; render(); ANCHOR=''; setTimeout(()=>{ const b=document.getElementById('pl-drdone'); if(b) b.scrollIntoView({block:'center'}); },60); } },
  async drScript(){ const p=fresh(), tid=drCfg().scriptTplId; if(!p.driveFolderId){ say('สร้าง/ผูกโฟลเดอร์งานก่อน','warn'); return; } if(!tid){ say('ยังไม่ได้ตั้งไฟล์บทต้นฉบับ — ตั้งได้ที่ 🔧 ตั้งค่า Drive','warn'); return; }
    let name='Script/CV_'+drCode(); if(p.scriptLink){ const nm=prompt('ชื่อไฟล์บทใหม่:', name+' (2)'); if(!nm||!nm.trim()) return; name=nm.trim(); }
    busy(true); try{ const d=await callDrive({action:'copy', fileId:tid, destId:p.driveFolderId, name});
      if(!p.scriptLink) await saveProjectMerge(S.id, f=>{ f.scriptLink=d.link||''; f.scriptName=d.name||name; });
      S.src=fresh(); audit('project.drive', S.name, 'สร้างไฟล์บท '+name); say('📄 สร้างไฟล์บท '+name+' แล้ว','success'); if(d.link) window.open(d.link,'_blank'); }
    catch(e){ say('สร้างไฟล์บทไม่ได้: '+e.message,'error'); } finally{ busy(false); render(); } },
  async drInside(){ const id=S.src.driveFolderId; DR.cur=id; busy(true); try{ const d=await callDrive({action:'list', parentId:id}); DR.folders=d.folders||[]; }catch(e){ say('โหลดไม่ได้: '+e.message,'error'); } finally{ busy(false); render(); } },
  drDoneClose(){ DR.done=null; render(); },
  async drUnlink(){ if(!confirm('เลิกผูกโฟลเดอร์นี้กับโปรเจกต์? (โฟลเดอร์ในไดรฟ์ไม่ถูกลบ)')) return;
    await saveProjectMerge(S.id, f=>{ delete f.driveFolderId; delete f.driveFolderLink; delete f.driveFolderName; }); S.src=fresh(); DR=DR0(); render(); },
  async drShare(){ busy(true); try{ await drShare(S.src.driveFolderId); S.src=fresh(); }finally{ busy(false); render(); } },
  // 💲 เทมเพลตราคา
  pc(k){ if(pcNew && !confirm('ทิ้งเทมเพลตใหม่ที่ยังไม่บันทึก?')){ priceRender(); return; } pcSel=k; pcNew=false; WK=null; priceRender(); },
  pcAdd(k){ if(!k) return; const go=c=>{ if(PRICE[c]){ say('รหัส '+c+' มีเทมเพลตอยู่แล้ว — เปิดให้แก้','info'); pcSel=c; pcNew=false; WK=null; priceRender(); return; }
      WK=JSON.parse(JSON.stringify(WK||blankTpl())); WK.name=codesInSystem()[c]||''; pcSel=c; pcNew=true; priceRender(); };
    if(k==='__type') pickCodeDialog('＋ เทมเพลตราคารหัสใหม่', go); else go(k); },
  pr(k,f,v){ WK[k][f]=v; priceRender(); },
  async sp(id,f,v){ if(!isAdm()) return; SP[id]={payType:'project', baseSalary:0, allowance:0, allowanceLabel:'', ...(SP[id]||{}), [f]:v, updatedAt:new Date().toISOString(), by:safe(()=>currentUser.email,'')};
    await safe(()=>savePayrollProfiles(SP)); say('💾 บันทึกค่าตอบแทนแล้ว','success'); priceRender(); },
  async spComm(v){ if(!isAdm()||!(v>=0&&v<=100)) return; SPcomm=v; await safe(()=>fbSaveKeyed('comm_cfg',{pct:v})); say('💾 ค่านายหน้าเริ่มต้น '+v+'%','success'); }, prd(j,f,v){ const d=WK.dub; if(f==='add') d.push({rate:0,unit:'นาที'}); else if(f==='del') d.splice(j,1); else d[j][f]=v; priceRender(); },
  async pcSave(mode){ if(!isAdm()||!WK) return;
    const write=async c=>{ PRICE[c]=JSON.parse(JSON.stringify(WK)); PRICE[c].name=codesInSystem()[c]||PRICE[c].name||''; await fbSaveKeyed('pricetpl', PRICE); pcSel=c; pcNew=false; WK=null; audit('price.tpl', c, 'บันทึกเทมเพลตราคา'); say('💾 บันทึกเทมเพลตราคา '+c+' แล้ว','success'); priceRender(); };
    if(mode==='over'){ if(!pcNew && !confirm('บันทึกทับเทมเพลต '+pcSel+'?')) return; await write(pcSel); }
    else pickCodeDialog('📄 บันทึกเป็นเทมเพลตใหม่', async c=>{ if(PRICE[c] && !confirm('มีเทมเพลตรหัส '+c+' อยู่แล้ว — บันทึกทับ?')) return; await write(c); }); },
  async pcDel(){ if(!confirm('ลบเทมเพลตราคา '+pcSel+'?')) return; delete PRICE[pcSel]; await fbSaveKeyed('pricetpl', PRICE); audit('price.tpl', pcSel, 'ลบเทมเพลตราคา'); pcSel=''; WK=null; priceRender(); },
};
document.addEventListener('click',()=>{ if(dd||pjOpen){ dd=null; pjOpen=false; render(); } });

/* ── ข้อมูลเปลี่ยนจากเครื่องอื่น → วาดใหม่ (เฉพาะตอนไม่ได้แก้ค้างอยู่) ── */
setInterval(()=>{ const pg=$('page-nd-plan'); if(!S||!pg||pg.classList.contains('hidden')||dirty||saving||dd||pjOpen) return;
  const ae=document.activeElement; if(ae&&pg.contains(ae)&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return;
  const p=(safe(()=>getProjects(),[])||[]).find(x=>x.id===S.id); if(!p||p.updatedAt===S.src.updatedAt) return;
  const keep={openA, infoOpen, edPost, tplSel, DR, edText}; loadProject(S.id); ({openA, infoOpen, edPost, tplSel, DR, edText}=keep); render(); }, 4000);

/* ── สร้างหน้า ── */
function mk(id,title,sub,bodyId,onShow){ if($('page-'+id)) return; const d=document.createElement('div'); d.id='page-'+id; d.className='page hidden';
  d.innerHTML=`<div class="page-header"><div><div class="page-title">${title}</div><div class="page-subtitle">${sub}</div></div></div><div id="${bodyId}"></div>`;
  document.querySelector('.main-content')?.appendChild(d);
  new MutationObserver(()=>{ if(!d.classList.contains('hidden')) onShow(); }).observe(d,{attributes:true,attributeFilter:['class']}); }
// เปิดหน้าวางแผนงานพร้อมเลือกโปรเจกต์ (ใช้จากปุ่มในหน้าอื่น)
window.openPlanFor=function(id){ if(id){ if(dirty&&S&&S.id!==id&&!confirm('มีการแก้ไขที่ยังไม่บันทึก — ทิ้งแล้วเปิดงานนี้?')) return; if(!S||S.id!==id) loadProject(id); window._ndPlanPending=true; } safe(()=>nav('nd-plan')); };
function init(){ if(!document.querySelector('.main-content')) return;
  const st=document.createElement('style'); st.textContent=CSS; document.head.appendChild(st);
  mk('nd-plan','🗓️ วางแผนงาน','เวลา · คน · ราคา · ไฟล์ · ห้อง Discord ของโปรเจกต์ในหน้าเดียว','nd-plan-body',async()=>{ if(!window._ndPlanPending && !dirty) S=null; window._ndPlanPending=false; render(); await loadPrice(); render(); pullQueue(false); });
  mk('nd-price','💲 เทมเพลตราคา','ราคามาตรฐานต่อรหัสลูกค้า — หน้าวางแผนงานดึงไปใช้เป็นราคาเริ่มต้น','nd-price-body',async()=>{ await loadPrice(); WK=null; pcNew=false; priceRender(); });
  window.addEventListener('beforeunload',e=>{ if(dirty){ e.preventDefault(); e.returnValue=''; } });
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>setTimeout(init,300)); else setTimeout(init,300);
})();
