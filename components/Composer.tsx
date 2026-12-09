'use client';

import { useRef, useState } from 'react';
import { ArrowUp, Mic, MicOff, Plus, Square, X } from 'lucide-react';
import type { ChatAttachment } from '@/lib/types';

interface ComposerProps {
  botName: string;
  disabled?: boolean;
  isStreaming: boolean;
  allowAttachments: boolean;
  sendWithCmdEnter: boolean;
  spellCheck: boolean;
  isMobile?: boolean;
  onSend: (text: string, attachments: ChatAttachment[]) => void;
  onStop: () => void;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function Composer({
  botName,
  disabled = false,
  isStreaming,
  allowAttachments,
  sendWithCmdEnter,
  spellCheck,
  isMobile = false,
  onSend,
  onStop,
}: ComposerProps) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [listening, setListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const hasSpeechApi =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition
    );

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const readPromises = files.slice(0, 4).map(
      (file) =>
        new Promise<ChatAttachment | null>((resolve) => {
          if (file.size > 5 * 1024 * 1024) {
            resolve(null);
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              resolve({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                name: file.name,
                mimeType: file.type || 'application/octet-stream',
                dataUrl: reader.result,
                size: file.size,
              });
            } else {
              resolve(null);
            }
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        })
    );

    const next = (await Promise.all(readPromises)).filter((x): x is ChatAttachment => x !== null);
    setAttachments((prev) => [...prev, ...next].slice(0, 4));
    e.target.value = '';
  };

  const toggleDictation = () => {
    if (!hasSpeechApi) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const Ctor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      const first = event.results[0]?.[0]?.transcript;
      if (first) {
        setText((prev) => (prev ? `${prev} ${first}` : first));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const submitMessage = () => {
    if (disabled || isStreaming) return;
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;
    onSend(trimmed, attachments);
    setText('');
    setAttachments([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter') return;
    if (sendWithCmdEnter) {
      if (e.metaKey || e.ctrlKey) {
        e.preventDefault();
        submitMessage();
      }
    } else if (!e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  const canSend = !disabled && (text.trim().length > 0 || attachments.length > 0);

  return (
    <div
      className={
        isMobile
          ? 'absolute bottom-0 left-0 right-0 px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-6 bg-gradient-to-t from-light-surface-container-lowest via-light-surface-container-lowest/90 to-transparent dark:from-dark-surface-container-lowest dark:via-dark-surface-container-lowest/90 z-20'
          : 'px-5 pb-4 pt-2 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest shrink-0'
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-2">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative inline-flex items-center gap-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-1.5 pr-7"
              >
                {att.mimeType.startsWith('image/') ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-sm object-cover"
                  />
                ) : null}
                <span className="max-w-[140px] truncate text-[12px] text-light-on-surface dark:text-dark-on-surface">
                  {att.name}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${att.name}`}
                  onClick={() =>
                    setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                  }
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (isStreaming) onStop();
            else submitMessage();
          }}
          className={`flex items-center gap-2 px-2 py-1.5 rounded-full ${
            isMobile
              ? 'ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40'
              : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest shadow-sm'
          }`}
        >
          {allowAttachments && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.txt,.md,.json,.csv"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Add attachment"
                className="inline-flex items-center justify-center w-9 h-9 md:w-8 md:h-8 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface shrink-0 transition-colors"
              >
                <Plus className="w-[18px] h-[18px]" />
              </button>
            </>
          )}

          <textarea
            rows={1}
            value={text}
            disabled={disabled}
            spellCheck={spellCheck}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isMobile ? `Ask ${botName}` : `Message ${botName}`}
            aria-label={`Message ${botName}`}
            className="flex-1 max-h-28 resize-none bg-transparent border-none focus:outline-none focus:ring-0 font-body text-[16px] md:text-[13px] leading-snug text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant px-2 py-1.5"
          />

          {hasSpeechApi && (
            <button
              type="button"
              onClick={toggleDictation}
              aria-label={listening ? 'Stop voice dictation' : 'Voice dictation'}
              className={`inline-flex items-center justify-center w-9 h-9 md:w-8 md:h-8 rounded-full shrink-0 transition-colors ${
                listening
                  ? 'bg-light-error text-white'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {listening ? <MicOff className="w-[17px] h-[17px]" /> : <Mic className="w-[17px] h-[17px]" />}
            </button>
          )}

          {isStreaming ? (
            <button
              type="submit"
              aria-label="Stop generation"
              className="inline-flex items-center justify-center w-9 h-9 md:w-8 md:h-8 rounded-full bg-light-on-surface dark:bg-dark-on-surface text-light-surface-container-lowest dark:text-dark-surface-container-lowest shrink-0 active:scale-95 transition-transform"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send message"
              className={`inline-flex items-center justify-center w-9 h-9 md:w-8 md:h-8 rounded-full shrink-0 transition-all ${
                canSend
                  ? 'user-bubble-blue bg-light-primary-container text-white hover:bg-light-primary active:scale-95'
                  : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-60'
              }`}
            >
              <ArrowUp className="w-[18px] h-[18px]" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
