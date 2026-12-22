/* ================= 28考研 每日执行 小程序 ================= */
const EXAM_DATE = '2027-12-18';      // 初试日
const COUNTDOWN_TARGET = '2027-12-19'; // “考研还有多少天”目标（题目指定12-19）
const START_DATE = '2026-12-22';
const STORE_KEY = 'kaoyan28_progress_v1';
const ASSET_VER = '20261222224001';   // 构建时自动替换为时间戳
const APP_VERSION='2027.6-polclean';
window.APP_VERSION=APP_VERSION;
const SUBJECTS = [
  {key:'math', name:'数一', color:'#4f6ef7'},
  {key:'cs',   name:'408', color:'#8b5cf6'},
  {key:'eng',  name:'英语', color:'#22c55e'},
  {key:'pol', name:'政治', color:'#f59e0b'},
];

let DAYS = [];            // 全部日期数据
let dayMap = {};          // date -> day
let progress = load();    // 进度数据
let curDate = todayStr(); // 当前查看日期
console.log('%c[考研App] 版本 '+APP_VERSION,'color:#4f6ef7;font-weight:bold');
/* ---- 版本水印：无条件写入，不依赖事件时序 ---- */
(function paintVer(){
  var t=APP_VERSION;
  try{ localStorage.setItem('ky_appver', t); }catch(e){}
  function put(){
    var el=document.getElementById('appver');
    if(el){ el.textContent='v'+t; el.style.color='#64748b'; el.style.fontSize='11px'; }
    var m=document.getElementById('meVer');
    if(m){ m.textContent='版本 '+t; }
  }
  put();
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',put);
  setTimeout(put,300); setTimeout(put,1200);
})();
/* 启动即清理历史 PWA 遗留的 Service Worker，避免旧缓存赖着不走 */
(function cleanupSW(){
  try{
    if('serviceWorker' in navigator){
      navigator.serviceWorker.getRegistrations().then(rs=>{if(rs.length){rs.forEach(r=>r.unregister());console.log('[考研App] 已注销残留 Service Worker '+rs.length+' 个');}}).catch(()=>{});
    }
  }catch(e){}
})();
function hardReload(){
  // 注销可能残留的 Service Worker（历史 PWA 遗留）
  if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister())).catch(()=>{});}
  if('caches' in window){caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k)))).catch(()=>{});}
  try{localStorage.removeItem('kaoyan28_days_cache');}catch(e){}
  const u=new URL(location.href); u.searchParams.set('_t',Date.now());
  location.replace(u.toString());
}
window.hardReload=hardReload;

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
  if(!raw) return '';
  // 无意义占位条目不渲染：政治“未启动/0投入”、纯休息与规划周条目、(可选)翻看类
  // 注意：仅当内容里不含真实学习动作词时才过滤，避免误伤“政治复盘(错题/背诵)”这类真任务
  const NOISE = /未启动|0投入|暂不启动|规划下周\+?休息|本周复盘\+?休息|\(可选\)|（可选）|不投入时间/;
  const REAL  = /徐涛|肖\d|肖四|肖八|腿姐|马原|史纲|毛中特|思修|时政|核心考案|错题回看|二刷|三刷/;
  if(key==='pol' && NOISE.test(raw) && !REAL.test(raw)) return '';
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
    tasks.push({id:`${date}_carry_${i}`, subj:t.subj||'顺延', subjKey:'carry', color:'#f59e0b', text:t.text,
      carry:true, from:t.from||'', sid:t.sid||''});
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
  const carried=(progress.custom[curDate]||[]).length;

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
  const rbtn=document.getElementById('resetDayBtn');
  if(rbtn) rbtn.onclick=()=>resetToday();
}
function esc(s){return String(s).replace(/[&<>]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]));}

/* ---------- 重置今日：彻底回到今日初始状态 ----------
   ① 今日所有勾选清空
   ② 清除结算标记 → 按钮恢复“结算今日任务”
   ③ 撤回“由本日结算产生”的顺延任务（按来源日期 from 精确溯源，不靠文案比对）
   不影响其它日期的历史统计 */
function resetToday(){
  const tasks=getTasks(curDate);
  const scope = curDate===todayStr() ? '今日' : curDate;
  const nCarry = carryTasksFrom(curDate).length;
  const msg =
    `确定重置 ${scope} 吗？\n\n`+
    `① 清空全部勾选（恢复未打卡）\n`+
    `② 清除结算状态，按钮恢复初始\n`+
    (nCarry ? `③ 撤回 ${nCarry} 项由本次结算顺延到次日的任务\n` : `③ 次日暂无由本日产生的顺延项\n`)+
    `\n其它日期的历史统计不受影响。`;
  if(!confirm(msg)) return;

  // ① 清空今日全部勾选（含顺延来的任务）
  tasks.forEach(t=>{delete progress.checks[t.id];});
  // ② 清除结算标记
  delete progress.settled[curDate];
  // ③ 按来源日期精确撤回次日（及后续）由本日产生的顺延项
  const removed=revokeCarry(curDate);

  save(); renderToday();
  toast(nCarry ? `已重置：勾选、结算清零，撤回 ${removed} 项顺延` : '已重置：勾选、结算清零');
}

