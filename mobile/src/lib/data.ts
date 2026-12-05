import { useSyncExternalStore } from 'react';
import { fetchR2Json, fetchRemoteCardDossier } from './mediaCdn';
import type { MerchantDirectoryPayload } from './merchants';
import type {
  AdvisorCardMeta,
  BankSummary,
  CalcMetaEntry,
  CardSummaryItem,
  DevaluationEvent,
  GolfClubsMasterPayload,
  IssuerDevaluationProfile,
  LatestOffer,
  LatestOffersPayload,
  LoungeAccessMasterPayload,
  LoungeProgramEntry,
  LoungeSpot,
  MccCodesMasterPayload,
  MobileCardDossier,
  TransferPartnersMasterPayload,
} from './types';

/* eslint-disable @typescript-eslint/no-require-imports */
const searchIndexSeed = require('../data/search_index.json') as {
  total_cards: number;
  cards: CardSummaryItem[];
};
const banksIndexSeed = require('../data/banks_index.json') as {
  total_banks: number;
  total_cards: number;
  banks: BankSummary[];
};
const loungeCatalogSeed = require('../data/lounge_catalog.json') as {
  total_programs: number;
  network_rules: {
    visa_validation_charge?: string;
    mastercard_validation_charge?: string;
    rupay_validation_charge?: string;
    priority_pass_guest_fee?: string;
    priority_pass_domestic_warning?: string;
    irctc_railway_lounge_terms?: {
      quota?: string;
      inclusions?: string[];
    };
  };
  programs: Record<string, LoungeProgramEntry>;
};
const devalTrackerSeed = require('../data/devaluation_tracker.json') as {
  issuer_devaluation_profiles: Record<string, IssuerDevaluationProfile>;
  timeline_2024_2026: DevaluationEvent[];
};
const calcMetaSeed = require('../data/calc_meta.json') as Record<string, CalcMetaEntry>;
const latestOffersSeed = require('../data/latest_offers.json') as LatestOffersPayload;
const loungeAccessMasterSeed = require('../data/lounge_access_master.json') as LoungeAccessMasterPayload;
const golfClubsMasterSeed = require('../data/golf_clubs_master.json') as GolfClubsMasterPayload;
const merchantDirectorySeed = require('../data/merchant_mcc_directory.json') as MerchantDirectoryPayload;

const EMPTY_MCC_MASTER: MccCodesMasterPayload = {
  schema_version: '2026.12-mcc-v1',
  generated_at: '',
  total_codes: 0,
  total_exclusion_guides: 0,
  mcc_codes: [],
  card_exclusions: [],
  popular_merchants: [],
};

const EMPTY_TRANSFER_MASTER: TransferPartnersMasterPayload = {
  schema_version: '2026.12-transfers-v1',
  generated_at: '',
  total_programs: 0,
  programs: [],
};

export interface CatalogSnapshot {
  cards: CardSummaryItem[];
  totalCards: number;
  banks: BankSummary[];
  totalBanks: number;
  loungeCatalog: typeof loungeCatalogSeed;
  totalLoungePrograms: number;
  loungeAccessMaster: LoungeAccessMasterPayload;
  golfClubsMaster: GolfClubsMasterPayload;
  devaluationTracker: typeof devalTrackerSeed;
  calcMeta: Record<string, CalcMetaEntry>;
  latestOffers: LatestOffer[];
  merchantDirectory: MerchantDirectoryPayload;
  mccCodesMaster: MccCodesMasterPayload;
  transferPartnersMaster: TransferPartnersMasterPayload;
  advisorMetaMap: Record<string, AdvisorCardMeta>;
  r2Synced: boolean;
  r2Syncing: boolean;
  lastSyncedAt: number | null;
}

const dossierCache = new Map<string, MobileCardDossier>();
const listeners = new Set<() => void>();

