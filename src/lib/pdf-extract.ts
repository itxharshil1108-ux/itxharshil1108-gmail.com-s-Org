import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
}

export async function extractTextFromPdfBuffer(buffer: Buffer): Promise<PdfExtractionResult> {
  // Validate PDF magic header (%PDF-)
  const header = buffer.subarray(0, 5).toString('ascii');
  if (!header.startsWith('%PDF-')) {
    throw new Error('Invalid file format. Please upload a valid PDF document.');
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;
  const maxPagesToRead = Math.min(pageCount, 40);
  const pages: string[] = [];

  for (let i = 1; i <= maxPagesToRead; i++) {
    const page = await pdfDoc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pages.push(`[Page ${i}]\n${strings.join(' ')}`);
  }

  await pdfDoc.cleanup();

  return {
    text: pages.join('\n\n').trim(),
    pageCount,
  };
}
