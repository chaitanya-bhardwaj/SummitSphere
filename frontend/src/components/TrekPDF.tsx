import { useState } from 'react';
import type { jsPDF as JsPDFClass } from 'jspdf';
import { FileText, Loader2 } from 'lucide-react';
import { buildPackingList } from '../lib/packing';
import { planningRows } from '../lib/trekGuide';
import { getTrekImage } from '../lib/trekImages';
import type { Trek } from '../types';

type RGB = [number, number, number];

interface JsPDFWithAutoTable extends JsPDFClass {
  lastAutoTable?: { finalY: number };
}

const sanitize = (text: string): string =>
  text
    .replaceAll('₹', 'Rs. ')
    .replaceAll('–', '-')
    .replaceAll('—', ' - ')
    .replaceAll('’', "'")
    .replaceAll('‘', "'")
    .replaceAll('“', '"')
    .replaceAll('”', '"')
    .replaceAll('…', '...')
    .replaceAll('·', '|')
    .replaceAll('≤', '<=')
    .replaceAll('≥', '>=')
    .replaceAll('×', 'x')
    .replaceAll('°', ' deg ')
    .replace(/[^\x20-\xFF\n]/g, '');

const loadCoverDataUrl = (url: string, targetW = 1400, targetH = 600): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.setAttribute('crossOrigin', 'anonymous');
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas context unavailable'));

      // Crop like CSS object-fit: cover and composite smooth dark scrim directly on canvas
      const scale = Math.max(targetW / img.width, targetH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);

      const grad = ctx.createLinearGradient(0, targetH * 0.42, 0, targetH);
      grad.addColorStop(0, 'rgba(18, 32, 24, 0)');
      grad.addColorStop(1, 'rgba(18, 32, 24, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, targetW, targetH);

      resolve(canvas.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = reject;
    img.src = url;
  });

