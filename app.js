// Streak NO v8 – CSV-eksport av ukeshistorikk (8 uker) + alt fra v7
const KEY='streak:data:v8', GOAL_KEY='streak:goals:v3', SLIPS_KEY='streak:slips:v2', VIEW_KEY='streak:viewMonth:v2', TEAM_KEY='streak:team:v1';
const $=s=>document.querySelector(s);
const els={tabs:document.querySelectorAll('.tabs .tab'),views:{oversikt:$('#view-oversikt'),mål:$('#view-mål'),kalender:$('#view-kalender'),lag:$('#view-lag'),innstillinger:$('#view-innstillinger')},
  streakChip:$('#streakChip'),sName:$('#sName'),sinceLabel:$('#sinceLabel'),timer:$('#timer'),shareBtn:$('#shareBtn'),
  nextGoals:$('#nextGoals'),quickAddGoals:$('#quickAddGoals'),goals:$('#goals'),noGoals:$('#noGoals'),addGoal:$('#addGoal'),
  monthLabel:$('#monthLabel'),days:$('#days'),prevMonth:$('#prevMonth'),nextMonth:$('#nextMonth'),
  substance:$('#substance'),startAt:$('#startAt'),saveSetup:$('#saveSetup'),resetBtn:$('#resetBtn'),
  exportBtn:$('#exportBtn'),importBtn:$('#importBtn'),filePicker:$('#filePicker'),
  rulePerDay:$('#rulePerDay'),rulePerWeek:$('#rulePerWeek'),rulePerMonth:$('#rulePerMonth'),rulePerSlip:$('#rulePerSlip'),saveRules:$('#saveRules'),
  weekRange:$('#weekRange'),boardBody:$('#boardBody'),noMembers:$('#noMembers'),addMember:$('#addMember'),shareBoard:$('#shareBoard'),
  prevWeekRange:$('#prevWeekRange'),prevWinners:$('#prevWinners'),history8:$('#history8'),exportCsv:$('#exportCsv'),
  installBtn:$('#installBtn'),installBtnInline:$('#installBtnInline')
};

let deferredPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;els.installBtn.hidden=false;els.installBtnInline.hidden=false;});
function doInstall(){if(!deferredPrompt)return;els.installBtn.hidden=true;els.installBtnInline.hidden=true;deferredPrompt.prompt();deferredPrompt.userChoice.finally(()=>deferredPrompt=null);}
els.installBtn?.addEventListener('click',doInstall);els.installBtnInline?.addEventListener('click',doInstall);
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(console.error);}

const NOK=new Intl.NumberFormat('no-NO',{style:'currency',currency:'NOK',maximumFractionDigits:0});
const pad=n=>String(n).padStart(2,'0');
function addMonths(d,m){const dt=new Date(d),M=dt.getMonth()+m;dt.setMonth(M);if(dt.getMonth()!==((M%12+12)%12))dt.setDate(0);return dt;}
function fullMonthsBetween(from,to){let months=(to.getFullYear()-from.getFullYear())*12+(to.getMonth()-from.getMonth());const adj=to.getDate()<from.getDate()?1:0;return Math.max(0,months-adj);}
function diffComponents(from,to){let delta=Math.max(0,(to-from)/1000);const s=Math.floor(delta%60);delta=Math.floor(delta/60);const min=Math.floor(delta%60);delta=Math.floor(delta/60);const h=Math.floor(delta%24);const dTotal=Math.floor(delta/24);const w=Math.floor(dTotal/7);const d=dTotal%7;const m=fullMonthsBetween(from,to);return{months:m,weeks:w,days:d,hours:h,minutes:min,seconds:s,daysTotal:dTotal};}
function startOfWeek(d){const x=new Date(d);const day=(x.getDay()+6)%7;x.setHours(0,0,0,0);x.setDate(x.getDate()-day);return x;}
function endOfWeekFromStart(s){const e=new Date(s);e.setDate(e.getDate()+7);e.setMilliseconds(e.getMilliseconds()-1);return e;}
function weekLabel(s){const e=endOfWeekFromStart(s);return `${s.toLocaleDateString('no-NO')} – ${e.toLocaleDateString('no-NO')}`;}
function fmtLocal(d){const x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,16);}

