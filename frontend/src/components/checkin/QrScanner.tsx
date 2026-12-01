"use client";

import { useEffect, useRef, useState } from "react";

/** Camera QR scanner (html5-qrcode, loaded only when opened). Calls onResult once. */
export function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });

  useEffect(() => {
    let scanner: import("html5-qrcode").Html5Qrcode | null = null;
    let cancelled = false;

    (async () => {
      // Browsers only allow the camera on HTTPS or localhost.
      if (!window.isSecureContext) {
        setError("The in-page scanner needs HTTPS. Use your phone's camera app to scan the QR instead.");
        return;
      }
      const { Html5Qrcode } = await import("html5-qrcode");
      if (cancelled) return;
      scanner = new Html5Qrcode("qr-reader", { verbose: false });
      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (text) => {
            if (done.current) return;
            done.current = true;
            onResultRef.current(text);
          },
          () => {},
        );
      } catch {
        setError("Could not open the camera. Allow camera access, or scan with your phone's camera app.");
      }
    })();

    return () => {
      cancelled = true;
      if (scanner?.isScanning) scanner.stop().catch(() => {});
    };
  }, []);

  return (
    <div>
      <div id="qr-reader" className="overflow-hidden rounded-xl bg-black" />
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