function buildLightAdvisorMetaMap(cards: CardSummaryItem[]): Record<string, AdvisorCardMeta> {
  const map: Record<string, AdvisorCardMeta> = {};
  for (const c of cards) {
    map[c.card_id] = {
      minIncomeSalariedInr: c.filter_tags?.min_income_salaried_inr ?? null,
      minItrAnnualInr: null,
      minCibilScore: c.filter_tags?.min_cibil_score ?? 730,
      approvalNotes: null,
      cappingRules: c.capping_summary ? [c.capping_summary] : [],
      excludedCategories: [],
      pointValueDefault: 0.25,
      pointValueMatrix: {},
      devaluationRiskScore: 4,
      devaluationFrequency: 'Moderate',
      lastDevaluedOn: null,
      communityScore: c.overall_rating,
      communityWarnings: [],
      loungeSpendCriteria: c.lounge_spend_condition ?? null,
      domesticVisitsPerYear: 0,
      domesticVisitsPerQuarter: 0,
      internationalVisitsPerYear: 0,
      milestoneSlabs: c.milestone_summary ? [c.milestone_summary] : [],
      feeWaiverSpendInr: c.fee_waiver_spend_inr ?? null,
      fuelSurchargeWaiver: null,
    };
  }
  return map;
}

let catalogSnapshot: CatalogSnapshot = {
  cards: searchIndexSeed.cards,
  totalCards: searchIndexSeed.total_cards,
  banks: banksIndexSeed.banks,
  totalBanks: banksIndexSeed.total_banks,
  loungeCatalog: loungeCatalogSeed,
  totalLoungePrograms: Object.keys(loungeCatalogSeed.programs || {}).length,
  loungeAccessMaster: loungeAccessMasterSeed,
  golfClubsMaster: golfClubsMasterSeed,
  devaluationTracker: devalTrackerSeed,
  calcMeta: calcMetaSeed,
  latestOffers: latestOffersSeed.offers || [],
  merchantDirectory: merchantDirectorySeed,
  mccCodesMaster: EMPTY_MCC_MASTER,
  transferPartnersMaster: EMPTY_TRANSFER_MASTER,
  advisorMetaMap: buildLightAdvisorMetaMap(searchIndexSeed.cards),
  r2Synced: false,
  r2Syncing: false,
  lastSyncedAt: null,
};

// Backwards-compatible live module references updated whenever R2 sync completes
export let ALL_CARDS: CardSummaryItem[] = catalogSnapshot.cards;
export let TOTAL_CARDS: number = catalogSnapshot.totalCards;
export let ALL_BANKS: BankSummary[] = catalogSnapshot.banks;
export let TOTAL_BANKS: number = catalogSnapshot.totalBanks;
export let LOUNGE_CATALOG = catalogSnapshot.loungeCatalog;
export let LOUNGE_ACCESS_MASTER: LoungeAccessMasterPayload = catalogSnapshot.loungeAccessMaster;
export let GOLF_CLUBS_MASTER: GolfClubsMasterPayload = catalogSnapshot.golfClubsMaster;
export let TOTAL_LOUNGE_PROGRAMS: number = catalogSnapshot.totalLoungePrograms;
export let DEVALUATION_TRACKER = catalogSnapshot.devaluationTracker;
export let CALC_META: Record<string, CalcMetaEntry> = catalogSnapshot.calcMeta;
export let LATEST_OFFERS: LatestOffer[] = catalogSnapshot.latestOffers;
export let MERCHANT_DIRECTORY: MerchantDirectoryPayload = catalogSnapshot.merchantDirectory;

