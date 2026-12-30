import React from 'react';

interface CleanAiMessageProps {
  text: string;
  lang?: string;
}

/**
 * Renders SurveyX AI output cleanly without raw markdown characters (** ## ```)
 * or dangerouslySetInnerHTML, formatting headings, concise bullets, numbered
 * steps, and tables naturally across Light & Dark themes.
 */
function renderInlineSegments(line: string): React.ReactNode[] {
  const cleaned = line
    .replace(/`([^`]+)`/g, '$1')
    .replace(/__([^_]+)__/g, '$1');

  const parts = cleaned.split(/\*\*([^*]+)\*\*/g);
  return parts.map((part, idx) => {
    const cleanPart = part.replace(/\*/g, '');
    if (idx % 2 === 1) {
      return (
        <strong key={idx} className="font-semibold text-[#241A12] dark:text-white">
          {cleanPart}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{cleanPart}</React.Fragment>;
  });
}

export const CleanAiMessage: React.FC<CleanAiMessageProps> = ({ text, lang }) => {
  const sanitized = (text || '')
    .replace(/```[\w-]*\n?/g, '')
    .replace(/```/g, '')
    .replace(/\r\n/g, '\n');

  const lines = sanitized.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i].trim();
    if (!rawLine) {
      i++;
      continue;
    }

    // Markdown table block -> sleek adaptive grid table
    if (rawLine.startsWith('|') && rawLine.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        const l = lines[i].trim();
        if (!/^\|[\s:-|]+\|$/.test(l)) {
          tableLines.push(l);
        }
        i++;
      }
      if (tableLines.length > 0) {
        const rows = tableLines.map((row) =>
          row
            .slice(1, -1)
            .split('|')
            .map((cell) => cell.trim().replace(/[*_`]/g, ''))
        );
        const [header, ...bodyRows] = rows;
        blocks.push(
          <div key={`tbl-${i}`} className="overflow-x-auto rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/60 dark:bg-[#050505] my-2">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#111111] text-[#8C5828] dark:text-[#00C8FF]">
                  {header.map((h, ci) => (
                    <th key={ci} className="px-3 py-2 font-display font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCCCB4]/70 dark:divide-[#242424]/70">
                {bodyRows.map((r, ri) => (
                  <tr key={ri} className="hover:bg-[#EDE3D0]/50 dark:hover:bg-[#111111]/60">
                    {r.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2 text-[#2E2218] dark:text-[#A1A1AA]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Heading (# ## ### or plain line ending in :)
    if (/^#{1,4}\s+/.test(rawLine)) {
      const title = rawLine.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '').trim();
      blocks.push(
        <h4
          key={`h-${i}`}
          className="font-display text-xs sm:text-sm font-bold uppercase tracking-wide text-[#8C5828] dark:text-[#00C8FF] pt-2 first:pt-0"
        >
          {title}
        </h4>
      );
      i++;
      continue;
    }

    if (
      rawLine.length <= 72 &&
      rawLine.endsWith(':') &&
      !/^(\d+\.|[-*•])\s/.test(rawLine)
    ) {
      blocks.push(
        <h4
          key={`hc-${i}`}
          className="font-display text-xs sm:text-sm font-bold text-[#8C5828] dark:text-[#00C8FF] pt-1.5 first:pt-0"
        >
          {rawLine.replace(/\*\*/g, '')}
        </h4>
      );
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(rawLine)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1.5 pl-1">
          {items.map((item, bi) => (
            <li key={bi} className="flex items-start gap-2 text-[13px] text-[#2E2218] dark:text-[#E4E4E7] leading-relaxed">
              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#8C5828] dark:bg-[#168BFF] shrink-0" aria-hidden="true" />
              <span>{renderInlineSegments(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+[.)]\s+/.test(rawLine)) {
      const items: Array<{ num: string; body: string }> = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        const match = lines[i].trim().match(/^(\d+)[.)]\s+(.*)$/);
        if (match) {
          items.push({ num: match[1], body: match[2] });
        }
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="space-y-1.5 pl-1">
          {items.map((item, oi) => (
            <li key={oi} className="flex items-start gap-2.5 text-[13px] text-[#2E2218] dark:text-[#E4E4E7] leading-relaxed">
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#8C5828]/15 dark:bg-[#168BFF]/15 text-[11px] font-bold text-[#8C5828] dark:text-[#00C8FF] tabular-nums">
                {item.num}
              </span>
              <span>{renderInlineSegments(item.body)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard clean paragraph
    blocks.push(
      <p key={`p-${i}`} className="text-[13px] text-[#2E2218] dark:text-[#E4E4E7] leading-relaxed">
        {renderInlineSegments(rawLine)}
      </p>
    );
    i++;
  }

  return (
    <div lang={lang} className="space-y-2 break-words">
      {blocks}
    </div>
  );
};
