import React, { useEffect, useMemo, useRef, useState } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { motion } from 'framer-motion';
import { Home, ClipboardCheck, Archive, FileSignature, BarChart3, Settings, Download, Image, Send, Eye, Trash2, Lock, Unlock, Plus, RotateCcw, Search, Trophy, FileSpreadsheet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, Pie, PieChart, Radar, RadarChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { loadState, saveState, resetState, today, defaultCategories } from './utils/storage';
import { parseParticipants, parseEmergency, mergeEmergency } from './utils/parser';
import { downloadPdf, downloadPng, shareWhatsApp, exportWorkbook } from './utils/exporters';

const tabs = [
  ['home','首頁',Home],['attendance','出席紀錄',ClipboardCheck],['records','簽到紀錄',Archive],['departure','離隊聲明',FileSignature],['stats','活動統計',BarChart3],['settings','設定',Settings]
];
const colors = ['#f59e0b','#38bdf8','#34d399','#f472b6','#a78bfa','#fb7185','#84cc16','#f97316'];
const qMap = { q1:[0,2,'第一季'], q2:[3,5,'第二季'], q3:[6,8,'第三季'], q4:[9,11,'第四季'] };

function pct(n){ return `${Math.round(n || 0)}%`; }
function eventDate(e){ return (e.sessionDates?.[0] || e.date || today()); }
function attendanceRate(record){
  const ps = record.participants || []; const sessions = record.sessionDates?.length || record.sessions || 1;
  const total = ps.length * sessions; if(!total) return 0;
  const attended = ps.reduce((sum,p)=> sum + (record.attendance?.[p.id] || []).filter(Boolean).length,0);
  return attended / total * 100;
}
function participantRows(record){ return (record.participants||[]).map(p=>({ ...p, attended:(record.attendance?.[p.id] || []).filter(Boolean).length, total: record.sessionDates?.length || record.sessions || 1 })); }
function normalizeRecord(r){
  const sessionDates = r.sessionDates || (r.date ? [r.date] : [today()]);
  const participants = r.participants || [];
  const attendance = r.attendance || Object.fromEntries(participants.map(p=>[p.id || p.name, [!!p.attended]]));
  return { id:r.id || crypto.randomUUID?.() || String(Date.now()), name:r.name || '未命名活動', category:r.category || '其他', location:r.location || '', sessionDates, sessions:sessionDates.length, isOutdoor:!!r.isOutdoor, hasMemberId:r.hasMemberId ?? true, participants, attendance, createdAt:r.createdAt || new Date().toISOString() };
}
function filterByRange(records, range){
  return records.filter(r => { const d = eventDate(r); return (!range.start || d>=range.start) && (!range.end || d<=range.end); });
}

function App(){
  const [state,setState] = useState(loadState());
  const [tab,setTab] = useState('home');
  useEffect(()=>saveState(state),[state]);
  useEffect(()=>{ document.documentElement.classList.toggle('dark', !!state.settings.darkMode); },[state.settings.darkMode]);
  const setCurrentEvent = (updater) => setState(s=>({ ...s, currentEvent: typeof updater==='function' ? updater(s.currentEvent) : updater }));
  const setSettings = (patch) => setState(s=>({ ...s, settings:{...s.settings, ...patch} }));
  const nav = (next)=>setTab(next);
  return <div className="min-h-screen safe-bottom">
    <Hero />
    <main className="max-w-7xl mx-auto px-4 pb-6">
      {tab==='home' && <HomePage state={state} setState={setState} event={state.currentEvent} setEvent={setCurrentEvent} nav={nav}/>} 
      {tab==='attendance' && <AttendancePage state={state} setState={setState} event={state.currentEvent}/>} 
      {tab==='records' && <RecordsPage state={state} setState={setState}/>} 
      {tab==='departure' && <DeparturePage state={state}/>} 
      {tab==='stats' && <StatsPage state={state}/>} 
      {tab==='settings' && <SettingsPage state={state} setState={setState} setSettings={setSettings}/>} 
    </main>
    <nav className="fixed bottom-0 left-0 right-0 z-50 tabbar">
      <div className="mx-auto max-w-3xl m-3 glass rounded-[28px] shadow-2xl grid grid-cols-6 gap-1 p-2">
        {tabs.map(([id,label,Icon])=><button key={id} onClick={()=>setTab(id)} className={`py-2 rounded-2xl text-[11px] sm:text-xs font-black flex flex-col items-center gap-1 ${tab===id?'bg-gradient-to-br from-amber-400 to-orange-500 text-white':'text-amber-900 dark:text-amber-100'}`}><Icon size={19}/><span>{label}</span></button>)}
      </div>
    </nav>
  </div>
}
function Hero(){ return <header className="max-w-7xl mx-auto px-4 pt-5 pb-3"><div className="glass card p-5 sm:p-7 flex items-center justify-between gap-4"><div><div className="text-4xl">🦆</div><h1 className="font-display text-3xl sm:text-5xl font-black text-amber-900 dark:text-amber-100">Tick Tick Duck Pro</h1><p className="font-bold text-slate-600 dark:text-slate-300">快速管理活動出席、簽到、戶外活動及 NGO 活動統計</p></div><div className="hidden sm:block text-right"><span className="px-4 py-2 rounded-full bg-amber-100 text-amber-800 font-black">LocalStorage only</span></div></div></header> }
function Field({label,children}){ return <label className="block space-y-2"><div className="label">{label}</div>{children}</label> }
function Card({children, className=''}){ return <motion.section initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} className={`glass card p-5 sm:p-6 ${className}`}>{children}</motion.section> }

