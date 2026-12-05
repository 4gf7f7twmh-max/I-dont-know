// Kleinste gültige PDF-Datei mit einer Textzeile je Seite (für Import-Tests).
export function miniPdf(zeilen, titel = 'Testdokument') {
  const objekte = [];
  const seitenIds = zeilen.map((_, i) => 4 + i * 2);
  objekte[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objekte[2] = `<< /Type /Pages /Kids [${seitenIds.map((i) => `${i} 0 R`).join(' ')}] /Count ${zeilen.length} >>`;
  objekte[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  zeilen.forEach((z, i) => {
    const strom = `BT /F1 18 Tf 50 750 Td (${z.replace(/[()\\]/g, '\\$&')}) Tj ET`;
    objekte[4 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`;
    objekte[5 + i * 2] = `<< /Length ${strom.length} >>\nstream\n${strom}\nendstream`;
  });
  const infoId = objekte.length;
  objekte[infoId] = `<< /Title (${titel}) >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  for (let i = 1; i < objekte.length; i++) { offsets[i] = pdf.length; pdf += `${i} 0 obj\n${objekte[i]}\nendobj\n`; }
  const xref = pdf.length;
  pdf += `xref\n0 ${objekte.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objekte.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}
