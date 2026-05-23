const KEY = 'tickTickDuckProV31';
export const defaultCategories = ['小組活動','講座','義工活動','戶外活動','健康活動','認知訓練','社交活動','運動活動','社區宣傳','其他'];
export const today = () => new Date().toISOString().slice(0,10);
const seed = () => ({
  categories: defaultCategories,
  settings: { volunteerPassword: '1234', organisationName: '香港聖公會福利協會有限公司', darkMode: false },
  currentEvent: {
    id: crypto.randomUUID?.() || String(Date.now()), name: '樂齡同行情緒支援小組', category: '小組活動', location: '中心活動室', sessions: 3,
    sessionDates: [today(), today(), today()], isOutdoor: false, hasMemberId: true,
    participants: [
      { id:'p1', name:'陳大文', phone:'91234567', memberId:'M001', emergencyName:'陳太', emergencyPhone:'91230000' },
      { id:'p2', name:'李小明', phone:'92345678', memberId:'M002', emergencyName:'李先生', emergencyPhone:'92340000' },
      { id:'p3', name:'OSCAR CHAN', phone:'93456789', memberId:'M003', emergencyName:'MARY CHAN', emergencyPhone:'93450000' }
    ],
    attendance: { p1: [true,true,false], p2: [true,false,true], p3: [true,true,true] }
  },
  records: [],
  departures: []
});
export function loadState(){
  try { const raw = localStorage.getItem(KEY); return raw ? { ...seed(), ...JSON.parse(raw) } : seed(); } catch { return seed(); }
}
export function saveState(state){ localStorage.setItem(KEY, JSON.stringify(state)); }
export function resetState(){ const s = seed(); saveState(s); return s; }
