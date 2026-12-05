import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { getBanksIndexAsync, getDevaluationTrackerAsync } from "@/lib/data";
import { BanksDirectoryClient } from "@/components/BanksDirectoryClient";
import { JsonLd } from "@/components/JsonLd";
import { buildBreadcrumbJsonLd, buildCollectionJsonLd, buildPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const idx = await getBanksIndexAsync();
  return buildPageMetadata({
    title: `All ${idx.total_banks} Credit Card Issuers in India — Cards by cogify`,
    description: `Complete index of ${idx.total_banks} Indian banks and credit card issuers (${idx.total_cards} active cards) with LTF availability, UPI RuPay options, lounge coverage, and devaluation risk.`,
    path: "/banks",
    ogParams: { type: "home" },
    ogAlt: `All ${idx.total_banks} Indian Credit Card Issuers — Cards by cogify`,
  });
}

export default async function BanksPage() {
  const [banksIndex, devalTracker] = await Promise.all([
    getBanksIndexAsync(),
    getDevaluationTrackerAsync(),
  ]);
  const profiles = devalTracker.issuer_devaluation_profiles || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <JsonLd
        data={buildCollectionJsonLd({
          name: `All ${banksIndex.total_banks} Indian Credit Card Issuers`,
          description: `Directory of ${banksIndex.total_banks} Indian banks & credit card issuers covering ${banksIndex.total_cards} active credit cards.`,
          path: "/banks",
          itemCount: banksIndex.total_banks,
        })}
      />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Banks & Issuers", path: "/banks" },
        ])}
      />
      <div className="border-b border-[#E4E4DF] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[12px] text-[#0F5C4D] bg-[#EEF5F2] px-2.5 py-1 rounded-md">
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            {banksIndex.total_banks} Verified Indian Issuers
          </span>
          <h1 className="text-[26px] sm:text-[30px] font-medium text-[#1A1D21] tracking-[-0.02em] mt-2">
            Credit Cards by Bank &amp; Issuer
          </h1>
          <p className="text-[14.5px] text-[#4B525C] mt-1">
            Browse all {banksIndex.total_cards} cards organized across {banksIndex.total_banks} banks,
            co-brand fintech issuers, and cooperative banks.
          </p>
        </div>

        <Link
          href="/devaluations"
          className="text-[13px] font-medium text-[#0F5C4D] hover:underline shrink-0"
        >
          View Devaluation Tracker →
        </Link>
      </div>

      <BanksDirectoryClient
        initialBanks={banksIndex.banks}
        initialProfiles={profiles}
      />
    </div>
  );
}