let data=JSON.parse(localStorage.getItem(KEY)||'null')||{substance:'',startAt:new Date().toISOString(),dailyCost:0};
let goals=JSON.parse(localStorage.getItem(GOAL_KEY)||'[]');
let slips=new Set(JSON.parse(localStorage.getItem(SLIPS_KEY)||'[]'));
let viewMonth=JSON.parse(localStorage.getItem(VIEW_KEY)||'null')||(()=>{const d=new Date();return{y:d.getFullYear(),m:d.getMonth()};})();
let team=JSON.parse(localStorage.getItem(TEAM_KEY)||'null')||{rules:{perDay:1,perWeek:10,perMonth:30,perSlip:-5},members:[]};

// Tabs
els.tabs.forEach(t=>t.addEventListener('click',()=>{els.tabs.forEach(b=>b.setAttribute('aria-selected','false'));t.setAttribute('aria-selected','true');Object.values(els.views).forEach(v=>v.classList.remove('active'));els.views[t.dataset.view].classList.add('active');}));

// Inputs
els.substance.value=data.substance||''; els.startAt.value=fmtLocal(new Date(data.startAt));
els.rulePerDay.value=team.rules.perDay; els.rulePerWeek.value=team.rules.perWeek; els.rulePerMonth.value=team.rules.perMonth; els.rulePerSlip.value=team.rules.perSlip;

// Save setup
els.saveSetup.addEventListener('click',()=>{data.substance=els.substance.value.trim();data.startAt=new Date(els.startAt.value||new Date()).toISOString();localStorage.setItem(KEY,JSON.stringify(data));els.sName.textContent=data.substance||'…';renderAll();});
els.resetBtn.addEventListener('click',()=>{if(confirm('Nullstille starttid?')){data.startAt=new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(data));renderAll();}});

// Export/import
els.exportBtn?.addEventListener('click',()=>{const payload={data,goals,slips:[...slips],viewMonth,team};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='streak-data.json';a.click();URL.revokeObjectURL(url);});
els.importBtn?.addEventListener('click',()=>els.filePicker.click());
els.filePicker?.addEventListener('change',e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const o=JSON.parse(r.result);if(o.data)data=o.data;if(o.goals)goals=o.goals;if(o.slips)slips=new Set(o.slips);if(o.viewMonth)viewMonth=o.viewMonth;if(o.team)team=o.team;localStorage.setItem(KEY,JSON.stringify(data));localStorage.setItem(GOAL_KEY,JSON.stringify(goals));localStorage.setItem(SLIPS_KEY,JSON.stringify([...slips]));localStorage.setItem(VIEW_KEY,JSON.stringify(viewMonth));localStorage.setItem(TEAM_KEY,JSON.stringify(team));renderAll();alert('Import fullført');}catch{alert('Kunne ikke importere');}};r.readAsText(f);});

// Timer
function renderTimer(){els.timer.innerHTML='';const now=new Date(),start=new Date(data.startAt);const d=diffComponents(start,now);[['Måneder',d.months],['Uker',d.weeks],['Dager',d.days],['Timer',d.hours],['Min',d.minutes],['Sek',d.seconds]].forEach(([l,v])=>{const div=document.createElement('div');div.className='pill';div.innerHTML=`<div class="n">${v}</div><div class="l">${l}</div>`;els.timer.appendChild(div);});els.sName.textContent=data.substance||'…';els.sinceLabel.textContent=`Siden ${start.toLocaleString('no-NO')}`;const lastSlip=getLastSlipDate();let streakDays=d.daysTotal;if(lastSlip){const daysSinceSlip=Math.floor((now-lastSlip)/(1000*60*60*24));streakDays=Math.max(0,daysSinceSlip);}els.streakChip.textContent=`Streak: ${streakDays} ${streakDays===1?'dag':'dager'}`;}
setInterval(renderTimer,1000);

