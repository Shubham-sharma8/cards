"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

export interface CompareSelection {
  card_id: string;
  card_name: string;
  bank: string;
  bank_slug: string;
  card_slug: string;
  annual_fee_inr: number;
  overall_rating: number;
}

export type UsageCounterField =
  | "usedDomesticLounge"
  | "usedInternationalLounge"
  | "usedGolfGames"
  | "usedGolfLessons";

export interface WalletCardMeta {
  last4Digits?: string;
  nickname?: string;
  renewalDate?: string;
  isLTF?: boolean;
  usedDomesticLounge?: number;
  usedInternationalLounge?: number;
  usedGolfGames?: number;
  usedGolfLessons?: number;
  billDueDay?: number;
  paidCycleKey?: string;
  annualSpendLoggedInr?: number;
  quarterlySpendLoggedInr?: number;
  monthlyCapUsedInr?: number;
  pointsBalance?: number;
  creditLimitInr?: number;
}

export interface QuizStats {
  streak: number;
  bestStreak: number;
  answered: number;
  correct: number;
}

interface CompareContextValue {
  items: CompareSelection[];
  toggleItem: (card: CompareSelection) => void;
  removeItem: (cardId: string) => void;
  clearAll: () => void;
  isSelected: (cardId: string) => boolean;
  savedIds: string[];
  toggleSaved: (cardId: string) => void;
  isSaved: (cardId: string) => boolean;
  clearSaved: () => void;
  ownedIds: string[];
  toggleOwned: (cardId: string, last4Digits?: string) => void;
  isOwned: (cardId: string) => boolean;
  setOwnedIds: React.Dispatch<React.SetStateAction<string[]>>;
  moveOwnedCard: (cardId: string, direction: "up" | "down") => void;
  clearOwned: () => void;
  walletMeta: Record<string, WalletCardMeta>;
  updateWalletMeta: (cardId: string, patch: Partial<WalletCardMeta>) => void;
  incrementUsage: (cardId: string, field: UsageCounterField, delta: number) => void;
  resetUsageCycle: (cardId?: string) => void;
  logSpendToWalletCard: (cardId: string, amountInr: number) => void;
  toggleBillPaidForCurrentMonth: (cardId: string, cycleKey: string) => void;
  savedOfferIds: string[];
  toggleSavedOffer: (offerId: string) => void;
  quizStats: QuizStats;
  recordQuizAttempt: (isCorrect: boolean) => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);
const STORAGE_KEY = "cardledger_compare_v1";
const SAVED_STORAGE_KEY = "cardledger_saved_v1";
const OWNED_STORAGE_KEY = "cardledger_owned_v1";
const WALLET_META_STORAGE_KEY = "cardify_wallet_meta_v1";
const SAVED_OFFERS_STORAGE_KEY = "cardify_saved_offers_v1";
const QUIZ_STATS_STORAGE_KEY = "cardify_quiz_stats_v1";

