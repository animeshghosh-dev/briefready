"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Plus, Trash2 } from "lucide-react";
import type { BriefSummary, ChecklistItem } from "@/lib/schema";

interface BriefEditorProps {
  brief: BriefSummary;
  checklist: ChecklistItem[];
  onChangeBrief: (next: BriefSummary) => void;
  onChangeChecklist: (next: ChecklistItem[]) => void;
}

function isTbc(val: string): boolean {
  return val.trim().toLowerCase().startsWith("to be confirmed");
}

export function BriefEditor({
  brief,
  checklist,
  onChangeBrief,
  onChangeChecklist,
}: BriefEditorProps) {
  const [copiedType, setCopiedType] = useState<"markdown" | "plain" | null>(null);

  const updateField = (key: keyof BriefSummary, value: string) => {
    onChangeBrief({ ...brief, [key]: value });
  };

  const updateDeliverable = (index: number, value: string) => {
    const next = [...brief.confirmedDeliverables];
    next[index] = value;
    onChangeBrief({ ...brief, confirmedDeliverables: next });
  };

  const addDeliverable = () => {
    onChangeBrief({
      ...brief,
      confirmedDeliverables: [...brief.confirmedDeliverables, ""],
    });
  };

  const removeDeliverable = (index: number) => {
    onChangeBrief({
      ...brief,
      confirmedDeliverables: brief.confirmedDeliverables.filter((_, i) => i !== index),
    });
  };

  const toggleChecklist = (id: string) => {
    onChangeChecklist(
      checklist.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const updateChecklistText = (id: string, text: string) => {
    onChangeChecklist(
      checklist.map((item) => (item.id === id ? { ...item, text } : item))
    );
  };

  const addChecklistItem = () => {
    onChangeChecklist([
      ...checklist,
      {
        id: `chk-${Date.now()}`,
        text: "New deliverable or decision",
        status: "To be confirmed",
        checked: false,
      },
    ]);
  };

  const toggleChecklistStatus = (id: string) => {
    onChangeChecklist(
      checklist.map((item) =>
        item.id === id
          ? {
              ...item,
              status: item.status === "Confirmed" ? "To be confirmed" : "Confirmed",
              checked: item.status !== "Confirmed",
            }
          : item
      )
    );
  };

  const removeChecklistItem = (id: string) => {
    onChangeChecklist(checklist.filter((item) => item.id !== id));
  };

  const formatBrief = (markdown: boolean): string => {
    const h = (title: string) => (markdown ? `## ${title}` : `${title.toUpperCase()}`);
    const deliverables =
      brief.confirmedDeliverables.filter((d) => d.trim()).length > 0
        ? brief.confirmedDeliverables
            .filter((d) => d.trim())
            .map((d) => `- ${d}`)
            .join("\n")
        : "- To be confirmed";

    const checklistLines = checklist
      .map(
        (c) =>
          `- [${c.checked ? "x" : " "}] ${c.text} (${c.status})`
      )
      .join("\n");

    return [
      markdown ? `# ${brief.projectTitle}` : brief.projectTitle,
      "",
      h("Project Goal"),
      brief.projectGoal,
      "",
      h("Confirmed Deliverables"),
      deliverables,
      "",
      h("Timeline"),
      brief.timeline,
      "",
      h("Budget & Constraints"),
      brief.budgetOrConstraints,
      "",
      h("Content & Ownership"),
      brief.contentAndOwnership,
      "",
      h("Definition of Done"),
      brief.definitionOfDone,
      "",
      h("Deliverables & Clarification Checklist"),
      checklistLines,
    ].join("\n");
  };

  const handleCopy = async (mode: "markdown" | "plain") => {
    await navigator.clipboard.writeText(formatBrief(mode === "markdown"));
    setCopiedType(mode);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleDownloadMd = () => {
    const content = formatBrief(true);
    const slug = brief.projectTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "project-brief";
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tbcCount =
    [
      brief.projectGoal,
      brief.timeline,
      brief.budgetOrConstraints,
      brief.contentAndOwnership,
      brief.definitionOfDone,
    ].filter(isTbc).length +
    checklist.filter((c) => c.status === "To be confirmed").length;

  const fields: Array<{
    key: keyof Omit<BriefSummary, "confirmedDeliverables">;
    label: string;
    multiline?: boolean;
  }> = [
    { key: "projectTitle", label: "Project Title" },
    { key: "projectGoal", label: "Project Goal", multiline: true },
    { key: "timeline", label: "Timeline & Deadline" },
    { key: "budgetOrConstraints", label: "Budget & Constraints" },
    { key: "contentAndOwnership", label: "Content & Asset Ownership", multiline: true },
    { key: "definitionOfDone", label: "Definition of Done" },
  ];

  return (
    <div className="space-y-5">
      {/* Copy Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
        <p className="text-xs text-slate-600">
          Edit any field inline.{" "}
          {tbcCount > 0 ? (
            <span className="font-semibold text-amber-800">
              {tbcCount} {tbcCount === 1 ? "item" : "items"} still To be confirmed.
            </span>
          ) : (
            <span className="font-semibold text-emerald-700">
              All brief fields confirmed.
            </span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("plain")}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {copiedType === "plain" ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedType === "plain" ? "Copied!" : "Copy Text"}
          </button>
          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            Save .md
          </button>
          <button
            type="button"
            onClick={() => handleCopy("markdown")}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
          >
            {copiedType === "markdown" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedType === "markdown" ? "Copied MD!" : "Copy Markdown"}
          </button>
        </div>
      </div>

      {/* Editable Brief Fields */}
      <div className="space-y-3">
        {fields.map(({ key, label, multiline }) => {
          const val = brief[key];
          const tbc = isTbc(val);
          return (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {label}
                </label>
                {tbc && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                    To be confirmed
                  </span>
                )}
              </div>
              {multiline ? (
                <textarea
                  rows={2}
                  value={val}
                  onChange={(e) => updateField(key, e.target.value)}
                  className={`w-full rounded-md border px-3 py-2 text-sm focus:border-teal-600 focus:outline-none ${
                    tbc
                      ? "border-amber-200 bg-amber-50/50 text-amber-950"
                      : "border-slate-200 bg-white text-slate-900"
                  }`}
                />
              ) : (
                <input
                  type="text"
                  value={val}
                  onChange={(e) => updateField(key, e.target.value)}
                  className={`w-full rounded-md border px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none ${
                    tbc
                      ? "border-amber-200 bg-amber-50/50 text-amber-950"
                      : "border-slate-200 bg-white text-slate-900"
                  }`}
                />
              )}
            </div>
          );
        })}

        {/* Confirmed Deliverables List */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Confirmed Deliverables
            </label>
            <button
              type="button"
              onClick={addDeliverable}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              <Plus className="h-3.5 w-3.5" /> Add deliverable
            </button>
          </div>
          {brief.confirmedDeliverables.length === 0 ? (
            <p className="rounded-md border border-dashed border-amber-300 bg-amber-50/40 px-3 py-2 text-xs text-amber-800">
              No deliverables were explicitly confirmed yet — marked as To be confirmed.
            </p>
          ) : (
            <div className="space-y-1.5">
              {brief.confirmedDeliverables.map((deliv, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={deliv}
                    onChange={(e) => updateDeliverable(i, e.target.value)}
                    placeholder="Confirmed deliverable..."
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeDeliverable(i)}
                    aria-label="Remove deliverable"
                    className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Deliverables & Clarification Checklist */}
      <div className="border-t border-slate-200 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Deliverables & Decision Checklist
          </h3>
          <button
            type="button"
            onClick={addChecklistItem}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add item
          </button>
        </div>
        <div className="space-y-2">
          {checklist.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => toggleChecklist(item.id)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <input
                type="text"
                value={item.text}
                onChange={(e) => updateChecklistText(item.id, e.target.value)}
                className={`flex-1 bg-transparent text-sm focus:outline-none ${
                  item.checked ? "text-slate-700" : "text-slate-900"
                }`}
              />
              <button
                type="button"
                onClick={() => toggleChecklistStatus(item.id)}
                title="Click to toggle Confirmed / To be confirmed"
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  item.status === "Confirmed"
                    ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                    : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                }`}
              >
                {item.status}
              </button>
              <button
                type="button"
                onClick={() => removeChecklistItem(item.id)}
                aria-label="Remove checklist item"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
