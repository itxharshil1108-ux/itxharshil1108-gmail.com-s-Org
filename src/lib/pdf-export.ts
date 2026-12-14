import { jsPDF } from 'jspdf';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-z0-9-_]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'studymate_export';
}

export function exportTextAsPdf(params: {
  title: string;
  subtitle?: string;
  sections: Array<{ heading?: string; body: string }>;
  fileName: string;
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 54;
    }
  };

  // Header brand
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(37, 99, 235);
  doc.text('STUDYMATE AI', margin, y);
  y += 22;

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(params.title, maxWidth) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 21 + 4;

  if (params.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    const subLines = doc.splitTextToSize(params.subtitle, maxWidth) as string[];
    doc.text(subLines, margin, y);
    y += subLines.length * 14 + 8;
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  for (const section of params.sections) {
    if (section.heading) {
      ensureSpace(28);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(30, 41, 59);
      const headingLines = doc.splitTextToSize(section.heading, maxWidth) as string[];
      doc.text(headingLines, margin, y);
      y += headingLines.length * 16 + 4;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);

    const cleanedBody = section.body
      .replace(/^#{1,4}\s+/gm, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1');

    const paragraphs = cleanedBody.split('\n');
    for (const para of paragraphs) {
      if (!para.trim()) {
        y += 8;
        continue;
      }
      const lines = doc.splitTextToSize(para, maxWidth) as string[];
      for (const line of lines) {
        ensureSpace(16);
        doc.text(line, margin, y);
        y += 15;
      }
    }
    y += 12;
  }

  doc.save(`${sanitizeFileName(params.fileName)}.pdf`);
}
