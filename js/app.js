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
function wireKeys(containerId,calc){
  document.getElementById(containerId).addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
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
  $('#ageYears').textContent=years;$('#ageMonths').textContent=months;$('#ageDays').textContent=days;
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

/* ---------- Unit converter ---------- */
const UNITS={
 Length:{inch:0.0254,cm:0.01,mm:0.001,m:1,km:1000,foot:0.3048,yard:0.9144,mile:1609.344},
 Weight:{kg:1,g:0.001,lb:0.453592,oz:0.0283495,tonne:1000},
 Temperature:{Celsius:'C',Fahrenheit:'F',Kelvin:'K'},
 Area:{'m²':1,'km²':1e6,'ft²':0.092903,acre:4046.86,hectare:10000},
 Volume:{litre:1,ml:0.001,'m³':1000,gallon:3.78541,cup:0.236588},
 Time:{second:1,minute:60,hour:3600,day:86400,week:604800,year:31557600},
 Data:{byte:1,KB:1024,MB:1048576,GB:1073741824,TB:1099511627776}
};
const UNIT_LABELS={inch:'Inch',cm:'Centimeter (cm)',mm:'Millimeter (mm)',m:'Meter (m)',km:'Kilometer (km)',foot:'Foot',yard:'Yard',mile:'Mile',kg:'Kilogram (kg)',g:'Gram (g)',lb:'Pound (lb)',oz:'Ounce (oz)',tonne:'Tonne',Celsius:'Celsius (°C)',Fahrenheit:'Fahrenheit (°F)',Kelvin:'Kelvin (K)',litre:'Litre',ml:'Millilitre (ml)',gallon:'Gallon (US)',cup:'Cup',second:'Second',minute:'Minute',hour:'Hour',day:'Day',week:'Week',year:'Year',byte:'Byte'};
let unitCat='Length';
const unitCats=$('#unitCats'),unitFrom=$('#unitFrom'),unitTo=$('#unitTo');
Object.keys(UNITS).forEach(cat=>{
  const b=document.createElement('button');b.textContent=cat;if(cat===unitCat)b.classList.add('active');
  b.addEventListener('click',()=>{unitCat=cat;$$('#unitCats button').forEach(x=>x.classList.toggle('active',x===b));fillUnits();});
  unitCats.appendChild(b);
});
function fillUnits(){
  const keys=Object.keys(UNITS[unitCat]);
  unitFrom.innerHTML='';unitTo.innerHTML='';
  keys.forEach(k=>{unitFrom.add(new Option(UNIT_LABELS[k]||k,k));unitTo.add(new Option(UNIT_LABELS[k]||k,k));});
  unitFrom.value=keys[0];unitTo.value=keys[1]||keys[0];
  if(unitCat==='Length'){unitFrom.value='inch';unitTo.value='cm';}
  convertUnit();
}
function toCelsius(v,u){return u==='Celsius'?v:u==='Fahrenheit'?(v-32)*5/9:v-273.15;}
function fromCelsius(v,u){return u==='Celsius'?v:u==='Fahrenheit'?v*9/5+32:v+273.15;}
function convertUnit(){
  const v=parseFloat($('#unitValue').value),from=unitFrom.value,to=unitTo.value,out=$('#unitResult');
  if(isNaN(v)){out.textContent='—';$('#unitFormula').textContent='';return;}
  let result;
  if(unitCat==='Temperature')result=fromCelsius(toCelsius(v,from),to);
  else result=v*UNITS[unitCat][from]/UNITS[unitCat][to];
  const f=n=>Number(n.toPrecision(10)).toLocaleString(undefined,{maximumFractionDigits:6});
  out.textContent=f(v)+' '+(UNIT_LABELS[from]||from)+' = '+f(result)+' '+(UNIT_LABELS[to]||to);
  out.classList.remove('pop');void out.offsetWidth;out.classList.add('pop');
  $('#unitFormula').textContent=unitCat==='Temperature'?'Converted through Celsius':'1 '+(UNIT_LABELS[from]||from)+' = '+f(UNITS[unitCat][from]/UNITS[unitCat][to])+' '+(UNIT_LABELS[to]||to);
}
['unitValue','unitFrom','unitTo'].forEach(id=>document.getElementById(id).addEventListener('input',convertUnit));
$('#unitSwap').addEventListener('click',()=>{[unitFrom.value,unitTo.value]=[unitTo.value,unitFrom.value];convertUnit();});
fillUnits();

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
