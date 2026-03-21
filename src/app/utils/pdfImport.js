import * as pdfjsLib from "pdfjs-dist";

// Configure worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

/**
 * Load a PDF file and return page count.
 * @param {File} file
 * @returns {Promise<{ pdf: PDFDocumentProxy, numPages: number }>}
 */
export async function loadPdf(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  return { pdf, numPages: pdf.numPages };
}

/**
 * Render a single PDF page to a data URL.
 * @param {PDFDocumentProxy} pdf
 * @param {number} pageNumber (1-based)
 * @param {number} scale render scale (default 2 for clarity)
 * @returns {Promise<{ dataUrl: string, width: number, height: number }>}
 */
export async function renderPageToImage(pdf, pageNumber, scale = 2) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;
  const dataUrl = canvas.toDataURL("image/png");
  return {
    dataUrl,
    width: viewport.width / scale,
    height: viewport.height / scale,
  };
}