function HomePage({state,setState,event,setEvent,nav}){
  const [raw,setRaw] = useState('陳大文 91234567 M001\n李小明 92345678 M002\n"OSCAR CHAN" 93456789 M003');
  const [emer,setEmer] = useState('陳大文 91234567 M001 陳太 91230000\n李小明 92345678 M002 李先生 92340000\n"OSCAR CHAN" 93456789 M003 "MARY CHAN" 93450000');
  const parsed = useMemo(()=>parseParticipants(raw,event.hasMemberId),[raw,event.hasMemberId]);
  const parsedEmer = useMemo(()=>parseEmergency(emer,event.hasMemberId),[emer,event.hasMemberId]);
  function update(k,v){ setEvent(e=>({ ...e, [k]: v })); }
  function updateSessions(n){ const count = Math.max(1, Number(n)||1); setEvent(e=>({ ...e, sessions:count, sessionDates:Array.from({length:count},(_,i)=> e.sessionDates?.[i] || today()), attendance: Object.fromEntries((e.participants||[]).map(p=>[p.id, Array(count).fill(false)])) })); }
  function applyParticipants(){
    if(parsed.errors.length) return alert(parsed.errors.join('\n'));
    let participants = parsed.participants;
    if(event.isOutdoor && emer.trim()){
      if(parsedEmer.errors.length) return alert(parsedEmer.errors.join('\n'));
      participants = mergeEmergency(participants, parsedEmer.entries);
    }
    const attendance = Object.fromEntries(participants.map(p=>[p.id, Array(event.sessions||1).fill(false)]));
    setEvent(e=>({ ...e, participants, attendance })); nav('attendance');
  }
  return <div className="grid lg:grid-cols-3 gap-4">
    <Card className="lg:col-span-2"><h2 className="text-2xl font-black mb-4">建立活動</h2><div className="grid sm:grid-cols-2 gap-4">
      <Field label="活動名稱"><input className="input" value={event.name} onChange={e=>update('name',e.target.value)} /></Field>
      <Field label="活動種類"><SearchableSelect value={event.category} options={state.categories} onChange={v=>update('category',v)} /></Field>
      <Field label="活動地點"><input className="input" value={event.location} onChange={e=>update('location',e.target.value)} /></Field>
      <Field label="活動節數"><input className="input" type="number" min="1" value={event.sessions} onChange={e=>updateSessions(e.target.value)} /></Field>
      <div className="sm:col-span-2 grid sm:grid-cols-3 gap-3">{event.sessionDates?.map((d,i)=><Field key={i} label={`第${i+1}節日期`}><input type="date" className="input" value={d} onChange={ev=>setEvent(e=>{ const arr=[...e.sessionDates]; arr[i]=ev.target.value; return {...e,sessionDates:arr}; })}/></Field>)}</div>
      <label className="btn btn-soft"><input type="checkbox" checked={event.isOutdoor} onChange={e=>update('isOutdoor',e.target.checked)} /> 是否外出活動</label>
      <label className="btn btn-soft"><input type="checkbox" checked={event.hasMemberId} onChange={e=>update('hasMemberId',e.target.checked)} /> 有會員／學生編號</label>
    </div></Card>
    <Card><h3 className="text-xl font-black mb-3">參加者預覽</h3><p className="text-sm text-slate-500 mb-3">支援 Excel 空格貼上及英文名雙引號。</p><div className="space-y-2 max-h-72 overflow-auto">{parsed.errors.map(x=><div className="text-red-600 text-sm" key={x}>{x}</div>)}{parsed.participants.map(p=><div className="p-3 rounded-2xl bg-white/70 dark:bg-slate-900/60" key={p.id}><b>{p.name}</b><br/><span className="text-sm text-slate-500">{p.phone} {p.memberId}</span></div>)}</div></Card>
    <Card className="lg:col-span-3"><Field label="批量輸入參加者：姓名 電話 會員編號"><textarea className="input min-h-40 font-mono" value={raw} onChange={e=>setRaw(e.target.value)} /></Field>{event.isOutdoor && <div className="mt-4"><Field label="緊急聯絡人批量輸入：姓名 電話 會員編號 緊急聯絡人姓名 緊急聯絡電話"><textarea className="input min-h-36 font-mono" value={emer} onChange={e=>setEmer(e.target.value)} /></Field>{parsedEmer.errors.map(x=><p className="text-red-600 text-sm mt-1" key={x}>{x}</p>)}</div>}<button onClick={applyParticipants} className="btn btn-primary mt-4 w-full sm:w-auto"><Plus size={18}/> 建立出席表</button></Card>
  </div>
}
function SearchableSelect({value,options,onChange}){ const [q,setQ]=useState(''); const filtered=options.filter(o=>o.includes(q)); return <div><input className="input mb-2" placeholder="搜尋類別" value={q} onChange={e=>setQ(e.target.value)}/><select className="input" value={value} onChange={e=>onChange(e.target.value)}>{filtered.map(o=><option key={o}>{o}</option>)}</select></div> }

