/* 名詞星圖:名詞資料由 data/starmap.js(scripts/build_starmap.py 產生)提供, 題目原文與詳解直接取 window.QUESTION_BANK */
(function(){
'use strict';
const D=window.IPAS, T=D.terms;
// 出處參照 [級別, 梯次, 科目, 題號, 題組?] → 題庫題目（含專案修正過的詳解與圖）
const BANK={};['junior','middle'].forEach(l=>(window.QUESTION_BANK[l]||[]).forEach(q=>{BANK[q.id]=q}));
const pad2=n=>String(n).padStart(2,'0');
const qidOf=x=>{const lv=x[0]==='j'?'junior':'middle';
  return x[1]==='學習指引'?'guide_'+lv+'_s'+x[2]+'_c'+x[4]+'_q'+pad2(x[3]):lv+'_'+x[1]+'_s'+x[2]+'_q'+pad2(x[3])};
const QS={};T.forEach(t=>t.q.forEach(x=>{const q=BANK[qidOf(x)];if(q)QS[x.join('|')]=q}));
// IPAS_NOTES：AI 依題目詳解整理的解題思路（terms）與兩詞怎麼一起考（pairs）；檔案不在時照常運作
const NOTES=window.IPAS_NOTES||{}, NT=NOTES.terms||{}, NP=NOTES.pairs||{};
const pairNote=(a,b)=>NP[a+'|'+b]||NP[b+'|'+a];
const POS=["概念/學習範式","資料蒐集與前處理","特徵工程","模型架構內部","模型輸出端","訓練過程","評估驗證","推論與部署","監控維運","治理與規劃"];
const CAT=["AI基礎與概念","資料處理與特徵工程","統計與資料分析","傳統機器學習演算法","模型訓練與優化","模型評估指標","深度學習架構","電腦視覺","自然語言處理","生成式AI與LLM","提示工程、RAG與Agent","MLOps與部署維運","隱私與資安","AI治理、倫理與法規","導入規劃與工具平台"];
const BATCH=['114-2','114-4','115-1','115-2','115-3','115-4','學習指引'];
const MAXN=18;                       // 星圖最多畫幾個關聯詞，其餘只列在手機清單
const LS='ipas-map-c';
const RM=matchMedia('(prefers-reduced-motion: reduce)');
const HOVERLESS=matchMedia('(hover: none)');

const by={};
T.forEach(t=>{by[t.id]=t;t.key=(t.zh+' '+t.en+' '+t.abbr).toLowerCase();t.pi=Math.max(0,POS.indexOf(t.pos));t.qk=new Set(t.q.map(x=>x.join('|')))});
// group：清單依分類(cat)、流程站(pos)分組，或空字串＝不分組；open 記哪些組展開
const st={q:'',cat:null,pos:null,lvl:'',core:false,sort:'n',sel:null,group:'cat',open:new Set()};
try{const s=JSON.parse(localStorage.getItem(LS)||'{}');
  if(s.lvl==='j'||s.lvl==='m')st.lvl=s.lvl;if(['n','imp','zh','weak'].includes(s.sort))st.sort=s.sort;if(s.sel&&by[s.sel])st.sel=s.sel;
  if(['cat','pos',''].includes(s.group))st.group=s.group;}catch(e){}
function save(){try{localStorage.setItem(LS,JSON.stringify({lvl:st.lvl,sort:st.sort,sel:st.sel,group:st.group}))}catch(e){}}
function openGroupOf(t){if(t&&st.group)st.open.add(st.group+'|'+t[st.group])}
openGroupOf(by[st.sel]);

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sc=i=>'var(--s'+i+')';
const num=n=>n.toLocaleString('en-US');
const lvOk=x=>!st.lvl||x[0]===st.lvl;
const cnt=t=>st.lvl?t.q.filter(lvOk).length:t.q.length;
function co(a,b){let n=0;for(const x of a.q)if(lvOk(x)&&b.qk.has(x.join('|')))n++;return n}
function base(){return T.filter(t=>{if(st.lvl&&!cnt(t))return false;if(st.core&&t.imp<3)return false;if(st.q&&t.key.indexOf(st.q)<0)return false;return true})}
function srcLabel(x){const lv=x[0]==='m'?'中':'初';const s=x[1]==='學習指引'?'指引':x[1];return lv+' '+s+' 科'+x[2]+(x[4]?' 第'+x[4]+'組':'')+' #'+x[3]}
const TQ=new Set(T.flatMap(t=>t.q.map(x=>x.join('|')))).size;

/* ---------- 我的熟練度：作答紀錄由 app.js 提供（window.QuizApp） ---------- */
const QA=window.QuizApp;
// 名詞 id → {seen 做過幾題, total 共幾題, wrong 錯題本幾題, acc 答對率, lv 3 弱點／2 不穩／1 已掌握}
let MS=new Map();
const LVNAME={3:'弱點',2:'不穩',1:'已掌握'};
function calcMastery(){
  MS=new Map();if(!QA)return;const P=QA.progress();
  T.forEach(t=>{const qs=practicePool(t);let seen=0,wrong=0,n=0,c=0;
    qs.forEach(q=>{const r=P[q.id];if(!r||!r.n)return;seen++;n+=r.n;c+=r.c;if(QA.status(q.id)==='wrong')wrong++});
    if(!seen)return;
    const acc=c/n,lv=wrong>=2||acc<.6?3:wrong||acc<.85?2:1;
    MS.set(t.id,{seen,total:qs.length,wrong,acc,lv})});
}
// 弱的排前面：等級 → 錯題數 → 答對率；沒做過的排最後
function weakCmp(a,b){const x=MS.get(a.id),y=MS.get(b.id);
  if(!x||!y)return (y?1:0)-(x?1:0)||cnt(b)-cnt(a);
  return y.lv-x.lv||y.wrong-x.wrong||x.acc-y.acc||y.seen-x.seen}
function weakTerms(){return T.filter(t=>{const m=MS.get(t.id);return m&&(m.lv===3||m.wrong>0)}).sort(weakCmp)}
const pct=a=>Math.round(a*100)+'%';
function msTag(t){const m=MS.get(t.id);if(!m)return '';
  return '<i class="ms" data-lv="'+m.lv+'" title="'+LVNAME[m.lv]+'：做過 '+m.seen+' 題、答對率 '+pct(m.acc)+(m.wrong?'、錯題 '+m.wrong+' 題':'')+'"></i>'}

/* ---------- 報頭裝飾 ---------- */
(function(){const R=[56,96,136];let s='<svg class="orbits" viewBox="0 0 320 320" aria-hidden="true">';
  R.forEach((r,i)=>{s+='<circle cx="160" cy="160" r="'+r+'" fill="none" stroke="rgba(246,241,228,.18)"'+(i===1?' stroke-dasharray="2 6"':'')+'/>'});
  POS.forEach((p,i)=>{const r=R[i%3],a=i*2.4+.5;
    s+='<line x1="160" y1="160" x2="'+(160+r*Math.cos(a)).toFixed(1)+'" y2="'+(160+r*Math.sin(a)).toFixed(1)+'" style="stroke:var(--s'+i+')" stroke-opacity=".4" stroke-width="'+(3-i%3)+'"/>'});
  POS.forEach((p,i)=>{const r=R[i%3],a=i*2.4+.5;
    s+='<circle cx="'+(160+r*Math.cos(a)).toFixed(1)+'" cy="'+(160+r*Math.sin(a)).toFixed(1)+'" r="'+(5+(i%3)*2)+'" style="fill:var(--s'+i+')"/>'});
  $('orbits').innerHTML=s+'<circle cx="160" cy="160" r="15" fill="#ffd95a"/></svg>';})();

/* ---------- 流程地圖（泡泡矩陣）＋ 流程十站 ---------- */
function drawMatrix(rows){
  const m={},rt={},ct={};let mx=1;
  rows.forEach(t=>{const k=t.cat+'|'+t.pi;m[k]=(m[k]||0)+1;rt[t.cat]=(rt[t.cat]||0)+1;ct[t.pi]=(ct[t.pi]||0)+1;if(m[k]>mx)mx=m[k]});
  const pi=st.pos?POS.indexOf(st.pos):-1;
  let h='<div class="mx-corner">分類＼站</div>';
  POS.forEach((p,i)=>{h+='<button type="button" class="mx-col'+(pi===i?' on':'')+'" data-pos="'+esc(p)+'" style="--c:'+sc(i)+'" title="第 '+(i+1)+' 站 · '+esc(p)+'（'+(ct[i]||0)+' 個）"><b>'+(i+1)+'</b><span>'+esc(p)+'</span></button>'});
  h+='<div class="mx-sumh">計</div>';
  CAT.forEach(c=>{
    h+='<button type="button" class="mx-row'+(st.cat===c?' on':'')+'" data-cat="'+esc(c)+'">'+esc(c)+'</button>';
    POS.forEach((p,i)=>{const v=m[c+'|'+i]||0;const dim=(st.cat&&st.cat!==c)||(pi>=0&&pi!==i);
      if(!v){h+='<span class="mx-cell z'+(dim?' dim':'')+'"><i></i></span>';return}
      const d=Math.round(8+Math.sqrt(v/mx)*24);
      h+='<button type="button" class="mx-cell'+(dim?' dim':'')+(st.cat===c&&pi===i?' on':'')+'" data-cat="'+esc(c)+'" data-pos="'+esc(p)+'" style="--c:'+sc(i)+';--d:'+d+'px" title="'+esc(c+' × '+p+'：'+v+' 個名詞')+'"><i>'+(d>=22?'<em>'+v+'</em>':'')+'</i></button>'});
    h+='<span class="mx-sum">'+(rt[c]||0)+'</span>';
  });
  $('mx').innerHTML=h;
  const cm=Math.max(1,...POS.map((p,i)=>ct[i]||0));
  $('spec').innerHTML=POS.map((p,i)=>'<li><button type="button" class="sp'+(pi===i?' on':'')+'" data-pos="'+esc(p)+'" style="--c:'+sc(i)+';--w:'+((ct[i]||0)/cm*100).toFixed(1)+'%"><b>'+(i+1)+'</b><span>'+esc(p)+'</span><span class="ct">'+(ct[i]||0)+'</span></button></li>').join('');
}

/* ---------- 主渲染 ---------- */
function render(){
  calcMastery();drawWeak();
  const b=base();drawMatrix(b);
  const rows=b.filter(t=>(!st.cat||t.cat===st.cat)&&(!st.pos||t.pos===st.pos));
  rows.sort(st.sort==='weak'?weakCmp:st.sort==='zh'?(a,c)=>a.zh.localeCompare(c.zh,'zh-Hant'):
    st.sort==='imp'?(a,c)=>c.imp-a.imp||cnt(c)-cnt(a):(a,c)=>cnt(c)-cnt(a)||c.imp-a.imp);
  const fon=[];
  if(st.cat)fon.push('<button type="button" data-clear="cat">分類：'+esc(st.cat)+' ✕</button>');
  if(st.pos)fon.push('<button type="button" data-clear="pos">站：'+esc(st.pos)+' ✕</button>');
  $('fon').innerHTML=fon.length?'篩選中 '+fon.join(''):'';
  $('stats').innerHTML='<div><b>'+num(T.length)+'</b><span>名詞</span></div><div><b>'+num(TQ)+'</b><span>題出處</span></div><div><b>'+num(rows.length)+'</b><span>筆符合</span></div>';
  if(!st.sel||!rows.some(t=>t.id===st.sel)){st.sel=rows.length?rows[0].id:null;openGroupOf(by[st.sel])}
  listRows=rows;drawList();
  showTerm();markSel();
}
let listRows=[];
const CHEV='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5"/></svg>';
function itemHTML(t){
  return '<div class="item" role="option" tabindex="0" aria-selected="false" data-id="'+t.id+'" style="--c:'+sc(t.pi)+'" title="'+esc(t.en)+'"><i class="dot"></i><span class="zh">'+esc(t.zh)+
    (t.abbr&&t.abbr!==t.zh?'<small>'+esc(t.abbr)+'</small>':'')+'<i class="imp" title="重要度 '+t.imp+'/3">'+'•••'.slice(0,t.imp)+'</i>'+msTag(t)+'</span><span class="n">'+cnt(t)+'</span></div>';
}
/* ---------- 我的弱點名詞卡 ---------- */
const WEAK_N=10,WEAK_PRACTICE=5;
function drawWeak(){
  const el=$('weak');if(!el)return;
  const head='<div class="ch"><h2>我的弱點名詞</h2><p>依你在「隨機 20 題」與名詞練習的作答紀錄計算；名詞清單裡的小圓點：<i class="ms" data-lv="3"></i>弱點 <i class="ms" data-lv="2"></i>不穩 <i class="ms" data-lv="1"></i>已掌握。</p></div>';
  if(!MS.size){el.innerHTML=head+'<p class="wk-empty">還沒有作答紀錄。先去刷幾輪題目，這裡會列出你最常答錯的名詞，並可以一鍵針對它們練習。</p>'+
    '<button type="button" class="btn small primary" data-act="toquiz">去刷題</button>';return}
  const c={3:0,2:0,1:0};MS.forEach(m=>c[m.lv]++);
  const w=weakTerms(),top=w.slice(0,WEAK_N);
  const sum='<p class="wk-sum">已練過 <b>'+MS.size+'</b> 個名詞：弱點 <b class="l3">'+c[3]+'</b>・不穩 <b class="l2">'+c[2]+'</b>・已掌握 <b class="l1">'+c[1]+'</b></p>';
  if(!top.length){el.innerHTML=head+sum+'<p class="wk-empty">目前沒有弱點名詞，錯題都清掉了，繼續保持！</p>';return}
  el.innerHTML=head+sum+'<div class="wk-list">'+top.map(t=>{const m=MS.get(t.id);
    return '<button type="button" class="wk" data-id="'+t.id+'" style="--c:'+sc(t.pi)+'"><i class="ms" data-lv="'+m.lv+'"></i><span>'+esc(t.zh)+'</span><em>'+
      (m.wrong?'錯 '+m.wrong+' 題・':'')+'答對 '+pct(m.acc)+'</em></button>'}).join('')+'</div>'+
    '<button type="button" class="btn primary" data-act="weakpractice">練最弱的 '+Math.min(WEAK_PRACTICE,w.length)+' 個名詞</button>'+
    (w.length>WEAK_N?'<span class="wk-more">另有 '+(w.length-WEAK_N)+' 個，清單排序選「依熟練度」可全部看到</span>':'');
}
function weakPractice(){
  const ts=weakTerms().slice(0,WEAK_PRACTICE),seen=new Set(),pool=[];
  ts.forEach(t=>practicePool(t).forEach(q=>{if(!seen.has(q.id)){seen.add(q.id);pool.push(q)}}));
  if(pool.length&&QA)QA.startCustom(pool,'弱點名詞：'+ts.map(t=>t.zh).join('、'));
}
function drawList(){
  const rows=listRows,g=st.group;
  $('lcount').textContent=rows.length+' 個名詞 · 右側＝題數';
  $('lgroup').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===g));
  let L;
  if(!rows.length)L='<div class="empty">沒有符合的名詞，換個關鍵字或清除篩選</div>';
  else if(!g)L=rows.map(itemHTML).join('');
  else{
    const groups=(g==='cat'?CAT:POS).map((k,i)=>({k,i,list:rows.filter(t=>t[g]===k)})).filter(x=>x.list.length);
    // 搜尋中、或只剩一組時全部攤開，不用再點
    const all=!!st.q||groups.length===1;
    L=groups.map(({k,i,list})=>{
      const open=all||st.open.has(g+'|'+k);
      return '<div class="grp'+(open?' open':'')+'"><button type="button" class="gh" data-k="'+esc(k)+'" aria-expanded="'+open+'"'+(g==='pos'?' style="--c:'+sc(i)+'"':'')+'>'+
        (g==='pos'?'<b>'+(i+1)+'</b>':'<i></i>')+'<span>'+esc(k)+'</span><span class="gc">'+list.length+'</span>'+CHEV+'</button>'+
        (open?'<div class="gb">'+list.map(itemHTML).join('')+'</div>':'')+'</div>'}).join('');
  }
  $('list').innerHTML=L;markSel();
}
function markSel(){document.querySelectorAll('.item').forEach(e=>{const on=e.dataset.id===st.sel;e.classList.toggle('sel',on);e.setAttribute('aria-selected',on)})}
function swap(el){if(RM.matches)return;el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap')}

function showTerm(){
  const t=by[st.sel];
  if(!t){
    $('term').innerHTML='<div class="empty">左邊挑一個名詞，這裡會顯示它的位置、一句話解釋與考場用法。</div>';
    $('tstat').innerHTML='';$('gsvg').innerHTML='';$('ginfo').innerHTML='';$('gtiers').innerHTML='';$('ghint').textContent='';
    $('qlist').innerHTML='';$('qhint').textContent='';cur=null;return}
  save();termCard(t);statCard(t);drawGraph(t);drawQuestions(t);
}

function termCard(t){
  const el=$('term');el.style.setProperty('--c',sc(t.pi));
  el.innerHTML='<div class="tk"><span class="stchip">第 '+(t.pi+1)+' 站 · '+esc(t.pos)+'</span><span class="catchip">'+esc(t.cat)+'</span><span class="stars" title="重要度 '+t.imp+'/3">'+'★★★'.slice(0,t.imp)+'<s>'+'★★★'.slice(t.imp)+'</s></span></div>'+
    '<h2 class="tname">'+esc(t.zh)+'</h2>'+
    '<p class="ten">'+esc(t.en)+(t.abbr&&t.abbr!==t.en?'<b>'+esc(t.abbr)+'</b>':'')+'</p>'+
    '<div class="rail" aria-hidden="true">'+POS.map((p,i)=>'<i class="'+(i===t.pi?'on':'')+'" style="--c:'+sc(i)+'" title="'+(i+1)+' '+esc(p)+'"></i>').join('')+'</div>'+
    '<p class="tone">'+esc(t.one)+'</p>'+
    '<div class="ttip"><b>考場用法</b><p>'+esc(t.tip)+'</p>'+thinkHTML(NT[t.id])+'</div>';
  swap(el);
}
function thinkHTML(n){
  if(!n)return '';
  return '<dl class="think"><dt>怎麼問</dt><dd>'+esc(n.ask)+'</dd><dt>關鍵判斷</dt><dd>'+esc(n.key)+'</dd><dt>常見陷阱</dt><dd>'+esc(n.trap)+'</dd></dl>'+
    (n.basis==='def'?'<p class="basis">題庫沒有這個名詞的題目原文，以上依定義整理。</p>':'');
}
function relOf(t){return t.rel.map(i=>by[i]).filter(Boolean).map(r=>({t:r,c:co(t,r)})).sort((a,b)=>b.c-a.c||cnt(b.t)-cnt(a.t))}
function statCard(t){
  const el=$('tstat');el.style.setProperty('--c',sc(t.pi));
  const j=t.q.filter(x=>x[0]==='j').length,m=t.q.length-j,tot=Math.max(1,j+m);
  const rel=relOf(t),top=rel[0];
  el.innerHTML='<div class="big"><span class="n">'+cnt(t)+'</span><span class="u">題</span></div>'+
    '<p class="cap">在'+(st.lvl==='j'?'初級':st.lvl==='m'?'中級':'歷屆')+'試題中出現</p>'+
    '<div class="lsplit"><span>初級</span><span class="bar"><i style="--w:'+(j/tot*100)+'%"></i></span><b>'+j+'</b>'+
    '<span>中級</span><span class="bar"><i style="--w:'+(m/tot*100)+'%"></i></span><b>'+m+'</b></div>'+
    '<dl class="sdl"><dt>關聯詞</dt><dd>'+rel.length+' 個</dd><dt>最常同題</dt><dd>'+
    (top&&top.c?'<button type="button" data-id="'+top.t.id+'">'+esc(top.t.zh)+'</button><em>×'+top.c+'</em>':'—')+'</dd>'+
    myHTML(t)+'</dl>'+practiceHTML(t);
  swap(el);
}
// 練這個名詞的題：依目前級別篩選，從含這個名詞的題目抽 min(20, 題池) 題
function practicePool(t){const seen=new Set();return t.q.filter(lvOk).map(x=>QS[x.join('|')]).filter(q=>q&&!seen.has(q.id)&&seen.add(q.id))}
function myHTML(t){
  const m=MS.get(t.id);
  if(!m)return '<dt>你的作答</dt><dd>還沒做過</dd>';
  return '<dt>你的作答</dt><dd><span class="ms-chip" data-lv="'+m.lv+'">'+LVNAME[m.lv]+'</span> 做過 '+m.seen+'/'+m.total+' 題・答對 '+pct(m.acc)+
    (m.wrong?'・錯題 '+m.wrong+' 題':'')+'</dd>';
}
function practiceHTML(t){
  const n=practicePool(t).length,size=(QA&&QA.QUIZ_SIZE)||20,m=MS.get(t.id),k=Math.min(size,n);
  const how=m&&m.wrong?'抽 '+k+' 題，你的 '+m.wrong+' 題錯題優先':m&&m.seen<n?'抽 '+k+' 題，沒做過的優先':'隨機抽 '+k+' 題';
  return '<button type="button" class="practice" data-practice="'+t.id+'"'+(n?'':' disabled')+'>練這個名詞的題'+
    '<small>'+(n?'從 '+n+' 題'+how:'這個級別沒有題目')+'</small></button>';
}

/* ---------- 關聯星圖 ---------- */
let cur=null;
// 用 canvas 量實際字寬（字型載入後會重畫一次星圖），標籤和數字圓牌才不會擠在一起
const MEAS=document.createElement('canvas').getContext('2d');
function textW(s,fs,font){MEAS.font=(font||'500 '+fs+'px "Noto Sans TC","Microsoft JhengHei",sans-serif');return MEAS.measureText(s).width+1}
function fit(s,fs,maxW,font){if(textW(s,fs,font)<=maxW)return s;let o='';for(const ch of s){if(textW(o+ch+'…',fs,font)>maxW)break;o+=ch}return o+'…'}
const F_CENTER='900 17px "Chiron Sung HK","Noto Serif TC",serif',F_BADGE='600 11px "IBM Plex Mono",monospace';
// 分圈門檻取自這個名詞自己的同題次數：有同題的前三分之一進內圈，其餘有同題的在中圈，從未同題的在外圈
function tiersOf(cs){
  const nz=cs.filter(c=>c>0).sort((a,b)=>b-a),g=[];
  if(nz.length){
    const hi=Math.max(2,nz[Math.ceil(nz.length/3)-1]);
    if(nz[0]>=hi)g.push({min:hi,max:Infinity,label:'同題 ≥'+hi+' 次',short:'≥'+hi+' 次'});
    g.push({min:1,max:hi-1,label:hi-1===1?'同題 1 次':'同題 1–'+(hi-1)+' 次',short:hi-1===1?'1 次':'1–'+(hi-1)+' 次'});
  }
  g.push({min:0,max:0,label:'未同題 · 語意相關',short:'0 次'});
  return g;
}
const RING_NAMES={1:['同一圈'],2:['內圈','外圈'],3:['內圈','中圈','外圈']};

function drawGraph(t){
  const all=relOf(t),rel=all.slice(0,MAXN),extra=all.length-rel.length;
  const groups=rel.length?tiersOf(rel.map(r=>r.c)).map(g=>Object.assign(g,{nodes:rel.filter(r=>r.c>=g.min&&r.c<=g.max)})).filter(g=>g.nodes.length):[];
  cur={t,rel,groups,pv:null,pin:null,map:new Map(all.map(r=>[r.t.id,r]))};
  $('ghint').textContent=rel.length?'越靠近中心＝越常和「'+t.zh+'」出現在同一題；滑過節點看兩者怎麼一起考，點一下固定說明，再點一次跳過去'+(extra>0?'；另有 '+extra+' 個較疏遠的未畫出':'')+'。':'';
  drawTiers(t,all);
  if(!rel.length){$('gsvg').innerHTML='<div class="gempty">這個名詞沒有標註關聯詞。</div>';$('ginfo').innerHTML=legendHTML();return}

  // 幾何：每圈是橢圓（橫向較寬，因為標籤是橫的），圈半徑依節點數撐開
  const FS=13,PH=28,K=1.6;
  rel.forEach(r=>{r.lab=fit(r.t.zh,FS,92);r.w=Math.round(textW(r.lab,FS)+(r.c?(r.c>9?56:52):32))});
  const maxHalf=Math.max(...rel.map(r=>r.w))/2;
  const clab=fit(t.zh,17,150,F_CENTER),cw=Math.round(textW(clab,17,F_CENTER)+40),chh=48;
  let prev=0;
  groups.forEach((g,k)=>{
    const need=g.nodes.reduce((s,r)=>s+r.w+18,0)*.72/(2*Math.PI*Math.sqrt((K*K+1)/2));
    let ry=Math.max(k?prev+62:72,need);
    if(k===0){const clear=chh/2+PH/2+6;ry=Math.max(ry,clear+12);
      while(ry*K*Math.sqrt(Math.max(0,1-Math.pow(clear/ry,2)))<cw/2+maxHalf+8)ry+=4;}
    g.ry=ry;g.rx=ry*K;prev=ry;
  });
  const outer=groups[groups.length-1];
  const W=Math.ceil(2*(outer.rx+maxHalf+16)),H=Math.ceil(2*(outer.ry+PH/2+14)),cx=W/2,cy=H/2;

  // 每圈右側留一個缺口放刻度牌；圈內依流程站排序，顏色會沿圈順著流動
  const nodes=[];
  groups.forEach((g,k)=>{
    const gap=2*Math.asin(Math.min(.9,32/g.ry)),lo=gap/2,span=2*Math.PI-gap;
    g.nodes.sort((a,b)=>a.t.pi-b.t.pi||b.c-a.c);
    const n=g.nodes.length,ph=n>1&&k%2?.25:0;
    g.nodes.forEach((r,i)=>{Object.assign(r,{k,rx:g.rx,ry:g.ry,lo:lo+.03,hi:lo+span-.03,a:lo+(i+.5+ph)*span/n});nodes.push(r)});
  });
  // 簡單的鬆弛：重疊的標籤沿著自己的圈往兩側推開
  const place=r=>{r.x=cx+r.rx*Math.cos(r.a);r.y=cy+r.ry*Math.sin(r.a)};
  for(let it=0;it<300;it++){
    nodes.forEach(place);let any=false;
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
      const a=nodes[i],b=nodes[j];
      const ox=(a.w+b.w)/2+8-Math.abs(a.x-b.x),oy=PH+6-Math.abs(a.y-b.y);
      if(ox<=0||oy<=0)continue;any=true;
      const px=Math.min(ox,oy)*.3+1,dir=a.a<=b.a?1:-1;
      a.a=Math.min(a.hi,Math.max(a.lo,a.a-dir*px/(a.ry*1.25)));
      b.a=Math.min(b.hi,Math.max(b.lo,b.a+dir*px/(b.ry*1.25)));
    }
    if(!any)break;
  }
  nodes.forEach(place);

  const f=n=>n.toFixed(1);
  let s='<svg viewBox="0 0 '+W+' '+H+'" style="max-width:'+Math.round(W*1.12)+'px;--cx:'+f(cx)+'px;--cy:'+f(cy)+'px" role="group" aria-label="'+esc(t.zh)+' 的關聯星圖"'+(RM.matches?'':' class="pre"')+'>';
  s+='<defs><radialGradient id="halo"><stop offset="0" style="stop-color:var(--s'+t.pi+')" stop-opacity=".16"/><stop offset="1" style="stop-color:var(--s'+t.pi+')" stop-opacity="0"/></radialGradient></defs>';
  s+='<ellipse cx="'+f(cx)+'" cy="'+f(cy)+'" rx="'+f(outer.rx)+'" ry="'+f(outer.ry)+'" fill="url(#halo)"/>';
  groups.forEach(g=>{s+='<ellipse class="ring" cx="'+f(cx)+'" cy="'+f(cy)+'" rx="'+f(g.rx)+'" ry="'+f(g.ry)+'"/>'});
  nodes.forEach(r=>{s+='<line class="edge'+(r.c?'':' dash')+'" data-id="'+r.t.id+'" x1="'+f(cx)+'" y1="'+f(cy)+'" x2="'+f(r.x)+'" y2="'+f(r.y)+'" style="--c:'+sc(r.t.pi)+(r.c?';stroke-width:'+(1.4+Math.min(7,r.c*.9)).toFixed(1):'')+'"/>'});
  groups.forEach(g=>{const bw=Math.round(textW(g.short,11,F_BADGE)+18);
    s+='<g class="rbadge" transform="translate('+f(cx+g.rx)+' '+f(cy)+')"><rect x="'+(-bw/2)+'" y="-10" width="'+bw+'" height="20" rx="10"/><text y="4">'+esc(g.short)+'</text></g>'});
  s+='<g class="center" style="--c:'+sc(t.pi)+'" transform="translate('+f(cx)+' '+f(cy)+')"><title>'+esc(t.zh)+'</title><rect x="'+(-cw/2)+'" y="'+(-chh/2)+'" width="'+cw+'" height="'+chh+'" rx="'+(chh/2)+'"/><text y="6">'+esc(clab)+'</text></g>';
  nodes.forEach((r,i)=>{const w=r.w,x0=-w/2;
    s+='<g class="node" tabindex="0" role="button" data-id="'+r.t.id+'" aria-label="'+esc(r.t.zh+'，同題 '+r.c+' 次')+'" style="--c:'+sc(r.t.pi)+';--x:'+f(r.x)+'px;--y:'+f(r.y)+'px;--dl:'+(i*28)+'ms">'+
      '<title>'+esc(r.t.zh+'｜'+r.t.one)+'</title>'+
      '<rect class="pill" x="'+x0+'" y="'+(-PH/2)+'" width="'+w+'" height="'+PH+'" rx="'+(PH/2)+'"/>'+
      '<circle class="pdot" cx="'+(x0+13)+'" cy="0" r="4.5"/>'+
      '<text class="lb" x="'+(x0+23)+'" y="4.6">'+esc(r.lab)+'</text>'+
      (r.c?'<circle class="bd" cx="'+(w/2-15)+'" cy="0" r="'+(r.c>9?11:10)+'"/><text class="bn" x="'+(w/2-15)+'" y="4">'+r.c+'</text>':'')+
      '</g>'});
  s+='</svg>';
  const box=$('gsvg');box.innerHTML=s;
  $('ginfo').innerHTML=legendHTML();
  const svg=box.querySelector('svg');
  if(svg.classList.contains('pre')){
    requestAnimationFrame(()=>requestAnimationFrame(()=>{svg.classList.remove('pre');
      setTimeout(()=>svg.classList.add('ready'),700+nodes.length*28)}));
  }else svg.classList.add('ready');
}
function drawTiers(t,all){
  if(!all.length){$('gtiers').innerHTML='';return}
  const gs=tiersOf(all.slice(0,MAXN).map(r=>r.c)).map(g=>Object.assign({},g,{nodes:all.filter(r=>r.c>=g.min&&r.c<=g.max)})).filter(g=>g.nodes.length);
  const names=RING_NAMES[gs.length];
  $('gtiers').innerHTML=gs.map((g,k)=>'<div class="tier"><h4><span>'+esc(g.label)+'</span>'+names[k]+'</h4><ul>'+
    g.nodes.map(r=>{const n=r.c&&pairNote(t.id,r.t.id);
      return '<li><button type="button" data-id="'+r.t.id+'" style="--c:'+sc(r.t.pi)+'"><i></i><span class="nm">'+esc(r.t.zh)+'</span><em>'+(r.c?'×'+r.c:'')+'</em><small>'+esc(n?n.how:r.t.one)+'</small></button></li>'}).join('')+'</ul></div>').join('');
}
function legendHTML(){
  const gs=cur?cur.groups:[],names=RING_NAMES[gs.length]||[];
  return '<p class="gi-k">怎麼看</p><ul class="gl">'+
    '<li><svg class="glico" viewBox="0 0 40 28"><ellipse cx="20" cy="14" rx="18" ry="12"/><ellipse cx="20" cy="14" rx="9" ry="6"/><circle cx="20" cy="14" r="3"/></svg><span>越靠內圈＝越常和中心名詞<b>出現在同一題</b></span></li>'+
    '<li><svg class="glico" viewBox="0 0 40 28"><line x1="4" y1="8" x2="36" y2="8" style="stroke-width:6"/><line x1="4" y1="20" x2="36" y2="20" style="stroke-width:1.6"/></svg><span>線越粗、圓牌數字越大＝同題次數越多</span></li>'+
    '<li><svg class="glico" viewBox="0 0 40 28"><line class="d" x1="4" y1="14" x2="36" y2="14"/></svg><span>虛線＝語意相關，但題庫裡沒有同題出現</span></li></ul>'+
    (gs.length?'<p class="gi-k">這張圖的圈</p><ul class="gr">'+gs.map((g,k)=>'<li><span>'+names[k]+'</span>'+esc(g.label)+'<b>'+g.nodes.length+'</b></li>').join('')+'</ul>':'')+
    '<p class="gi-k">顏色＝流程站</p><ol class="gst">'+POS.map((p,i)=>'<li style="--c:'+sc(i)+'"><i></i>'+(i+1)+' '+esc(p)+'</li>').join('')+'</ol>';
}
function preview(id){
  if(!cur)return;const r=cur.map.get(id);if(!r)return;cur.pv=id;
  const t=cur.t,x=r.t;
  $('ginfo').innerHTML='<button type="button" class="gback" data-act="legend">← 回到圖例</button><br>'+
    '<span class="stchip" style="--c:'+sc(x.pi)+'">第 '+(x.pi+1)+' 站 · '+esc(x.pos)+'</span>'+
    '<h3 class="pv-n">'+esc(x.zh)+'</h3><p class="pv-en">'+esc(x.en)+(x.abbr&&x.abbr!==x.en?' · '+esc(x.abbr):'')+'</p>'+
    '<p class="pv-one">'+esc(x.one)+'</p>'+pairHTML(t,x,r.c)+
    '<button type="button" class="pv-go" data-id="'+x.id+'" style="--c:'+sc(x.pi)+'">跳到「'+esc(x.zh)+'」 →</button>';
  const svg=$('gsvg').querySelector('svg');if(!svg)return;
  svg.classList.add('focus');
  svg.querySelectorAll('.node,.edge').forEach(n=>n.classList.toggle('on',n.dataset.id===id));
}
// 兩詞怎麼一起考：說明、要注意、同題的題目（點了會在下方習題清單展開那題）
function pairHTML(t,x,c){
  const st2='style="--c:'+sc(x.pi)+'"';
  if(!c)return '<p class="pv-co" '+st2+'>題庫裡沒有和「'+esc(t.zh)+'」同題出現，屬語意相關。</p>';
  const n=pairNote(t.id,x.id);
  const refs=t.q.filter(q=>lvOk(q)&&x.qk.has(q.join('|'))&&QS[q.join('|')]);
  return '<div class="pv-pair" '+st2+'><h4>怎麼一起考<em>同題 '+c+' 次</em></h4>'+
    '<p class="pv-how">'+(n?esc(n.how):'還沒有整理這組的說明。')+'</p>'+
    (n&&n.watch&&n.watch.length?'<h4>要注意</h4><ul class="pv-watch">'+n.watch.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'')+
    (refs.length?'<h4>同題的題目</h4><div class="pv-qs">'+refs.map(q=>'<button type="button" data-q="'+esc(q.join('|'))+'">'+esc(srcLabel(q))+'</button>').join('')+'</div>':'')+
    (n&&n.basis==='def'?'<p class="basis">同題的題目都沒有原文，這段依兩詞定義推論。</p>':'')+'</div>';
}
function openQuestion(k){
  const d=$('qlist').querySelector('details.q[data-k="'+CSS.escape(k)+'"]');if(!d)return;
  d.open=true;d.scrollIntoView({behavior:RM.matches?'auto':'smooth',block:'center'});
  d.classList.add('flash');setTimeout(()=>d.classList.remove('flash'),1600);
}
function showLegend(){
  if(cur){cur.pv=null;cur.pin=null}$('ginfo').innerHTML=legendHTML();
  const svg=$('gsvg').querySelector('svg');if(svg){svg.classList.remove('focus');svg.querySelectorAll('.on').forEach(n=>n.classList.remove('on'))}
}

