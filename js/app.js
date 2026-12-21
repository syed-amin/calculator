'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];

/* ---------- Theme ---------- */
const themeBtn=$('#themeToggle');
function syncThemeIcon(){themeBtn.innerHTML=document.documentElement.dataset.theme==='dark'?'<i class="fa-solid fa-sun"></i>':'<i class="fa-solid fa-moon"></i>';}
syncThemeIcon();
themeBtn.addEventListener('click',()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('calc-theme',t);}catch(e){}syncThemeIcon();toast(t==='dark'?'Dark mode':'Light mode');});

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2200);}

/* ---------- Tabs ---------- */
const tabs=$$('.tab'), pill=$('#tabPill');
function movePill(){const a=$('.tab.active');if(!a)return;pill.style.left=a.offsetLeft+'px';pill.style.width=a.offsetWidth+'px';}
tabs.forEach(tab=>tab.addEventListener('click',()=>{
  tabs.forEach(t=>t.classList.remove('active'));tab.classList.add('active');
  $$('.panel').forEach(p=>p.classList.remove('active'));
  $('#panel-'+tab.dataset.tab).classList.add('active');movePill();
}));
window.addEventListener('resize',movePill);
requestAnimationFrame(movePill);setTimeout(movePill,350);

/* ---------- Safe expression evaluator (recursive descent, no eval) ---------- */
let angleMode='deg';
function factorial(n){if(n<0||!Number.isInteger(n))throw new Error('Factorial needs a non-negative integer');let r=1;for(let i=2;i<=n;i++)r*=i;return r;}
function evaluate(input){
  const src=String(input).replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/π/g,'pi').replace(/√/g,'sqrt').replace(/\s+/g,'');
  if(!src)throw new Error('Empty');
  let pos=0;
  const peek=()=>src[pos];
  function parseExpr(){let v=parseTerm();while(peek()==='+'||peek()==='-'){const op=src[pos++];const r=parseTerm();v=op==='+'?v+r:v-r;}return v;}
  function parseTerm(){let v=parseFactor();for(;;){const c=peek();if(c==='*'||c==='/'){pos++;const r=parseFactor();v=c==='*'?v*r:v/r;}
    else if(c==='%'&&!/^\d/.test(src[pos+1]||'')){pos++;v=v/100;} // percent postfix when not modulo-like
    else if(c==='('||/[a-z]/.test(c||'')){v=v*parseFactor();} // implicit multiplication
    else break;}return v;}
  function parseFactor(){let v=parseUnary();if(peek()==='^'){pos++;v=Math.pow(v,parseFactor());}return v;}
  function parseUnary(){if(peek()==='-'){pos++;return -parseUnary();}if(peek()==='+'){pos++;return parseUnary();}return parsePostfix();}
  function parsePostfix(){let v=parsePrimary();for(;;){if(peek()==='!'){pos++;v=factorial(v);}else if(peek()==='%'&&!/^\d/.test(src[pos+1]||'')){pos++;v=v/100;}else break;}return v;}
  function parsePrimary(){
    const c=peek();
    if(c==='('){pos++;const v=parseExpr();if(peek()!==')')throw new Error('Missing )');pos++;return v;}
    if(/[0-9.]/.test(c||'')){let s='';while(/[0-9.]/.test(peek()||''))s+=src[pos++];const v=parseFloat(s);if(isNaN(v))throw new Error('Bad number');return v;}
    if(/[a-z]/.test(c||'')){let name='';while(/[a-z]/.test(peek()||''))name+=src[pos++];
      if(name==='pi')return Math.PI; if(name==='e')return Math.E;
      if(peek()!=='(')throw new Error('Expected ( after '+name);
      pos++;const arg=parseExpr();if(peek()!==')')throw new Error('Missing )');pos++;
      const rad=angleMode==='deg'?arg*Math.PI/180:arg;
      const deg=v=>angleMode==='deg'?v*180/Math.PI:v;
      const F={sin:()=>Math.sin(rad),cos:()=>Math.cos(rad),tan:()=>Math.tan(rad),
        asin:()=>deg(Math.asin(arg)),acos:()=>deg(Math.acos(arg)),atan:()=>deg(Math.atan(arg)),
        log:()=>Math.log10(arg),ln:()=>Math.log(arg),sqrt:()=>Math.sqrt(arg),cbrt:()=>Math.cbrt(arg),
        abs:()=>Math.abs(arg),exp:()=>Math.exp(arg)};
      if(!F[name])throw new Error('Unknown function '+name);return F[name]();}
    throw new Error('Unexpected '+(c||'end'));
  }
  const result=parseExpr();
  if(pos<src.length)throw new Error('Unexpected '+src[pos]);
  if(!isFinite(result)||isNaN(result))throw new Error('Math error');
  return result;
}
function fmt(n){if(Object.is(n,-0))n=0;const r=Math.round(n*1e10)/1e10;return String(r);}