// Goals (trimmed UI)
function saveGoals(){localStorage.setItem(GOAL_KEY,JSON.stringify(goals));}
function goalDueDate(g){const s=new Date(data.startAt);switch(g.type){case 'days':return new Date(s.getTime()+g.value*86400000);case 'weeks':return new Date(s.getTime()+g.value*7*86400000);case 'months':return addMonths(s,g.value);case 'minutes':return new Date(s.getTime()+g.value*60000);case 'customDate':return new Date(g.value);default:return new Date();}}
function progressForGoal(g){const now=new Date(),s=new Date(data.startAt),due=goalDueDate(g);if(now<=s)return 0;const span=Math.max(1,(due-s));return Math.max(0,Math.min(1,(now-s)/span));}
function goalMet(g,ctx){if(!ctx){const now=new Date(),s=new Date(data.startAt);ctx={minutesTotal:Math.floor((now-s)/60000),daysTotal:Math.floor((now-s)/86400000)};}switch(g.type){case 'days':return ctx.daysTotal>=g.value;case 'weeks':return ctx.daysTotal>=g.value*7;case 'months':return new Date()>=addMonths(new Date(data.startAt),g.value);case 'minutes':return ctx.minutesTotal>=g.value;case 'customDate':return new Date()>=new Date(g.value);default:return false;}}
function renderGoals(){els.goals.innerHTML='';if(goals.length===0){els.noGoals.style.display='';}else{els.noGoals.style.display='none';}goals.forEach((g,i)=>{const li=document.createElement('div');const met=goalMet(g);li.className='goal'+(met?' done':'');const pct=progressForGoal(g);li.innerHTML=`<div><div class="title">${g.title}</div><div class="sub">Belønning: ${g.reward||'—'}</div><div class="progress"><i style="width:${(pct*100).toFixed(0)}%"></i></div></div><div class="row" style="justify-content:end"><button data-act="edit">Rediger</button><button data-act="del" class="ghost">Slett</button></div>`;li.querySelector('[data-act="del"]').addEventListener('click',()=>{goals.splice(i,1);saveGoals();renderGoals();renderNextGoals();});li.querySelector('[data-act="edit"]').addEventListener('click',()=>openGoalDialog(g,i));els.goals.appendChild(li);});}
const suggested=[{title:'24 timer',type:'days',value:1,reward:'Favorittmiddag'},{title:'3 dager',type:'days',value:3,reward:'Ny T-skjorte'},{title:'1 uke',type:'weeks',value:1,reward:'Kinokveld'},{title:'30 dager',type:'days',value:30,reward:'Ny hettegenser'},{title:'90 dager',type:'days',value:90,reward:'Dagstur'},{title:'6 måneder',type:'months',value:6,reward:'Weekendtur'},{title:'1 år',type:'months',value:12,reward:'Noe skikkelig bra'}];
els.quickAddGoals.addEventListener('click',()=>{suggested.forEach(s=>{if(!goals.some(g=>g.type===s.type&&g.value===s.value)){goals.push({...s});}});saveGoals();renderGoals();renderNextGoals();});
function openGoalDialog(existing=null,index=null){const title=prompt('Tittel på mål:',existing?.title||'');if(title===null)return;const type=prompt('Type (days|weeks|months|minutes|customDate):',existing?.type||'days');if(type===null)return;let value=prompt('Antall (eller YYYY-MM-DD ved customDate):',existing?.value||'7');if(value===null)return;const reward=prompt('Belønning (valgfritt):',existing?.reward||'');const obj={title:title.trim()||'Mål',type,value:type==='customDate'?value:Math.max(1,parseInt(value||'1',10)),reward:reward?.trim()||''};if(index!=null){goals[index]={...goals[index],...obj};}else{goals.push(obj);}saveGoals();renderGoals();renderNextGoals();}
function renderNextGoals(){els.nextGoals.innerHTML='';if(goals.length===0){els.nextGoals.innerHTML='<div class="sub">Ingen mål enda – trykk «Foreslå mål».</div>';return;}goals.map(g=>({g,due:goalDueDate(g)})).sort((a,b)=>a.due-b.due).slice(0,5).forEach(({g,due})=>{const wrap=document.createElement('div');const met=goalMet(g);wrap.className='goal'+(met?' done':'');const pct=progressForGoal(g);wrap.innerHTML=`<div><div class="title">${g.title}</div><div class="sub">Belønning: ${g.reward||'—'}</div><div class="progress"><i style="width:${(pct*100).toFixed(0)}%"></i></div></div><div class="stack" style="min-width:140px;align-items:end"><div class="sub">${due.toLocaleDateString('no-NO')}</div></div>`;els.nextGoals.appendChild(wrap);});}

