import type {
  RequirementItem,
  VagueTermFlag,
  BriefReviewResult,
} from "./schema";

interface VaguePattern {
  pattern: RegExp;
  term: string;
  whyRisky: string;
  questionToAsk: string;
}

const VAGUE_PATTERNS: VaguePattern[] = [
  {
    pattern: /\bmodern\b/i,
    term: "modern",
    whyRisky: "Subjective visual style—can mean minimalist, bold/animated, or corporate.",
    questionToAsk: "Can you share 2–3 reference websites whose look and feel you like?",
  },
  {
    pattern: /\bsimple\b/i,
    term: "simple",
    whyRisky: "Does not specify how many pages, sections, or user actions are included.",
    questionToAsk: "Exactly which pages or screens do you expect in this first version?",
  },
  {
    pattern: /\bbasic\b/i,
    term: "basic",
    whyRisky: "Unclear which core features are included vs. left out.",
    questionToAsk: "Which 2–3 features are must-haves for launch, and what can wait?",
  },
  {
    pattern: /\bclean\b/i,
    term: "clean",
    whyRisky: "Describes layout taste, not actual content structure or branding assets.",
    questionToAsk: "Do you already have brand colors, a logo, or a style guide we should follow?",
  },
  {
    pattern: /\b(?:asap|a\.s\.a\.p)\b/i,
    term: "ASAP",
    whyRisky: "No concrete launch date or milestone deadline is set.",
    questionToAsk: "What specific calendar date do you need this live by?",
  },
  {
    pattern: /\bquickly\b|\bsoon\b|\bfast\b/i,
    term: "quickly / soon",
    whyRisky: "Timeline expectation is open to interpretation (days vs. weeks).",
    questionToAsk: "Is there a hard launch date or event you are targeting?",
  },
  {
    pattern: /\bnothing too complicated\b|\bnot too heavy\b/i,
    term: "nothing too complicated",
    whyRisky: "Minimizes scope verbally without listing what is actually out of scope.",
    questionToAsk: "Are features like login, admin dashboard, or payments out of scope for now?",
  },
  {
    pattern: /\bflexible\b|\baffordable\b|\bcheap\b|\bbudget[- ]friendly\b/i,
    term: "flexible / affordable budget",
    whyRisky: "Gives no target budget range to size the technical approach.",
    questionToAsk: "What budget range have you set aside for this project?",
  },
  {
    pattern: /\blike\s+(?:uber|airbnb|amazon|netflix|instagram|shopify)\b/i,
    term: "like [platform]",
    whyRisky: "References a massive product without specifying which small slice belongs in v1.",
    questionToAsk: "Which specific user flow from that platform do you need in the MVP?",
  },
  {
    pattern: /\bmobile[- ]friendly\b/i,
    term: "mobile-friendly",
    whyRisky: "Could mean responsive web layout or a dedicated mobile app experience.",
    questionToAsk: "Do you just need a responsive website on mobile browsers, or a native app?",
  },
];

