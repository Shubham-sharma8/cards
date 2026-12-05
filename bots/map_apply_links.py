#!/usr/bin/env python3
"""
Map Clarifi affiliate links, Scapia/OneCard referral links, and official bank URLs
across master dossiers (data/cards_by_bank/*.json), credit_cards_master.json,
and app_search_index.json.

Precedence per card:
  1. Explicit user referral overrides (Scapia, OneCard)
  2. Active Clarifi CSV link (excluding 'Temporarily disabled' or non-HTTP URLs)
  3. Card's official bank product page (official_and_reference_links.bank_url)
"""

from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[1]
MASTER_DIR = ROOT_DIR / "data" / "master"
SEARCH_INDEX_PATH = MASTER_DIR / "app_search_index.json"
CREDIT_CARDS_MASTER_PATH = MASTER_DIR / "credit_cards_master.json"
DEFAULT_CSV_PATH = Path("/Users/shubhamsharma/Downloads/clarifi_card-links_6R3KZRGF_2026-12-05.csv")

SCAPIA_REFERRAL_URL = "https://apply.scapia.cards/landing_page?referral_code=prhdzi"
ONECARD_REFERRAL_URL = "https://onecard.onelink.me/Oneapp/ky9py3sg"

# Explicit user referral overrides (always win over CSV shortlinks)
REFERRAL_URL_BY_CARD_ID: dict[str, str] = {
    "federal_bank_scapia_credit_card": SCAPIA_REFERRAL_URL,
    "credit_card_onecard": ONECARD_REFERRAL_URL,
    "federal_bank_onecard_credit_card": ONECARD_REFERRAL_URL,
    "indian_bank_onecard_credit_card": ONECARD_REFERRAL_URL,
    "bobcard_onecard_credit_card": ONECARD_REFERRAL_URL,
    "sbm_bank_sbm_onecard_credit_card": ONECARD_REFERRAL_URL,
    "sbm_bank_sbm_bank_onecard_lite_credit_card": ONECARD_REFERRAL_URL,
    "south_indian_bank_onecard_credit_card": ONECARD_REFERRAL_URL,
}

