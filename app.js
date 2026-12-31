import {store,keep} from './storage.js';

const $=i=>document.getElementById(i),M=$('m'),COL=['months','snaps','plans','settings'];
const S={months:{},snaps:{},plans:{},settings:{}},live={},open=new Set,dirty=new Set,busy=new Set,timers={};
let db,dl,view='month',mon='',snap='',late=false,failed='',restore=null,note='';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const uid=()=>Math.random().toString(36).slice(2,9);
const r2=x=>Math.round(x*100)/100,f=x=>r2(x||0).toLocaleString('ko-KR');
const num=s=>{const m=String(s).replace(/[,\s₩원만]/g,'').match(/[+-]?(\d+\.?\d*|\.\d+)/g);return m?r2(m.reduce((a,b)=>a+ +b,0)):null};
const sum=a=>r2((a||[]).reduce((s,x)=>s+(+x.amt||0),0));
const today=()=>{const d=new Date;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const next=k=>{let[y,m]=k.split('-').map(Number);if(++m>12){m=1;y++}return y+'-'+String(m).padStart(2,'0')};
const kn=k=>{const[y,m]=k.split('-');return`${y}년 ${+m}월`},keys=c=>Object.keys(S[c]).sort();
const clone=x=>JSON.parse(JSON.stringify(x)),LISTS={months:['items','saves','ledger'],snaps:['items'],plans:['rows']};
const norm=(c,d)=>{d=clone(d);for(const k of LISTS[c]||[])d[k]=(d[k]||[]).map((x,i)=>({...x,id:x.id||'x'+i}));return d};
const plans=()=>keys('plans').sort((a,b)=>(S.plans[a].order||0)-(S.plans[b].order||0));
const calc=d=>{const fix=sum(d.items),sv=sum(d.saves),pay=+d.salary||0;return{pay,fix,sv,avail:r2(pay-fix),left:r2(pay-fix-sv)}};
const ls=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch{return null}};

/* ---------- saving ---------- */
function status(){$('st').textContent=failed||(dirty.size||busy.size?'저장 중…':late?'서버에 연결하지 못했어요':COL.every(c=>live[c])?'저장됨':'불러오는 중…')}
function save(c,id,wait=600){const p=c+'/'+id;dirty.add(p);clearTimeout(timers[p]);timers[p]=setTimeout(()=>push(p),wait);status()}
async function push(p){
  if(busy.has(p)||!dirty.has(p))return;
  clearTimeout(timers[p]);const[c,id]=p.split('/'),d=S[c][id];busy.add(p);dirty.delete(p);status();let ok=true;
  try{d?await db.doc(p).set(clone(d)):await db.doc(p).delete();failed=''}
  catch(e){ok=false;dirty.add(p);failed='저장 실패: 다시 시도하는 중';timers[p]=setTimeout(()=>push(p),e?.code==='quota_exceeded'?60000:5000)}
  busy.delete(p);if(ok&&dirty.has(p))push(p);status()}
const flush=()=>dirty.forEach(push);
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>document.hidden&&flush());

/* ---------- views ---------- */
const at=(x,k,l)=>`data-f="${k}" aria-label="${l}" value="${esc(x[k])}"`;
function row(c,x,extra=''){
  const key=c+x.id,o=open.has(key),plan=c==='plans',led=extra==='ledger',sub=plan?[x.date,x.total&&'누적 '+x.total,x.memo]:[led&&{in:'받을 돈',out:'줄 돈',later:'다음 달에 받을 돈'}[x.dir||'in'],x.orig&&f(x.orig)+'원',x.memo];
  const s=sub.filter(Boolean).join(' · ');
  return`<li class="row ${x.done?'x':''}" data-i="${esc(x.id)}"><label class="ck"><input type="checkbox" data-f="done" aria-label="완료" ${x.done?'checked':''}></label>
  <input ${at(x,'name','항목 이름')} placeholder="항목 이름"><input class="n" ${plan?'':'inputmode="decimal" data-n'} ${at(x,'amt','금액')} placeholder="${plan?'금액':'0'}">
  <button data-a="more" aria-label="자세히" aria-expanded="${o}">${o?'−':'⋯'}</button>
  ${o?`<div class="more">${plan?`<label>날짜<input ${at(x,'date','날짜')}></label><label>누적<input ${at(x,'total','누적')}></label>`:led?`<label>구분<select data-f="dir">${[['in','받을 돈'],['out','줄 돈'],['later','다음 달에 받을 돈']].map(([v,t])=>`<option value="${v}" ${v===(x.dir||'in')?'selected':''}>${t}</option>`).join('')}</select></label>`:`<label>원래 금액(원)<input inputmode="decimal" data-n ${at(x,'orig','원래 금액')}></label>`}<label>비고<input ${at(x,'memo','비고')} placeholder="할부는 1/5처럼"></label><div><button data-a="up">위로</button><button data-a="down">아래로</button><button data-a="del">삭제</button></div></div>`:s?`<div class="sub">${esc(s)}</div>`:''}</li>`}
