import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeRequest } from "@/lib/geminiAnalyzer";

const AnalyzePayloadSchema = z.object({
  requestText: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 3, {
      message: "Please paste at least a short phrase (3+ characters) to review.",
    })
    .refine((s) => s.length <= 12000, {
      message: "Request text is too long (maximum 12,000 characters).",
    }),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = AnalyzePayloadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid project request input.",
        },
        { status: 400 }
      );
    }

    const result = await analyzeRequest(parsed.data.requestText);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to parse request body. Please send valid JSON." },
      { status: 400 }
    );
  }
}