# Audited mapping: Clarifi CSV "Card ID" -> dataset card_id (verified 1-to-1 against all 517 master cards)
CLARIFI_CSV_ID_TO_CARD_ID: dict[str, str] = {
    # Equitas
    "1156": "equitas_small_finance_bank_equitas_powermiles_credit_card",
    "1166": "equitas_small_finance_bank_equitas_selfe_credit_card",
    # CheQ / Unity / POP / Jupiter / Kiwi / ZET / UNI
    "1349": "au_small_finance_bank_cheq_au_credit_card",
    "1000": "unity_small_finance_bank_roar_bank_rupay_credit_card",
    "1046": "yes_bank_popclub_credit_card",
    "1202": "csb_bank_jupiter_edge_plus_csb_bank_rupay_credit_card",
    "1051": "yes_bank_klick_credit_card",
    "1125": "bobcard_bobcard_uni_goldx_credit_card",
    "1140": "sbm_bank_zet_credit_card",
    "1014": "indian_overseas_bank_iob_zet_credit_card",
    # YES BANK
    "1057": "yes_bank_zagg_credit_card",
    # Axis Bank
    "1029": "axis_bank_axis_bank_neo_credit_cards",
    "1072": "axis_bank_flipkart_axis_bank_credit_card",
    "1060": "axis_bank_indigo_axis_bank_credit_card",
    "1027": "axis_bank_privilege_credit_card",
    "1105": "axis_bank_rewards_credit_card",
    "1025": "lic_cards_lic_platinum_credit_card",
    "1303": "lic_cards_lic_signature_credit_card",
    "1265": "axis_bank_magnus_credit_card",
    "1002": "axis_bank_airtel_axis_bank_credit_card",
    "1048": "axis_bank_axis_bank_my_zone_credit_cards",
    "1244": "axis_bank_axis_bank_cashback_credit_card",
    "1099": "axis_bank_horizon_credit_card",
    "1123": "axis_bank_indianoil_credit_card",
    "1041": "axis_bank_select_credit_card",
    "1298": "axis_bank_ace_credit_card",
    "1274": "axis_bank_axis_shoppers_stop_credit_card",
    # BOBCARD
    "1109": "bobcard_bobcard_eterna_credit_card",
    "1107": "bobcard_bobcard_tiara_credit_card",
    "1179": "bobcard_bobcard_cashback_credit_card",
    "1347": "bobcard_bobcard_etihad_guest_credit_card",
    "1110": "bobcard_bobcard_easy_credit_card",
    "1108": "bobcard_bobcard_select_credit_card",
    "1106": "bobcard_bank_of_baroda_bobcard_premier_credit_card",
    # AU Small Finance Bank
    "1087": "au_small_finance_bank_au_small_finance_bank_lit_credit_card_lifetime_free_card",
    "1101": "au_small_finance_bank_vetta_credit_card",
    "1045": "au_small_finance_bank_altura_credit_card",
    "1102": "au_small_finance_bank_altura_plus_credit_card",
    "1019": "au_small_finance_bank_zenith_plus_credit_card",
    "1093": "au_small_finance_bank_spont_credit_card",
    "1088": "au_small_finance_bank_au_prathama_credit_card",
    "1092": "au_small_finance_bank_au_tejas_credit_card",
    "1097": "au_small_finance_bank_au_laksya_credit_card",
    "1055": "au_small_finance_bank_au_ananta_credit_card",
    "1090": "au_small_finance_bank_business_cashback_credit_card",
    "1081": "au_small_finance_bank_au_nomo_credit_card",
    # SBI Card
    "1296": "sbi_cashback_sbi_card",
    "1013": "sbi_bank_flipkart_sbi_credit_card",
    "1070": "sbi_bank_sbi_bpcl_credit_card_octane",
    "1026": "sbi_bank_sbi_bpcl_credit_card",
    "1037": "sbi_bank_simplyclick_credit_card",
    "1139": "sbi_bank_sbi_simply_save_credit_card",
    "1103": "sbi_bank_sbi_irctc_credit_card",
    "1176": "sbi_bank_sbi_miles_credit_card",
    "1058": "sbi_bank_sbi_elite_credit_card",
    "1287": "sbi_bank_sbi_prime_credit_card",
    "1115": "sbi_bank_tata_neu_plus_sbi_credit_card",
    "1083": "sbi_bank_tata_neu_infinity_sbi_credit_card",
    "1056": "sbi_bank_sbi_miles_prime_credit_card",
    "1061": "sbi_bank_sbi_miles_elite_credit_card",
    # HDFC Bank
    "1023": "hdfc_bank_tata_neu_hdfc_bank_credit_cards",
    "1021": "hdfc_bank_tata_neu_infinity_hdfc_bank_credit_card",
    "1325": "hdfc_bank_indianoil_hdfc_bank_credit_card",
    "1047": "hdfc_bank_marriott_bonvoy_hdfc_credit_card",
    "1040": "hdfc_bank_hdfc_regalia_gold_credit_card",
    "1116": "hdfc_bank_pixel_credit_cards",
    "1038": "hdfc_bank_pixel_go_credit_card",
    "1015": "hdfc_bank_swiggy_credit_card",
    "1043": "hdfc_bank_millennia_credit_card",
    "1182": "hdfc_bank_hdfc_bank_moneyback_plus_credit_card",
    "1322": "hdfc_bank_hdfc_bank_upi_rupay_credit_card",
    "1049": "hdfc_bank_irctc_hdfc_bank_credit_card",
    "1008": "hdfc_bank_freedom_credit_card",
    "1012": "hdfc_bank_shoppers_stop_black_credit_card",
    "1018": "hdfc_bank_shoppers_stop_credit_cards",
    "1016": "hdfc_bank_biz_first_credit_card",
    "1034": "hdfc_bank_biz_grow_credit_card",
    "1009": "hdfc_bank_biz_power_credit_card",
    "1052": "hdfc_bank_biz_black_credit_card",
    "1068": "hdfc_bank_diners_club_privilege_credit_card",
    "1066": "hdfc_bank_hdfc_diners_club_black_credit_card",
    "1344": "hdfc_bank_hdfc_giga_business_credit_card",
    # Kotak Mahindra Bank
    "1181": "kotak_mahindra_bank_league_platinum_credit_card",
    "1171": "kotak_mahindra_bank_kotak_cashback_plus_credit_card",
    "1065": "kotak_mahindra_bank_kotak_air_plus_credit_card",
    # IDFC FIRST Bank
    "1020": "idfc_first_bank_idfc_first_millennia_credit_card",
    "1028": "idfc_first_bank_idfc_first_wealth_credit_card",
    "1039": "idfc_first_bank_swyp_credit_card",
    "1098": "idfc_first_bank_idfc_first_hpcl_power_plus_credit_card",
    "1141": "idfc_first_bank_idfc_first_classic_credit_card",
    "1154": "idfc_first_bank_idfc_first_select_credit_card",
    "1165": "idfc_first_bank_ashva_credit_card",
    "1167": "idfc_first_bank_mayura_credit_card",
    "1144": "idfc_first_bank_idfc_first_earn_credit_card",
    "1104": "idfc_first_bank_hello_cashback_credit_card",
    "1091": "idfc_bank_idfc_first_wow_credit_card",
    "1096": "idfc_bank_idfc_first_wow_black_credit_card",
    # RBL Bank
    "1128": "rbl_bank_shoprite_credit_card",
    "1064": "rbl_bank_cookies_credit_card",
    "1022": "rbl_bank_indianoil_rbl_credit_cards",
    "1137": "rbl_bank_indianoil_rbl_xtra_credit_card",
    "1074": "rbl_bank_bookmyshow_play_credit_card",
    "1130": "rbl_bank_world_safari_credit_card",
    "1050": "rbl_bank_irctc_rbl_credit_card",
    # IndusInd Bank
    "1253": "indusind_bank_tiger_credit_card",
    "1032": "indusind_bank_eazy_diner_indusind_bank_credit_card",
    "1054": "indusind_bank_eazy_diner_indusind_platinum_credit_card",
    "1220": "indusind_bank_indusind_bank_legend_credit_card",
    "1119": "indusind_bank_avios_visa_infinite_credit_card",
    "1053": "indusind_bank_nexxt_credit_card",
    "1069": "indusind_bank_platinum_aura_edge_credit_card",
    "1138": "indusind_bank_indusind_bank_platinum_credit_cards",
}

