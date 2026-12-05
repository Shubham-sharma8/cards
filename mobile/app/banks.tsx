import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Building2, ChevronRight, Search, X } from 'lucide-react-native';
import { useCatalogSnapshot } from '../src/lib/data';
import {
  evaluateBankApprovalOdds,
  type ApprovalSimulatorInput,
} from '../src/lib/interactiveTools';
import { LedgerTheme } from '../src/lib/theme';
import { BankLogo } from '../src/components/BankLogo';
import { ScalePressable } from '../src/components/MotionPrimitives';

export default function BanksDirectoryScreen() {
  const router = useRouter();
  const { banks, totalBanks, totalCards, devaluationTracker, r2Synced } = useCatalogSnapshot();
  const profiles = devaluationTracker.issuer_devaluation_profiles || {};

  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [simIssuer, setSimIssuer] = useState<ApprovalSimulatorInput['targetIssuer']>('hdfc');
  const [simCobrandOnly, setSimCobrandOnly] = useState(false);
  const [simAxisCount, setSimAxisCount] = useState(1);

  const approvalVerdict = useMemo(
    () =>
      evaluateBankApprovalOdds({
        targetIssuer: simIssuer,
        monthlyIncomeInr: 80000,
        cibilScore: 765,
        holdsHdfcCobrandedOnly: simCobrandOnly,
        holdsHdfcCoreCard: !simCobrandOnly && simIssuer === 'hdfc',
        axisActiveCardsCount: simAxisCount,
        totalUnsecuredLimitLakhs: 8,
        cityTier: 'metro_tier1',
      }),
    [simIssuer, simCobrandOnly, simAxisCount]
  );

  const filteredBanks = useMemo(() => {
    const sorted = [...banks].sort((a, b) => b.total_cards - a.total_cards);
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (b) => b.bank.toLowerCase().includes(q) || b.bank_slug.toLowerCase().includes(q)
    );
  }, [banks, query]);

  const displayedBanks = query.trim() || showAll ? filteredBanks : filteredBanks.slice(0, 12);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Building2 size={16} color={LedgerTheme.colors.accent} />
          <Text style={styles.heroKicker}>
            {totalBanks} Indian Issuers · {totalCards} Cards {r2Synced ? '· Live R2' : ''}
          </Text>
        </View>
        <Text style={styles.heroTitle}>Browse Cards by Bank &amp; Issuer</Text>
        <Text style={styles.heroSub}>
          Tap any bank to view all active cards, LTF offers, lounge coverage, and RuPay UPI options.
        </Text>
        <View style={styles.searchBox}>
          <Search size={15} color={LedgerTheme.colors.inkMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search HDFC, SBI, Axis, ICICI, Kiwi..."
            placeholderTextColor={LedgerTheme.colors.inkMuted}
            style={styles.searchInput}
          />
          {query.length > 0 && (
            <ScalePressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={15} color={LedgerTheme.colors.inkMuted} />
            </ScalePressable>
          )}
        </View>
      </View>

      {/* Pre-Application Approval Rules & Trap Simulator */}
      <View style={[styles.heroCard, { gap: 10 }]}>
        <Text style={styles.heroKicker}>PRE-APPLICATION CIBIL SHIELD</Text>
        <Text style={[styles.heroTitle, { fontSize: 18 }]}>
          Bank Approval Rules &amp; Rejection Traps
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
          {(
            [
              { id: 'hdfc', label: 'HDFC' },
              { id: 'sbi', label: 'SBI Card' },
              { id: 'axis', label: 'Axis' },
              { id: 'icici', label: 'ICICI' },
              { id: 'hsbc', label: 'HSBC' },
              { id: 'amex', label: 'Amex' },
            ] as const
          ).map((iss) => (
            <ScalePressable
              key={iss.id}
              onPress={() => setSimIssuer(iss.id)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 9,
                backgroundColor:
                  simIssuer === iss.id ? LedgerTheme.colors.accent : LedgerTheme.colors.canvas,
                borderWidth: 1,
                borderColor:
                  simIssuer === iss.id ? LedgerTheme.colors.accent : LedgerTheme.colors.hairline,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: simIssuer === iss.id ? '#FFFFFF' : LedgerTheme.colors.inkPrimary,
                }}
              >
                {iss.label}
              </Text>
            </ScalePressable>
          ))}
        </ScrollView>

        {simIssuer === 'hdfc' && (
          <ScalePressable
            onPress={() => setSimCobrandOnly((v) => !v)}
            style={{
              backgroundColor: simCobrandOnly ? LedgerTheme.colors.tintDanger : LedgerTheme.colors.tintPrimary,
              borderRadius: 9,
              padding: 9,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '500', color: LedgerTheme.colors.inkPrimary }}>
              {simCobrandOnly
                ? '⚠️ Holding ONLY Swiggy / Tata Neu (Tap to toggle Core card)'
                : '✓ Clean Slate / Holding HDFC Core Card (Tap to test Co-brand trap)'}
            </Text>
          </ScalePressable>
        )}

        {simIssuer === 'axis' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 12, color: LedgerTheme.colors.inkSecondary }}>Axis cards held:</Text>
            {[0, 1, 2, 3].map((n) => (
              <ScalePressable
                key={n}
                onPress={() => setSimAxisCount(n)}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 7,
                  backgroundColor:
                    simAxisCount === n ? LedgerTheme.colors.accent : LedgerTheme.colors.canvas,
                }}
              >
                <Text style={{ fontSize: 12, color: simAxisCount === n ? '#FFFFFF' : LedgerTheme.colors.inkPrimary }}>
                  {n}
                </Text>
              </ScalePressable>
            ))}
          </View>
        )}

        <View
          style={{
            backgroundColor: LedgerTheme.colors.canvas,
            borderRadius: 10,
            padding: 10,
            gap: 4,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: LedgerTheme.colors.accent }}>
            {approvalVerdict.tierLabel} ({approvalVerdict.probabilityPct}% fit)
          </Text>
          {approvalVerdict.blockers[0] && (
            <Text style={{ fontSize: 12, color: LedgerTheme.colors.danger }}>
              • {approvalVerdict.blockers[0]}
            </Text>
          )}
          <Text style={{ fontSize: 12, lineHeight: 17, color: LedgerTheme.colors.inkSecondary }}>
            {approvalVerdict.playbookTip}
          </Text>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        {displayedBanks.map((b) => {
          const risk = profiles[b.bank];
          return (
            <ScalePressable
              key={b.bank_slug}
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/finder',
                  params: { bankSlug: b.bank_slug },
                })
              }
              style={styles.bankCard}
            >
              <View style={styles.bankHeadRow}>
                <View style={styles.bankTitleGroup}>
                  <BankLogo bankSlug={b.bank_slug} bank={b.bank} size="md" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bankName} numberOfLines={1}>
                      {b.bank}
                    </Text>
                    <Text style={styles.bankCount}>
                      {b.total_cards} {b.total_cards === 1 ? 'card' : 'cards'} indexed
                    </Text>
                  </View>
                </View>
                {risk ? (
                  <View
                    style={[
                      styles.riskPill,
                      risk.risk_score >= 7 && { backgroundColor: '#FDF2F2' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.riskText,
                        risk.risk_score >= 7 && { color: '#991B1B' },
                      ]}
                    >
                      Risk {risk.risk_score}/10
                    </Text>
                  </View>
                ) : (
                  <ChevronRight size={16} color={LedgerTheme.colors.accent} />
                )}
              </View>

              <View style={styles.statsRow}>
                <Text style={styles.statChip}>{b.ltf_count} LTF</Text>
                <Text style={styles.statChip}>{b.domestic_lounge_count} Lounge</Text>
                <Text style={styles.statChip}>{b.rupay_upi_count} UPI</Text>
                <Text style={styles.statChip}>{b.zero_or_low_forex_count} Low Forex</Text>
              </View>
            </ScalePressable>
          );
        })}
      </View>

      {!query.trim() && filteredBanks.length > 12 && (
        <ScalePressable
          onPress={() => setShowAll((v) => !v)}
          style={styles.moreBtn}
        >
          <Text style={styles.moreBtnText}>
            {showAll
              ? 'Show Top 12 Issuers Only'
              : `Show All ${filteredBanks.length} Banks (+${filteredBanks.length - 12})`}
          </Text>
        </ScalePressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: LedgerTheme.colors.canvas,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  heroCard: {
    backgroundColor: LedgerTheme.colors.surface,
    borderRadius: LedgerTheme.radius.lg,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 16,
    gap: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroKicker: {
    fontSize: 12,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  heroSub: {
    fontSize: 13.5,
    lineHeight: 19,
    color: LedgerTheme.colors.inkSecondary,
  },
  searchBox: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: LedgerTheme.colors.canvas,
    borderRadius: LedgerTheme.radius.md,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: LedgerTheme.colors.inkPrimary,
  },
  bankCard: {
    backgroundColor: LedgerTheme.colors.surface,
    borderRadius: LedgerTheme.radius.lg,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 14,
    gap: 10,
  },
  bankHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  bankTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  bankName: {
    fontSize: 15.5,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  bankCount: {
    fontSize: 12,
    color: LedgerTheme.colors.inkMuted,
  },
  riskPill: {
    backgroundColor: LedgerTheme.colors.tintPrimary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  riskText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statChip: {
    fontSize: 11.5,
    color: LedgerTheme.colors.inkSecondary,
    backgroundColor: LedgerTheme.colors.canvas,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  moreBtn: {
    backgroundColor: LedgerTheme.colors.surface,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    borderRadius: LedgerTheme.radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  moreBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
});
