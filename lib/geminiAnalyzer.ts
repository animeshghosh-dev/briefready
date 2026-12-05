import {
  BriefReviewResult,
  RawLLMOutputSchema,
} from "./schema";
import {
  computeReadiness,
  enforceQuoteGrounding,
  scanVagueTerms,
} from "./quoteGuard";
import { analyzeWithFallback } from "./fallbackAnalyzer";

const SYSTEM_PROMPT = `You are BriefReady, an honest senior project reviewer helping freelancers and small dev teams audit raw client project requests.

STRICT RULES:
1. NEVER invent, guess, or assume details that the client did not write.
2. Separate points into:
   - "Confirmed": explicitly and unambiguously stated in the text.
   - "Unclear": mentioned, but subjective, vague, or missing specifics (e.g., "modern", "simple", "ASAP", "clean", "like Airbnb", "flexible budget").
   - "Missing": important project decisions not stated at all (e.g., page count, features, content/photo ownership, deadline, budget, definition of done).
3. For every "Confirmed" or "Unclear" requirement and every vague term, "sourceQuote" MUST be an exact verbatim substring copied from the user's input. For "Missing" items, "sourceQuote" MUST be null.
4. In "brief":
   - Use ONLY confirmed facts.
   - For any field not explicitly confirmed in the input, write "To be confirmed" (do not guess).
   - "confirmedDeliverables" should be [] if no concrete deliverable is confirmed.
5. In "checklist": include confirmed deliverables/tasks as "Confirmed", and unresolved blockers as "To be confirmed".
6. In "clientQuestions": return 4 to 6 prioritized questions (High priority blockers first). Provide both a concise, friendly "whatsappText" and a polite, structured "emailText" for each question.

Return ONLY valid JSON matching this exact shape:
{
  "requirements": [
    {
      "category": "Deliverable" | "Feature" | "Constraint" | "Timeline" | "Responsibility" | "Scope",
      "title": "short label",
      "status": "Confirmed" | "Unclear" | "Missing",
      "detail": "1-sentence explanation",
      "sourceQuote": "exact substring from input or null"
    }
  ],
  "vagueTerms": [
    {
      "term": "the vague word/phrase",
      "sourceQuote": "exact substring from input",
      "whyRisky": "why this creates scope risk",
      "questionToAsk": "concrete question to clarify it"
    }
  ],
  "brief": {
    "projectTitle": "short title",
    "projectGoal": "goal using only confirmed facts or To be confirmed",
    "confirmedDeliverables": ["only confirmed items"],
    "timeline": "confirmed date/timeframe or To be confirmed",
    "budgetOrConstraints": "confirmed budget/constraints or To be confirmed",
    "contentAndOwnership": "who provides text/logo/photos or To be confirmed",
    "definitionOfDone": "confirmed acceptance/revision terms or To be confirmed"
  },
  "checklist": [
    {
      "text": "deliverable or decision item",
      "status": "Confirmed" | "To be confirmed"
    }
  ],
  "clientQuestions": [
    {
      "priority": "High" | "Medium" | "Low",
      "topic": "short topic",
      "whatsappText": "concise friendly question",
      "emailText": "formal clear question"
    }
  ]
}`;

export async function analyzeRequest(rawInput: string): Promise<BriefReviewResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return analyzeWithFallback(
      rawInput,
      "Running in deterministic rule-based mode (no GEMINI_API_KEY configured). All quote checks and vague-term rules are active."
    );
  }

  const models = ["gemini-3.5-flash-lite", "gemini-flash-latest"];
  let lastStatus: number | null = null;

  try {
    let rawText: string | undefined;

    for (const model of models) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(35000),
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_PROMPT }],
            },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Analyze this raw client project request:\n\n"""\n${rawInput}\n"""`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!res.ok) {
        lastStatus = res.status;
        if (res.status === 503 || res.status === 429 || res.status === 404) {
          continue;
        }
        return analyzeWithFallback(
          rawInput,
          `Gemini API returned HTTP ${res.status}; switched to deterministic fallback mode so your review still works.`
        );
      }

      const payload = await res.json();
      rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawText) break;
    }

    if (!rawText) {
      return analyzeWithFallback(
        rawInput,
        lastStatus
          ? `Gemini API returned HTTP ${lastStatus}; switched to deterministic fallback mode so your review still works.`
          : "Model returned an empty response; switched to deterministic fallback mode."
      );
    }

    const cleanedText = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");
    const parsedJson = JSON.parse(cleanedText);
    const validated = RawLLMOutputSchema.safeParse(parsedJson);
    if (!validated.success) {
      return analyzeWithFallback(
        rawInput,
        "Model output did not match strict brief schema; switched to deterministic fallback mode."
      );
    }

    const data = validated.data;
    const verifiedRequirements = enforceQuoteGrounding(rawInput, data.requirements);
    const vagueTerms = scanVagueTerms(rawInput, data.vagueTerms);
    const readiness = computeReadiness(verifiedRequirements, vagueTerms);

    return {
      originalRequest: rawInput,
      readinessScore: readiness.score,
      readinessLabel: readiness.label,
      analysisMode: "gemini",
      requirements: verifiedRequirements,
      vagueTerms,
      brief: data.brief,
      checklist: data.checklist.map((c, idx) => ({
        id: `chk-${idx + 1}`,
        text: c.text,
        status: c.status,
        checked: c.status === "Confirmed",
      })),
      clientQuestions: data.clientQuestions.slice(0, 6).map((q, idx) => ({
        id: `q-${idx + 1}`,
        ...q,
      })),
    };
  } catch {
    return analyzeWithFallback(
      rawInput,
      "AI service timed out or was unreachable; switched to deterministic fallback mode."
    );
  }
}
