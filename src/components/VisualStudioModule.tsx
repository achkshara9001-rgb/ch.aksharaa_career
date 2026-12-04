import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  Mic,
  MicOff,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
} from 'lucide-react';
import { VisualStudioAsset } from '../types/careeros';
import { apiRequest } from '../utils/api';

interface VisualStudioModuleProps {
  initialAsset?: {
    url: string;
    label: string;
    onApplyBack?: (newImageUrl: string) => void;
  } | null;
  starterAssets: VisualStudioAsset[];
  onSaveEditedAsset?: (imageUrl: string, label: string) => void;
}

interface TranscriptEntry {
  id: string;
  speaker: 'you' | 'live' | 'system';
  text: string;
}

interface EditHistoryEntry {
  url: string;
  instruction: string;
  x: number;
  y: number;
}

function pcmFloatToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64PcmToAudioBuffer(ctx: AudioContext, base64: string): AudioBuffer {
  const binary = atob(base64);
  const byteLen = binary.length;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  const buffer = ctx.createBuffer(1, float32.length, 24000);
  buffer.copyToChannel(float32, 0);
  return buffer;
}

async function imageUrlToBase64Parts(url: string): Promise<{ data: string; mimeType: string }> {
  if (url.startsWith('data:')) {
    const match = url.match(/^data:(.+?);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1], data: match[2] };
    }
  }
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const m = result.match(/^data:(.+?);base64,(.+)$/);
      if (m) resolve({ mimeType: m[1], data: m[2] });
      else reject(new Error('Failed to encode image as base64.'));
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(blob);
  });
}

