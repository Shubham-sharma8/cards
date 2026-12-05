import React, { Suspense } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { MyCardsClient } from "@/components/MyCardsClient";
import { getAllCardsAsync, getFeeWaiverMapAsync, selectSsrCardSlice } from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata, buildWebAppJsonLd } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "My Cards Portfolio Optimizer, Bill Tracker & Lounge Quota Counter | Cards by cogify",
  description:
    "Free Indian credit card wallet command center: track monthly bill due dates, lounge & golf quotas, annual fee waiver progress, 12-category swipe cheat-sheet, and Clear Your Clutter verdicts.",
  path: "/my-cards",
  keywords: [
    "credit card portfolio optimizer India",
    "credit card lounge quota tracker",
    "which credit cards to keep or close India",
    "credit card annual fee waiver tracker",
    "credit card swipe cheat sheet India",
  ],
  ogParams: { type: "advisor" },
});

export default async function MyCardsPage() {
  const [cards, waiverMap] = await Promise.all([getAllCardsAsync(), getFeeWaiverMapAsync()]);

  return (
    <>
      <JsonLd
        data={buildWebAppJsonLd({
          name: "Cards by cogify — My Cards Wallet Optimizer & Quota Tracker",
          description:
            "Track Indian credit card bill due dates, airport lounge & golf quotas, annual fee waiver milestones, and 12-category optimal swipe routing.",
          path: "/my-cards",
        })}
      />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "My Cards Optimizer", path: "/my-cards" },
        ])}
      />
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 text-[14px] text-[#717882]">
            Loading My Cards wallet optimizer...
          </div>
        }
      >
        <MyCardsClient cards={selectSsrCardSlice(cards, 36)} waiverMap={waiverMap} />
      </Suspense>
    </>
  );
}