/* ---------- Calculator engine (shared) ---------- */
function makeCalc(displayEl,exprEl,onResult){
  let expr='',justSolved=false;
  function render(){displayEl.textContent=expr||'0';}
  function insert(s){
    if(s==='±'){expr=expr.startsWith('-(')?expr.slice(2,-1):'-('+ (expr||'0') +')';render();return;}
    if(justSolved&&/[0-9.πe(]/.test(s[0])&&!/^[+\-×÷%^!]/.test(s))expr='';
    justSolved=false;expr+=s;render();
  }
  function clear(){expr='';exprEl.innerHTML='&nbsp;';render();}
  function back(){expr=expr.slice(0,-1);justSolved=false;render();}
  function equals(){
    if(!expr)return;
    try{const res=evaluate(expr);exprEl.textContent=expr+' =';const out=fmt(res);
      if(onResult)onResult(expr,out);
      expr=out;justSolved=true;render();
      displayEl.classList.remove('pop');void displayEl.offsetWidth;displayEl.classList.add('pop');
    }catch(e){exprEl.textContent=expr;expr='';displayEl.textContent='Error';toast(e.message);}
  }
  return{insert,clear,back,equals,get expr(){return expr;}};
}
const historyList=$('#historyList');let history=[];
try{history=JSON.parse(localStorage.getItem('calc-history')||'[]');}catch(e){history=[];}
function renderHistory(){
  historyList.innerHTML=history.length?'':'<li class="history-empty">No calculations yet</li>';
  history.slice(0,30).forEach(h=>{const li=document.createElement('li');
    li.innerHTML='<span class="h-expr"></span><span class="h-res"></span>';
    li.querySelector('.h-expr').textContent=h.expr+' =';li.querySelector('.h-res').textContent=h.result;
    li.title='Click to reuse result';
    li.addEventListener('click',()=>{normalCalc.clear();normalCalc.insert(h.result);toast('Result loaded');});
    historyList.appendChild(li);});
}
renderHistory();
const normalCalc=makeCalc($('#nDisplay'),$('#nExpr'),(expr,result)=>{
  history.unshift({expr,result});history=history.slice(0,50);
  try{localStorage.setItem('calc-history',JSON.stringify(history));}catch(e){}
  renderHistory();
});
$('#clearHistory').addEventListener('click',()=>{history=[];try{localStorage.removeItem('calc-history');}catch(e){}renderHistory();});
const sciCalc=makeCalc($('#sDisplay'),$('#sExpr'),null);

/* ---------- realistic key click sound (WebAudio, no files) ---------- */
let _audioCtx=null;
function playKeySound(kind){
  try{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    if(!_audioCtx)_audioCtx=new AC();
    const ctx=_audioCtx;
    if(ctx.state==='suspended')ctx.resume();
    const t=ctx.currentTime;
    const master=ctx.createGain();master.gain.value=0.9;master.connect(ctx.destination);
    // short filtered noise burst = physical key click
    const dur=0.035,buf=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*dur),ctx.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.2);
    const noise=ctx.createBufferSource();noise.buffer=buf;
    const bp=ctx.createBiquadFilter();bp.type='bandpass';
    bp.frequency.value=kind==='equals'?3200:kind==='clear'?1500:2400;bp.Q.value=1.1;
    const ng=ctx.createGain();ng.gain.setValueAtTime(0.32,t);ng.gain.exponentialRampToValueAtTime(0.001,t+dur);
    noise.connect(bp);bp.connect(ng);ng.connect(master);noise.start(t);
    // body "thock" underneath
    const thock=ctx.createOscillator(),tg=ctx.createGain();
    thock.type='sine';
    thock.frequency.setValueAtTime(kind==='clear'?210:kind==='equals'?260:190,t);
    thock.frequency.exponentialRampToValueAtTime(90,t+0.06);
    tg.gain.setValueAtTime(0.16,t);tg.gain.exponentialRampToValueAtTime(0.001,t+0.07);
    thock.connect(tg);tg.connect(master);thock.start(t);thock.stop(t+0.08);
    // = : bright confirm two-tone; AC: low descending tone
    if(kind==='equals'||kind==='clear'){
      const notes=kind==='equals'?[880,1318]:[392,262];
      notes.forEach((f,i)=>{
        const o=ctx.createOscillator(),g=ctx.createGain(),st=t+0.035+i*0.07;
        o.type='sine';o.frequency.value=f;
        g.gain.setValueAtTime(0.0001,st);
        g.gain.exponentialRampToValueAtTime(0.12,st+0.012);
        g.gain.exponentialRampToValueAtTime(0.001,st+0.14);
        o.connect(g);g.connect(master);o.start(st);o.stop(st+0.16);
      });
    }
  }catch(e){/* sound is optional */}
}

