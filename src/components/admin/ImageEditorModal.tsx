import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  RotateCcw,
  RotateCw,
  Undo2,
  RefreshCcw,
  Crop,
  ZoomIn,
  Check,
  SlidersHorizontal,
  Lock,
  Unlock,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export interface EditedImageResult {
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  preview: string;
  width: number;
  height: number;
  sizeBytes: number;
  originalWidth: number;
  originalHeight: number;
  originalSizeBytes: number;
  quality: number;
  fileName: string;
}

interface ImageEditorModalProps {
  open: boolean;
  file: File | null;
  title?: string;
  initialAspect?: AspectPreset;
  onCancel: () => void;
  onConfirm: (result: EditedImageResult) => void;
}

export type AspectPreset = 'free' | 'original' | '1:1' | '4:3' | '16:9' | '3:2';

type OutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';

interface QualityOption {
  label: string;
  value: number;
}

const QUALITY_OPTIONS: QualityOption[] = [
  { label: 'Low 60%', value: 0.6 },
  { label: 'Medium 75%', value: 0.75 },
  { label: 'High 85%', value: 0.85 },
  { label: 'Ultra 95%', value: 0.95 },
  { label: 'Original', value: 1.0 },
];

const ASPECT_OPTIONS: { id: AspectPreset; label: string; ratio: number | null }[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: 'original', label: 'Original', ratio: -1 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
];

interface EditorState {
  rotation: number; // 0, 90, 180, 270
  zoom: number;
  panX: number; // normalized -0.5 to 0.5 relative to source
  panY: number;
  aspect: AspectPreset;
  quality: number;
  format: OutputFormat;
  cropX: number; // 0..1 of preview canvas
  cropY: number;
  cropW: number;
  cropH: number;
  outWidth: number;
  outHeight: number;
  lockAspect: boolean;
}

const MAX_DIMENSION = 1920;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_INPUT_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function estimateBase64Bytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

function stripDataUrlPrefix(dataUrl: string): string {
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
}

function getDefaultOutputFormat(fileType: string): OutputFormat {
  if (fileType === 'image/png') return 'image/png';
  if (fileType === 'image/webp') return 'image/webp';
  return 'image/jpeg';
}

function makeInitialState(
  w: number,
  h: number,
  fileType: string,
  aspect: AspectPreset
): EditorState {
  const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h, 1));
  const outWidth = Math.max(1, Math.round(w * scale));
  const outHeight = Math.max(1, Math.round(h * scale));
  return {
    rotation: 0,
    zoom: 1,
    panX: 0,
    panY: 0,
    aspect,
    quality: 0.85,
    format: getDefaultOutputFormat(fileType),
    cropX: 0,
    cropY: 0,
    cropW: 1,
    cropH: 1,
    outWidth,
    outHeight,
    lockAspect: true,
  };
}

/**
 * Reusable image crop, rotate, zoom, resize, format & quality editor for all admin upload flows.
 * Rendered via React portal to document.body so parent overflow/stacking never clips it.
 */
