"use client";

import { useEffect } from "react";

import { ArrowLeft, Snail, Volume2 } from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { speakWord } from "@/lib/speech";

import { Header } from "./header";

export type LessonWord = {
  key: string;
  target: string;
  english: string;
  imageSrc?: string | null;
  audioSrc?: string | null;
};

type WordIntroProps = {
  words: LessonWord[];
  index: number;
  hearts: number;
  courseTitle?: string;
  onIndexChange: (nextIndex: number) => void;
  onStartPractice: () => void;
};

export const WordIntro = ({
  words,
  index,
  hearts,
  courseTitle,
  onIndexChange,
  onStartPractice,
}: WordIntroProps) => {
  const word = words[index];
  const isLast = index >= words.length - 1;
  const percentage =
    words.length === 0 ? 0 : Math.round(((index + 1) / words.length) * 30);

  useEffect(() => {
    if (!word) return;
    const timer = setTimeout(() => {
      speakWord({
        text: word.target,
        audioSrc: word.audioSrc,
        languageTitle: courseTitle,
        rate: 0.95,
      });
    }, 200);

    return () => clearTimeout(timer);
  }, [word, courseTitle]);

  if (!word) return null;

  const handleListen = (rate: number) => {
    speakWord({
      text: word.target,
      audioSrc: word.audioSrc,
      languageTitle: courseTitle,
      rate,
    });
  };

  return (
    <>
      <Header hearts={hearts} percentage={percentage} />

      <div className="flex flex-1 flex-col items-center justify-center px-6 py-6">
        <div className="flex w-full max-w-[560px] flex-col items-center gap-y-6">
          <div className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-neutral-500">
            <span className="rounded-full bg-green-100 px-3 py-1 text-green-700">
              New word {index + 1} of {words.length}
            </span>
            <button
              type="button"
              onClick={onStartPractice}
              className="text-sky-600 transition hover:underline"
            >
              Skip to practice →
            </button>
          </div>

          <div className="flex w-full flex-col items-center gap-y-5 rounded-2xl border-2 border-b-4 border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-semibold text-neutral-500">
              Learn this {courseTitle ?? ""} word first
            </p>

            {word.imageSrc && (
              <div className="relative h-28 w-28">
                <Image
                  src={word.imageSrc}
                  alt={word.english}
                  fill
                  className="object-contain"
                />
              </div>
            )}

            <div className="space-y-2">
              <h1 className="text-3xl font-extrabold text-neutral-800 lg:text-4xl">
                {word.target}
              </h1>
              <p className="text-lg font-medium text-neutral-500">
                {word.english}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => handleListen(0.95)}
                className="gap-x-2"
              >
                <Volume2 className="h-5 w-5" />
                Listen
              </Button>
              <Button
                type="button"
                variant="default"
                size="lg"
                onClick={() => handleListen(0.65)}
                className="gap-x-2"
              >
                <Snail className="h-5 w-5" />
                Slow
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-x-2">
            {words.map((w, i) => (
              <button
                key={w.key}
                type="button"
                aria-label={`Word ${i + 1}`}
                onClick={() => onIndexChange(i)}
                className={`h-2.5 rounded-full transition-all ${
                  i === index
                    ? "w-8 bg-green-500"
                    : i < index
                      ? "w-2.5 bg-green-300"
                      : "w-2.5 bg-slate-200"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <footer className="h-[100px] border-t-2 lg:h-[140px]">
        <div className="mx-auto flex h-full max-w-[1140px] items-center justify-between px-6 lg:px-10">
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={index === 0}
            onClick={() => onIndexChange(Math.max(0, index - 1))}
            className="gap-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => {
              if (isLast) {
                onStartPractice();
              } else {
                onIndexChange(index + 1);
              }
            }}
          >
            {isLast ? "Start practice" : "Got it, next"}
          </Button>
        </div>
      </footer>
    </>
  );
};