/* ---------- 出現習題 ---------- */
function hlRe(t){
  const seen=new Set(),alts=[];
  [t.zh,t.abbr,t.en].forEach(s=>{s=(s||'').trim();if(s.length<2)return;const k=s.toLowerCase();if(seen.has(k))return;seen.add(k);
    let p=esc(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    if(/^[\x20-\x7e]+$/.test(s))p='(?<![A-Za-z])'+p+'(?![A-Za-z])';
    alts.push({p,l:s.length})});
  if(!alts.length)return null;
  alts.sort((a,b)=>b.l-a.l);
  return new RegExp('('+alts.map(a=>a.p).join('|')+')','gi');
}
const hl=(s,re)=>{const e=esc(s);return re?e.replace(re,'<mark>$1</mark>'):e};
// 詳解：解題思路（官方解析或 AI）＋ 勘誤/疑義/時效提醒 ＋ 逐選項辨析
function exHTML(ex,re){
  if(!ex||!ex.approach)return '<div class="ex"><div>尚無詳解。</div></div>';
  let h='<div class="ex"><div><strong>'+(ex.source==='official'?'官方解析':'解題思路')+'</strong>'+hl(ex.approach,re)+'</div>';
  if(ex.errata)h+='<div class="exn"><strong>官方勘誤</strong>'+hl(ex.errata,re)+'</div>';
  if(ex.note)h+='<div class="exn"><strong>答案疑義</strong>'+hl(ex.note,re)+'</div>';
  if(ex.timeliness)h+='<div class="exn timely"><strong>時效提醒</strong>'+hl(ex.timeliness,re)+'</div>';
  const o=ex.options||{},ks=Object.keys(o).sort();
  if(ks.length)h+='<div><strong>選項辨析</strong><ul class="exo">'+ks.map(k=>'<li><b>'+esc(k)+'</b><span>'+hl(o[k],re)+'</span></li>').join('')+'</ul></div>';
  return h+'</div>';
}
const imgTag=(src,alt)=>'<img loading="lazy" src="'+esc(src)+'" alt="'+esc(alt)+'">';
function qItem(x,re){
  const q=QS[x.join('|')],lab=srcLabel(x),figs=q.figures||[];
  const snip=q.stem.length>42?q.stem.slice(0,42)+'…':q.stem;
  const figAt=pos=>figs.filter(f=>f.position===pos).map(f=>imgTag(f.src,lab+' 附圖')).join('');
  const stemImgs=figAt('stem'),endImgs=figAt('end');
  const c=q.context;
  const ctxImgs=c?(c.figures||[]).map(s=>imgTag(s,lab+' 題組附圖')).join(''):'';
  const ctx=c?'<details class="ctx"><summary>題組情境（'+c.text.length+' 字'+(ctxImgs?'，含圖':'')+'）</summary><div>'+hl(c.text,re)+(ctxImgs?'<div class="imgs">'+ctxImgs+'</div>':'')+'</div></details>':'';
  const opts=Object.keys(q.options).sort().map(k=>{const oi=figAt('option:'+k);
    return '<li'+(q.answer===k?' class="right"':'')+'><b>'+esc(k)+'</b><span>'+hl(q.options[k],re)+(oi?'<span class="imgs">'+oi+'</span>':'')+'</span></li>'}).join('');
  return '<details class="q" data-k="'+esc(x.join('|'))+'"><summary><span class="src">'+esc(lab)+'</span><span class="sn">'+hl(snip,re)+'</span><span class="chev" aria-hidden="true"></span></summary>'+
    '<div class="qb"><p class="qmeta">'+esc(q.subject_name)+' · '+(x[0]==='m'?'中級':'初級')+'</p>'+ctx+
    '<p class="stem">'+hl(q.stem,re)+'</p>'+(stemImgs?'<div class="imgs">'+stemImgs+'</div>':'')+
    '<ol class="opts">'+opts+'</ol>'+(endImgs?'<div class="imgs">'+endImgs+'</div>':'')+
    '<button type="button" class="reveal" aria-expanded="false">看答案</button>'+
    '<div class="ans" hidden><p class="akey">正解<b>'+esc(q.answer)+'</b></p>'+exHTML(q.explanation,re)+'</div></div></details>';
}
const bIdx=b=>{const i=BATCH.indexOf(b);return i<0?99:i};
function drawQuestions(t){
  const qs=t.q.filter(lvOk),re=hlRe(t);
  const have=qs.filter(x=>QS[x.join('|')]).length;
  $('qhint').textContent=qs.length?'共 '+qs.length+' 題，'+have+' 題有原文；點題目展開，答案預設遮住。':'';
  if(!qs.length){$('qlist').innerHTML='<div class="empty">這個級別沒有出現紀錄。</div>';return}
  const groups=new Map();
  qs.forEach(x=>{if(!groups.has(x[1]))groups.set(x[1],[]);groups.get(x[1]).push(x)});
  const keys=[...groups.keys()].map(k=>({k,arr:groups.get(k).slice().sort((a,b)=>a[0].localeCompare(b[0])||a[2]-b[2]||(a[4]||0)-(b[4]||0)||a[3]-b[3])}))
    .map(g=>Object.assign(g,{has:g.arr.some(x=>QS[x.join('|')])}));
  // 整批沒有原文的梯次（115-3、學習指引）收到最後，只列出處，不佔一題一列
  keys.sort((a,b)=>(b.has-a.has)||bIdx(a.k)-bIdx(b.k)||a.k.localeCompare(b.k));
  const gmax=Math.max(1,...keys.map(g=>g.arr.length));
  $('qlist').innerHTML=keys.map(g=>{
    const name=g.k==='學習指引'?'學習指引':g.k+' 梯次';
    const head='<div class="qg-h"><span class="qg-name">'+esc(name)+'</span><span class="qg-n">'+g.arr.length+' 題'+(g.has?'':' · 尚無原文')+'</span><span class="qg-bar"><i style="--w:'+(g.arr.length/gmax*100).toFixed(1)+'%"></i></span></div>';
    const chips=arr=>'<div class="srcrow">'+arr.map(x=>'<span class="src">'+esc(srcLabel(x))+'</span>').join('')+'</div>';
    // 沒有原文的出處預設收起，只留一行摘要
    if(!g.has)return '<details class="qg nosrc"><summary>'+head+'</summary>'+chips(g.arr)+'</details>';
    const miss=g.arr.filter(x=>!QS[x.join('|')]);
    const why=g.k==='學習指引'?'對不到是哪一組練習題':'尚無原文';
    return '<section class="qg">'+head+g.arr.filter(x=>QS[x.join('|')]).map(x=>qItem(x,re)).join('')+
      (miss.length?'<details class="nosrc-more"><summary>另有 '+miss.length+' 題'+why+'</summary>'+chips(miss)+'</details>':'')+'</section>';
  }).join('');
}

/* ---------- 導覽與事件 ---------- */
const narrow=()=>window.innerWidth<1000;
function go(id){
  const t=by[id];if(!t)return;st.sel=id;
  if(!listRows.includes(t)){st.cat=null;st.pos=null;st.q='';$('q').value='';render()}
  else{
    // 目標在收合的組裡就展開那組
    if(st.group&&!document.querySelector('.item[data-id="'+id+'"]')){openGroupOf(t);drawList()}
    showTerm();markSel();
  }
  const el=document.querySelector('.item[data-id="'+id+'"]');
  if(el)el.scrollIntoView({block:'nearest'});
  const tc=$('term').getBoundingClientRect();
  if(narrow()||tc.top<0)$('term').scrollIntoView({behavior:RM.matches?'auto':'smooth',block:'start'});
}
function onFilter(e){
  const c=e.target.closest('[data-cat],[data-pos]');if(!c)return;
  const cat=c.dataset.cat||null,pos=c.dataset.pos||null;
  if(cat&&pos){const same=st.cat===cat&&st.pos===pos;st.cat=same?null:cat;st.pos=same?null:pos}
  else if(cat){st.cat=st.cat===cat&&!st.pos?null:cat;st.pos=null}
  else{st.pos=st.pos===pos&&!st.cat?null:pos;st.cat=null}
  render();
}
$('mx').addEventListener('click',onFilter);
$('spec').addEventListener('click',onFilter);
$('fon').addEventListener('click',e=>{const b=e.target.closest('[data-clear]');if(b){st[b.dataset.clear]=null;render()}});
$('list').addEventListener('click',e=>{
  const h=e.target.closest('.gh');
  if(h){const key=st.group+'|'+h.dataset.k;if(st.open.has(key))st.open.delete(key);else st.open.add(key);drawList();
    const nh=$('list').querySelector('.gh[data-k="'+CSS.escape(h.dataset.k)+'"]');if(nh){nh.focus();nh.scrollIntoView({block:'nearest'})}return}
  const i=e.target.closest('.item');if(!i)return;st.sel=i.dataset.id;save();showTerm();markSel();
  if(narrow())$('term').scrollIntoView({behavior:RM.matches?'auto':'smooth',block:'start'})});
$('list').addEventListener('keydown',e=>{const i=e.target.closest('.item');if(!i)return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();i.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();
    const items=[...$('list').querySelectorAll('.item')],n=items[items.indexOf(i)+(e.key==='ArrowDown'?1:-1)];
    if(n){n.focus();st.sel=n.dataset.id;showTerm();markSel()}}});