function wireKeys(containerId,calc){
  document.getElementById(containerId).addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    playKeySound(b.dataset.act==='equals'?'equals':b.dataset.act==='clear'?'clear':b.classList.contains('op')?'op':'key');
    if(b.dataset.ins!==undefined)calc.insert(b.dataset.ins);
    else if(b.dataset.act==='clear')calc.clear();
    else if(b.dataset.act==='back')calc.back();
    else if(b.dataset.act==='equals')calc.equals();
  });
}
wireKeys('nKeys',normalCalc);wireKeys('sKeys',sciCalc);
$('#degBtn').addEventListener('click',()=>{angleMode='deg';$('#degBtn').classList.add('active');$('#radBtn').classList.remove('active');});
$('#radBtn').addEventListener('click',()=>{angleMode='rad';$('#radBtn').classList.add('active');$('#degBtn').classList.remove('active');});
document.addEventListener('keydown',e=>{
  const active=$('.panel.active').id;
  if(active!=='panel-normal'&&active!=='panel-scientific')return;
  if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;
  const calc=active==='panel-normal'?normalCalc:sciCalc;
  if(/^[0-9.+\-%()^!]$/.test(e.key))calc.insert(e.key);
  else if(e.key==='*')calc.insert('×');
  else if(e.key==='/'){e.preventDefault();calc.insert('÷');}
  else if(e.key==='Enter'||e.key==='=')calc.equals();
  else if(e.key==='Backspace')calc.back();
  else if(e.key==='Escape')calc.clear();
});

/* ---------- Age ---------- */
$('#ageAt').value=new Date().toISOString().slice(0,10);
$('#ageBtn').addEventListener('click',()=>{
  const dobVal=$('#dob').value,atVal=$('#ageAt').value,err=$('#ageError'),res=$('#ageResult');
  if(!dobVal){err.textContent='Please select your date of birth.';err.hidden=false;res.hidden=true;return;}
  const dob=new Date(dobVal+'T00:00:00'),at=new Date((atVal||new Date().toISOString().slice(0,10))+'T00:00:00');
  if(dob>at){err.textContent='Date of birth cannot be in the future.';err.hidden=false;res.hidden=true;return;}
  err.hidden=true;
  let years=at.getFullYear()-dob.getFullYear(),months=at.getMonth()-dob.getMonth(),days=at.getDate()-dob.getDate();
  if(days<0){months--;days+=new Date(at.getFullYear(),at.getMonth(),0).getDate();}
  if(months<0){years--;months+=12;}
  const totalDays=Math.floor((at-dob)/86400000);
  let next=new Date(at.getFullYear(),dob.getMonth(),dob.getDate());
  if(next<at)next=new Date(at.getFullYear()+1,dob.getMonth(),dob.getDate());
  const countdown=Math.round((next-at)/86400000);
  countUp($('#ageYears'),years,v=>Math.round(v));countUp($('#ageMonths'),months,v=>Math.round(v));countUp($('#ageDays'),days,v=>Math.round(v));
  $('#ageTotalDays').textContent=totalDays.toLocaleString();
  $('#ageTotalWeeks').textContent=Math.floor(totalDays/7).toLocaleString();
  $('#ageTotalMonths').textContent=(years*12+months).toLocaleString();
  $('#ageNextBday').textContent=next.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
  $('#ageCountdown').textContent=countdown===0?'🎂 Today!':countdown;
  $('#ageWeekday').textContent=dob.toLocaleDateString(undefined,{weekday:'long'});
  res.hidden=false;
});

