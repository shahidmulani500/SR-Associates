import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label?: string;
  dark?: boolean;
}

export const CopyButton: React.FC<CopyButtonProps> = ({ text, label = 'Copy', dark = false }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard permission denied
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${text}`}
      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
        dark
          ? 'border-paper/25 text-paper/80 hover:border-peg hover:text-peg'
          : 'border-gridline bg-paper-pure text-ink-muted hover:border-navy hover:text-navy'
      }`}
    >
      {copied ? <Check className="w-3 h-3 text-contour" /> : <Copy className="w-3 h-3" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
};
