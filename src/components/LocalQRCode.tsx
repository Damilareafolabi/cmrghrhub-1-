import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

interface LocalQRCodeProps {
  value: string;
  size?: number;
  className?: string;
}

export default function LocalQRCode({ value, size = 200, className = "" }: LocalQRCodeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, value, {
        width: size,
        margin: 2,
        color: {
          dark: '#0f172a', // slate-900 (High contrast dark slate)
          light: '#ffffff', // Clean white background
        }
      }, (error) => {
        if (error) {
          console.error('[LocalQRCode] Error rendering local QR code:', error);
        }
      });
    }
  }, [value, size]);

  return (
    <canvas 
      id={`local_qr_${value.slice(-8)}`}
      ref={canvasRef} 
      className={`rounded-xl shadow-inner bg-white ${className}`} 
      style={{ width: size, height: size }}
    />
  );
}