export const VisualStudioModule: React.FC<VisualStudioModuleProps> = ({
  initialAsset,
  starterAssets,
  onSaveEditedAsset,
}) => {
  const defaultAsset = initialAsset
    ? { url: initialAsset.url, label: initialAsset.label }
    : {
        url: starterAssets[0]?.url || '/src/assets/images/student_avatar_portrait_1796364254352.jpg',
        label: starterAssets[0]?.label || 'Student Portrait',
      };

  const [activeLabel, setActiveLabel] = useState(defaultAsset.label);
  const [history, setHistory] = useState<EditHistoryEntry[]>([
    { url: defaultAsset.url, instruction: 'Original image', x: 50, y: 50 },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [compareOriginal, setCompareOriginal] = useState(false);

  // Spatial pointer state (percentage 0-100)
  const [pointer, setPointer] = useState({ x: 50, y: 45, radius: 18 });
  const [manualInstruction, setManualInstruction] = useState('');
  const [nanoModel, setNanoModel] = useState<
    'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1'
  >('gemini-3.1-flash-lite-image');

  // Live API Voice & Vision State
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [editingStatus, setEditingStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  // Refs for callbacks without stale closures
  const imageContainerRef = useRef<HTMLDivElement | null>(null);
  const imgElementRef = useRef<HTMLImageElement | null>(null);
  const pointerRef = useRef(pointer);
  const cleanBase64Ref = useRef<{ data: string; mimeType: string } | null>(null);
  const nanoModelRef = useRef(nanoModel);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const videoIntervalRef = useRef<number | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeAudioSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const lastVideoSentAtRef = useRef<number>(0);

  const currentImageUrl = compareOriginal
    ? history[0].url
    : history[historyIndex]?.url || history[0].url;

  useEffect(() => {
    pointerRef.current = pointer;
  }, [pointer]);

  useEffect(() => {
    nanoModelRef.current = nanoModel;
  }, [nanoModel]);

  // Sync incoming initialAsset when jumped from Showcase or Identity
  useEffect(() => {
    if (initialAsset?.url) {
      setActiveLabel(initialAsset.label);
      setHistory([{ url: initialAsset.url, instruction: 'Original image', x: 50, y: 50 }]);
      setHistoryIndex(0);
      setCompareOriginal(false);
    }
  }, [initialAsset]);

  // Keep cleanBase64Ref updated whenever current non-compare image changes
  const activeUrlForEditing = history[historyIndex]?.url || history[0].url;
  useEffect(() => {
    let cancelled = false;
    imageUrlToBase64Parts(activeUrlForEditing)
      .then((parts) => {
        if (cancelled) return;
        cleanBase64Ref.current = parts;
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'context',
              cleanImageBase64: parts.data,
              cleanMimeType: parts.mimeType,
              pointer: pointerRef.current,
              model: nanoModelRef.current,
            })
          );
        }
      })
      .catch(() => {
        // Ignore transient decode issue
      });
    return () => {
      cancelled = true;
    };
  }, [activeUrlForEditing]);

  // Send updated pointer & annotated video frame (max 1 FPS)
  const renderAnnotatedJpegBase64 = useCallback((): string | null => {
    const img = imgElementRef.current;
    if (!img || !img.complete || img.naturalWidth === 0) return null;

    const maxDim = 768;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);

    // Draw crisp pointer reticle so Gemini Live visually sees what the user points at
    const px = (pointerRef.current.x / 100) * w;
    const py = (pointerRef.current.y / 100) * h;
    const pr = (pointerRef.current.radius / 100) * Math.min(w, h);

    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(14, pr * 0.65), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    return dataUrl.split(',')[1] || null;
  }, []);

  const sendLiveContextAndThrottledFrame = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    ws.send(
      JSON.stringify({
        type: 'context',
        cleanImageBase64: cleanBase64Ref.current?.data,
        cleanMimeType: cleanBase64Ref.current?.mimeType,
        pointer: pointerRef.current,
        model: nanoModelRef.current,
      })
    );

    const now = Date.now();
    if (now - lastVideoSentAtRef.current >= 1000) {
      const frame = renderAnnotatedJpegBase64();
      if (frame) {
        lastVideoSentAtRef.current = now;
        ws.send(JSON.stringify({ type: 'video', video: frame }));
      }
    }
  }, [renderAnnotatedJpegBase64]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = imageContainerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    const nextPointer = { ...pointer, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    pointerRef.current = nextPointer;
    setPointer(nextPointer);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      sendLiveContextAndThrottledFrame();
      wsRef.current.send(
        JSON.stringify({
          type: 'text',
          text: `User moved pointer to (${Math.round(nextPointer.x)}%, ${Math.round(nextPointer.y)}%) on the picture.`,
        })
      );
    }
  };

  const appendTranscript = (speaker: TranscriptEntry['speaker'], text: string) => {
    if (!text.trim()) return;
    setTranscripts((prev) => [
      ...prev.slice(-18),
      { id: `${Date.now()}-${Math.random()}`, speaker, text },
    ]);
  };

  const stopLiveSession = useCallback(() => {
    if (videoIntervalRef.current) {
      window.clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;

    try {
      inputAudioCtxRef.current?.close();
      outputAudioCtxRef.current?.close();
    } catch {
      // ignore
    }
    inputAudioCtxRef.current = null;
    outputAudioCtxRef.current = null;

    activeAudioSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
    });
    activeAudioSourcesRef.current = [];
    nextStartTimeRef.current = 0;

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setLiveStatus('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, [stopLiveSession]);

  const startLiveSession = async () => {
    setError(null);
    setLiveStatus('connecting');

    try {
      if (!cleanBase64Ref.current) {
        cleanBase64Ref.current = await imageUrlToBase64Parts(activeUrlForEditing);
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = 0;

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProto}//${window.location.host}/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'context',
            cleanImageBase64: cleanBase64Ref.current?.data,
            cleanMimeType: cleanBase64Ref.current?.mimeType,
            pointer: pointerRef.current,
            model: nanoModelRef.current,
          })
        );
        const frame = renderAnnotatedJpegBase64();
        if (frame) {
          lastVideoSentAtRef.current = Date.now();
          ws.send(JSON.stringify({ type: 'video', video: frame }));
        }
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as {
          type?: string;
          data?: string;
          text?: string;
          error?: string;
          instruction?: string;
          regionDescription?: string;
          imageUrl?: string;
          xPercent?: number;
          yPercent?: number;
        };

        if (msg.type === 'ready') {
          setLiveStatus('live');
          appendTranscript(
            'system',
            'Live session connected. Click anywhere on the picture and say how to change it.'
          );

          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          processor.onaudioprocess = (e) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const pcm = pcmFloatToBase64(e.inputBuffer.getChannelData(0));
            ws.send(JSON.stringify({ type: 'audio', audio: pcm }));
          };
          source.connect(processor);
          processor.connect(inputCtx.destination);

          // 1 FPS video cadence
          videoIntervalRef.current = window.setInterval(() => {
            sendLiveContextAndThrottledFrame();
          }, 1000);
        } else if (msg.type === 'audio' && msg.data && outputAudioCtxRef.current) {
          const outCtx = outputAudioCtxRef.current;
          const buffer = base64PcmToAudioBuffer(outCtx, msg.data);
          const source = outCtx.createBufferSource();
          source.buffer = buffer;
          source.connect(outCtx.destination);

          const startAt = Math.max(outCtx.currentTime, nextStartTimeRef.current);
          source.start(startAt);
          nextStartTimeRef.current = startAt + buffer.duration;
          activeAudioSourcesRef.current.push(source);
          source.onended = () => {
            activeAudioSourcesRef.current = activeAudioSourcesRef.current.filter(
              (s) => s !== source
            );
          };
        } else if (msg.type === 'interrupted') {
          activeAudioSourcesRef.current.forEach((s) => {
            try {
              s.stop();
            } catch {
              // ignore
            }
          });
          activeAudioSourcesRef.current = [];
          nextStartTimeRef.current = 0;
        } else if (msg.type === 'input_transcript' && msg.text) {
          appendTranscript('you', msg.text);
        } else if (msg.type === 'output_transcript' && msg.text) {
          appendTranscript('live', msg.text);
        } else if (msg.type === 'editing') {
          setEditingStatus(
            `Editing "${msg.regionDescription || 'pointed area'}": ${msg.instruction || ''}`
          );
        } else if (msg.type === 'edited_image' && msg.imageUrl) {
          setEditingStatus(null);
          setCompareOriginal(false);
          setHistory((prev) => {
            const base = prev.slice(0, historyIndex + 1);
            const next = [
              ...base,
              {
                url: msg.imageUrl!,
                instruction: msg.instruction || 'Voice edit',
                x: msg.xPercent ?? pointerRef.current.x,
                y: msg.yPercent ?? pointerRef.current.y,
              },
            ];
            setHistoryIndex(next.length - 1);
            return next;
          });
          appendTranscript(
            'system',
            `Nano Banana updated image: "${msg.instruction}"`
          );
        } else if (msg.type === 'edit_error' && msg.error) {
          setEditingStatus(null);
          setError(msg.error);
          appendTranscript('system', msg.error);
        } else if (msg.type === 'error' && msg.error) {
          setError(msg.error);
          stopLiveSession();
        }
      };

      ws.onerror = () => {
        setError('WebSocket connection to Live API encountered an error.');
        stopLiveSession();
      };

      ws.onclose = () => {
        stopLiveSession();
      };
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Microphone access or Live API connection failed.'
      );
      stopLiveSession();
    }
  };

  const handleManualEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInstruction.trim()) return;
    setError(null);
    setEditingStatus(`Editing pointed area (${Math.round(pointer.x)}%, ${Math.round(pointer.y)}%)...`);

    try {
      const parts = await imageUrlToBase64Parts(activeUrlForEditing);
      const result = await apiRequest<{ imageDataUrl: string; modelText?: string }>(
        '/api/visual-studio/edit',
        {
          method: 'POST',
          body: JSON.stringify({
            imageBase64: parts.data,
            mimeType: parts.mimeType,
            instruction: manualInstruction.trim(),
            xPercent: pointer.x,
            yPercent: pointer.y,
            radiusPercent: pointer.radius,
            model: nanoModel,
          }),
        }
      );

      setCompareOriginal(false);
      const nextEntry: EditHistoryEntry = {
        url: result.imageDataUrl,
        instruction: manualInstruction.trim(),
        x: pointer.x,
        y: pointer.y,
      };
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, nextEntry];
        setHistoryIndex(updated.length - 1);
        return updated;
      });
      setManualInstruction('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nano Banana image edit failed.');
    } finally {
      setEditingStatus(null);
    }
  };

  const handleSelectStarter = (asset: VisualStudioAsset) => {
    setActiveLabel(asset.label);
    setHistory([{ url: asset.url, instruction: 'Original image', x: 50, y: 50 }]);
    setHistoryIndex(0);
    setCompareOriginal(false);
    setError(null);
  };

  const handleUploadPicture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setActiveLabel(file.name);
        setHistory([{ url: reader.result, instruction: 'Uploaded image', x: 50, y: 50 }]);
        setHistoryIndex(0);
        setCompareOriginal(false);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBack = () => {
    const url = history[historyIndex]?.url;
    if (!url) return;
    if (initialAsset?.onApplyBack) {
      initialAsset.onApplyBack(url);
    } else if (onSaveEditedAsset) {
      onSaveEditedAsset(url, activeLabel);
    }
    setSavedNotice('Updated visual saved to CareerOS.');
    setTimeout(() => setSavedNotice(null), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Visual Studio — Point & Speak Picture Editor
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Click anywhere on a picture to place the target pointer, then speak with Gemini Live or enter an instruction to edit just that part using Nano Banana.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={nanoModel}
            onChange={(e) =>
              setNanoModel(
                e.target.value as 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1'
              )
            }
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            aria-label="Select Nano Banana model"
          >
            <option value="gemini-3.1-flash-lite-image">Nano Banana (Fast Edit)</option>
            <option value="gemini-nano-banana-2.1">Nano Banana 2.1 (High Quality)</option>
          </select>

          <button
            type="button"
            onClick={liveStatus === 'idle' ? startLiveSession : stopLiveSession}
            disabled={liveStatus === 'connecting'}
            className={`px-4 py-2 text-xs font-medium rounded-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              liveStatus === 'live'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-blue-700 hover:bg-blue-800 text-white'
            }`}
          >
            {liveStatus === 'connecting' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : liveStatus === 'live' ? (
              <MicOff className="w-3.5 h-3.5" />
            ) : (
              <Mic className="w-3.5 h-3.5" />
            )}
            {liveStatus === 'connecting'
              ? 'Connecting Live API...'
              : liveStatus === 'live'
                ? 'Stop Live Voice'
                : 'Start Live Voice'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 leading-relaxed">
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 inline-flex items-center gap-2">
          <Check className="w-3.5 h-3.5" /> {savedNotice}
        </div>
      )}

      {/* Main Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Pointer Canvas */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              {starterAssets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => handleSelectStarter(asset)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeLabel === asset.label
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {asset.label}
                </button>
              ))}
              <label className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="w-3.5 h-3.5" /> Upload Picture
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadPicture}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={historyIndex <= 0}
                onClick={() => setHistoryIndex((i) => Math.max(0, i - 1))}
                className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 bg-slate-100 rounded cursor-pointer"
                title="Undo edit"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={historyIndex >= history.length - 1}
                onClick={() => setHistoryIndex((i) => Math.min(history.length - 1, i + 1))}
                className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 bg-slate-100 rounded cursor-pointer"
                title="Redo edit"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              {history.length > 1 && (
                <button
                  type="button"
                  onMouseDown={() => setCompareOriginal(true)}
                  onMouseUp={() => setCompareOriginal(false)}
                  onMouseLeave={() => setCompareOriginal(false)}
                  onClick={() => setCompareOriginal((v) => !v)}
                  className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                    compareOriginal
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {compareOriginal ? 'Viewing Original' : 'Compare Original'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setHistory((prev) => [prev[0]]);
                  setHistoryIndex(0);
                }}
                disabled={history.length <= 1}
                className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 bg-slate-100 rounded cursor-pointer"
                title="Reset to original"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive Pointable Image */}
          <div
            ref={imageContainerRef}
            onClick={handleCanvasClick}
            className="relative w-full bg-slate-100 rounded-md overflow-hidden border border-slate-200 cursor-crosshair select-none"
          >
            <img
              ref={imgElementRef}
              src={currentImageUrl}
              alt={activeLabel}
              crossOrigin="anonymous"
              referrerPolicy="no-referrer"
              className="w-full max-h-[520px] object-contain mx-auto block"
            />

            {/* Precision Spatial Reticle */}
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-100"
              style={{ left: `${pointer.x}%`, top: `${pointer.y}%` }}
            >
              <div
                className="rounded-full border-2 border-red-500 bg-red-500/10 flex items-center justify-center shadow-sm"
                style={{
                  width: `${Math.max(36, pointer.radius * 3)}px`,
                  height: `${Math.max(36, pointer.radius * 3)}px`,
                }}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-white" />
              </div>
              <div className="mt-1 px-1.5 py-0.5 bg-slate-900/90 text-white text-[10px] font-mono tabular-nums rounded whitespace-nowrap text-center">
                {Math.round(pointer.x)}%, {Math.round(pointer.y)}%
              </div>
            </div>

            {editingStatus && (
              <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center p-4">
                <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-slate-900 shadow-lg">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                  <span>{editingStatus}</span>
                </div>
              </div>
            )}
          </div>

          {/* Pointer Radius & Direct Instruction Bar */}
          <div className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <span className="font-medium text-slate-800">
                  Target Point: <span className="font-mono tabular-nums">{Math.round(pointer.x)}%, {Math.round(pointer.y)}%</span>
                </span>
                <span aria-hidden="true">·</span>
                <label className="inline-flex items-center gap-2">
                  <span>Region Scope:</span>
                  <select
                    value={pointer.radius}
                    onChange={(e) =>
                      setPointer((p) => ({ ...p, radius: Number(e.target.value) }))
                    }
                    className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value={10}>Focused (10%)</option>
                    <option value={18}>Medium (18%)</option>
                    <option value={30}>Broad (30%)</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2">
                {historyIndex > 0 && (
                  <button
                    type="button"
                    onClick={handleSaveBack}
                    className="px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md cursor-pointer"
                  >
                    Save to CareerOS
                  </button>
                )}
                <a
                  href={activeUrlForEditing}
                  download={`${activeLabel.toLowerCase().replace(/\s+/g, '-')}.png`}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
              </div>
            </div>

            <form onSubmit={handleManualEdit} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={manualInstruction}
                onChange={(e) => setManualInstruction(e.target.value)}
                placeholder="Click part of the picture, then say via Live Voice or type here (e.g. 'Change this blazer to charcoal gray')..."
                className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={!!editingStatus || !manualInstruction.trim()}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Apply Nano Banana Edit
              </button>
            </form>
          </div>
        </div>

        {/* Right: Live Voice Session & Edit Log */}
        <div className="lg:col-span-4 space-y-5">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Gemini Live Voice Session
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Streams your pointer reticle & voice at low latency
                </p>
              </div>
              {liveStatus === 'live' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                  Live
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <p>
                <strong className="text-slate-900">1.</strong> Click any spot on the picture to position the red target reticle.
              </p>
              <p>
                <strong className="text-slate-900">2.</strong> Click <strong>Start Live Voice</strong> and describe the change aloud (for example: <em>"Make this jacket olive green"</em> or <em>"Turn this chart bar bright blue"</em>).
              </p>
              <p>
                <strong className="text-slate-900">3.</strong> Gemini Live calls Nano Banana on that exact coordinate region and speaks confirmation.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-3">
              <div className="text-xs font-medium text-slate-700 mb-2">Live Transcript</div>
              <div className="h-56 overflow-y-auto space-y-2 pr-1 text-xs">
                {transcripts.length === 0 ? (
                  <p className="text-slate-400 py-8 text-center">
                    Start Live Voice to see real-time speech and edit updates.
                  </p>
                ) : (
                  transcripts.map((entry) => (
                    <div
                      key={entry.id}
                      className={`p-2 rounded border ${
                        entry.speaker === 'you'
                          ? 'bg-blue-50 border-blue-100 text-slate-900'
                          : entry.speaker === 'live'
                            ? 'bg-slate-50 border-slate-200 text-slate-800'
                            : 'bg-amber-50 border-amber-100 text-amber-900'
                      }`}
                    >
                      <span className="font-semibold capitalize mr-1.5">
                        {entry.speaker === 'live' ? 'Gemini Live:' : `${entry.speaker}:`}
                      </span>
                      <span>{entry.text}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Edit History</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {history.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setHistoryIndex(idx);
                    setCompareOriginal(false);
                  }}
                  className={`w-full text-left py-2.5 flex items-center justify-between gap-2 cursor-pointer ${
                    idx === historyIndex ? 'text-blue-700 font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate">
                    {idx === 0 ? 'Original' : `${idx}. ${item.instruction}`}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                    {Math.round(item.x)}%,{Math.round(item.y)}%
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