// Kalender
function renderCalendar(){const y=viewMonth.y,m=viewMonth.m;const first=new Date(y,m,1);const firstWeekday=(first.getDay()+6)%7;const daysInMonth=new Date(y,m+1,0).getDate();els.monthLabel.textContent=first.toLocaleString('no-NO',{month:'long',year:'numeric'}).replace(/^./,s=>s.toUpperCase());els.days.innerHTML='';const start=new Date(data.startAt);const today=new Date();today.setHours(0,0,0,0);for(let i=0;i<firstWeekday;i++){const d=document.createElement('div');d.className='day off';els.days.appendChild(d);}for(let d=1;d<=daysInMonth;d++){const date=new Date(y,m,d);date.setHours(0,0,0,0);const div=document.createElement('div');div.className='day';div.textContent=d;if(date<start)div.classList.add('off');if(date>=start&&date<=today)div.classList.add('since');if(slips.has(date.toISOString().slice(0,10)))div.classList.add('slip');if(date.getTime()===today.getTime())div.classList.add('today');div.title=date.toLocaleDateString('no-NO');div.addEventListener('click',()=>{const key=date.toISOString().slice(0,10);if(slips.has(key))slips.delete(key);else slips.add(key);localStorage.setItem(SLIPS_KEY,JSON.stringify([...slips]));renderCalendar();renderTimer();});els.days.appendChild(div);}}
els.prevMonth.addEventListener('click',()=>{viewMonth.m--;if(viewMonth.m<0){viewMonth.m=11;viewMonth.y--;}localStorage.setItem(VIEW_KEY,JSON.stringify(viewMonth));renderCalendar();});
els.nextMonth.addEventListener('click',()=>{viewMonth.m++;if(viewMonth.m>11){viewMonth.m=0;viewMonth.y++;}localStorage.setItem(VIEW_KEY,JSON.stringify(viewMonth));renderCalendar();});
function getLastSlipDate(){if(slips.size===0)return null;return[...slips].map(s=>new Date(s)).sort((a,b)=>b-a)[0];}

// Share personal streak
els.shareBtn?.addEventListener('click',()=>{const now=new Date(),start=new Date(data.startAt);const d=diffComponents(start,now);const text=`Jeg har vært uten ${data.substance||'…'} i ${d.months} mnd, ${d.weeks} uker og ${d.days} dager!`;if(navigator.share){navigator.share({title:'Min streak',text}).catch(()=>{});}else{prompt('Kopier og del:',text);}});