# ETCC (Existing-to-Credit-Card) secondary Clarifi links mapped to corresponding cards
ETCC_CSV_ID_TO_CARD_IDS: dict[str, list[str]] = {
    "1345": ["axis_bank_indigo_axis_bank_credit_card"],
    "1346": [
        "hdfc_bank_tata_neu_hdfc_bank_credit_cards",
        "hdfc_bank_tata_neu_infinity_hdfc_bank_credit_card",
    ],
}


def load_clarifi_csv(csv_path: Path) -> tuple[dict[str, str], dict[str, str], int]:
    """Return (primary_url_by_card_id, etcc_url_by_card_id, skipped_disabled_count)."""
    if not csv_path.exists():
        raise FileNotFoundError(f"Clarifi CSV not found: {csv_path}")

    primary: dict[str, str] = {}
    etcc: dict[str, str] = {}
    disabled_count = 0

    with csv_path.open("r", encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            csv_id = (row.get("Card ID") or "").strip()
            link = (row.get("Link") or "").strip()
            if not (link.startswith("https://") or link.startswith("http://")):
                disabled_count += 1
                continue

            if csv_id in CLARIFI_CSV_ID_TO_CARD_ID:
                target_card_id = CLARIFI_CSV_ID_TO_CARD_ID[csv_id]
                primary[target_card_id] = link

            if csv_id in ETCC_CSV_ID_TO_CARD_IDS:
                for target_card_id in ETCC_CSV_ID_TO_CARD_IDS[csv_id]:
                    etcc[target_card_id] = link

    return primary, etcc, disabled_count


def main() -> int:
    parser = argparse.ArgumentParser(description="Map Clarifi & referral Apply Now links onto master cards.")
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV_PATH, help="Path to Clarifi exported CSV")
    args = parser.parse_args()

    clarifi_primary, etcc_by_card_id, disabled_count = load_clarifi_csv(args.csv)

    search_index: dict[str, Any] = json.loads(SEARCH_INDEX_PATH.read_text(encoding="utf-8"))
    cards: list[dict[str, Any]] = search_index.get("cards", [])
    known_ids = {c["card_id"] for c in cards}

    for cid in list(REFERRAL_URL_BY_CARD_ID) + list(clarifi_primary) + list(etcc_by_card_id):
        if cid not in known_ids:
            raise KeyError(f"Mapped card_id missing from master index: {cid}")

    counts = {"referral": 0, "clarifi": 0, "bank": 0, "etcc": 0}

    resolved_by_card_id: dict[str, dict[str, str | None]] = {}
    for item in cards:
        cid = item["card_id"]
        dossier_path = ROOT_DIR / item["json_path"]
        dossier = json.loads(dossier_path.read_text(encoding="utf-8"))
        links = dossier.setdefault("official_and_reference_links", {})
        bank_url = (links.get("bank_url") or "").strip() or None
        if not bank_url or not bank_url.startswith(("https://", "http://")):
            raise ValueError(f"Card {cid} missing valid bank_url: {bank_url!r}")

        if cid in REFERRAL_URL_BY_CARD_ID:
            apply_url = REFERRAL_URL_BY_CARD_ID[cid]
            apply_source = "referral"
        elif cid in clarifi_primary:
            apply_url = clarifi_primary[cid]
            apply_source = "clarifi"
        else:
            apply_url = bank_url
            apply_source = "bank"

        etcc_url = etcc_by_card_id.get(cid)
        counts[apply_source] += 1
        if etcc_url:
            counts["etcc"] += 1

        links["apply_url"] = apply_url
        links["apply_source"] = apply_source
        if etcc_url:
            links["etcc_apply_url"] = etcc_url
        else:
            links.pop("etcc_apply_url", None)

        dossier_path.write_text(
            json.dumps(dossier, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

        item["bank_url"] = bank_url
        item["apply_url"] = apply_url
        item["apply_source"] = apply_source
        if etcc_url:
            item["etcc_apply_url"] = etcc_url
        else:
            item.pop("etcc_apply_url", None)

        resolved_by_card_id[cid] = {
            "bank_url": bank_url,
            "apply_url": apply_url,
            "apply_source": apply_source,
            "etcc_apply_url": etcc_url,
        }

    SEARCH_INDEX_PATH.write_text(
        json.dumps(search_index, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    if CREDIT_CARDS_MASTER_PATH.exists():
        master_data = json.loads(CREDIT_CARDS_MASTER_PATH.read_text(encoding="utf-8"))
        master_cards = master_data.get("cards") if isinstance(master_data, dict) else master_data
        if isinstance(master_cards, list):
            for entry in master_cards:
                if isinstance(entry, dict) and entry.get("card_id") in resolved_by_card_id:
                    info = resolved_by_card_id[entry["card_id"]]
                    entry["bank_url"] = info["bank_url"]
                    entry["apply_url"] = info["apply_url"]
                    entry["apply_source"] = info["apply_source"]
                    if info["etcc_apply_url"]:
                        entry["etcc_apply_url"] = info["etcc_apply_url"]
                    else:
                        entry.pop("etcc_apply_url", None)
            CREDIT_CARDS_MASTER_PATH.write_text(
                json.dumps(master_data, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )

    # Assert overrides & disabled safety
    assert resolved_by_card_id["federal_bank_scapia_credit_card"]["apply_url"] == SCAPIA_REFERRAL_URL
    assert resolved_by_card_id["credit_card_onecard"]["apply_url"] == ONECARD_REFERRAL_URL
    assert resolved_by_card_id["hsbc_bank_live_plus_credit_card"]["apply_source"] == "bank"
    assert resolved_by_card_id["yes_bank_marquee_credit_card"]["apply_source"] == "bank"

    print(
        f"[Apply Links DONE] total={len(cards)} "
        f"referral={counts['referral']} clarifi={counts['clarifi']} "
        f"bank_fallback={counts['bank']} etcc_secondary={counts['etcc']} "
        f"csv_disabled_skipped={disabled_count}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