function AttendancePage({state,setState,event}){
  const [vol,setVol] = useState(false), [showPhone,setShowPhone]=useState(false), [showEmer,setShowEmer]=useState(false), [q,setQ]=useState('');
  const exportId = 'attendance-export';
  const ps = (event.participants||[]).filter(p=>(p.name+p.memberId+p.phone).toLowerCase().includes(q.toLowerCase()));
  function toggle(pid,i){ setState(s=>({ ...s, currentEvent:{ ...s.currentEvent, attendance:{ ...s.currentEvent.attendance, [pid]:(s.currentEvent.attendance?.[pid]||Array(s.currentEvent.sessions).fill(false)).map((v,idx)=>idx===i?!v:v) } } })); }
  function all(i,val){ setState(s=>({ ...s, currentEvent:{ ...s.currentEvent, attendance:Object.fromEntries((s.currentEvent.participants||[]).map(p=>[p.id,(s.currentEvent.attendance?.[p.id]||Array(s.currentEvent.sessions).fill(false)).map((v,idx)=>idx===i?val:v)])) } })); }
  function confirmRecord(){ const record = normalizeRecord({ ...event, createdAt:new Date().toISOString() }); setState(s=>({ ...s, records:[record, ...(s.records||[])] })); alert('已儲存到簽到紀錄'); }
  function leaveVolunteer(){ const pw = prompt('請輸入管理密碼'); if(pw === state.settings.volunteerPassword) setVol(false); else alert('密碼錯誤'); }
  return <Card><div className="flex flex-wrap justify-between gap-3 mb-4"><div><h2 className="text-2xl font-black">出席紀錄</h2><p className="font-bold text-slate-500">{event.name}｜{event.category}</p></div><div className="flex flex-wrap gap-2"><button className="btn btn-soft" onClick={()=> vol ? leaveVolunteer() : setVol(true)}>{vol?<Lock/>:<Unlock/>}{vol?'義工模式中':'啟動義工模式'}</button>{!vol&&<><button className="btn btn-soft" onClick={()=>downloadPdf(exportId,'出席紀錄.pdf')}>PDF</button><button className="btn btn-soft" onClick={()=>downloadPng(exportId,'出席紀錄.png')}>圖片</button><button className="btn btn-soft" onClick={()=>shareWhatsApp(`${event.name} 出席紀錄已更新`)}>WhatsApp</button></>}</div></div>
    <div className="grid sm:grid-cols-4 gap-3 mb-4"><input className="input sm:col-span-2" placeholder="搜尋姓名／電話／會員編號" value={q} onChange={e=>setQ(e.target.value)}/>{!vol&&<label className="btn btn-soft"><input type="checkbox" checked={showPhone} onChange={e=>setShowPhone(e.target.checked)}/> 顯示電話</label>}{!vol&&event.isOutdoor&&<label className="btn btn-soft"><input type="checkbox" checked={showEmer} onChange={e=>setShowEmer(e.target.checked)}/> 顯示緊急聯絡</label>}</div>
    <div id={exportId} className="bg-white text-slate-900 rounded-3xl p-4"><h3 className="text-xl font-black mb-2">{event.name}</h3><div className="table-wrap"><table className="min-w-full"><thead><tr><th className="sticky-col">姓名</th>{showPhone&&!vol&&<th>電話</th>}<th>會員編號</th>{showEmer&&!vol&&<><th>緊急聯絡人</th><th>緊急電話</th></>}{event.sessionDates?.map((d,i)=><th key={i}>第{i+1}節<br/>{d}<br/><button className="text-xs underline" onClick={()=>all(i,true)}>全選</button></th>)}</tr></thead><tbody>{ps.map(p=><tr key={p.id}><td className="sticky-col">{p.name}</td>{showPhone&&!vol&&<td>{p.phone}</td>}<td>{p.memberId}</td>{showEmer&&!vol&&<><td>{p.emergencyName}</td><td>{p.emergencyPhone}</td></>}{event.sessionDates?.map((_,i)=><td key={i} className="text-center"><input aria-label="出席" type="checkbox" className="w-7 h-7 accent-amber-500" checked={!!event.attendance?.[p.id]?.[i]} onChange={()=>toggle(p.id,i)}/></td>)}</tr>)}</tbody></table></div></div>
    {!vol&&<button className="btn btn-primary mt-4 w-full sm:w-auto" onClick={confirmRecord}>確認簽到紀錄</button>}
  </Card>
}