const list=(c,id,k,a,cls='')=>`<div class="${cls}" data-c="${c}" data-d="${esc(id)}" data-k="${k}"><ul>${a.map(x=>row(c,x,k)).join('')}</ul><button class="add" data-a="add">+ 항목 추가</button></div>`;
const cnt=a=>`${a.filter(x=>x.done).length}/${a.length} 완료`;

const BOWL=`<svg viewBox="40 8 310 222" aria-hidden="true"><ellipse cx="195" cy="221" rx="108" ry="8" fill="#e6d094"/><path d="M78 112C74 72 104 52 130 50C142 24 178 14 202 24C232 10 266 30 270 54C300 58 318 82 312 112Z" fill="#fffdf8"/><path d="M232 22C258 26 268 42 270 54C300 58 318 82 312 112H258C276 84 262 46 232 22Z" fill="#f1e9d8"/><g fill="none" stroke="#e4dac4" stroke-width="4" stroke-linecap="round"><path d="M126 78l10-5M168 52l10 4M206 74l11-3M240 60l8 6M152 94l11 2M274 88l10-4"/></g><path d="M56 106H334C334 166 292 214 244 218H146C98 214 56 166 56 106Z" fill="#bb5f4f"/><path d="M270 106H334C334 166 292 214 244 218H206C250 196 274 154 270 106Z" fill="#a55143"/><rect x="50" y="100" width="290" height="14" rx="7" fill="#d08472"/></svg>`;
const bowl=label=>`<div class="bowl">${BOWL}<div>${label}<strong id="rice"></strong></div></div>`;
const page=(hero,body,rice)=>`<div class="hero">${hero}</div><div class="sheet">${rice?`<button class="grip" data-a="fold" aria-expanded="${!M.classList.contains('fold')}">${M.classList.contains('fold')?'밥그릇 펼치기':'밥그릇 접기'}</button>`:'<div style="height:24px"></div>'}${due()}${body}</div>`;
const pager=(act,ks,k,label,last)=>{const i=ks.indexOf(k),b=(id,t,l)=>`<button data-a="${act}" data-id="${esc(id||'')}" aria-label="${l}" ${id?'':'disabled'}>${t}</button>`;return`<div class="pager">${b(ks[i-1],'‹','이전')}<span>${esc(label)}</span>${ks[i+1]||!last?b(ks[i+1],'›','다음'):last}</div>`};
const due=()=>{const a=age();return view!=='backup'&&keys('months').length&&(a===null||a>=every())?`<div id="due"><span>${a===null?'엑셀 백업을 아직 받지 않았어요.':`백업한 지 ${a}일 지났어요.`}</span><button data-a="tobackup">백업하러 가기</button></div>`:''};
function vMonth(){
  const ks=keys('months');if(!ks.length)return page(`<h1>첫 달을 만들어 볼까요?</h1>${BOWL}`,`<p>월급과 고정비를 적으면 저축할 수 있는 돈을 계산해요.</p><div class="act"><button class="pri" data-a="newmonth">${kn(today().slice(0,7))} 만들기</button><button data-a="tobackup">백업 파일 불러오기</button></div>`);
  if(!S.months[mon])mon=S.months[today().slice(0,7)]?today().slice(0,7):ks.at(-1);
  const d=S.months[mon],nx=next(ks.at(-1));
  return page(`${pager('mon',ks,mon,kn(mon),`<button data-a="newmonth">+ ${+nx.slice(5)}월</button>`)}<h1 id="big"></h1>${bowl('다 넣고 남는 돈')}`,`<div class="key" data-c="months" data-d="${esc(mon)}"><div><span>월급</span><input data-f="salary" data-n inputmode="decimal" aria-label="월급" value="${esc(d.salary)}"></div><div><span>나갈 돈</span><strong id="k1"></strong></div><div class="b"><span>저축</span><strong id="k2"></strong></div><div><span>남는 돈</span><strong id="k3"></strong></div></div>
  <div class="cols"><section><div class="hd"><h2>나갈 돈</h2><span id="c1"></span></div>${list('months',mon,'items',d.items)}</section>
  <div><section><div class="hd"><h2>저축</h2><span id="c2"></span></div>${list('months',mon,'saves',d.saves,'sv')}</section>
  <section><div class="hd"><h2>주고받을 돈 (원)</h2><span id="c3"></span></div>${list('months',mon,'ledger',d.ledger)}</section>
  <section data-c="months" data-d="${esc(mon)}"><div class="hd"><h2>메모</h2></div><textarea data-f="note" aria-label="메모" placeholder="이 달에 기억할 것">${esc(d.note)}</textarea></section></div></div>
  <section class="sec"><div class="hd"><h2>월별 흐름</h2><span>나갈 돈 · 저축 · 저축 가능액</span></div><div class="flow" id="flow"></div></section>
  <div class="act"><button data-a="copy">엑셀에 붙여넣게 복사</button><button data-a="deldoc" data-c="months" data-d="${esc(mon)}">${esc(kn(mon))} 삭제</button></div><p class="mut" style="margin-top:14px">단위는 만원이에요. 금액 칸에 12+3.5처럼 적으면 더해 줘요.</p>`,1)}
