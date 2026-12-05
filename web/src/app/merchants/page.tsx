import type { Metadata } from "next";
import {
  getAllCardsAsync,
  getMccCodesMasterAsync,
  getMerchantDirectory,
  getMerchantDirectoryAsync,
  selectSsrCardSlice,
} from "@/lib/data";
import { JsonLd } from "@/components/JsonLd";
import { MerchantsClient } from "@/components/MerchantsClient";
import {
  buildBreadcrumbJsonLd,
  buildCollectionJsonLd,
  buildPageMetadata,
  buildWebAppJsonLd,
} from "@/lib/seo";

const fallbackDirectory = getMerchantDirectory();

export const metadata: Metadata = buildPageMetadata({
  title: `Merchant MCC Lookup, 280+ Codes & Card Exclusions (${fallbackDirectory.total_brands} Brands) | Cards by cogify`,
  description:
    "Verify whether an Indian merchant, 4-digit MCC code, or payment-page billing descriptor earns 5% or triggers 0% exclusions across SBI Cashback, Swiggy HDFC, HDFC, Axis, ICICI & BOBCARD.",
  path: "/merchants",
  keywords: [
    "SBI Cashback MCC list",
    "Swiggy HDFC MCC codes",
    "credit card 4 digit MCC lookup India",
    "credit card statement descriptor check",
    "which credit card to use on merchant",
    "MCC 5094 jewellery credit card India",
    "MCC 9311 income tax credit card",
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
    <>
      <JsonLd
        data={buildWebAppJsonLd({
          name: "Merchant Statement Descriptor & 4-Digit MCC Code Checker",
          description: `Check ${directory.total_brands} Indian merchants, ${directory.total_descriptors} billing descriptors, and 280+ MCC codes for credit card reward eligibility and 0% exclusions.`,
          path: "/merchants",
        })}
      />
      <JsonLd
        data={buildCollectionJsonLd({
          name: "Indian Merchant MCC & Credit Card Exclusion Directory",
          description: "Verified merchant category codes (MCCs) and billing descriptors for Indian credit cards.",
          path: "/merchants",
          itemCount: directory.total_brands,
        })}
      />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Merchant & MCC Lookup", path: "/merchants" },
        ])}
      />
      <MerchantsClient
        directory={directory}
        mccMaster={ssrMcc}
        cards={selectSsrCardSlice(cards, 36)}
      />
    </>
  );
}