function RecordsPage({state,setState}){
  const [selected,setSelected] = useState(null), [q,setQ]=useState('');
  const records = (state.records||[]).map(normalizeRecord).filter(r=>(r.name+r.category+eventDate(r)).includes(q));
  function del(id){ if(confirm('確定刪除？')) setState(s=>({ ...s, records:s.records.filter(r=>r.id!==id) })); }
  return <div className="space-y-4"><Card><div className="flex justify-between gap-3 flex-wrap"><h2 className="text-2xl font-black">簽到紀錄</h2><input className="input max-w-md" placeholder="搜尋活動" value={q} onChange={e=>setQ(e.target.value)}/></div></Card><div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{records.map(r=><Card key={r.id}><div className="flex justify-between"><div><h3 className="text-xl font-black">{r.name}</h3><p className="text-slate-500 font-bold">{r.category}｜{eventDate(r)}</p></div><div className="text-3xl">{Math.round(attendanceRate(r))}%</div></div><p className="mt-2">參與人數：{r.participants?.length || 0}</p><div className="grid grid-cols-2 gap-2 mt-4"><button className="btn btn-primary" onClick={()=>setSelected(r)}><Eye size={16}/> 查看</button><button className="btn btn-soft" onClick={()=>downloadPdf(`record-${r.id}`,`${r.name}.pdf`)}><Download size={16}/> PDF</button><button className="btn btn-soft" onClick={()=>downloadPng(`record-${r.id}`,`${r.name}.png`)}><Image size={16}/> 圖片</button><button className="btn btn-soft" onClick={()=>shareWhatsApp(`${r.name} 出席率 ${pct(attendanceRate(r))}`)}><Send size={16}/> 分享</button><button className="btn btn-soft col-span-2 text-red-600" onClick={()=>del(r.id)}><Trash2 size={16}/> 刪除</button></div><HiddenRecord record={r}/></Card>)}</div>{selected&&<RecordModal record={selected} onClose={()=>setSelected(null)}/>}</div>
}
function HiddenRecord({record}){ return <div id={`record-${record.id}`} className="absolute -left-[9999px] top-0 w-[1100px] bg-white text-slate-900 p-8"><RecordContent record={record}/></div> }
function RecordModal({record,onClose}){ return <div className="fixed inset-0 z-[60] bg-black/50 p-4 overflow-auto"><div className="max-w-6xl mx-auto bg-white dark:bg-slate-900 rounded-[28px] p-4"><div className="flex justify-between mb-3"><h2 className="text-2xl font-black">查看完整紀錄</h2><button className="btn btn-soft" onClick={onClose}>關閉</button></div><div id="modal-record"><RecordContent record={record}/></div><div className="flex flex-wrap gap-2 mt-3"><button className="btn btn-primary" onClick={()=>downloadPdf('modal-record',`${record.name}.pdf`)}>下載 PDF</button><button className="btn btn-soft" onClick={()=>downloadPng('modal-record',`${record.name}.png`)}>下載圖片</button><button className="btn btn-soft" onClick={()=>shareWhatsApp(`${record.name} 出席率 ${pct(attendanceRate(record))}`)}>WhatsApp 分享</button></div></div></div> }
function RecordContent({record}){ const r=normalizeRecord(record); return <div className="bg-white text-slate-900 rounded-3xl p-5"><h1 className="text-3xl font-black">{r.name}</h1><p className="font-bold text-slate-600">{r.category}｜{r.location}｜{r.sessionDates.join('、')}｜出席率 {pct(attendanceRate(r))}</p><div className="table-wrap mt-4"><table className="min-w-full"><thead><tr><th className="sticky-col">姓名</th><th>會員編號</th><th>電話</th>{r.isOutdoor&&<><th>緊急聯絡人</th><th>緊急電話</th></>}{r.sessionDates.map((d,i)=><th key={i}>第{i+1}節<br/>{d}</th>)}</tr></thead><tbody>{r.participants.map(p=><tr key={p.id}><td className="sticky-col">{p.name}</td><td>{p.memberId}</td><td>{p.phone}</td>{r.isOutdoor&&<><td>{p.emergencyName}</td><td>{p.emergencyPhone}</td></>}{r.sessionDates.map((_,i)=><td key={i}>{r.attendance?.[p.id]?.[i]?'✓':'-'}</td>)}</tr>)}</tbody></table></div></div> }

