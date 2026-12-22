'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertIcon, ChatIcon, SendIcon } from '@/components/ui/Icons';
import { EmptyState, GuestPrompt, LoadingState } from '@/components/ui/StateBanner';
import { useAuth } from '@/context/AuthContext';
import { formatTimeShort } from '@/lib/cricket';
import type { ChatMessage } from '@/types/match';
import type { ChatSendAck } from '@/types/socket';

interface ChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
  isLoading: boolean;
  historyError: string | null;
  chatError: string | null;
  onClearChatError: () => void;
  onSendMessage: (message: string, clientMessageId: string) => Promise<ChatSendAck>;
}

function generateClientMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ChatPanel({
  matchId,
  messages,
  isLoading,
  historyError,
  chatError,
  onClearChatError,
  onSendMessage,
}: ChatPanelProps) {
  const { user, isAuthenticated } = useAuth();
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<'moderation' | 'rate' | 'other'>('other');
  const [cooldownSec, setCooldownSec] = useState(0);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  // Tick down rate-limit countdown every second
  useEffect(() => {
    if (cooldownSec <= 0) {
      return;
    }
    const timer = setTimeout(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldownSec]);

  const activeError = localError || chatError;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAuthenticated || isSending || cooldownSec > 0) {
      return;
    }

    setLocalError(null);
    setErrorKind('other');
    onClearChatError();

    const trimmed = draft.trim();
    if (!trimmed) {
      setLocalError('Please enter a message before sending.');
      return;
    }

    if (trimmed.length > 500) {
      setLocalError('Message must not exceed 500 characters.');
      return;
    }

    setIsSending(true);
    try {
      const ack = await onSendMessage(trimmed, generateClientMessageId());
      if (ack.ok) {
        setDraft('');
      } else if (ack.code === 'MODERATION_REJECTED' || ack.statusCode === 422) {
        setErrorKind('moderation');
        setLocalError(
          `Message blocked by moderation${ack.error ? `: ${ack.error}` : '.'}`
        );
      } else if (ack.code === 'RATE_LIMITED' || ack.statusCode === 429) {
        const seconds = ack.retryAfterMs ? Math.max(1, Math.ceil(ack.retryAfterMs / 1000)) : 5;
        setCooldownSec(seconds);
        setErrorKind('rate');
        setLocalError(`Rate limit reached (max 5 messages / 10s). Wait ${seconds}s.`);
      } else {
        setErrorKind('other');
        setLocalError(ack.error || 'Message could not be sent.');
      }
    } catch (err: unknown) {
      setErrorKind('other');
      setLocalError(
        err instanceof Error ? err.message : 'Unable to send chat message.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Scrollable Messages */}
      <div className="kb-scroll h-[380px] overflow-y-auto rounded-xl border border-[#162033] bg-[#070c16] p-3.5">
        {isLoading ? (
          <LoadingState label="Loading fan chat..." />
        ) : historyError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{historyError}</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              title="No messages yet"
              description="Start the conversation in this match room."
              icon={<ChatIcon className="h-5 w-5" />}
            />
          </div>
        ) : (
          <ul className="space-y-3">
            {messages.map((msg) => {
              const isSelf = Boolean(user && msg.user === user.id);
              const initial = (msg.userName || '?').slice(0, 1).toUpperCase();
              return (
                <li
                  key={msg.id}
                  className={`animate-ball-in flex items-end gap-2 ${
                    isSelf ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isSelf && (
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#243350] bg-[#0f172a] text-[11px] font-bold text-sky-300"
                    >
                      {initial}
                    </span>
                  )}

                  <div className={`flex max-w-[80%] flex-col ${isSelf ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`mb-1 flex items-center gap-1.5 px-1 text-[11px] ${
                        isSelf ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <span
                        className={`font-semibold ${
                          isSelf ? 'text-emerald-300' : 'text-slate-300'
                        }`}
                      >
                        {isSelf ? 'You' : msg.userName}
                      </span>
                      <span className="text-slate-500">{formatTimeShort(msg.createdAt)}</span>
                    </div>

                    <div
                      className={`rounded-2xl border px-3.5 py-2 text-sm leading-relaxed ${
                        isSelf
                          ? 'rounded-br-sm border-emerald-500/30 bg-emerald-500/14 text-emerald-50'
                          : 'rounded-bl-sm border-[#1e2c45] bg-[#101829] text-slate-100'
                      }`}
                    >
                      <p className="break-words">{msg.message}</p>
                    </div>
                  </div>
                </li>
              );
            })}
            <div ref={listEndRef} />
          </ul>
        )}
      </div>

      {/* Moderation / Rate-Limit / Duplicate Feedback */}
      {activeError && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
            errorKind === 'rate'
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {errorKind === 'rate' && cooldownSec > 0
              ? `Rate limit reached (max 5 messages / 10s). Try again in ${cooldownSec}s.`
              : activeError}
          </span>
        </div>
      )}

      {/* Composer */}
      {!isAuthenticated ? (
        <GuestPrompt
          actionLabel="send messages in Fan Chat"
          nextPath={`/match/${encodeURIComponent(matchId)}`}
        />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-1.5">
          <div className="flex items-center gap-2">
            <label htmlFor="chat-message-input" className="sr-only">
              Chat message
            </label>
            <input
              id="chat-message-input"
              type="text"
              maxLength={500}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (localError && errorKind !== 'rate') {
                  setLocalError(null);
                  setErrorKind('other');
                }
              }}
              disabled={isSending || cooldownSec > 0}
              placeholder={
                cooldownSec > 0 ? `Cooldown: ${cooldownSec}s...` : 'Write a message...'
              }
              className="kb-input min-h-[42px] flex-1 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={isSending || cooldownSec > 0 || !draft.trim()}
              aria-label="Send message"
              className="kb-btn-primary min-h-[42px] shrink-0 px-4 py-2 text-sm"
            >
              {isSending ? (
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900 border-t-transparent"
                />
              ) : (
                <SendIcon className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {cooldownSec > 0 ? `${cooldownSec}s` : isSending ? 'Sending' : 'Send'}
              </span>
            </button>
          </div>
          <div className="flex items-center justify-between px-0.5 text-[11px] text-slate-500">
            <span>AI-moderated · 5 messages / 10s</span>
            <span className="tabular-nums">{draft.length}/500</span>
          </div>
        </form>
      )}
    </div>
  );
}
