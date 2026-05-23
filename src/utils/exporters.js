import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
export async function exportElementImage(id,name='tick-tick-duck.png'){const el=document.getElementById(id);if(!el)return;const canvas=await html2canvas(el,{scale:2,backgroundColor:'#ffffff',useCORS:true});canvas.toBlob(blob=>saveAs(blob,name))}
export async function exportElementPdf(id,name='tick-tick-duck.pdf',orientation='landscape'){const el=document.getElementById(id);if(!el)return;const canvas=await html2canvas(el,{scale:2,backgroundColor:'#ffffff',useCORS:true});const img=canvas.toDataURL('image/png');const pdf=new jsPDF({orientation,unit:'mm',format:'a4'});const w=pdf.internal.pageSize.getWidth(),h=pdf.internal.pageSize.getHeight();const ratio=Math.min(w/canvas.width,h/canvas.height)*canvas.width;const imgH=canvas.height*ratio/canvas.width;pdf.addImage(img,'PNG',0,0,ratio,imgH);pdf.save(name)}
export function shareWhatsApp(text){window.open(`https://wa.me/?text=${encodeURIComponent(text)}`,'_blank')}
export function exportStatsExcel(stats){const wb=XLSX.utils.book_new();for(const [name,rows] of Object.entries(stats)){const ws=XLSX.utils.json_to_sheet(rows);const range=XLSX.utils.decode_range(ws['!ref']||'A1:A1');ws['!cols']=Array.from({length:range.e.c+1},()=>({wch:18}));XLSX.utils.book_append_sheet(wb,ws,name.slice(0,31))}const out=XLSX.write(wb,{bookType:'xlsx',type:'array'});saveAs(new Blob([out]),'TickTickDuck_活動統計.xlsx')}