function DeparturePage({state}){
  const sigA=useRef(), sigB=useRef(), sigC=useRef();
  const [form,setForm] = useState({eventName:state.currentEvent.name, date:eventDate(state.currentEvent), leaveTime:'15:30', applicant:'', witness:'', officer:'', reason:'個人原因'});
  function set(k,v){ setForm(f=>({...f,[k]:v})); }
  const exportId='departure-paper';
  return <div className="grid lg:grid-cols-3 gap-4"><Card><h2 className="text-2xl font-black mb-4">離隊聲明資料</h2>{['eventName','date','leaveTime','applicant','witness','officer','reason'].map(k=><Field key={k} label={{eventName:'活動名稱',date:'活動日期',leaveTime:'離隊時間',applicant:'申請人姓名',witness:'見證人姓名',officer:'負責人姓名',reason:'離隊原因'}[k]}><input className="input" type={k==='date'?'date':k==='leaveTime'?'time':'text'} value={form[k]} onChange={e=>set(k,e.target.value)}/></Field>)}<div className="flex flex-wrap gap-2 mt-4"><button className="btn btn-primary" onClick={()=>downloadPdf(exportId,'離隊聲明.pdf','portrait')}>PDF</button><button className="btn btn-soft" onClick={()=>downloadPng(exportId,'離隊聲明.png')}>圖片</button></div></Card><Card className="lg:col-span-2 overflow-auto"><div id={exportId} className="paper mx-auto"><h1 className="text-center text-2xl font-black mb-4">{state.settings.organisationName}</h1><h2 className="text-center text-xl font-black mb-8">戶外活動離隊聲明</h2><p className="no-break">本人 <b>{form.applicant || '＿＿＿＿＿＿'}</b> 參加由【{state.settings.organisationName}】於 <b>{form.date || '＿＿＿＿＿＿'}</b> <b>{form.leaveTime || '＿＿:＿＿'}</b> 主辦之 <b>{form.eventName || '＿＿＿＿＿＿'}</b> 活動，並因 <b>{form.reason || '＿＿＿＿＿＿'}</b> 自願要求於 <b>{form.leaveTime || '＿＿:＿＿'}</b> 離隊。</p><p className="mt-5 no-break">本人亦明白離隊後之個人安全將由本人負責，概與中心無關。</p><div className="grid md:grid-cols-3 gap-4 mt-8">{[['申請人',sigA,form.applicant],['見證人',sigB,form.witness],['負責人',sigC,form.officer]].map(([title,ref,name])=><div className="signature" key={title}><b>{title}簽署</b><SignatureCanvas ref={ref} penColor="black" canvasProps={{className:'mt-2'}}/><button className="text-sm underline" onClick={()=>ref.current.clear()}>清除</button><p>姓名：{name || '＿＿＿＿'}</p><p>日期：{today()}</p></div>)}</div></div></Card></div>
}

