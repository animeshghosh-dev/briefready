"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileSearch,
  HelpCircle,
  History,
  Loader2,
  MessageSquarePlus,
  Quote,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { SAMPLE_REQUESTS } from "@/lib/samples";
import type {
  BriefReviewResult,
  BriefSummary,
  ChecklistItem,
  ClientQuestion,
  RequirementItem,
  RequirementStatus,
} from "@/lib/schema";
import { computeReadiness } from "@/lib/quoteGuard";
import { SourceHighlighter, type SourceSpan } from "@/components/SourceHighlighter";
import { BriefEditor } from "@/components/BriefEditor";
import { ClientQuestionsPanel } from "@/components/ClientQuestionsPanel";

type ActiveTab = "audit" | "brief" | "questions";
type StatusFilter = "All" | RequirementStatus;

interface SavedReview {
  id: string;
  label: string;
  savedAt: string;
  result: BriefReviewResult;
}

const HISTORY_KEY = "briefready_recent_v1";

export default function HomePage() {
  const [requestText, setRequestText] = useState<string>(SAMPLE_REQUESTS[0].text);
  const [result, setResult] = useState<BriefReviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("audit");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [activeQuote, setActiveQuote] = useState<string | null>(null);
  const [editingRaw, setEditingRaw] = useState(true);
  const [addedQuestionIds, setAddedQuestionIds] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<SavedReview[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedReview[];
        if (Array.isArray(parsed)) setHistory(parsed.slice(0, 5));
      }
    } catch {
      // Ignore malformed localStorage
    }
  }, []);

  const saveToHistory = (review: BriefReviewResult) => {
    const snippet = review.originalRequest.trim().slice(0, 42);
    const label = snippet.length < review.originalRequest.trim().length ? `${snippet}...` : snippet;
    const entry: SavedReview = {
      id: `rev-${Date.now()}`,
      label,
      savedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      result: review,
    };
    setHistory((prev) => {
      const next = [entry, ...prev.filter((p) => p.result.originalRequest !== review.originalRequest)].slice(0, 5);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      // Ignore
    }
  };

  const handleAnalyze = async (textOverride?: string) => {
    const payloadText = (textOverride ?? requestText).trim();
    if (payloadText.length < 3) {
      setError("Please paste a project request (at least 3 characters) to review.");
      return;
    }

    setLoading(true);
    setError(null);
    setActiveQuote(null);
    setAddedQuestionIds(new Set());

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestText: payloadText }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "Failed to analyze request.");
        return;
      }

      const nextResult = data as BriefReviewResult;
      setResult(nextResult);
      setEditingRaw(false);
      setActiveTab("audit");
      setStatusFilter("All");
      saveToHistory(nextResult);
    } catch {
      setError("Network error while analyzing request. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectSample = (sampleText: string) => {
    setRequestText(sampleText);
    setEditingRaw(true);
    setActiveQuote(null);
    setError(null);
  };

  const handleQuoteClick = (quote: string | null) => {
    if (!quote) return;
    setEditingRaw(false);
    setActiveQuote((prev) => (prev === quote ? null : quote));
  };

  const handleStatusChange = (reqId: string, nextStatus: RequirementStatus) => {
    if (!result) return;
    const nextReqs = result.requirements.map((r) =>
      r.id === reqId ? { ...r, status: nextStatus } : r
    );
    const readiness = computeReadiness(nextReqs, result.vagueTerms);
    setResult({
      ...result,
      requirements: nextReqs,
      readinessScore: readiness.score,
      readinessLabel: readiness.label,
    });
  };

  const handlePromoteToQuestion = (item: RequirementItem) => {
    if (!result || addedQuestionIds.has(item.id)) return;
    const newQ: ClientQuestion = {
      id: `q-from-${item.id}-${Date.now()}`,
      priority: item.status === "Missing" ? "High" : "Medium",
      topic: item.title,
      whatsappText: `Could you clarify ${item.title.toLowerCase()}? (${item.detail})`,
      emailText: `Could you please confirm the details around ${item.title.toLowerCase()} so we can finalize the scope?`,
    };
    setResult({
      ...result,
      clientQuestions: [...result.clientQuestions, newQ],
    });
    setAddedQuestionIds((prev) => new Set(prev).add(item.id));
  };

  const updateBrief = (nextBrief: BriefSummary) => {
    if (!result) return;
    setResult({ ...result, brief: nextBrief });
  };

  const updateChecklist = (nextChecklist: ChecklistItem[]) => {
    if (!result) return;
    setResult({ ...result, checklist: nextChecklist });
  };

  const updateQuestions = (nextQuestions: ClientQuestion[]) => {
    if (!result) return;
    setResult({ ...result, clientQuestions: nextQuestions });
  };

  const sourceSpans = useMemo<SourceSpan[]>(() => {
    if (!result) return [];
    const spans: SourceSpan[] = [];
    for (const r of result.requirements) {
      if (r.sourceQuote) {
        spans.push({
          quote: r.sourceQuote,
          kind: r.status === "Confirmed" ? "confirmed" : "unclear",
        });
      }
    }
    for (const v of result.vagueTerms) {
      spans.push({ quote: v.sourceQuote, kind: "unclear" });
    }
    return spans;
  }, [result]);

  const confirmedCount =
    result?.requirements.filter((r) => r.status === "Confirmed").length ?? 0;
  const unclearCount =
    result?.requirements.filter((r) => r.status === "Unclear").length ?? 0;
  const missingCount =
    result?.requirements.filter((r) => r.status === "Missing").length ?? 0;

  const filteredRequirements =
    result?.requirements.filter((r) =>
      statusFilter === "All" ? true : r.status === statusFilter
    ) ?? [];

  const statusBadge = (status: RequirementStatus) => {
    if (status === "Confirmed") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
        </span>
      );
    }
    if (status === "Unclear") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5" /> Unclear
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
        <XCircle className="h-3.5 w-3.5" /> Missing
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <FileSearch className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                BriefReady
              </h1>
              <p className="text-xs text-slate-500">
                Project brief review for freelancers and small teams
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {result && (
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                <span>Clarity:</span>
                <span
                  className={`font-bold ${
                    result.readinessScore >= 70
                      ? "text-emerald-700"
                      : result.readinessScore >= 38
                      ? "text-amber-700"
                      : "text-rose-700"
                  }`}
                >
                  {result.readinessScore}/100 ({result.readinessLabel})
                </span>
              </div>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
              Stateless • Private to your browser
            </span>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* LEFT PANE: Original Request */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                1. Client Request
              </h2>
              {result && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRaw(!editingRaw);
                    setActiveQuote(null);
                  }}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
                >
                  {editingRaw ? "Show Highlighted View" : "Edit Raw Text"}
                </button>
              )}
            </div>

            {/* Sample Prompts */}
            <div className="mb-3">
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Sample requests
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_REQUESTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSample(s.text)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                      requestText === s.text
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Textarea or Highlighted Original Wording */}
            {editingRaw || !result ? (
              <textarea
                rows={8}
                value={requestText}
                onChange={(e) => setRequestText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    handleAnalyze();
                  }
                }}
                placeholder="Paste a client's WhatsApp message, DM, or email here..."
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" /> Confirmed
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-amber-500" /> Unclear / Vague
                    </span>
                  </div>
                  {activeQuote && (
                    <button
                      type="button"
                      onClick={() => setActiveQuote(null)}
                      className="font-medium text-teal-700 hover:underline"
                    >
                      Clear focus
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto pr-1">
                  <SourceHighlighter
                    text={result.originalRequest}
                    activeQuote={activeQuote}
                    spans={sourceSpans}
                    onSelectQuote={(q) => handleQuoteClick(q)}
                  />
                </div>
              </div>
            )}

            {error && (
              <p className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </p>
            )}

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRequestText("");
                    setResult(null);
                    setError(null);
                    setActiveQuote(null);
                    setEditingRaw(true);
                  }}
                  className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                >
                  Clear
                </button>
                <span className="hidden text-[11px] text-slate-400 sm:inline">
                  {requestText.trim().length} chars • Ctrl+Enter
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleAnalyze()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Reviewing...
                  </>
                ) : (
                  <>
                    <FileCheck2 className="h-4 w-4" />
                    Review Request
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Local Session History */}
          {history.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <History className="h-3.5 w-3.5 text-slate-500" />
                  Recent Reviews (stored locally)
                </span>
                <button
                  type="button"
                  onClick={clearHistory}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              </div>
              <div className="space-y-1.5">
                {history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setRequestText(h.result.originalRequest);
                      setResult(h.result);
                      setEditingRaw(false);
                      setActiveQuote(null);
                      setActiveTab("audit");
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-left text-xs hover:border-slate-300 hover:bg-slate-100"
                  >
                    <span className="truncate font-medium text-slate-700">{h.label}</span>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {h.result.readinessScore}/100 • {h.savedAt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* How Quote Guard Works Note */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-800">How BriefReady avoids silent assumptions</p>
            <p className="mt-1">
              Every <b>Confirmed</b> or <b>Unclear</b> point is checked against the pasted text. If a
              statement cannot be matched to a verbatim quote in the request, it is automatically
              downgraded rather than treated as a client agreement.
            </p>
          </div>
        </section>

        {/* RIGHT PANE: Review Output */}
        <section className="lg:col-span-7">
          {!result ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <ClipboardCheck className="h-10 w-10 text-teal-700/70" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Ready to audit a client request
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Paste a messy WhatsApp message or email on the left (or pick one of the samples) and
                click <b>Review Request</b> to separate confirmed facts from vague wording and
                missing decisions.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              {/* Mode / Fallback Notice */}
              {result.notice && (
                <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
                  {result.notice}
                </div>
              )}

              {/* Clarity Summary Strip */}
              <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-semibold text-slate-800">
                      Readiness: {result.readinessScore}/100
                    </span>
                    <span className="text-slate-400">•</span>
                    <span className="text-emerald-700 font-medium">{confirmedCount} Confirmed</span>
                    <span className="text-amber-700 font-medium">{unclearCount} Unclear</span>
                    <span className="text-rose-700 font-medium">{missingCount} Missing</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {result.vagueTerms.length} vague {result.vagueTerms.length === 1 ? "phrase" : "phrases"} flagged
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full transition-all duration-300 ${
                      result.readinessScore >= 70
                        ? "bg-emerald-600"
                        : result.readinessScore >= 38
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${result.readinessScore}%` }}
                  />
                </div>
              </div>

              {/* Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 pt-3">
                <div className="flex gap-1 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setActiveTab("audit")}
                    className={`whitespace-nowrap border-b-2 px-3 pb-2.5 text-sm font-medium transition ${
                      activeTab === "audit"
                        ? "border-teal-700 text-teal-800"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    1. Audit ({result.requirements.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("brief")}
                    className={`whitespace-nowrap border-b-2 px-3 pb-2.5 text-sm font-medium transition ${
                      activeTab === "brief"
                        ? "border-teal-700 text-teal-800"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    2. Editable Brief & Checklist
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("questions")}
                    className={`whitespace-nowrap border-b-2 px-3 pb-2.5 text-sm font-medium transition ${
                      activeTab === "questions"
                        ? "border-teal-700 text-teal-800"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    3. Client Questions ({result.clientQuestions.length})
                  </button>
                </div>
              </div>

              {/* Tab Content */}
              <div className="p-4 sm:p-5">
                {activeTab === "audit" && (
                  <div className="space-y-5">
                    {/* Filter Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { label: `All (${result.requirements.length})`, value: "All" },
                            { label: `Confirmed (${confirmedCount})`, value: "Confirmed" },
                            { label: `Unclear (${unclearCount})`, value: "Unclear" },
                            { label: `Missing (${missingCount})`, value: "Missing" },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.value}
                            type="button"
                            onClick={() => setStatusFilter(f.value)}
                            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                              statusFilter === f.value
                                ? "bg-slate-900 text-white"
                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Requirements Cards */}
                    <div className="space-y-2.5">
                      {filteredRequirements.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {statusBadge(item.status)}
                              <span className="text-xs font-medium text-slate-500">
                                {item.category}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <select
                                aria-label={`Override status for ${item.title}`}
                                value={item.status}
                                onChange={(e) =>
                                  handleStatusChange(item.id, e.target.value as RequirementStatus)
                                }
                                className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-300 focus:outline-none"
                              >
                                <option value="Confirmed">Mark Confirmed</option>
                                <option value="Unclear">Mark Unclear</option>
                                <option value="Missing">Mark Missing</option>
                              </select>
                            </div>
                          </div>

                          <p className="mt-2 text-sm font-semibold text-slate-900">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-sm text-slate-700">{item.detail}</p>

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                            {item.sourceQuote ? (
                              <button
                                type="button"
                                onClick={() => handleQuoteClick(item.sourceQuote)}
                                className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-left text-xs transition ${
                                  activeQuote === item.sourceQuote
                                    ? "border-amber-400 bg-amber-100 text-slate-900"
                                    : "border-slate-200 bg-white text-slate-700 hover:border-teal-600"
                                }`}
                              >
                                <Quote className="h-3 w-3 shrink-0 text-teal-700" />
                                <span className="italic">&ldquo;{item.sourceQuote}&rdquo;</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                No direct quote in client message
                              </span>
                            )}

                            {item.status !== "Confirmed" && (
                              <button
                                type="button"
                                onClick={() => handlePromoteToQuestion(item)}
                                disabled={addedQuestionIds.has(item.id)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 disabled:border-emerald-200 disabled:bg-emerald-50 disabled:text-emerald-700"
                              >
                                <MessageSquarePlus className="h-3 w-3" />
                                {addedQuestionIds.has(item.id)
                                  ? "Added to Questions"
                                  : "Ask client"}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Flagged Vague Terms */}
                    <div className="border-t border-slate-200 pt-4">
                      <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                        <HelpCircle className="h-4 w-4 text-amber-600" />
                        Flagged Vague Wording ({result.vagueTerms.length})
                      </h3>
                      {result.vagueTerms.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No common vague terms flagged in this request.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {result.vagueTerms.map((v) => (
                            <div
                              key={v.id}
                              className="rounded-lg border border-amber-200 bg-amber-50/50 p-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleQuoteClick(v.sourceQuote)}
                                  className="inline-flex items-center gap-1 rounded bg-amber-200/80 px-2 py-0.5 text-xs font-semibold text-amber-950 hover:bg-amber-300"
                                >
                                  &ldquo;{v.sourceQuote}&rdquo;
                                </button>
                                <span className="text-[11px] font-medium text-amber-800">
                                  Click phrase to highlight
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs text-slate-700">
                                <b>Why it&apos;s risky:</b> {v.whyRisky}
                              </p>
                              <p className="mt-1 text-xs text-teal-900">
                                <b>Ask:</b> {v.questionToAsk}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === "brief" && (
                  <BriefEditor
                    brief={result.brief}
                    checklist={result.checklist}
                    onChangeBrief={updateBrief}
                    onChangeChecklist={updateChecklist}
                  />
                )}

                {activeTab === "questions" && (
                  <ClientQuestionsPanel
                    questions={result.clientQuestions}
                    onChangeQuestions={updateQuestions}
                  />
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
