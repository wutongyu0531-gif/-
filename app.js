/* ================= 28考研 每日执行 小程序 ================= */
const EXAM_DATE = '2027-12-18';      // 初试日
const COUNTDOWN_TARGET = '2027-12-19'; // “考研还有多少天”目标（题目指定12-19）
const START_DATE = '2026-12-22';
const STORE_KEY = 'kaoyan28_progress_v1';
const SUBJECTS = [
  {key:'math', name:'数一', color:'#4f6ef7'},
  {key:'cs',   name:'408', color:'#8b5cf6'},
  {key:'eng',  name:'英语', color:'#22c55e'},
  {key:'pol',  name:'政治', color:'#f59e0b'},
];

let DAYS = [];            // 全部日期数据
let dayMap = {};          // date -> day
let progress = load();    // 进度数据
let curDate = todayStr(); // 当前查看日期

/* ---------- 工具 ---------- */
function todayStr(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function parseD(s){const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c);}
function addDays(s,n){const d=parseD(s);d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function diffDays(a,b){return Math.round((parseD(b)-parseD(a))/86400000);}
const WD=['周一','周二','周三','周四','周五','周六','周日'];
function wdOf(s){const d=parseD(s).getDay();return WD[(d+6)%7];}

function load(){
  try{return JSON.parse(localStorage.getItem(STORE_KEY))||initProg();}
  catch(e){return initProg();}
}
function initProg(){return {checks:{}, settled:{}, carry:{}, custom:{}};} // custom: 顺延追加的任务
function save(){localStorage.setItem(STORE_KEY,JSON.stringify(progress));}

/* ---------- 任务解析：把一天四科拆成任务 ---------- */
function subjectText(day,key){
  const raw = day[key]||'';
  if(!raw || /未启动|休息|规划下周/.test(raw)) return raw;
  return raw;
}
function getTasks(date){
  const day = dayMap[date];
  if(!day) return [];
  const tasks=[];
  let idx=0;
  SUBJECTS.forEach(s=>{
    const txt = subjectText(day,s.key);
    if(txt && txt.trim()){
      tasks.push({id:`${date}_${s.key}`, subj:s.name, subjKey:s.key, color:s.color, text:txt.trim(), base:true});
    }
  });
  // 追加顺延来的自定义任务
  (progress.custom[date]||[]).forEach((t,i)=>{
    tasks.push({id:`${date}_carry_${i}`, subj:t.subj||'顺延', subjKey:'carry', color:'#f59e0b', text:t.text, carry:true});
  });
  return tasks;
}
function isDone(id){return !!progress.checks[id];}

/* ================= 今日页渲染 ================= */
function renderToday(){
  const day = dayMap[curDate];
  // 日期头
  const isToday = curDate===todayStr();
  document.getElementById('todayDate').textContent =
    (isToday?'今天 · ':'') + (parseD(curDate).getMonth()+1)+'月'+parseD(curDate).getDate()+'日';
  document.getElementById('todaySub').textContent = curDate+'  '+wdOf(curDate);

  // 阶段标签
  const pb=document.getElementById('phaseBar'); pb.innerHTML='';
  if(day){
    pb.innerHTML=`<span class="phase-tag">${day.phase||''}</span>`
      + (day.week?`<span class="phase-tag week">${day.week}</span>`:'')
      + (day.month?`<span class="phase-tag">${day.month}</span>`:'');
    if(day.milestone) pb.innerHTML+=`<span class="phase-tag ms">🎯 ${day.milestone}</span>`;
  }

  // 任务列表
  const tasks=getTasks(curDate);
  const list=document.getElementById('taskList'); list.innerHTML='';
  if(!day){ list.innerHTML='<div class="task-empty">该日期不在计划范围内</div>'; }
  else if(tasks.length===0){
    list.innerHTML='<div class="task-empty">🎉 今天没有安排任务，好好休息</div>';
  } else {
    tasks.forEach(t=>{
      const done=isDone(t.id);
      const el=document.createElement('div');
      el.className='task'+(done?' done':'')+(t.carry?' carry':'');
      el.innerHTML=`
        <div class="chk">${done?'✓':''}</div>
        <div class="task-body">
          <span class="task-subj" style="color:${t.color}">${t.subj}</span>
          ${t.carry?'<span class="task-tag">顺延</span>':''}
          <div class="task-text">${esc(t.text)}</div>
        </div>`;
      el.querySelector('.chk').onclick=()=>{
        progress.checks[t.id]=!progress.checks[t.id];
        save(); renderToday();
      };
      list.appendChild(el);
    });
  }

  // 环形进度
  const total=tasks.length, doneN=tasks.filter(t=>isDone(t.id)).length;
  document.getElementById('dayDone').textContent=`${doneN}/${total}`;
  const ring=document.getElementById('dayRing');
  const c=326.7; ring.style.strokeDashoffset = total? c-(doneN/total)*c : c;

  // 顺延提示
  const carryTip=document.getElementById('carryTip');
  const carried=(progress.custom[curDate]||[]).length;
  if(carried>0){carryTip.style.display='block';carryTip.textContent=`📌 今天有 ${carried} 项从前一天顺延来的任务`;}

  // 结算按钮
  const settled=progress.settled[curDate];
  const btn=document.getElementById('settleBtn');
  const hint=document.getElementById('settleHint');
  if(settled){
    btn.textContent='✓ 已结算 · '+settled;
    btn.classList.add('settled');
    hint.textContent= settled==='all' ? '今日任务已全部完成 🎉' : '未完成任务已顺延至次日';
  }else{
    btn.textContent='结算今日任务';
    btn.classList.remove('settled');
    hint.textContent= total? `还有 ${total-doneN} 项未完成，结算后自动顺延到下一天`:'';
  }
  btn.onclick=()=>settleDay();
  // 重置今日打卡按钮
  const rbtn=document.getElementById('resetDayBtn');
  if(rbtn) rbtn.onclick=()=>resetDay();
}
function esc(s){return String(s).replace(/[&<>]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]));}

