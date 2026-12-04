"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Eraser, RotateCcw, Volume2, X } from "lucide-react";
import { isAnswerCorrect, normalizeAnswer, type Exercise } from "@/lib/content/exercises";
import { canSpeak, speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

interface ExerciseStageProps {
  exercise: Exercise;
  locale: string;
  locked: boolean;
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
  const [supported, setSupported] = useState(true);
  useEffect(() => setSupported(canSpeak()), []);
  return (
    <button
      type="button"
      onClick={() => {
        if (!speak(text, locale)) setSupported(false);
      }}
      className="btn btn-quiet h-11 border border-line px-4"
      aria-label={label}
      disabled={!supported}
    >
      <Volume2 className="h-4 w-4" aria-hidden="true" />
      {supported ? "Play" : "Audio unavailable"}
    </button>
  );
}

function ChoiceStage({ exercise, locked, onAnswer }: ExerciseStageProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const options = useMemo(() => exercise.options ?? [], [exercise.options]);

  useEffect(() => {
    if (locked) return;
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
  }, [exercise.answer, locked, onAnswer, options]);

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
            disabled={locked}
            onClick={() => {
              setPicked(option);
              onAnswer(isRight, option);
            }}
            className={cn(
              "flex min-h-[56px] items-center gap-3 rounded-sm border bg-surface px-4 py-3 text-left text-[16px] font-medium transition-colors",
              !locked && "border-line hover:border-ink/40 hover:bg-elevated",
              locked && isRight && "border-correct bg-correct-soft",
              locked && isPicked && !isRight && "border-wrong bg-wrong-soft",
              locked && !isPicked && !isRight && "border-line opacity-55",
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

  useEffect(() => {
    setAudioSupported(canSpeak());
  }, []);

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
        id={`answer-${exercise.id}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        disabled={locked}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        placeholder={exercise.lang === "ja" ? "Type in romaji" : "Type in the target language"}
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
              <Check className="h-4 w-4 text-correct" aria-hidden="true" /> I got it
            </button>
            <button type="button" disabled={locked} onClick={() => onAnswer(false, "self:needs-work")} className="btn btn-quiet h-12 border border-line">
              <RotateCcw className="h-4 w-4 text-warning" aria-hidden="true" /> Needs work
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MatchStage({ exercise, locked, onAnswer }: ExerciseStageProps) {
  const pairs = exercise.pairs ?? [];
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
    </div>
  );
}

export function ExerciseStage(props: ExerciseStageProps) {
  const { exercise } = props;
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
        {exercise.kind === "translate" ? <TypedStage {...props} /> : null}
        {exercise.kind === "wordbank" ? <WordBankStage {...props} /> : null}
        {exercise.kind === "listen" ? <TypedStage {...props} listening /> : null}
        {exercise.kind === "speak" ? <SpeakStage {...props} /> : null}
        {exercise.kind === "match" ? <MatchStage {...props} /> : null}
      </div>
    </div>
  );
}
