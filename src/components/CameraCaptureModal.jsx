import { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, X, RotateCcw, Check, AlertTriangle, RefreshCw, Upload, Zap, ZapOff } from 'lucide-react';

const CARD_ASPECT_RATIO = 1.586;

const CARD_STATUS_META = {
  analyzing: {
    pillClass: 'bg-slate-900/80 text-slate-200 border-white/20',
    borderClass: 'border-white/50',
    bracketClass: 'border-white',
    label: 'Align ID card inside frame'
  },
  dark: {
    pillClass: 'bg-amber-500/90 text-slate-950 border-amber-300',
    borderClass: 'border-amber-400/80',
    bracketClass: 'border-amber-300',
    label: 'Too dark — move to brighter light'
  },
  glare: {
    pillClass: 'bg-amber-500/90 text-slate-950 border-amber-300',
    borderClass: 'border-amber-400/80',
    bracketClass: 'border-amber-300',
    label: 'Glare detected — tilt card slightly'
  },
  blurry: {
    pillClass: 'bg-rose-500/90 text-white border-rose-300',
    borderClass: 'border-rose-400/80',
    bracketClass: 'border-rose-300',
    label: 'Hold steady — image looks blurry'
  },
  align: {
    pillClass: 'bg-amber-500/90 text-slate-950 border-amber-300',
    borderClass: 'border-amber-400/80',
    bracketClass: 'border-amber-300',
    label: 'Align all 4 card edges inside frame'
  },
  ready: {
    pillClass: 'bg-emerald-500/95 text-white border-emerald-300 shadow-lg shadow-emerald-500/30',
    borderClass: 'border-emerald-400',
    bracketClass: 'border-emerald-400',
    label: 'Card clear & aligned — Ready to snap'
  }
};

function getCoverCropRect(video, frameEl, padRatio = 0.03) {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;

  if (frameEl) {
    const vidRect = video.getBoundingClientRect();
    const frameRect = frameEl.getBoundingClientRect();
    if (vidRect.width > 0 && vidRect.height > 0 && frameRect.width > 0 && frameRect.height > 0) {
      const scale = Math.max(vidRect.width / vw, vidRect.height / vh);
      const renderedW = vw * scale;
      const renderedH = vh * scale;
      const offsetX = (renderedW - vidRect.width) / 2;
      const offsetY = (renderedH - vidRect.height) / 2;

      let sx = (frameRect.left - vidRect.left + offsetX) / scale;
      let sy = (frameRect.top - vidRect.top + offsetY) / scale;
      let sw = frameRect.width / scale;
      let sh = frameRect.height / scale;

      if (padRatio > 0) {
        const padX = sw * padRatio;
        const padY = sh * padRatio;
        sx -= padX;
        sy -= padY;
        sw += padX * 2;
        sh += padY * 2;
      }

      sx = Math.max(0, Math.min(vw - 1, sx));
      sy = Math.max(0, Math.min(vh - 1, sy));
      sw = Math.max(1, Math.min(vw - sx, sw));
      sh = Math.max(1, Math.min(vh - sy, sh));
      return { sx, sy, sw, sh };
    }
  }

  // Fallback centered 1.586:1 crop
  let sw = vw * 0.84;
  let sh = sw / CARD_ASPECT_RATIO;
  if (sh > vh * 0.84) {
    sh = vh * 0.84;
    sw = sh * CARD_ASPECT_RATIO;
  }
  return {
    sx: (vw - sw) / 2,
    sy: (vh - sh) / 2,
    sw,
    sh
  };
}

