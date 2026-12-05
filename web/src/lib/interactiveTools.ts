import type { CardExclusionGuide, CardSummaryItem, SpendCategoryKey } from "./types";
import { cappedMonthlyCategoryReward } from "./advisor";
import { isCardDiscontinuedForNewApplicants } from "./legacyCards";

export interface WalletMetaSnapshot {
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

/* ============================================================================
 * 1. BILLING DUE DATE COUNTDOWN & WALLET COMMAND SUMMARY
 * ============================================================================ */

export function getCurrentBillingCycleKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export interface DueDateStatus {
  cycleKey: string;
  isPaidThisMonth: boolean;
  daysUntilDue: number | null;
  statusLabel: string;
  urgency: "paid" | "urgent" | "soon" | "calm" | "unset";
}

export function computeDueDateCountdown(
  billDueDay?: number,
  paidCycleKey?: string,
  now: Date = new Date()
): DueDateStatus {
  const cycleKey = getCurrentBillingCycleKey(now);
  const isPaidThisMonth = Boolean(paidCycleKey && paidCycleKey === cycleKey);

  if (!billDueDay || billDueDay < 1 || billDueDay > 31) {
    return {
      cycleKey,
      isPaidThisMonth,
      daysUntilDue: null,
      statusLabel: isPaidThisMonth ? "Paid this month" : "Set due day",
      urgency: isPaidThisMonth ? "paid" : "unset",
    };
  }

  if (isPaidThisMonth) {
    return {
      cycleKey,
      isPaidThisMonth: true,
      daysUntilDue: null,
      statusLabel: `Paid · Day ${billDueDay}`,
      urgency: "paid",
    };
  }

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysInThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const clampedThisMonth = Math.min(billDueDay, daysInThisMonth);
  let targetDate = new Date(now.getFullYear(), now.getMonth(), clampedThisMonth);

  if (targetDate.getTime() < todayStart.getTime()) {
    const daysInNextMonth = new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate();
    const clampedNextMonth = Math.min(billDueDay, daysInNextMonth);
    targetDate = new Date(now.getFullYear(), now.getMonth() + 1, clampedNextMonth);
  }

  const diffDays = Math.round((targetDate.getTime() - todayStart.getTime()) / 86_400_000);
  const urgency: DueDateStatus["urgency"] =
    diffDays <= 3 ? "urgent" : diffDays <= 7 ? "soon" : "calm";
  const statusLabel =
    diffDays === 0
      ? "Due TODAY!"
      : diffDays === 1
        ? "Due tomorrow"
        : `Due in ${diffDays}d (Day ${billDueDay})`;

  return {
    cycleKey,
    isPaidThisMonth: false,
    daysUntilDue: diffDays,
    statusLabel,
    urgency,
  };
}

export function estimatePointUnitValueInr(card: CardSummaryItem): {
  cashPerPt: number;
  travelPerPt: number;
} {
  const slug = `${card.card_id} ${card.card_name}`.toLowerCase();
  if (slug.includes("infinia") || slug.includes("diners club black") || slug.includes("bizblack")) {
    return { cashPerPt: 0.3, travelPerPt: 1.0 };
  }
  if (slug.includes("emeralde private")) {
    return { cashPerPt: 1.0, travelPerPt: 1.0 };
  }
  if (slug.includes("atlas")) {
    return { cashPerPt: 1.0, travelPerPt: 3.6 };
  }
  if (slug.includes("travelone") || slug.includes("premier")) {
    return { cashPerPt: 0.35, travelPerPt: 1.8 };
  }
  if (slug.includes("regalia gold")) {
    return { cashPerPt: 0.2, travelPerPt: 0.65 };
  }
  if (slug.includes("amex") || slug.includes("american express") || slug.includes("membership rewards")) {
    return { cashPerPt: 0.25, travelPerPt: 0.7 };
  }
  if (slug.includes("magnus")) {
    return { cashPerPt: 0.2, travelPerPt: 0.8 };
  }
  if (slug.includes("tata neu") || slug.includes("cashback") || slug.includes("amazon pay")) {
    return { cashPerPt: 1.0, travelPerPt: 1.0 };
  }
  return { cashPerPt: 0.25, travelPerPt: 0.5 };
}

export interface WalletCommandSummary {
  urgentBillsCount: number;
  unpaidConfiguredBillsCount: number;
  nextDueCardName: string | null;
  nextDueDays: number | null;
  totalPointsCount: number;
  pointsCashValueInr: number;
  pointsTravelValueInr: number;
  totalCreditLimitInr: number;
  totalMonthlyLoggedInr: number;
  cibilUtilizationPct: number | null;
  cibilHealthStatus: "healthy" | "moderate" | "high" | "unset";
  waiverUnlockedCount: number;
}

export function computeWalletCommandSummary(
  ownedCards: CardSummaryItem[],
  walletMeta: Record<string, WalletMetaSnapshot>,
  now: Date = new Date()
): WalletCommandSummary {
  let urgentBillsCount = 0;
  let unpaidConfiguredBillsCount = 0;
  let nextDueCardName: string | null = null;
  let nextDueDays: number | null = null;
  let totalPointsCount = 0;
  let pointsCashValueInr = 0;
  let pointsTravelValueInr = 0;
  let totalCreditLimitInr = 0;
  let totalMonthlyLoggedInr = 0;
  let waiverUnlockedCount = 0;

  for (const card of ownedCards) {
    const meta = walletMeta[card.card_id] ?? {};
    const due = computeDueDateCountdown(meta.billDueDay, meta.paidCycleKey, now);
    if (!due.isPaidThisMonth && due.daysUntilDue !== null) {
      unpaidConfiguredBillsCount += 1;
      if (due.daysUntilDue <= 5) urgentBillsCount += 1;
      if (nextDueDays === null || due.daysUntilDue < nextDueDays) {
        nextDueDays = due.daysUntilDue;
        nextDueCardName = meta.nickname || card.card_name;
      }
    }

    const pts = Math.max(0, meta.pointsBalance ?? 0);
    if (pts > 0) {
      const unit = estimatePointUnitValueInr(card);
      totalPointsCount += pts;
      pointsCashValueInr += Math.round(pts * unit.cashPerPt);
      pointsTravelValueInr += Math.round(pts * unit.travelPerPt);
    }

    if (meta.creditLimitInr && meta.creditLimitInr > 0) {
      totalCreditLimitInr += meta.creditLimitInr;
    }
    totalMonthlyLoggedInr += Math.max(0, meta.monthlyCapUsedInr ?? 0);

    const waiverTarget = card.fee_waiver_spend_inr ?? null;
    if (
      waiverTarget &&
      waiverTarget > 0 &&
      (meta.annualSpendLoggedInr ?? 0) >= waiverTarget
    ) {
      waiverUnlockedCount += 1;
    }
  }

  const cibilUtilizationPct =
    totalCreditLimitInr > 0
      ? Number(((totalMonthlyLoggedInr / totalCreditLimitInr) * 100).toFixed(1))
      : null;

  const cibilHealthStatus: WalletCommandSummary["cibilHealthStatus"] =
    cibilUtilizationPct === null
      ? "unset"
      : cibilUtilizationPct <= 30
        ? "healthy"
        : cibilUtilizationPct <= 50
          ? "moderate"
          : "high";

  return {
    urgentBillsCount,
    unpaidConfiguredBillsCount,
    nextDueCardName,
    nextDueDays,
    totalPointsCount,
    pointsCashValueInr,
    pointsTravelValueInr,
    totalCreditLimitInr,
    totalMonthlyLoggedInr,
    cibilUtilizationPct,
    cibilHealthStatus,
    waiverUnlockedCount,
  };
}

/* ============================================================================
 * 2. LIVE "SWIPE RIGHT NOW" CHECKOUT CO-PILOT ENGINE
 * ============================================================================ */

export interface LiveSwipeScenario {
  id: string;
  label: string;
  shortLabel: string;
  mccBadge: string;
  spendCategory: SpendCategoryKey;
  defaultAmountInr: number;
  trapWarning: string | null;
}

export const LIVE_SWIPE_SCENARIOS: LiveSwipeScenario[] = [
  {
    id: "online_cart",
    label: "Amazon / Flipkart / Online Cart",
    shortLabel: "Online Cart",
    mccBadge: "MCC 5262 / 5399",
    spendCategory: "amazon_flipkart_myntra",
    defaultAmountInr: 5000,
    trapWarning: "Watch monthly cashback caps (₹5,000/mo on SBI Cashback, ₹1,000/mo on Millennia).",
  },
  {
    id: "food_delivery",
    label: "Swiggy / Zomato / Dining Out",
    shortLabel: "Dining & Food",
    mccBadge: "MCC 5812 / 5814",
    spendCategory: "dining_swiggy_zomato",
    defaultAmountInr: 1200,
    trapWarning: "HSBC Live+ caps 10% at ₹1,000/cycle across dining + grocery combined.",
  },
  {
    id: "quick_grocery",
    label: "Blinkit / Zepto / BigBasket / DMart",
    shortLabel: "Groceries",
    mccBadge: "MCC 5411",
    spendCategory: "groceries_quick_commerce",
    defaultAmountInr: 2500,
    trapWarning: "BOBCARD excludes MCC 5411 supermarkets on core variants eff Apr 2026.",
  },
  {
    id: "upi_qr",
    label: "UPI Scan & Pay (Merchant QR)",
    shortLabel: "UPI QR",
    mccBadge: "RuPay UPI",
    spendCategory: "upi_scan_and_pay",
    defaultAmountInr: 800,
    trapWarning: "Only RuPay credit cards work on UPI QR; check ₹50–₹100 minimum txn thresholds.",
  },
  {
    id: "jewellery",
    label: "Gold / Tanishq / Jewellery",
    shortLabel: "Jewellery",
    mccBadge: "MCC 5094 · Trap",
    spendCategory: "offline_general_other",
    defaultAmountInr: 50000,
    trapWarning: "SBI Cashback, Amazon Pay ICICI, Flipkart Axis & Swiggy HDFC pay 0% on MCC 5094 Jewellery!",
  },
  {
    id: "utilities",
    label: "Electricity / Broadband / Airtel",
    shortLabel: "Utilities",
    mccBadge: "MCC 4900",
    spendCategory: "utilities_bills_telecom",
    defaultAmountInr: 4000,
    trapWarning: "Exceeding ₹50k/mo utilities attracts a 1% + GST surcharge on most banks.",
  },
  {
    id: "insurance",
    label: "LIC / Health / Motor Insurance",
    shortLabel: "Insurance",
    mccBadge: "MCC 6300 · Trap",
    spendCategory: "insurance",
    defaultAmountInr: 25000,
    trapWarning: "Most cashback & travel cards exclude MCC 6300; Tata Neu, ICICI EPM &LIC Axis still earn.",
  },
  {
    id: "tax_govt",
    label: "Income Tax / Advance Tax / GST",
    shortLabel: "Tax & Govt",
    mccBadge: "MCC 9311 · Trap",
    spendCategory: "education_rent_govt",
    defaultAmountInr: 50000,
    trapWarning: "TIN 2.0 charges ~0.80%+GST PG fee; HDFC BizBlack earns 5X (16.5%) while 95% of cards earn ₹0.",
  },
  {
    id: "education_rent",
    label: "School Tuition / House Rent",
    shortLabel: "Rent & Edu",
    mccBadge: "MCC 8299 / 6513",
    spendCategory: "education_rent_govt",
    defaultAmountInr: 30000,
    trapWarning: "Third-party rent/edu apps trigger a 1% + 18% GST bank fee; direct school POS avoids bank fee.",
  },
  {
    id: "flights_hotels",
    label: "Flights & Hotels Booking",
    shortLabel: "Travel",
    mccBadge: "MCC 4511 / 7011",
    spendCategory: "travel_flights_hotels",
    defaultAmountInr: 18000,
    trapWarning: "Axis Atlas earns 5 EM/₹100 ONLY on direct airline/hotel MCCs — avoid OTA aggregators!",
  },
  {
    id: "forex_intl",
    label: "International POS / USD SaaS",
    shortLabel: "Intl Forex",
    mccBadge: "Foreign Currency",
    spendCategory: "international_forex_net_of_markup",
    defaultAmountInr: 20000,
    trapWarning: "Standard 3.5% + 18% GST = 4.13% hidden FX fee! Zero-forex cards save ₹826 per ₹20k swipe.",
  },
  {
    id: "fuel_pump",
    label: "Petrol / Diesel Station",
    shortLabel: "Fuel",
    mccBadge: "MCC 5541",
    spendCategory: "fuel",
    defaultAmountInr: 3000,
    trapWarning: "Stay inside ₹400–₹4,000 txn slab so 1% fuel surcharge waiver triggers cleanly.",
  },
];

export interface SingleSwipeCardVerdict {
  card: CardSummaryItem;
  last4Digits?: string;
  netRewardInr: number;
  effectivePct: number;
  surchargeInr: number;
  note: string;
  isExcludedTrap: boolean;
  capRemainingBeforeInr: number | null;
}

export interface LiveCheckoutResult {
  scenario: LiveSwipeScenario;
  amountInr: number;
  walletBest: SingleSwipeCardVerdict | null;
  walletRunnerUp: SingleSwipeCardVerdict | null;
  allWalletRanked: SingleSwipeCardVerdict[];
  marketBest: SingleSwipeCardVerdict | null;
  missedInrVsMarket: number;
}

function scoreCardForLiveScenario(
  card: CardSummaryItem,
  scenario: LiveSwipeScenario,
  amountInr: number,
  meta?: WalletMetaSnapshot
): SingleSwipeCardVerdict {
  const idLower = `${card.card_id} ${card.card_name}`.toLowerCase();
  const alreadyUsedSpend = Math.max(0, meta?.monthlyCapUsedInr ?? 0);

  // Special MCC 5094 Jewellery modeling
  if (scenario.id === "jewellery") {
    const jewelleryBlocked =
      idLower.includes("cashback sbi") ||
      idLower.includes("sbi_cashback") ||
      idLower.includes("amazon pay") ||
      idLower.includes("flipkart axis") ||
      idLower.includes("swiggy");
    if (jewelleryBlocked) {
      return {
        card,
        last4Digits: meta?.last4Digits,
        netRewardInr: 0,
        effectivePct: 0,
        surchargeInr: 0,
        note: "0% — Excluded under MCC 5094 Jewellery in MITC",
        isExcludedTrap: true,
        capRemainingBeforeInr: null,
      };
    }
    if (idLower.includes("tata neu infinity")) {
      const rw = Math.round(amountInr * 0.05);
      return {
        card,
        last4Digits: meta?.last4Digits,
        netRewardInr: rw,
        effectivePct: 5.0,
        surchargeInr: 0,
        note: "5% NeuCoins at Tanishq (up to Tanishq cap)",
        isExcludedTrap: false,
        capRemainingBeforeInr: null,
      };
    }
    if (idLower.includes("platinum travel")) {
      const milestoneEq = Math.round(amountInr * 0.065);
      return {
        card,
        last4Digits: meta?.last4Digits,
        netRewardInr: milestoneEq,
        effectivePct: 6.5,
        surchargeInr: 0,
        note: "Counts toward ₹4L Amex Milestone (~6.5% blended value)",
        isExcludedTrap: false,
        capRemainingBeforeInr: null,
      };
    }
  }

  // Special MCC 9311 Income Tax / GST modeling
  if (scenario.id === "tax_govt") {
    const portalFee = Math.round(amountInr * 0.0094); // ~0.80% + 18% GST TIN 2.0 card PG fee
    if (idLower.includes("bizblack")) {
      const gross = Math.min(amountInr * 0.165, 7500);
      const net = Math.round(gross - portalFee);
      return {
        card,
        last4Digits: meta?.last4Digits,
        netRewardInr: net,
        effectivePct: Number(((net / Math.max(1, amountInr)) * 100).toFixed(2)),
        surchargeInr: portalFee,
        note: `5X BizBlack Tax Points minus ~₹${portalFee.toLocaleString("en-IN")} TIN 2.0 PG fee`,
        isExcludedTrap: false,
        capRemainingBeforeInr: 7500,
      };
    }
    if (idLower.includes("platinum travel")) {
      const gross = Math.round(amountInr * 0.06);
      const net = gross - portalFee;
      return {
        card,
        last4Digits: meta?.last4Digits,
        netRewardInr: net,
        effectivePct: Number(((net / Math.max(1, amountInr)) * 100).toFixed(2)),
        surchargeInr: portalFee,
        note: `Counts toward ₹4L Amex Milestone (net of ~₹${portalFee.toLocaleString("en-IN")} PG fee)`,
        isExcludedTrap: false,
        capRemainingBeforeInr: null,
      };
    }
  }

  // RuPay UPI check
  if (scenario.id === "upi_qr" && !card.filter_tags.is_rupay_upi) {
    return {
      card,
      last4Digits: meta?.last4Digits,
      netRewardInr: 0,
      effectivePct: 0,
      surchargeInr: 0,
      note: "Not a RuPay UPI credit card — cannot scan UPI merchant QR",
      isExcludedTrap: true,
      capRemainingBeforeInr: null,
    };
  }

  // Evaluate standard category reward factoring in already-used monthly spend
  const beforeEval = cappedMonthlyCategoryReward(card, scenario.spendCategory, alreadyUsedSpend);
  const afterEval = cappedMonthlyCategoryReward(
    card,
    scenario.spendCategory,
    alreadyUsedSpend + amountInr
  );
  const incrementalReward = Math.round((afterEval.monthlyReward - beforeEval.monthlyReward) * 100) / 100;

  let surchargeInr = 0;
  if (scenario.id === "education_rent") {
    surchargeInr = Math.round(amountInr * 0.0118);
  }

  const netRewardInr = Math.round(incrementalReward - surchargeInr);
  const effectivePct =
    amountInr > 0 ? Number(((netRewardInr / amountInr) * 100).toFixed(2)) : 0;

  const capRemainingBeforeInr =
    afterEval.monthlyCapInr !== null
      ? Math.max(0, Math.round(afterEval.monthlyCapInr - beforeEval.monthlyReward))
      : null;

  let note = "";
  const isExcludedTrap = afterEval.headlinePct <= 0 && scenario.id !== "forex_intl";

  if (scenario.id === "forex_intl") {
    const fxPct = card.forex_markup_pct ?? (card.filter_tags.zero_forex ? 0 : 3.5);
    const fxWithGst = Number((fxPct * 1.18).toFixed(2));
    note =
      fxPct === 0
        ? `0% Forex Markup! Saves ~4.13% (₹${Math.round(amountInr * 0.0413).toLocaleString("en-IN")}) vs standard cards`
        : `${fxPct}% + GST (${fxWithGst}% FX markup) vs base rewards`;
  } else if (isExcludedTrap) {
    note = "0% — Excluded or no rewards in this spend category";
  } else if (afterEval.capped && capRemainingBeforeInr !== null) {
    note =
      capRemainingBeforeInr <= 0
        ? "Monthly accelerated cap already exhausted — earning fallback rate"
        : `Hits monthly cap (₹${afterEval.monthlyCapInr?.toLocaleString("en-IN")}/mo max)`;
  } else if (afterEval.monthlyCapInr) {
    note = `${afterEval.headlinePct.toFixed(1)}% rate · Cap ₹${afterEval.monthlyCapInr.toLocaleString("en-IN")}/mo`;
  } else {
    note = `${afterEval.headlinePct.toFixed(1)}% uncapped effective return`;
  }

  return {
    card,
    last4Digits: meta?.last4Digits,
    netRewardInr,
    effectivePct,
    surchargeInr,
    note,
    isExcludedTrap,
    capRemainingBeforeInr,
  };
}

export function evaluateLiveCheckoutSwipe(params: {
  scenarioId: string;
  amountInr: number;
  allCards: CardSummaryItem[];
  ownedIds: string[];
  walletMeta?: Record<string, WalletMetaSnapshot>;
}): LiveCheckoutResult {
  const scenario =
    LIVE_SWIPE_SCENARIOS.find((s) => s.id === params.scenarioId) ?? LIVE_SWIPE_SCENARIOS[0];
  const cleanAmt = Math.max(100, Math.round(params.amountInr || scenario.defaultAmountInr));
  const metaMap = params.walletMeta ?? {};

  const ownedSet = new Set(params.ownedIds);
  const ownedCards = params.allCards.filter((c) => ownedSet.has(c.card_id));

  const allWalletRanked = ownedCards
    .map((c) => scoreCardForLiveScenario(c, scenario, cleanAmt, metaMap[c.card_id]))
    .sort(
      (a, b) =>
        b.netRewardInr - a.netRewardInr || b.card.overall_rating - a.card.overall_rating
    );

  const marketCandidates = params.allCards
    .filter((c) => c.status === "active" && !isCardDiscontinuedForNewApplicants(c))
    .map((c) => scoreCardForLiveScenario(c, scenario, cleanAmt))
    .sort(
      (a, b) =>
        b.netRewardInr - a.netRewardInr || b.card.overall_rating - a.card.overall_rating
    );

  const walletBest = allWalletRanked[0] ?? null;
  const walletRunnerUp = allWalletRanked[1] ?? null;
  const marketBest = marketCandidates[0] ?? null;
  const missedInrVsMarket =
    marketBest && walletBest
      ? Math.max(0, marketBest.netRewardInr - walletBest.netRewardInr)
      : marketBest
        ? Math.max(0, marketBest.netRewardInr)
        : 0;

  return {
    scenario,
    amountInr: cleanAmt,
    walletBest,
    walletRunnerUp,
    allWalletRanked,
    marketBest,
    missedInrVsMarket,
  };
}

/* ============================================================================
 * 3. SMARTBUY / GYFTR VOUCHER & CONVENIENCE-FEE ARBITRAGE ENGINE
 * ============================================================================ */

export interface VoucherPortalProfile {
  id: string;
  name: string;
  cardName: string;
  portalLabel: string;
  grossReturnPctCash: number;
  grossReturnPctTravel: number;
  monthlyCapRewardInr: number;
  baseDirectSwipePct: number;
  notes: string;
}

export interface VoucherBrandProfile {
  id: string;
  name: string;
  convenienceFeePctBeforeGst: number;
  monthlyBrandLimitInr: number;
  notes: string;
}

export const VOUCHER_PORTAL_PROFILES: VoucherPortalProfile[] = [
  {
    id: "infinia_smartbuy",
    name: "HDFC Infinia · SmartBuy 5X",
    cardName: "HDFC Infinia Metal",
    portalLabel: "SmartBuy GyFTR (5X)",
    grossReturnPctCash: 5.0,
    grossReturnPctTravel: 16.5,
    monthlyCapRewardInr: 15000,
    baseDirectSwipePct: 3.3,
    notes: "5X = 16.5% on Flights/Hotels/Tanishq (₹1/RP) · Monthly accelerated cap 15,000 RP.",
  },
  {
    id: "dcb_smartbuy",
    name: "HDFC DCB Metal · SmartBuy 3X",
    cardName: "HDFC Diners Club Black Metal",
    portalLabel: "SmartBuy GyFTR (3X)",
    grossReturnPctCash: 3.0,
    grossReturnPctTravel: 10.0,
    monthlyCapRewardInr: 10000,
    baseDirectSwipePct: 3.3,
    notes: "3X = 10% on SmartBuy travel/partners · Daily/monthly accelerated caps apply.",
  },
  {
    id: "epm_ishop",
    name: "ICICI Emeralde Private · iShop 6X",
    cardName: "ICICI Emeralde Private Metal",
    portalLabel: "ICICI iShop Vouchers (6X)",
    grossReturnPctCash: 18.0,
    grossReturnPctTravel: 18.0,
    monthlyCapRewardInr: 18000,
    baseDirectSwipePct: 3.0,
    notes: "6X iShop = ~18% reward points redeemable 1:1 on flights, hotels & vouchers.",
  },
  {
    id: "regalia_gold_smartbuy",
    name: "HDFC Regalia Gold · SmartBuy 5X",
    cardName: "HDFC Regalia Gold",
    portalLabel: "SmartBuy GyFTR (5X)",
    grossReturnPctCash: 2.66,
    grossReturnPctTravel: 8.6,
    monthlyCapRewardInr: 5000,
    baseDirectSwipePct: 1.33,
    notes: "5X = 20 RP/₹150 (~6.6% SmartBuy flights / ~8.6% Accor transfer).",
  },
  {
    id: "amex_gold_multiplier",
    name: "Amex Gold Charge · 5X Multiplier",
    cardName: "Amex Gold Charge",
    portalLabel: "Amex Reward Multiplier (5X)",
    grossReturnPctCash: 3.3,
    grossReturnPctTravel: 8.5,
    monthlyCapRewardInr: 8000,
    baseDirectSwipePct: 1.4,
    notes: "10 MR per ₹100 + 1,000 bonus MR on 6 × ₹1,000/mo transactions!",
  },
  {
    id: "amex_mrcc_multiplier",
    name: "Amex MRCC · 2X + Milestone",
    cardName: "Amex Membership Rewards (MRCC)",
    portalLabel: "Reward Multiplier (2X + 4×₹1.5k)",
    grossReturnPctCash: 4.5,
    grossReturnPctTravel: 9.2,
    monthlyCapRewardInr: 5000,
    baseDirectSwipePct: 1.0,
    notes: "4 vouchers × ₹1,500 = ₹6,000 unlocks 1,000 MR monthly bonus (+1,000 MR at ₹20k).",
  },
  {
    id: "sbi_cashback_gc",
    name: "SBI Cashback · Direct Amazon/Park+",
    cardName: "Cashback SBI Card",
    portalLabel: "Amazon Gift Card / Park+ (5%)",
    grossReturnPctCash: 5.0,
    grossReturnPctTravel: 5.0,
    monthlyCapRewardInr: 5000,
    baseDirectSwipePct: 5.0,
    notes: "Direct Amazon Pay e-Gift Card on Amazon.in often has 0% fee & earns 5% up to ₹5k/mo!",
  },
];

export const VOUCHER_BRAND_PROFILES: VoucherBrandProfile[] = [
  {
    id: "amazon_pay",
    name: "Amazon Pay Gift Card",
    convenienceFeePctBeforeGst: 3.5,
    monthlyBrandLimitInr: 10000,
    notes: "SmartBuy/GyFTR levies 3.5% + 18% GST (4.13% total) on Amazon Pay balance vouchers.",
  },
  {
    id: "amazon_shopping",
    name: "Amazon Shopping Voucher",
    convenienceFeePctBeforeGst: 2.5,
    monthlyBrandLimitInr: 20000,
    notes: "Shopping-only voucher (not for utilities/insurance) carries ~2.5% + GST fee on GyFTR.",
  },
  {
    id: "flipkart",
    name: "Flipkart Gift Voucher",
    convenienceFeePctBeforeGst: 2.5,
    monthlyBrandLimitInr: 15000,
    notes: "Typically 2.0%–2.5% + GST processing fee on bank GyFTR portals.",
  },
  {
    id: "swiggy_zomato",
    name: "Swiggy Money / Zomato",
    convenienceFeePctBeforeGst: 0,
    monthlyBrandLimitInr: 15000,
    notes: "Zero convenience fee on most multiplier portals — pure full-stack arbitrage!",
  },
  {
    id: "myntra_nykaa",
    name: "Myntra / Nykaa / Tata CLiQ",
    convenienceFeePctBeforeGst: 0,
    monthlyBrandLimitInr: 25000,
    notes: "0% portal processing fee + occasional 2%–5% instant voucher discount!",
  },
  {
    id: "uber_ola",
    name: "Uber / BigBasket / Blinkit",
    convenienceFeePctBeforeGst: 0,
    monthlyBrandLimitInr: 10000,
    notes: "0% convenience fee on most GyFTR portals (check monthly denomination caps).",
  },
];

export interface VoucherArbitrageResult {
  portal: VoucherPortalProfile;
  brand: VoucherBrandProfile;
  amountInr: number;
  feeWithGstPct: number;
  convenienceFeeInr: number;
  grossVoucherRewardInr: number;
  netVoucherProfitInr: number;
  netVoucherYieldPct: number;
  directSwipeRewardInr: number;
  extraGainOverDirectInr: number;
  verdict: "BUY_VOUCHER" | "SWIPE_DIRECT" | "MARGINAL";
  explanation: string;
}

export function evaluateVoucherArbitrage(params: {
  portalId: string;
  brandId: string;
  amountInr: number;
  redemptionMode: "travel" | "cash";
}): VoucherArbitrageResult {
  const portal =
    VOUCHER_PORTAL_PROFILES.find((p) => p.id === params.portalId) ?? VOUCHER_PORTAL_PROFILES[0];
  const brand =
    VOUCHER_BRAND_PROFILES.find((b) => b.id === params.brandId) ?? VOUCHER_BRAND_PROFILES[0];
  const amountInr = Math.max(500, Math.round(params.amountInr || 10000));

  // SBI Cashback buying Amazon GC directly on Amazon.in has 0% GyFTR fee
  const effectiveFeeBeforeGst =
    portal.id === "sbi_cashback_gc" && brand.id === "amazon_pay"
      ? 0
      : brand.convenienceFeePctBeforeGst;
  const feeWithGstPct = Number((effectiveFeeBeforeGst * 1.18).toFixed(2));
  const convenienceFeeInr = Math.round(amountInr * (feeWithGstPct / 100));

  const grossRate =
    params.redemptionMode === "travel"
      ? portal.grossReturnPctTravel
      : portal.grossReturnPctCash;

  const uncappedGross = amountInr * (grossRate / 100);
  const grossVoucherRewardInr = Math.round(Math.min(uncappedGross, portal.monthlyCapRewardInr));
  const netVoucherProfitInr = grossVoucherRewardInr - convenienceFeeInr;
  const netVoucherYieldPct = Number(((netVoucherProfitInr / amountInr) * 100).toFixed(2));

  const directSwipeRewardInr = Math.round(amountInr * (portal.baseDirectSwipePct / 100));
  const extraGainOverDirectInr = netVoucherProfitInr - directSwipeRewardInr;

  const verdict: VoucherArbitrageResult["verdict"] =
    extraGainOverDirectInr >= 100
      ? "BUY_VOUCHER"
      : extraGainOverDirectInr < 0
        ? "SWIPE_DIRECT"
        : "MARGINAL";

  const explanation =
    verdict === "BUY_VOUCHER"
      ? `Buying via ${portal.portalLabel} nets +₹${extraGainOverDirectInr.toLocaleString("en-IN")} MORE than swiping directly, even after ₹${convenienceFeeInr.toLocaleString("en-IN")} (${feeWithGstPct}%) fee.`
      : verdict === "SWIPE_DIRECT"
        ? `Skip the voucher! The ${feeWithGstPct}% convenience fee (₹${convenienceFeeInr.toLocaleString("en-IN")}) eats your multiplier — swipe the card directly instead.`
        : `Almost break-even (+₹${extraGainOverDirectInr.toLocaleString("en-IN")} difference). Only buy voucher if hitting a monthly milestone.`;

  return {
    portal,
    brand,
    amountInr,
    feeWithGstPct,
    convenienceFeeInr,
    grossVoucherRewardInr,
    netVoucherProfitInr,
    netVoucherYieldPct,
    directSwipeRewardInr,
    extraGainOverDirectInr,
    verdict,
    explanation,
  };
}

/* ============================================================================
 * 4. RENT / TAX / EDUCATION / FOREX SURCHARGE VS MILESTONE ARBITRAGE
 * ============================================================================ */

export interface DeadSpendScenario {
  id: string;
  label: string;
  defaultFeeWithGstPct: number;
  defaultAmountInr: number;
  strategies: Array<{
    cardName: string;
    bank: string;
    grossYieldPct: number;
    extraBankSurchargePct: number;
    note: string;
  }>;
}

export const DEAD_SPEND_SCENARIOS: DeadSpendScenario[] = [
  {
    id: "advance_tax",
    label: "Income Tax / Advance Tax / GST (MCC 9311)",
    defaultFeeWithGstPct: 0.94,
    defaultAmountInr: 100000,
    strategies: [
      {
        cardName: "HDFC BizBlack Metal",
        bank: "HDFC Bank",
        grossYieldPct: 16.5,
        extraBankSurchargePct: 0,
        note: "5X SmartBuy/Tax points up to ₹7,500 bonus RP/month (min ₹50k monthly bill).",
      },
      {
        cardName: "Amex Platinum Travel",
        bank: "American Express",
        grossYieldPct: 6.5,
        extraBankSurchargePct: 0,
        note: "0 base MR on tax, ONLY worthwhile if unlocking the ₹4,00,000 annual 40k MR + ₹10k Taj milestone.",
      },
      {
        cardName: "Standard Cashback / Retail Card",
        bank: "Most Banks",
        grossYieldPct: 0,
        extraBankSurchargePct: 0,
        note: "Earns ₹0 rewards on MCC 9311 — pure portal fee loss.",
      },
    ],
  },
  {
    id: "house_rent",
    label: "House Rent Payment (MCC 6513)",
    defaultFeeWithGstPct: 1.77,
    defaultAmountInr: 35000,
    strategies: [
      {
        cardName: "Amex Platinum Travel (Milestone Route)",
        bank: "American Express",
        grossYieldPct: 6.2,
        extraBankSurchargePct: 0,
        note: "Via RedGirraffe/wallet route where accepted toward ₹4L annual milestone.",
      },
      {
        cardName: "Standard Bank Card (HDFC / ICICI / Axis / SBI)",
        bank: "Major Issuers",
        grossYieldPct: 0,
        extraBankSurchargePct: 1.18,
        note: "0% reward + 1% (+18% GST) bank rent surcharge on top of portal fee — AVOID!",
      },
    ],
  },
  {
    id: "school_tuition",
    label: "School / College Tuition Fee (MCC 8299)",
    defaultFeeWithGstPct: 0.0,
    defaultAmountInr: 60000,
    strategies: [
      {
        cardName: "ICICI Emeralde Private Metal (Direct School Portal)",
        bank: "ICICI Bank",
        grossYieldPct: 3.0,
        extraBankSurchargePct: 0,
        note: "Direct school website/POS avoids 3rd-party app 1% surcharge & earns base RP!",
      },
      {
        cardName: "HDFC Infinia / Regalia Gold (Direct School POS)",
        bank: "HDFC Bank",
        grossYieldPct: 3.3,
        extraBankSurchargePct: 0,
        note: "Swipe on school's official portal/POS — NEVER via Cred/Paytm/PhonePe edu apps (1%+GST fee)!",
      },
      {
        cardName: "Via 3rd-Party App (Cred / PhonePe / Paytm Edu)",
        bank: "All Major Banks",
        grossYieldPct: 0,
        extraBankSurchargePct: 1.18,
        note: "Triggers 1%+GST bank surcharge + app convenience fee with 0 rewards.",
      },
    ],
  },
];

/* ============================================================================
 * 5. INDIAN BANK UNDERWRITING & APPROVAL ODDS SIMULATOR
 * ============================================================================ */

export interface ApprovalSimulatorInput {
  targetIssuer: "hdfc" | "axis" | "sbi" | "icici" | "amex" | "hsbc" | "au_scapia";
  monthlyIncomeInr: number;
  cibilScore: number;
  holdsHdfcCobrandedOnly: boolean;
  holdsHdfcCoreCard: boolean;
  axisActiveCardsCount: number;
  totalUnsecuredLimitLakhs: number;
  cityTier: "metro_tier1" | "tier2" | "tier3";
}

export interface ApprovalSimulatorVerdict {
  probabilityPct: number;
  tierLabel: "High Approval Odds" | "Moderate / Conditional" | "High Rejection Risk";
  blockers: string[];
  greenFlags: string[];
  playbookTip: string;
}

export function evaluateBankApprovalOdds(input: ApprovalSimulatorInput): ApprovalSimulatorVerdict {
  let score = 78;
  const blockers: string[] = [];
  const greenFlags: string[] = [];
  let playbookTip = "";

  if (input.cibilScore === 0) {
    score -= 35;
    blockers.push("CIBIL 0 / New-to-Credit: Unsecured flagship cards usually auto-decline without 6 months credit history.");
    playbookTip = "Start with IDFC FIRST WOW! (FD-backed, 0% Forex) for 6 months to generate a 750+ CIBIL score.";
  } else if (input.cibilScore < 730) {
    score -= 30;
    blockers.push(`CIBIL ${input.cibilScore} is below the 740+ auto-approval cut-off used by top Indian issuers.`);
  } else if (input.cibilScore >= 770) {
    score += 10;
    greenFlags.push(`Strong CIBIL ${input.cibilScore} clears automated bureau cut-offs.`);
  }

  if (input.targetIssuer === "hdfc") {
    if (input.holdsHdfcCobrandedOnly && !input.holdsHdfcCoreCard) {
      score -= 42;
      blockers.push(
        "HDFC Core-Before-Cobranded Trap: Holding Swiggy HDFC or Tata Neu WITHOUT a Core HDFC card (Millennia / Regalia Gold / Freedom) frequently triggers instant system rejection for Core cards!"
      );
      playbookTip =
        "Apply offline via branch/Salary RM for a Core card, or wait 6 months after closing co-branded if blocked. For Infinia/DCB Metal upgrades: target ₹8L+ existing CL & ₹7.5L–₹9L spend in 6 months.";
    } else if (input.holdsHdfcCoreCard) {
      score += 8;
      greenFlags.push("Already holds an HDFC Core card — eligible for limit enhancements, Floater co-brands & Spend/CL upgrades.");
      playbookTip =
        "Keep 6+ months gap between HDFC applications. Use existing Core CL + 6-month spend to request Regalia Gold / DCB Metal / Infinia upgrades via Grievance/RM.";
    } else {
      greenFlags.push("Clean HDFC slate — get a Core card (Millennia / Regalia Gold) BEFORE taking Swiggy or Tata Neu!");
      playbookTip = "Always secure HDFC Core #1 first, then add Tata Neu or Swiggy as a shared-limit floater after 3–6 months.";
    }
  } else if (input.targetIssuer === "axis") {
    if (input.axisActiveCardsCount >= 3) {
      score -= 55;
      blockers.push(
        `Axis 3-Card Hard Cap: You already hold ${input.axisActiveCardsCount} Axis personal cards. Axis rejects 4th personal card applications.`
      );
      playbookTip = "Close your lowest-value Axis card first, wait 30–45 days for backend closure sync, then apply.";
    } else {
      greenFlags.push(`Axis slot open (${input.axisActiveCardsCount}/3 personal cards used).`);
      playbookTip =
        "Note Aug/Oct 2026 Axis MITC: Gift voucher spends no longer count toward annual fee waivers, and Airtel Axis requires 1% base retail spend to unlock utility cashback.";
    }
  } else if (input.targetIssuer === "sbi") {
    const annualIncomeLakhs = (input.monthlyIncomeInr * 12) / 100000;
    if (input.totalUnsecuredLimitLakhs > annualIncomeLakhs * 1.6) {
      score -= 32;
      blockers.push(
        `SBI 'Over-Leveraged' Underwriting Alert: Your total credit limit (₹${input.totalUnsecuredLimitLakhs}L) exceeds ~1.6× annual income (₹${annualIncomeLakhs.toFixed(1)}L). SBI Cashback frequently declines high multi-bank exposure.`
      );
      playbookTip =
        "Trim unused credit limits on idle cards before applying via SBI Sprint, or apply with salary account + clean 3-month zero hard-inquiry window.";
    } else {
      greenFlags.push("Debt-to-limit exposure looks healthy for SBI Sprint automated underwriting.");
      playbookTip = "Apply via SBI Sprint with Aadhaar + Account Aggregator bank statement fetch for fastest Cashback SBI approval.";
    }
  } else if (input.targetIssuer === "amex" || input.targetIssuer === "hsbc") {
    if (input.cityTier !== "metro_tier1") {
      score -= 48;
      blockers.push(
        `${input.targetIssuer === "hsbc" ? "HSBC India" : "American Express"} strictly gates applications by serviceable Tier-1 / select Tier-2 city residential & office pincodes.`
      );
      playbookTip = "Verify your Aadhaar/current address pincode on the issuer checker before triggering a hard CIBIL pull.";
    } else {
      greenFlags.push("Metro / Tier-1 residential pincode passes serviceability check.");
      playbookTip =
        input.targetIssuer === "hsbc"
          ? "HSBC Live+ & TravelOne heavily favor salaried applicants with clean payslips and <2 recent credit inquiries."
          : "Amex allows max 2 Credit Cards + 1 Charge Card simultaneously in India.";
    }
  } else if (input.targetIssuer === "au_scapia") {
    if (input.cityTier === "tier3") {
      score -= 28;
      blockers.push("AU Ixigo & Federal Scapia enforce strict pincode + existing co-branded policy checks.");
    }
    playbookTip =
      "Note: Federal Bank generally restricts customers to 1 card (either core Celesta/Imperio OR co-branded Scapia, rarely both). AU Bank also limits 1 personal card per PAN.";
  } else if (input.targetIssuer === "icici") {
    if (input.monthlyIncomeInr >= 75000) {
      score += 10;
      greenFlags.push("Strong fit for Amazon Pay ICICI (LTF) & Corporate/Alumni Sapphiro tracks.");
    }
    playbookTip =
      "Never pay full fee for ICICI Coral/Rubyx/Sapphiro if your employer or college is on ICICI's Corporate/Alumni LTF list — check iMobile pre-approved offers first!";
  }

  if (input.monthlyIncomeInr < 30000 && input.cibilScore > 0) {
    score -= 15;
    blockers.push("Monthly income under ₹30,000 limits mid-tier/premium approvals; stick to Entry LTF or FD cards.");
  }

  const clamped = Math.max(8, Math.min(96, score));
  const tierLabel: ApprovalSimulatorVerdict["tierLabel"] =
    clamped >= 72
      ? "High Approval Odds"
      : clamped >= 45
        ? "Moderate / Conditional"
        : "High Rejection Risk";

  return {
    probabilityPct: clamped,
    tierLabel,
    blockers,
    greenFlags,
    playbookTip,
  };
}

/* ============================================================================
 * 6. INTERACTIVE 60-SECOND CARD IQ & MITC TRAP QUIZ
 * ============================================================================ */

export interface CardIqQuestion {
  id: string;
  tag: string;
  question: string;
  options: string[];
  correctIndex: number;
  rupeeImpact: string;
  explanation: string;
  webHref: string;
  mobileRoute: string;
}

export const CARD_IQ_QUIZ_QUESTIONS: CardIqQuestion[] = [
  {
    id: "q_sbi_tanishq",
    tag: "MCC 5094 Trap",
    question: "You swipe Cashback SBI Card online at Tanishq.co.in for ₹60,000 gold jewellery. How much cashback do you earn?",
    options: ["₹3,000 (5% online)", "₹600 (1% base)", "₹0 — MCC 5094 excluded", "₹1,500 (2.5% capped)"],
    correctIndex: 2,
    rupeeImpact: "₹3,000 expected vs ₹0 earned",
    explanation:
      "SBI Cashback excludes MCC 5094 (Jewellery), Insurance, Utilities, Railways, Rent, Fuel, School & Gift Cards even when paid online! Tata Neu Infinity (5% at Tanishq) or Infinia/Amex Plat Travel wins instead.",
    webHref: "/merchants",
    mobileRoute: "/merchants",
  },
  {
    id: "q_pp_domestic",
    tag: "Airport Lounge Trap",
    question: "You swipe a complimentary Priority Pass card at Delhi T3 Domestic Lounge on most Indian cards (e.g., Regalia Gold / Atlas). What happens?",
    options: [
      "Free entry (₹2 authorization)",
      "Charged USD 27–35 + 18% GST (~₹2,700+)!",
      "Deducted from domestic Visa quota",
      "Card declines automatically",
    ],
    correctIndex: 1,
    rupeeImpact: "Saves ₹2,700+ surprise bill",
    explanation:
      "Except on rare cards like HDFC Infinia (where PP works domestically too), Priority Pass is strictly for OUTSIDE INDIA. Inside India, always swipe your primary Visa/Mastercard/RuPay card!",
    webHref: "/lounges",
    mobileRoute: "/(tabs)/lounges",
  },
  {
    id: "q_gyftr_apay",
    tag: "Voucher Arbitrage",
    question: "SmartBuy GyFTR charges 3.5% + 18% GST on a ₹10,000 Amazon Pay voucher. What is the real fee deducted from your 16.5% Infinia return?",
    options: ["₹350 (3.5%)", "₹413 (4.13% with GST)", "₹180 (1.8%)", "₹0 — refunded as points"],
    correctIndex: 1,
    rupeeImpact: "Real net yield = 12.37%, not 16.5%",
    explanation:
      "3.5% + 18% GST = 4.13% (₹413 on ₹10,000). On Infinia (₹1,650 travel value), you still net +₹1,237 (12.37%), whereas on lower-tier cards a 4.13% fee can wipe out your entire gain!",
    webHref: "/calculator",
    mobileRoute: "/(tabs)/calculator",
  },
  {
    id: "q_hdfc_core",
    tag: "Underwriting Rule",
    question: "Why do r/CreditCardsIndia veterans warn NEVER to take Swiggy HDFC or Tata Neu as your very first HDFC credit card?",
    options: [
      "Higher forex markup",
      "HDFC's system often blocks Core cards (Millennia/Regalia/Infinia) if you hold only a Co-branded card",
      "No UPI support",
      "CIBIL drops by 50 points",
    ],
    correctIndex: 1,
    rupeeImpact: "Unlocks lifelong HDFC upgrade ladder",
    explanation:
      "HDFC's underwriting rules make it notoriously difficult to get a Core card once you start with a Co-branded card. Always get Millennia / Regalia Gold / Freedom FIRST, then add Swiggy or Tata Neu.",
    webHref: "/banks",
    mobileRoute: "/banks",
  },
  {
    id: "q_forex_math",
    tag: "International Spend",
    question: "On a ₹1,00,000 international trip swipe, how much hidden markup do standard 3.5% forex cards actually charge after 18% GST?",
    options: ["₹3,500", "₹4,130", "₹2,500", "₹1,800"],
    correctIndex: 1,
    rupeeImpact: "₹4,130 saved with 0% Forex cards",
    explanation:
      "18% GST applies on the 3.5% bank forex markup (3.5% × 1.18 = 4.13% = ₹4,130 per ₹1L). LTF zero-forex cards like ixigo AU, Federal Scapia, or IDFC FIRST Wealth cut this to ₹0!",
    webHref: "/cards?forex=1",
    mobileRoute: "/(tabs)/finder",
  },
  {
    id: "q_rbi_closure",
    tag: "RBI Consumer Right",
    question: "Under RBI Master Directions, if your bank fails to close your credit card within 7 working days of a clean request (₹0 dues), what penalty must the bank pay YOU?",
    options: [
      "₹100 flat apology voucher",
      "₹500 per calendar day of delay!",
      "Annual fee reversal only",
      "Nothing unless you go to court",
    ],
    correctIndex: 1,
    rupeeImpact: "₹500/day statutory RBI compensation",
    explanation:
      "RBI Credit Card Master Direction mandates closure within 7 working days (provided all dues are cleared), failing which the issuer must pay the customer ₹500 per day of delay until closed!",
    webHref: "/help",
    mobileRoute: "/help",
  },
  {
    id: "q_idfc_200",
    tag: "Rounding Trap",
    question: "You tap IDFC FIRST Classic/Select for ₹190 coffee 20 times a month (₹3,800 total). How many base reward points do you earn?",
    options: ["38 points", "19 points", "0 points — <₹200 earns nothing!", "76 points"],
    correctIndex: 2,
    rupeeImpact: "100% reward leakage on micro-txns",
    explanation:
      "IDFC FIRST T&Cs calculate points in strict ₹200 blocks — transactions below ₹200 earn 0 reward points. Use a RuPay/cashback card without high block rounding for small daily spends.",
    webHref: "/devaluations",
    mobileRoute: "/devaluations",
  },
  {
    id: "q_cibil_30",
    tag: "CIBIL Health",
    question: "What total credit limit utilization ratio across your cards helps protect a 780+ CIBIL score?",
    options: ["80%–95% every month", "Keep total utilization under 30%", "Exactly 50%", "Utilization doesn't affect CIBIL"],
    correctIndex: 1,
    rupeeImpact: "+25 to +50 CIBIL score stability",
    explanation:
      "Credit bureaus flag >30%–40% revolving/reported credit utilization as credit-hungry behavior. Keeping reported statement balances under 30% of your combined limit keeps CIBIL crisp.",
    webHref: "/my-cards",
    mobileRoute: "/(tabs)/my-cards",
  },
];

/* ============================================================================
 * 7. BANK DISPUTE, LTF RETENTION & RBI ESCALATION DRAFT GENERATOR
 * ============================================================================ */

export type EscalationTemplateId =
  | "ltf_conversion"
  | "fee_reversal"
  | "missing_rewards_mcc"
  | "fraud_zero_liability"
  | "closure_delay_500"
  | "pno_rbi_escalation";

export interface EscalationTemplateSpec {
  id: EscalationTemplateId;
  label: string;
  shortLabel: string;
  recommendedTier: "l1" | "l2" | "l3";
  rbiRef: string;
}

export const ESCALATION_TEMPLATES: EscalationTemplateSpec[] = [
  {
    id: "ltf_conversion",
    label: "Convert Paid Card to Lifetime Free (LTF)",
    shortLabel: "LTF Conversion",
    recommendedTier: "l1",
    rbiRef: "Retention & Relationship Review",
  },
  {
    id: "fee_reversal",
    label: "Annual Fee Waiver / Goodwill Reversal",
    shortLabel: "Fee Reversal",
    recommendedTier: "l1",
    rbiRef: "MITC Renewal Transparency",
  },
  {
    id: "missing_rewards_mcc",
    label: "Missing Cashback / Wrong MCC Points Dispute",
    shortLabel: "Missing Cashback",
    recommendedTier: "l2",
    rbiRef: "MITC Reward Fulfilment",
  },
  {
    id: "fraud_zero_liability",
    label: "Unauthorized Transaction (RBI Zero-Liability)",
    shortLabel: "Fraud Dispute",
    recommendedTier: "l3",
    rbiRef: "RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18",
  },
  {
    id: "closure_delay_500",
    label: "Card Closure > 7 Days (Claim ₹500/Day Penalty)",
    shortLabel: "₹500/Day Closure",
    recommendedTier: "l3",
    rbiRef: "RBI Credit Card Master Direction Para 9(b)(ii)",
  },
  {
    id: "pno_rbi_escalation",
    label: "L2 Nodal / L3 PNO Pre-Ombudsman Escalation",
    shortLabel: "L3 PNO Escalation",
    recommendedTier: "l3",
    rbiRef: "RBI Integrated Ombudsman Scheme (30-Day SLA)",
  },
];

export interface EscalationTimelineResult {
  filedDateStr: string;
  daysElapsed: number;
  l2UnlockDate: string;
  l3PnoUnlockDate: string;
  rbiOmbudsmanUnlockDate: string;
  closurePenaltyAccruedInr: number;
  currentRecommendedStage: string;
}

export function computeRbiEscalationTimeline(
  filedDateIso: string,
  now: Date = new Date()
): EscalationTimelineResult {
  const parsed = new Date(filedDateIso);
  const validStart = Number.isNaN(parsed.getTime()) ? now : parsed;
  const startMidnight = new Date(
    validStart.getFullYear(),
    validStart.getMonth(),
    validStart.getDate()
  );
  const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysElapsed = Math.max(
    0,
    Math.round((nowMidnight.getTime() - startMidnight.getTime()) / 86_400_000)
  );

  const fmt = (offsetDays: number) => {
    const d = new Date(startMidnight.getTime() + offsetDays * 86_400_000);
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  const penaltyDays = Math.max(0, daysElapsed - 9); // ~7 working days ≈ 9 calendar days
  const closurePenaltyAccruedInr = penaltyDays * 500;

  const currentRecommendedStage =
    daysElapsed >= 30
      ? "Day 30+ Reached — Eligible to file FREE on RBI CMS Ombudsman (cms.rbi.org.in)!"
      : daysElapsed >= 14
        ? "Day 14+ — Escalate to Level 3 Principal Nodal Officer (PNO) now."
        : daysElapsed >= 7
          ? "Day 7+ — Escalate to Level 2 Grievance / Nodal Officer citing L1 SR ID."
          : "Days 0–7 — Wait for L1 resolution & keep SR Ticket ID safe.";

  return {
    filedDateStr: fmt(0),
    daysElapsed,
    l2UnlockDate: fmt(7),
    l3PnoUnlockDate: fmt(14),
    rbiOmbudsmanUnlockDate: fmt(30),
    closurePenaltyAccruedInr,
    currentRecommendedStage,
  };
}

export function generateBankEscalationDraft(params: {
  templateId: EscalationTemplateId;
  bankName: string;
  cardName: string;
  last4Digits?: string;
  srTicketId?: string;
  disputeAmountInr?: number;
  filedDateIso?: string;
  extraDetails?: string;
}): { subject: string; body: string } {
  const cardRef = `${params.cardName || "Credit Card"}${params.last4Digits ? ` (ending ${params.last4Digits})` : ""}`;
  const srRef = params.srTicketId?.trim() ? params.srTicketId.trim() : "[Insert SR / Reference No.]";
  const amtRef =
    params.disputeAmountInr && params.disputeAmountInr > 0
      ? `₹${params.disputeAmountInr.toLocaleString("en-IN")}`
      : "[Insert ₹ Amount]";
  const noteLine = params.extraDetails?.trim()
    ? `\nAdditional Context: ${params.extraDetails.trim()}\n`
    : "";

  switch (params.templateId) {
    case "ltf_conversion":
      return {
        subject: `Request for Lifetime Free (LTF) Conversion – ${cardRef} – ${params.bankName}`,
        body: `Dear ${params.bankName} Card Services / Retention Team,

I hold the ${cardRef} with ${params.bankName} and have maintained a clean repayment track record and consistent usage with your bank.

Before my upcoming annual renewal cycle, I request you to review my relationship and convert my ${cardRef} to Lifetime Free (LTF) so I can continue using it as a long-term card in my wallet, as competing issuers currently offer comparable LTF propositions.
${noteLine}
Kindly confirm the LTF conversion status via email with a Service Request (SR) reference number.

Warm regards,
[Your Full Name]
[Registered Mobile Number]`,
      };

    case "fee_reversal":
      return {
        subject: `Annual Fee Reversal Request – ${cardRef} (${amtRef})`,
        body: `Dear ${params.bankName} Customer Care,

An annual renewal fee of ${amtRef} (+ GST) has been billed on my ${cardRef}. Given my timely bill payments and ongoing relationship with ${params.bankName}, I request a one-time goodwill reversal / spend-linked waiver review for this fee.
${noteLine}
If an unconditional reversal is not possible, please share any spend milestone target within 30–60 days to reverse the charge, along with the SR ticket number.

Regards,
[Your Full Name]
[Registered Mobile Number]`,
      };

    case "missing_rewards_mcc":
      return {
        subject: `Dispute: Missing Cashback / Reward Points on ${cardRef} – Ref ${srRef}`,
        body: `Dear ${params.bankName} Grievance Desk,

I am writing regarding missing accelerated cashback / reward points on a transaction of ${amtRef} made on my ${cardRef} (Prior Reference: ${srRef}).

Please share:
1. The exact 4-digit Merchant Category Code (MCC) and statement descriptor captured for this transaction, and
2. The specific clause in the published MITC under which points/cashback were withheld, or credit the eligible rewards to my card account.
${noteLine}
Kindly provide a written resolution within 7 working days.

Regards,
[Your Full Name]
[Registered Mobile Number]`,
      };

    case "fraud_zero_liability":
      return {
        subject: `URGENT: Unauthorized Transaction Dispute (${amtRef}) – ${cardRef} – RBI Zero Liability`,
        body: `Dear ${params.bankName} Fraud & Principal Nodal Officer Desk,

I am reporting an UNAUTHORIZED transaction of ${amtRef} on my ${cardRef}. I have NOT shared any OTP, PIN, CVV, or authorized this charge, and the card has been immediately blocked/frozen.

In accordance with RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18 (Customer Protection – Limiting Liability of Customers in Unauthorised Electronic Banking Transactions):
- I am reporting this within 3 working days for Zero Customer Liability.
- Kindly grant shadow credit / provisional reversal within 10 working days so no interest or late fee accrues on the disputed amount (${amtRef}).
${noteLine}
Prior Ticket / Cyber 1930 Ack: ${srRef}

Sincerely,
[Your Full Name]
[Registered Mobile Number]`,
      };

    case "closure_delay_500":
      return {
        subject: `Statutory Claim: Delayed Credit Card Closure (>7 Working Days) – ${cardRef} – Ref ${srRef}`,
        body: `Dear Principal Nodal Officer – ${params.bankName},

I submitted a credit card closure request for ${cardRef} under Reference ${srRef} on ${params.filedDateIso || "[Insert Date]"} with ₹0 outstanding dues.

More than 7 working days have elapsed and the card closure has not been completed. Under RBI Master Direction – Credit Card and Debit Card – Issuance and Conduct Directions, 2022 (Para 9(b)(ii)), failure to close a card within 7 working days entitles the cardholder to statutory compensation of ₹500 per calendar day of delay until closure.
${noteLine}
Please confirm immediate closure with NOC AND credit the applicable ₹500/day RBI penalty compensation to my bank account.

Sincerely,
[Your Full Name]
[Registered Mobile Number]`,
      };

    default:
      return {
        subject: `Formal Escalation to PNO – Unresolved Complaint ${srRef} (${amtRef}) – ${cardRef}`,
        body: `Dear Principal Nodal Officer – ${params.bankName},

I am escalating unresolved Service Request ${srRef} originally filed on ${params.filedDateIso || "[Insert Date]"} regarding ${cardRef} involving ${amtRef}.

Despite following up with Level 1 / Level 2 desks, the issue remains unresolved / unsatisfactorily closed without addressing MITC & RBI guidelines.
${noteLine}
Kindly review and provide a final reasoned resolution on email. Please note that if this grievance remains unresolved beyond 30 calendar days from initial filing, I will be constrained to escalate the matter to the RBI Integrated Ombudsman (cms.rbi.org.in).

Sincerely,
[Your Full Name]
[Registered Mobile Number]`,
      };
  }
}

/* ============================================================================
 * 8. 4-DIGIT MCC CODE SURVIVAL CHECK FOR OWNED WALLET
 * ============================================================================ */

export const POPULAR_TRAP_MCCS: Array<{
  code: string;
  shortLabel: string;
  riskTone: "danger" | "warn" | "safe";
}> = [
  { code: "5094", shortLabel: "5094 · Jewellery", riskTone: "danger" },
  { code: "6513", shortLabel: "6513 · Rent", riskTone: "danger" },
  { code: "9311", shortLabel: "9311 · Tax", riskTone: "danger" },
  { code: "6300", shortLabel: "6300 · Insurance", riskTone: "warn" },
  { code: "4900", shortLabel: "4900 · Utilities", riskTone: "warn" },
  { code: "4112", shortLabel: "4112 · Railways", riskTone: "warn" },
  { code: "8299", shortLabel: "8299 · Education", riskTone: "warn" },
  { code: "6540", shortLabel: "6540 · Wallet Load", riskTone: "danger" },
  { code: "5411", shortLabel: "5411 · Grocery", riskTone: "safe" },
  { code: "5812", shortLabel: "5812 · Dining", riskTone: "safe" },
];

export function evaluateMccAgainstWallet(
  code: string,
  exclusions: CardExclusionGuide[],
  ownedCards: CardSummaryItem[]
): {
  blockingGuides: CardExclusionGuide[];
  walletStatus: Array<{
    card: CardSummaryItem;
    status: "LIKELY_EARNS" | "EXCLUDED_ZERO" | "CHECK_SURCHARGE";
    reason: string;
  }>;
} {
  const clean = code.trim();
  const blockingGuides = exclusions.filter((g) => g.mccs_excluded.includes(clean));

  const walletStatus = ownedCards.map((card) => {
    const hay = `${card.card_id} ${card.card_name} ${card.bank}`.toLowerCase();
    const matchedGuide = blockingGuides.find((g) => {
      const slugParts = g.slug.split("-").filter((p) => p.length >= 3);
      return slugParts.length > 0 && slugParts.every((p) => hay.includes(p));
    });

    if (matchedGuide) {
      return {
        card,
        status: "EXCLUDED_ZERO" as const,
        reason: `0% — Listed in ${matchedGuide.title} MCC exclusion list`,
      };
    }

    if (clean === "9311" && hay.includes("bizblack")) {
      return {
        card,
        status: "LIKELY_EARNS" as const,
        reason: "5X BizBlack accelerated rewards on MCC 9311 Tax!",
      };
    }
    if (clean === "6540" || clean === "6541") {
      return {
        card,
        status: "EXCLUDED_ZERO" as const,
        reason: "Wallet loads (6540/6541) earn 0% across virtually all issuers",
      };
    }
    if (clean === "6513") {
      return {
        card,
        status: "CHECK_SURCHARGE" as const,
        reason: "Rent (6513) usually incurs 1%+GST bank surcharge & 0 base points",
      };
    }
    if (clean === "6300" || clean === "5960") {
      const insEarners =
        hay.includes("emeralde private") ||
        hay.includes("tata neu") ||
        hay.includes("lic axis");
      return {
        card,
        status: insEarners ? ("LIKELY_EARNS" as const) : ("CHECK_SURCHARGE" as const),
        reason: insEarners
          ? "Earns rewards on Insurance (check monthly cap)"
          : "Many issuers exclude MCC 6300 Insurance — verify MITC",
      };
    }

    return {
      card,
      status: "LIKELY_EARNS" as const,
      reason: "Not flagged in exclusion rules — earns standard/category rate",
    };
  });

  return { blockingGuides, walletStatus };
}