// 이월: 금액이 적힌 가장 최근의 이전 기록에서, 비어 있는 것만 채움
const before=id=>keys('snaps').filter(k=>k<id&&S.snaps[k].items.some(x=>x.amt!=null)).at(-1);
function missing(id){const p=S.snaps[before(id)],d=S.snaps[id];return p&&d?p.items.filter(x=>x.amt!=null&&!d.items.some(y=>y.name===x.name&&y.amt!=null)):[]}
function vAssets(){
  const ks=keys('snaps');if(!S.snaps[snap])snap=ks.at(-1)||'';const d=S.snaps[snap];
  const form=`<div class="act"><label class="fld">기준 달<input type="month" id="newsnap" placeholder="2027-01" value="${today().slice(0,7)}"></label><button class="pri" data-a="newsnap">자산 기록 추가</button>${d?`<button data-a="deldoc" data-c="snaps" data-d="${esc(snap)}">${esc(kn(snap))} 기록 삭제</button>`:''}</div>`;
  if(!d)return page(`<h1>자산 기록이 아직 없어요</h1>${BOWL}`,`<p>지금 통장 잔액을 적어 두면 달마다 얼마나 늘었는지 보여요.</p>${form}`);
  return page(`${pager('snap',ks,snap,kn(snap),`<button data-a="nextsnap">+ ${+next(ks.at(-1)).slice(5)}월</button>`)}<h1 id="big"></h1>${bowl('전체 자산')}`,`<p class="mut" id="dl" style="text-align:center;margin:auto"></p>${missing(snap).length?`<div class="act" style="justify-content:center"><button class="${d.items.some(x=>x.amt!=null)?'':'pri'}" data-a="carry">${esc(kn(before(snap)))} 금액 이월하기</button></div>`:''}<div class="cols"><section><div class="hd"><h2>통장별 금액 (만원)</h2><span>이전 기록과 차이</span></div><div class="asset" data-c="snaps" data-d="${esc(snap)}" data-k="items"><ul>${d.items.map(x=>`<li class="row" data-i="${esc(x.id)}"><input ${at(x,'name','이름')} placeholder="통장 이름"><input class="n" data-n inputmode="decimal" ${at(x,'amt','금액')} placeholder="0"><small></small><button data-a="del" aria-label="삭제">×</button><div class="g"><i class="t"></i></div></li>`).join('')}</ul><button class="add" data-a="add">+ 항목 추가</button></div></section>
  <div><section><div class="hd"><h2>전체 자산 흐름</h2></div><div class="flow" id="flow"></div></section><section data-c="snaps" data-d="${esc(snap)}"><div class="hd"><h2>메모</h2></div><textarea data-f="note" aria-label="메모">${esc(d.note)}</textarea></section></div></div>${form}`,1)}
