import React, { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  RotateCcw,
  Share2,
  XCircle,
} from 'lucide-react-native';
import { CARD_IQ_QUIZ_QUESTIONS } from '../lib/interactiveTools';
import { LedgerTheme } from '../lib/theme';
import { ScalePressable } from './MotionPrimitives';
import { useCompare } from './CompareContext';

export function CardIqQuizMobile() {
  const router = useRouter();
  const { quizStats, recordQuizAttempt } = useCompare();
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  const q = CARD_IQ_QUIZ_QUESTIONS[questionIdx % CARD_IQ_QUIZ_QUESTIONS.length];
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === q.correctIndex;

  const handleChoose = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    recordQuizAttempt(idx === q.correctIndex);
  };

  const handleNext = () => {
    setSelectedOption(null);
    setQuestionIdx((prev) => (prev + 1) % CARD_IQ_QUIZ_QUESTIONS.length);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `I'm on a ${quizStats.streak}🔥 streak (${quizStats.correct}/${quizStats.answered} right) on the Indian Credit Card MITC & MCC Trap Quiz! Try beating MCC 5094 & Priority Pass traps on https://card.cogify.me`,
      });
    } catch {
      // ignore cancelled share
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.badge}>
          <Award size={13} color={LedgerTheme.colors.accent} />
          <Text style={styles.badgeText}>60-Sec MITC Trap Quiz</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.streakPill}>
            <Flame size={13} color={LedgerTheme.colors.warn} />
            <Text style={styles.streakText}>
              {quizStats.streak} (Best {quizStats.bestStreak})
            </Text>
          </View>
          <ScalePressable onPress={handleShare} style={styles.shareBtn} hitSlop={8}>
            <Share2 size={14} color={LedgerTheme.colors.accent} />
          </ScalePressable>
        </View>
      </View>

      <View style={styles.rowBetween}>
        <Text style={styles.qTag}>{q.tag}</Text>
        <Text style={styles.qCounter}>
          {(questionIdx % CARD_IQ_QUIZ_QUESTIONS.length) + 1} / {CARD_IQ_QUIZ_QUESTIONS.length}
        </Text>
      </View>

      <Text style={styles.questionText}>{q.question}</Text>

      <View style={{ gap: 8 }}>
        {q.options.map((opt, idx) => {
          const isPicked = selectedOption === idx;
          const isRight = idx === q.correctIndex;
          return (
            <ScalePressable
              key={opt}
              disabled={isAnswered}
              onPress={() => handleChoose(idx)}
              style={[
                styles.optBtn,
                isAnswered && isRight && styles.optBtnCorrect,
                isAnswered && isPicked && !isRight && styles.optBtnWrong,
              ]}
            >
              <Text
                style={[
                  styles.optText,
                  isAnswered && isRight && { color: LedgerTheme.colors.accent, fontWeight: '600' },
                  isAnswered && isPicked && !isRight && { color: LedgerTheme.colors.danger },
                ]}
              >
                {opt}
              </Text>
              {isAnswered && isRight && (
                <CheckCircle2 size={16} color={LedgerTheme.colors.accent} />
              )}
              {isAnswered && isPicked && !isRight && (
                <XCircle size={16} color={LedgerTheme.colors.danger} />
              )}
            </ScalePressable>
          );
        })}
      </View>

      {isAnswered && (
        <View
          style={[
            styles.explainBox,
            isCorrect ? styles.explainBoxOk : styles.explainBoxWarn,
          ]}
        >
          <View style={styles.rowBetween}>
            <Text
              style={[
                styles.explainHeadline,
                { color: isCorrect ? LedgerTheme.colors.accent : LedgerTheme.colors.warn },
              ]}
            >
              {isCorrect ? 'Spot on!' : 'Costly MITC Trap!'}
            </Text>
            <Text style={styles.impactBadge}>{q.rupeeImpact}</Text>
          </View>
          <Text style={styles.explainText}>{q.explanation}</Text>
          <View style={styles.rowBetween}>
            <ScalePressable
              onPress={() => router.push(q.mobileRoute as never)}
              style={styles.toolLinkRow}
            >
              <Text style={styles.toolLinkText}>Open Live Tool</Text>
              <ArrowRight size={14} color={LedgerTheme.colors.accent} />
            </ScalePressable>

            <ScalePressable onPress={handleNext} style={styles.nextBtn}>
              <RotateCcw size={13} color="#FFFFFF" />
              <Text style={styles.nextBtnText}>Next Question</Text>
            </ScalePressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: LedgerTheme.colors.surface,
    borderRadius: LedgerTheme.radius.lg,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 16,
    gap: 11,
    ...LedgerTheme.shadow.card,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: LedgerTheme.colors.tintPrimary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: LedgerTheme.colors.accent,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: LedgerTheme.colors.tintWarn,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  streakText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: LedgerTheme.colors.warn,
    fontVariant: ['tabular-nums'],
  },
  shareBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: LedgerTheme.colors.tintPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qTag: {
    fontSize: 11.5,
    fontWeight: '600',
    color: LedgerTheme.colors.warn,
  },
  qCounter: {
    fontSize: 11.5,
    color: LedgerTheme.colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  questionText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  optBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: LedgerTheme.colors.canvas,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optBtnCorrect: {
    backgroundColor: LedgerTheme.colors.tintPrimary,
    borderColor: LedgerTheme.colors.accent,
  },
  optBtnWrong: {
    backgroundColor: LedgerTheme.colors.tintDanger,
    borderColor: LedgerTheme.colors.danger,
  },
  optText: {
    flex: 1,
    fontSize: 13.5,
    color: LedgerTheme.colors.inkPrimary,
  },
  explainBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  explainBoxOk: {
    backgroundColor: LedgerTheme.colors.tintPrimary,
    borderColor: LedgerTheme.colors.tintBorder,
  },
  explainBoxWarn: {
    backgroundColor: LedgerTheme.colors.tintWarn,
    borderColor: '#E9D5B5',
  },
  explainHeadline: {
    fontSize: 13,
    fontWeight: '600',
  },
  impactBadge: {
    fontSize: 11,
    fontWeight: '500',
    color: LedgerTheme.colors.inkPrimary,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  explainText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: LedgerTheme.colors.inkSecondary,
  },
  toolLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toolLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: LedgerTheme.colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  nextBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#FFFFFF',
  },
});