/* ---------- Currency ---------- */
const CURRENCIES={BDT:'Bangladeshi Taka',USD:'US Dollar',EUR:'Euro',GBP:'British Pound',INR:'Indian Rupee',SAR:'Saudi Riyal',AED:'UAE Dirham',KWD:'Kuwaiti Dinar',QAR:'Qatari Riyal',MYR:'Malaysian Ringgit',SGD:'Singapore Dollar',AUD:'Australian Dollar',CAD:'Canadian Dollar',JPY:'Japanese Yen',CNY:'Chinese Yuan',PKR:'Pakistani Rupee'};
// fallback: units per 1 USD
let rates={USD:1,BDT:122,EUR:0.92,GBP:0.79,INR:83.5,SAR:3.75,AED:3.67,KWD:0.31,QAR:3.64,MYR:4.7,SGD:1.34,AUD:1.52,CAD:1.36,JPY:155,CNY:7.24,PKR:278};
const curFrom=$('#curFrom'),curTo=$('#curTo');
Object.entries(CURRENCIES).forEach(([code,name])=>{
  curFrom.add(new Option(code+' — '+name,code));curTo.add(new Option(code+' — '+name,code));
});
curFrom.value='USD';curTo.value='BDT';
function convertCurrency(){
  const amt=parseFloat($('#curAmount').value);
  const from=curFrom.value,to=curTo.value,out=$('#curResult');
  if(isNaN(amt)||!rates[from]||!rates[to]){out.textContent='—';$('#curRate').textContent='';return;}
  const result=amt/rates[from]*rates[to];
  const f=n=>n.toLocaleString(undefined,{maximumFractionDigits:2});
  out.textContent=f(amt)+' '+from+' = '+f(result)+' '+to;
  out.classList.remove('pop');void out.offsetWidth;out.classList.add('pop');
  $('#curRate').textContent='1 '+from+' = '+(rates[to]/rates[from]).toLocaleString(undefined,{maximumFractionDigits:4})+' '+to;
}
['curAmount','curFrom','curTo'].forEach(id=>document.getElementById(id).addEventListener('input',convertCurrency));
$('#curSwap').addEventListener('click',()=>{[curFrom.value,curTo.value]=[curTo.value,curFrom.value];convertCurrency();});
$('#curReset').addEventListener('click',e=>{
  const btn=e.currentTarget;
  btn.classList.remove('spinning');void btn.offsetWidth;btn.classList.add('spinning');
  $('#curAmount').value='';
  curFrom.value='USD';curTo.value='BDT';
  $('#curResult').textContent='—';
  $('#curRate').textContent='';
  $('#curAmount').focus();
});
[['USD','BDT'],['BDT','USD'],['SAR','BDT'],['AED','BDT'],['GBP','BDT'],['EUR','BDT']].forEach(([a,b])=>{
  const btn=document.createElement('button');btn.textContent=a+' → '+b;
  btn.addEventListener('click',()=>{curFrom.value=a;curTo.value=b;convertCurrency();});
  $('#quickRates').appendChild(btn);
});
convertCurrency();
fetch('https://open.er-api.com/v6/latest/USD').then(r=>r.json()).then(d=>{
  if(d&&d.rates){Object.keys(CURRENCIES).forEach(c=>{if(d.rates[c])rates[c]=d.rates[c];});
    $('#rateStatus').innerHTML='<span class="live">● Live rates</span> · updated '+(d.time_last_update_utc||'today');
    convertCurrency();}
  else throw new Error('no rates');
}).catch(()=>{$('#rateStatus').textContent='Offline — showing approximate saved rates.';});