function vPlans(){return page(`<h1>저축계획</h1><p style="margin:4px auto">끝난 단계는 체크하면 색이 칠해져요.</p>`,`<div class="plans">${plans().map(id=>{const d=S.plans[id];return`<section><div class="hd" data-c="plans" data-d="${esc(id)}"><input data-f="title" aria-label="계획 이름" value="${esc(d.title)}"><span>${cnt(d.rows)}</span></div>${list('plans',id,'rows',d.rows,'sv')}<div data-c="plans" data-d="${esc(id)}" style="margin-top:6px"><textarea data-f="note" aria-label="메모" placeholder="메모" style="min-height:52px">${esc(d.note)}</textarea></div><div class="act"><button data-a="deldoc" data-c="plans" data-d="${esc(id)}">계획 삭제</button></div></section>`}).join('')}</div><div class="act"><button class="pri" data-a="newplan">+ 계획 추가</button></div>`)}
const age=()=>{const l=S.settings.main?.lastBackup;return l?Math.round((new Date(today())-new Date(l))/864e5):null};
const every=()=>+(S.settings.main?.every||30);
function vBackup(){const a=age();return page(`<h1>${a===null?'아직 백업하지 않았어요':a===0?'오늘 백업했어요':`마지막 백업은 ${a}일 전이에요`}</h1>`,`<p>기록은 지금 쓰는 이 브라우저에만 있어요. 방문 기록이나 사이트 데이터를 지우면 함께 사라지니 엑셀 백업을 꼭 받아 두세요.</p>
  <div class="cols" style="margin-top:24px"><section><div class="hd"><h2>엑셀로 내려받기</h2></div><p>달마다 시트 하나씩, 자산과 저축계획까지 담아요. 완료한 항목은 진한 배경색으로 칠해요.</p><div class="act"><button class="pri" data-a="xlsx">엑셀 백업 받기</button><label class="fld">백업 알림<select id="every" data-every>${[[7,'매주'],[14,'2주마다'],[30,'매달'],[90,'3달마다']].map(([v,t])=>`<option value="${v}" ${v===every()?'selected':''}>${t}</option>`).join('')}</select></label></div><p class="mut" id="msg">${esc(note)}</p></section>
  <section><div class="hd"><h2>백업에서 되돌리기</h2></div><p>이 앱에서 받은 파일로 되살려요. 내려받은 엑셀에서 직접 고친 내용은 반영되지 않아요.</p><div class="act"><label class="file" for="file">백업 파일 고르기</label><input type="file" id="file" accept=".xlsx" style="position:absolute;opacity:0;width:1px;min-height:1px"></div>
  ${restore?`<p><b>${esc(restore.date)} 백업</b>에 기록 ${Object.keys(restore.docs).length}개가 있어요. 같은 달과 계획은 백업 내용으로 덮어쓰고, 백업에 없는 기록은 그대로 둬요.</p><div class="act"><button class="pri" data-a="dorestore">덮어쓰고 되돌리기</button><button data-a="norestore">취소</button></div>`:''}</section></div>`)}