function normalizeText(str: string): string {
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Verifies that `quote` exists in `rawInput` (case-insensitive, whitespace-normalized).
 * Returns the exact substring from `rawInput` so UI highlighting aligns 1:1.
 */
export function findExactQuoteInSource(
  rawInput: string,
  quote: string | null | undefined
): string | null {
  if (!quote) return null;
  const cleanedQuote = normalizeText(quote).replace(/^["']|["']$/g, "");
  if (cleanedQuote.length < 2) return null;

  // Direct case-insensitive match first
  const lowerSource = rawInput.toLowerCase();
  const lowerQuote = cleanedQuote.toLowerCase();
  const directIdx = lowerSource.indexOf(lowerQuote);
  if (directIdx !== -1) {
    return rawInput.slice(directIdx, directIdx + cleanedQuote.length);
  }

  // Fallback: match ignoring extra internal whitespace/newlines
  const words = cleanedQuote.split(" ").filter(Boolean);
  if (words.length === 0) return null;
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const flexibleRegex = new RegExp(escaped.join("\\s+"), "i");
  const match = rawInput.match(flexibleRegex);
  return match ? match[0] : null;
}

export function enforceQuoteGrounding(
  rawInput: string,
  items: Array<{
    category: RequirementItem["category"];
    title: string;
    status: RequirementItem["status"];
    detail: string;
    sourceQuote: string | null;
  }>
): RequirementItem[] {
  return items.map((item, idx) => {
    const id = `req-${idx + 1}`;
    if (item.status === "Missing") {
      return {
        id,
        category: item.category,
        title: item.title,
        status: "Missing",
        detail: item.detail,
        sourceQuote: null,
        quoteVerified: false,
      };
    }

    const matchedQuote = findExactQuoteInSource(rawInput, item.sourceQuote);
    if (matchedQuote) {
      return {
        id,
        category: item.category,
        title: item.title,
        status: item.status,
        detail: item.detail,
        sourceQuote: matchedQuote,
        quoteVerified: true,
      };
    }

    // Never allow an unquoted claim to stay "Confirmed"
    if (item.status === "Confirmed") {
      return {
        id,
        category: item.category,
        title: item.title,
        status: "Unclear",
        detail: `${item.detail} (Downgraded: no exact quote matched in source text.)`,
        sourceQuote: null,
        quoteVerified: false,
        downgradedFrom: "Confirmed",
      };
    }

    return {
      id,
      category: item.category,
      title: item.title,
      status: "Unclear",
      detail: item.detail,
      sourceQuote: null,
      quoteVerified: false,
    };
  });
}

export function scanVagueTerms(
  rawInput: string,
  llmFlags: Array<{
    term: string;
    sourceQuote: string;
    whyRisky: string;
    questionToAsk: string;
  }> = []
): VagueTermFlag[] {
  const results: VagueTermFlag[] = [];
  const seenQuotes = new Set<string>();

  for (const flag of llmFlags) {
    const exact = findExactQuoteInSource(rawInput, flag.sourceQuote) ?? findExactQuoteInSource(rawInput, flag.term);
    if (!exact) continue;
    const key = exact.toLowerCase();
    if (seenQuotes.has(key)) continue;
    seenQuotes.add(key);
    results.push({
      id: `vague-${results.length + 1}`,
      term: flag.term,
      sourceQuote: exact,
      whyRisky: flag.whyRisky,
      questionToAsk: flag.questionToAsk,
    });
  }

  for (const rule of VAGUE_PATTERNS) {
    const match = rawInput.match(rule.pattern);
    if (!match) continue;
    const exact = match[0];
    const key = exact.toLowerCase();
    if (
      seenQuotes.has(key) ||
      Array.from(seenQuotes).some((q) => q.includes(key) || key.includes(q))
    ) {
      continue;
    }
    seenQuotes.add(key);
    results.push({
      id: `vague-${results.length + 1}`,
      term: rule.term,
      sourceQuote: exact,
      whyRisky: rule.whyRisky,
      questionToAsk: rule.questionToAsk,
    });
  }

  return results;
}

export function computeReadiness(
  requirements: RequirementItem[],
  vagueTerms: VagueTermFlag[]
): { score: number; label: BriefReviewResult["readinessLabel"] } {
  const confirmedCount = requirements.filter((r) => r.status === "Confirmed").length;
  const unclearCount = requirements.filter((r) => r.status === "Unclear").length;
  const missingCount = requirements.filter((r) => r.status === "Missing").length;

  const total = confirmedCount + unclearCount + missingCount;
  if (total === 0) {
    return { score: 10, label: "Low Clarity" };
  }

  const base = (confirmedCount / total) * 85 + (unclearCount / total) * 20;
  const penalty = Math.min(25, vagueTerms.length * 5);
  const score = Math.max(5, Math.min(100, Math.round(base - penalty + (confirmedCount > 0 ? 10 : 0))));

  if (score >= 70) return { score, label: "Ready to Quote" };
  if (score >= 38) return { score, label: "Needs Clarification" };
  return { score, label: "Low Clarity" };
}