const TrekPDF = ({ trek }: { trek: Trek }) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const generatePDF = async () => {
    if (!trek) return;
    setIsGenerating(true);

    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ]);

    const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as JsPDFWithAutoTable;
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const M = 14;
    const contentW = W - M * 2;

    const forest: RGB = [45, 106, 79];
    const darkGreen: RGB = [18, 32, 24];
    const ink: RGB = [26, 18, 8];
    const bodyText: RGB = [64, 56, 46];
    const muted: RGB = [125, 112, 95];
    const parchment: RGB = [244, 240, 232];
    const border: RGB = [223, 216, 203];
    const white: RGB = [255, 255, 255];

    const elevationLabel = trek.guide?.highPointM
      ? 'HIGH POINT'
      : trek.sourceUrl
        ? 'PIN ELEVATION'
        : 'MAX ALTITUDE';
    const elevationValue = trek.guide?.highPointM
      ? `${trek.guide.highPointM.toLocaleString('en-IN')} m`
      : `${trek.maxAltitude?.toLocaleString('en-IN') ?? 'N/A'} ft`;
    const durationValue = `${trek.duration} ${trek.duration === 1 ? 'day' : 'days'}`;
    const coords = trek.geometry?.coordinates?.length === 2
      ? `${trek.geometry.coordinates[1].toFixed(4)} N, ${trek.geometry.coordinates[0].toFixed(4)} E`
      : null;

    const drawFooter = (pageNum: number, total: number) => {
      doc.setDrawColor(...border);
      doc.setLineWidth(0.25);
      doc.line(M, H - 12, W - M, H - 12);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...muted);
      doc.text(sanitize(`SummitSphere  |  ${trek.name}`), M, H - 6.5);
      doc.text(`Page ${pageNum} of ${total}`, W - M, H - 6.5, { align: 'right' });
    };

    const drawContinuationHeader = () => {
      doc.setFillColor(...darkGreen);
      doc.rect(0, 0, W, 16, 'F');
      doc.setFillColor(...forest);
      doc.rect(0, 16, W, 1.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...white);
      doc.text(sanitize(trek.name.toUpperCase()), M, 10.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(185, 218, 198);
      doc.text('SUMMITSPHERE TREK GUIDE', W - M, 10.5, { align: 'right' });
    };

    let y = 0;

    const ensureSpace = (neededMm: number) => {
      if (y + neededMm > H - 18) {
        doc.addPage();
        drawContinuationHeader();
        y = 26;
      }
    };

    const drawSectionHeading = (title: string) => {
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...ink);
      doc.text(sanitize(title), M, y);
      doc.setDrawColor(...forest);
      doc.setLineWidth(0.5);
      doc.line(M, y + 2.2, M + 22, y + 2.2);
      doc.setDrawColor(...border);
      doc.setLineWidth(0.2);
      doc.line(M + 22, y + 2.2, W - M, y + 2.2);
      y += 8;
    };

    const drawPill = (x: number, py: number, w: number, label: string, value: string) => {
      doc.setFillColor(...parchment);
      doc.setDrawColor(...border);
      doc.setLineWidth(0.2);
      doc.roundedRect(x, py, w, 16, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(...muted);
      doc.text(label, x + w / 2, py + 5.2, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const cleanVal = sanitize(value);
      const labelWidth = doc.getTextWidth(cleanVal);
      if (labelWidth > w - 4) doc.setFontSize(9.5 * (w - 4) / labelWidth);
      doc.setTextColor(...ink);
      doc.text(cleanVal, x + w / 2, py + 12.2, { align: 'center' });
    };

    try {
      // 1. Cover hero (properly cropped + smooth dark scrim composited on canvas)
      const heroH = 90;
      try {
        const b64 = await loadCoverDataUrl(getTrekImage(trek.name, trek.imageUrl), 1400, 600);
        doc.addImage(b64, 'JPEG', 0, 0, W, heroH, undefined, 'FAST');
      } catch {
        doc.setFillColor(...darkGreen);
        doc.rect(0, 0, W, heroH, 'F');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(26);
      const titleText = sanitize(trek.name);
      const titleWidth = doc.getTextWidth(titleText);
      if (titleWidth > contentW) doc.setFontSize(26 * contentW / titleWidth);
      doc.setTextColor(...white);
      doc.text(titleText, M, heroH - 13);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(210, 232, 218);
      doc.text(sanitize(`${trek.state}  |  ${trek.difficulty}  |  ${durationValue}  |  ${elevationValue}`), M, heroH - 5.5);

      // Forest accent strip
      doc.setFillColor(...forest);
      doc.rect(0, heroH, W, 6.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...white);
      doc.text('SUMMITSPHERE TREK GUIDE', M, heroH + 4.4);
      if (coords) {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(210, 232, 218);
        doc.text(`GPS: ${coords}`, W - M, heroH + 4.4, { align: 'right' });
      }

      // 2. Stat pills
      const pillY = heroH + 11;
      const pillW = (contentW - 9) / 4;
      [
        { label: elevationLabel, value: elevationValue },
        { label: 'DURATION', value: durationValue },
        { label: 'DIFFICULTY', value: trek.difficulty },
        { label: 'STATE', value: trek.state },
      ].forEach((s, i) => drawPill(M + i * (pillW + 3), pillY, pillW, s.label, s.value));

      y = pillY + 24;

      // 3. About This Trek
      drawSectionHeading('About This Trek');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...bodyText);
      const descLines = doc.splitTextToSize(sanitize(trek.description || 'No description supplied.'), contentW) as string[];
      for (const line of descLines) {
        ensureSpace(6);
        doc.text(line, M, y);
        y += 4.8;
      }
      y += 6;

      // 4. Route Snapshot (non-redundant trailhead, finish, GPS, best months)
      const snapshot: [string, string][] = [];
      if (trek.startPoint && trek.endPoint && trek.startPoint === trek.endPoint) {
        snapshot.push(['Start & Finish', trek.startPoint]);
      } else {
        if (trek.startPoint) snapshot.push(['Start Point', trek.startPoint]);
        if (trek.endPoint) snapshot.push(['Finish Point', trek.endPoint]);
      }
      if (coords) snapshot.push(['Trailhead GPS', coords]);
      if (trek.guide?.season) snapshot.push(['Best Months', trek.guide.season]);

      if (snapshot.length) {
        drawSectionHeading('Route Snapshot');
        autoTable(doc, {
          startY: y,
          margin: { top: 24, bottom: 18, left: M, right: M },
          didDrawPage: (data) => {
            if (data.pageNumber > 1) drawContinuationHeader();
          },
          body: snapshot.map(([k, v]) => [sanitize(k), sanitize(v)]),
          styles: { fontSize: 8.8, cellPadding: 3, overflow: 'linebreak', textColor: ink, lineColor: border, lineWidth: 0.15 },
          alternateRowStyles: { fillColor: parchment },
          columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold', textColor: forest } },
        });
        y = (doc.lastAutoTable?.finalY ?? y) + 9;
      }

      // 5. Plan Your Visit
      if (trek.guide) {
        const rows = planningRows(trek.guide).filter(([label]) => label !== 'Best months');
        drawSectionHeading('Plan Your Visit');
        autoTable(doc, {
          startY: y,
          margin: { top: 24, bottom: 18, left: M, right: M },
          didDrawPage: (data) => {
            if (data.pageNumber > 1) drawContinuationHeader();
          },
          body: rows.map((row) => row.map(sanitize)),
          styles: { fontSize: 8.8, cellPadding: 3.4, overflow: 'linebreak', textColor: ink, lineColor: border, lineWidth: 0.15 },
          alternateRowStyles: { fillColor: parchment },
          columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold', textColor: forest } },
        });
        y = (doc.lastAutoTable?.finalY ?? y) + 9;
      }

      // 6. Suggested Itinerary / Trail Route
      const days = trek.guide?.days || trek.itinerary || [];
      if (days.length) {
        drawSectionHeading(days.length > 1 ? 'Suggested Itinerary' : 'Trail Route');
        const itineraryRows = days.map((day, i) => [
          days.length > 1 ? `Day ${i + 1}` : 'Route',
          sanitize(typeof day === 'string' ? day : [day.title, day.description].filter(Boolean).join('\n')),
        ]);
        autoTable(doc, {
          startY: y,
          margin: { top: 24, bottom: 18, left: M, right: M },
          didDrawPage: (data) => {
            if (data.pageNumber > 1) drawContinuationHeader();
          },
          body: itineraryRows,
          styles: { fontSize: 8.8, cellPadding: 3.4, overflow: 'linebreak', textColor: ink, lineColor: border, lineWidth: 0.15 },
          alternateRowStyles: { fillColor: parchment },
          columnStyles: { 0: { cellWidth: 26, fontStyle: 'bold', textColor: forest } },
        });
        y = (doc.lastAutoTable?.finalY ?? y) + 9;
      }

      // 7. Printable 2-Column Packing Checklist
      const checklist = buildPackingList(trek);
      if (checklist.length) {
        drawSectionHeading('Packing Checklist');
        const colGap = 6;
        const colW = (contentW - colGap) / 2;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(...bodyText);

        for (let i = 0; i < checklist.length; i += 2) {
          const leftLines = doc.splitTextToSize(sanitize(checklist[i].name), colW - 7) as string[];
          const rightItem = checklist[i + 1];
          const rightLines = rightItem
            ? (doc.splitTextToSize(sanitize(rightItem.name), colW - 7) as string[])
            : [];
          const rowH = Math.max(leftLines.length, rightLines.length, 1) * 4.3 + 2.6;
          ensureSpace(rowH + 1);

          // Left checkbox & text
          doc.setDrawColor(...forest);
          doc.setLineWidth(0.35);
          doc.rect(M, y - 2.9, 3.2, 3.2, 'S');
          doc.text(leftLines, M + 5.2, y);

          // Right checkbox & text
          if (rightItem) {
            const rx = M + colW + colGap;
            doc.rect(rx, y - 2.9, 3.2, 3.2, 'S');
            doc.text(rightLines, rx + 5.2, y);
          }
          y += rowH;
        }
        y += 5;
      }

      // 8. Compact Sources (flowing inline, includes gallery credits & clickable URLs)
      const sourceEntries: { text: string; url?: string }[] = [];
      if (trek.sourceUrl) sourceEntries.push({ text: `Destination: ${trek.sourceUrl}`, url: trek.sourceUrl });
      trek.guide?.sources.forEach((url, idx) => sourceEntries.push({ text: `Guide ${idx + 1}: ${url}`, url }));
      if (trek.photo) {
        sourceEntries.push({ text: `Cover photo: ${trek.photo.title} by ${trek.photo.author} (${trek.photo.license})`, url: trek.photo.source });
      }
      trek.gallery?.forEach((img, idx) => {
        sourceEntries.push({ text: `Gallery ${idx + 1}: ${img.title} by ${img.author} (${img.license})`, url: img.source });
      });
      if (trek.osmId || trek.wayIds) {
        sourceEntries.push({ text: 'Map & Trail: OpenStreetMap contributors (ODbL) | Elevation: Open-Meteo / Copernicus DEM' });
      }

      if (sourceEntries.length) {
        ensureSpace(14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...muted);
        doc.text('SOURCES & CREDITS', M, y);
        y += 4.5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...muted);
        for (const entry of sourceEntries) {
          const wrapped = doc.splitTextToSize(sanitize(entry.text), contentW) as string[];
          ensureSpace(wrapped.length * 3.8 + 1);
          if (entry.url && wrapped.length === 1) {
            doc.textWithLink(wrapped[0], M, y, { url: entry.url });
          } else {
            doc.text(wrapped, M, y);
          }
          y += wrapped.length * 3.8 + 0.8;
        }
      }

      const total = doc.getNumberOfPages();
      for (let i = 1; i <= total; i++) {
        doc.setPage(i);
        drawFooter(i, total);
      }

      const safeFile = trek.name.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'Trek';
      doc.save(`${safeFile}_Trek_Guide.pdf`);
    } catch {
      alert('PDF generation failed. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <button
      type="button"
      onClick={generatePDF}
      disabled={isGenerating}
      className="ss-btn-ghost"
      style={{ width: '100%', padding: '12px 18px', opacity: isGenerating ? 0.65 : 1 }}
    >
      {isGenerating ? (
        <>
          <Loader2 size={14} style={{ animation: 'spin 0.9s linear infinite' }} /> Generating...
        </>
      ) : (
        <>
          <FileText size={14} /> Download Trek Guide
        </>
      )}
    </button>
  );
};

export default TrekPDF;