/* numbers that change while typing, without touching the fields */
function paint(){
  const q=(i,t)=>$(i)&&($(i).textContent=t);
  if(view==='month'&&S.months[mon]){const d=S.months[mon],c=calc(d);
    q('big',c.left<0?`${+mon.slice(5)}월은 ${f(-c.left)}만원 모자라요`:`${+mon.slice(5)}월엔 ${f(c.avail)}만원 저축할 수 있어요`);
    q('k1',f(c.fix));q('k2',f(c.sv));q('k3',f(c.left));q('rice',f(c.left)+'만원');
    q('c1',cnt(d.items));q('c2',cnt(d.saves));
    const g=v=>sum(d.ledger.filter(x=>(x.dir||'in')===v)),n=r2(g('in')-g('out'));q('c3',n<0?`정산하면 ${f(-n)}원 줄 돈`:`정산하면 ${f(n)}원 받을 돈`);
    const ks=keys('months').slice(-12),mx=Math.max(1,...ks.map(k=>{const c=calc(S.months[k]);return Math.max(c.pay,c.fix+c.sv)}));
    $('flow').innerHTML=ks.map(k=>{const c=calc(S.months[k]);return`<button data-a="mon" data-id="${esc(k)}"><span>${esc(k.replace('-','.'))}</span><span class="tr"><i class="t" style="width:${c.fix/mx*100}%"></i><i class="c" style="width:${c.sv/mx*100}%"></i></span><b>${f(c.avail)}</b></button>`}).join('')}
  if(view==='assets'&&S.snaps[snap]){const ks=keys('snaps'),d=S.snaps[snap],t=sum(d.items),p=S.snaps[ks[ks.indexOf(snap)-1]],dep=sum(d.items.filter(x=>/보증금/.test(x.name)));
    q('rice',f(t)+'만원');const df=p&&r2(t-sum(p.items));q('big',!p?`${kn(snap)} 자산이에요`:df?`이전보다 ${f(Math.abs(df))}만원 ${df<0?'줄었어요':'늘었어요'}`:'이전 기록과 같아요');q('dl',[dep&&`보증금을 빼면 ${f(t-dep)}만원이에요.`].filter(Boolean).join(' '));
    const mx=Math.max(1,...d.items.map(x=>+x.amt||0));
    d.items.forEach(x=>{const e=M.querySelector(`.asset [data-i="${CSS.escape(x.id)}"]`);if(!e)return;const o=p?.items.find(y=>y.name===x.name),v=o&&r2((+x.amt||0)-(+o.amt||0));e.querySelector('small').textContent=p?o?(v>0?'+':'')+f(v):'새 항목':'';e.querySelector('.g i').style.width=Math.max(0,(+x.amt||0)/mx*100)+'%'});
    const T=Math.max(1,...ks.map(k=>sum(S.snaps[k].items)));
    $('flow').innerHTML=ks.map(k=>{const v=sum(S.snaps[k].items);return`<button data-a="snap" data-id="${esc(k)}"><span>${esc(k.replace('-','.'))}</span><span class="tr"><i class="t" style="width:${Math.max(0,v/T*100)}%"></i></span><b>${f(v)}</b></button>`}).join('')}
}
let stale=false;
function render(force){
  if(!COL.every(c=>live[c]!==undefined))return;
  if(!force&&M.contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!/checkbox|file/.test(document.activeElement.type)){stale=true;return}
  stale=false;const ready=COL.every(c=>live[c]);
  M.inert=!ready;
  M.innerHTML=({month:vMonth,assets:vAssets,plans:vPlans,backup:vBackup}[view])();
  document.querySelectorAll('nav button').forEach(b=>b.dataset.v===view?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  paint();status()}
function go(v){view=v;note='';restore=null;try{location.hash=v}catch{}render(true);scrollTo(0,0);if(v==='backup')lib().catch(()=>{})}

let tt;function toast(t,undo){const e=$('toast');e.textContent=t;e.hidden=false;if(undo){const b=document.createElement('button');b.textContent='되돌리기';b.onclick=()=>{undo();e.hidden=true;render(true)};e.append(b)}clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,8000)}

/* ---------- editing ---------- */
const ctx=e=>{const b=e.closest('[data-c]');if(!b)return{};const{c,d,k}=b.dataset,doc=S[c][d],i=e.closest('[data-i]')?.dataset.i;return{c,d,k,doc,i,x:i!==undefined?doc?.[k]?.find(y=>y.id===i):doc}};
function edit(e){const t=e.target,k=t.dataset.f;if(!k)return;const o=ctx(t);if(!o.x)return;
  const v=t.type==='checkbox'?t.checked:'n'in t.dataset?num(t.value):t.value;if(o.x[k]===v)return;o.x[k]=v;
  if(k==='orig'&&o.c==='months'&&v&&!o.x.amt)o.x.amt=Math.ceil(v/1000)/10;
  save(o.c,o.d,k==='done'?0:600);
  if(k==='done'){t.closest('.row').classList.toggle('x',v);if(o.c==='plans')t.closest('section').querySelector('.hd span').textContent=cnt(o.doc.rows)}paint()}
M.addEventListener('input',edit);
M.addEventListener('change',e=>{const t=e.target;if(t.dataset.f){edit(e);if('n'in t.dataset){const o=ctx(t);t.value=o.x?.[t.dataset.f]??'';if(t.dataset.f==='orig'){const a=t.closest('.row').querySelector('[data-f=amt]');a.value=o.x.amt??''}}}
  if('every'in t.dataset){S.settings.main={...S.settings.main,every:+t.value};save('settings','main',0)}
  if(t.id==='file'&&t.files[0])readBackup(t.files[0])});
M.addEventListener('focusout',()=>setTimeout(()=>stale&&render()));
M.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.target.tagName!=='INPUT'||!e.target.closest('.row'))return;const a=[...M.querySelectorAll(`.row input[data-f="${e.target.dataset.f}"]`)];a[a.indexOf(e.target)+1]?.focus()});