function calcStats(records){
  const totalEvents=records.length, totalJoin=records.reduce((s,r)=>s+(r.participants?.length||0),0), avg=totalEvents?records.reduce((s,r)=>s+attendanceRate(r),0)/totalEvents:0;
  const map={}; records.forEach(r=>participantRows(r).forEach(p=>{ const id=p.memberId||p.name; map[id]=map[id]||{name:p.name,memberId:p.memberId,count:0,attended:0,total:0}; map[id].count++; map[id].attended+=p.attended; map[id].total+=p.total; }));
  const members=Object.values(map); const repeat=members.length?members.filter(m=>m.count>1).length/members.length*100:0; const outdoor=totalEvents?records.filter(r=>r.isOutdoor).length/totalEvents*100:0;
  return {totalEvents,totalJoin,avg,members,repeat,outdoor};
}
function StatsPage({state}){
  const years = [2024,2025,2026,2027]; const [year,setYear]=useState(new Date().getFullYear()); const [quick,setQuick]=useState('year'); const [custom,setCustom]=useState({start:'',end:''}); const [compare,setCompare]=useState(false); const [compareMode,setCompareMode]=useState('category');
  const range = useMemo(()=>{ if(quick==='custom') return custom; if(quick==='year') return {start:`${year}-01-01`,end:`${year}-12-31`}; const q=qMap[quick]; return {start:`${year}-${String(q[0]+1).padStart(2,'0')}-01`, end:`${year}-${String(q[1]+1).padStart(2,'0')}-${q[1]===1?28:q[1]===3||q[1]===5||q[1]===8||q[1]===10?30:31}`}; },[quick,year,custom]);
  const records = filterByRange((state.records||[]).map(normalizeRecord), range); const st=calcStats(records);
  const categoryData = Object.values(records.reduce((m,r)=>{m[r.category]=m[r.category]||{name:r.category,活動數:0,參與人次:0,出席率:0}; m[r.category].活動數++; m[r.category].參與人次+=r.participants.length; m[r.category].出席率+=attendanceRate(r); return m;},{})).map(x=>({...x,出席率:Math.round(x.出席率/x.活動數)}));
  const active = st.members.sort((a,b)=>b.count-a.count).slice(0,10).map((m,i)=>({排名:i+1,姓名:m.name,會員編號:m.memberId,參與次數:m.count,出席率:Math.round(m.attended/(m.total||1)*100)}));
  const monthly = Array.from({length:12},(_,i)=>({name:`${i+1}月`,活動數:records.filter(r=>new Date(eventDate(r)).getMonth()===i).length}));
  const comparison = makeComparison((state.records||[]).map(normalizeRecord), compareMode, state.categories);
  const exportExcel=()=>exportWorkbook({'活動統計':records.map(r=>({活動名稱:r.name,類別:r.category,日期:eventDate(r),參加人數:r.participants.length,出席率:pct(attendanceRate(r))})),'類別分析':categoryData,'活躍會員':active,'比較分析':comparison});
  return <div className="space-y-4"><Card><div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-2xl font-black">活動統計 Dashboard</h2><p className="font-bold text-slate-500">季度／年份篩選及比較分析</p></div><div className="flex flex-wrap gap-2"><select className="input w-32" value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select>{[['q1','第一季'],['q2','第二季'],['q3','第三季'],['q4','第四季'],['year','今年'],['custom','自訂']].map(([id,l])=><button key={id} className={`btn ${quick===id?'btn-primary':'btn-soft'}`} onClick={()=>setQuick(id)}>{l}</button>)}<button className="btn btn-soft" onClick={()=>setCompare(!compare)}>比較分析</button><button className="btn btn-soft" onClick={exportExcel}><FileSpreadsheet/> Excel</button><button className="btn btn-soft" onClick={()=>downloadPdf('stats-export','活動統計.pdf')}>PDF</button></div></div>{quick==='custom'&&<div className="grid sm:grid-cols-2 gap-3 mt-3"><input className="input" type="date" value={custom.start} onChange={e=>setCustom({...custom,start:e.target.value})}/><input className="input" type="date" value={custom.end} onChange={e=>setCustom({...custom,end:e.target.value})}/></div>}</Card><div id="stats-export" className="space-y-4"><div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">{[['總活動數',st.totalEvents],['總參與人次',st.totalJoin],['平均出席率',pct(st.avg)],['活躍會員數',st.members.length],['重複參與率',pct(st.repeat)],['戶外活動比例',pct(st.outdoor)]].map(([k,v],i)=><motion.div key={k} initial={{scale:.95,opacity:0}} animate={{scale:1,opacity:1}} transition={{delay:i*.04}} className="rounded-[26px] p-5 bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xl"><div className="text-sm font-black opacity-90">{k}</div><div className="text-3xl font-black">{v}</div></motion.div>)}</div><div className="grid lg:grid-cols-2 gap-4"><ChartCard title="類別分析"><ResponsiveContainer width="100%" height={260}><PieChart><Pie data={categoryData} dataKey="活動數" nameKey="name" outerRadius={95} label>{categoryData.map((_,i)=><Cell key={i} fill={colors[i%colors.length]}/>)}</Pie><Tooltip/><Legend/></PieChart></ResponsiveContainer></ChartCard><ChartCard title="每月活動"><ResponsiveContainer width="100%" height={260}><BarChart data={monthly}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="活動數" fill="#f59e0b" radius={[10,10,0,0]}/></BarChart></ResponsiveContainer></ChartCard><ChartCard title="出席率趨勢"><ResponsiveContainer width="100%" height={260}><LineChart data={records.map(r=>({name:eventDate(r),出席率:Math.round(attendanceRate(r))}))}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Line dataKey="出席率" stroke="#f59e0b" strokeWidth={3}/></LineChart></ResponsiveContainer></ChartCard><ChartCard title="活躍參加者 TOP 10"><div className="space-y-2">{active.map(a=><div key={a.排名} className="p-3 rounded-2xl bg-amber-50 dark:bg-slate-800 flex justify-between"><span>{a.排名<=3?'🏆':'⭐'} {a.姓名} <b>{a.會員編號}</b></span><b>{a.參與次數}次 / {a.出席率}%</b></div>)}</div></ChartCard></div>{compare&&<ChartCard title="比較分析"><div className="flex gap-2 mb-3 flex-wrap"><select className="input max-w-xs" value={compareMode} onChange={e=>setCompareMode(e.target.value)}><option value="category">活動類別比較</option><option value="month">月份比較</option><option value="quarter">季度比較</option><option value="year">年份比較</option></select></div><ResponsiveContainer width="100%" height={320}><ComposedChart data={comparison}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Legend/><Bar dataKey="活動數" fill="#f59e0b"/><Line dataKey="出席率" stroke="#38bdf8" strokeWidth={3}/></ComposedChart></ResponsiveContainer></ChartCard>}</div></div>
}
function makeComparison(records, mode, cats){
  const groups={}; const key=(r)=>{const d=new Date(eventDate(r)); if(mode==='month') return `${d.getFullYear()}-${d.getMonth()+1}月`; if(mode==='quarter') return `${d.getFullYear()} Q${Math.floor(d.getMonth()/3)+1}`; if(mode==='year') return `${d.getFullYear()}`; return r.category;};
  records.forEach(r=>{const k=key(r); groups[k]=groups[k]||{name:k,活動數:0,參與人次:0,出席率:0}; groups[k].活動數++; groups[k].參與人次+=r.participants.length; groups[k].出席率+=attendanceRate(r);});
  const arr=Object.values(groups).map(x=>({...x,出席率:Math.round(x.出席率/(x.活動數||1))})); return arr.length?arr:(mode==='category'?cats:[]).map(c=>({name:c,活動數:0,參與人次:0,出席率:0}));
}
function ChartCard({title,children}){ return <Card><h3 className="text-xl font-black mb-3">{title}</h3>{children}</Card> }