/* ---------- Count-up ---------- */
function countUp(el,target,format){
  const start=parseFloat(el.dataset.val||'0'),t0=performance.now(),dur=550;
  function step(t){const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3),v=start+(target-start)*e;
    el.textContent=format(v);if(p<1)requestAnimationFrame(step);else el.dataset.val=target;}
  requestAnimationFrame(step);
}

/* ---------- Button ripple ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('.key,.btn-primary,.btn-add-semester,.tab,.mini-btn,.swap-btn,.add-course,.change-btn');
  if(!b||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const rect=b.getBoundingClientRect(),d=Math.max(rect.width,rect.height)*2;
  const rip=document.createElement('span');rip.className='ripple';
  rip.style.width=rip.style.height=d+'px';
  rip.style.left=(e.clientX-rect.left-d/2)+'px';rip.style.top=(e.clientY-rect.top-d/2)+'px';
  b.appendChild(rip);setTimeout(()=>rip.remove(),600);
});

/* ---------- CGPA ---------- */
const GRADES=[
 {marks:'80% or above',letter:'A+',point:4.0,range:'80-100'},
 {marks:'75% to less than 80%',letter:'A',point:3.75,range:'75-79'},
 {marks:'70% to less than 75%',letter:'A-',point:3.5,range:'70-74'},
 {marks:'65 to less than 70%',letter:'B+',point:3.25,range:'65-69'},
 {marks:'60% to less than 65%',letter:'B',point:3.0,range:'60-64'},
 {marks:'55% to less than 60%',letter:'B-',point:2.75,range:'55-59'},
 {marks:'50% to less than 55%',letter:'C+',point:2.5,range:'50-54'},
 {marks:'45% to less than 50%',letter:'C',point:2.25,range:'45-49'},
 {marks:'40% to less than 45%',letter:'D',point:2.0,range:'40-44'},
 {marks:'less than 40%',letter:'F',point:0.0,range:'0-39'},
 {marks:'Incomplete',letter:'I',point:0.0,range:'Incomplete'}
];
$('#gradeTableBody').innerHTML=GRADES.map(g=>'<tr><td>'+g.marks+'</td><td>'+g.letter+'</td><td>'+g.point.toFixed(g.point%1?2:1)+'</td></tr>').join('');
$('#toggleGradeTable').addEventListener('click',()=>{
  const card=$('#gradeTableCard');card.hidden=!card.hidden;
  if(!card.hidden)card.scrollIntoView({behavior:'smooth',block:'nearest'});
});
const semestersEl=$('#semesters');
function gradeOptions(){
  return GRADES.map((g,i)=>'<option value="'+i+'">'+g.letter+' ('+g.point.toFixed(2)+') '+g.range+'</option>').join('');
}
function addCourseRow(semBody){
  const row=document.createElement('div');row.className='course-row';
  row.innerHTML='<input class="course-name" type="text" placeholder="e.g. CSE101 (Optional)">'+
    '<input class="course-credit" type="number" value="3" min="0" step="0.5">'+
    '<select class="course-grade">'+gradeOptions()+'</select>'+
    '<button class="course-remove" type="button" aria-label="Remove course">×</button>';
  row.querySelector('.course-remove').addEventListener('click',()=>{
    if(semBody.querySelectorAll('.course-row').length<=1){toast('At least one course needed');return;}
    row.remove();recalcCGPA();
  });
  row.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',recalcCGPA));
  semBody.insertBefore(row,semBody.querySelector('.add-course'));
}
function addSemester(){
  const n=semestersEl.children.length+1;
  const sem=document.createElement('div');sem.className='semester';
  sem.innerHTML='<div class="semester-head"><h3>Semester '+n+'</h3>'+
    '<span class="sem-gpa">Semester GPA: <strong>4.00</strong></span>'+
    '<button class="sem-delete" type="button" aria-label="Delete semester">×</button></div>'+
    '<div class="semester-body"><div class="course-head"><span>COURSE NAME (OPTIONAL)</span><span>CREDIT</span><span>GRADE</span><span></span></div>'+
    '<button class="add-course" type="button">+ Add Course</button></div>';
  const body=sem.querySelector('.semester-body');
  sem.querySelector('.add-course').addEventListener('click',()=>{addCourseRow(body);recalcCGPA();});
  sem.querySelector('.sem-delete').addEventListener('click',()=>{
    if(semestersEl.children.length<=1){toast('At least one semester needed');return;}
    sem.remove();renumberSemesters();recalcCGPA();
  });
  semestersEl.appendChild(sem);
  for(let i=0;i<5;i++)addCourseRow(body);
  renumberSemesters();recalcCGPA();
}
function renumberSemesters(){
  [...semestersEl.children].forEach((sem,i)=>{sem.querySelector('h3').textContent='Semester '+(i+1);});
}
function letterFor(cgpa){
  if(cgpa>=4)return 'A+';if(cgpa>=3.75)return 'A';if(cgpa>=3.5)return 'A-';
  if(cgpa>=3.25)return 'B+';if(cgpa>=3)return 'B';if(cgpa>=2.75)return 'B-';
  if(cgpa>=2.5)return 'C+';if(cgpa>=2.25)return 'C';if(cgpa>=2)return 'D';return 'F';
}
function recalcCGPA(){
  let totalPoints=0,totalCredits=0,totalCourses=0;
  [...semestersEl.children].forEach(sem=>{
    let sp=0,sc=0;
    sem.querySelectorAll('.course-row').forEach(row=>{
      const credit=parseFloat(row.querySelector('.course-credit').value)||0;
      const grade=GRADES[+row.querySelector('.course-grade').value];
      sp+=credit*grade.point;sc+=credit;totalCourses++;
    });
    sem.querySelector('.sem-gpa strong').textContent=(sc?sp/sc:0).toFixed(2);
    totalPoints+=sp;totalCredits+=sc;
  });
  const cgpa=totalCredits?totalPoints/totalCredits:0;
  $('#cgpaValue').textContent=cgpa.toFixed(2);
  $('#cgpaCredits').textContent=totalCredits;
  $('#cgpaCourses').textContent=totalCourses;
  $('#cgpaSemesters').textContent=semestersEl.children.length;
  $('#cgpaLetter').textContent=totalCredits?letterFor(cgpa):'—';
  $('#cgpaBarFill').style.width=(cgpa/4*100)+'%';
}
$('#addSemester').addEventListener('click',addSemester);
addSemester();

