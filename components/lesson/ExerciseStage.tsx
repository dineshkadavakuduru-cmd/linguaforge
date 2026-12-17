"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Eraser, RotateCcw, Volume2, X } from "lucide-react";
import { isAnswerCorrect, normalizeAnswer } from "@/lib/content/answers";
import type { Exercise } from "@/lib/content/exercises";
import { canSpeak, hasVoiceFor, speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

interface ExerciseStageProps {
  exercise: Exercise;
  locale: string;
  locked: boolean;
  /** The prompt can paint before auth resolves; the controls wait behind this. */
  disabled?: boolean;
  onAnswer: (correct: boolean, given: string) => void;
}

const kindLabels: Record<Exercise["kind"], string> = {
  choice: "Choose the answer",
  translate: "Write it",
  wordbank: "Build the sentence",
  listen: "Dictation",
  speak: "Speaking",
  match: "Matching",
};

function PlayButton({ text, locale, label = "Play audio" }: { text: string; locale: string; label?: string }) {
  const [state, setState] = useState<"idle" | "native" | "fallback" | "none">("idle");
  useEffect(() => {
    function detect() {
      setState(!canSpeak() ? "none" : hasVoiceFor(locale) ? "idle" : "fallback");
    }
    detect();
    if (!canSpeak()) return;
    window.speechSynthesis.addEventListener?.("voiceschanged", detect);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", detect);
  }, [locale]);
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={() => {
          const result = speak(text, locale);
          setState(result ?? "none");
        }}
        className="btn btn-quiet h-11 border border-line px-4"
        aria-label={label}
        disabled={state === "none"}
      >
        <Volume2 className="h-4 w-4" aria-hidden="true" />
        {state === "none" ? "Audio unavailable" : "Play"}
      </button>
      {state === "fallback" ? <span className="text-xs text-muted">No {locale.split("-")[0].toUpperCase()} voice installed; using the system voice.</span> : null}
    </span>
  );
}

function ChoiceStage({ exercise, locked, onAnswer, disabled = false }: ExerciseStageProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const options = useMemo(() => exercise.options ?? [], [exercise.options]);
  const inert = locked || disabled;

  useEffect(() => {
    if (inert) return;
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < options.length) {
        event.preventDefault();
        const option = options[index];
        setPicked(option);
        onAnswer(option === exercise.answer, option);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exercise.answer, inert, onAnswer, options]);

  return (
    <div className="grid gap-2.5" role="group" aria-label="Answer choices">
      {options.map((option, index) => {
        const isPicked = picked === option;
        const isRight = option === exercise.answer;
        const showState = locked && (isPicked || isRight);
        return (
          <button
            key={`${option}-${index}`}
            type="button"
            disabled={inert}
            onClick={() => {
              setPicked(option);
              onAnswer(isRight, option);
            }}
            className={cn(
              "flex min-h-[56px] items-center gap-3 rounded-sm border bg-surface px-4 py-3 text-left text-[16px] font-medium transition-colors",
              !inert && "border-line hover:border-ink/40 hover:bg-elevated",
              locked && isRight && "border-correct bg-correct-soft",
              locked && isPicked && !isRight && "border-wrong bg-wrong-soft",
              locked && !isPicked && !isRight && "border-line opacity-55",
              disabled && "border-line",
            )}
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xs bg-elevated text-xs font-bold text-muted" aria-hidden="true">
              {index + 1}
            </span>
            <span className="flex-1">{option}</span>
            {showState && isRight ? <Check className="h-4 w-4 text-correct" aria-hidden="true" /> : null}
            {showState && isPicked && !isRight ? <X className="h-4 w-4 text-wrong" aria-hidden="true" /> : null}
          </button>
        );
      })}
      <p className="mt-1 text-xs text-muted">Press 1–{options.length} to answer.</p>
    </div>
  );
}