function SettingsPage({state,setState,setSettings}){
  const [cat,setCat]=useState('');
  function addCat(){ if(!cat.trim()) return; if(state.categories.includes(cat.trim())) return alert('類別不可重複'); setState(s=>({...s,categories:[...s.categories,cat.trim()]})); setCat(''); }
  function delCat(c){ const used=[state.currentEvent,...(state.records||[])].some(e=>e.category===c); if(used) return alert('已有活動使用此類別'); setState(s=>({...s,categories:s.categories.filter(x=>x!==c)})); }
  function backup(){ const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='tick-tick-duck-backup.json'; a.click(); }
  function restore(e){ const file=e.target.files[0]; if(!file) return; file.text().then(t=>setState(JSON.parse(t))).catch(()=>alert('匯入失敗')); }
  return <div className="grid lg:grid-cols-2 gap-4"><Card><h2 className="text-2xl font-black mb-4">設定</h2><Field label="機構名稱"><input className="input" value={state.settings.organisationName} onChange={e=>setSettings({organisationName:e.target.value})}/></Field><Field label="義工模式密碼"><input className="input" value={state.settings.volunteerPassword} onChange={e=>setSettings({volunteerPassword:e.target.value})}/></Field><label className="btn btn-soft mt-4"><input type="checkbox" checked={!!state.settings.darkMode} onChange={e=>setSettings({darkMode:e.target.checked})}/> 深色模式</label><div className="grid sm:grid-cols-2 gap-2 mt-4"><button className="btn btn-soft" onClick={backup}>匯出 Backup</button><label className="btn btn-soft">匯入 Backup<input type="file" accept="application/json" hidden onChange={restore}/></label><button className="btn btn-soft" onClick={()=>{ if(confirm('重設所有資料？')) setState(resetState()); }}><RotateCcw/> 重設所有資料</button></div></Card><Card><h2 className="text-2xl font-black mb-4">活動類別管理</h2><div className="flex gap-2"><input className="input" value={cat} onChange={e=>setCat(e.target.value)} placeholder="新增類別"/><button className="btn btn-primary" onClick={addCat}>新增</button></div><div className="space-y-2 mt-4">{state.categories.map((c,i)=><div key={c} className="p-3 rounded-2xl bg-white/70 dark:bg-slate-900 flex justify-between items-center"><input className="input max-w-xs" value={c} onChange={e=>setState(s=>({...s,categories:s.categories.map((x,idx)=>idx===i?e.target.value:x)}))}/><button className="btn btn-soft text-red-600" onClick={()=>delCat(c)}>刪除</button></div>)}</div><button className="btn btn-soft mt-3" onClick={()=>setState(s=>({...s,categories:defaultCategories}))}>重設預設類別</button></Card></div>
}

export default App;