function emitSnapshot(next: CatalogSnapshot) {
  catalogSnapshot = next;
  ALL_CARDS = next.cards;
  TOTAL_CARDS = next.totalCards;
  ALL_BANKS = next.banks;
  TOTAL_BANKS = next.totalBanks;
  LOUNGE_CATALOG = next.loungeCatalog;
  LOUNGE_ACCESS_MASTER = next.loungeAccessMaster;
  GOLF_CLUBS_MASTER = next.golfClubsMaster;
  TOTAL_LOUNGE_PROGRAMS = next.totalLoungePrograms;
  DEVALUATION_TRACKER = next.devaluationTracker;
  CALC_META = next.calcMeta;
  LATEST_OFFERS = next.latestOffers;
  MERCHANT_DIRECTORY = next.merchantDirectory;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCatalogSnapshot(): CatalogSnapshot {
  return catalogSnapshot;
}

/**
 * Subscribe to live Cloudflare R2 catalog state (`cards`, `lounges`, `mccCodesMaster`,
 * `transferPartnersMaster`, `devaluationTracker`, etc.). Immediately starts with bundled
 * seed data and smoothly updates once live R2 payloads finish hydrating.
 */
export function useCatalogSnapshot(): CatalogSnapshot {
  return useSyncExternalStore(subscribe, getCatalogSnapshot, getCatalogSnapshot);
}

let inflightR2Sync: Promise<CatalogSnapshot> | null = null;

export async function refreshCatalogFromR2(force = false): Promise<CatalogSnapshot> {
  if (inflightR2Sync && !force) return inflightR2Sync;
  if (catalogSnapshot.r2Synced && !force) return catalogSnapshot;

  emitSnapshot({ ...catalogSnapshot, r2Syncing: true });

  inflightR2Sync = (async () => {
    try {
      const opts = force ? { forceRefresh: true } : undefined;
      const [
        searchIdx,
        banksIdx,
        loungeCat,
        loungeMaster,
        golfMaster,
        devalTracker,
        offersPayload,
        merchantDir,
        mccMaster,
        transferMaster,
        advisorMeta,
        calcExtra,
      ] = await Promise.all([
        fetchR2Json<typeof searchIndexSeed>('/meta/search_index.json', opts),
        fetchR2Json<typeof banksIndexSeed>('/meta/cards_by_bank_index.json', opts),
        fetchR2Json<typeof loungeCatalogSeed>('/meta/lounge_programs_catalog.json', opts),
        fetchR2Json<LoungeAccessMasterPayload>('/meta/lounge_access_master.json', opts),
        fetchR2Json<GolfClubsMasterPayload>('/meta/golf_clubs_master.json', opts),
        fetchR2Json<typeof devalTrackerSeed>('/meta/devaluation_tracker.json', opts),
        fetchR2Json<LatestOffersPayload>('/meta/latest_offers.json', opts),
        fetchR2Json<MerchantDirectoryPayload>('/meta/merchant_mcc_directory.json', opts),
        fetchR2Json<MccCodesMasterPayload>('/meta/mcc_codes_master.json', opts),
        fetchR2Json<TransferPartnersMasterPayload>('/meta/transfer_partners_master.json', opts),
        fetchR2Json<Record<string, AdvisorCardMeta>>('/meta/advisor_meta_map.json', opts),
        fetchR2Json<
          Record<
            string,
            {
              fee_waiver_spend_inr?: number | null;
              monthly_capping_rules?: string[];
            }
          >
        >('/meta/calculator_extra_meta.json', opts),
      ]);

      const nextCards =
        searchIdx?.cards && searchIdx.cards.length > 0 ? searchIdx.cards : catalogSnapshot.cards;
      const nextCalcMeta: Record<string, CalcMetaEntry> = { ...catalogSnapshot.calcMeta };
      if (calcExtra) {
        for (const [cid, extra] of Object.entries(calcExtra)) {
          const prev = nextCalcMeta[cid];
          nextCalcMeta[cid] = {
            waiver: extra.fee_waiver_spend_inr ?? prev?.waiver ?? null,
            gst: prev?.gst ?? true,
            caps:
              extra.monthly_capping_rules && extra.monthly_capping_rules.length > 0
                ? extra.monthly_capping_rules
                : prev?.caps ?? [],
          };
        }
      }

      const nextBanks =
        banksIdx?.banks && banksIdx.banks.length > 0 ? banksIdx.banks : catalogSnapshot.banks;
      const nextLoungeCatalog =
        loungeCat && Object.keys(loungeCat.programs || {}).length > 0
          ? loungeCat
          : catalogSnapshot.loungeCatalog;

      const updated: CatalogSnapshot = {
        cards: nextCards,
        totalCards: searchIdx?.total_cards || nextCards.length,
        banks: nextBanks,
        totalBanks: banksIdx?.total_banks || nextBanks.length,
        loungeCatalog: nextLoungeCatalog,
        totalLoungePrograms: Object.keys(nextLoungeCatalog.programs || {}).length,
        loungeAccessMaster:
          loungeMaster?.participating_indian_airport_lounges?.length
            ? loungeMaster
            : catalogSnapshot.loungeAccessMaster,
        golfClubsMaster:
          golfMaster?.clubs?.length ? golfMaster : catalogSnapshot.golfClubsMaster,
        devaluationTracker:
          devalTracker?.timeline_2024_2026?.length
            ? devalTracker
            : catalogSnapshot.devaluationTracker,
        calcMeta: nextCalcMeta,
        latestOffers:
          offersPayload?.offers?.length ? offersPayload.offers : catalogSnapshot.latestOffers,
        merchantDirectory:
          merchantDir?.brands?.length ? merchantDir : catalogSnapshot.merchantDirectory,
        mccCodesMaster:
          mccMaster?.mcc_codes?.length ? mccMaster : catalogSnapshot.mccCodesMaster,
        transferPartnersMaster:
          transferMaster?.programs?.length
            ? transferMaster
            : catalogSnapshot.transferPartnersMaster,
        advisorMetaMap: advisorMeta || catalogSnapshot.advisorMetaMap,
        r2Synced: Boolean(searchIdx || mccMaster || transferMaster || loungeMaster),
        r2Syncing: false,
        lastSyncedAt: Date.now(),
      };

      emitSnapshot(updated);
      return updated;
    } catch {
      emitSnapshot({ ...catalogSnapshot, r2Syncing: false });
      return catalogSnapshot;
    } finally {
      inflightR2Sync = null;
    }
  })();

  return inflightR2Sync;
}

export function getAdvisorMetaMap(): Record<string, AdvisorCardMeta> {
  return catalogSnapshot.advisorMetaMap;
}

/**
 * Lightweight fallback dossier constructed purely from CardSummaryItem when R2 is unreachable offline.
 */
export function buildSummaryFallbackDossier(card: CardSummaryItem): MobileCardDossier {
  return {
    identity: {
      card_id: card.card_id,
      card_name: card.card_name,
      bank: card.bank,
      bank_slug: card.bank_slug,
      card_slug: card.card_slug,
      card_network: card.card_network,
      card_tier: card.card_tier,
      primary_category: card.primary_category,
      categories: card.categories,
      status: card.status,
    },
    visual_assets: {
      image_url: card.image_url,
      local_image_path: card.local_image_path,
      card_theme: card.card_theme,
    },
    official_and_reference_links: {
      bank_url: card.bank_url ?? null,
      apply_url: card.apply_url ?? card.bank_url ?? null,
      etcc_apply_url: card.etcc_apply_url ?? null,
      apply_source: card.apply_source ?? null,
      mitc_pdf_url: null,
      aggregator_urls: [],
    },
    filter_tags: card.filter_tags,
    reward_calculator_model: {
      earn_unit: 'Reward Points',
      base_reward_rate_pct: card.effective_return_pct_by_category?.offline_general_other ?? 1,
      accelerated_reward_rate_pct: Math.max(
        0,
        ...Object.values(card.effective_return_pct_by_category || {})
      ),
      point_value_inr_default: 0.25,
      point_value_inr_matrix: {},
      point_expiry: 'As per bank T&C',
      reward_earning_rules: [],
      effective_return_pct_by_category: card.effective_return_pct_by_category,
      monthly_category_caps_inr: card.monthly_category_caps_inr,
      category_caveats: card.category_caveats,
      monthly_capping_rules: card.capping_summary ? [card.capping_summary] : [],
      excluded_categories: [],
      transfer_partners: [],
    },
    lounge_access_detailed: {
      domestic: {
        visits_per_year: 0,
        visits_per_quarter: 0,
        spend_criteria: card.lounge_spend_condition || 'Refer MITC',
        add_on_allowed: false,
        summary: card.domestic_lounge_summary || 'Refer official bank MITC',
      },
      international: {
        program: 'Priority Pass / Network',
        visits_per_year: 0,
        spend_criteria: 'Refer MITC',
        guest_fee: '$27 + GST',
        summary: card.international_lounge_summary || 'Refer official bank MITC',
      },
      railway: {
        visits_per_year: 0,
        visits_per_quarter: 0,
        summary: card.filter_tags.has_railway_lounge ? 'IRCTC Lounge included' : 'None',
      },
      has_domestic_lounge: card.filter_tags.has_domestic_lounge,
      has_international_lounge: card.filter_tags.has_international_lounge,
      has_railway_lounge: card.filter_tags.has_railway_lounge,
      no_spend_domestic_lounge: card.filter_tags.no_spend_domestic_lounge,
      applicable_lounge_links: [],
      participating_lounges_count: card.domestic_lounge_accessible_count || 0,
      domestic_lounge_accessible_count: card.domestic_lounge_accessible_count,
      international_lounge_accessible_count: card.international_lounge_accessible_count,
      accessible_lounge_codes: card.accessible_lounge_codes,
      accessible_golf_slugs: card.accessible_golf_slugs,
      program_ids: [],
      no_lounge_note: null,
    },
    fees_and_charges_detailed: {
      joining_fee_inr: card.joining_fee_inr ?? card.annual_fee_inr,
      annual_fee_inr: card.annual_fee_inr,
      gst_applicable: true,
      fee_waiver_spend_inr: card.fee_waiver_spend_inr ?? null,
      joining_fee_waiver: card.joining_fee_waiver ?? null,
      forex_markup_pct: card.forex_markup_pct ?? 3.5,
      apr_monthly_pct: 3.5,
      apr_annual_pct: 42,
      cash_advance_fee: '2.5% (min ₹500)',
      fuel_surcharge_waiver: '1% waiver per bank terms',
      redemption_fee: '₹99 + GST where applicable',
      add_on_card_fee: '₹0',
      late_payment_slabs: [],
    },
    benefits_features_and_faqs: {
      about_overview: card.best_for_short || `${card.bank} ${card.primary_category} credit card.`,
      highlights: [],
      welcome_benefit: null,
      milestone_benefits: card.milestone_summary ? [card.milestone_summary] : [],
      dining_benefits: [],
      movie_benefits: [],
      golf_benefits: [],
      insurance_cover: [],
      concierge_or_privilege: [],
      golf_summary: card.golf_summary,
      get_this_card_if: card.best_for_short ? [card.best_for_short] : [],
      faqs: [],
    },
    ratings: {
      overall_market_rating: card.overall_rating,
      category_sub_ratings: {},
    },
    pros_and_cons: {
      editorial_summary: card.best_for_short || '',
      pros: [],
      cons: [],
      best_for_whom: card.best_for_short || '',
      not_ideal_for: '',
      recommended_monthly_spend_inr: '₹25,000 – ₹75,000',
      verdict: card.best_for_short || '',
    },
    reddit_user_feedback: {
      community_score: card.overall_rating,
      reddit_mentions: 0,
      sentiment_summary: 'Connect online to load latest community audit from R2.',
      key_threads: [],
      practical_community_warnings: [],
    },
    devaluation_analysis: {
      devaluation_frequency: 'Moderate',
      devaluation_risk_score: 4,
      last_devalued_on: null,
      devaluation_history: [],
      watch_out_vectors: [],
    },
    alternate_options: [],
    eligibility_detailed: {
      occupation: 'Salaried / Self-Employed',
      age_range: '21 – 60 years',
      min_monthly_income_salaried_inr: card.filter_tags.min_income_salaried_inr,
      govt_employee_income_note: null,
      min_annual_itr_self_employed_inr: null,
      min_cibil_score: card.filter_tags.min_cibil_score || 730,
      approval_notes: null,
    },
  };
}

export function getDossierById(cardId: string): MobileCardDossier | null {
  return dossierCache.get(cardId) ?? null;
}

export function getDossierBySlugs(bankSlug: string, cardSlug: string): MobileCardDossier | null {
  const match = catalogSnapshot.cards.find(
    (c) => c.bank_slug === bankSlug && c.card_slug === cardSlug
  );
  if (match && dossierCache.has(match.card_id)) {
    return dossierCache.get(match.card_id) ?? null;
  }
  const directKey = `${bankSlug}_${cardSlug}`;
  return dossierCache.get(directKey) ?? null;
}

/**
 * Fetches an individual card dossier on demand from Cloudflare R2 (`/dossiers/{cardId}.json`)
 * and caches it in memory, returning a light summary fallback only if offline.
 */
export async function getCardDossierAsync(
  bankSlug: string,
  cardSlug: string
): Promise<MobileCardDossier | null> {
  const match = catalogSnapshot.cards.find(
    (c) => c.bank_slug === bankSlug && c.card_slug === cardSlug
  );
  const cardId = match?.card_id ?? `${bankSlug}_${cardSlug}`;
  const cached = dossierCache.get(cardId);
  if (cached) return cached;
  const remote = await fetchRemoteCardDossier(cardId);
  if (remote) {
    dossierCache.set(cardId, remote);
    return remote;
  }
  return match ? buildSummaryFallbackDossier(match) : null;
}

export async function getCardDossierByIdAsync(cardId: string): Promise<MobileCardDossier | null> {
  const cached = dossierCache.get(cardId);
  if (cached) return cached;
  const remote = await fetchRemoteCardDossier(cardId);
  if (remote) {
    dossierCache.set(cardId, remote);
    return remote;
  }
  const match = catalogSnapshot.cards.find((c) => c.card_id === cardId);
  return match ? buildSummaryFallbackDossier(match) : null;
}

export function getMatchedLoungesForProgramIds(
  programIds: string[],
  catalog = catalogSnapshot.loungeCatalog
): LoungeSpot[] {
  const seen = new Set<string>();
  const spots: LoungeSpot[] = [];
  for (const pid of programIds) {
    const prog = catalog.programs[pid];
    if (!prog) continue;
    for (const s of prog.parsed_lounges || []) {
      const k = `${s.city}|${s.lounge_name}|${s.terminal}`;
      if (!seen.has(k)) {
        seen.add(k);
        spots.push(s);
      }
    }
  }
  return spots;
}

export function getAccessibleIndianLoungesForCard(
  cardId: string,
  cards = catalogSnapshot.cards,
  loungeMaster = catalogSnapshot.loungeAccessMaster
) {
  const card = cards.find((c) => c.card_id === cardId);
  const codeSet = new Set((card?.accessible_lounge_codes || []).map((c) => c.toUpperCase()));
  return (loungeMaster.participating_indian_airport_lounges || []).filter((spot) => {
    if (spot.lounge_code && codeSet.has(spot.lounge_code.toUpperCase())) return true;
    const allIds = [
      ...(spot.eligible_no_spend_card_ids || []),
      ...(spot.eligible_low_spend_card_ids || []),
      ...(spot.eligible_high_spend_card_ids || []),
      ...(spot.verified_cardmaven_card_ids || []),
    ];
    return allIds.includes(cardId);
  });
}

export function getAccessibleGolfClubsForCard(
  cardId: string,
  cards = catalogSnapshot.cards,
  golfMaster = catalogSnapshot.golfClubsMaster
) {
  const card = cards.find((c) => c.card_id === cardId);
  const slugSet = new Set(card?.accessible_golf_slugs || []);
  return (golfMaster.clubs || []).filter((club) => {
    if (slugSet.has(club.slug)) return true;
    const allIds = [
      ...(club.eligible_no_spend_card_ids || []),
      ...(club.eligible_high_spend_card_ids || []),
    ];
    return allIds.includes(cardId);
  });
}
