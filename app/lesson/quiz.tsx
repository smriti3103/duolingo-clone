"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { RotateCcw, Snail, Volume2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Confetti from "react-confetti";
import { useMount, useWindowSize } from "react-use";
import { toast } from "sonner";

import { upsertChallengeProgress } from "@/actions/challenge-progress";
import { reduceHearts } from "@/actions/user-progress";
import { Button } from "@/components/ui/button";
import { MAX_HEARTS } from "@/constants";
import { challengeOptions, challenges } from "@/db/schema";
import { extractEnglishMeaning, speakWord } from "@/lib/speech";
import { useHeartsModal } from "@/store/use-hearts-modal";
import { usePracticeModal } from "@/store/use-practice-modal";

import { Challenge } from "./challenge";
import { Footer } from "./footer";
import { Header } from "./header";
import { QuestionBubble } from "./question-bubble";
import { ResultCard } from "./result-card";
import { type LessonWord, WordIntro } from "./word-intro";

type LessonChallenge = typeof challenges.$inferSelect & {
  completed: boolean;
  challengeOptions: (typeof challengeOptions.$inferSelect)[];
};

type QuizProps = {
  initialPercentage: number;
  initialHearts: number;
  initialLessonId: number;
  initialLessonChallenges: LessonChallenge[];
  courseTitle?: string;
};

type Stage = "learn" | "practice" | "review" | "completed";

