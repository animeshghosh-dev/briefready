import type { BriefReviewResult, RawLLMOutput } from "./schema";
import {
  computeReadiness,
  enforceQuoteGrounding,
  scanVagueTerms,
} from "./quoteGuard";

export function analyzeWithFallback(
  rawInput: string,
  notice?: string
): BriefReviewResult {
  const trimmed = rawInput.trim();
  const requirements: RawLLMOutput["requirements"] = [];
  const confirmedDeliverables: string[] = [];
  const checklist: RawLLMOutput["checklist"] = [];
  const questions: RawLLMOutput["clientQuestions"] = [];

  // 1. Page count or deliverables
  const pageCountMatch = trimmed.match(/(\d+\s*[- ]?page(?:s)?(?:\s+marketing)?\s+(?:website|site|web app)(?:\s*\([^)]+\))?)/i);
  const genericBuildMatch = trimmed.match(/(?:build|need|want)\s+(?:a|an)\s+([^.!?\n]{4,70}?(?:website|web app|site|app|platform|mvp))/i);

  if (pageCountMatch) {
    const quote = pageCountMatch[1];
    requirements.push({
      category: "Deliverable",
      title: "Website Page Scope",
      status: "Confirmed",
      detail: `Client explicitly requested: ${quote}.`,
      sourceQuote: quote,
    });
    confirmedDeliverables.push(quote);
    checklist.push({ text: `Deliver ${quote}`, status: "Confirmed" });
  } else if (genericBuildMatch) {
    const quote = genericBuildMatch[0];
    requirements.push({
      category: "Deliverable",
      title: "Core Product Type",
      status: "Unclear",
      detail: "Client asked for a website/app, but exact page count or screen list is not specified.",
      sourceQuote: quote,
    });
    checklist.push({ text: "Exact list of pages / screens", status: "To be confirmed" });
    questions.push({
      priority: "High",
      topic: "Page & Screen Scope",
      whatsappText: "How many pages or main screens do you need in the first version (e.g., Home, About, Contact)?",
      emailText: "Could you confirm the exact pages or core screens you expect in the initial release?",
    });
  } else {
    requirements.push({
      category: "Deliverable",
      title: "Core Deliverable",
      status: "Missing",
      detail: "Request does not clearly state what final product or pages need to be delivered.",
      sourceQuote: null,
    });
    checklist.push({ text: "Core deliverable & page count", status: "To be confirmed" });
    questions.push({
      priority: "High",
      topic: "Core Deliverable",
      whatsappText: "What exact deliverable are you looking for (website, web app, or mobile app) and how many pages/screens?",
      emailText: "Could you clarify the primary deliverable type and the expected number of pages or screens?",
    });
  }

  // 2. Explicit features
  const featureMatchers: Array<{ regex: RegExp; label: string }> = [
    { regex: /appointment\s+request\s+form[^.!?\n]*/i, label: "Appointment request form" },
    { regex: /contact\s+form[^.!?\n]*/i, label: "Contact form" },
    { regex: /\blogin\b|\bsign\s*up\b|\bauth(?:entication)?\b/i, label: "User login / authentication" },
    { regex: /\bbooking\b/i, label: "Booking flow" },
    { regex: /\b(?:online\s+)?payments?\b|\bcheckout\b/i, label: "Online payments" },
    { regex: /\bsearch\b/i, label: "Search functionality" },
    { regex: /\bmvp\b/i, label: "MVP scope" },
  ];

  let foundFeature = false;
  for (const fm of featureMatchers) {
    const m = trimmed.match(fm.regex);
    if (m) {
      foundFeature = true;
      requirements.push({
        category: "Feature",
        title: fm.label,
        status: "Confirmed",
        detail: `Mentioned directly in request: "${m[0]}".`,
        sourceQuote: m[0],
      });
      confirmedDeliverables.push(fm.label);
      checklist.push({ text: fm.label, status: "Confirmed" });
    }
  }

  if (!foundFeature) {
    requirements.push({
      category: "Feature",
      title: "Functional Features",
      status: "Missing",
      detail: "No specific user actions (forms, booking, login, CMS, payments) are listed.",
      sourceQuote: null,
    });
    checklist.push({ text: "Required interactive features", status: "To be confirmed" });
    questions.push({
      priority: "High",
      topic: "Key Features",
      whatsappText: "Besides showing info, what should visitors be able to do (e.g., contact form, booking, payments)?",
      emailText: "Which functional features (such as contact forms, booking, or user accounts) are required for launch?",
    });
  }

  // 3. Timeline / Deadline
  const dateMatch = trimmed.match(/(?:before|by|until|launch\s+on)\s+\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+(?:\s+\d{4})?|(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)/i);
  const vagueTimeMatch = trimmed.match(/\b(?:asap|quickly|soon|fast)\b/i);
  let timelineText = "To be confirmed";

  if (dateMatch) {
    timelineText = dateMatch[0];
    requirements.push({
      category: "Timeline",
      title: "Target Launch Date",
      status: "Confirmed",
      detail: `Client specified a target timeframe: "${dateMatch[0]}".`,
      sourceQuote: dateMatch[0],
    });
    checklist.push({ text: `Target timeline: ${dateMatch[0]}`, status: "Confirmed" });
  } else if (vagueTimeMatch) {
    requirements.push({
      category: "Timeline",
      title: "Target Deadline",
      status: "Unclear",
      detail: `Client used "${vagueTimeMatch[0]}" without giving a calendar date.`,
      sourceQuote: vagueTimeMatch[0],
    });
    checklist.push({ text: "Exact launch deadline", status: "To be confirmed" });
    questions.push({
      priority: "High",
      topic: "Deadline",
      whatsappText: "What exact date do you need the site/app ready by?",
      emailText: "Could you share your target launch date or any fixed deadline we should plan around?",
    });
  } else {
    requirements.push({
      category: "Timeline",
      title: "Target Deadline",
      status: "Missing",
      detail: "No launch date or delivery timeframe was mentioned.",
      sourceQuote: null,
    });
    checklist.push({ text: "Target launch date", status: "To be confirmed" });
    questions.push({
      priority: "Medium",
      topic: "Timeline",
      whatsappText: "When are you hoping to launch?",
      emailText: "What is your ideal timeline or target launch date for this project?",
    });
  }

  // 4. Content & Assets Responsibility
  const assetsReadyMatch = trimmed.match(/(?:already\s+have|we\s+have)\s+[^.!?\n]{3,60}/i);
  const needCopyMatch = trimmed.match(/(?:need\s+help\s+writing|don't\s+have\s+text|need\s+content)[^.!?\n]{0,50}/i);
  let ownershipText = "To be confirmed";

  if (assetsReadyMatch || needCopyMatch) {
    const parts: string[] = [];
    if (assetsReadyMatch) {
      parts.push(`Client stated: "${assetsReadyMatch[0]}"`);
      requirements.push({
        category: "Responsibility",
        title: "Provided Brand Assets",
        status: "Confirmed",
        detail: `Client confirmed existing assets: "${assetsReadyMatch[0]}".`,
        sourceQuote: assetsReadyMatch[0],
      });
    }
    if (needCopyMatch) {
      parts.push(`Copywriting needed ("${needCopyMatch[0]}")`);
      requirements.push({
        category: "Responsibility",
        title: "Copywriting Responsibility",
        status: "Unclear",
        detail: `Client noted "${needCopyMatch[0]}", so final copy ownership/scope needs confirmation.`,
        sourceQuote: needCopyMatch[0],
      });
      questions.push({
        priority: "Medium",
        topic: "Content & Copywriting",
        whatsappText: "Should I include copywriting in the quote, or will you provide rough bullet points for each page?",
        emailText: "Regarding page copy, would you like us to include full copywriting in the scope, or will your team supply draft notes?",
      });
    }
    ownershipText = parts.join("; ");
  } else {
    requirements.push({
      category: "Responsibility",
      title: "Content, Logo & Photos Owner",
      status: "Missing",
      detail: "Request does not state who will provide text, logo, images, or domain/hosting access.",
      sourceQuote: null,
    });
    checklist.push({ text: "Owner for text, images, and domain/hosting", status: "To be confirmed" });
    questions.push({
      priority: "Medium",
      topic: "Content & Assets",
      whatsappText: "Do you already have your logo, photos, and page text ready, or will you need help creating them?",
      emailText: "Could you confirm whether branding assets, images, and page copy are ready on your side, or if you need content support?",
    });
  }

  // 5. Budget / Constraints
  const budgetAmountMatch = trimmed.match(/(?:[$₹€£]\s*\d[\d,]*(?:\s*[-–]\s*[$₹€£]?\d[\d,]*)?|\bbudget\s+(?:is|of)\s+[^.!?\n]{2,30})/i);
  let budgetText = "To be confirmed";

  if (budgetAmountMatch && !/flexible/i.test(budgetAmountMatch[0])) {
    budgetText = budgetAmountMatch[0];
    requirements.push({
      category: "Constraint",
      title: "Budget",
      status: "Confirmed",
      detail: `Budget constraint stated: "${budgetAmountMatch[0]}".`,
      sourceQuote: budgetAmountMatch[0],
    });
  } else {
    const flexibleMatch = trimmed.match(/\b(?:budget\s+is\s+flexible|let\s+me\s+know\s+cost)\b/i);
    requirements.push({
      category: "Constraint",
      title: "Budget Range",
      status: flexibleMatch ? "Unclear" : "Missing",
      detail: flexibleMatch
        ? `Client asked for pricing ("${flexibleMatch[0]}") without sharing a target range.`
        : "No budget range or pricing expectation was mentioned.",
      sourceQuote: flexibleMatch ? flexibleMatch[0] : null,
    });
    questions.push({
      priority: "Low",
      topic: "Budget & Hosting",
      whatsappText: "Do you have a rough budget range in mind, and do you already own a domain/hosting?",
      emailText: "Do you have an approximate budget range in mind, and do you already have a domain and hosting setup?",
    });
  }

  // 6. Definition of Done
  requirements.push({
    category: "Scope",
    title: "Definition of Done & Revisions",
    status: "Missing",
    detail: "No acceptance criteria, revision count, or post-launch handoff expectations are defined.",
    sourceQuote: null,
  });
  checklist.push({ text: "Revision rounds & launch handoff criteria", status: "To be confirmed" });

  const verifiedRequirements = enforceQuoteGrounding(rawInput, requirements);
  const vagueTerms = scanVagueTerms(rawInput, []);
  const readiness = computeReadiness(verifiedRequirements, vagueTerms);

  // Deduplicate questions by topic and limit to 5
  const uniqueQuestions = questions.slice(0, 5).map((q, idx) => ({
    id: `q-${idx + 1}`,
    ...q,
  }));

  const goalText =
    trimmed.length < 12
      ? "To be confirmed (request is too brief to confirm project goal)"
      : confirmedDeliverables.length > 0
      ? `Deliver ${confirmedDeliverables.join(", ")} as stated in the request.`
      : "Build a digital product (exact scope and deliverables To be confirmed).";

  return {
    originalRequest: rawInput,
    readinessScore: readiness.score,
    readinessLabel: readiness.label,
    analysisMode: "fallback",
    notice,
    requirements: verifiedRequirements,
    vagueTerms,
    brief: {
      projectTitle: pageCountMatch ? "Website Project Brief (Draft)" : "Project Brief (Draft)",
      projectGoal: goalText,
      confirmedDeliverables,
      timeline: timelineText,
      budgetOrConstraints: budgetText,
      contentAndOwnership: ownershipText,
      definitionOfDone: "To be confirmed",
    },
    checklist: checklist.map((c, idx) => ({
      id: `chk-${idx + 1}`,
      text: c.text,
      status: c.status,
      checked: c.status === "Confirmed",
    })),
    clientQuestions: uniqueQuestions,
  };
}