$('lgroup').addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b||b.dataset.g===st.group)return;
  st.group=b.dataset.g;save();openGroupOf(by[st.sel]);drawList();
  const el=$('list').querySelector('.item.sel');if(el)el.scrollIntoView({block:'nearest'})});
['tstat','gtiers'].forEach(k=>$(k).addEventListener('click',e=>{
  const p=e.target.closest('[data-practice]');
  if(p){const t=by[p.dataset.practice];if(t&&window.QuizApp)window.QuizApp.startCustom(practicePool(t),t.zh+(st.lvl?'（'+(st.lvl==='j'?'初級':'中級')+'）':''));return}
  const c=e.target.closest('[data-id]');if(c)go(c.dataset.id)}));
$('ginfo').addEventListener('click',e=>{if(e.target.closest('[data-act="legend"]'))return showLegend();
  const q=e.target.closest('[data-q]');if(q)return openQuestion(q.dataset.q);
  const c=e.target.closest('[data-id]');if(c)go(c.dataset.id)});
const gs=$('gsvg');
// 滑過節點先看說明；點一下把說明固定住（才能移過去點題目），再點同一個節點才跳過去
const pin=id=>{preview(id);cur.pin=id};
gs.addEventListener('pointerover',e=>{if(e.pointerType==='touch'||!cur||cur.pin)return;const n=e.target.closest('.node');if(n&&cur.pv!==n.dataset.id)preview(n.dataset.id)});
gs.addEventListener('focusin',e=>{const n=e.target.closest('.node');if(n&&cur&&!cur.pin)preview(n.dataset.id)});
gs.addEventListener('click',e=>{const n=e.target.closest('.node');if(!n||!cur)return;const id=n.dataset.id;
  if(cur.pin===id){go(id);return}
  pin(id)});
