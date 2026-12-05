"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CreditCard,
  ExternalLink,
  MessageCircle,
  Plus,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";
import type { CardSummaryItem } from "@/lib/types";
import {
  LIVE_SWIPE_SCENARIOS,
  evaluateLiveCheckoutSwipe,
} from "@/lib/interactiveTools";
import { formatInr } from "@/lib/format";
import { buildWhatsAppShareHref, resolveCardApplyLinks } from "@/lib/security";
import { BankLogo } from "./BankLogo";
import { useCompare } from "./CompareContext";

const QUICK_AMOUNTS = [1000, 3000, 10000, 25000, 50000];

interface LiveSwipeCopilotProps {
  cards: CardSummaryItem[];
  compact?: boolean;
}

export function LiveSwipeCopilot({ cards, compact = false }: LiveSwipeCopilotProps) {
  const { ownedIds, walletMeta, logSpendToWalletCard, toggleOwned } = useCompare();
  const [scenarioId, setScenarioId] = useState<string>("online_cart");
  const [amountInr, setAmountInr] = useState<number>(5000);
  const [loggedCardId, setLoggedCardId] = useState<string | null>(null);

  const result = useMemo(
    () =>
      evaluateLiveCheckoutSwipe({
        scenarioId,
        amountInr,
        allCards: cards,
        ownedIds,
        walletMeta,
      }),
    [scenarioId, amountInr, cards, ownedIds, walletMeta]
  );

  const handleSelectScenario = (id: string, defaultAmt: number) => {
    setScenarioId(id);
    setAmountInr(defaultAmt);
    setLoggedCardId(null);
  };

  const handleLogSpend = (cardId: string) => {
    logSpendToWalletCard(cardId, result.amountInr);
    setLoggedCardId(cardId);
    setTimeout(() => setLoggedCardId(null), 2400);
  };

  const activeWinner = result.walletBest ?? result.marketBest;
  const shareText = activeWinner
    ? `At checkout for ${result.scenario.shortLabel} (${formatInr(result.amountInr)}): ${activeWinner.card.card_name} nets ${activeWinner.netRewardInr >= 0 ? "+" : ""}${formatInr(activeWinner.netRewardInr)} (${activeWinner.effectivePct}%). Check your card before swiping:`
    : "Check which Indian credit card to swipe right now:";

  return (
    <section className="bg-white border border-[#E4E4DF] rounded-2xl p-5 sm:p-6 space-y-5 shadow-[0_2px_12px_rgba(26,29,33,0.03)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E4DF] pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#0F5C4D] bg-[#EEF5F2] px-2.5 py-1 rounded-md">
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Live Checkout Co-Pilot · Instant MCC &amp; Cap Math</span>
          </div>
          <h2 className="text-[19px] sm:text-[22px] font-medium text-[#1A1D21] tracking-[-0.015em]">
            Which Card Should I Swipe Right Now?
          </h2>
          <p className="text-[13px] text-[#4B525C]">
            Pick what you are paying &amp; the amount — see your best wallet card, MCC 0% traps, and log the spend toward your fee waiver in 1 click.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/my-cards"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#FAF9F6] hover:bg-[#EEF5F2] border border-[#E4E4DF] text-[#1A1D21] px-3 py-1.5 rounded-lg transition-colors"
          >
            <Wallet className="w-3.5 h-3.5 text-[#0F5C4D]" aria-hidden="true" />
            <span>My Wallet ({ownedIds.length})</span>
          </Link>
          <a
            href={buildWhatsAppShareHref(shareText, "https://card.cogify.me")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#EEF5F2] hover:bg-[#E1EDE8] text-[#0F5C4D] px-3 py-1.5 rounded-lg transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Share Verdict</span>
          </a>
        </div>
      </div>

      {/* Scenario Pills */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[12px] text-[#717882]">
          <span>1. Select checkout merchant or spend type</span>
          <span className="font-medium text-[#0F5C4D] bg-[#EEF5F2] px-2 py-0.5 rounded tabular-nums">
            {result.scenario.mccBadge}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(compact ? LIVE_SWIPE_SCENARIOS.slice(0, 9) : LIVE_SWIPE_SCENARIOS).map((sc) => {
            const active = sc.id === result.scenario.id;
            const isTrap = sc.mccBadge.includes("Trap");
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleSelectScenario(sc.id, sc.defaultAmountInr)}
                className={`px-3 py-1.5 rounded-lg text-[12.5px] border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0F5C4D] border-[#0F5C4D] text-white font-medium"
                    : isTrap
                      ? "bg-[#FEF6EA]/70 border-[#E9D5B5] text-[#7C4A10] hover:border-[#9A5B13]"
                      : "bg-[#FAF9F6] border-[#E4E4DF] text-[#1A1D21] hover:border-[#0F5C4D]/45"
                }`}
              >
                {sc.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Transaction Amount Bar */}
      <div className="bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label htmlFor="live-swipe-amount" className="text-[12.5px] text-[#4B525C] shrink-0">
            2. Checkout Amount (₹):
          </label>
          <input
            id="live-swipe-amount"
            type="number"
            min={100}
            max={2000000}
            step={500}
            value={amountInr}
            onChange={(e) => setAmountInr(Math.max(0, Number(e.target.value) || 0))}
            className="w-32 px-3 py-1.5 text-[14px] font-medium bg-white border border-[#C9C9C2] rounded-lg tabular-nums focus:outline-none focus:border-[#0F5C4D]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setAmountInr(amt)}
              className={`px-2.5 py-1 rounded-md text-[12px] tabular-nums border transition-colors cursor-pointer ${
                amountInr === amt
                  ? "bg-[#1A1D21] border-[#1A1D21] text-white"
                  : "bg-white border-[#E4E4DF] text-[#4B525C] hover:text-[#1A1D21]"
              }`}
            >
              {formatInr(amt)}
            </button>
          ))}
        </div>
      </div>

      {/* Trap Advisory */}
      {result.scenario.trapWarning && (
        <div className="flex items-start gap-2.5 bg-[#FEF6EA] border border-[#F2D7B4] rounded-xl px-3.5 py-2.5 text-[12.5px] text-[#854D0E]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9A5B13]" aria-hidden="true" />
          <span>{result.scenario.trapWarning}</span>
        </div>
      )}

      {/* Side-by-Side Results: Your Wallet Winner vs Market #1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card A: Your Wallet Winner */}
        <div className="rounded-xl border border-[#CBE0D7] bg-[#EEF5F2]/55 p-4 flex flex-col justify-between gap-3">
          {result.walletBest ? (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[#0F5C4D] bg-white border border-[#CBE0D7] px-2 py-0.5 rounded">
                    <CreditCard className="w-3 h-3" aria-hidden="true" />
                    Swipe From Your Wallet
                  </span>
                  <span
                    className={`text-[15px] font-medium tabular-nums ${
                      result.walletBest.netRewardInr > 0
                        ? "text-[#166534]"
                        : result.walletBest.netRewardInr < 0
                          ? "text-[#991B1B]"
                          : "text-[#9A5B13]"
                    }`}
                  >
                    {result.walletBest.netRewardInr >= 0 ? "+" : ""}
                    {formatInr(result.walletBest.netRewardInr)} ({result.walletBest.effectivePct}%)
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <BankLogo
                    bankSlug={result.walletBest.card.bank_slug}
                    bank={result.walletBest.card.bank}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <Link
                      href={`/${result.walletBest.card.bank_slug}/${result.walletBest.card.card_slug}`}
                      className="text-[15px] font-medium text-[#1A1D21] hover:text-[#0F5C4D] truncate block"
                    >
                      {result.walletBest.card.card_name}
                      {result.walletBest.last4Digits
                        ? ` ·••• ${result.walletBest.last4Digits}`
                        : ""}
                    </Link>
                    <p className="text-[12px] text-[#4B525C]">{result.walletBest.note}</p>
                  </div>
                </div>

                {result.walletRunnerUp && (
                  <p className="text-[11.5px] text-[#4B525C] bg-white/80 border border-[#E4E4DF] rounded-lg px-2.5 py-1.5 tabular-nums">
                    Backup in wallet:{" "}
                    <span className="font-medium text-[#1A1D21]">
                      {result.walletRunnerUp.card.card_name}
                    </span>{" "}
                    ({result.walletRunnerUp.netRewardInr >= 0 ? "+" : ""}
                    {formatInr(result.walletRunnerUp.netRewardInr)})
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#CBE0D7]/70">
                <button
                  type="button"
                  onClick={() => handleLogSpend(result.walletBest!.card.card_id)}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#0F5C4D] hover:bg-[#0B473B] text-white px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  {loggedCardId === result.walletBest.card.card_id ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Logged {formatInr(result.amountInr)} to Waiver &amp; Cap!</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Log {formatInr(result.amountInr)} Spend to Card</span>
                    </>
                  )}
                </button>
                <Link
                  href="/merchants"
                  className="text-[12px] text-[#0F5C4D] hover:underline"
                >
                  Verify exact brand MCC →
                </Link>
              </div>
            </>
          ) : (
            <div className="space-y-3 py-1">
              <div className="space-y-1">
                <span className="text-[11.5px] font-medium text-[#0F5C4D]">
                  Personalize for 1-Tap Checkout Routing
                </span>
                <h3 className="text-[15px] font-medium text-[#1A1D21]">
                  No cards saved in My Wallet yet
                </h3>
                <p className="text-[12.5px] text-[#4B525C]">
                  Add the 2–4 cards you carry (stored locally in your browser) so this co-pilot tells you which card to pull out at every checkout.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/my-cards"
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#0F5C4D] hover:bg-[#0B473B] text-white px-3.5 py-1.5 rounded-lg transition-colors"
                >
                  <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Set Up My Wallet</span>
                </Link>
                {result.marketBest && (
                  <button
                    type="button"
                    onClick={() => toggleOwned(result.marketBest!.card.card_id)}
                    className="inline-flex items-center gap-1 text-[12px] bg-white border border-[#E4E4DF] hover:border-[#0F5C4D] text-[#1A1D21] px-2.5 py-1.5 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#0F5C4D]" />
                    <span>Quick-Add {result.marketBest.card.card_name.slice(0, 22)}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Card B: Market #1 Benchmark */}
        {result.marketBest && (
          <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[#4B525C] bg-white border border-[#E4E4DF] px-2 py-0.5 rounded">
                  <Sparkles className="w-3 h-3 text-[#0F5C4D]" aria-hidden="true" />
                  #1 All-India Card For This Spend
                </span>
                <span className="text-[15px] font-medium text-[#0F5C4D] tabular-nums">
                  +{formatInr(result.marketBest.netRewardInr)} ({result.marketBest.effectivePct}%)
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <BankLogo
                  bankSlug={result.marketBest.card.bank_slug}
                  bank={result.marketBest.card.bank}
                  size="sm"
                />
                <div className="min-w-0">
                  <Link
                    href={`/${result.marketBest.card.bank_slug}/${result.marketBest.card.card_slug}`}
                    className="text-[15px] font-medium text-[#1A1D21] hover:text-[#0F5C4D] truncate block"
                  >
                    {result.marketBest.card.card_name}
                  </Link>
                  <p className="text-[12px] text-[#4B525C]">{result.marketBest.note}</p>
                </div>
              </div>

              {result.walletBest && result.missedInrVsMarket > 25 && (
                <p className="text-[12px] text-[#9A5B13] bg-[#FEF6EA] border border-[#F2D7B4] rounded-lg px-2.5 py-1.5 tabular-nums">
                  Upgrade upside: Earns{" "}
                  <span className="font-medium">+{formatInr(result.missedInrVsMarket)} more</span>{" "}
                  on this single swipe than your current wallet!
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E4E4DF]">
              <span className="text-[12px] text-[#717882] tabular-nums">
                Annual fee:{" "}
                {result.marketBest.card.annual_fee_inr === 0
                  ? "₹0 (LTF)"
                  : formatInr(result.marketBest.card.annual_fee_inr)}
              </span>
              <div className="flex items-center gap-3">
                <Link
                  href={`/${result.marketBest.card.bank_slug}/${result.marketBest.card.card_slug}`}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0F5C4D] hover:underline"
                >
                  <span>Dossier</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                {(() => {
                  const { applyHref, isPartnerLink } = resolveCardApplyLinks(
                    result.marketBest.card
                  );
                  if (!applyHref) return null;
                  return (
                    <a
                      href={applyHref}
                      target="_blank"
                      rel={
                        isPartnerLink
                          ? "noopener noreferrer sponsored"
                          : "noopener noreferrer"
                      }
                      referrerPolicy={
                        isPartnerLink ? "strict-origin-when-cross-origin" : "no-referrer"
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0F5C4D] hover:bg-[#0B473B] px-3 py-1 text-[12px] font-medium text-white transition-colors"
                    >
                      <span>Apply Now</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
