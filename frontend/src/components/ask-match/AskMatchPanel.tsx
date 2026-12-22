'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertIcon, SendIcon, SparklesIcon } from '@/components/ui/Icons';
import { EmptyState, GuestPrompt } from '@/components/ui/StateBanner';
import { useAuth } from '@/context/AuthContext';
import { askTheMatch } from '@/lib/api/matches';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

// Chips verified against backend grounded Ask the Match fallback & Gemini prompt
const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'Who has taken the most wickets?',
  'How many wickets have fallen?',
  'What is the current score?',
  'How many extras have been conceded?',
  'What was the last delivery?',
];

interface QARecord {
  id: string;
  question: string;
  answer: string;
  isRefusal: boolean;
}

export function AskMatchPanel({
  matchId,
  inputRef,
}: {
  matchId: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const { token, isAuthenticated } = useAuth();
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<QARecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleVoiceToggle = () => {
    if (!voiceSupported) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setQuestion(transcript);
        setError(null);
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setError('Voice recognition could not capture audio. Please type your question.');
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    try {
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const submitQuestion = async (rawQuestion: string) => {
    if (!token || isLoading) {
      return;
    }

    const trimmed = rawQuestion.trim();
    if (trimmed.length < 3 || trimmed.length > 300) {
      setError('Question must be between 3 and 300 characters.');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      const { answer } = await askTheMatch(matchId, trimmed, token);
      const isRefusal = /does not contain enough information/i.test(answer);
      setHistory((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          question: trimmed,
          answer,
          isRefusal,
        },
      ]);
      setQuestion('');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to retrieve answer from backend.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitQuestion(question);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Header Note */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#1a253c] bg-[#080d18]/80 px-3.5 py-3">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/12 text-emerald-300">
          <SparklesIcon className="h-3.5 w-3.5" />
        </span>
        <div>
          <h3 className="text-sm font-bold text-white">Ask the Match</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
            Based on current match data persisted in MongoDB. Unsupported or speculative
            questions are refused.
          </p>
        </div>
      </div>

      {/* Chat-style Q&A Area */}
      <div className="kb-scroll h-[300px] overflow-y-auto rounded-xl border border-[#162033] bg-[#070c16] p-3.5">
        {history.length === 0 && !isLoading ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              title="Ask anything about this match"
              description="Tap a suggested prompt below or ask about scores, top scorers, wickets, extras, or the latest delivery."
              icon={<SparklesIcon className="h-5 w-5" />}
            />
          </div>
        ) : (
          <ul className="space-y-3.5">
            {history.map((item) => (
              <li key={item.id} className="animate-ball-in space-y-2">
                {/* User Question */}
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm border border-emerald-500/30 bg-emerald-500/14 px-3.5 py-2 text-sm text-emerald-50">
                    {item.question}
                  </div>
                </div>
                {/* Grounded Answer / Refusal */}
                <div className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                      item.isRefusal
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                        : 'border-emerald-500/25 bg-[#0e1928] text-emerald-300'
                    }`}
                  >
                    {item.isRefusal ? (
                      <AlertIcon className="h-3 w-3" />
                    ) : (
                      <SparklesIcon className="h-3 w-3" />
                    )}
                  </span>
                  <div className="max-w-[85%] space-y-1.5">
                    <div
                      className={`rounded-2xl rounded-tl-sm border px-3.5 py-2 text-sm leading-relaxed ${
                        item.isRefusal
                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                          : 'border-[#1e2c45] bg-[#101829] text-slate-100'
                      }`}
                    >
                      {item.answer}
                    </div>
                    <p className="px-1 text-[10px] font-medium text-slate-500">
                      {item.isRefusal
                        ? 'Refused · Not available in match database'
                        : 'Based on current match data'}
                    </p>
                  </div>
                </div>
              </li>
            ))}

            {isLoading && (
              <li className="flex items-center gap-2 text-xs text-slate-400">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-emerald-500/25 bg-[#0e1928] text-emerald-300">
                  <SparklesIcon className="h-3 w-3" />
                </span>
                <span className="inline-flex items-center gap-1 rounded-2xl rounded-tl-sm border border-[#1e2c45] bg-[#101829] px-3.5 py-2.5">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400 [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400 [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400" />
                  <span className="ml-1.5 text-slate-400">Analyzing match data...</span>
                </span>
              </li>
            )}
          </ul>
        )}
      </div>

      {/* Suggested Prompts */}
      {isAuthenticated && (
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((sample) => (
            <button
              key={sample}
              type="button"
              disabled={isLoading}
              onClick={() => void submitQuestion(sample)}
              className="rounded-full border border-[#22304c] bg-[#0c1220] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-200 disabled:opacity-50"
            >
              {sample}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {!isAuthenticated ? (
        <GuestPrompt
          actionLabel="ask questions about this match"
          nextPath={`/match/${encodeURIComponent(matchId)}`}
        />
      ) : (
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="ask-match-input" className="sr-only">
            Your question about the match
          </label>
          <input
            ref={inputRef}
            id="ask-match-input"
            type="text"
            maxLength={300}
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value);
              if (error) setError(null);
            }}
            disabled={isLoading}
            placeholder={
              isListening ? 'Listening... speak your question' : 'Ask e.g. Who is the top scorer?'
            }
            className="kb-input min-h-[42px] flex-1 px-3.5 py-2 text-sm"
          />
          {voiceSupported && (
            <button
              type="button"
              onClick={handleVoiceToggle}
              aria-pressed={isListening}
              aria-label={isListening ? 'Stop voice input' : 'Ask by voice'}
              title={isListening ? 'Stop listening' : 'Ask using microphone'}
              className={`inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg border transition ${
                isListening
                  ? 'border-rose-400 bg-rose-500/20 text-rose-200 animate-pulse'
                  : 'border-[#243350] bg-[#0c1220] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300'
              }`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            </button>
          )}
          <button
            type="submit"
            disabled={isLoading || question.trim().length < 3}
            aria-label="Ask question"
            className="kb-btn-primary min-h-[42px] shrink-0 px-4 py-2 text-sm"
          >
            {isLoading ? (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900 border-t-transparent"
              />
            ) : (
              <SendIcon className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      )}
    </div>
  );
}
