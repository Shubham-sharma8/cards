import type { Metadata } from "next";
import {
  getAllCardsAsync,
  getMccCodesMasterAsync,
  getMerchantDirectory,
  getMerchantDirectoryAsync,
  selectSsrCardSlice,
} from "@/lib/data";
import { MerchantsClient } from "@/components/MerchantsClient";
import { buildPageMetadata } from "@/lib/seo";

const fallbackDirectory = getMerchantDirectory();

export const metadata: Metadata = buildPageMetadata({
  title: `Merchant MCC, 280+ Codes & Card Exclusions (${fallbackDirectory.total_brands} Brands)`,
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
    sub: `${fallbackDirectory.total_brands} brands · ${fallbackDirectory.total_descriptors} descriptors · 280+ MCC codes`,
  },
});

export default async function MerchantsPage() {
  const [cards, directory, mccMaster] = await Promise.all([
    getAllCardsAsync(),
    getMerchantDirectoryAsync(),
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