function newMonth(){
  const ks=keys('months'),p=S.months[ks.at(-1)],id=p?next(ks.at(-1)):today().slice(0,7);
  const step=s=>{const m=/(\d+)\/(\d+)/.exec(s||'');return m?+m[1]>=+m[2]?null:s.replace(m[0],+m[1]+1+'/'+m[2]):s};
  const roll=(a,led)=>a.flatMap(x=>{const memo=step(x.memo),name=step(x.name);if(memo===null||name===null||/마지막/.test(x.memo||''))return[];if(led&&x.done&&x.dir!=='later')return[];const inst=/\d+\/\d+/.test(memo||'');return[{...x,id:uid(),memo:memo||'',name:name||'',done:false,orig:inst||led?x.orig??null:null}]});
  S.months[id]=p?{salary:p.salary,items:roll(p.items),saves:roll(p.saves),ledger:roll(p.ledger,1),note:''}:{salary:null,items:[],saves:[],ledger:[],note:''};
  mon=id;save('months',id,0);keep();render(true);toast(p?`${kn(id)}을 만들었어요. 지난달 항목을 가져왔어요.`:`${kn(id)}을 만들었어요.`)}
const A={
  fold(){const y=M.classList.toggle('fold');ls('hatbanjang-fold',y?'1':'0');scrollTo(0,0);render(true);M.querySelector('.grip')?.focus({preventScroll:true})},
  more(o){const k=o.c+o.i;open.has(k)?open.delete(k):open.add(k);render(true)},
  add(o){const x={id:uid(),name:'',amt:o.c==='plans'?'':null,done:false};if(o.k==='ledger')x.dir='in';o.doc[o.k].push(x);save(o.c,o.d);render(true);M.querySelector(`[data-i="${x.id}"] [data-f=name]`)?.focus()},
  del(o){const a=o.doc[o.k],n=a.indexOf(o.x),x=o.x;a.splice(n,1);save(o.c,o.d,0);render(true);toast(`${x.name||'항목'} 삭제함`,()=>{const l=S[o.c][o.d]?.[o.k];if(l){l.splice(n,0,x);save(o.c,o.d,0)}})},
  up(o){move(o,-1)},down(o){move(o,1)},
  mon(_,b){mon=b.dataset.id;open.clear();render(true);scrollTo(0,0)},snap(_,b){snap=b.dataset.id;render(true)},
  newmonth:newMonth,tobackup(){go('backup')},
  newsnap(){const id=$('newsnap').value.trim();if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(id))return toast('기준 달을 2027-01처럼 적어 주세요.');addSnap(id)},
  nextsnap(){addSnap(next(keys('snaps').at(-1)))},
  carry(){const id=snap,old=clone(S.snaps[id]),from=before(id),a=S.snaps[id].items;for(const x of missing(id)){const y=a.find(y=>y.name===x.name);if(y)y.amt=x.amt;else a.push({...x,id:uid()})}S.snaps[id].items=a.filter(x=>x.name||x.amt!=null);save('snaps',id,0);render(true);toast(`${kn(from)} 금액을 가져왔어요`,()=>{S.snaps[id]=old;save('snaps',id,0)})},
  newplan(){const id=uid();S.plans[id]={title:'새 계획',order:Date.now(),rows:[],note:''};save('plans',id,0);render(true)},
  deldoc(_,b){const{c,d}=b.dataset,x=S[c][d];delete S[c][d];save(c,d,0);render(true);toast('삭제했어요',()=>{S[c][d]=x;if(c==='months')mon=d;if(c==='snaps')snap=d;save(c,d,0)})},
  xlsx:backup,copy:copyMonth,norestore(){restore=null;render(true)},
  dorestore(){for(const[p,d]of Object.entries(restore.docs)){const[c,id]=p.split('/');S[c][id]=norm(c,d);save(c,id,0)}if(!S.settings.main?.lastBackup){S.settings.main={...S.settings.main,lastBackup:restore.date};save('settings','main',0)}keep();note='백업 내용으로 되돌렸어요.';restore=null;render(true)}
};
async function copyMonth(){
  const d=S.months[mon],c=calc(d),L=(t,a)=>[[t,'금액','원래금액','비고','완료'],...a.map(x=>[x.name,x.amt,x.orig,x.memo,x.done?'완료':''])];
  const rows=[[kn(mon)],['월급',c.pay],[],...L('나갈 돈(만원)',d.items),['총 나갈 돈',c.fix],[],...L('저축(만원)',d.saves),['총 저축',c.sv],['저축 가능',c.avail],['남는 돈',c.left],[],['주고받을 돈(원)','금액','구분','비고','완료'],...d.ledger.map(x=>[x.name,x.amt,{in:'받을 돈',out:'줄 돈',later:'다음 달에 받을 돈'}[x.dir||'in'],x.memo,x.done?'완료':''])];
  // 5/5 같은 비고가 엑셀에서 날짜로 바뀌지 않게 ="5/5"로 넣음
  const cell=v=>{v=String(v??'').replace(/[\t\r\n]+/g,' ');return/^\d+\/\d+$/.test(v)||(/^[=+@-]/.test(v)&&isNaN(v))?`="${v.replace(/"/g,'""')}"`:v};
  try{await navigator.clipboard.writeText(rows.map(r=>r.map(cell).join('\t')).join('\n'));S.settings.main={...S.settings.main,lastBackup:today()};save('settings','main',0);render(true);toast('복사했어요. 엑셀이나 구글 시트에 붙여넣으세요.')}catch{toast('복사하지 못했어요. 백업 화면에서 엑셀로 받아 주세요.')}}
