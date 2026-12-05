"use client";

import React, { useState } from "react";
import { Check, Copy, Mail, MessageSquare, Plus, Trash2 } from "lucide-react";
import type { ClientQuestion } from "@/lib/schema";

interface ClientQuestionsPanelProps {
  questions: ClientQuestion[];
  onChangeQuestions: (next: ClientQuestion[]) => void;
}

export function ClientQuestionsPanel({
  questions,
  onChangeQuestions,
}: ClientQuestionsPanelProps) {
  const [tone, setTone] = useState<"whatsapp" | "email">("whatsapp");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(questions.map((q) => q.id))
  );
  const [copied, setCopied] = useState(false);

  // Keep newly loaded questions selected when a new analysis arrives
  React.useEffect(() => {
    setSelectedIds(new Set(questions.map((q) => q.id)));
  }, [questions]);

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const updateQuestionText = (id: string, value: string) => {
    onChangeQuestions(
      questions.map((q) =>
        q.id === id
          ? {
              ...q,
              whatsappText: tone === "whatsapp" ? value : q.whatsappText,
              emailText: tone === "email" ? value : q.emailText,
            }
          : q
      )
    );
  };

  const addCustomQuestion = () => {
    const newId = `q-custom-${Date.now()}`;
    onChangeQuestions([
      ...questions,
      {
        id: newId,
        priority: "Medium",
        topic: "Custom Question",
        whatsappText: "Could you share a bit more detail on this requirement?",
        emailText: "Could you please provide additional clarification on this requirement?",
      },
    ]);
  };

  const removeQuestion = (id: string) => {
    onChangeQuestions(questions.filter((q) => q.id !== id));
  };

  const buildCopyPayload = () => {
    const chosen = questions.filter((q) => selectedIds.has(q.id));
    if (chosen.length === 0) return "";

    if (tone === "whatsapp") {
      const lines = chosen.map((q, idx) => `${idx + 1}. ${q.whatsappText}`);
      return `Thanks for sharing! Before I send over a timeline and quote, could you quickly confirm a few details?\n\n${lines.join(
        "\n"
      )}`;
    }

    const lines = chosen.map((q, idx) => `${idx + 1}. ${q.emailText}`);
    return `Hi,\n\nThank you for reaching out with the project details. To make sure my estimate and timeline are accurate, could you please clarify the following points?\n\n${lines.join(
      "\n"
    )}\n\nOnce confirmed, I will share a clear breakdown and next steps.\n\nBest regards,`;
  };

  const handleCopy = async () => {
    const text = buildCopyPayload();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const priorityBadge = (p: ClientQuestion["priority"]) => {
    if (p === "High") return "bg-rose-100 text-rose-800";
    if (p === "Medium") return "bg-amber-100 text-amber-800";
    return "bg-slate-100 text-slate-700";
  };

  return (
    <div className="space-y-4">
      {/* Tone Preset Toggle + Copy */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
        <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setTone("whatsapp")}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
              tone === "whatsapp"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Concise (WhatsApp)
          </button>
          <button
            type="button"
            onClick={() => setTone("email")}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
              tone === "email"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Formal (Email)
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          disabled={selectedIds.size === 0}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copied Message!" : `Copy ${selectedIds.size} Questions`}
        </button>
      </div>

      {/* Editable Question List */}
      <div className="space-y-2.5">
        {questions.map((q) => {
          const textVal = tone === "whatsapp" ? q.whatsappText : q.emailText;
          const isChecked = selectedIds.has(q.id);
          return (
            <div
              key={q.id}
              className={`rounded-lg border p-3 transition ${
                isChecked
                  ? "border-slate-200 bg-white"
                  : "border-slate-200 bg-slate-50/60 opacity-60"
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleSelect(q.id)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  {q.topic}
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityBadge(
                      q.priority
                    )}`}
                  >
                    {q.priority} Priority
                  </span>
                  <button
                    type="button"
                    onClick={() => removeQuestion(q.id)}
                    aria-label="Remove question"
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={textVal}
                onChange={(e) => updateQuestionText(q.id, e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={addCustomQuestion}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5 text-teal-700" />
          Add custom question
        </button>
        <span className="text-[11px] text-slate-500">
          {selectedIds.size} of {questions.length} selected
        </span>
      </div>

      {/* Live Message Preview */}
      {selectedIds.size > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Ready-to-send {tone === "whatsapp" ? "WhatsApp" : "Email"} preview
          </p>
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
            {buildCopyPayload()}
          </pre>
        </div>
      )}
    </div>
  );
}
