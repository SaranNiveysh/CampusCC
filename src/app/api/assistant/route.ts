import { NextResponse } from "next/server";
import { buildSanitizedAiContext } from "@/lib/assistant/context-builder";
import { generateLocalAdvisoryReply } from "@/lib/assistant/local-advisory";
import {
  aiQueryRequestSchema,
  aiQueryResponseSchema,
} from "@/lib/assistant/types";
import { getAcademicWorkspace } from "@/lib/repositories/academics/repository";
import { getProductivityWorkspace } from "@/lib/repositories/productivity/repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(userId: string, nowMs = Date.now()): boolean {
  const recent = (rateBuckets.get(userId) ?? []).filter(
    (ts) => nowMs - ts < RATE_WINDOW_MS
  );
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(userId, recent);
    return true;
  }
  recent.push(nowMs);
  rateBuckets.set(userId, recent);
  return false;
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase is not configured on this server." },
        { status: 503 }
      );
    }

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    if (isRateLimited(user.id)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait a minute before asking again." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = aiQueryRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload." },
        { status: 400 }
      );
    }

    const [academic, productivity] = await Promise.all([
      getAcademicWorkspace(supabase, user.id),
      getProductivityWorkspace(supabase, user.id),
    ]);

    const context = buildSanitizedAiContext(
      parsed.data.optIn,
      academic,
      productivity
    );

    const providerConfigured = Boolean(
      process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY
    );

    if (parsed.data.mode === "provider" && !providerConfigured) {
      const fallbackAnswer = generateLocalAdvisoryReply(
        parsed.data.prompt,
        context
      );
      const response = aiQueryResponseSchema.parse({
        answer: fallbackAnswer,
        mode: "local_advisory",
        providerConfigured: false,
        providerUnavailableReason:
          "No server-side AI provider key (GEMINI_API_KEY or OPENAI_API_KEY) is configured. Responding with Local Advisory Mode using only your opted-in data.",
        sharedScopes: context.sharedScopes,
        citations: context.citations,
      });
      return NextResponse.json(response, { status: 200 });
    }

    // Default / local_advisory mode (never incurs external paid API usage silently)
    const answer = generateLocalAdvisoryReply(parsed.data.prompt, context);
    const response = aiQueryResponseSchema.parse({
      answer,
      mode: "local_advisory",
      providerConfigured,
      providerUnavailableReason: providerConfigured
        ? null
        : "External AI provider is not configured; using Local Advisory Mode.",
      sharedScopes: context.sharedScopes,
      citations: context.citations,
    });

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to process assistant request." },
      { status: 500 }
    );
  }
}
