"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  Copy,
  FileSignature,
  Mail,
  Scale,
} from "lucide-react";
import { BANK_HELP_DIRECTORY, type BankHelpEntry } from "@/lib/bankHelpDirectory";
import {
  ESCALATION_TEMPLATES,
  computeRbiEscalationTimeline,
  generateBankEscalationDraft,
  type EscalationTemplateId,
} from "@/lib/interactiveTools";
import { formatInr } from "@/lib/format";

interface EscalationDraftStudioProps {
  defaultBank?: BankHelpEntry;
  initialTemplateId?: EscalationTemplateId;
  initialCardName?: string;
}

export function EscalationDraftStudio({
  defaultBank,
  initialTemplateId = "ltf_conversion",
  initialCardName = "",
}: EscalationDraftStudioProps) {
  const [selectedBankSlug, setSelectedBankSlug] = useState<string>(
    defaultBank?.bank_slug ?? BANK_HELP_DIRECTORY[0]?.bank_slug ?? "hdfc-bank"
  );
  const [templateId, setTemplateId] = useState<EscalationTemplateId>(initialTemplateId);
  const [cardName, setCardName] = useState<string>(initialCardName);
  const [last4, setLast4] = useState<string>("");
  const [srTicket, setSrTicket] = useState<string>("");
  const [amountInr, setAmountInr] = useState<number>(0);
  const [filedDateIso, setFiledDateIso] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [extraDetails, setExtraDetails] = useState<string>("");
  const [copiedField, setCopiedField] = useState<"all" | "subject" | null>(null);

  const activeBank = useMemo(
    () =>
      defaultBank ??
      BANK_HELP_DIRECTORY.find((b) => b.bank_slug === selectedBankSlug) ??
      BANK_HELP_DIRECTORY[0],
    [defaultBank, selectedBankSlug]
  );

  const activeTemplate = useMemo(
    () =>
      ESCALATION_TEMPLATES.find((t) => t.id === templateId) ?? ESCALATION_TEMPLATES[0],
    [templateId]
  );

  const draft = useMemo(
    () =>
      generateBankEscalationDraft({
        templateId,
        bankName: activeBank.bank,
        cardName: cardName || `${activeBank.bank} Credit Card`,
        last4Digits: last4,
        srTicketId: srTicket,
        disputeAmountInr: amountInr,
        filedDateIso,
        extraDetails,
      }),
    [templateId, activeBank.bank, cardName, last4, srTicket, amountInr, filedDateIso, extraDetails]
  );

  const slaTimeline = useMemo(
    () => computeRbiEscalationTimeline(filedDateIso),
    [filedDateIso]
  );

  const targetEmail =
    activeTemplate.recommendedTier === "l3"
      ? activeBank.l3PnoEmail || activeBank.l2NodalEmail || activeBank.l1Email
      : activeTemplate.recommendedTier === "l2"
        ? activeBank.l2NodalEmail || activeBank.l1Email
        : activeBank.l1Email;

  const mailtoHref = useMemo(() => {
    const cleanEmail = (targetEmail || "").split(/[,;/\s]+/)[0]?.trim() || "";
    if (!cleanEmail.includes("@")) return "#";
    return `mailto:${cleanEmail}?subject=${encodeURIComponent(
      draft.subject
    )}&body=${encodeURIComponent(draft.body)}`;
  }, [targetEmail, draft]);

  const handleCopy = (mode: "all" | "subject") => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    const text =
      mode === "subject"
        ? draft.subject
        : `To: ${targetEmail}\nSubject: ${draft.subject}\n\n${draft.body}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedField(mode);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <section className="bg-white border border-[#E4E4DF] rounded-2xl p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E4DF] pb-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#0F5C4D] bg-[#EEF5F2] px-2.5 py-0.5 rounded">
            <FileSignature className="w-3.5 h-3.5" aria-hidden="true" />
            RBI-Backed Dispute, LTF &amp; Escalation Studio
          </span>
          <h2 className="text-[20px] font-medium text-[#1A1D21]">
            1-Click Bank Email Generator &amp; 30-Day RBI SLA Calculator
          </h2>
          <p className="text-[13px] text-[#4B525C]">
            Generate formal LTF conversion, fee waiver, missing MCC cashback, Zero-Liability fraud, or ₹500/day delayed closure notices pre-addressed to the right officer.
          </p>
        </div>
      </div>

      {/* Template Pills */}
      <div className="flex flex-wrap gap-2">
        {ESCALATION_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => setTemplateId(tpl.id)}
            className={`px-3 py-2 rounded-xl border text-[12.5px] transition-colors cursor-pointer ${
              templateId === tpl.id
                ? "bg-[#0F5C4D] border-[#0F5C4D] text-white font-medium"
                : "bg-[#FAF9F6] border-[#E4E4DF] text-[#1A1D21] hover:border-[#0F5C4D]/50"
            }`}
          >
            {tpl.shortLabel}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Form Inputs + SLA Calculator */}
        <div className="lg:col-span-5 space-y-4">
          {!defaultBank && (
            <div>
              <label
                htmlFor="esc-bank-select"
                className="block text-[12px] font-medium text-[#4B525C] mb-1"
              >
                Select Issuing Bank
              </label>
              <select
                id="esc-bank-select"
                value={selectedBankSlug}
                onChange={(e) => setSelectedBankSlug(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] bg-[#FAF9F6] border border-[#C9C9C2] rounded-xl focus:outline-none focus:border-[#0F5C4D]"
              >
                {BANK_HELP_DIRECTORY.map((b) => (
                  <option key={b.bank_slug} value={b.bank_slug}>
                    {b.bank}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="esc-card-name"
                className="block text-[12px] font-medium text-[#4B525C] mb-1"
              >
                Card Name
              </label>
              <input
                id="esc-card-name"
                type="text"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                placeholder={`e.g. ${activeBank.bank} Regalia / Cashback`}
                className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl"
              />
            </div>
            <div>
              <label
                htmlFor="esc-last4"
                className="block text-[12px] font-medium text-[#4B525C] mb-1"
              >
                Last 4 Digits
              </label>
              <input
                id="esc-last4"
                type="text"
                maxLength={4}
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="4821"
                className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="esc-sr"
                className="block text-[12px] font-medium text-[#4B525C] mb-1"
              >
                Prior SR / Ticket ID
              </label>
              <input
                id="esc-sr"
                type="text"
                value={srTicket}
                onChange={(e) => setSrTicket(e.target.value)}
                placeholder="e.g. SR2026110942"
                className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl"
              />
            </div>
            <div>
              <label
                htmlFor="esc-amt"
                className="block text-[12px] font-medium text-[#4B525C] mb-1"
              >
                Dispute / Fee Amount (₹)
              </label>
              <input
                id="esc-amt"
                type="number"
                min={0}
                value={amountInr || ""}
                onChange={(e) => setAmountInr(Math.max(0, Number(e.target.value) || 0))}
                placeholder="e.g. 2999"
                className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="esc-date"
              className="block text-[12px] font-medium text-[#4B525C] mb-1"
            >
              Original L1 Complaint / Closure Request Date
            </label>
            <input
              id="esc-date"
              type="date"
              value={filedDateIso}
              onChange={(e) => setFiledDateIso(e.target.value)}
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="esc-notes"
              className="block text-[12px] font-medium text-[#4B525C] mb-1"
            >
              Optional Specific Details (Merchant, Txn Date, Promise)
            </label>
            <input
              id="esc-notes"
              type="text"
              value={extraDetails}
              onChange={(e) => setExtraDetails(e.target.value)}
              placeholder="e.g. Swiped ₹18,000 on 12 Nov at Amazon India..."
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl"
            />
          </div>

          {/* 30-Day RBI SLA Countdown Box */}
          <div className="bg-[#FAF9F6] border border-[#E4E4DF] rounded-xl p-3.5 space-y-2 text-[12px] tabular-nums">
            <div className="flex items-center justify-between font-medium text-[#1A1D21]">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-[#0F5C4D]" />
                RBI Escalation SLA Tracker
              </span>
              <span className="text-[#0F5C4D]">{slaTimeline.daysElapsed}d elapsed</span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="bg-white border border-[#E4E4DF] rounded-lg p-2">
                <span className="block text-[10.5px] text-[#717882]">L2 Nodal (D+7)</span>
                <span className="font-medium text-[#1A1D21]">{slaTimeline.l2UnlockDate}</span>
              </div>
              <div className="bg-white border border-[#E4E4DF] rounded-lg p-2">
                <span className="block text-[10.5px] text-[#717882]">L3 PNO (D+14)</span>
                <span className="font-medium text-[#1A1D21]">{slaTimeline.l3PnoUnlockDate}</span>
              </div>
              <div className="bg-[#EEF5F2] border border-[#CBE0D7] rounded-lg p-2">
                <span className="block text-[10.5px] text-[#0F5C4D]">RBI CMS (D+30)</span>
                <span className="font-medium text-[#0F5C4D]">
                  {slaTimeline.rbiOmbudsmanUnlockDate}
                </span>
              </div>
            </div>
            {templateId === "closure_delay_500" && slaTimeline.closurePenaltyAccruedInr > 0 && (
              <p className="text-[#166534] bg-[#EEF5F2] px-2.5 py-1.5 rounded-lg font-medium">
                Estimated ₹500/day RBI closure delay compensation:{" "}
                {formatInr(slaTimeline.closurePenaltyAccruedInr)}
              </p>
            )}
            <p className="text-[#4B525C]">{slaTimeline.currentRecommendedStage}</p>
          </div>
        </div>

        {/* Live Email Preview */}
        <div className="lg:col-span-7 bg-[#FAF9F6] border border-[#E4E4DF] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4DF] pb-3 text-[12.5px]">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[#717882] truncate">
                  Target Desk:{" "}
                  <span className="font-medium text-[#1A1D21]">{targetEmail}</span>
                </p>
                <p className="text-[#0F5C4D] text-[11.5px]">
                  <Scale className="w-3 h-3 inline mr-1" />
                  {activeTemplate.rbiRef}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy("all")}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-white border border-[#C9C9C2] hover:border-[#0F5C4D] text-[#1A1D21] px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  {copiedField === "all" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F5C4D]" />
                      <span>Copied Full Draft</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Email</span>
                    </>
                  )}
                </button>
                {mailtoHref !== "#" && (
                  <a
                    href={mailtoHref}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#0F5C4D] hover:bg-[#0B473B] text-white px-3.5 py-1.5 rounded-lg transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Open in Mail App</span>
                  </a>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E4E4DF] rounded-xl px-3.5 py-2.5 text-[13px]">
              <span className="text-[#717882]">Subject: </span>
              <span className="font-medium text-[#1A1D21]">{draft.subject}</span>
            </div>

            <pre className="bg-white border border-[#E4E4DF] rounded-xl p-4 text-[12.5px] text-[#1A1D21] whitespace-pre-wrap font-sans leading-relaxed max-h-[340px] overflow-y-auto">
              {draft.body}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
