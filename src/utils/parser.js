export function parseQuotedLine(line){
  const tokens = [];
  let current = '', quote = false;
  for (let i=0;i<line.length;i++) {
    const ch = line[i];
    if (ch === '"') { quote = !quote; continue; }
    if (/\s/.test(ch) && !quote) { if (current.trim()) { tokens.push(current.trim()); current=''; } }
    else current += ch;
  }
  if (quote) throw new Error('雙引號未關閉');
  if (current.trim()) tokens.push(current.trim());
  return tokens;
}
export function parseParticipants(text, hasMemberId=true){
  const rows = text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const errors = [], participants = [];
  rows.forEach((line, idx)=>{
    try {
      const t = parseQuotedLine(line);
      const need = hasMemberId ? 3 : 2;
      if (t.length < need) throw new Error(`需要至少 ${need} 欄`);
      participants.push({ id: crypto.randomUUID?.() || `${Date.now()}-${idx}`, name: t[0], phone: t[1] || '', memberId: hasMemberId ? (t[2] || '') : '', emergencyName:'', emergencyPhone:'' });
    } catch(e){ errors.push(`第 ${idx+1} 行：${e.message}`); }
  });
  return { participants, errors };
}
export function parseEmergency(text, hasMemberId=true){
  const rows = text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const errors = [], entries = [];
  rows.forEach((line, idx)=>{
    try {
      const t = parseQuotedLine(line);
      const need = hasMemberId ? 5 : 4;
      if (t.length < need) throw new Error(`需要至少 ${need} 欄`);
      entries.push({ name:t[0], phone:t[1], memberId: hasMemberId ? t[2] : '', emergencyName: hasMemberId ? t[3] : t[2], emergencyPhone: hasMemberId ? t[4] : t[3] });
    } catch(e){ errors.push(`第 ${idx+1} 行：${e.message}`); }
  });
  return { entries, errors };
}
export function mergeEmergency(participants, entries){
  return participants.map(p=>{
    const e = entries.find(x => (x.memberId && x.memberId === p.memberId) || x.name === p.name);
    return e ? { ...p, emergencyName:e.emergencyName, emergencyPhone:e.emergencyPhone } : p;
  });
}
