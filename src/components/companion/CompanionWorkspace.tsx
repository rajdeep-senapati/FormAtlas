"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { FormAtlasLogo } from "@/components/ui/FormAtlasLogo";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_COMPANION_API_URL ?? "http://localhost:8000";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  meta?: string;
  isError?: boolean;
}

interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

const STARTER_QUESTIONS = [
  "Explain my current workout plan",
  "Break down my daily meal plan & budget",
  "What does my recorded progress show?",
  "Give me a quick 25-min version of today's workout",
];

export function CompanionWorkspace() {
  const { isConfigured: isSupabasePublicConfigured } = getSupabasePublicEnv();

  const [accessToken, setAccessToken] = useState<string>("");
  const [userName, setUserName] = useState<string>("You");
  const [sessionChecked, setSessionChecked] = useState<boolean>(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [remainingQuota, setRemainingQuota] = useState<number | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const nextIdRef = useRef<number>(1);

  useEffect(() => {
    if (!mobileHistoryOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileHistoryOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileHistoryOpen]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const loadConversations = useCallback(async (token: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/companion/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      setConversations((await res.json()) as ConversationSummary[]);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      queueMicrotask(() => setSessionChecked(true));
      return;
    }

    const extractName = (user: { email?: string; user_metadata?: Record<string, unknown> } | null) => {
      if (!user) return "You";
      const meta =
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim()
          : "";
      return meta || user.email?.split("@")[0] || "You";
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      const token = session?.access_token ?? "";
      setAccessToken(token);
      setUserName(extractName(session?.user ?? null));
      setSessionChecked(true);
      if (token) void loadConversations(token);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const token = session?.access_token ?? "";
      setAccessToken(token);
      setUserName(extractName(session?.user ?? null));
      if (token) {
        void loadConversations(token);
      } else {
        setConversations([]);
        setActiveConversationId(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadConversations]);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/health`)
      .then((res) => res.ok)
      .then((ok) => {
        if (!cancelled) setBackendOnline(ok);
      })
      .catch(() => {
        if (!cancelled) setBackendOnline(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const getFreshToken = async (): Promise<string | null> => {
    const supabase = createClient();
    if (!supabase) return null;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setMobileHistoryOpen(false);
  };

  const handleDeleteConversation = async (conversationId: string) => {
    const token = await getFreshToken();
    if (!token) return;
    const res = await fetch(
      `${API_BASE_URL}/api/v1/companion/conversations/${conversationId}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
    );
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setMessages([]);
      }
    }
  };

  const selectConversation = async (conversationId: string) => {
    const token = await getFreshToken();
    if (!token) return;
    setActiveConversationId(conversationId);
    setMobileHistoryOpen(false);
    setIsLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/companion/conversations/${conversationId}/messages`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        id: string;
        role: "user" | "assistant";
        content: string;
      }[];
      setMessages(data.map((m) => ({ id: m.id, role: m.role, content: m.content })));
    } catch {
      setMessages([
        {
          id: `err-${nextIdRef.current++}`,
          role: "assistant",
          content: "Could not load conversation history. Please try again.",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const token = await getFreshToken();
    if (!token) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${nextIdRef.current++}`,
          role: "assistant",
          content: "Please sign in to FormAtlas to chat with your AI Coach.",
          isError: true,
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      { id: `u-${nextIdRef.current++}`, role: "user", content: trimmed },
    ]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/companion/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversation_id: activeConversationId,
          message: trimmed,
        }),
      });
      const data = (await res.json()) as {
        conversation_id?: string;
        assistant_message?: { id: string; content: string };
        model?: string;
        blocked_by_permission?: boolean;
        remaining_quota?: number;
        detail?: string;
      };

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${nextIdRef.current++}`,
            role: "assistant",
            content: data.detail ?? `Unable to respond (${res.status}).`,
            isError: true,
          },
        ]);
        return;
      }

      if (data.conversation_id && !activeConversationId) {
        setActiveConversationId(data.conversation_id);
        void loadConversations(token);
      }
      if (typeof data.remaining_quota === "number") {
        setRemainingQuota(data.remaining_quota);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: data.assistant_message?.id ?? `a-${nextIdRef.current++}`,
          role: "assistant",
          content: data.assistant_message?.content ?? "No response received.",
          meta: data.blocked_by_permission
            ? "Read-Only Guard"
            : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${nextIdRef.current++}`,
          role: "assistant",
          content: "Cannot reach the AI Coach server right now. Check that FastAPI is running.",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const userInitials = userName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {/* Mobile Slide-Over Chat History Drawer (rendered outside transformed/blurred container so fixed positioning covers the full viewport) */}
      {mobileHistoryOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Chat history"
        >
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setMobileHistoryOpen(false)}
          />
          <aside className="relative z-10 w-[82vw] max-w-[300px] h-full flex flex-col border-r border-white/15 bg-[#0b1024]/95 backdrop-blur-2xl p-4 gap-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <span className="text-xs font-mono uppercase tracking-wider text-sky-300">
                Chat History
              </span>
              <button
                type="button"
                aria-label="Close chat history"
                onClick={() => setMobileHistoryOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] border border-white/15 text-sm text-white hover:bg-white/[0.14] cursor-pointer"
              >
                ×
              </button>
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              className="glass-optical-pill glass-sheen min-h-[44px] w-full rounded-2xl px-3.5 text-xs font-semibold text-white flex items-center justify-between cursor-pointer"
            >
              <span>New Chat</span>
              <span className="text-base leading-none">+</span>
            </button>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
              {!accessToken ? (
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 text-xs text-text-secondary space-y-2.5">
                  <p>Sign in to view and save your past AI Coach chats.</p>
                  <Link
                    href="/login?next=/companion"
                    onClick={() => setMobileHistoryOpen(false)}
                    className="bento-cta-pill inline-flex min-h-[38px] items-center justify-center rounded-full px-4 text-xs font-semibold text-white w-full"
                  >
                    Sign In
                  </Link>
                </div>
              ) : conversations.length === 0 ? (
                <p className="px-2 py-3 text-xs text-text-muted">
                  No saved chats yet. Start a conversation!
                </p>
              ) : (
                conversations.map((c) => {
                  const isActive = activeConversationId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 transition-colors min-h-[44px] ${
                        isActive
                          ? "bg-white/[0.15] text-white border border-white/20"
                          : "text-text-secondary hover:text-white hover:bg-white/[0.07]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void selectConversation(c.id)}
                        className="flex-1 text-left text-xs truncate cursor-pointer min-w-0 py-1"
                      >
                        {c.title}
                      </button>
                      <button
                        type="button"
                        aria-label="Delete conversation"
                        onClick={() => void handleDeleteConversation(c.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-xs text-text-muted hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer shrink-0"
                      >
                        ×
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] px-1">
              <span className="inline-flex items-center gap-1.5 text-text-secondary">
                <span
                  className={`h-2 w-2 rounded-full ${
                    backendOnline === true
                      ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                      : backendOnline === false
                        ? "bg-rose-400"
                        : "bg-slate-400"
                  }`}
                />
                {backendOnline === true
                  ? "Coach Online"
                  : backendOnline === false
                    ? "Server Offline"
                    : "Connecting..."}
              </span>
              {remainingQuota !== null && (
                <span className="font-mono text-text-muted tabular-nums">
                  {remainingQuota} left
                </span>
              )}
            </div>
          </aside>
        </div>
      )}

      <div className="bento-obsidian rounded-[28px] overflow-hidden grid lg:grid-cols-[260px_1fr] h-[calc(100dvh-11rem)] sm:h-[calc(100dvh-9.5rem)] lg:h-[calc(100vh-8rem)] min-h-[420px] lg:min-h-[560px] max-h-[820px] relative">
      {/* Left Conversations Rail (Desktop) */}
      <aside className="hidden lg:flex flex-col border-r border-white/10 bg-black/25 p-3.5 gap-3 min-h-0">
        <button
          type="button"
          onClick={handleNewChat}
          className="glass-optical-pill glass-sheen min-h-[42px] w-full rounded-2xl px-3.5 text-xs font-semibold text-white flex items-center justify-between cursor-pointer"
        >
          <span>New Chat</span>
          <span className="text-base leading-none">+</span>
        </button>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-1">
          <p className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-text-muted">
            History
          </p>
          {conversations.length === 0 ? (
            <p className="px-2 text-xs text-text-muted">
              No saved chats yet.
            </p>
          ) : (
            conversations.map((c) => {
              const isActive = activeConversationId === c.id;
              return (
                <div
                  key={c.id}
                  className={`flex items-center gap-1 rounded-xl px-2 py-1.5 transition-colors ${
                    isActive
                      ? "bg-white/[0.14] text-white border border-white/15"
                      : "text-text-secondary hover:text-white hover:bg-white/[0.06]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void selectConversation(c.id)}
                    className="flex-1 text-left text-xs truncate cursor-pointer min-w-0"
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete conversation"
                    onClick={() => void handleDeleteConversation(c.id)}
                    className="text-[11px] text-text-muted hover:text-rose-300 px-1 cursor-pointer shrink-0"
                  >
                    ×
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] px-1">
          <span className="inline-flex items-center gap-1.5 text-text-secondary">
            <span
              className={`h-2 w-2 rounded-full ${
                backendOnline === true
                  ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  : backendOnline === false
                    ? "bg-rose-400"
                    : "bg-slate-400"
              }`}
            />
            {backendOnline === true
              ? "Coach Online"
              : backendOnline === false
                ? "Server Offline"
                : "Connecting..."}
          </span>
          {remainingQuota !== null && (
            <span className="font-mono text-text-muted tabular-nums">
              {remainingQuota} left
            </span>
          )}
        </div>
      </aside>

      {/* Main Chat Stage */}
      <div className="flex flex-col min-w-0 min-h-0">
        {/* Compact Chat Header */}
        <header className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-3 sm:px-6 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              aria-label="Open chat history"
              aria-expanded={mobileHistoryOpen}
              onClick={() => setMobileHistoryOpen(true)}
              className="lg:hidden relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl glass-optical-pill text-white hover:bg-white/[0.14] cursor-pointer"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
              {conversations.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-sky-500 px-1 text-[9px] font-mono font-semibold text-white">
                  {conversations.length > 9 ? "9+" : conversations.length}
                </span>
              )}
            </button>
            <FormAtlasLogo size={30} />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-white truncate">
                AI Fitness Coach
              </h1>
              <p className="text-[11px] text-text-secondary truncate">
                Grounded in your saved plans · Read-only
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleNewChat}
            className="lg:hidden min-h-[36px] rounded-full glass-optical-pill px-3.5 text-xs font-semibold text-white cursor-pointer shrink-0 whitespace-nowrap"
          >
            + New
          </button>
        </header>

        {/* Scrollable Message Stream (no nested backdrop-filter for smooth 60fps scroll) */}
        <div
          ref={feedRef}
          aria-live="polite"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 space-y-4"
        >
          {sessionChecked && !isSupabasePublicConfigured && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100">
              Add Supabase keys in <span className="font-mono">.env.local</span> to enable the AI Coach.
            </div>
          )}

          {sessionChecked && isSupabasePublicConfigured && !accessToken && (
            <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-5 text-center space-y-3 my-8 max-w-md mx-auto">
              <p className="text-sm font-medium text-white">
                Sign in to chat with your AI Fitness Coach
              </p>
              <Link
                href="/login?next=/companion"
                className="bento-cta-pill inline-flex min-h-[42px] items-center rounded-full px-6 text-xs font-semibold text-white"
              >
                Sign In
              </Link>
            </div>
          )}

          {messages.length === 0 && accessToken && (
            <div className="flex flex-col items-center justify-center text-center py-10 sm:py-16 space-y-5 max-w-lg mx-auto">
              <div className="liquid-float">
                <FormAtlasLogo size={54} />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg sm:text-xl font-semibold text-white">
                  How can I help today, {userName}?
                </h2>
                <p className="text-xs sm:text-sm text-text-secondary">
                  Ask about any exercise, meal swap, budget detail, or recovery
                  adjustment.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 w-full">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendMessage(q)}
                    className="rounded-2xl border border-white/12 bg-white/[0.06] hover:bg-white/[0.12] px-4 py-3 text-left text-xs font-medium text-slate-100 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="flex items-end justify-end gap-2.5">
                <div className="max-w-[78%] rounded-2xl rounded-br-sm bg-sky-500/25 border border-sky-400/40 px-4 py-2.5 text-xs sm:text-sm text-white leading-relaxed">
                  {msg.content}
                </div>
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500/30 border border-sky-300/40 text-[10px] font-semibold text-white">
                  {userInitials}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex items-start gap-2.5">
                <FormAtlasLogo size={28} className="mt-0.5" />
                <div
                  className={`max-w-[82%] rounded-2xl rounded-tl-sm px-4 py-3 text-xs sm:text-sm space-y-1.5 border leading-relaxed ${
                    msg.isError
                      ? "bg-rose-500/15 border-rose-400/40 text-rose-100"
                      : "bg-white/[0.07] border-white/12 text-slate-100"
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.content}</p>
                  {msg.meta && (
                    <span className="inline-block rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-mono text-text-secondary">
                      {msg.meta}
                    </span>
                  )}
                </div>
              </div>
            )
          )}

          {isLoading && (
            <div className="flex items-start gap-2.5">
              <FormAtlasLogo size={28} className="mt-0.5" />
              <div className="rounded-2xl rounded-tl-sm bg-white/[0.07] border border-white/12 px-4 py-3 text-xs font-mono text-sky-300">
                Coach is thinking...
              </div>
            </div>
          )}
          <div ref={feedEndRef} />
        </div>

        {/* Modern Pill Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-white/10 bg-black/25 px-3.5 py-3 sm:px-5 sm:py-3.5 shrink-0"
        >
          <div className="flex items-center gap-2 rounded-full bg-white/[0.08] border border-white/20 px-2 py-1.5 focus-within:border-sky-400/65 transition-colors">
            <label htmlFor="companion-page-input" className="sr-only">
              Message AI Fitness Coach
            </label>
            <input
              id="companion-page-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!accessToken}
              placeholder={
                accessToken
                  ? "Message AI Fitness Coach..."
                  : "Sign in to start chatting..."
              }
              className="min-h-[38px] flex-1 bg-transparent px-3 text-xs sm:text-sm text-white placeholder:text-text-muted focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim() || !accessToken}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bento-sky text-white cursor-pointer disabled:opacity-40 transition-opacity"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 19V5" />
                <path d="M5 12l7-7 7 7" />
              </svg>
            </button>
          </div>
        </form>
      </div>
      </div>
    </>
  );
}