/* 撤回由 sourceDate 结算产生的顺延任务
   —— 优先按 from 字段溯源；旧数据无 from 时回退为“来源日期推演 + 文案比对” */
function revokeCarry(sourceDate){
  const next=addDays(sourceDate,1);
  let removed=0;
  // 旧数据（无 from 字段）回退用文案比对；快照须在删 custom 前取，故同时并入 tomorrow 的旧顺延项
  // 撤回依据优先级：① from 字段（新数据）② carry 快照（本次结算存的）③ 源日任务文案（旧数据兜底）
  const srcTexts=new Set(getTasks(sourceDate).map(t=>String(t.text||'').trim()));
  ((progress.carry&&progress.carry[sourceDate])||[]).forEach(x=>srcTexts.add(String(x||'').trim()));
  (progress.custom[next]||[]).forEach(t=>{ if(!t.from) srcTexts.add(String(t.text||'').trim()); });
  [next, addDays(next,1)].forEach(date=>{
    const list=(progress.custom&&progress.custom[date])||[];
    if(!list.length) return;
    const kept=[];
    list.forEach((t,i)=>{
      const id=date+'_carry_'+i;
      const doneAlready=!!progress.checks[id];
      const hit = t.from ? (t.from===sourceDate) : (srcTexts.has(String(t.text||'').trim()));
      // 已勾选完成的顺延任务视为真实完成，保留；未完成的才撤回
      if(hit && !doneAlready){ removed++; }
      else kept.push(t);
    });
    if(kept.length) progress.custom[date]=kept; else delete progress.custom[date];
  });
  if(progress.carry) delete progress.carry[sourceDate];
  return removed;
}
function carryTasksFrom(sourceDate){
  const next=addDays(sourceDate,1);
  const list=(progress.custom&&progress.custom[next])||[];
  const srcTexts=new Set(getTasks(sourceDate).map(t=>String(t.text||'').trim()));
  return list.filter(t=> t.from ? t.from===sourceDate : srcTexts.has(String(t.text||'').trim()));
}

/* ---------- 轻量 toast ---------- */
function toast(msg){
  let el=document.getElementById('toast');
  if(!el){
    el=document.createElement('div');
    el.id='toast'; el.className='toast';
    document.body.appendChild(el);
  }
  el.textContent=msg; el.classList.add('show');
  clearTimeout(el._t);
  el._t=setTimeout(()=>el.classList.remove('show'),1800);
}

/* ---------- 结算：未完成顺延到次日 ---------- */
function settleDay(){
  const tasks=getTasks(curDate);
  const undone=tasks.filter(t=>!isDone(t.id));
  const next=addDays(curDate,1);
  const allDone = undone.length===0;
  if(!dayMap[next] && !allDone){
    alert('已是计划最后一天，无法再顺延。请直接完成剩余任务。');return;
  }
  // 二次确认：列清楚将顺延的任务，避免误点多勾导致少顺延
  if(!allDone){
    const listTxt=undone.map(t=>`  · [${t.subj}] ${t.text}`).join('\n');
    const ok=confirm(
      `今日完成 ${tasks.length-undone.length}/${tasks.length} 项。\n\n`+
      `以下 ${undone.length} 项未完成，结算后将顺延到明天：\n${listTxt}\n\n`+
      `若其中有你其实已完成的，请点“取消”→“重置今日打卡”重新勾选。\n确定按以上清单结算吗？`
    );
    if(!ok) return;
  }else if(progress.settled[curDate]){
    if(!confirm('今天已结算过。确定要按当前勾选重新结算吗？\n（如需重来，请点“重置今日打卡”）')) return;
  }

  if(!allDone){
    // 把未完成的追加到次日 custom（去重避免重复结算）
    progress.custom[next]=progress.custom[next]||[];
    const exist=new Set((progress.custom[next]).map(t=>t.text));
    undone.forEach(t=>{
      if(!exist.has(t.text)) progress.custom[next].push({subj:t.subj,text:t.text,from:curDate,sid:t.id});
    });
    // 快照：记录本次由本日产生的顺延文案，供重置时精确撤回（不依赖源列表是否被改动）
    progress.carry=progress.carry||{};
    progress.carry[curDate]=(progress.carry[curDate]||[]).concat(undone.map(t=>String(t.text||'').trim()));
    progress.settled[curDate]='carry';
  }else{
    progress.settled[curDate]='all';
  }
  // 勾选全部今日项，避免重复统计
  tasks.forEach(t=>progress.checks[t.id]=true);
  save(); renderToday();
  const btn=document.getElementById('settleBtn');
  btn.textContent = allDone?'🎉 今日全部完成！':'✓ 已结算，未完成已顺延到次日';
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
  var _mv=document.getElementById('meVer'); if(_mv)_mv.textContent='版本 '+APP_VERSION;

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

/* 强制更新按钮 */
document.addEventListener('DOMContentLoaded',function(){
  var b=document.getElementById('hardReloadBtn');
  if(b)b.addEventListener('click',function(){
    if(confirm('将清除本页缓存并重新加载最新版本，确定？')){window.hardReload&&window.hardReload();}
  });
});
