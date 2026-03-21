"use client";
import React, { useState, useEffect } from "react";
import { loadPdf, renderPageToImage } from "../utils/pdfImport";

export default function PdfPageSelector({ file, onSelect, onCancel }) {
  const [numPages, setNumPages] = useState(0);
  const [selectedPages, setSelectedPages] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [pdfDoc, setPdfDoc] = useState(null);

  useEffect(() => {
    loadPdf(file).then(({ pdf, numPages }) => {
      setPdfDoc(pdf);
      setNumPages(numPages);
      if (numPages === 1) {
        // Auto-select and skip dialog for single-page PDFs
        setSelectedPages(new Set([1]));
      }
      setLoading(false);
    });
  }, [file]);

  // Auto-import single-page PDFs
  useEffect(() => {
    if (!loading && numPages === 1 && pdfDoc) {
      (async () => {
        const result = await renderPageToImage(pdfDoc, 1);
        onSelect([{ ...result, pageNum: 1 }]);
      })();
    }
  }, [loading, numPages, pdfDoc, onSelect]);

  const togglePage = (pageNum) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      return next;
    });
  };

  const handleConfirm = async () => {
    if (!pdfDoc || selectedPages.size === 0) return;
    setLoading(true);
    const results = [];
    for (const pageNum of Array.from(selectedPages).sort()) {
      const result = await renderPageToImage(pdfDoc, pageNum);
      results.push({ ...result, pageNum });
    }
    onSelect(results);
  };

  if (loading) {
    return (
      <div className="pdf-modal-overlay">
        <div className="pdf-modal">
          <p>Loading PDF...</p>
        </div>
      </div>
    );
  }

  if (numPages === 1) return null; // Auto-imported

  return (
    <div className="pdf-modal-overlay">
      <div className="pdf-modal">
        <h3 style={{ marginBottom: 12 }}>Select pages to import</h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              onClick={() => togglePage(pageNum)}
              style={{
                padding: "8px 16px",
                border: `2px solid ${selectedPages.has(pageNum) ? "#2563eb" : "#d1d5db"}`,
                borderRadius: 6,
                background: selectedPages.has(pageNum) ? "#eff6ff" : "#fff",
                cursor: "pointer",
              }}
            >
              Page {pageNum}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button className="toolbar-btn" onClick={onCancel}>Cancel</button>
          <button
            className="toolbar-btn toolbar-btn-active"
            onClick={handleConfirm}
            disabled={selectedPages.size === 0}
          >
            Import ({selectedPages.size})
          </button>
        </div>
      </div>
    </div>
  );
}