/* ---------- Calculator design skins ---------- */
const DESIGNS=[
 {id:'classic',name:'Classic Black',desc:'Real black desk calculator'},
 {id:'white',name:'White Minimal',desc:'Clean white, soft keys'},
 {id:'neon',name:'Neon Cyber',desc:'Glowing cyber keys'},
 {id:'retro',name:'Retro Vintage',desc:'Cream & orange old-school'},
 {id:'glass',name:'Glass Purple',desc:'Purple glass premium'},
 {id:'casio',name:'Solar Grey',desc:'Casio-style solar grey'}
];
const designModal=$('#designModal'),designGrid=$('#designGrid');
function currentSkin(){return document.documentElement.dataset.skin||'classic';}
function applySkin(id,announce){
  const d=DESIGNS.find(x=>x.id===id)||DESIGNS[0];
  document.documentElement.dataset.skin=d.id;
  try{localStorage.setItem('calc-skin',d.id);}catch(e){}
  $$('.skin-name').forEach(el=>el.textContent=d.name);
  $$('.design-card').forEach(c=>{
    const on=c.dataset.skin===d.id;
    c.classList.toggle('selected',on);
    c.setAttribute('aria-pressed',on?'true':'false');
    const badge=c.querySelector('.design-check');if(badge)badge.hidden=!on;
  });
  if(announce)toast(d.name+' design applied');
}
DESIGNS.forEach(d=>{
  const card=document.createElement('button');
  card.type='button';card.className='design-card';card.dataset.skin=d.id;
  card.innerHTML='<span class="design-check" hidden><i class="fa-solid fa-check"></i></span>'+
    '<span class="mini-calc"><span class="mini-brand">CalcSuite</span><span class="mini-lcd">1234.5</span>'+
    '<span class="mini-keys"><i>7</i><i>8</i><i>9</i><i class="op">÷</i><i>4</i><i>5</i><i>6</i><i class="op">×</i><i>1</i><i>2</i><i>3</i><i class="eq">=</i></span></span>'+
    '<strong>'+d.name+'</strong><small>'+d.desc+'</small>';
  card.addEventListener('click',()=>{applySkin(d.id,true);closeDesign();});
  designGrid.appendChild(card);
});
function openDesign(){designModal.hidden=false;requestAnimationFrame(()=>designModal.classList.add('open'));$('#designClose').focus();}
function closeDesign(){designModal.classList.remove('open');setTimeout(()=>{designModal.hidden=true;},220);}
$('#designBtn').addEventListener('click',openDesign);
$('#designClose').addEventListener('click',closeDesign);
$('#designBackdrop').addEventListener('click',closeDesign);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!designModal.hidden)closeDesign();});
applySkin(currentSkin(),false);