function TypedStage({ exercise, locked, onAnswer, listening = false }: ExerciseStageProps & { listening?: boolean }) {
  const [value, setValue] = useState("");
  const [audioSupported, setAudioSupported] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAudioSupported(canSpeak());
  }, []);

  // The input mounts disabled while auth resolves, so `autoFocus` alone is a no-op.
  // Focus it once the controls wake up; the element is already laid out, so this
  // costs no layout shift.
  useEffect(() => {
    if (locked) return;
    const id = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
    return () => window.clearTimeout(id);
  }, [locked]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (locked || !normalizeAnswer(value)) return;
    onAnswer(isAnswerCorrect(exercise, value), value);
  }

  return (
    <form onSubmit={submit}>
      {listening ? (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-sm bg-elevated p-4">
          <PlayButton text={exercise.audioText ?? exercise.answer} locale={exercise.lang === "ja" ? "ja-JP" : exercise.lang === "fr" ? "fr-FR" : exercise.lang === "de" ? "de-DE" : "es-ES"} label="Play the phrase" />
          <p className="text-sm leading-6 text-muted">
            {audioSupported ? "Listen as many times as you need, then type it." : "Audio is unavailable here; the phrase is shown so you can still practise."}
          </p>
          {!audioSupported ? <p className="w-full text-base font-semibold">{exercise.audioText}</p> : null}
        </div>
      ) : null}

      <label htmlFor={`answer-${exercise.id}`} className="sr-only">Your answer</label>
      <input
        ref={inputRef}
        id={`answer-${exercise.id}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        disabled={locked}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        placeholder={
          exercise.lang === "ja"
            ? "Type in romaji"
            : exercise.answerLanguage === "en"
              ? "Type the English meaning"
              : "Type in the target language"
        }
        className="field h-14 text-lg"
      />
      {exercise.romanization ? (
        <p className="mt-2 text-xs text-muted">Romaji accepted: {exercise.romanization}</p>
      ) : null}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs leading-5 text-muted">Accents and punctuation are forgiving.</p>
        <button type="submit" disabled={locked || !normalizeAnswer(value)} className="btn btn-primary px-5">
          Check <span className="text-xs font-medium opacity-80">Enter</span>
        </button>
      </div>
    </form>
  );
}

function WordBankStage({ exercise, locked, onAnswer }: ExerciseStageProps) {
  const tokens = useMemo(() => exercise.tokens ?? [], [exercise.tokens]);
  const [selected, setSelected] = useState<number[]>([]);
  const built = selected.map((index) => tokens[index]).join(" ");
  const available = useMemo(
    () => tokens.map((token, index) => ({ token, index })).filter((item) => !selected.includes(item.index)),
    [tokens, selected],
  );

  function check() {
    if (locked || selected.length === 0) return;
    onAnswer(isAnswerCorrect(exercise, built), built);
  }

  useEffect(() => {
    if (locked) return;
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Backspace") {
        event.preventDefault();
        setSelected((current) => current.slice(0, -1));
        return;
      }
      if (event.key === "Enter") {
        if (selected.length === 0) return;
        event.preventDefault();
        onAnswer(isAnswerCorrect(exercise, built), built);
        return;
      }
      const number = Number(event.key);
      if (Number.isInteger(number) && number >= 1 && number <= available.length) {
        event.preventDefault();
        setSelected((current) => [...current, available[number - 1].index]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [available, built, exercise, locked, onAnswer, selected.length]);

  return (
    <div>
      <div className={cn("flex min-h-[64px] flex-wrap content-start gap-2 rounded-sm border border-dashed p-3", selected.length ? "border-line bg-surface" : "border-line bg-canvas")}>
        {selected.length === 0 ? <p className="p-1 text-sm text-muted">Tap the words in order.</p> : null}
        {selected.map((tokenIndex, position) => (
          <button
            key={`${tokenIndex}-${position}`}
            type="button"
            disabled={locked}
            onClick={() => setSelected((current) => current.filter((_, index) => index !== position))}
            className="inline-flex min-h-10 items-center rounded-sm border border-line bg-surface px-3 text-[15px] font-medium hover:border-ink/30"
          >
            {tokens[tokenIndex]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Word bank">
        {available.map((item) => (
          <button
            key={item.index}
            type="button"
            disabled={locked}
            onClick={() => setSelected((current) => [...current, item.index])}
            className="inline-flex min-h-11 items-center rounded-sm border border-line bg-surface px-3.5 text-[15px] font-medium transition-colors hover:border-ink/30 hover:bg-elevated"
          >
            {item.token}
          </button>
        ))}
        {available.length === 0 ? <p className="py-2 text-sm text-muted">All words placed.</p> : null}
        <p className="w-full text-xs text-muted">Press 1–{Math.min(available.length, 9)} to add a word, Backspace to undo, Enter to check.</p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setSelected([])}
          disabled={locked || selected.length === 0}
          className="btn btn-ghost px-3 text-sm"
        >
          <Eraser className="h-4 w-4" aria-hidden="true" />
          Clear
        </button>
        <button type="button" onClick={check} disabled={locked || selected.length === 0} className="btn btn-primary px-5">
          Check
        </button>
      </div>
    </div>
  );
}

function SpeakStage({ exercise, locale, locked, onAnswer }: ExerciseStageProps) {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (locked) return;
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (!revealed && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        setRevealed(true);
        return;
      }
      if (revealed && event.key === "1") {
        event.preventDefault();
        onAnswer(true, "self:got-it");
      }
      if (revealed && event.key === "2") {
        event.preventDefault();
        onAnswer(false, "self:needs-work");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, onAnswer, revealed]);

  return (
    <div>
      <div className="rounded-sm bg-elevated p-5">
        <p className="text-sm font-bold text-muted">Say this out loud</p>
        <p className="mt-2 font-display text-2xl font-semibold leading-snug sm:text-3xl">{exercise.detail}</p>
        <p className="mt-3 text-xs leading-5 text-muted">
          Speaking is self-assessed. There is no microphone score to game, and no penalty for trying.
        </p>
      </div>

      {!revealed ? (
        <button type="button" onClick={() => setRevealed(true)} disabled={locked} className="btn btn-primary mt-4 w-full sm:w-auto">
          I said it — show the phrase
        </button>
      ) : (
        <div className="mt-4">
          <div className="rounded-sm border border-line bg-surface p-4">
            <p className="font-display text-2xl font-semibold leading-snug">{exercise.answer}</p>
            {exercise.romanization ? <p className="mt-1 text-sm text-muted">{exercise.romanization}</p> : null}
            <div className="mt-3">
              <PlayButton text={exercise.audioText ?? exercise.answer} locale={locale} label="Hear the model pronunciation" />
            </div>
          </div>
          <p className="mt-4 text-sm font-bold">How did it feel?</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <button type="button" disabled={locked} onClick={() => onAnswer(true, "self:got-it")} className="btn btn-quiet h-12 border border-line">
              <Check className="h-4 w-4 text-correct" aria-hidden="true" /> I got it <kbd className="ml-1 text-xs font-bold opacity-60">1</kbd>
            </button>
            <button type="button" disabled={locked} onClick={() => onAnswer(false, "self:needs-work")} className="btn btn-quiet h-12 border border-line">
              <RotateCcw className="h-4 w-4 text-warning" aria-hidden="true" /> Needs work <kbd className="ml-1 text-xs font-bold opacity-60">2</kbd>
            </button>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">
        {revealed ? "Press 1 or 2 to rate how it felt." : "Press Enter to reveal the phrase."}
      </p>
    </div>
  );
}

function MatchStage({ exercise, locked, onAnswer }: ExerciseStageProps) {
  const pairs = useMemo(() => exercise.pairs ?? [], [exercise.pairs]);
  const [selectedEn, setSelectedEn] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [flash, setFlash] = useState<{ en: string; target: string } | null>(null);
  const finished = matched.length === pairs.length;
  const reported = useRef(false);

  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onAnswer(mistakes === 0, `match:${pairs.length}-${mistakes}`);
    }
  }, [finished, mistakes, onAnswer, pairs.length]);

  useEffect(() => {
    if (locked) return;
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const letter = event.key.toLowerCase();
      const leftIndex = ["a", "b", "c", "d"].indexOf(letter);
      if (leftIndex >= 0 && leftIndex < pairs.length) {
        const pair = pairs[leftIndex];
        if (!matched.includes(pair.en)) {
          event.preventDefault();
          setSelectedEn(pair.en);
        }
        return;
      }
      const rightIndex = Number(event.key) - 1;
      if (Number.isInteger(rightIndex) && rightIndex >= 0 && rightIndex < pairs.length && selectedEn) {
        event.preventDefault();
        const pair = pairs[rightIndex];
        if (matched.includes(pair.en)) return;
        if (selectedEn === pair.en) {
          setMatched((current) => [...current, pair.en]);
          setSelectedEn(null);
          setFlash(null);
        } else {
          setMistakes((current) => current + 1);
          setFlash({ en: selectedEn, target: pair.target });
          setTimeout(() => setFlash(null), 700);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, matched, pairs, selectedEn]);

  if (pairs.length === 0) return null;

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid content-start gap-2">
          {pairs.map((pair) => {
            const done = matched.includes(pair.en);
            return (
              <button
                key={pair.en}
                type="button"
                disabled={locked || done}
                onClick={() => setSelectedEn(pair.en)}
                className={cn(
                  "min-h-[60px] rounded-sm border px-3 py-2 text-left text-sm font-medium transition-colors",
                  done && "border-correct bg-correct-soft text-muted",
                  !done && selectedEn === pair.en && "border-accent bg-elevated",
                  !done && selectedEn !== pair.en && "border-line bg-surface hover:border-ink/30",
                )}
              >
                {pair.en}
              </button>
            );
          })}
        </div>
        <div className="grid content-start gap-2">
          {pairs.map((pair) => {
            const done = matched.includes(pair.en);
            return (
              <button
                key={pair.target}
                type="button"
                disabled={locked || done || !selectedEn}
                onClick={() => {
                  if (!selectedEn) return;
                  if (selectedEn === pair.en) {
                    setMatched((current) => [...current, pair.en]);
                    setSelectedEn(null);
                    setFlash(null);
                  } else {
                    setMistakes((current) => current + 1);
                    setFlash({ en: selectedEn, target: pair.target });
                    setTimeout(() => setFlash(null), 700);
                  }
                }}
                className={cn(
                  "min-h-[60px] rounded-sm border px-3 py-2 text-left text-sm font-medium transition-colors",
                  done && "border-correct bg-correct-soft text-muted",
                  !done && flash?.target === pair.target && "border-wrong bg-wrong-soft",
                  !done && flash?.target !== pair.target && "border-line bg-surface hover:border-ink/30",
                  !selectedEn && !done && "opacity-70",
                )}
              >
                {pair.target}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-muted">
        {selectedEn ? "Now pick its meaning on the right." : "Pick a phrase on the left, then its match on the right."}
        {mistakes > 0 ? ` ${mistakes} misstep${mistakes === 1 ? "" : "s"} so far.` : ""}
      </p>
      <p className="mt-1 text-xs text-muted">Keyboard: A–D picks the left phrase, 1–4 picks its match.</p>
    </div>
  );
}

export function ExerciseStage(props: ExerciseStageProps) {
  const { exercise } = props;
  // While auth resolves, every control is inert but nothing is revealed: the question
  // paints at first byte and the layout does not shift when the controls wake up.
  const inert = props.locked || Boolean(props.disabled);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-elevated px-2.5 py-1 text-xs font-bold text-muted">{kindLabels[exercise.kind]}</span>
        {exercise.kind === "listen" ? <span className="rounded-full bg-elevated px-2.5 py-1 text-xs font-bold text-muted">Audio</span> : null}
      </div>

      <h2 className="mt-4 font-display text-[1.75rem] font-semibold leading-tight sm:text-4xl">{exercise.prompt}</h2>
      {exercise.detail && exercise.kind !== "speak" ? (
        <div className="mt-3 rounded-sm bg-elevated px-4 py-3">
          <p className="text-base font-medium leading-7 sm:text-lg">{exercise.detail}</p>
          {exercise.romanization && exercise.kind === "choice" ? <p className="mt-1 text-xs text-muted">{exercise.romanization}</p> : null}
        </div>
      ) : null}

      <div className="mt-6">
        {exercise.kind === "choice" ? <ChoiceStage {...props} /> : null}
        {exercise.kind === "translate" ? <TypedStage {...props} locked={inert} /> : null}
        {exercise.kind === "wordbank" ? <WordBankStage {...props} locked={inert} /> : null}
        {exercise.kind === "listen" ? <TypedStage {...props} locked={inert} listening /> : null}
        {exercise.kind === "speak" ? <SpeakStage {...props} locked={inert} /> : null}
        {exercise.kind === "match" ? <MatchStage {...props} locked={inert} /> : null}
      </div>
    </div>
  );
}
