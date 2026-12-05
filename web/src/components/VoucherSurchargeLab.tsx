"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Percent,
  Sparkles,
} from "lucide-react";
import {
  DEAD_SPEND_SCENARIOS,
  VOUCHER_BRAND_PROFILES,
  VOUCHER_PORTAL_PROFILES,
  evaluateVoucherArbitrage,
} from "@/lib/interactiveTools";
import { formatInr } from "@/lib/format";

export function VoucherSurchargeLab() {
  const [labMode, setLabMode] = useState<"voucher" | "dead_spend">("voucher");

  // Voucher Lab State
  const [portalId, setPortalId] = useState<string>("infinia_smartbuy");
  const [brandId, setBrandId] = useState<string>("amazon_pay");
  const [voucherAmount, setVoucherAmount] = useState<number>(10000);
  const [redemptionMode, setRedemptionMode] = useState<"travel" | "cash">("travel");

  // Dead-Spend Surcharge Lab State
  const [deadScenarioId, setDeadScenarioId] = useState<string>("advance_tax");
  const [deadAmount, setDeadAmount] = useState<number>(100000);
  const [portalFeePct, setPortalFeePct] = useState<number>(0.94);

  const voucherRes = useMemo(
    () =>
      evaluateVoucherArbitrage({
        portalId,
        brandId,
        amountInr: voucherAmount,
        redemptionMode,
      }),
    [portalId, brandId, voucherAmount, redemptionMode]
  );

  const activeDeadScenario = useMemo(
    () =>
      DEAD_SPEND_SCENARIOS.find((d) => d.id === deadScenarioId) ??
      DEAD_SPEND_SCENARIOS[0],
    [deadScenarioId]
  );

  return (
    <div className="space-y-6">
      {/* Sub-mode switcher */}
      <div className="bg-white border border-[#E4E4DF] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#0F5C4D] bg-[#EEF5F2] px-2.5 py-0.5 rounded">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Pro Arbitrage &amp; Fee Leakage Studio
          </span>
          <h2 className="text-[18px] sm:text-[20px] font-medium text-[#1A1D21] mt-1">
            SmartBuy / GyFTR Voucher &amp; Surcharge Arbitrage Lab
          </h2>
          <p className="text-[13px] text-[#4B525C]">
            Test whether portal convenience fees (+18% GST) beat direct swiping on vouchers, tax, rent &amp; tuition.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-1 shrink-0">
          <button
            type="button"
            onClick={() => setLabMode("voucher")}
            className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
              labMode === "voucher"
                ? "bg-[#0F5C4D] text-white"
                : "text-[#4B525C] hover:text-[#1A1D21]"
            }`}
          >
            Gift Voucher Math
          </button>
          <button
            type="button"
            onClick={() => {
              setLabMode("dead_spend");
              setPortalFeePct(activeDeadScenario.defaultFeeWithGstPct);
              setDeadAmount(activeDeadScenario.defaultAmountInr);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
              labMode === "dead_spend"
                ? "bg-[#0F5C4D] text-white"
                : "text-[#4B525C] hover:text-[#1A1D21]"
            }`}
          >
            Tax, Rent &amp; Tuition ROI
          </button>
        </div>
      </div>

      {labMode === "voucher" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Controls */}
          <div className="lg:col-span-7 bg-white border border-[#E4E4DF] rounded-2xl p-5 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[#1A1D21]">
                1. Card &amp; Multiplier Portal
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {VOUCHER_PORTAL_PROFILES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPortalId(p.id)}
                    className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      portalId === p.id
                        ? "bg-[#EEF5F2] border-[#0F5C4D] text-[#1A1D21]"
                        : "bg-[#FAF9F6] border-[#E4E4DF] text-[#4B525C] hover:border-[#C9C9C2]"
                    }`}
                  >
                    <span className="block text-[13px] font-medium text-[#1A1D21]">
                      {p.name}
                    </span>
                    <span className="block text-[11.5px] text-[#717882] mt-0.5 tabular-nums">
                      Up to {p.grossReturnPctTravel}% · Cap {formatInr(p.monthlyCapRewardInr)}/mo
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[#1A1D21]">
                2. Voucher Brand (Convenience Fee + 18% GST auto-applied)
              </label>
              <div className="flex flex-wrap gap-2">
                {VOUCHER_BRAND_PROFILES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBrandId(b.id)}
                    className={`px-3 py-2 rounded-xl border text-[12.5px] transition-colors cursor-pointer ${
                      brandId === b.id
                        ? "bg-[#1A1D21] border-[#1A1D21] text-white font-medium"
                        : "bg-[#FAF9F6] border-[#E4E4DF] text-[#1A1D21] hover:border-[#0F5C4D]/50"
                    }`}
                  >
                    {b.name}{" "}
                    <span className="opacity-80 tabular-nums">
                      ({b.convenienceFeePctBeforeGst === 0 ? "0% fee" : `${b.convenienceFeePctBeforeGst}%+GST`})
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label
                  htmlFor="voucher-amt-input"
                  className="block text-[12.5px] font-medium text-[#1A1D21] mb-1.5"
                >
                  3. Voucher Amount (₹)
                </label>
                <input
                  id="voucher-amt-input"
                  type="number"
                  min={500}
                  max={200000}
                  step={500}
                  value={voucherAmount}
                  onChange={(e) => setVoucherAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2 text-[14px] bg-[#FAF9F6] border border-[#C9C9C2] rounded-xl tabular-nums focus:outline-none focus:border-[#0F5C4D]"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[2000, 6000, 10000, 20000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVoucherAmount(v)}
                      className="text-[11.5px] bg-[#F3F2EE] hover:bg-[#E4E4DF] px-2.5 py-1 rounded-md tabular-nums cursor-pointer"
                    >
                      {formatInr(v)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[12.5px] font-medium text-[#1A1D21] mb-1.5">
                  4. Points Redemption Mode
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRedemptionMode("travel")}
                    className={`py-2 px-3 rounded-xl border text-[12.5px] cursor-pointer ${
                      redemptionMode === "travel"
                        ? "bg-[#0F5C4D] border-[#0F5C4D] text-white font-medium"
                        : "bg-[#FAF9F6] border-[#E4E4DF] text-[#4B525C]"
                    }`}
                  >
                    Flights / Accor
                  </button>
                  <button
                    type="button"
                    onClick={() => setRedemptionMode("cash")}
                    className={`py-2 px-3 rounded-xl border text-[12.5px] cursor-pointer ${
                      redemptionMode === "cash"
                        ? "bg-[#0F5C4D] border-[#0F5C4D] text-white font-medium"
                        : "bg-[#FAF9F6] border-[#E4E4DF] text-[#4B525C]"
                    }`}
                  >
                    Statement Cash
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Live Output */}
          <div className="lg:col-span-5 bg-white border border-[#E4E4DF] rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#717882]">{voucherRes.portal.portalLabel}</span>
                <span
                  className={`text-[11.5px] font-medium px-2.5 py-1 rounded-full ${
                    voucherRes.verdict === "BUY_VOUCHER"
                      ? "bg-[#EEF5F2] text-[#0F5C4D]"
                      : voucherRes.verdict === "SWIPE_DIRECT"
                        ? "bg-[#FDF2F2] text-[#991B1B]"
                        : "bg-[#FEF6EA] text-[#9A5B13]"
                  }`}
                >
                  {voucherRes.verdict === "BUY_VOUCHER"
                    ? "✅ Buy Voucher Wins"
                    : voucherRes.verdict === "SWIPE_DIRECT"
                      ? "⚠️ Swipe Card Directly"
                      : "⚖️ Marginal Difference"}
                </span>
              </div>

              <div className="bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl p-4 space-y-2.5 tabular-nums text-[13.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-[#4B525C]">Gross Multiplier Value</span>
                  <span className="font-medium text-[#1A1D21]">
                    +{formatInr(voucherRes.grossVoucherRewardInr)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#4B525C]">
                    Portal Fee ({voucherRes.feeWithGstPct}% incl. GST)
                  </span>
                  <span className="text-[#991B1B]">
                    -{formatInr(voucherRes.convenienceFeeInr)}
                  </span>
                </div>
                <div className="border-t border-[#E4E4DF] pt-2.5 flex items-center justify-between">
                  <span className="font-medium text-[#1A1D21]">True Net Voucher Profit</span>
                  <span className="text-[18px] font-medium text-[#0F5C4D]">
                    {voucherRes.netVoucherProfitInr >= 0 ? "+" : ""}
                    {formatInr(voucherRes.netVoucherProfitInr)} ({voucherRes.netVoucherYieldPct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12.5px] text-[#717882]">
                  <span>vs Direct Card Swipe ({voucherRes.portal.baseDirectSwipePct}%)</span>
                  <span>+{formatInr(voucherRes.directSwipeRewardInr)}</span>
                </div>
              </div>

              <p className="text-[13px] text-[#4B525C] leading-relaxed">
                {voucherRes.explanation}
              </p>
            </div>

            <div className="bg-[#FEF6EA] border border-[#F2D7B4] rounded-xl px-3.5 py-2.5 text-[12px] text-[#854D0E]">
              <strong>Rule Note:</strong> {voucherRes.portal.notes} {voucherRes.brand.notes}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E4DF] rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap gap-2">
            {DEAD_SPEND_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setDeadScenarioId(sc.id);
                  setDeadAmount(sc.defaultAmountInr);
                  setPortalFeePct(sc.defaultFeeWithGstPct);
                }}
                className={`px-3.5 py-2 rounded-xl border text-[13px] transition-colors cursor-pointer ${
                  deadScenarioId === sc.id
                    ? "bg-[#0F5C4D] border-[#0F5C4D] text-white font-medium"
                    : "bg-[#FAF9F6] border-[#E4E4DF] text-[#1A1D21]"
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl p-4">
            <div>
              <label
                htmlFor="dead-spend-amt"
                className="block text-[12.5px] font-medium text-[#1A1D21] mb-1"
              >
                Payment Amount (₹)
              </label>
              <input
                id="dead-spend-amt"
                type="number"
                min={1000}
                step={5000}
                value={deadAmount}
                onChange={(e) => setDeadAmount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-[14px] bg-white border border-[#C9C9C2] rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="dead-spend-fee"
                className="block text-[12.5px] font-medium text-[#1A1D21] mb-1"
              >
                Portal / PG Fee % (incl. GST)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="dead-spend-fee"
                  type="number"
                  min={0}
                  max={5}
                  step={0.05}
                  value={portalFeePct}
                  onChange={(e) => setPortalFeePct(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-[14px] bg-white border border-[#C9C9C2] rounded-lg tabular-nums"
                />
                <Percent className="w-4 h-4 text-[#717882] shrink-0" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {activeDeadScenario.strategies.map((st) => {
              const totalFeePct = portalFeePct + st.extraBankSurchargePct;
              const feeInr = Math.round(deadAmount * (totalFeePct / 100));
              const grossInr = Math.round(deadAmount * (st.grossYieldPct / 100));
              const netInr = grossInr - feeInr;
              const positive = netInr > 0;
              return (
                <div
                  key={st.cardName}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    positive
                      ? "bg-[#EEF5F2]/55 border-[#CBE0D7]"
                      : "bg-[#FDF2F2]/60 border-[#FECACA]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[14px] font-medium text-[#1A1D21]">{st.cardName}</p>
                      <p className="text-[11.5px] text-[#717882]">{st.bank}</p>
                    </div>
                    {positive ? (
                      <CheckCircle2 className="w-4 h-4 text-[#0F5C4D] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#991B1B] shrink-0" />
                    )}
                  </div>

                  <div className="text-[12.5px] space-y-1 tabular-nums border-t border-[#E4E4DF] pt-2">
                    <div className="flex justify-between">
                      <span className="text-[#4B525C]">Gross Value ({st.grossYieldPct}%)</span>
                      <span>+{formatInr(grossInr)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4B525C]">
                        Total Surcharges ({totalFeePct.toFixed(2)}%)
                      </span>
                      <span className="text-[#991B1B]">-{formatInr(feeInr)}</span>
                    </div>
                    <div className="flex justify-between font-medium pt-1">
                      <span>Net ROI</span>
                      <span className={positive ? "text-[#166534]" : "text-[#991B1B]"}>
                        {netInr >= 0 ? "+" : ""}
                        {formatInr(netInr)}
                      </span>
                    </div>
                  </div>
                  <p className="text-[12px] text-[#4B525C] leading-relaxed">{st.note}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