// Team scoring
function saveTeam(){localStorage.setItem(TEAM_KEY,JSON.stringify(team));}
function scoreAt(member,atDate){const rules=team.rules;const now=new Date(atDate);const start=new Date(member.startAt);const slipsUpTo=(member.slips||[]).filter(x=>new Date(x)<=now);const lastSlip=slipsUpTo.length?new Date(slipsUpTo[slipsUpTo.length-1]):null;const streakStart=(lastSlip&&lastSlip>start)?lastSlip:start;streakStart.setHours(0,0,0,0);const totalDays=Math.max(0,Math.floor((now-start)/86400000));const streakDays=Math.max(0,Math.floor((now-streakStart)/86400000));const weeks=Math.floor(streakDays/7);const months=fullMonthsBetween(streakStart,now);const slipCount=slipsUpTo.length;return totalDays*rules.perDay+weeks*rules.perWeek+months*rules.perMonth+slipCount*rules.perSlip;}
function computeMemberRow(m){const now=new Date();const wkStart=startOfWeek(now);const scoreNow=scoreAt(m,now);const scoreWkStart=scoreAt(m,wkStart);const weekDelta=scoreNow-scoreWkStart;const slipsSorted=[...(m.slips||[])].map(s=>new Date(s)).sort((a,b)=>a-b);const lastSlip=slipsSorted.length?slipsSorted[slipsSorted.length-1]:null;const streakStart=lastSlip&&lastSlip>new Date(m.startAt)?lastSlip:new Date(m.startAt);streakStart.setHours(0,0,0,0);const streakDays=Math.max(0,Math.floor((now-streakStart)/86400000));return{id:m.id,name:m.name,streakDays,slipCount:slipsSorted.length,score:scoreNow,weekDelta};}
function renderBoard(){const now=new Date();const wkStart=startOfWeek(now);els.weekRange.textContent='Uke: '+weekLabel(wkStart);els.boardBody.innerHTML='';if(team.members.length===0){els.noMembers.style.display='';return;}else{els.noMembers.style.display='none';}const rows=team.members.map(m=>computeMemberRow(m));const maxDelta=Math.max(...rows.map(r=>r.weekDelta));const winners=rows.filter(r=>r.weekDelta===maxDelta&&maxDelta>0).map(r=>r.id);rows.sort((a,b)=>b.score-a.score||b.streakDays-a.streakDays);rows.forEach((row,i)=>{const tr=document.createElement('tr');const badge=winners.includes(row.id)?' <span class="badge">🏆 Ukens vinner</span>':'';tr.innerHTML=`<td>${i+1}</td><td>${row.name}${badge}</td><td>${row.streakDays} d</td><td>${row.score}</td><td>${row.weekDelta>0?'+':''}${row.weekDelta}</td><td>${row.slipCount}</td><td class="row"><button data-act="slip-today">Glipp i dag</button><button data-act="slip-date" class="ghost">Velg dato</button><button data-act="del" class="ghost">Slett</button></td>`;tr.querySelector('[data-act="slip-today"]').addEventListener('click',()=>addMemberSlip(row.id,new Date()));tr.querySelector('[data-act="slip-date"]').addEventListener('click',()=>{const d=prompt('Dato (YYYY-MM-DD):',new Date().toISOString().slice(0,10));if(!d)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return alert('Ugyldig dato');addMemberSlip(row.id,new Date(d+'T00:00:00'));});tr.querySelector('[data-act="del"]').addEventListener('click',()=>{if(confirm('Slette deltaker?')){team.members=team.members.filter(mm=>mm.id!==row.id);saveTeam();renderBoard();renderPrevWeek();renderHistory8();}});els.boardBody.appendChild(tr);});}

// Prev week
function renderPrevWeek(){const curStart=startOfWeek(new Date());const prevStart=new Date(curStart);prevStart.setDate(prevStart.getDate()-7);const prevEnd=endOfWeekFromStart(prevStart);els.prevWeekRange.textContent=weekLabel(prevStart);els.prevWinners.innerHTML='';if(team.members.length===0){els.prevWinners.innerHTML='<div class="sub">Ingen deltakere enda.</div>';return;}const deltas=team.members.map(m=>({id:m.id,name:m.name,delta:scoreAt(m,prevEnd)-scoreAt(m,prevStart)}));const maxDelta=Math.max(...deltas.map(d=>d.delta));if(!(maxDelta>0)){els.prevWinners.innerHTML='<div class="sub">Ingen økning i poeng forrige uke.</div>';return;}deltas.filter(d=>d.delta===maxDelta).forEach(w=>{const div=document.createElement('div');div.className='goal done';div.innerHTML=`<div><div class="title">🥇 ${w.name}</div><div class="sub">+${w.delta} poeng forrige uke</div></div>`;els.prevWinners.appendChild(div);});}

// History helpers
function weeklyDeltas(n){const weeks=[];const curStart=startOfWeek(new Date());for(let k=1;k<=n;k++){const s=new Date(curStart);s.setDate(s.getDate()-7*k);const e=endOfWeekFromStart(s);const rows=team.members.map(m=>({name:m.name,delta:scoreAt(m,e)-scoreAt(m,s)})).sort((a,b)=>b.delta-a.delta);const maxDelta=rows.length?Math.max(...rows.map(r=>r.delta)):0;const ranked=rows.map((r,idx,arr)=>{const prev=arr[idx-1];const rank=idx===0?1:(r.delta===prev.delta?arr[idx-1].rank:idx+1);return {...r,rank,win:(r.delta===maxDelta && maxDelta>0)};});weeks.push({start:s,end:e,rows:ranked});}return weeks;}

