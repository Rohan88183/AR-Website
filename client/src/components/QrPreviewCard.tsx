import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, ExternalLink, Copy, Check } from 'lucide-react';

interface Props {
  shortCode: string;
  title?: string;
  size?: number;
  compact?: boolean;
}

export function QrPreviewCard({ shortCode, title, size = 180, compact = false }: Props) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://arwebsitecreators.com';
  const qrUrl = `${origin}/q/${shortCode}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrUrl, { margin: 2, width: size * 2, color: { dark: '#111315', light: '#FFFFFF' } })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrUrl, size]);

  const downloadPng = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${shortCode}-qr.png`;
    a.click();
  };

  const downloadSvg = async () => {
    const svg = await QRCode.toString(qrUrl, { type: 'svg', margin: 2, width: 320 });
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${shortCode}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(qrUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-xl border border-[#E5E1D8] bg-white p-4 flex flex-col items-center text-center">
      {title && <p className="text-xs font-semibold text-[#111315] mb-2 truncate max-w-full">{title}</p>}
      {dataUrl ? (
        <img src={dataUrl} alt={`QR for ${shortCode}`} style={{ width: size, height: size }} className="rounded-lg border border-[#EFECE4]" />
      ) : (
        <div style={{ width: size, height: size }} className="rounded-lg bg-[#F2EFE9] animate-pulse" />
      )}
      <div className="mt-3 w-full">
        <div className="flex items-center justify-between gap-1 rounded-md bg-[#FAF9F6] border border-[#E5E1D8] px-2.5 py-1.5 text-[11px] font-mono text-[#525866]">
          <span className="truncate">/q/{shortCode}</span>
          <button type="button" onClick={copyLink} className="text-[#0F4C3A] hover:opacity-75 shrink-0" title="Copy dynamic QR URL">
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
      {!compact && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 w-full">
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E1D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111315] hover:bg-[#F2EFE9]"
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E1D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111315] hover:bg-[#F2EFE9]"
          >
            <Download className="w-3.5 h-3.5" /> SVG
          </button>
          <a
            href={`/q/${shortCode}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C3A] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0B3B2D]"
          >
            Test <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}
