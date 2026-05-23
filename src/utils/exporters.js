import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
export async function downloadPng(elementId, filename='tick-tick-duck.png'){
  const el = document.getElementById(elementId); if(!el) return alert('找不到輸出內容');
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
  canvas.toBlob(blob => saveAs(blob, filename));
}
export async function downloadPdf(elementId, filename='tick-tick-duck.pdf', orientation='landscape'){
  const el = document.getElementById(elementId); if(!el) return alert('找不到輸出內容');
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
  const img = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ orientation, unit:'mm', format:'a4' });
  const w = pdf.internal.pageSize.getWidth(), h = pdf.internal.pageSize.getHeight();
  const ratio = Math.min(w / canvas.width, h / canvas.height) * 0.95;
  const iw = canvas.width * ratio, ih = canvas.height * ratio;
  let y = 8, left = (w-iw)/2;
  if (ih <= h-16) pdf.addImage(img, 'PNG', left, y, iw, ih);
  else {
    let remaining = ih, sourceY = 0;
    const pagePx = (h-16) / ratio;
    while(remaining > 0){
      const pageCanvas = document.createElement('canvas'); pageCanvas.width = canvas.width; pageCanvas.height = Math.min(pagePx, canvas.height-sourceY);
      const ctx = pageCanvas.getContext('2d'); ctx.drawImage(canvas, 0, sourceY, canvas.width, pageCanvas.height, 0, 0, canvas.width, pageCanvas.height);
      pdf.addImage(pageCanvas.toDataURL('image/png'), 'PNG', left, y, iw, pageCanvas.height*ratio);
      sourceY += pageCanvas.height; remaining -= pageCanvas.height*ratio; if (remaining>0) pdf.addPage();
    }
  }
  pdf.save(filename);
}
export function shareWhatsApp(text){ window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank'); }
export function exportWorkbook(sheets, filename='tick-tick-duck.xlsx'){
  const wb = XLSX.utils.book_new();
  Object.entries(sheets).forEach(([name, rows])=>{
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{提示:'沒有資料'}]);
    const keys = Object.keys(rows[0] || {提示:'沒有資料'});
    ws['!cols'] = keys.map(k=>({ wch: Math.max(12, k.length + 8) }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0,31));
  });
  XLSX.writeFile(wb, filename);
}