function addSnap(id){
  if(!S.snaps[id]){const l=before(id);S.snaps[id]={items:(S.snaps[l]?.items||[]).map(x=>({...x,id:uid()})),note:''};save('snaps',id,0);if(l)toast(`${kn(l)} 금액을 이월했어요. 바뀐 것만 고치세요.`)}
  snap=id;render(true)}
function move(o,s){const a=o.doc[o.k],n=a.indexOf(o.x),j=n+s;if(j<0||j>=a.length)return;[a[n],a[j]]=[a[j],a[n]];save(o.c,o.d);render(true)}
M.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](ctx(b),b)});
document.querySelector('nav').addEventListener('click',e=>{const v=e.target.dataset.v;if(v)go(v)});

/* ---------- excel ---------- */
let lp;const lib=()=>lp||(lp=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';s.integrity='sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz';s.crossOrigin='anonymous';s.onload=()=>ok(window.ExcelJS);s.onerror=()=>{lp=null;s.remove();no(Error('엑셀 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'))};document.head.append(s)}));
async function book(){
  const X=await lib(),w=new X.Workbook,fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:'FF'+c}});
  const head=r=>{r.font={bold:true};r.eachCell(c=>c.fill=fill('EAD1DC'))},mark=(r,x,col)=>{if(x.done)for(const n of[1,2]){r.getCell(n).fill=fill(col);r.getCell(n).font={color:{argb:'FFFFFFFF'},bold:true}}};
  for(const k of keys('months')){const d=S.months[k],c=calc(d),s=w.addWorksheet(k);s.columns=[18,14,14,20,10].map(width=>({width}));
    s.addRow(['월급',c.pay]);s.addRow([]);head(s.addRow(['나갈 돈','금액(만원)','원래금액(원)','비고','완료']));
    const sec=(a,col)=>{const b=s.rowCount+1;a.forEach(x=>mark(s.addRow([x.name,x.amt,x.orig??null,x.memo||'',x.done?'완료':'']),x,col));return a.length?`SUM(B${b}:B${s.rowCount})`:'0'};
    const F=(n,formula,result)=>{const r=s.addRow([n,{formula,result}]);r.font={bold:true};return'B'+r.number};
    const a=F('총 나갈 돈',sec(d.items,'38761D'),c.fix);s.addRow([]);head(s.addRow(['저축','금액(만원)','','비고','완료']));
    const b=F('총 저축',sec(d.saves,'BF9000'),c.sv);F('저축 가능',`B1-${a}`,c.avail);F('남는 돈',`B1-${a}-${b}`,c.left);
    s.addRow([]);head(s.addRow(['주고받을 돈','금액(원)','구분','비고','완료']));d.ledger.forEach(x=>mark(s.addRow([x.name,x.amt,{in:'받을 돈',out:'줄 돈',later:'다음 달에 받을 돈'}[x.dir||'in'],x.memo||'',x.done?'완료':'']),x,'38761D'));
    if(d.note){s.addRow([]);s.addRow(['메모',d.note])}}
  const s=w.addWorksheet('자산');s.columns=[18,14,30].map(width=>({width}));
  for(const k of keys('snaps')){const d=S.snaps[k];head(s.addRow([kn(k),'금액(만원)','비고']));const b=s.rowCount+1;d.items.forEach(x=>s.addRow([x.name,x.amt]));if(d.items.length)s.addRow(['총',{formula:`SUM(B${b}:B${s.rowCount})`,result:sum(d.items)},d.note||'']).font={bold:true};s.addRow([])}
  const p=w.addWorksheet('저축계획');p.columns=[24,18,14,18,24,10].map(width=>({width}));
  for(const id of plans()){const d=S.plans[id];head(p.addRow([d.title,'금액','날짜','누적','비고','완료']));d.rows.forEach(x=>mark(p.addRow([x.name,x.amt,x.date||'',x.total||'',x.memo||'',x.done?'완료':'']),x,'38761D'));if(d.note)p.addRow(['메모',d.note]);p.addRow([])}
  const docs={};for(const c of['months','snaps','plans'])for(const k of keys(c))docs[c+'/'+k]=S[c][k];
  const z=w.addWorksheet('_data',{state:'hidden'}),j=JSON.stringify({app:'gagyebu',v:1,date:today(),docs});for(let i=0;i<j.length;i+=30000)z.addRow(['#'+j.slice(i,i+30000)]);
  return w.xlsx.writeBuffer()}