export const Quiz = ({
  initialPercentage,
  initialHearts,
  initialLessonId,
  initialLessonChallenges,
  courseTitle,
}: QuizProps) => {
  const correctAudioRef = useRef<HTMLAudioElement | null>(null);
  const incorrectAudioRef = useRef<HTMLAudioElement | null>(null);
  const finishAudioRef = useRef<HTMLAudioElement | null>(null);
  const { width, height } = useWindowSize();

  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { open: openHeartsModal } = useHeartsModal();
  const { open: openPracticeModal } = usePracticeModal();

  useMount(() => {
    if (initialPercentage === 100) openPracticeModal();
  });

  const [lessonId] = useState(initialLessonId);
  const [hearts, setHearts] = useState(initialHearts);
  const [allChallenges] = useState(initialLessonChallenges);

  // Extract unique vocabulary words from this lesson to teach first
  const lessonWords = useMemo<LessonWord[]>(() => {
    const seen = new Set<string>();
    const words: LessonWord[] = [];

    for (const ch of allChallenges) {
      const correctOpt = ch.challengeOptions.find((o) => o.correct);
      if (!correctOpt) continue;
      const english = extractEnglishMeaning(ch.question);
      const key = `${correctOpt.text.toLowerCase()}__${english.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      words.push({
        key,
        target: correctOpt.text,
        english,
        imageSrc: correctOpt.imageSrc,
        audioSrc: correctOpt.audioSrc,
      });
    }

    return words;
  }, [allChallenges]);

  const [stage, setStage] = useState<Stage>(() =>
    lessonWords.length > 0 ? "learn" : "practice"
  );
  const [introIndex, setIntroIndex] = useState(0);

  // Practice & Mistake Review queues
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [mistakeQueue, setMistakeQueue] = useState<LessonChallenge[]>([]);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number>();
  const [status, setStatus] = useState<"none" | "wrong" | "correct">("none");

  const activeChallenge =
    stage === "practice"
      ? allChallenges[practiceIndex]
      : stage === "review"
        ? mistakeQueue[0]
        : undefined;

  const isListeningMode =
    stage === "practice" &&
    !!activeChallenge &&
    practiceIndex % 2 === 1 &&
    activeChallenge.challengeOptions.some((o) => o.correct);

  const options = activeChallenge?.challengeOptions ?? [];
  const correctOption = options.find((o) => o.correct);
  const englishMeaning = activeChallenge
    ? extractEnglishMeaning(activeChallenge.question)
    : "";

  const progressPercentage = useMemo(() => {
    if (stage === "completed") return 100;
    if (stage === "learn") {
      return lessonWords.length === 0
        ? 0
        : Math.round(((introIndex + 1) / lessonWords.length) * 30);
    }
    if (stage === "practice") {
      const practicePct =
        allChallenges.length === 0
          ? 0
          : (practiceIndex / allChallenges.length) * 60;
      return Math.round(30 + practicePct);
    }
    // review stage
    return 92;
  }, [stage, introIndex, lessonWords.length, practiceIndex, allChallenges.length]);

  const playAudio = (audio: HTMLAudioElement | null) => {
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  };

  useEffect(() => {
    if (stage === "completed") {
      playAudio(finishAudioRef.current);
    }
  }, [stage]);

  // Auto-play spoken audio for listening exercises
  useEffect(() => {
    if (!isListeningMode || !correctOption) return;
    const timer = setTimeout(() => {
      speakWord({
        text: correctOption.text,
        audioSrc: correctOption.audioSrc,
        languageTitle: courseTitle,
        rate: 0.95,
      });
    }, 220);

    return () => clearTimeout(timer);
  }, [isListeningMode, correctOption, courseTitle, practiceIndex]);

  const audioElements = (
    <>
      <audio ref={correctAudioRef} src="/correct.wav" preload="auto" />
      <audio ref={incorrectAudioRef} src="/incorrect.wav" preload="auto" />
      <audio ref={finishAudioRef} src="/finish.mp3" preload="auto" />
    </>
  );

  const onSelect = (id: number) => {
    if (status !== "none") return;
    setSelectedOption(id);

    // Speak the tapped option softly so learners hear what they pick
    const opt = options.find((o) => o.id === id);
    if (opt && !isListeningMode) {
      speakWord({
        text: opt.text,
        audioSrc: opt.audioSrc,
        languageTitle: courseTitle,
        rate: 0.95,
      });
    }
  };

  const advanceAfterCorrect = () => {
    setStatus("none");
    setSelectedOption(undefined);

    if (stage === "practice") {
      if (practiceIndex + 1 < allChallenges.length) {
        setPracticeIndex((prev) => prev + 1);
      } else if (mistakeQueue.length > 0) {
        setStage("review");
      } else {
        setStage("completed");
      }
      return;
    }

    if (stage === "review") {
      const remaining = mistakeQueue.slice(1);
      setMistakeQueue(remaining);
      if (remaining.length === 0) {
        setStage("completed");
      }
    }
  };

  const onContinue = () => {
    if (!activeChallenge || !selectedOption) return;

    if (status === "wrong") {
      // In review mode, keep re-queuing at the back if they want to retry immediately
      setStatus("none");
      setSelectedOption(undefined);
      return;
    }

    if (status === "correct") {
      advanceAfterCorrect();
      return;
    }

    if (!correctOption) return;

    if (correctOption.id === selectedOption) {
      startTransition(() => {
        upsertChallengeProgress(activeChallenge.id)
          .then((response) => {
            if (response?.error === "hearts") {
              openHeartsModal();
              return;
            }

            playAudio(correctAudioRef.current);
            setStatus("correct");

            if (initialPercentage === 100) {
              setHearts((prev) => Math.min(prev + 1, MAX_HEARTS));
            }
          })
          .catch(() => toast.error("Something went wrong. Please try again."));
      });
    } else {
      // Speak the correct pronunciation so the learner immediately learns from the mistake
      speakWord({
        text: correctOption.text,
        audioSrc: correctOption.audioSrc,
        languageTitle: courseTitle,
        rate: 0.9,
      });

      // Add to mistake review queue during practice (avoid duplicates)
      if (stage === "practice") {
        setMistakeCount((c) => c + 1);
        setMistakeQueue((prev) =>
          prev.some((m) => m.id === activeChallenge.id)
            ? prev
            : [...prev, activeChallenge]
        );
      }

      startTransition(() => {
        reduceHearts(activeChallenge.id)
          .then((response) => {
            if (response?.error === "hearts") {
              openHeartsModal();
              return;
            }

            playAudio(incorrectAudioRef.current);
            setStatus("wrong");

            if (!response?.error) setHearts((prev) => Math.max(prev - 1, 0));
          })
          .catch(() => toast.error("Something went wrong. Please try again."));
      });
    }
  };

  // Stage 1: Teach the words first with audio
  if (stage === "learn") {
    return (
      <>
        {audioElements}
        <WordIntro
          words={lessonWords}
          index={introIndex}
          hearts={hearts}
          courseTitle={courseTitle}
          onIndexChange={setIntroIndex}
          onStartPractice={() => {
            setStage("practice");
            setPracticeIndex(0);
          }}
        />
      </>
    );
  }

  // Stage 4: Lesson complete
  if (stage === "completed" || !activeChallenge) {
    return (
      <>
        {audioElements}
        <Confetti
          recycle={false}
          numberOfPieces={500}
          tweenDuration={10_000}
          width={width}
          height={height}
        />
        <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center gap-y-4 px-6 text-center lg:gap-y-6">
          <Image
            src="/finish.svg"
            alt="Finish"
            height={100}
            width={100}
          />

          <h1 className="text-xl font-bold text-neutral-700 lg:text-3xl">
            Great job! <br /> You learned {lessonWords.length} new{" "}
            {lessonWords.length === 1 ? "word" : "words"}.
          </h1>

          {mistakeCount > 0 && (
            <p className="rounded-full bg-amber-100 px-4 py-1 text-sm font-semibold text-amber-800">
              Mistakes reviewed &amp; mastered: {mistakeCount}
            </p>
          )}

          <div className="flex w-full items-center gap-x-4">
            <ResultCard variant="points" value={allChallenges.length * 10} />
            <ResultCard variant="hearts" value={hearts} />
          </div>
        </div>

        <Footer
          lessonId={lessonId}
          status="completed"
          onCheck={() => router.push("/learn")}
        />
      </>
    );
  }

  const feedbackText = correctOption
    ? `${correctOption.text} = "${englishMeaning}"`
    : undefined;

  const title = isListeningMode
    ? "What did you hear?"
    : activeChallenge.type === "ASSIST"
      ? "Select the correct meaning"
      : activeChallenge.question;

  return (
    <>
      {audioElements}
      <Header hearts={hearts} percentage={progressPercentage} />

      <div className="flex-1">
        <div className="flex h-full items-center justify-center">
          <div className="flex w-full flex-col gap-y-8 px-6 py-4 lg:min-h-[350px] lg:w-[600px] lg:px-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {stage === "review" ? (
                <span className="inline-flex items-center gap-x-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-700">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Review mistake ({mistakeQueue.length} left)
                </span>
              ) : isListeningMode ? (
                <span className="inline-flex items-center gap-x-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-700">
                  <Volume2 className="h-3.5 w-3.5" />
                  Listening exercise
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-green-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-green-700">
                  Translation exercise
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  setIntroIndex(0);
                  setStage("learn");
                }}
                className="text-xs font-bold text-neutral-500 transition hover:text-green-600"
              >
                Review words
              </button>
            </div>

            <h1 className="text-center text-lg font-bold text-neutral-700 lg:text-start lg:text-3xl">
              {title}
            </h1>

            <div>
              {isListeningMode && correctOption ? (
                <div className="mb-6 flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    className="gap-x-2"
                    onClick={() =>
                      speakWord({
                        text: correctOption.text,
                        audioSrc: correctOption.audioSrc,
                        languageTitle: courseTitle,
                        rate: 0.95,
                      })
                    }
                  >
                    <Volume2 className="h-5 w-5" />
                    Listen
                  </Button>
                  <Button
                    type="button"
                    variant="default"
                    size="lg"
                    className="gap-x-2"
                    onClick={() =>
                      speakWord({
                        text: correctOption.text,
                        audioSrc: correctOption.audioSrc,
                        languageTitle: courseTitle,
                        rate: 0.65,
                      })
                    }
                  >
                    <Snail className="h-5 w-5" />
                    Slow
                  </Button>
                </div>
              ) : (
                activeChallenge.type === "ASSIST" && (
                  <QuestionBubble question={activeChallenge.question} />
                )
              )}

              <Challenge
                options={options}
                onSelect={onSelect}
                status={status}
                selectedOption={selectedOption}
                disabled={pending}
                type={activeChallenge.type}
              />
            </div>
          </div>
        </div>
      </div>

      <Footer
        disabled={pending || !selectedOption}
        status={status}
        onCheck={onContinue}
        feedbackText={status === "none" ? undefined : feedbackText}
      />
    </>
  );
};
