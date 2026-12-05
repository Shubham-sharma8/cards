"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  MessageCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { CARD_IQ_QUIZ_QUESTIONS } from "@/lib/interactiveTools";
import { buildWhatsAppShareHref } from "@/lib/security";
import { useCompare } from "./CompareContext";

export function CardIqQuizWidget() {
  const { quizStats, recordQuizAttempt } = useCompare();
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  const q = CARD_IQ_QUIZ_QUESTIONS[questionIdx % CARD_IQ_QUIZ_QUESTIONS.length];
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === q.correctIndex;

  const handleChoose = (optIdx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(optIdx);
    recordQuizAttempt(optIdx === q.correctIndex);
  };

  const handleNext = () => {
    setSelectedOption(null);
    setQuestionIdx((prev) => (prev + 1) % CARD_IQ_QUIZ_QUESTIONS.length);
  };

  const accuracyPct =
    quizStats.answered > 0
      ? Math.round((quizStats.correct / quizStats.answered) * 100)
      : 0;

  const shareText = `I'm on a ${quizStats.streak}🔥 streak (${quizStats.correct}/${quizStats.answered} correct) on the Indian Credit Card MITC & MCC Trap Quiz! Can you beat the Tanishq MCC 5094 & Priority Pass traps?`;

  return (
    <section className="bg-white border border-[#E4E4DF] rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E4DF] pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#0F5C4D] bg-[#EEF5F2] px-2.5 py-1 rounded-md">
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Interactive 60-Second Card IQ Challenge</span>
          </div>
          <h2 className="text-[19px] sm:text-[21px] font-medium text-[#1A1D21] tracking-[-0.015em]">
            Spot the Hidden Bank MITC &amp; MCC Trap
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 tabular-nums">
          <span className="inline-flex items-center gap-1 text-[12px] font-medium bg-[#FEF6EA] border border-[#F2D7B4] text-[#9A5B13] px-2.5 py-1 rounded-full">
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            Streak: {quizStats.streak} (Best {quizStats.bestStreak})
          </span>
          {quizStats.answered > 0 && (
            <span className="text-[12px] bg-[#FAF9F6] border border-[#E4E4DF] text-[#4B525C] px-2.5 py-1 rounded-full">
              Score: {quizStats.correct}/{quizStats.answered} ({accuracyPct}%)
            </span>
          )}
          <a
            href={buildWhatsAppShareHref(shareText, "https://card.cogify.me")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[12px] font-medium bg-[#EEF5F2] text-[#0F5C4D] px-2.5 py-1 rounded-full hover:bg-[#E1EDE8] transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Challenge Friend</span>
          </a>
        </div>
      </div>

      {/* Question Body */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[12px] text-[#717882] tabular-nums">
          <span className="font-medium text-[#9A5B13] bg-[#FEF6EA] px-2 py-0.5 rounded">
            {q.tag}
          </span>
          <span>
            Scenario {(questionIdx % CARD_IQ_QUIZ_QUESTIONS.length) + 1} of{" "}
            {CARD_IQ_QUIZ_QUESTIONS.length}
          </span>
        </div>

        <p className="text-[15.5px] font-medium text-[#1A1D21] leading-snug">
          {q.question}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {q.options.map((opt, idx) => {
            const isPicked = selectedOption === idx;
            const isRightOption = idx === q.correctIndex;

            let styleClass =
              "bg-[#FAF9F6] border-[#E4E4DF] text-[#1A1D21] hover:border-[#0F5C4D]/50";
            if (isAnswered) {
              if (isRightOption) {
                styleClass = "bg-[#EEF5F2] border-[#0F5C4D] text-[#0F5C4D] font-medium";
              } else if (isPicked) {
                styleClass = "bg-[#FDF2F2] border-[#991B1B]/45 text-[#991B1B]";
              } else {
                styleClass = "bg-[#FAF9F6] border-[#E4E4DF] text-[#717882] opacity-75";
              }
            }

            return (
              <button
                key={opt}
                type="button"
                disabled={isAnswered}
                onClick={() => handleChoose(idx)}
                className={`text-left px-3.5 py-2.5 rounded-xl border text-[13.5px] flex items-center justify-between gap-2 transition-colors ${
                  isAnswered ? "cursor-default" : "cursor-pointer"
                } ${styleClass}`}
              >
                <span>{opt}</span>
                {isAnswered && isRightOption && (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0F5C4D]" />
                )}
                {isAnswered && isPicked && !isRightOption && (
                  <XCircle className="w-4 h-4 shrink-0 text-[#991B1B]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Answer Reveal */}
      {isAnswered && (
        <div
          className={`rounded-xl border p-4 space-y-2.5 ${
            isCorrect
              ? "bg-[#EEF5F2]/70 border-[#CBE0D7]"
              : "bg-[#FEF6EA] border-[#F2D7B4]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-[13px] font-medium ${
                isCorrect ? "text-[#0F5C4D]" : "text-[#9A5B13]"
              }`}
            >
              {isCorrect
                ? "Spot on! You dodged the MITC trap."
                : "Gotcha! That's one of India's costliest MITC traps."}
            </span>
            <span className="text-[11.5px] font-medium bg-white px-2.5 py-0.5 rounded border border-[#E4E4DF] text-[#1A1D21] tabular-nums">
              Impact: {q.rupeeImpact}
            </span>
          </div>
          <p className="text-[13px] text-[#4B525C] leading-relaxed">{q.explanation}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Link
              href={q.webHref}
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0F5C4D] hover:underline"
            >
              <span>Explore Live Tool</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#0F5C4D] hover:bg-[#0B473B] text-white px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Next Trap Question →</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