function analyzeCardFrame(ctx, w, h) {
  const { data } = ctx.getImageData(0, 0, w, h);
  const total = w * h;
  const gray = new Float32Array(total);

  let lumSum = 0;
  let glareCount = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[p] = lum;
    lumSum += lum;
    if (lum > 242 || (r > 246 && g > 246 && b > 246)) {
      glareCount += 1;
    }
  }

  const avgLum = lumSum / total;
  const glareRatio = glareCount / total;

  let varSum = 0;
  for (let p = 0; p < total; p += 1) {
    const diff = gray[p] - avgLum;
    varSum += diff * diff;
  }
  const stdDev = Math.sqrt(varSum / total);

  // Laplacian sharpness & directional border-strip rectangular card framing
  let lapSum = 0;
  let lapCount = 0;
  const bx = Math.max(2, Math.floor(w * 0.08));
  const by = Math.max(2, Math.floor(h * 0.08));

  let topDy = 0, topDx = 0, topN = 0;
  let botDy = 0, botDx = 0, botN = 0;
  let leftDx = 0, leftDy = 0, leftN = 0;
  let rightDx = 0, rightDy = 0, rightN = 0;

  for (let y = 1; y < h - 1; y += 1) {
    const row = y * w;
    for (let x = 1; x < w - 1; x += 1) {
      const idx = row + x;
      const lap = Math.abs(4 * gray[idx] - gray[idx - 1] - gray[idx + 1] - gray[idx - w] - gray[idx + w]);
      lapSum += lap;
      lapCount += 1;

      const dx = Math.abs(gray[idx + 1] - gray[idx - 1]);
      const dy = Math.abs(gray[idx + w] - gray[idx - w]);
      if (y <= by) { topDy += dy; topDx += dx; topN += 1; }
      if (y >= h - 1 - by) { botDy += dy; botDx += dx; botN += 1; }
      if (x <= bx) { leftDx += dx; leftDy += dy; leftN += 1; }
      if (x >= w - 1 - bx) { rightDx += dx; rightDy += dy; rightN += 1; }
    }
  }

  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const edgeMin = 8.5;
  const dirRatio = 1.1;
  const hasTop = topN > 0 && (topDy / topN) > edgeMin && (topDy / Math.max(1, topDx)) > dirRatio;
  const hasBottom = botN > 0 && (botDy / botN) > edgeMin && (botDy / Math.max(1, botDx)) > dirRatio;
  const hasLeft = leftN > 0 && (leftDx / leftN) > edgeMin && (leftDx / Math.max(1, leftDy)) > dirRatio;
  const hasRight = rightN > 0 && (rightDx / rightN) > edgeMin && (rightDx / Math.max(1, rightDy)) > dirRatio;
  const edgesDetected = [hasTop, hasBottom, hasLeft, hasRight].filter(Boolean).length;

  if (avgLum < 55) return 'dark';
  if (glareRatio > 0.08 || avgLum > 225) return 'glare';
  if (stdDev < 18 || edgesDetected < 4) return 'align';
  if (lapMean < 7.5) return 'blurry';
  return 'ready';
}

function enhanceCardContrast(ctx, width, height, factor = 1.12) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.max(0, Math.min(255, (d[i] - 128) * factor + 130));
    d[i + 1] = Math.max(0, Math.min(255, (d[i + 1] - 128) * factor + 130));
    d[i + 2] = Math.max(0, Math.min(255, (d[i + 2] - 128) * factor + 130));
  }
  ctx.putImageData(imgData, 0, 0);
}