/* ---------- 结算：未完成顺延到次日（带二次确认） ---------- */
function settleDay(){
  const tasks=getTasks(curDate);
  const undone=tasks.filter(t=>!isDone(t.id));
  const doneN=tasks.length-undone.length;
  const next=addDays(curDate,1);
  const allDone = undone.length===0;

  // 已结算过：提示可先重置再重新结算
  if(progress.settled[curDate]){
    if(confirm('今天已经结算过了。\n若想重新结算，点“确定”先重置今日打卡，再重新勾选结算。')){
      resetDay(true);
    }
    return;
  }

  // 二次确认：清楚列出将顺延的任务，避免误点多勾导致少顺延
  let msg;
  if(allDone){
    msg=`今日 ${tasks.length} 项任务已全部完成 🎉\n\n确定结算吗？结算后计入完成进度。`;
  }else{
    msg=`今日完成 ${doneN}/${tasks.length} 项。\n\n以下 ${undone.length} 项未完成，结算后将顺延到明天：\n`
      + undone.map(t=>'· ['+t.subj+'] '+t.text).join('\n')
      + `\n\n⚠️ 若其中有你其实已完成的，请先点“重置今日打卡”重新勾选，再回来结算。\n\n确定按以上清单结算吗？`;
  }
  if(!confirm(msg)) return;

  if(!allDone && !dayMap[next]){
    alert('已是计划最后一天，无法再顺延。请直接完成剩余任务。');return;
  }
  if(!allDone){
    progress.custom[next]=progress.custom[next]||[];
    const exist=new Set((progress.custom[next]).map(t=>t.text));
    undone.forEach(t=>{
      if(!exist.has(t.text)) progress.custom[next].push({subj:t.subj,text:t.text});
    });
    progress.settled[curDate]='carry';
  }else{
    progress.settled[curDate]='all';
  }
  tasks.forEach(t=>progress.checks[t.id]=true);
  save(); renderToday();
}

