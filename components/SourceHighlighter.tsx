"use client";

import React, { useEffect, useRef } from "react";

export interface SourceSpan {
  quote: string;
  kind: "confirmed" | "unclear";
}

interface SourceHighlighterProps {
  text: string;
  activeQuote: string | null;
  spans?: SourceSpan[];
  onSelectQuote?: (quote: string) => void;
}

interface Segment {
  text: string;
  kind: "plain" | "confirmed" | "unclear" | "active";
}

export function SourceHighlighter({
  text,
  activeQuote,
  spans = [],
  onSelectQuote,
}: SourceHighlighterProps) {
  const markRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (markRef.current) {
      markRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeQuote]);

  const lowerText = text.toLowerCase();

  // Build non-overlapping highlighted ranges, prioritizing activeQuote
  const ranges: Array<{ start: number; end: number; kind: Segment["kind"] }> = [];

  const addRange = (quote: string, kind: Segment["kind"]) => {
    const q = quote.trim();
    if (q.length < 2) return;
    const idx = lowerText.indexOf(q.toLowerCase());
    if (idx === -1) return;
    const start = idx;
    const end = idx + q.length;
    const overlaps = ranges.some((r) => !(end <= r.start || start >= r.end));
    if (!overlaps) {
      ranges.push({ start, end, kind });
    }
  };

  if (activeQuote) {
    addRange(activeQuote, "active");
  }
  for (const s of spans) {
    addRange(s.quote, s.kind);
  }

  ranges.sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let cursor = 0;
  for (const r of ranges) {
    if (r.start > cursor) {
      segments.push({ text: text.slice(cursor, r.start), kind: "plain" });
    }
    segments.push({ text: text.slice(r.start, r.end), kind: r.kind });
    cursor = r.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), kind: "plain" });
  }

  return (
    <p className="whitespace-pre-wrap text-sm leading-7 text-slate-800">
      {segments.map((seg, i) => {
        if (seg.kind === "plain") {
          return <React.Fragment key={i}>{seg.text}</React.Fragment>;
        }
        if (seg.kind === "active") {
          return (
            <mark
              key={i}
              ref={markRef}
              onClick={() => onSelectQuote?.(seg.text)}
              className="cursor-pointer rounded bg-amber-300 px-1 py-0.5 font-medium text-slate-950 ring-2 ring-amber-500"
            >
              {seg.text}
            </mark>
          );
        }
        if (seg.kind === "confirmed") {
          return (
            <mark
              key={i}
              onClick={() => onSelectQuote?.(seg.text)}
              title="Confirmed requirement (click to focus)"
              className="cursor-pointer rounded bg-emerald-100/80 px-0.5 text-emerald-950 underline decoration-emerald-500/60 decoration-2 underline-offset-2 hover:bg-emerald-200/80"
            >
              {seg.text}
            </mark>
          );
        }
        return (
          <mark
            key={i}
            onClick={() => onSelectQuote?.(seg.text)}
            title="Unclear / vague wording (click to focus)"
            className="cursor-pointer rounded bg-amber-100/80 px-0.5 text-amber-950 underline decoration-amber-500/70 decoration-wavy underline-offset-2 hover:bg-amber-200/80"
          >
            {seg.text}
          </mark>
        );
      })}
    </p>
  );
}
