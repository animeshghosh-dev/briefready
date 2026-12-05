import { z } from "zod";

export const RequirementStatusSchema = z.enum(["Confirmed", "Unclear", "Missing"]);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const RequirementCategorySchema = z.enum([
  "Deliverable",
  "Feature",
  "Constraint",
  "Timeline",
  "Responsibility",
  "Scope",
]);
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const RequirementItemSchema = z.object({
  id: z.string(),
  category: RequirementCategorySchema,
  title: z.string().min(1),
  status: RequirementStatusSchema,
  detail: z.string().min(1),
  sourceQuote: z.string().nullable(),
  quoteVerified: z.boolean().default(false),
  downgradedFrom: z.literal("Confirmed").optional(),
});
export type RequirementItem = z.infer<typeof RequirementItemSchema>;

export const VagueTermFlagSchema = z.object({
  id: z.string(),
  term: z.string().min(1),
  sourceQuote: z.string().min(1),
  whyRisky: z.string().min(1),
  questionToAsk: z.string().min(1),
});
export type VagueTermFlag = z.infer<typeof VagueTermFlagSchema>;

export const BriefSummarySchema = z.object({
  projectTitle: z.string().min(1),
  projectGoal: z.string().min(1),
  confirmedDeliverables: z.array(z.string()),
  timeline: z.string().min(1),
  budgetOrConstraints: z.string().min(1),
  contentAndOwnership: z.string().min(1),
  definitionOfDone: z.string().min(1),
});
export type BriefSummary = z.infer<typeof BriefSummarySchema>;

export const ChecklistItemSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  status: z.enum(["Confirmed", "To be confirmed"]),
  checked: z.boolean().default(false),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const ClientQuestionSchema = z.object({
  id: z.string(),
  priority: z.enum(["High", "Medium", "Low"]),
  topic: z.string().min(1),
  whatsappText: z.string().min(1),
  emailText: z.string().min(1),
});
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;

export const BriefReviewResultSchema = z.object({
  originalRequest: z.string(),
  readinessScore: z.number().min(0).max(100),
  readinessLabel: z.enum(["Low Clarity", "Needs Clarification", "Ready to Quote"]),
  analysisMode: z.enum(["gemini", "fallback"]),
  notice: z.string().optional(),
  requirements: z.array(RequirementItemSchema),
  vagueTerms: z.array(VagueTermFlagSchema),
  brief: BriefSummarySchema,
  checklist: z.array(ChecklistItemSchema),
  clientQuestions: z.array(ClientQuestionSchema),
});
export type BriefReviewResult = z.infer<typeof BriefReviewResultSchema>;

/** Shape requested from Gemini before deterministic quote verification */
export const RawLLMOutputSchema = z.object({
  requirements: z.array(
    z.object({
      category: RequirementCategorySchema,
      title: z.string(),
      status: RequirementStatusSchema,
      detail: z.string(),
      sourceQuote: z.string().nullable(),
    })
  ),
  vagueTerms: z.array(
    z.object({
      term: z.string(),
      sourceQuote: z.string(),
      whyRisky: z.string(),
      questionToAsk: z.string(),
    })
  ),
  brief: BriefSummarySchema,
  checklist: z.array(
    z.object({
      text: z.string(),
      status: z.enum(["Confirmed", "To be confirmed"]),
    })
  ),
  clientQuestions: z.array(
    z.object({
      priority: z.enum(["High", "Medium", "Low"]),
      topic: z.string(),
      whatsappText: z.string(),
      emailText: z.string(),
    })
  ),
});
export type RawLLMOutput = z.infer<typeof RawLLMOutputSchema>;