/* ---------- 重置今日打卡：清空当天勾选 + 撤销结算，可重新来 ---------- */
function resetDay(silent){
  const tasks=getTasks(curDate);
  if(!silent){
    const settled=progress.settled[curDate];
    let msg='将清空「'+(curDate===todayStr()?'今天':curDate)+'」的所有勾选，恢复成未打卡状态';
    if(settled) msg+='\n（今天已结算，重置会同时撤销本次结算标记，可重新勾选后再结算）';
    msg+='。\n\n顺延到今天的任务不会被删除。\n\n确定重置吗？';
    if(!confirm(msg)) return;
  }
  tasks.forEach(t=>{ delete progress.checks[t.id]; }); // 清当天勾选
  delete progress.settled[curDate];                    // 撤销当天结算标记
  // 不动 progress.custom（顺延到今天的任务保留），也不动其他日期
  save(); renderToday(); renderMe();
  if(!silent){ const h=document.getElementById('settleHint'); if(h) h.textContent='已重置今日打卡，可重新勾选'; }
}

/* ================= 我的页渲染 ================= */
function renderMe(){
  // 倒计时
  const today=todayStr();
  let cd=diffDays(today,COUNTDOWN_TARGET);
  document.getElementById('cdNum').textContent = cd>=0?cd:0;
  // 进度条：从开始日到初试
  const total=diffDays(START_DATE,EXAM_DATE);
  let passed=diffDays(START_DATE,today);
  passed=Math.max(0,Math.min(total,passed));
  const pct=Math.round(passed/total*100);
  document.getElementById('cdBar').style.width=pct+'%';
  document.getElementById('cdBarText').textContent=`备考旅程已走过 ${pct}%（${passed}/${total} 天）`;

  // 统计（基于真实计划任务量）
  let tDone=0,tAll=0,settledDays=0;
  const subjStat={}; SUBJECTS.forEach(s=>subjStat[s.key]={done:0,all:0});
  Object.keys(progress.settled).forEach(()=>settledDays++);
  Object.keys(dayMap).forEach(date=>{
    const day=dayMap[date];
    SUBJECTS.forEach(s=>{
      const txt=subjectText(day,s.key);
      if(txt && txt.trim() && !/未启动/.test(txt)){
        subjStat[s.key].all++;
        if(progress.checks[date+'_'+s.key]) subjStat[s.key].done++;
      }
    });
  });
  // 加上顺延任务
  Object.keys(progress.custom||{}).forEach(date=>{
    (progress.custom[date]||[]).forEach((t,i)=>{
      tAll++; if(progress.checks[date+'_carry_'+i]) tDone++;
    });
  });
  SUBJECTS.forEach(s=>{tDone+=subjStat[s.key].done;tAll+=subjStat[s.key].all;});
  document.getElementById('stDone').textContent=tDone;
  document.getElementById('stRate').textContent= tAll?Math.round(tDone/tAll*100)+'%':'0%';
  document.getElementById('stSettled').textContent=settledDays;
  document.getElementById('stStreak').textContent=calcStreak();

  document.getElementById('totalBar').style.width=(tAll?Math.round(tDone/tAll*100):0)+'%';
  document.getElementById('totalDesc').textContent=`计划内共约 ${tAll} 项每日任务，已完成 ${tDone} 项`;

  // 科目分布
  const sl=document.getElementById('subjList'); sl.innerHTML='';
  SUBJECTS.forEach(s=>{
    const st=subjStat[s.key];
    const p=st.all?Math.round(st.done/st.all*100):0;
    sl.innerHTML+=`<div class="subj-row">
      <span class="subj-name" style="color:${s.color}">${s.name}</span>
      <span class="subj-bar"><span class="subj-bar-fg" style="width:${p}%;background:${s.color}"></span></span>
      <span class="subj-pct">${st.done}/${st.all}</span></div>`;
  });

  // 里程碑
  const ml=document.getElementById('msList'); ml.innerHTML='';
  const ms=Object.keys(dayMap).filter(d=>dayMap[d].milestone).sort();
  ms.forEach(d=>{
    const past=diffDays(d,today)<0;
    const hit=progress.checks[d+'_milestone']||past;
    ml.innerHTML+=`<div class="ms-item ${past?'past':''} ${hit?'hit':''}">
      <span class="ms-date">${d.slice(5)}</span>
      <span class="ms-text">${esc(dayMap[d].milestone.replace(/★/g,'').trim())}</span>
      <span class="ms-flag">${past?'已过':(diffDays(today,d)===0?'今天':'还有'+diffDays(today,d)+'天')}</span></div>`;
  });
}
function calcStreak(){
  // 连续已结算(或全部完成)的天数，从今天/昨天往回
  let d=todayStr(),n=0;
  if(!progress.settled[d]) d=addDays(d,-1);
  while(progress.settled[d]){n++;d=addDays(d,-1);}
  return n;
}

