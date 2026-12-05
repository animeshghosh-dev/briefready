# BriefReady — Project Brief Review

**Team:** Terminator | **Participant:** Animesh Ghosh  
**Event:** CodeCrafters India Hackathon (Round 2 — The Build)

BriefReady turns vague, incomplete client project requests (from WhatsApp, DMs, or emails) into an evidence-backed brief review. It separates **Confirmed** requirements from **Unclear** wording and **Missing** decisions, anchors every claim to a verbatim quote from the original request, generates an inline-editable brief and deliverables checklist (with unresolved items marked `To be confirmed`), and suggests a prioritized list of client questions ready to copy and send.

## Key Features Implemented

1. **Split-Screen Workspace:** Keeps the original client message pinned on the left while auditing requirements, editing the brief, and preparing client questions on the right.
2. **Three-State Audit (`Confirmed` / `Unclear` / `Missing`):** Extracts deliverables, features, constraints, timelines, and responsibilities without inventing unstated facts.
3. **Deterministic Quote-Verification Guard (`lib/quoteGuard.ts`):** Verifies that every `Confirmed` or `Unclear` item's `sourceQuote` actually exists in the pasted input. Unverifiable claims are automatically downgraded rather than shown as confirmed.
4. **Vague-Term Detector:** Flags subjective phrases (`modern`, `simple`, `basic`, `clean`, `ASAP`, `quickly`, `flexible budget`, `like [platform]`) with risk explanations and follow-up questions.
5. **Inline-Editable Brief & Deliverables Checklist:** Every brief field and checklist item is editable inline; unresolved fields stay marked `To be confirmed`. One-click Copy Text & Copy Markdown.
6. **Three Named Improvements (from Round 1 Plan):**
   - **Clickable Quote-to-Source Highlighting:** Clicking any quote pill highlights that exact phrase in the original message.
   - **Client Question Tone Presets:** Switch between **Concise (WhatsApp)** and **Formal (Email)** and copy selected questions in one click.
   - **Deterministic Fallback & Edge-Case Resilience:** Runs cleanly even on ultra-short requests or when `GEMINI_API_KEY` is unavailable/rate-limited.

## Architecture & Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, `lucide-react`
- **Backend API:** Next.js Route Handlers (`POST /api/analyze`) + `Zod` strict schema validation
- **AI Extraction:** Google Gemini API (`gemini-3.5-flash-lite` with JSON output mode)
- **Grounding & Fallback:** Custom TypeScript substring verifier (`lib/quoteGuard.ts`) + deterministic rule-based analyzer (`lib/fallbackAnalyzer.ts`)
- **Privacy:** Requests are processed statelessly; no database stores private client messages.

## Local Setup

```bash
npm install
cp .env.example .env.local
# Optional: add GEMINI_API_KEY in .env.local (app also works in deterministic fallback mode without it)
npm run dev
```

## Tooling & AI Disclosure

Built during the official CodeCrafters India Round 2 build window using Next.js, React, TypeScript, Tailwind CSS, Zod, Lucide icons, and the Gemini API for structured text extraction.
