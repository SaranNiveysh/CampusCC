"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Info,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageContainer,
  PageHeader,
  SectionHeader,
  StatusBadge,
} from "@/components/design-system";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_AI_PREFERENCES,
  aiQueryResponseSchema,
  type AiOptInPreferences,
  type AiQueryResponse,
} from "@/lib/assistant/types";
import {
  appendAiMessage,
  getAiMessages,
  getAiPreferences,
  saveAiPreferences,
} from "@/lib/repositories/assistant/repository";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const SCOPE_OPTIONS: ReadonlyArray<{
  key: keyof AiOptInPreferences;
  label: string;
  description: string;
}> = [
  {
    key: "shareAttendance",
    label: "Share Attendance & OD",
    description: "Course percentages, risk levels, and OD counts.",
  },
  {
    key: "shareMarksAndGpa",
    label: "Share Marks & GPA",
    description: "Evaluated assessment totals and semester GPA.",
  },
  {
    key: "shareDeadlines",
    label: "Share Assignments & Deadlines",
    description: "Open assignment titles, due dates, and priorities.",
  },
  {
    key: "shareTimetableAndStudy",
    label: "Share Timetable & Study Time",
    description: "Weekly class hours and logged study minutes.",
  },
];

export function AssistantWorkspace({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [prompt, setPrompt] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const [providerBanner, setProviderBanner] = React.useState<string | null>(
    null
  );
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const prefsQuery = useQuery({
    queryKey: ["ai-preferences", userId],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase not configured.");
      return getAiPreferences(supabase, userId);
    },
    enabled: Boolean(userId),
  });

  const messagesQuery = useQuery({
    queryKey: ["ai-messages", userId],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase not configured.");
      return getAiMessages(supabase, userId);
    },
    enabled: Boolean(userId),
  });

  if (prefsQuery.isLoading || messagesQuery.isLoading) {
    return (
      <PageContainer>
        <LoadingSkeleton variant="page" count={3} />
      </PageContainer>
    );
  }

  if (prefsQuery.error || messagesQuery.error) {
    return (
      <PageContainer>
        <ErrorState
          title="Unable to load AI Assistant"
          message={
            prefsQuery.error instanceof Error
              ? prefsQuery.error.message
              : messagesQuery.error instanceof Error
                ? messagesQuery.error.message
                : "Failed to load assistant workspace."
          }
          onRetry={() => {
            void prefsQuery.refetch();
            void messagesQuery.refetch();
          }}
        />
      </PageContainer>
    );
  }

  const prefs = prefsQuery.data ?? DEFAULT_AI_PREFERENCES;
  const messages = messagesQuery.data ?? [];

  async function handleToggleScope(key: keyof AiOptInPreferences) {
    setErrorMsg(null);
    const previous = prefs;
    const next: AiOptInPreferences = { ...prefs, [key]: !prefs[key] };
    queryClient.setQueryData(["ai-preferences", userId], next);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase unavailable.");
      await saveAiPreferences(supabase, next);
      await queryClient.invalidateQueries({
        queryKey: ["ai-preferences", userId],
      });
    } catch (err) {
      queryClient.setQueryData(["ai-preferences", userId], previous);
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update opt-in setting."
      );
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) return;

    setErrorMsg(null);
    setIsSending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase unavailable.");

      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          optIn: prefs,
          mode: "local_advisory",
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Assistant request failed.");
      }

      const parsed: AiQueryResponse = aiQueryResponseSchema.parse(json);
      if (parsed.providerUnavailableReason) {
        setProviderBanner(parsed.providerUnavailableReason);
      }

      await appendAiMessage(supabase, {
        role: "user",
        content: trimmed,
        mode: parsed.mode,
        citations: [],
        sharedScopes: parsed.sharedScopes,
      });

      await appendAiMessage(supabase, {
        role: "assistant",
        content: parsed.answer,
        mode: parsed.mode,
        citations: parsed.citations,
        sharedScopes: parsed.sharedScopes,
      });

      setPrompt("");
      await queryClient.invalidateQueries({
        queryKey: ["ai-messages", userId],
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to send message."
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="AI Academic Assistant"
        description="Privacy-first academic assistant with explicit per-category opt-in and source citations."
        actions={<StatusBadge variant="info" label="Local Advisory Mode" />}
      />

      {providerBanner && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>{providerBanner}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMsg}
        </div>
      )}

      {/* Explicit Opt-In Controls */}
      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeader
            title="Explicit Context Opt-In"
            description="All sharing toggles default to OFF. VTOP credentials, tokens, emails, and IDs are never shared."
          />
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5 text-primary" />
            Opt-in enforced server-side
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {SCOPE_OPTIONS.map((item) => {
            const enabled = prefs[item.key];
            return (
              <label
                key={item.key}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                  enabled
                    ? "border-primary/50 bg-primary/5"
                    : "border-border bg-background"
                }`}
              >
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => void handleToggleScope(item.key)}
                  className="mt-0.5 h-4 w-4 rounded border-border"
                />
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Conversation History */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <SectionHeader
          title="Assistant Conversation"
          description="Responses include exact source citations for every shared academic record."
        />

        {messages.length === 0 ? (
          <EmptyState
            icon={<Bot className="size-5" aria-hidden="true" />}
            title="Ask about your academic status"
            description="Try asking: 'What should I focus on next?' or 'Summarize my attendance and deadlines.'"
          />
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl border p-4 ${
                  msg.role === "user"
                    ? "border-primary/30 bg-primary/5"
                    : "border-border bg-muted/20"
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-foreground">
                    {msg.role === "user" ? "You" : "CampusCC Assistant"}
                  </span>
                  {msg.role === "assistant" && (
                    <StatusBadge
                      variant="info"
                      label={
                        msg.mode === "local_advisory"
                          ? "Local Advisory"
                          : "AI Provider"
                      }
                    />
                  )}
                </div>
                <p className="whitespace-pre-line text-sm text-foreground">
                  {msg.content}
                </p>

                {msg.citations.length > 0 && (
                  <div className="mt-3 border-t border-border pt-2.5">
                    <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      Data Sources Cited
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.citations.map((cit, idx) => (
                        <span
                          key={`${cit.source}-${idx}`}
                          className="rounded-md border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground"
                        >
                          <strong className="text-foreground">
                            {cit.label}:
                          </strong>{" "}
                          {cit.detail}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAsk} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about attendance risk, upcoming deadlines, or what to focus on next…"
            aria-label="Ask CampusCC Assistant"
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button type="submit" disabled={isSending || prompt.trim().length === 0}>
            <Sparkles className="mr-1.5 h-4 w-4" />
            {isSending ? "Analyzing…" : "Ask Assistant"}
            <Send className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </form>
      </section>
    </PageContainer>
  );
}
