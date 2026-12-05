import React from "react";
import type { Metadata } from "next";
import {
  getAllCardsAsync,
  getCalculatorExtraMetaMapAsync,
  getTransferPartnersMasterAsync,
  selectSsrCardSlice,
} from "@/lib/data";
import { CalculatorClient, type CardCalcExtraMeta } from "@/components/CalculatorClient";
import { JsonLd } from "@/components/JsonLd";
import { buildBreadcrumbJsonLd, buildPageMetadata, buildWebAppJsonLd } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const cardCount = (await getAllCardsAsync()).length;
  return buildPageMetadata({
    title: `Real Cashback & Points Transfer Calculator (${cardCount} Cards) | Cards by cogify`,
    description: `Calculate real annual rupee returns after monthly caps, forex drag, 18% GST annual fee, and airline/hotel transfer ratios across all ${cardCount} active Indian credit cards.`,
    path: "/calculator",
    ogParams: { type: "calculator" },
    ogAlt: `Indian Credit Card Real Cashback & Miles Calculator (${cardCount} Cards)`,
  });
}

export default async function CalculatorPage() {
  const [cards, extraMap, transferMaster] = await Promise.all([
    getAllCardsAsync(),
    getCalculatorExtraMetaMapAsync(),
    getTransferPartnersMasterAsync(),
  ]);
  const ssrCards = selectSsrCardSlice(cards, 36);
  const extraByCardId: Record<string, CardCalcExtraMeta> = {};
  for (const c of ssrCards) {
    if (extraMap[c.card_id]) extraByCardId[c.card_id] = extraMap[c.card_id];
  }
  const ssrTransfers = {
    ...transferMaster,
    programs: (transferMaster.programs || []).slice(0, 6),
  };

  return (
    <>
      <JsonLd
        data={buildWebAppJsonLd({
          name: `Cards by cogify — Cashback & Points Calculator (${cards.length} Indian Cards)`,
          description:
            "Calculate real annual rupee returns after monthly caps, forex markup, 18% GST annual fee, and transfer partner miles across active Indian credit cards.",
          path: "/calculator",
        })}
      />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Cashback Calculator", path: "/calculator" },
        ])}
      />
      <CalculatorClient
        cards={ssrCards}
        extraByCardId={extraByCardId}
        transferMaster={ssrTransfers}
        totalCardCount={cards.length}
      />
    </>
  );
}