async function parse(buf){const X=await lib(),w=new X.Workbook;await w.xlsx.load(buf);const z=w.getWorksheet('_data');if(!z)throw Error('이 앱에서 받은 백업 파일이 아니에요.');let j='';z.eachRow(r=>j+=String(r.getCell(1).value).slice(1));const o=JSON.parse(j);
  if(o.app!=='gagyebu'||!o.docs||!Object.entries(o.docs).every(([p,d])=>/^(months\/\d{4}-\d\d|snaps\/\d{4}-\d\d|plans\/[\w-]+)$/.test(p)&&d&&typeof d==='object'))throw Error('백업 파일 내용을 읽을 수 없어요.');return o}
async function backup(_,b){b.disabled=true;note='엑셀 파일을 만들고 있어요…';$('msg').textContent=note;
  try{const buf=await book();await dl.save({filename:`햇반장_백업_${today()}.xlsx`,data:new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})});S.settings.main={...S.settings.main,lastBackup:today()};save('settings','main',0);note='백업 파일을 저장했어요.'}
  catch(e){note=/cancel|declin|denied/i.test((e?.code||'')+(e?.message||''))?'내려받기를 취소했어요.':'백업하지 못했어요. '+(e?.message||'')}
  render(true)}
async function readBackup(file){try{restore=await parse(await file.arrayBuffer());note=''}catch(e){restore=null;toast(e instanceof SyntaxError?'백업 파일 내용을 읽을 수 없어요.':e.message||'파일을 열 수 없어요.')}render(true)}

/* ---------- start ---------- */
const H=()=>{const h=location.hash.slice(1);return['month','assets','plans','backup'].includes(h)?h:'month'};view=H();
addEventListener('hashchange',()=>{if(H()!==view)go(H())});
dl={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
function start(store){db=store;
  const t=setTimeout(()=>{late=true;status();if(!COL.every(c=>live[c]!==undefined))M.innerHTML='<h1>아직 연결하지 못했어요</h1><p>연결되면 자동으로 불러올게요.</p>'},10000);
  for(const c of COL)db.collection(c).onSnapshot(q=>{
    const ok=!q.metadata.fromCache;if(!ok&&q.empty&&!live[c])return;const was=live[c],seen=new Set;let ch=was===undefined||(ok&&!was);
    for(const s of q.docs){seen.add(s.id);const p=c+'/'+s.id;if(dirty.has(p)||busy.has(p))continue;const n=norm(c,s.data());if(JSON.stringify(n)!==JSON.stringify(S[c][s.id])){S[c][s.id]=n;ch=true}}
    for(const k of Object.keys(S[c]))if(!seen.has(k)&&!dirty.has(c+'/'+k)&&!busy.has(c+'/'+k)){delete S[c][k];ch=true}
    live[c]=was||ok;if(COL.every(c=>live[c])){clearTimeout(t);late=false}if(ch)render();status()
  },()=>{clearTimeout(t);M.inert=true;failed='연결이 끊겼어요. 페이지를 새로 열어 주세요.';status()});
}
if(ls('hatbanjang-fold')==='1')M.classList.add('fold');
start(store);
