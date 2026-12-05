import type { Metadata } from "next";
import {
  getAllCardsAsync,
  getMccCodesMasterAsync,
  getMerchantDirectory,
  selectSsrCardSlice,
} from "@/lib/data";
import { MerchantsClient } from "@/components/MerchantsClient";
import { buildPageMetadata } from "@/lib/seo";

const directory = getMerchantDirectory();

export const metadata: Metadata = buildPageMetadata({
  title: `Merchant MCC, 280+ Codes & Card Exclusions (${directory.total_brands} Brands)`,
  description:
    "Verify whether an Indian merchant, 4-digit MCC code, or payment-page billing descriptor earns 5% or triggers 0% exclusions across SBI Cashback, Swiggy HDFC, HDFC, Axis, ICICI & BOBCARD.",
  path: "/merchants",
  keywords: [
    "SBI Cashback MCC list",
    "Swiggy HDFC MCC codes",
    "credit card 4 digit MCC lookup India",
    "credit card statement descriptor check",
    "which credit card to use on merchant",
  ],
  ogParams: {
    type: "home",
    title: "Merchant & 4-Digit MCC Code Advisor",
    sub: `${directory.total_brands} brands · ${directory.total_descriptors} descriptors · 280+ MCC codes`,
  },
});

export default async function MerchantsPage() {
  const [cards, mccMaster] = await Promise.all([
    getAllCardsAsync(),
    getMccCodesMasterAsync(),
  ]);
  const ssrMcc = {
    ...mccMaster,
    mcc_codes: (mccMaster.mcc_codes || []).slice(0, 24),
  };
  return (
    <MerchantsClient
      directory={directory}
      mccMaster={ssrMcc}
      cards={selectSsrCardSlice(cards, 36)}
    />
  );
}