/* ---------- Mouse water-drop animation (off over calculator) ---------- */
(function(){
  if(!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  let drop=document.getElementById('mouseDrop');
  if(!drop){drop=document.createElement('div');drop.className='mouse-drop';drop.id='mouseDrop';drop.setAttribute('aria-hidden','true');drop.innerHTML='<i></i>';document.body.appendChild(drop);}
  let mx=innerWidth/2,my=innerHeight/2,x=mx,y=my,last=0,lastRipple=0,shown=false,overCalc=false,live=0;
  const MAX=70;
  function spawn(cls,px,py,vars,life){
    if(live>=MAX)return;
    const s=document.createElement('span');s.className=cls;
    s.style.left=px+'px';s.style.top=py+'px';
    for(const k in vars)s.style.setProperty(k,vars[k]);
    document.body.appendChild(s);live++;
    setTimeout(()=>{s.remove();live--;},life);
  }
  function droplet(px,py,burst){
    const size=burst?5+Math.random()*7:4+Math.random()*6;
    const ang=burst?(-Math.PI/2)+(Math.random()-.5)*2.2:0;
    const dx=burst?Math.cos(ang)*(26+Math.random()*46):(Math.random()-.5)*16;
    const up=burst?-(20+Math.random()*38):0;
    const fall=burst?46+Math.random()*40:30+Math.random()*34;
    spawn('water-drop',px,py,{
      '--size':size.toFixed(1)+'px','--dx':dx.toFixed(1)+'px',
      '--up':up.toFixed(1)+'px','--fall':fall.toFixed(1)+'px',
      '--dur':(burst?.75+Math.random()*.3:.6+Math.random()*.3).toFixed(2)+'s'
    },1100);
  }
  function ripple(px,py,big){
    spawn('water-ripple',px,py,{'--r':(big?74:44)+'px'},900);
  }
  addEventListener('mousemove',e=>{
    mx=e.clientX;my=e.clientY;
    overCalc=!!(e.target.closest&&e.target.closest('.calc-card'));
    if(overCalc){drop.classList.remove('on','hovering','pressed');return;}
    if(!shown){shown=true;x=mx;y=my;}
    drop.classList.add('on');
    drop.classList.toggle('hovering',!!(e.target.closest&&e.target.closest('button,a,input,select,.tab')));
    const now=performance.now();
    if(now-last>70){last=now;droplet(mx,my+8,false);}
    if(now-lastRipple>420){lastRipple=now;ripple(mx,my,false);}
  },{passive:true});
  addEventListener('mousedown',e=>{
    if(e.target.closest&&e.target.closest('.calc-card'))return;
    drop.classList.add('pressed');
    for(let i=0;i<12;i++)droplet(e.clientX,e.clientY,true);
    ripple(e.clientX,e.clientY,true);
    setTimeout(()=>ripple(e.clientX,e.clientY,false),140);
  });
  addEventListener('mouseup',()=>drop.classList.remove('pressed'));
  document.addEventListener('mouseleave',()=>drop.classList.remove('on','hovering','pressed'));
  (function loop(){x+=(mx-x)*.3;y+=(my-y)*.3;
    const stretch=1+Math.min(.35,Math.hypot(mx-x,my-y)/160);
    drop.style.transform='translate('+(x-11)+'px,'+(y-14)+'px) scaleY('+stretch.toFixed(3)+')';
    requestAnimationFrame(loop);})();
})();
