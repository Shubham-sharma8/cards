"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import {
  evaluateBankApprovalOdds,
  type ApprovalSimulatorInput,
} from "@/lib/interactiveTools";
import { formatInr } from "@/lib/format";

const ISSUER_CHIPS: Array<{ id: ApprovalSimulatorInput["targetIssuer"]; label: string }> = [
  { id: "hdfc", label: "HDFC Bank" },
  { id: "sbi", label: "SBI Card" },
  { id: "axis", label: "Axis Bank" },
  { id: "icici", label: "ICICI Bank" },
  { id: "hsbc", label: "HSBC India" },
  { id: "amex", label: "American Express" },
  { id: "au_scapia", label: "AU Ixigo / Scapia" },
];

export function ApprovalRulesSimulator() {
  const [targetIssuer, setTargetIssuer] =
    useState<ApprovalSimulatorInput["targetIssuer"]>("hdfc");
  const [monthlyIncomeInr, setMonthlyIncomeInr] = useState<number>(85000);
  const [cibilScore, setCibilScore] = useState<number>(765);
  const [holdsHdfcCobrandedOnly, setHoldsHdfcCobrandedOnly] = useState<boolean>(false);
  const [holdsHdfcCoreCard, setHoldsHdfcCoreCard] = useState<boolean>(false);
  const [axisActiveCardsCount, setAxisActiveCardsCount] = useState<number>(1);
  const [totalUnsecuredLimitLakhs, setTotalUnsecuredLimitLakhs] = useState<number>(8);
  const [cityTier, setCityTier] =
    useState<ApprovalSimulatorInput["cityTier"]>("metro_tier1");

  const verdict = useMemo(
    () =>
      evaluateBankApprovalOdds({
        targetIssuer,
        monthlyIncomeInr,
        cibilScore,
        holdsHdfcCobrandedOnly,
        holdsHdfcCoreCard,
        axisActiveCardsCount,
        totalUnsecuredLimitLakhs,
        cityTier,
      }),
    [
      targetIssuer,
      monthlyIncomeInr,
      cibilScore,
      holdsHdfcCobrandedOnly,
      holdsHdfcCoreCard,
      axisActiveCardsCount,
      totalUnsecuredLimitLakhs,
      cityTier,
    ]
  );

  return (
    <section className="bg-white border border-[#E4E4DF] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="border-b border-[#E4E4DF] pb-4 space-y-1">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#0F5C4D] bg-[#EEF5F2] px-2.5 py-0.5 rounded">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          Pre-Application Underwriting &amp; Hard-Inquiry Shield
        </span>
        <h2 className="text-[19px] sm:text-[21px] font-medium text-[#1A1D21]">
          Check Bank Approval Odds &amp; Hidden Rejection Rules Before Applying
        </h2>
        <p className="text-[13px] text-[#4B525C]">
          Avoid wasted CIBIL inquiries from HDFC Core-vs-Cobranded blocks, Axis 3-card caps, SBI over-leverage checks, and metro pincode gates.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {ISSUER_CHIPS.map((iss) => (
          <button
            key={iss.id}
            type="button"
            onClick={() => setTargetIssuer(iss.id)}
            className={`px-3 py-1.5 rounded-xl border text-[12.5px] transition-colors cursor-pointer ${
              targetIssuer === iss.id
                ? "bg-[#0F5C4D] border-[#0F5C4D] text-white font-medium"
                : "bg-[#FAF9F6] border-[#E4E4DF] text-[#1A1D21] hover:border-[#0F5C4D]/50"
            }`}
          >
            {iss.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl p-4">
          <div>
            <label
              htmlFor="sim-income"
              className="block text-[12px] font-medium text-[#4B525C] mb-1"
            >
              Net Monthly Income: {formatInr(monthlyIncomeInr)}
            </label>
            <input
              id="sim-income"
              type="range"
              min={15000}
              max={400000}
              step={5000}
              value={monthlyIncomeInr}
              onChange={(e) => setMonthlyIncomeInr(Number(e.target.value))}
              className="w-full ledger-range"
            />
          </div>

          <div>
            <label
              htmlFor="sim-cibil"
              className="block text-[12px] font-medium text-[#4B525C] mb-1 tabular-nums"
            >
              CIBIL Score: {cibilScore === 0 ? "0 / New to Credit" : cibilScore}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[0, 710, 745, 775, 805].map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setCibilScore(sc)}
                  className={`px-2.5 py-1 rounded-md text-[12px] border tabular-nums cursor-pointer ${
                    cibilScore === sc
                      ? "bg-[#1A1D21] border-[#1A1D21] text-white"
                      : "bg-white border-[#E4E4DF] text-[#4B525C]"
                  }`}
                >
                  {sc === 0 ? "NTC (0)" : sc}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[12px] font-medium text-[#4B525C] mb-1">
              City / Pincode Tier
            </span>
            <div className="flex gap-1.5">
              {(
                [
                  { id: "metro_tier1", label: "Metro / T1" },
                  { id: "tier2", label: "Tier-2" },
                  { id: "tier3", label: "Tier-3" },
                ] as const
              ).map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setCityTier(ct.id)}
                  className={`px-2.5 py-1 rounded-md text-[12px] border cursor-pointer ${
                    cityTier === ct.id
                      ? "bg-[#0F5C4D] border-[#0F5C4D] text-white"
                      : "bg-white border-[#E4E4DF] text-[#4B525C]"
                  }`}
                >
                  {ct.label}
                </button>
              ))}
            </div>
          </div>

          {targetIssuer === "hdfc" && (
            <div className="space-y-1.5">
              <span className="block text-[12px] font-medium text-[#4B525C]">
                Existing HDFC Portfolio
              </span>
              <label className="flex items-center gap-2 text-[12.5px] text-[#1A1D21] cursor-pointer">
                <input
                  type="checkbox"
                  checked={holdsHdfcCoreCard}
                  onChange={(e) => {
                    setHoldsHdfcCoreCard(e.target.checked);
                    if (e.target.checked) setHoldsHdfcCobrandedOnly(false);
                  }}
                />
                <span>Hold HDFC Core (Millennia / Regalia / Infinia)</span>
              </label>
              <label className="flex items-center gap-2 text-[12.5px] text-[#1A1D21] cursor-pointer">
                <input
                  type="checkbox"
                  checked={holdsHdfcCobrandedOnly}
                  onChange={(e) => {
                    setHoldsHdfcCobrandedOnly(e.target.checked);
                    if (e.target.checked) setHoldsHdfcCoreCard(false);
                  }}
                />
                <span>Hold ONLY Swiggy / Tata Neu / Co-branded</span>
              </label>
            </div>
          )}

          {targetIssuer === "axis" && (
            <div>
              <span className="block text-[12px] font-medium text-[#4B525C] mb-1">
                Active Axis Personal Cards
              </span>
              <div className="flex gap-1.5">
                {[0, 1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAxisActiveCardsCount(n)}
                    className={`px-3 py-1 rounded-md text-[12.5px] border tabular-nums cursor-pointer ${
                      axisActiveCardsCount === n
                        ? "bg-[#0F5C4D] border-[#0F5C4D] text-white"
                        : "bg-white border-[#E4E4DF] text-[#4B525C]"
                    }`}
                  >
                    {n} {n === 3 ? "(Max)" : ""}
                  </button>
                ))}
              </div>
            </div>
          )}

          {targetIssuer === "sbi" && (
            <div>
              <label
                htmlFor="sim-sbi-limit"
                className="block text-[12px] font-medium text-[#4B525C] mb-1 tabular-nums"
              >
                Total Credit Limit Across All Banks: ₹{totalUnsecuredLimitLakhs}L
              </label>
              <input
                id="sim-sbi-limit"
                type="range"
                min={0}
                max={40}
                step={1}
                value={totalUnsecuredLimitLakhs}
                onChange={(e) => setTotalUnsecuredLimitLakhs(Number(e.target.value))}
                className="w-full ledger-range"
              />
            </div>
          )}
        </div>

        {/* Verdict Panel */}
        <div className="lg:col-span-5 rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-4 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[12px] font-medium px-2.5 py-1 rounded-full ${
                  verdict.probabilityPct >= 72
                    ? "bg-[#EEF5F2] text-[#0F5C4D]"
                    : verdict.probabilityPct >= 45
                      ? "bg-[#FEF6EA] text-[#9A5B13]"
                      : "bg-[#FDF2F2] text-[#991B1B]"
                }`}
              >
                {verdict.tierLabel}
              </span>
              <span className="text-[22px] font-medium text-[#1A1D21] tabular-nums">
                {verdict.probabilityPct}% fit
              </span>
            </div>

            {verdict.blockers.map((b) => (
              <div
                key={b}
                className="flex items-start gap-2 bg-[#FDF2F2] border border-[#FECACA] rounded-lg px-3 py-2 text-[12px] text-[#991B1B]"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{b}</span>
              </div>
            ))}

            {verdict.greenFlags.map((g) => (
              <div
                key={g}
                className="flex items-start gap-2 bg-[#EEF5F2] border border-[#CBE0D7] rounded-lg px-3 py-2 text-[12px] text-[#0F5C4D]"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{g}</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E4E4DF] rounded-lg p-3 text-[12px] text-[#4B525C] leading-relaxed">
            <strong className="text-[#1A1D21]">Insider Playbook:</strong> {verdict.playbookTip}
          </div>
        </div>
      </div>
    </section>
  );
}
