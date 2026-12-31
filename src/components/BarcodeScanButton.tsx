import { useEffect, useRef, useState } from 'react';
import { Button } from '@manacommunityapp/ui-kit';

type DetectedBarcode = { rawValue?: string };
type BarcodeDetectorLike = { detect(source: ImageBitmapSource): Promise<DetectedBarcode[]> };
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

export function BarcodeScanButton({
  onDetected,
  disabled,
  label = 'Scan barcode',
}: {
  onDetected(code: string): void;
  disabled?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!ctor || !navigator.mediaDevices?.getUserMedia) {
      setError('Camera barcode detection is unavailable in this browser. Focus the tracking input for a USB scanner or type manually.');
      setOpen(false);
      return;
    }
    setError('');
    const detector = new ctor({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8', 'data_matrix'] });
    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const loop = async () => {
          if (!active || !videoRef.current) return;
          try {
            const hits = await detector.detect(videoRef.current);
            const raw = hits[0]?.rawValue?.trim();
            if (raw) {
              setOpen(false);
              onDetected(raw);
              return;
            }
          } catch {
            // Keep scanning while camera initializes.
          }
          rafRef.current = window.requestAnimationFrame(() => void loop());
        };
        rafRef.current = window.requestAnimationFrame(() => void loop());
      } catch (err) {
        setError(err instanceof Error ? `Camera unavailable (${err.message}).` : 'Camera permission denied.');
        setOpen(false);
      }
    })();

    return () => {
      active = false;
      if (rafRef.current != null) window.cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [onDetected, open]);

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" disabled={disabled} onClick={() => { setError(''); setOpen((v) => !v); }}>
        {open ? 'Stop camera' : label}
      </Button>
      {error ? <p role="alert" className="text-xs text-amber-800">{error}</p> : null}
      {open ? (
        <div className="overflow-hidden rounded-lg border-2 border-blue-600 bg-black">
          <video ref={videoRef} playsInline muted className="h-48 w-full object-cover" />
        </div>
      ) : null}
    </div>
  );
}