export default function CameraCaptureModal({
  isOpen,
  onClose,
  onCapture,
  title = 'Take Parcel / Product Photo',
  subtitle = 'Position your parcel clearly in the frame and snap a photo',
  strictLiveOnly = false,
  guideMode = 'none',
  defaultFacingMode = 'environment'
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const cardFrameRef = useRef(null);
  const analyzerCanvasRef = useRef(null);
  const pushedHistoryRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const [facingModeOverride, setFacingModeOverride] = useState(null); // null -> use defaultFacingMode
  const facingMode = facingModeOverride || defaultFacingMode;
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [startingCamera, setStartingCamera] = useState(true);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [cardStatus, setCardStatus] = useState('analyzing');
  const [fullSheetMode, setFullSheetMode] = useState(false);

  // Stop camera tracks cleanly
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (_) {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Start camera stream
  const startCamera = useCallback(async (mode) => {
    stopCamera();
    setCameraError('');
    setStartingCamera(true);
    setTorchOn(false);
    setTorchSupported(false);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          strictLiveOnly
            ? 'Live camera is not supported in this browser. Please use a device with camera access.'
            : 'Camera is not supported in this browser. Please use gallery upload.'
        );
      }

      const constraints = {
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        // Fallback to any available video source if preferred facingMode fails
        console.warn('Preferred camera facingMode failed, falling back to default video:', err);
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Check if torch/flashlight is supported
      const track = stream.getVideoTracks()[0];
      if (track) {
        const capabilities = track.getCapabilities ? track.getCapabilities() : {};
        if (capabilities.torch) {
          setTorchSupported(true);
        }
      }

      setStartingCamera(false);
    } catch (err) {
      console.error('Camera stream access failed:', err);
      let msg = strictLiveOnly
        ? 'Could not access live camera. Please check camera permissions and retry.'
        : 'Could not access camera. Please check permissions or upload from gallery.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = strictLiveOnly
          ? 'Camera permission was denied. Please allow camera access in your browser settings and tap Retry Camera.'
          : 'Camera permission was denied. Please allow camera access in your browser settings, or select a file instead.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        msg = strictLiveOnly
          ? 'No camera device found on this system. Live camera capture is required.'
          : 'No camera device found on this system. Please upload a photo from your gallery.';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        msg = 'Camera is already in use by another application. Please close other camera apps and try again.';
      }
      setCameraError(msg);
      setStartingCamera(false);
    }
  }, [stopCamera, strictLiveOnly]);

  useEffect(() => {
    let timer;
    if (isOpen) {
      timer = setTimeout(() => {
        setCardStatus('analyzing');
        setCapturedBlob(null);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
        startCamera(facingMode);
      }, 0);
    } else {
      timer = setTimeout(() => {
        stopCamera();
        setFacingModeOverride(null);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
      }, 0);
    }

    return () => {
      if (timer) clearTimeout(timer);
      stopCamera();
    };
  }, [isOpen, facingMode, startCamera, stopCamera]);

  // Live Canvas frame analyzer for ID-card mode (~400ms), cleaned up on unmount/close
  useEffect(() => {
    if (!isOpen || guideMode !== 'card' || previewUrl || startingCamera || cameraError) {
      return undefined;
    }

    if (!analyzerCanvasRef.current) {
      analyzerCanvasRef.current = document.createElement('canvas');
    }
    const analysisCanvas = analyzerCanvasRef.current;
    const aw = 240;
    const ah = Math.round(aw / CARD_ASPECT_RATIO); // ~151
    analysisCanvas.width = aw;
    analysisCanvas.height = ah;
    const ctx = analysisCanvas.getContext('2d', { willReadFrequently: true });

    const runAnalysis = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight || !ctx) {
        return;
      }
      const { sx, sy, sw, sh } = getCoverCropRect(video, cardFrameRef.current, 0);
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, aw, ah);
      const nextStatus = analyzeCardFrame(ctx, aw, ah);
      setCardStatus(nextStatus);
    };

    const intervalId = setInterval(runAnalysis, 400);
    return () => clearInterval(intervalId);
  }, [isOpen, guideMode, previewUrl, startingCamera, cameraError]);

  // Flip camera between front & back
  const handleToggleFacingMode = () => {
    setFacingModeOverride(facingMode === 'environment' ? 'user' : 'environment');
  };

  // Toggle torch / flashlight if supported
  const handleToggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const nextTorch = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: nextTorch }]
      });
      setTorchOn(nextTorch);
    } catch (err) {
      console.warn('Torch toggle failed:', err);
    }
  };

  // Snap the photo
  const handleCapture = () => {
    if (!videoRef.current) return;

    // Flash animation
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 200);

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (guideMode === 'card' && !fullSheetMode) {
      const { sx, sy, sw, sh } = getCoverCropRect(video, cardFrameRef.current, 0.03);
      const targetW = Math.min(1600, Math.max(960, Math.round(sw)));
      const targetH = Math.round(targetW / CARD_ASPECT_RATIO);
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);
      enhanceCardContrast(ctx, targetW, targetH, 1.12);
    } else {
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setCapturedBlob(file);
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        stopCamera();
      },
      'image/jpeg',
      0.92
    );
  };

  // Confirm photo usage
  const handleConfirmPhoto = () => {
    if (capturedBlob && onCapture) {
      onCapture(capturedBlob);
    }
    handleClose();
  };

  // Retake photo
  const handleRetake = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setCapturedBlob(null);
    setCardStatus('analyzing');
    startCamera(facingMode);
  };

  const handleClose = useCallback(() => {
    stopCamera();
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setCapturedBlob(null);
    if (pushedHistoryRef.current && typeof window !== 'undefined') {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    onClose();
  }, [stopCamera, previewUrl, onClose]);

  // Trap hardware/browser Back button while CameraCaptureModal is open so pressing Back
  // closes only the camera instead of navigating the underlying page (e.g. back to AI Agent)
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined;

    if (!pushedHistoryRef.current) {
      window.history.pushState({ ...(window.history.state || {}), __cameraModal: true }, '');
      pushedHistoryRef.current = true;
    }

    const handleModalPopState = () => {
      if (!pushedHistoryRef.current) return;
      pushedHistoryRef.current = false;
      stopCamera();
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setCapturedBlob(null);
      onCloseRef.current?.();
    };

    window.addEventListener('popstate', handleModalPopState);
    return () => {
      window.removeEventListener('popstate', handleModalPopState);
    };
  }, [isOpen, stopCamera]);

  // Fallback file input change (disabled when strictLiveOnly is true)
  const handleFallbackFile = (e) => {
    if (strictLiveOnly) return;
    const file = e.target.files?.[0];
    if (file && onCapture) {
      onCapture(file);
      handleClose();
    }
  };

  if (!isOpen) return null;

  const cardMeta = CARD_STATUS_META[cardStatus] || CARD_STATUS_META.analyzing;

  return (
    <div className="fixed inset-0 z-[140] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150 select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Modal Header (Clean minimal top bar) */}
        <div className="py-3 px-4 border-b border-slate-800/60 flex items-center justify-between bg-slate-900/95 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-blue-600/90 text-white flex items-center justify-center shrink-0">
              <Camera className="w-3.5 h-3.5" />
            </div>
            <h3 className="text-sm font-bold tracking-tight truncate">{title}</h3>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close camera"
            className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0 btn-press"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Viewfinder Area */}
        <div className="relative aspect-4/3 sm:aspect-16/10 bg-black flex items-center justify-center overflow-hidden">
          {/* Shutter flash effect */}
          {shutterFlash && (
            <div className="absolute inset-0 bg-white z-30 animate-out fade-out duration-200 pointer-events-none" />
          )}

          {/* Captured Preview Mode */}
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Captured Photo"
              className="w-full h-full object-contain bg-slate-950"
            />
          ) : (
            <>
              {/* Live Video Element */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover transition-opacity duration-300 ${
                  guideMode === 'selfie' && facingMode === 'user' ? 'scale-x-[-1]' : ''
                } ${startingCamera ? 'opacity-0' : 'opacity-100'}`}
              />

              {/* Viewfinder Target Guidelines */}
              {!cameraError && !startingCamera && guideMode === 'card' && (
                <>
                  <div className="absolute top-3 left-3 z-20 flex items-center bg-black/65 backdrop-blur-xs rounded-full p-0.5 border border-white/20">
                    <button
                      type="button"
                      onClick={() => setFullSheetMode(false)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition cursor-pointer ${
                        !fullSheetMode ? 'bg-white text-slate-900 shadow-xs' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      Small Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setFullSheetMode(true)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition cursor-pointer ${
                        fullSheetMode ? 'bg-white text-slate-900 shadow-xs' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      Big Letter / Full Page
                    </button>
                  </div>

                  {fullSheetMode ? (
                    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-between p-4 pt-12 pb-6">
                      <div className="w-full h-full rounded-xl border-2 border-dashed border-white/75" />
                      <div className="mt-2 z-10">
                        <span className="bg-black/65 backdrop-blur-xs text-white text-[11px] font-semibold px-3 py-1 rounded-full border border-white/25">
                          Fit your full Aadhaar letter or document clearly
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4">
                      <div
                        ref={cardFrameRef}
                        style={{ aspectRatio: '1.586 / 1' }}
                        className={`relative w-[84%] max-w-[380px] max-h-[78%] rounded-xl border-2 transition-colors duration-200 shadow-[0_0_0_9999px_rgba(2,6,23,0.55)] flex flex-col justify-between p-2 ${cardMeta.borderClass}`}
                      >
                        <div className="flex justify-between">
                          <span className={`w-5 h-5 border-t-3 border-l-3 rounded-tl-lg ${cardMeta.bracketClass}`} />
                          <span className={`w-5 h-5 border-t-3 border-r-3 rounded-tr-lg ${cardMeta.bracketClass}`} />
                        </div>
                        <div className="flex justify-between">
                          <span className={`w-5 h-5 border-b-3 border-l-3 rounded-bl-lg ${cardMeta.bracketClass}`} />
                          <span className={`w-5 h-5 border-b-3 border-r-3 rounded-br-lg ${cardMeta.bracketClass}`} />
                        </div>
                      </div>
                      <div className="mt-3 z-10">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full border backdrop-blur-xs transition-colors duration-200 ${cardMeta.pillClass}`}
                        >
                          {cardStatus === 'ready' && <Check className="w-3.5 h-3.5" />}
                          {cardMeta.label}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {!cameraError && !startingCamera && guideMode === 'selfie' && (
                <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4">
                  <div className="w-60 h-80 sm:w-64 sm:h-88 max-w-[78%] max-h-[75%] rounded-full border-2 border-dashed border-white/85 shadow-[0_0_0_9999px_rgba(2,6,23,0.52)]" />
                  <div className="mt-3 z-10">
                    <span className="bg-black/65 backdrop-blur-xs text-white text-[11px] font-semibold px-3 py-1 rounded-full border border-white/25">
                      Center your face inside the oval
                    </span>
                  </div>
                </div>
              )}

              {!cameraError && !startingCamera && guideMode === 'none' && (
                <div className="absolute inset-8 sm:inset-12 pointer-events-none border border-white/30 rounded-2xl flex flex-col justify-between p-3">
                  <div className="flex justify-between">
                    <span className="w-5 h-5 border-t-2 border-l-2 border-white rounded-tl-lg" />
                    <span className="w-5 h-5 border-t-2 border-r-2 border-white rounded-tr-lg" />
                  </div>
                  <div className="text-center">
                    <span className="bg-black/60 backdrop-blur-xs text-white text-[11px] font-semibold px-3 py-1 rounded-full border border-white/20">
                      Center Parcel &amp; Product Clearly
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="w-5 h-5 border-b-2 border-l-2 border-white rounded-bl-lg" />
                    <span className="w-5 h-5 border-b-2 border-r-2 border-white rounded-br-lg" />
                  </div>
                </div>
              )}

              {/* Loading State */}
              {startingCamera && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
                  <div className="w-9 h-9 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-semibold text-slate-300">Accessing Camera...</p>
                </div>
              )}

              {/* Error / Fallback State */}
              {cameraError && (
                <div className="absolute inset-0 p-6 flex flex-col items-center justify-center text-center gap-3 bg-slate-950 text-white">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h4 className="text-sm font-bold text-slate-200">Camera Unavailable</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{cameraError}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry Camera</span>
                    </button>
                    {!strictLiveOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Choose File Instead</span>
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={handleFallbackFile}
                        />
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Camera Overlays / Quick Controls (Switch camera, Torch) */}
              {!cameraError && !startingCamera && (
                <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
                  {torchSupported && (
                    <button
                      type="button"
                      onClick={handleToggleTorch}
                      className={`p-2.5 rounded-full transition shadow-lg cursor-pointer ${
                        torchOn ? 'bg-amber-400 text-slate-950' : 'bg-black/50 text-white hover:bg-black/75'
                      }`}
                      title="Toggle Flashlight"
                    >
                      {torchOn ? <Zap className="w-4 h-4 fill-current" /> : <ZapOff className="w-4 h-4" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleFacingMode}
                    className="p-2.5 rounded-full bg-black/50 text-white hover:bg-black/75 transition shadow-lg cursor-pointer"
                    title="Switch Front/Back Camera"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Controls / Bottom Bar */}
        <div className="p-4 sm:p-5 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3">
          {previewUrl ? (
            <>
              <button
                type="button"
                onClick={handleRetake}
                className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retake</span>
              </button>

              <div className="text-center hidden sm:block">
                <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                  <Check className="w-4 h-4" />
                  Photo Captured
                </span>
              </div>

              <button
                type="button"
                onClick={handleConfirmPhoto}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-lg shadow-blue-600/30 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Use This Photo</span>
              </button>
            </>
          ) : (
            <div className="flex-1 flex justify-center">
              <button
                type="button"
                disabled={startingCamera || Boolean(cameraError)}
                onClick={handleCapture}
                className="w-16 h-16 rounded-full border-4 border-white flex items-center justify-center transition-transform active:scale-95 disabled:opacity-40 disabled:scale-100 cursor-pointer shadow-xl hover:border-blue-400 group"
                title="Take Photo"
              >
                <span className="w-12 h-12 rounded-full bg-white group-hover:bg-blue-500 transition-colors" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
