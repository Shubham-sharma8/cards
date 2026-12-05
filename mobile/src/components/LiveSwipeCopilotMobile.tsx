import React, { useMemo, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CreditCard,
  ExternalLink,
  Plus,
  Share2,
  Sparkles,
  Wallet,
  Zap,
} from 'lucide-react-native';
import {
  LIVE_SWIPE_SCENARIOS,
  evaluateLiveCheckoutSwipe,
} from '../lib/interactiveTools';
import { formatInr } from '../lib/format';
import { openExternalUrlSafely, resolveCardApplyLinks } from '../lib/security';
import { LedgerTheme } from '../lib/theme';
import { BankLogo } from './BankLogo';
import { ScalePressable } from './MotionPrimitives';
import { useCompare } from './CompareContext';
import type { CardSummaryItem } from '../lib/types';

const QUICK_AMOUNTS = [1000, 3000, 10000, 25000, 50000];

export function LiveSwipeCopilotMobile({ cards }: { cards: CardSummaryItem[] }) {
  const router = useRouter();
  const { ownedIds, walletMeta, logSpendToWalletCard, toggleOwned } = useCompare();
  const [scenarioId, setScenarioId] = useState<string>('online_cart');
  const [amountText, setAmountText] = useState<string>('5000');
  const [loggedId, setLoggedId] = useState<string | null>(null);

  const amountInr = Math.max(100, Number(amountText.replace(/[^\d]/g, '')) || 5000);

  const result = useMemo(
    () =>
      evaluateLiveCheckoutSwipe({
        scenarioId,
        amountInr,
        allCards: cards,
        ownedIds,
        walletMeta,
      }),
    [scenarioId, amountInr, cards, ownedIds, walletMeta]
  );

  const handleSelectScenario = (id: string, defaultAmt: number) => {
    setScenarioId(id);
    setAmountText(String(defaultAmt));
    setLoggedId(null);
  };

  const handleLog = (cardId: string) => {
    logSpendToWalletCard(cardId, result.amountInr);
    setLoggedId(cardId);
    setTimeout(() => setLoggedId(null), 2200);
  };

  const handleShare = async () => {
    const win = result.walletBest ?? result.marketBest;
    if (!win) return;
    try {
      await Share.share({
        message: `At checkout for ${result.scenario.shortLabel} (${formatInr(result.amountInr)}): ${win.card.card_name} nets ${win.netRewardInr >= 0 ? '+' : ''}${formatInr(win.netRewardInr)} (${win.effectivePct}%). Checked on Cards by cogify · https://card.cogify.me`,
      });
    } catch {
      // ignore cancelled share
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.badge}>
            <Zap size={13} color={LedgerTheme.colors.accent} />
            <Text style={styles.badgeText}>Live Checkout Co-Pilot</Text>
          </View>
          <Text style={styles.title}>Which Card Should I Swipe Right Now?</Text>
          <Text style={styles.sub}>
            Pick checkout spend &amp; amount — see your best wallet card, MCC 0% traps &amp; log spend in 1 tap.
          </Text>
        </View>
        <ScalePressable onPress={handleShare} style={styles.shareBtn} hitSlop={8}>
          <Share2 size={16} color={LedgerTheme.colors.accent} />
        </ScalePressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillsRow}
      >
        {LIVE_SWIPE_SCENARIOS.map((sc) => {
          const active = sc.id === result.scenario.id;
          const isTrap = sc.mccBadge.includes('Trap');
          return (
            <ScalePressable
              key={sc.id}
              onPress={() => handleSelectScenario(sc.id, sc.defaultAmountInr)}
              style={[
                styles.scenarioPill,
                isTrap && !active && styles.scenarioPillTrap,
                active && styles.scenarioPillActive,
              ]}
            >
              <Text
                style={[
                  styles.scenarioPillText,
                  isTrap && !active && { color: LedgerTheme.colors.warn },
                  active && styles.scenarioPillTextActive,
                ]}
              >
                {sc.shortLabel}
              </Text>
            </ScalePressable>
          );
        })}
      </ScrollView>

      <View style={styles.amountBox}>
        <View style={styles.amountInputRow}>
          <Text style={styles.amountLabel}>Amount (₹):</Text>
          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="number-pad"
            style={styles.amountInput}
            placeholder="5000"
            placeholderTextColor={LedgerTheme.colors.inkMuted}
          />
          <Text style={styles.mccTag}>{result.scenario.mccBadge}</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          {QUICK_AMOUNTS.map((amt) => (
            <ScalePressable
              key={amt}
              onPress={() => setAmountText(String(amt))}
              style={[
                styles.amtChip,
                amountInr === amt && styles.amtChipActive,
              ]}
            >
              <Text
                style={[
                  styles.amtChipText,
                  amountInr === amt && { color: '#FFFFFF' },
                ]}
              >
                {formatInr(amt)}
              </Text>
            </ScalePressable>
          ))}
        </ScrollView>
      </View>

      {result.scenario.trapWarning && (
        <View style={styles.warnBanner}>
          <AlertTriangle size={14} color={LedgerTheme.colors.warn} style={{ marginTop: 2 }} />
          <Text style={styles.warnText}>{result.scenario.trapWarning}</Text>
        </View>
      )}

      {/* Wallet Winner */}
      <View style={styles.winnerBox}>
        {result.walletBest ? (
          <>
            <View style={styles.rowBetween}>
              <View style={styles.winnerTagRow}>
                <CreditCard size={13} color={LedgerTheme.colors.accent} />
                <Text style={styles.winnerTagText}>SWIPE FROM YOUR WALLET</Text>
              </View>
              <Text
                style={[
                  styles.netAmountText,
                  result.walletBest.netRewardInr < 0 && { color: LedgerTheme.colors.danger },
                ]}
              >
                {result.walletBest.netRewardInr >= 0 ? '+' : ''}
                {formatInr(result.walletBest.netRewardInr)} ({result.walletBest.effectivePct}%)
              </Text>
            </View>

            <ScalePressable
              onPress={() =>
                router.push({
                  pathname: '/card/[bankSlug]/[cardSlug]',
                  params: {
                    bankSlug: result.walletBest!.card.bank_slug,
                    cardSlug: result.walletBest!.card.card_slug,
                  },
                })
              }
              style={styles.cardIdentityRow}
            >
              <BankLogo
                bankSlug={result.walletBest.card.bank_slug}
                bank={result.walletBest.card.bank}
                size="sm"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.winnerCardName} numberOfLines={1}>
                  {result.walletBest.card.card_name}
                  {result.walletBest.last4Digits ? ` ·••• ${result.walletBest.last4Digits}` : ''}
                </Text>
                <Text style={styles.winnerNote}>{result.walletBest.note}</Text>
              </View>
            </ScalePressable>

            <View style={styles.actionsRow}>
              <ScalePressable
                onPress={() => handleLog(result.walletBest!.card.card_id)}
                style={styles.logBtn}
              >
                {loggedId === result.walletBest.card.card_id ? (
                  <>
                    <Check size={14} color="#FFFFFF" />
                    <Text style={styles.logBtnText}>Logged to Waiver &amp; Cap!</Text>
                  </>
                ) : (
                  <>
                    <Plus size={14} color="#FFFFFF" />
                    <Text style={styles.logBtnText}>Log {formatInr(result.amountInr)} Spend</Text>
                  </>
                )}
              </ScalePressable>

              <ScalePressable onPress={() => router.push('/merchants' as never)}>
                <Text style={styles.linkText}>Check MCC →</Text>
              </ScalePressable>
            </View>
          </>
        ) : (
          <View style={{ gap: 8 }}>
            <Text style={styles.winnerCardName}>Save your cards for 1-tap checkout routing</Text>
            <Text style={styles.winnerNote}>
              Add the cards in your physical wallet so Cardify tells you which one to swipe every day.
            </Text>
            <View style={styles.actionsRow}>
              <ScalePressable
                onPress={() => router.push('/(tabs)/my-cards' as never)}
                style={styles.logBtn}
              >
                <Wallet size={14} color="#FFFFFF" />
                <Text style={styles.logBtnText}>Set Up My Wallet</Text>
              </ScalePressable>
              {result.marketBest && (
                <ScalePressable
                  onPress={() => toggleOwned(result.marketBest!.card.card_id)}
                  style={styles.quickAddBtn}
                >
                  <Plus size={13} color={LedgerTheme.colors.accent} />
                  <Text style={styles.quickAddText}>+ Add #1 Card</Text>
                </ScalePressable>
              )}
            </View>
          </View>
        )}
      </View>

      {/* Market #1 Benchmark */}
      {result.marketBest && (
        <ScalePressable
          onPress={() =>
            router.push({
              pathname: '/card/[bankSlug]/[cardSlug]',
              params: {
                bankSlug: result.marketBest!.card.bank_slug,
                cardSlug: result.marketBest!.card.card_slug,
              },
            })
          }
          style={styles.marketBox}
        >
          <View style={styles.rowBetween}>
            <View style={styles.winnerTagRow}>
              <Sparkles size={13} color={LedgerTheme.colors.accent} />
              <Text style={styles.marketTagText}>#1 ALL-INDIA WINNER</Text>
            </View>
            <Text style={styles.netAmountText}>
              +{formatInr(result.marketBest.netRewardInr)} ({result.marketBest.effectivePct}%)
            </Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.marketCardName, { flex: 1 }]} numberOfLines={1}>
              {result.marketBest.card.card_name}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {(() => {
                const { applyHref } = resolveCardApplyLinks(result.marketBest!.card);
                if (!applyHref) return null;
                return (
                  <ScalePressable
                    onPress={(e) => {
                      e.stopPropagation();
                      void openExternalUrlSafely(applyHref);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: LedgerTheme.colors.accent,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 8,
                    }}
                    hitSlop={6}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#FFFFFF' }}>
                      Apply Now
                    </Text>
                    <ExternalLink size={11} color="#FFFFFF" />
                  </ScalePressable>
                );
              })()}
              <ArrowRight size={15} color={LedgerTheme.colors.accent} />
            </View>
          </View>
        </ScalePressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: LedgerTheme.colors.surface,
    borderRadius: LedgerTheme.radius.lg,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 16,
    gap: 12,
    ...LedgerTheme.shadow.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: LedgerTheme.colors.tintPrimary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: LedgerTheme.colors.accent,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  sub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: LedgerTheme.colors.inkSecondary,
  },
  shareBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: LedgerTheme.colors.tintPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillsRow: {
    gap: 7,
    paddingRight: 8,
  },
  scenarioPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: LedgerTheme.colors.canvas,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
  },
  scenarioPillTrap: {
    backgroundColor: LedgerTheme.colors.tintWarn,
    borderColor: '#E9D5B5',
  },
  scenarioPillActive: {
    backgroundColor: LedgerTheme.colors.accent,
    borderColor: LedgerTheme.colors.accent,
  },
  scenarioPillText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: LedgerTheme.colors.inkPrimary,
  },
  scenarioPillTextActive: {
    color: '#FFFFFF',
  },
  amountBox: {
    backgroundColor: LedgerTheme.colors.canvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 10,
    gap: 8,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amountLabel: {
    fontSize: 12.5,
    color: LedgerTheme.colors.inkSecondary,
  },
  amountInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairlineStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 14,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  mccTag: {
    fontSize: 11,
    fontWeight: '500',
    color: LedgerTheme.colors.accent,
    backgroundColor: LedgerTheme.colors.tintPrimary,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  amtChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
  },
  amtChipActive: {
    backgroundColor: LedgerTheme.colors.inkPrimary,
    borderColor: LedgerTheme.colors.inkPrimary,
  },
  amtChipText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: LedgerTheme.colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  warnBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: LedgerTheme.colors.tintWarn,
    borderRadius: 10,
    padding: 10,
  },
  warnText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: LedgerTheme.colors.warn,
  },
  winnerBox: {
    backgroundColor: LedgerTheme.colors.tintPrimary,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.tintBorder,
    padding: 12,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  winnerTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  winnerTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
  netAmountText: {
    fontSize: 14,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  cardIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  winnerCardName: {
    fontSize: 14.5,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  winnerNote: {
    fontSize: 12,
    color: LedgerTheme.colors.inkSecondary,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: LedgerTheme.colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  logBtnText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  quickAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: LedgerTheme.colors.tintBorder,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  quickAddText: {
    fontSize: 12,
    fontWeight: '500',
    color: LedgerTheme.colors.accent,
  },
  linkText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: LedgerTheme.colors.accent,
  },
  marketBox: {
    backgroundColor: LedgerTheme.colors.canvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 11,
    gap: 5,
  },
  marketTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: LedgerTheme.colors.inkSecondary,
  },
  marketCardName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    color: LedgerTheme.colors.inkPrimary,
  },
});
