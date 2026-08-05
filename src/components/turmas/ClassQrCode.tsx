import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** QR Code real (canvas → dataURL) do link de convite da turma. */
export function ClassQrCode({ value, size = 168 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!value) return;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: "#0B1020", light: "#FFFFFF" },
    })
      .then((url) => {
        if (alive) setSrc(url);
      })
      .catch(() => setSrc(null));
    return () => {
      alive = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        className="rounded-lg bg-white/5 border border-white/10 animate-pulse"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div className="space-y-2">
      <img
        src={src}
        alt="QR Code de convite da turma"
        width={size}
        height={size}
        className="rounded-lg bg-white p-2"
      />
      <a
        href={src}
        download="qrcode-turma.png"
        className="block text-center text-[11px] text-white/50 hover:text-white underline"
      >
        Baixar QR Code
      </a>
    </div>
  );
}