const EMPTY_ITEMS: CompareSelection[] = [];
const EMPTY_IDS: string[] = [];
const EMPTY_META: Record<string, WalletCardMeta> = {};
const EMPTY_QUIZ: QuizStats = { streak: 0, bestStreak: 0, answered: 0, correct: 0 };
const emptySubscribe = () => () => {};

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [rawItems, setItems] = useState<CompareSelection[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.slice(0, 3);
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [rawSavedIds, setSavedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === "string").slice(0, 40);
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [rawOwnedIds, setOwnedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(OWNED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === "string").slice(0, 25);
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [rawWalletMeta, setWalletMeta] = useState<Record<string, WalletCardMeta>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = window.localStorage.getItem(WALLET_META_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") return parsed as Record<string, WalletCardMeta>;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  const [rawSavedOfferIds, setSavedOfferIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem(SAVED_OFFERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === "string");
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [rawQuizStats, setQuizStats] = useState<QuizStats>(() => {
    if (typeof window === "undefined") return EMPTY_QUIZ;
    try {
      const saved = window.localStorage.getItem(QUIZ_STATS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          return {
            streak: Number(parsed.streak) || 0,
            bestStreak: Number(parsed.bestStreak) || 0,
            answered: Number(parsed.answered) || 0,
            correct: Number(parsed.correct) || 0,
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return EMPTY_QUIZ;
  });

  const items = isHydrated ? rawItems : EMPTY_ITEMS;
  const savedIds = isHydrated ? rawSavedIds : EMPTY_IDS;
  const ownedIds = isHydrated ? rawOwnedIds : EMPTY_IDS;
  const walletMeta = isHydrated ? rawWalletMeta : EMPTY_META;
  const savedOfferIds = isHydrated ? rawSavedOfferIds : EMPTY_IDS;
  const quizStats = isHydrated ? rawQuizStats : EMPTY_QUIZ;

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(WALLET_META_STORAGE_KEY, JSON.stringify(rawWalletMeta));
    } catch {
      // ignore storage errors
    }
  }, [isHydrated, rawWalletMeta]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(SAVED_OFFERS_STORAGE_KEY, JSON.stringify(rawSavedOfferIds));
    } catch {
      // ignore storage errors
    }
  }, [isHydrated, rawSavedOfferIds]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(QUIZ_STATS_STORAGE_KEY, JSON.stringify(rawQuizStats));
    } catch {
      // ignore storage errors
    }
  }, [isHydrated, rawQuizStats]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rawItems));
    } catch {
      // ignore storage errors
    }
  }, [isHydrated, rawItems]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(rawSavedIds));
    } catch {
      // ignore storage errors
    }
  }, [isHydrated, rawSavedIds]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(OWNED_STORAGE_KEY, JSON.stringify(rawOwnedIds));
    } catch {
      // ignore storage errors
    }
  }, [isHydrated, rawOwnedIds]);

  const toggleItem = (card: CompareSelection) => {
    setItems((prev) => {
      const exists = prev.some((c) => c.card_id === card.card_id);
      if (exists) return prev.filter((c) => c.card_id !== card.card_id);
      if (prev.length >= 3) {
        return [...prev.slice(1), card];
      }
      return [...prev, card];
    });
  };

  const removeItem = (cardId: string) => {
    setItems((prev) => prev.filter((c) => c.card_id !== cardId));
  };

  const clearAll = () => setItems([]);

  const isSelected = (cardId: string) => items.some((c) => c.card_id === cardId);

  const toggleSaved = (cardId: string) => {
    setSavedIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [cardId, ...prev].slice(0, 40)
    );
  };

  const isSaved = (cardId: string) => savedIds.includes(cardId);

  const clearSaved = () => setSavedIds([]);

  const updateWalletMeta = (cardId: string, patch: Partial<WalletCardMeta>) => {
    setWalletMeta((prev) => ({
      ...prev,
      [cardId]: {
        ...(prev[cardId] ?? {}),
        ...patch,
      },
    }));
  };

  const toggleOwned = (cardId: string, last4Digits?: string) => {
    setOwnedIds((prev) => {
      const exists = prev.includes(cardId);
      if (!exists && last4Digits) {
        updateWalletMeta(cardId, { last4Digits: last4Digits.replace(/\D/g, "").slice(0, 4) });
      }
      return exists ? prev.filter((id) => id !== cardId) : [...prev, cardId].slice(0, 25);
    });
  };

  const isOwned = (cardId: string) => ownedIds.includes(cardId);

  const moveOwnedCard = (cardId: string, direction: "up" | "down") => {
    setOwnedIds((prev) => {
      const idx = prev.indexOf(cardId);
      if (idx === -1) return prev;
      const target = direction === "up" ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const incrementUsage = (cardId: string, field: UsageCounterField, delta: number) => {
    setWalletMeta((prev) => {
      const cur = prev[cardId] ?? {};
      const currentVal = typeof cur[field] === "number" ? cur[field] : 0;
      const nextVal = Math.max(0, Math.min(99, currentVal + delta));
      return {
        ...prev,
        [cardId]: {
          ...cur,
          [field]: nextVal,
        },
      };
    });
  };

  const resetUsageCycle = (cardId?: string) => {
    setWalletMeta((prev) => {
      const next: Record<string, WalletCardMeta> = {};
      if (cardId) {
        Object.assign(next, prev);
        next[cardId] = {
          ...(prev[cardId] ?? {}),
          usedDomesticLounge: 0,
          usedInternationalLounge: 0,
          usedGolfGames: 0,
          usedGolfLessons: 0,
          monthlyCapUsedInr: 0,
        };
      } else {
        for (const [id, meta] of Object.entries(prev)) {
          next[id] = {
            ...meta,
            usedDomesticLounge: 0,
            usedInternationalLounge: 0,
            usedGolfGames: 0,
            usedGolfLessons: 0,
            monthlyCapUsedInr: 0,
          };
        }
      }
      return next;
    });
  };

  const logSpendToWalletCard = (cardId: string, amountInr: number) => {
    const clean = Math.max(0, Math.round(amountInr));
    if (clean <= 0) return;
    setWalletMeta((prev) => {
      const cur = prev[cardId] ?? {};
      return {
        ...prev,
        [cardId]: {
          ...cur,
          annualSpendLoggedInr: (cur.annualSpendLoggedInr ?? 0) + clean,
          quarterlySpendLoggedInr: (cur.quarterlySpendLoggedInr ?? 0) + clean,
          monthlyCapUsedInr: (cur.monthlyCapUsedInr ?? 0) + clean,
        },
      };
    });
  };

  const toggleBillPaidForCurrentMonth = (cardId: string, cycleKey: string) => {
    setWalletMeta((prev) => {
      const cur = prev[cardId] ?? {};
      const isPaid = cur.paidCycleKey === cycleKey;
      return {
        ...prev,
        [cardId]: {
          ...cur,
          paidCycleKey: isPaid ? undefined : cycleKey,
        },
      };
    });
  };

  const toggleSavedOffer = (offerId: string) => {
    setSavedOfferIds((prev) =>
      prev.includes(offerId) ? prev.filter((id) => id !== offerId) : [offerId, ...prev]
    );
  };

  const recordQuizAttempt = (isCorrect: boolean) => {
    setQuizStats((prev) => {
      const nextStreak = isCorrect ? prev.streak + 1 : 0;
      return {
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        answered: prev.answered + 1,
        correct: prev.correct + (isCorrect ? 1 : 0),
      };
    });
  };

  const clearOwned = () => setOwnedIds([]);

  return (
    <CompareContext.Provider
      value={{
        items,
        toggleItem,
        removeItem,
        clearAll,
        isSelected,
        savedIds,
        toggleSaved,
        isSaved,
        clearSaved,
        ownedIds,
        toggleOwned,
        isOwned,
        setOwnedIds,
        moveOwnedCard,
        clearOwned,
        walletMeta,
        updateWalletMeta,
        incrementUsage,
        resetUsageCycle,
        logSpendToWalletCard,
        toggleBillPaidForCurrentMonth,
        savedOfferIds,
        toggleSavedOffer,
        quizStats,
        recordQuizAttempt,
      }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error("useCompare must be used inside CompareProvider");
  }
  return ctx;
}
