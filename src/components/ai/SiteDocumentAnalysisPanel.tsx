import React, { useEffect, useState } from 'react';
import {
  FileText,
  UploadCloud,
  X,
  Loader2,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  History,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import type { SiteDocumentAnalysisResult } from '../../types/platform';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SiteDocumentAnalysisPanel: React.FC = () => {
  const { locale, user, pushToast } = useApp();
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [result, setResult] = useState<SiteDocumentAnalysisResult | null>(null);
  const [history, setHistory] = useState<SiteDocumentAnalysisResult[]>([]);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    fetch('/api/ai/document-analyses', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { analyses?: SiteDocumentAnalysisResult[] } | null) => {
        if (Array.isArray(d?.analyses)) setHistory(d.analyses);
      })
      .catch(() => undefined);
  }, [user]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectedFile = (candidate: File | null) => {
    if (!candidate) return;
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    const ext = candidate.name.split('.').pop()?.toLowerCase() || '';
    if (!allowed.includes(candidate.type) && !['jpg', 'jpeg', 'png', 'pdf'].includes(ext)) {
      pushToast('Please select a JPG, PNG, or PDF document.', 'error');
      return;
    }
    if (candidate.size > 10 * 1024 * 1024) {
      pushToast('Maximum file size is 10 MB.', 'error');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(candidate);
    setPreviewUrl(candidate.type.startsWith('image/') ? URL.createObjectURL(candidate) : null);
    setResult(null);
  };

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
  };

  const runAnalysis = async () => {
    if (!file || analyzing) return;
    setAnalyzing(true);
    setProgressPct(18);
    const timer = window.setInterval(() => {
      setProgressPct((prev) => (prev < 86 ? prev + 8 : prev));
    }, 650);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read document'));
        reader.readAsDataURL(file);
      });
      const fileBase64 = dataUrl.split(',')[1] || '';

      const res = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
          fileBase64,
          notes: notes.trim() || undefined,
          language: locale,
        }),
      });

      const json = (await res.json()) as {
        analysis?: SiteDocumentAnalysisResult;
        error?: string;
      };
      if (!res.ok || !json.analysis) {
        throw new Error(json.error || 'Could not analyze document.');
      }

      setProgressPct(100);
      setResult(json.analysis);
      if (user) {
        setHistory((prev) => [json.analysis!, ...prev.slice(0, 8)]);
      }
      pushToast(`Analyzed "${file.name}" cleanly.`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Document analysis failed.', 'error');
    } finally {
      window.clearInterval(timer);
      setAnalyzing(false);
    }
  };

  const renderBullets = (title: string, items: string[], emptyLabel: string) => (
    <div className="rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/60 dark:bg-[#050505] p-4 space-y-2">
      <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#8C5828] dark:text-[#00C8FF]">
        {title}
      </h4>
      {items.length > 0 ? (
        <ul className="space-y-1.5 text-xs text-[#2E2218] dark:text-[#E4E4E7]">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 leading-relaxed">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#8C5828] dark:bg-[#168BFF] shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-[#85705B] dark:text-[#71717A]">{emptyLabel}</p>
      )}
    </div>
  );

  return (
    <div className="mt-6 rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] p-5 sm:p-6 space-y-5 shadow-sm dark:shadow-sheet">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DCCCB4] dark:border-[#242424] pb-4">
        <div>
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C5828] dark:text-[#00C8FF] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Multimodal Site Document Inspector
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#241A12] dark:text-white mt-1">
            Upload Your Site Documents for AI Analysis
          </h2>
          <p className="text-xs text-[#614F3D] dark:text-[#A1A1AA] mt-1">
            Upload a 7/12 extract, village map, layout drawing, site photograph, or multi-page PDF (JPG, PNG, PDF up to 10 MB) for preliminary review.
          </p>
        </div>
        <span className="shrink-0 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/70 dark:bg-[#050505] px-3 py-1.5 text-[11px] font-semibold text-[#614F3D] dark:text-[#A1A1AA]">
          Supports JPG · PNG · Multi-Page PDF
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Dropzone + Controls */}
        <div className="lg:col-span-5 space-y-4">
          {!file ? (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleSelectedFile(e.dataTransfer.files?.[0] || null);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-10 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-[#8C5828] dark:border-[#168BFF] bg-[#8C5828]/10 dark:bg-[#168BFF]/10'
                  : 'border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/55 dark:bg-[#050505] hover:border-[#8C5828]/70 dark:hover:border-[#168BFF]/70'
              }`}
            >
              <UploadCloud className="w-8 h-8 text-[#8C5828] dark:text-[#168BFF] mb-3" />
              <p className="font-display text-sm font-bold text-[#241A12] dark:text-white">
                Drag &amp; drop site map, photo, or PDF
              </p>
              <p className="text-xs text-[#614F3D] dark:text-[#A1A1AA] mt-1">or click Browse Files from device</p>
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#8C5828] dark:bg-[#168BFF] px-4 py-2 text-xs font-semibold text-white">
                Browse Files
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={(e) => handleSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          ) : (
            <div className="rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/55 dark:bg-[#050505] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={file.name}
                      className="h-14 w-14 rounded-lg border border-[#DCCCB4] dark:border-[#242424] object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#111111] text-[#8C5828] dark:text-[#00C8FF]">
                      <FileText className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold text-[#241A12] dark:text-white truncate">{file.name}</p>
                    <p className="text-[11px] text-[#614F3D] dark:text-[#A1A1AA] mt-0.5 tabular-nums">
                      {file.type || 'PDF'} · {formatBytes(file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="cursor-pointer rounded border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-semibold text-[#614F3D] dark:text-[#A1A1AA] hover:border-[#8C5828] dark:hover:border-[#168BFF] hover:text-[#241A12] dark:hover:text-white">
                    Replace
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                      onChange={(e) => handleSelectedFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={clearFile}
                    className="rounded p-1 text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#241A12] dark:hover:text-white hover:bg-[#EDE3D0] dark:hover:bg-[#111111]"
                    aria-label="Remove file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#614F3D] dark:text-[#A1A1AA] mb-1">
                  Optional Site Context (Village / Purpose / Survey No.)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Gut No. 42, Lingali, boundary check before fencing"
                  className="w-full rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-3 py-2 text-xs text-[#241A12] dark:text-white"
                />
              </div>

              {analyzing && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-[#8C5828] dark:text-[#00C8FF]">
                    <span>Inspecting uploaded site document…</span>
                    <span className="tabular-nums">{progressPct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#EDE3D0] dark:bg-[#111111] overflow-hidden">
                    <div
                      className="h-full bg-[#8C5828] dark:bg-gradient-to-r dark:from-[#168BFF] dark:to-[#00C8FF] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={analyzing}
                onClick={() => void runAnalysis()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-gradient-to-r dark:from-[#168BFF] dark:to-[#00C8FF] dark:hover:opacity-95 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Analyzing Document…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Analyze Document
                  </>
                )}
              </button>
            </div>
          )}

          {history.length > 0 && (
            <div className="rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/55 dark:bg-[#050505] p-3.5 space-y-2">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#614F3D] dark:text-[#A1A1AA]">
                <History className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#168BFF]" /> Recent Document Reviews
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {history.map((item, idx) => (
                  <button
                    key={item.id ?? idx}
                    type="button"
                    onClick={() => setResult(item)}
                    className="w-full flex items-center justify-between gap-2 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-3 py-2 text-left text-xs hover:border-[#8C5828] dark:hover:border-[#168BFF]"
                  >
                    <span className="truncate font-semibold text-[#241A12] dark:text-white">{item.fileName}</span>
                    <span className="shrink-0 text-[10px] text-[#8C5828] dark:text-[#00C8FF]">Open</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Structured 6-Section Analysis Output */}
        <div className="lg:col-span-7">
          {!result ? (
            <div className="rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/55 dark:bg-[#050505] p-8 text-center space-y-3 h-full flex flex-col justify-center">
              <CheckCircle2 className="w-8 h-8 text-[#8C5828] dark:text-[#168BFF] mx-auto" />
              <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">
                Structured 6-Point Engineering Review
              </h3>
              <p className="text-xs text-[#614F3D] dark:text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
                SurveyX AI inspects legible labels, boundary remarks, terrain features, missing datum/scale information, and field survey preparation steps — never inventing unclear dimensions.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#8C5828]/40 dark:border-[#168BFF]/40 bg-[#EDE3D0]/60 dark:bg-[#050505] p-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C5828] dark:text-[#00C8FF]">
                    1. Document Overview · {result.fileName}
                  </p>
                  <p className="text-xs sm:text-sm text-[#241A12] dark:text-white leading-relaxed mt-1">
                    {result.documentOverview}
                  </p>
                </div>
                {file && (
                  <button
                    type="button"
                    onClick={() => void runAnalysis()}
                    className="inline-flex items-center gap-1 rounded border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#111111] px-2.5 py-1 text-[11px] font-semibold text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#241A12] dark:hover:text-white"
                  >
                    <RefreshCw className="w-3 h-3" /> Re-run
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {renderBullets(
                  '2. Visible Boundary Conditions',
                  result.visibleBoundaryConditions,
                  'No clear boundary lines observable in this file.'
                )}
                {renderBullets(
                  '3. Identified Features',
                  result.identifiedFeatures,
                  'No distinct landmarks or features explicitly marked.'
                )}
                {renderBullets(
                  '4. Possible Observations',
                  result.possibleObservations,
                  'Physical field reconnaissance recommended.'
                )}
                {renderBullets(
                  '5. Missing Information',
                  result.missingInformation,
                  'Verify datum, north arrow, and adjacent plot witnesses.'
                )}
              </div>

              {renderBullets(
                '6. Recommended Next Steps',
                result.recommendedNextSteps,
                'Contact S.R. Associates (+91 99757 65600) to schedule a physical Total Station / GNSS-RTK visit.'
              )}

              <div className="rounded-xl border border-[#8C5828]/35 dark:border-[#168BFF]/35 bg-[#8C5828]/10 dark:bg-[#168BFF]/10 p-3.5 flex items-start gap-2.5 text-xs text-[#241A12] dark:text-white/90">
                <ShieldAlert className="w-4 h-4 text-[#8C5828] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                <p className="leading-relaxed">{result.disclaimer}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