function renderHistory8(){els.history8.innerHTML='';const weeks=weeklyDeltas(8);weeks.forEach(w=>{const wrap=document.createElement('div');wrap.className='goal';const winners=w.rows.filter(r=>r.win);let sub='Ingen økning';if(winners.length){sub=winners.map(r=>`${r.name} (+${r.delta})`).join(' · ');wrap.classList.add('done');}wrap.innerHTML=`<div><div class="title">${weekLabel(w.start)}</div><div class="sub">${sub}</div></div>`;els.history8.appendChild(wrap);});}

// CSV export
function toCsvValue(x){if(x==null)return '';const s=String(x).replace(/"/g,'""');return `"${s}"`;}
function exportHistoryCsv(){const weeks=weeklyDeltas(8);const sep=';';let lines=[['Uke start','Uke slutt','Navn','Ukepoeng','Rang','Vinner'].map(toCsvValue).join(sep)];weeks.forEach(w=>{w.rows.forEach(r=>{lines.push([w.start.toLocaleDateString('no-NO'),w.end.toLocaleDateString('no-NO'),r.name,r.delta,r.rank,r.win?'Ja':''].map(toCsvValue).join(sep));});});const bom='\ufeff';const blob=new Blob([bom+lines.join('\n')],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='streak-ukehistorikk.csv';a.click();URL.revokeObjectURL(url);}
els.exportCsv?.addEventListener('click',exportHistoryCsv);

// Member ops
function addMemberSlip(id,date){const key=date.toISOString().slice(0,10);const m=team.members.find(mm=>mm.id===id);if(!m)return;m.slips=m.slips||[];if(!m.slips.includes(key)){m.slips.push(key);saveTeam();renderBoard();renderPrevWeek();renderHistory8();}}
els.addMember?.addEventListener('click',()=>{const name=prompt('Navn:','');if(name===null)return;const start=prompt('Startet (YYYY-MM-DD hh:mm):',new Date().toISOString().slice(0,16).replace('T',' '));const dt=start?new Date(start.replace(' ','T')):new Date();const obj={id:crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2),name:(name||'Deltaker').trim(),startAt:dt.toISOString(),slips:[]};team.members.push(obj);saveTeam();renderBoard();renderPrevWeek();renderHistory8();});
els.saveRules.addEventListener('click',()=>{team.rules.perDay=parseInt(els.rulePerDay.value||'1',10);team.rules.perWeek=parseInt(els.rulePerWeek.value||'10',10);team.rules.perMonth=parseInt(els.rulePerMonth.value||'30',10);team.rules.perSlip=parseInt(els.rulePerSlip.value||'-5',10);saveTeam();renderBoard();renderPrevWeek();renderHistory8();});

// Share board
els.shareBoard?.addEventListener('click',()=>{const rows=team.members.map(m=>computeMemberRow(m)).sort((a,b)=>b.score-a.score||b.streakDays-a.streakDays);const s=startOfWeek(new Date());const e=endOfWeekFromStart(s);const header=`Poengtavle – uke ${s.toLocaleDateString('no-NO')}–${e.toLocaleDateString('no-NO')}`;const lines=rows.map((r,i)=>`${i+1}. ${r.name} – ${r.score}p (uke ${r.weekDelta>=0?'+':''}${r.weekDelta}, streak ${r.streakDays}d, glipp ${r.slipCount})`).join('\n');const text=`${header}\n${lines}`;if(navigator.share){navigator.share({title:'Poengtavle',text}).catch(()=>{});}else{prompt('Kopier og del:',text);}});

// Init
els.weekRange.textContent='';function renderAll(){renderTimer();renderGoals();renderNextGoals();renderCalendar();renderBoard();renderPrevWeek();renderHistory8();}
renderAll();