export const ImageEditorModal: React.FC<ImageEditorModalProps> = ({
  open,
  file,
  title = 'Edit, Crop & Optimize Image',
  initialAspect = 'free',
  onCancel,
  onConfirm,
}) => {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [state, setState] = useState<EditorState | null>(null);
  const [history, setHistory] = useState<EditorState[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [estimatedSize, setEstimatedSize] = useState<number>(0);
  const [processing, setProcessing] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    orig: EditorState;
  } | null>(null);

  // Load source image safely when modal opens
  useEffect(() => {
    if (!open || !file) {
      setImgEl(null);
      setLoadError(null);
      setState(null);
      setHistory([]);
      setPreviewUrl('');
      setEstimatedSize(0);
      return;
    }

    const mimeLower = (file.type || '').toLowerCase();
    if (mimeLower && !ALLOWED_INPUT_TYPES.includes(mimeLower)) {
      setLoadError('Please choose a valid JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setLoadError('Image is larger than 10 MB. Please choose a smaller file.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    let active = true;

    img.onload = () => {
      if (!active) return;
      if (!img.naturalWidth || !img.naturalHeight) {
        setLoadError('Could not decode image dimensions. Please choose another file.');
        return;
      }
      setLoadError(null);
      setImgEl(img);
      const init = makeInitialState(img.naturalWidth, img.naturalHeight, mimeLower, initialAspect);
      // Apply initial aspect crop box if requested
      if (initialAspect !== 'free' && initialAspect !== 'original') {
        const target = ASPECT_OPTIONS.find((a) => a.id === initialAspect)?.ratio ?? null;
        if (target && target > 0) {
          const imgRatio = img.naturalWidth / img.naturalHeight;
          if (imgRatio > target) {
            const cw = target / imgRatio;
            init.cropX = (1 - cw) / 2;
            init.cropW = cw;
          } else {
            const ch = imgRatio / target;
            init.cropY = (1 - ch) / 2;
            init.cropH = ch;
          }
          init.outHeight = Math.max(1, Math.round(init.outWidth / target));
        }
      }
      setState(init);
      setHistory([]);
    };

    img.onerror = () => {
      if (!active) return;
      setLoadError('Could not open this image file. It may be corrupted or unsupported.');
    };

    img.src = objectUrl;
    return () => {
      active = false;
      URL.revokeObjectURL(objectUrl);
    };
  }, [open, file, initialAspect]);

  const getRotatedDims = useCallback(
    (s: EditorState) => {
      if (!imgEl) return { rw: 1, rh: 1 };
      const swapped = s.rotation === 90 || s.rotation === 270;
      return {
        rw: swapped ? imgEl.naturalHeight : imgEl.naturalWidth,
        rh: swapped ? imgEl.naturalWidth : imgEl.naturalHeight,
      };
    },
    [imgEl]
  );

  // Render final cropped/rotated/resized image to a data URL
  const renderOutputDataUrl = useCallback(
    (s: EditorState, forConfirm = false): { dataUrl: string; width: number; height: number } | null => {
      if (!imgEl) return null;
      const { rw, rh } = getRotatedDims(s);

      // Step 1: draw rotated + zoomed source into intermediate canvas matching rotated dimensions
      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = rw;
      baseCanvas.height = rh;
      const bctx = baseCanvas.getContext('2d');
      if (!bctx) return null;

      if (s.format === 'image/jpeg') {
        bctx.fillStyle = '#FFFFFF';
        bctx.fillRect(0, 0, rw, rh);
      } else {
        bctx.clearRect(0, 0, rw, rh);
      }

      bctx.save();
      bctx.translate(rw / 2 + s.panX * rw, rh / 2 + s.panY * rh);
      bctx.scale(s.zoom, s.zoom);
      bctx.rotate((s.rotation * Math.PI) / 180);
      bctx.drawImage(imgEl, -imgEl.naturalWidth / 2, -imgEl.naturalHeight / 2);
      bctx.restore();

      // Step 2: extract crop box and scale to output dimensions
      const sx = Math.max(0, Math.round(s.cropX * rw));
      const sy = Math.max(0, Math.round(s.cropY * rh));
      const sw = Math.max(1, Math.min(rw - sx, Math.round(s.cropW * rw)));
      const sh = Math.max(1, Math.min(rh - sy, Math.round(s.cropH * rh)));

      const maxSide = forConfirm ? Math.max(s.outWidth, s.outHeight, 1) : 720;
      const finalW = forConfirm
        ? Math.max(1, Math.min(MAX_DIMENSION, Math.round(s.outWidth)))
        : Math.max(1, Math.round((sw / Math.max(sw, sh)) * Math.min(maxSide, sw)));
      const finalH = forConfirm
        ? Math.max(1, Math.min(MAX_DIMENSION, Math.round(s.outHeight)))
        : Math.max(1, Math.round((sh / Math.max(sw, sh)) * Math.min(maxSide, sh)));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = forConfirm ? finalW : Math.max(1, Math.min(MAX_DIMENSION, Math.round(s.outWidth)));
      outCanvas.height = forConfirm ? finalH : Math.max(1, Math.min(MAX_DIMENSION, Math.round(s.outHeight)));
      const octx = outCanvas.getContext('2d');
      if (!octx) return null;

      if (s.format === 'image/jpeg') {
        octx.fillStyle = '#FFFFFF';
        octx.fillRect(0, 0, outCanvas.width, outCanvas.height);
      } else {
        octx.clearRect(0, 0, outCanvas.width, outCanvas.height);
      }

      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(baseCanvas, sx, sy, sw, sh, 0, 0, outCanvas.width, outCanvas.height);

      const q = s.quality >= 1 ? 1.0 : Math.max(0.5, Math.min(0.99, s.quality));
      const dataUrl = outCanvas.toDataURL(s.format, q);
      return {
        dataUrl,
        width: outCanvas.width,
        height: outCanvas.height,
      };
    },
    [imgEl, getRotatedDims]
  );

  // Debounced live preview + compressed byte estimate
  useEffect(() => {
    if (!open || !imgEl || !state) return;
    const timer = window.setTimeout(() => {
      const rendered = renderOutputDataUrl(state, true);
      if (rendered) {
        setPreviewUrl(rendered.dataUrl);
        setEstimatedSize(estimateBase64Bytes(rendered.dataUrl));
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [open, imgEl, state, renderOutputDataUrl]);

  const commitState = useCallback((updater: (prev: EditorState) => EditorState) => {
    setState((prev) => {
      if (!prev) return prev;
      setHistory((h) => [...h.slice(-12), prev]);
      return updater(prev);
    });
  }, []);

  const handleUndo = () => {
    setHistory((h) => {
      if (!h.length) return h;
      const last = h[h.length - 1];
      setState(last);
      return h.slice(0, -1);
    });
  };

  const handleReset = () => {
    if (!imgEl || !file) return;
    setHistory((h) => (state ? [...h.slice(-12), state] : h));
    setState(makeInitialState(imgEl.naturalWidth, imgEl.naturalHeight, file.type.toLowerCase(), 'free'));
  };

  const applyAspectPreset = (preset: AspectPreset) => {
    if (!imgEl || !state) return;
    commitState((prev) => {
      const { rw, rh } = getRotatedDims(prev);
      const naturalRatio = rw / rh;
      if (preset === 'free') {
        return { ...prev, aspect: 'free' };
      }
      const targetRatio =
        preset === 'original'
          ? naturalRatio
          : ASPECT_OPTIONS.find((a) => a.id === preset)?.ratio || naturalRatio;

      let cropW = 1;
      let cropH = 1;
      if (naturalRatio > targetRatio) {
        cropW = targetRatio / naturalRatio;
        cropH = 1;
      } else {
        cropW = 1;
        cropH = naturalRatio / targetRatio;
      }
      const cropX = (1 - cropW) / 2;
      const cropY = (1 - cropH) / 2;
      const rawW = Math.round(cropW * rw);
      const rawH = Math.round(cropH * rh);
      const scale = Math.min(1, MAX_DIMENSION / Math.max(rawW, rawH, 1));
      return {
        ...prev,
        aspect: preset,
        cropX,
        cropY,
        cropW,
        cropH,
        outWidth: Math.max(1, Math.round(rawW * scale)),
        outHeight: Math.max(1, Math.round(rawH * scale)),
      };
    });
  };

  const handleRotate = (delta: -90 | 90) => {
    if (!imgEl || !state) return;
    commitState((prev) => {
      const nextRot = ((prev.rotation + delta) % 360 + 360) % 360;
      const swapped = nextRot === 90 || nextRot === 270;
      const rw = swapped ? imgEl.naturalHeight : imgEl.naturalWidth;
      const rh = swapped ? imgEl.naturalWidth : imgEl.naturalHeight;
      const scale = Math.min(1, MAX_DIMENSION / Math.max(rw, rh, 1));
      return {
        ...prev,
        rotation: nextRot,
        cropX: 0,
        cropY: 0,
        cropW: 1,
        cropH: 1,
        panX: 0,
        panY: 0,
        outWidth: Math.max(1, Math.round(rw * scale)),
        outHeight: Math.max(1, Math.round(rh * scale)),
      };
    });
  };

  const handlePointerDownCrop = (
    e: React.PointerEvent,
    mode: 'move' | 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    if (!state) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setHistory((h) => [...h.slice(-12), state]);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...state },
    };
  };

  const handlePointerMoveCrop = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || !stage || !imgEl) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    const o = drag.orig;
    const minSize = 0.12;

    let x = o.cropX;
    let y = o.cropY;
    let w = o.cropW;
    let h = o.cropH;

    if (drag.mode === 'move') {
      x = Math.max(0, Math.min(1 - w, o.cropX + dx));
      y = Math.max(0, Math.min(1 - h, o.cropY + dy));
    } else if (drag.mode === 'se') {
      w = Math.max(minSize, Math.min(1 - o.cropX, o.cropW + dx));
      h = Math.max(minSize, Math.min(1 - o.cropY, o.cropH + dy));
    } else if (drag.mode === 'sw') {
      const nextX = Math.max(0, Math.min(o.cropX + o.cropW - minSize, o.cropX + dx));
      w = o.cropX + o.cropW - nextX;
      x = nextX;
      h = Math.max(minSize, Math.min(1 - o.cropY, o.cropH + dy));
    } else if (drag.mode === 'ne') {
      const nextY = Math.max(0, Math.min(o.cropY + o.cropH - minSize, o.cropY + dy));
      h = o.cropY + o.cropH - nextY;
      y = nextY;
      w = Math.max(minSize, Math.min(1 - o.cropX, o.cropW + dx));
    } else if (drag.mode === 'nw') {
      const nextX = Math.max(0, Math.min(o.cropX + o.cropW - minSize, o.cropX + dx));
      const nextY = Math.max(0, Math.min(o.cropY + o.cropH - minSize, o.cropY + dy));
      w = o.cropX + o.cropW - nextX;
      h = o.cropY + o.cropH - nextY;
      x = nextX;
      y = nextY;
    }

    // Keep crop box proportions synced to outWidth/outHeight when locked
    const { rw, rh } = getRotatedDims(o);
    const cropPxW = Math.round(w * rw);
    const cropPxH = Math.round(h * rh);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(cropPxW, cropPxH, 1));

    setState({
      ...o,
      cropX: x,
      cropY: y,
      cropW: w,
      cropH: h,
      outWidth: Math.max(1, Math.round(cropPxW * scale)),
      outHeight: Math.max(1, Math.round(cropPxH * scale)),
    });
  };

  const handlePointerUpCrop = () => {
    dragRef.current = null;
  };

  const handleConfirm = async () => {
    if (!state || !imgEl || !file) return;
    setProcessing(true);
    try {
      const rendered = renderOutputDataUrl(state, true);
      if (!rendered) {
        setLoadError('Could not generate the optimized image. Please try again.');
        return;
      }
      const sizeBytes = estimateBase64Bytes(rendered.dataUrl);
      onConfirm({
        base64: stripDataUrlPrefix(rendered.dataUrl),
        mimeType: state.format,
        preview: rendered.dataUrl,
        width: rendered.width,
        height: rendered.height,
        sizeBytes,
        originalWidth: imgEl.naturalWidth,
        originalHeight: imgEl.naturalHeight,
        originalSizeBytes: file.size,
        quality: state.quality,
        fileName: file.name,
      });
    } finally {
      setProcessing(false);
    }
  };

  if (!open || typeof document === 'undefined') return null;

  const { rw, rh } = state ? getRotatedDims(state) : { rw: 1, rh: 1 };

  return createPortal(
    <div
      data-no-swipe="true"
      onClick={onCancel}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#0A0A0A] text-[#181411] dark:text-white shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-4 sm:px-5 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-lg bg-[#FDF1E6] dark:bg-[#168BFF]/20 border border-[#EAD8C5] dark:border-[#168BFF]/40 flex items-center justify-center shrink-0">
              <Crop className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF]" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#181411] dark:text-white truncate">
                {title}
              </h3>
              {file && (
                <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA] truncate">
                  {file.name}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close image editor"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#141414] text-[#181411] dark:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#1F1F1F] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
          {loadError ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 p-5 text-center space-y-2">
              <AlertCircle className="w-7 h-7 text-rose-600 dark:text-rose-400 mx-auto" />
              <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">{loadError}</p>
            </div>
          ) : !imgEl || !state ? (
            <div className="flex items-center justify-center py-16 gap-2 text-sm text-[#6E5A49] dark:text-[#A1A1AA]">
              <Loader2 className="w-5 h-5 animate-spin text-[#B47B1B] dark:text-[#168BFF]" />
              <span>Loading image…</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Interactive Crop Stage */}
              <div className="lg:col-span-7 space-y-3">
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#EFE3D4] dark:bg-[#111111] p-3 flex items-center justify-center min-h-[260px] max-h-[420px] overflow-hidden select-none">
                  <div
                    ref={stageRef}
                    onPointerMove={handlePointerMoveCrop}
                    onPointerUp={handlePointerUpCrop}
                    onPointerCancel={handlePointerUpCrop}
                    className="relative overflow-hidden rounded-lg bg-[repeating-conic-gradient(#d8d8d8_0%_25%,#f5f5f5_0%_50%)] dark:bg-[repeating-conic-gradient(#1f1f1f_0%_25%,#121212_0%_50%)] bg-[length:16px_16px] max-w-full"
                    style={{
                      aspectRatio: `${rw} / ${rh}`,
                      width: rw >= rh ? '100%' : 'auto',
                      height: rw >= rh ? 'auto' : '340px',
                      maxHeight: '380px',
                    }}
                  >
                    <img
                      src={imgEl.src}
                      alt="Source crop preview"
                      draggable={false}
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                      style={{
                        transform: `translate(${state.panX * 100}%, ${state.panY * 100}%) scale(${state.zoom}) rotate(${state.rotation}deg)`,
                        transformOrigin: 'center center',
                      }}
                    />

                    {/* Darkened Crop Overlay Frame */}
                    <div
                      onPointerDown={(e) => handlePointerDownCrop(e, 'move')}
                      className="absolute border-2 border-[#D49B2A] dark:border-[#00C8FF] shadow-[0_0_0_9999px_rgba(0,0,0,0.48)] cursor-move touch-none"
                      style={{
                        left: `${state.cropX * 100}%`,
                        top: `${state.cropY * 100}%`,
                        width: `${state.cropW * 100}%`,
                        height: `${state.cropH * 100}%`,
                      }}
                    >
                      {/* Rule of thirds guides */}
                      <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                        <div className="border-r border-b border-white/40" />
                        <div className="border-r border-b border-white/40" />
                        <div className="border-b border-white/40" />
                        <div className="border-r border-b border-white/40" />
                        <div className="border-r border-b border-white/40" />
                        <div className="border-b border-white/40" />
                        <div className="border-r border-white/40" />
                        <div className="border-r border-white/40" />
                        <div />
                      </div>
                      {/* Corner drag handles */}
                      {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                        <div
                          key={corner}
                          onPointerDown={(e) => handlePointerDownCrop(e, corner)}
                          className={`absolute h-4 w-4 rounded-sm bg-[#D49B2A] dark:bg-[#00C8FF] border-2 border-white shadow touch-none ${
                            corner === 'nw' ? '-top-2 -left-2 cursor-nwse-resize' : ''
                          }${corner === 'ne' ? '-top-2 -right-2 cursor-nesw-resize' : ''}${
                            corner === 'sw' ? '-bottom-2 -left-2 cursor-nesw-resize' : ''
                          }${corner === 'se' ? '-bottom-2 -right-2 cursor-nwse-resize' : ''}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Stats Readout */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-2.5">
                    <span className="block text-[9px] uppercase font-bold tracking-wider text-[#8E7763] dark:text-[#71717A]">
                      Original
                    </span>
                    <span className="font-bold text-[#181411] dark:text-white tabular-nums">
                      {imgEl.naturalWidth}×{imgEl.naturalHeight}
                    </span>
                    <span className="block text-[10px] text-[#6E5A49] dark:text-[#A1A1AA] tabular-nums">
                      {formatBytes(file?.size || 0)}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-2.5">
                    <span className="block text-[9px] uppercase font-bold tracking-wider text-[#8E7763] dark:text-[#71717A]">
                      Final Output
                    </span>
                    <span className="font-bold text-[#181411] dark:text-white tabular-nums">
                      {state.outWidth}×{state.outHeight}
                    </span>
                    <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                      {formatBytes(estimatedSize)}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-2.5">
                    <span className="block text-[9px] uppercase font-bold tracking-wider text-[#8E7763] dark:text-[#71717A]">
                      Format
                    </span>
                    <span className="font-bold uppercase text-[#181411] dark:text-white">
                      {state.format.replace('image/', '')}
                    </span>
                    <span className="block text-[10px] text-[#6E5A49] dark:text-[#A1A1AA]">
                      {state.format === 'image/jpeg' ? 'Solid bg' : 'Alpha kept'}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-2.5">
                    <span className="block text-[9px] uppercase font-bold tracking-wider text-[#8E7763] dark:text-[#71717A]">
                      Quality
                    </span>
                    <span className="font-bold text-[#181411] dark:text-white tabular-nums">
                      {state.quality >= 1 ? 'Original (100%)' : `${Math.round(state.quality * 100)}%`}
                    </span>
                    <span className="block text-[10px] text-[#6E5A49] dark:text-[#A1A1AA]">
                      {state.zoom.toFixed(1)}× · {state.rotation}°
                    </span>
                  </div>
                </div>
              </div>

              {/* Controls Column */}
              <div className="lg:col-span-5 space-y-3.5 text-xs">
                {/* Crop Aspect Presets */}
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#181411] dark:text-white inline-flex items-center gap-1.5">
                      <Crop className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
                      Aspect Ratio
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={history.length === 0}
                        title="Undo"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] text-[#181411] dark:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#1A1A1A] disabled:opacity-40"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        title="Reset edits"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] text-[#181411] dark:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#1A1A1A]"
                      >
                        <RefreshCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ASPECT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyAspectPreset(opt.id)}
                        className={`rounded-lg px-2 py-1.5 text-[11px] font-bold border transition-colors ${
                          state.aspect === opt.id
                            ? 'bg-[#181411] dark:bg-[#168BFF] text-white border-[#181411] dark:border-[#168BFF]'
                            : 'bg-[#FFF9F2] dark:bg-[#111111] text-[#181411] dark:text-zinc-200 border-[#EAD8C5] dark:border-[#242424] hover:border-[#D49B2A] dark:hover:border-[#168BFF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Zoom & Rotate */}
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#181411] dark:text-white inline-flex items-center gap-1.5">
                      <ZoomIn className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
                      Zoom &amp; Rotate
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRotate(-90)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#111111] px-2 py-1 text-[11px] font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Left
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRotate(90)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#111111] px-2 py-1 text-[11px] font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A]"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> Right
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={state.zoom}
                      onChange={(e) =>
                        setState((prev) =>
                          prev ? { ...prev, zoom: Number(e.target.value) } : prev
                        )
                      }
                      className="flex-1 accent-[#D49B2A] dark:accent-[#168BFF]"
                    />
                    <span className="w-10 text-right font-bold tabular-nums text-[#181411] dark:text-white">
                      {state.zoom.toFixed(1)}×
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA] space-y-0.5">
                      <span>Pan Horizontal</span>
                      <input
                        type="range"
                        min={-0.35}
                        max={0.35}
                        step={0.01}
                        value={state.panX}
                        onChange={(e) =>
                          setState((prev) =>
                            prev ? { ...prev, panX: Number(e.target.value) } : prev
                          )
                        }
                        className="w-full accent-[#D49B2A] dark:accent-[#168BFF]"
                      />
                    </label>
                    <label className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA] space-y-0.5">
                      <span>Pan Vertical</span>
                      <input
                        type="range"
                        min={-0.35}
                        max={0.35}
                        step={0.01}
                        value={state.panY}
                        onChange={(e) =>
                          setState((prev) =>
                            prev ? { ...prev, panY: Number(e.target.value) } : prev
                          )
                        }
                        className="w-full accent-[#D49B2A] dark:accent-[#168BFF]"
                      />
                    </label>
                  </div>
                </div>

                {/* Resize Dimensions */}
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#181411] dark:text-white">Resize Output (px)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => (prev ? { ...prev, lockAspect: !prev.lockAspect } : prev))
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[#EAD8C5] dark:border-[#2A2A2A] px-2 py-0.5 text-[10px] font-semibold text-[#181411] dark:text-white"
                    >
                      {state.lockAspect ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      {state.lockAspect ? 'Locked' : 'Unlocked'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA]">Width</span>
                      <input
                        type="number"
                        min={64}
                        max={MAX_DIMENSION}
                        value={state.outWidth}
                        onChange={(e) => {
                          const w = Math.max(64, Math.min(MAX_DIMENSION, Number(e.target.value) || 64));
                          setState((prev) => {
                            if (!prev) return prev;
                            if (!prev.lockAspect) return { ...prev, outWidth: w };
                            const ratio = prev.outWidth / Math.max(1, prev.outHeight);
                            return { ...prev, outWidth: w, outHeight: Math.max(64, Math.round(w / ratio)) };
                          });
                        }}
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#111111] px-2.5 py-1.5 text-xs text-[#181411] dark:text-white tabular-nums"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA]">Height</span>
                      <input
                        type="number"
                        min={64}
                        max={MAX_DIMENSION}
                        value={state.outHeight}
                        onChange={(e) => {
                          const h = Math.max(64, Math.min(MAX_DIMENSION, Number(e.target.value) || 64));
                          setState((prev) => {
                            if (!prev) return prev;
                            if (!prev.lockAspect) return { ...prev, outHeight: h };
                            const ratio = prev.outWidth / Math.max(1, prev.outHeight);
                            return { ...prev, outHeight: h, outWidth: Math.max(64, Math.round(h * ratio)) };
                          });
                        }}
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#111111] px-2.5 py-1.5 text-xs text-[#181411] dark:text-white tabular-nums"
                      />
                    </label>
                  </div>
                </div>

                {/* Format & Quality */}
                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3 space-y-2.5">
                  <span className="font-bold text-[#181411] dark:text-white inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
                    Format &amp; Quality
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'image/jpeg', label: 'JPG' },
                        { id: 'image/png', label: 'PNG' },
                        { id: 'image/webp', label: 'WEBP' },
                      ] as const
                    ).map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setState((prev) => (prev ? { ...prev, format: fmt.id } : prev))}
                        className={`rounded-lg px-2 py-1.5 text-[11px] font-bold border transition-colors ${
                          state.format === fmt.id
                            ? 'bg-[#181411] dark:bg-[#168BFF] text-white border-[#181411] dark:border-[#168BFF]'
                            : 'bg-[#FFF9F2] dark:bg-[#111111] text-[#181411] dark:text-zinc-200 border-[#EAD8C5] dark:border-[#242424]'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUALITY_OPTIONS.map((q) => (
                      <button
                        key={q.value}
                        type="button"
                        onClick={() => setState((prev) => (prev ? { ...prev, quality: q.value } : prev))}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                          Math.abs(state.quality - q.value) < 0.01
                            ? 'bg-[#D49B2A] dark:bg-[#00C8FF] text-[#181411] border-[#D49B2A] dark:border-[#00C8FF] font-bold'
                            : 'bg-[#FFF9F2] dark:bg-[#111111] text-[#181411] dark:text-zinc-300 border-[#EAD8C5] dark:border-[#242424]'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                  {previewUrl && (
                    <div className="flex items-center gap-2.5 pt-1 border-t border-[#EAD8C5] dark:border-[#242424]">
                      <img
                        src={previewUrl}
                        alt="Final output thumbnail"
                        className="h-12 w-16 rounded-lg object-cover border border-[#EAD8C5] dark:border-[#2A2A2A] shrink-0"
                      />
                      <p className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA] leading-snug">
                        Live preview reflects your exact crop, size, format, and compression before upload.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-4 sm:px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#141414] px-4 py-2 text-xs font-semibold text-[#181411] dark:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#1F1F1F]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!imgEl || !state || processing || Boolean(loadError)}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {processing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />
            )}
            Apply Edited Image
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
