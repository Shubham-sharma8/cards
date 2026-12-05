"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink, Search } from "lucide-react";
import { useFullR2Json } from "@/lib/useCatalog";
import type {
  BankSummary,
  BanksIndexPayload,
  IssuerDevaluationProfile,
} from "@/lib/types";
import { sanitizeExternalHref } from "@/lib/security";
import { BankLogo } from "./BankLogo";
import { MotionRevealCard } from "./MotionReveal";
import { ApprovalRulesSimulator } from "./ApprovalRulesSimulator";

interface BanksDirectoryClientProps {
  initialBanks: BankSummary[];
  initialProfiles: Record<string, IssuerDevaluationProfile>;
}

export function BanksDirectoryClient({
  initialBanks,
  initialProfiles,
}: BanksDirectoryClientProps) {
  const banksPayload = useFullR2Json<Partial<BanksIndexPayload>>(
    "meta/cards_by_bank_index.json",
    { total_banks: initialBanks.length, banks: initialBanks },
    false,
    true
  );
  const banksRaw = banksPayload.banks?.length ? banksPayload.banks : initialBanks;

  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const filteredBanks = useMemo(() => {
    const sorted = [...banksRaw].sort((a, b) => b.total_cards - a.total_cards);
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (b) => b.bank.toLowerCase().includes(q) || b.bank_slug.toLowerCase().includes(q)
    );
  }, [banksRaw, query]);

  const displayedBanks =
    query.trim() || showAll ? filteredBanks : filteredBanks.slice(0, 12);

  return (
    <div className="space-y-8">
      <ApprovalRulesSimulator />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="w-4 h-4 text-[#717882] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search HDFC, SBI, Axis, ICICI, Kiwi..."
            aria-label="Search bank or issuer"
            className="w-full pl-9 pr-3 py-2 text-[13.5px] bg-white border border-[#E4E4DF] rounded-xl focus:outline-none focus:border-[#0F5C4D]"
          />
        </div>
        <span className="text-[12.5px] text-[#717882] tabular-nums">
          Showing {displayedBanks.length} of {filteredBanks.length} issuers
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {displayedBanks.map((b, idx) => {
          const risk = initialProfiles[b.bank];
          return (
            <MotionRevealCard
              key={b.bank_slug}
              delay={Math.min(idx * 0.02, 0.14)}
              className="bg-white border border-[#E4E4DF] hover:border-[#0F5C4D]/45 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <BankLogo bankSlug={b.bank_slug} bank={b.bank} size="md" className="mt-0.5" />
                    <div className="min-w-0">
                      <h2 className="text-[17px] font-medium text-[#1A1D21] truncate">{b.bank}</h2>
                      <span className="text-[12.5px] text-[#717882] tabular-nums">
                        {b.total_cards} {b.total_cards === 1 ? "card" : "cards"} indexed
                      </span>
                    </div>
                  </div>
                  {risk && (
                    <span
                      className={`text-[11.5px] px-2 py-0.5 rounded-md tabular-nums ${
                        risk.risk_score >= 7
                          ? "bg-[#FDF2F2] text-[#991B1B]"
                          : risk.risk_score >= 5
                            ? "bg-[#FEF6EA] text-[#9A5B13]"
                            : "bg-[#EEF5F2] text-[#0F5C4D]"
                      }`}
                    >
                      Risk {risk.risk_score}/10
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 mt-4 text-[12.5px] tabular-nums">
                  <div className="bg-[#FAF9F6] border border-[#E4E4DF] rounded-lg px-3 py-2">
                    <span className="text-[#717882] block text-[11px]">Lifetime Free</span>
                    <span className="text-[#1A1D21] font-medium">{b.ltf_count} cards</span>
                  </div>
                  <div className="bg-[#FAF9F6] border border-[#E4E4DF] rounded-lg px-3 py-2">
                    <span className="text-[#717882] block text-[11px]">Domestic Lounge</span>
                    <span className="text-[#1A1D21] font-medium">{b.domestic_lounge_count} cards</span>
                  </div>
                  <div className="bg-[#FAF9F6] border border-[#E4E4DF] rounded-lg px-3 py-2">
                    <span className="text-[#717882] block text-[11px]">RuPay UPI</span>
                    <span className="text-[#1A1D21] font-medium">{b.rupay_upi_count} cards</span>
                  </div>
                  <div className="bg-[#FAF9F6] border border-[#E4E4DF] rounded-lg px-3 py-2">
                    <span className="text-[#717882] block text-[11px]">Zero/Low Forex</span>
                    <span className="text-[#1A1D21] font-medium">{b.zero_or_low_forex_count} cards</span>
                  </div>
                </div>

                {b.official_lounge_programs?.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-[#E4E4DF]">
                    <span className="text-[11.5px] text-[#717882] block mb-1">
                      Official Lounge Links:
                    </span>
                    <div className="flex flex-col gap-1">
                      {b.official_lounge_programs.slice(0, 2).map((lnk) => {
                        const safeHref = sanitizeExternalHref(lnk.url);
                        if (!safeHref) return null;
                        return (
                          <a
                            key={safeHref}
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            referrerPolicy="no-referrer"
                            className="text-[12px] text-[#0F5C4D] hover:underline inline-flex items-center gap-1 truncate"
                          >
                            <span className="truncate">{lnk.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <Link
                href={`/cards?bank=${b.bank_slug}`}
                className="inline-flex items-center justify-between text-[13px] font-medium text-[#0F5C4D] bg-[#EEF5F2] hover:bg-[#E1EDE8] px-3.5 py-2 rounded-lg transition-colors"
              >
                <span>Explore {b.bank} Cards</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </MotionRevealCard>
          );
        })}
      </div>

      {!query.trim() && filteredBanks.length > 12 && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="px-5 py-2.5 rounded-xl bg-white border border-[#E4E4DF] hover:border-[#0F5C4D] text-[13.5px] font-medium text-[#0F5C4D] shadow-xs transition-colors cursor-pointer"
          >
            {showAll
              ? "Show Top 12 Major Issuers"
              : `Show All ${filteredBanks.length} Issuers (+${filteredBanks.length - 12})`}
          </button>
        </div>
      )}
    </div>
  );
}
