"use client";
import React, { useState, useEffect } from "react";
import { loadPdf, renderPageToImage } from "../utils/pdfImport";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

export default function PdfPageSelector({ file, onSelect, onCancel }) {
  const [numPages, setNumPages] = useState(0);
  const [selectedPages, setSelectedPages] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [thumbnails, setThumbnails] = useState(new Map());

  useEffect(() => {
    loadPdf(file).then(({ pdf, numPages }) => {
      setPdfDoc(pdf);
      setNumPages(numPages);
      if (numPages === 1) setSelectedPages(new Set([1]));
      setLoading(false);

      // Kick off all thumbnail renders in parallel
      for (let i = 1; i <= numPages; i++) {
        const pageNum = i;
        renderPageToImage(pdf, pageNum, 0.3).then(({ dataUrl }) => {
          setThumbnails((prev) => new Map(prev).set(pageNum, dataUrl));
        });
      }
    });
  }, [file]);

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
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[200]">
        <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-2xl shadow-black/60">
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
            <p className="text-sm text-slate-300">Loading PDF…</p>
          </div>
        </div>
      </div>
    );
  }

  if (numPages === 1) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[200]">
      <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 w-[640px] max-w-[90vw] shadow-2xl shadow-black/60">
        <h3 className="text-sm font-bold text-slate-100 mb-1">Select pages to import</h3>
        <p className="text-xs text-slate-400 mb-4">Choose which pages to load onto the canvas.</p>

        <div className="grid grid-cols-3 gap-3 mb-5 max-h-[60vh] overflow-y-auto pr-1">
          {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => {
            const selected = selectedPages.has(pageNum);
            const thumb = thumbnails.get(pageNum);
            return (
              <button
                key={pageNum}
                onClick={() => togglePage(pageNum)}
                className={cn(
                  "relative flex flex-col items-center rounded-lg border-2 overflow-hidden transition-all",
                  selected
                    ? "border-blue-500 shadow-md shadow-blue-500/20"
                    : "border-slate-700 hover:border-slate-500"
                )}
              >
                {/* Thumbnail or spinner */}
                <div className="w-full bg-slate-800 aspect-[3/4] flex items-center justify-center">
                  {thumb ? (
                    <img src={thumb} alt={`Page ${pageNum}`} className="w-full h-full object-contain" />
                  ) : (
                    <div className="w-5 h-5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
                  )}
                </div>

                {/* Page label */}
                <div className={cn(
                  "w-full py-1.5 text-center text-xs font-medium transition-colors",
                  selected ? "bg-blue-500/20 text-blue-300" : "bg-slate-800 text-slate-400"
                )}>
                  Page {pageNum}
                </div>

                {/* Selected checkmark */}
                {selected && (
                  <div className="absolute top-1.5 right-1.5 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center shadow">
                    <Check size={11} strokeWidth={3} className="text-white" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 justify-end">
          <Button
            size="sm"
            variant="ghost"
            onClick={onCancel}
            className="text-slate-400 hover:text-white hover:bg-slate-700 border border-slate-700"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleConfirm}
            disabled={selectedPages.size === 0}
            className="bg-blue-500 hover:bg-blue-600 text-white font-semibold shadow-md shadow-blue-500/30 disabled:opacity-40"
          >
            Import {selectedPages.size > 0 && `(${selectedPages.size})`}
          </Button>
        </div>
      </div>
    </div>
  );
}
