import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

interface CameraScannerProps {
  /** Called once per distinct code read. */
  onCode: (text: string) => void;
  deniedText: string;
}

/**
 * Reads QR codes from the back camera. Browsers only open the camera on HTTPS
 * (or localhost), so the caller shows this only when window.isSecureContext.
 */
export function CameraScanner({ onCode, deniedText }: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastRef = useRef<{ text: string; at: number } | null>(null);
  const onCodeRef = useRef(onCode);
  const [failed, setFailed] = useState(false);

  onCodeRef.current = onCode;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;

    const tick = () => {
      if (stopped) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
        // Read at a reduced size: enough for a QR code, cheap on old phones.
        const scale = Math.min(1, 480 / video.videoWidth);
        const w = Math.round(video.videoWidth * scale);
        const h = Math.round(video.videoHeight * scale);
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          const img = ctx.getImageData(0, 0, w, h);
          const found = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
          if (found?.data) {
            const now = Date.now();
            const last = lastRef.current;
            // The same code stays in view for a while: report it once per 6 s.
            if (!last || last.text !== found.data || now - last.at > 6000) {
              lastRef.current = { text: found.data, at: now };
              onCodeRef.current(found.data);
            }
          }
        }
      }
      raf = window.setTimeout(() => requestAnimationFrame(tick), 150) as unknown as number;
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (stopped) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        tick();
      } catch {
        setFailed(true);
      }
    })();

    return () => {
      stopped = true;
      window.clearTimeout(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  if (failed) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-stone-100 py-10 px-4 text-center text-sm text-stone-600">
        {deniedText}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl bg-stone-900 aspect-[4/3] max-h-[360px] mx-auto">
      <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[18%] rounded-2xl border-[3px] border-[#4ADE80] shadow-[0_0_0_999px_rgba(0,0,0,.35)]"
      />
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
