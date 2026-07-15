/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, RefreshCw, AlertCircle, Keyboard } from 'lucide-react';

interface QRCodeScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onScanError?: (error: string) => void;
  manualValue: string;
  setManualValue: (val: string) => void;
}

export default function QRCodeScanner({
  onScanSuccess,
  onScanError,
  manualValue,
  setManualValue,
}: QRCodeScannerProps) {
  const [scannerActive, setScannerActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const qrCodeRef = useRef<Html5Qrcode | null>(null);
  const elementId = 'qr-reader-container';

  // Stop camera stream on unmount
  useEffect(() => {
    return () => {
      if (qrCodeRef.current && qrCodeRef.current.isScanning) {
        qrCodeRef.current.stop().catch((err) => console.error('Error stopping scanner on unmount', err));
      }
    };
  }, []);

  const startScanning = async () => {
    setErrorMessage(null);
    try {
      // Prompt camera access
      const devices = await Html5Qrcode.getCameras();
      if (devices && devices.length > 0) {
        setHasCameraPermission(true);
        setScannerActive(true);

        const html5QrCode = new Html5Qrcode(elementId);
        qrCodeRef.current = html5QrCode;

        // Use environment-facing camera or the first available
        const preferredCamera = devices.find((device) =>
          device.label.toLowerCase().includes('back') || device.label.toLowerCase().includes('environment')
        ) || devices[0];

        await html5QrCode.start(
          preferredCamera.id,
          {
            fps: 10,
            qrbox: { width: 220, height: 220 },
          },
          (decodedText) => {
            onScanSuccess(decodedText);
            stopScanning();
          },
          (err) => {
            if (onScanError) onScanError(err);
          }
        );
      } else {
        setHasCameraPermission(false);
        setErrorMessage('No camera devices found on this device.');
      }
    } catch (err: any) {
      console.error('Camera initialization failed:', err);
      setHasCameraPermission(false);
      setErrorMessage(
        err?.message || 'Camera permission denied or camera is in use by another application.'
      );
    }
  };

  const stopScanning = async () => {
    if (qrCodeRef.current && qrCodeRef.current.isScanning) {
      try {
        await qrCodeRef.current.stop();
      } catch (err) {
        console.error('Failed to stop camera stream:', err);
      }
    }
    setScannerActive(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-slate-700">Scan QR Code</label>
      </div>

      {/* Main scanner viewport / action card */}
      <div className="relative border border-dashed border-slate-200 rounded-2xl bg-slate-50/50 p-4 transition-all overflow-hidden flex flex-col items-center justify-center min-h-[220px]">
        {scannerActive ? (
          <div className="w-full max-w-[260px] aspect-square relative rounded-xl overflow-hidden bg-black border-2 border-red-500 shadow-lg">
            <div id={elementId} className="w-full h-full" />
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-0.5 bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
            <button
              type="button"
              onClick={stopScanning}
              className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-slate-900/95 hover:bg-slate-900 text-white text-xs px-3 py-1.5 rounded-full font-medium transition shadow-md flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3 animate-spin" /> Stop Camera
            </button>
          </div>
        ) : (
          <div className="text-center p-4 max-w-xs">
            <div className="mx-auto w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mb-3">
              <Camera className="w-6 h-6" />
            </div>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              Use your device camera to scan the physical company QR attendance code.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <button
                type="button"
                onClick={startScanning}
                className="inline-flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow-sm cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" /> Start Camera Scan
              </button>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="mt-3 flex items-start gap-2 text-left bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-xl text-xs max-w-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">Camera Access Restricted</p>
              <p className="text-[11px] text-amber-700/90 leading-normal">{errorMessage}</p>
            </div>
          </div>
        )}
      </div>

      {/* Manual Input field */}
      <div className="space-y-1">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Keyboard className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={manualValue}
            onChange={(e) => setManualValue(e.target.value)}
            placeholder="Or type the active office code manually..."
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-600 transition placeholder:text-slate-400"
            id="qrCode"
          />
        </div>
      </div>
    </div>
  );
}