/* ================= 日历 ================= */
let calYM={y:new Date().getFullYear(),m:new Date().getMonth()};
function openCal(){calMask.classList.add('show');calSheet.classList.add('show');
  const d=parseD(curDate);calYM={y:d.getFullYear(),m:d.getMonth()};renderCal();}
function closeCal(){calMask.classList.remove('show');calSheet.classList.remove('show');}
function renderCal(){
  const{y,m}=calYM;
  document.getElementById('calTitle').textContent='选择日期';
  document.getElementById('calYM').textContent=`${y}年${m+1}月`;
  const first=new Date(y,m,1);const startDow=(first.getDay()+6)%7;
  const days=new Date(y,m+1,0).getDate();
  const grid=document.getElementById('calGrid');grid.innerHTML='';
  for(let i=0;i<startDow;i++)grid.innerHTML+='<div class="cal-cell empty"></div>';
  for(let d=1;d<=days;d++){
    const ds=y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
    const cell=document.createElement('div');
    cell.className='cal-cell';
    if(!dayMap[ds])cell.classList.add('out');
    if(ds===todayStr())cell.classList.add('today');
    if(ds===curDate)cell.classList.add('selected');
    let dots='';
    if(dayMap[ds]&&dayMap[ds].milestone)dots+='<span class="dot ms"></span>';
    const tk=getTasks(ds);
    if(tk.length&&tk.every(t=>isDone(t.id)))dots+='<span class="dot done"></span>';
    cell.innerHTML=`<span>${d}</span>${dots}`;
    cell.onclick=()=>{curDate=ds;closeCal();switchPage('today');renderToday();};
    grid.appendChild(cell);
  }
}

/* ================= 导航 & 初始化 ================= */
function switchPage(p){
  document.querySelectorAll('.page').forEach(el=>el.style.display='none');
  document.getElementById(p==='today'?'page-today':'page-me').style.display='block';
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.page===p));
  if(p==='me')renderMe(); else renderToday();
  window.scrollTo(0,0);
}
function bind(){
  document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>switchPage(t.dataset.page));
  document.getElementById('openCal').onclick=openCal;
  document.getElementById('calClose').onclick=closeCal;
  calMask.onclick=closeCal;
  document.getElementById('calPrev').onclick=()=>{calYM.m--;if(calYM.m<0){calYM.m=11;calYM.y--;}renderCal();};
  document.getElementById('calNext').onclick=()=>{calYM.m++;if(calYM.m>11){calYM.m=0;calYM.y++;}renderCal();};
  document.getElementById('jumpToday').onclick=()=>{curDate=todayStr();closeCal();renderToday();};
  document.getElementById('resetBtn').onclick=()=>{if(confirm('确定清空所有打卡进度？此操作不可恢复')){progress=initProg();save();renderToday();renderMe();}};
  document.getElementById('exportBtn').onclick=()=>{
    const blob=new Blob([JSON.stringify(progress,null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download='考研进度备份.json';a.click();};
  document.getElementById('importBtn').onclick=()=>document.getElementById('importFile').click();
  document.getElementById('importFile').onchange=e=>{
    const f=e.target.files[0];if(!f)return;const r=new FileReader();
    r.onload=()=>{try{progress=JSON.parse(r.result);save();renderToday();renderMe();alert('导入成功');}
      catch(err){alert('文件格式错误');}};r.readAsText(f);};
}
async function init(){
  try{
    const res=await fetch('data/days.json');
    DAYS=await res.json();
  }catch(e){DAYS=[];}
  DAYS.forEach(d=>dayMap[d.date]=d);
  // 若今天不在范围，默认定位到计划首日
  if(!dayMap[curDate] && DAYS.length) curDate = (parseD(todayStr())<parseD(START_DATE))?START_DATE:(DAYS[DAYS.length-1].date);
  bind(); renderToday();
}
init();