gs.addEventListener('keydown',e=>{const n=e.target.closest('.node');if(n&&cur&&(e.key==='Enter'||e.key===' ')){e.preventDefault();
  if(cur.pin===n.dataset.id)go(n.dataset.id);else pin(n.dataset.id)}});
$('qlist').addEventListener('click',e=>{const b=e.target.closest('.reveal');if(!b)return;
  const qb=b.closest('.qb'),on=!qb.classList.contains('shown');qb.classList.toggle('shown',on);
  qb.querySelector('.ans').hidden=!on;b.textContent=on?'收起答案':'看答案';b.setAttribute('aria-expanded',on)});
$('qopen').addEventListener('click',()=>$('qlist').querySelectorAll('details.q').forEach(d=>{d.open=true}));
$('qclose').addEventListener('click',()=>$('qlist').querySelectorAll('details.q').forEach(d=>{d.open=false}));
$('q').addEventListener('input',function(){st.q=this.value.trim().toLowerCase();render()});
$('lvl').value=st.lvl;$('sort').value=st.sort;
$('lvl').addEventListener('change',function(){st.lvl=this.value;save();render()});
$('sort').addEventListener('change',function(){st.sort=this.value;save();render()});
$('weak').addEventListener('click',e=>{const a=e.target.closest('[data-act]');
  if(a){if(a.dataset.act==='weakpractice')weakPractice();else if(QA)QA.showTab('quiz');return}
  const c=e.target.closest('[data-id]');if(c)go(c.dataset.id)});
// 作答後回到星圖時，重算熟練度
if(QA)QA.onChange(()=>render());
$('core').addEventListener('click',function(){st.core=!st.core;this.setAttribute('aria-pressed',st.core);render()});
render();
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(cur)drawGraph(cur.t)});
})();
