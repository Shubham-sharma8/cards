import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  DEAD_SPEND_SCENARIOS,
  VOUCHER_BRAND_PROFILES,
  VOUCHER_PORTAL_PROFILES,
  evaluateVoucherArbitrage,
} from '../lib/interactiveTools';
import { useCatalogSnapshot } from '../lib/data';
import { formatInr } from '../lib/format';
import { LedgerTheme } from '../lib/theme';
import { ScalePressable } from './MotionPrimitives';

export function VoucherAndTransferLabMobile({
  mode,
}: {
  mode: 'transfers' | 'vouchers';
}) {
  const { transferPartnersMaster } = useCatalogSnapshot();

  // Transfers State
  const [transferQuery, setTransferQuery] = useState('');
  const [pointsHeld, setPointsHeld] = useState('50000');
  const [selectedProgId, setSelectedProgId] = useState<string>('');

  // Voucher / Surcharge State
  const [subMode, setSubMode] = useState<'voucher' | 'dead_spend'>('voucher');
  const [portalId, setPortalId] = useState<string>('infinia_smartbuy');
  const [brandId, setBrandId] = useState<string>('amazon_pay');
  const [voucherAmtText, setVoucherAmtText] = useState<string>('10000');
  const [redemptionMode, setRedemptionMode] = useState<'travel' | 'cash'>('travel');

  const [deadId, setDeadId] = useState<string>('advance_tax');
  const [deadAmtText, setDeadAmtText] = useState<string>('100000');

  const filteredPrograms = useMemo(() => {
    const q = transferQuery.trim().toLowerCase();
    const list = transferPartnersMaster.programs || [];
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.bank.toLowerCase().includes(q) ||
        p.card_name.toLowerCase().includes(q) ||
        p.partners.some((pt) => pt.name.toLowerCase().includes(q))
    );
  }, [transferPartnersMaster.programs, transferQuery]);

  const activeProg = useMemo(
    () =>
      filteredPrograms.find((p) => p.program_id === selectedProgId) ||
      filteredPrograms[0] ||
      null,
    [filteredPrograms, selectedProgId]
  );

  const voucherRes = useMemo(
    () =>
      evaluateVoucherArbitrage({
        portalId,
        brandId,
        amountInr: Math.max(500, Number(voucherAmtText.replace(/[^\d]/g, '')) || 10000),
        redemptionMode,
      }),
    [portalId, brandId, voucherAmtText, redemptionMode]
  );

  const activeDead = useMemo(
    () => DEAD_SPEND_SCENARIOS.find((d) => d.id === deadId) ?? DEAD_SPEND_SCENARIOS[0],
    [deadId]
  );

  if (mode === 'transfers') {
    const pts = Math.max(1000, Number(pointsHeld.replace(/[^\d]/g, '')) || 50000);
    return (
      <View style={styles.panel}>
        <Text style={styles.title}>
          Airline &amp; Hotel Miles Transfers ({transferPartnersMaster.total_programs || 53} Programs)
        </Text>
        <Text style={styles.sub}>
          Convert reward points into Accor ALL, KrisFlyer, Avios &amp; Maharaja miles with real ₹ value.
        </Text>

        <TextInput
          value={transferQuery}
          onChangeText={setTransferQuery}
          placeholder="Search Infinia, Atlas, TravelOne, Accor..."
          placeholderTextColor={LedgerTheme.colors.inkMuted}
          style={styles.input}
        />

        <View style={styles.rowBetween}>
          <Text style={styles.label}>Points Balance:</Text>
          <TextInput
            value={pointsHeld}
            onChangeText={setPointsHeld}
            keyboardType="number-pad"
            style={[styles.input, { width: 130, textAlign: 'right' }]}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {filteredPrograms.slice(0, 14).map((prog) => {
            const active = activeProg?.program_id === prog.program_id;
            return (
              <ScalePressable
                key={prog.program_id}
                onPress={() => setSelectedProgId(prog.program_id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>
                  {prog.name}
                </Text>
              </ScalePressable>
            );
          })}
        </ScrollView>

        {activeProg ? (
          <View style={{ gap: 8, marginTop: 4 }}>
            <Text style={styles.progHeader}>
              {activeProg.card_name} · {activeProg.partners.length} Transfer Partners
            </Text>
            {activeProg.partners.slice(0, 12).map((pt) => {
              const milesOut = Math.round(pts * (pt.ratio_float || 1));
              const estInr = pt.value_inr ? Math.round(pts * pt.value_inr) : null;
              return (
                <View key={`${pt.name}_${pt.transfer_ratio}`} style={styles.partnerRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.partnerName}>{pt.name}</Text>
                    <Text style={styles.partnerMeta}>
                      {pt.category} · Ratio {pt.transfer_ratio}
                      {pt.transfer_time ? ` · ${pt.transfer_time}` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.partnerVal}>
                      {milesOut.toLocaleString('en-IN')} miles/pts
                    </Text>
                    {estInr !== null && (
                      <Text style={styles.partnerInr}>~{formatInr(estInr)} value</Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={styles.sub}>Syncing transfer programs from live R2…</Text>
        )}
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.segmentRow}>
        <ScalePressable
          onPress={() => setSubMode('voucher')}
          style={[styles.segBtn, subMode === 'voucher' && styles.segBtnActive]}
        >
          <Text style={[styles.segText, subMode === 'voucher' && { color: '#FFFFFF' }]}>
            Voucher Arbitrage
          </Text>
        </ScalePressable>
        <ScalePressable
          onPress={() => setSubMode('dead_spend')}
          style={[styles.segBtn, subMode === 'dead_spend' && styles.segBtnActive]}
        >
          <Text style={[styles.segText, subMode === 'dead_spend' && { color: '#FFFFFF' }]}>
            Tax, Rent &amp; Tuition
          </Text>
        </ScalePressable>
      </View>

      {subMode === 'voucher' ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.label}>1. Multiplier Portal</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
            {VOUCHER_PORTAL_PROFILES.map((p) => (
              <ScalePressable
                key={p.id}
                onPress={() => setPortalId(p.id)}
                style={[styles.chip, portalId === p.id && styles.chipActive]}
              >
                <Text style={[styles.chipText, portalId === p.id && { color: '#FFFFFF' }]}>
                  {p.name}
                </Text>
              </ScalePressable>
            ))}
          </ScrollView>

          <Text style={styles.label}>2. Gift Voucher Brand</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
            {VOUCHER_BRAND_PROFILES.map((b) => (
              <ScalePressable
                key={b.id}
                onPress={() => setBrandId(b.id)}
                style={[styles.chip, brandId === b.id && styles.chipActive]}
              >
                <Text style={[styles.chipText, brandId === b.id && { color: '#FFFFFF' }]}>
                  {b.name} ({b.convenienceFeePctBeforeGst === 0 ? '0%' : `${b.convenienceFeePctBeforeGst}%+GST`})
                </Text>
              </ScalePressable>
            ))}
          </ScrollView>

          <View style={styles.rowBetween}>
            <Text style={styles.label}>3. Voucher Amount (₹):</Text>
            <TextInput
              value={voucherAmtText}
              onChangeText={setVoucherAmtText}
              keyboardType="number-pad"
              style={[styles.input, { width: 120, textAlign: 'right' }]}
            />
          </View>

          <View style={styles.segmentRow}>
            <ScalePressable
              onPress={() => setRedemptionMode('travel')}
              style={[styles.segBtn, redemptionMode === 'travel' && styles.segBtnActive]}
            >
              <Text style={[styles.segText, redemptionMode === 'travel' && { color: '#FFFFFF' }]}>
                Flights / Accor Value
              </Text>
            </ScalePressable>
            <ScalePressable
              onPress={() => setRedemptionMode('cash')}
              style={[styles.segBtn, redemptionMode === 'cash' && styles.segBtnActive]}
            >
              <Text style={[styles.segText, redemptionMode === 'cash' && { color: '#FFFFFF' }]}>
                Statement Cash
              </Text>
            </ScalePressable>
          </View>

          <View style={styles.resultBox}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>Gross Multiplier Value</Text>
              <Text style={styles.partnerVal}>+{formatInr(voucherRes.grossVoucherRewardInr)}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>Portal Fee ({voucherRes.feeWithGstPct}% incl. GST)</Text>
              <Text style={{ color: LedgerTheme.colors.danger, fontWeight: '600' }}>
                -{formatInr(voucherRes.convenienceFeeInr)}
              </Text>
            </View>
            <View style={[styles.rowBetween, { borderTopWidth: 1, borderTopColor: LedgerTheme.colors.hairline, paddingTop: 8 }]}>
              <Text style={styles.partnerName}>True Net Voucher Profit</Text>
              <Text style={styles.bigNet}>
                {voucherRes.netVoucherProfitInr >= 0 ? '+' : ''}
                {formatInr(voucherRes.netVoucherProfitInr)} ({voucherRes.netVoucherYieldPct}%)
              </Text>
            </View>
            <Text style={styles.sub}>{voucherRes.explanation}</Text>
          </View>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
            {DEAD_SPEND_SCENARIOS.map((sc) => (
              <ScalePressable
                key={sc.id}
                onPress={() => {
                  setDeadId(sc.id);
                  setDeadAmtText(String(sc.defaultAmountInr));
                }}
                style={[styles.chip, deadId === sc.id && styles.chipActive]}
              >
                <Text style={[styles.chipText, deadId === sc.id && { color: '#FFFFFF' }]}>
                  {sc.label}
                </Text>
              </ScalePressable>
            ))}
          </ScrollView>

          <View style={styles.rowBetween}>
            <Text style={styles.label}>Payment Amount (₹):</Text>
            <TextInput
              value={deadAmtText}
              onChangeText={setDeadAmtText}
              keyboardType="number-pad"
              style={[styles.input, { width: 130, textAlign: 'right' }]}
            />
          </View>

          {activeDead.strategies.map((st) => {
            const amt = Math.max(1000, Number(deadAmtText.replace(/[^\d]/g, '')) || 50000);
            const feePct = activeDead.defaultFeeWithGstPct + st.extraBankSurchargePct;
            const feeInr = Math.round(amt * (feePct / 100));
            const grossInr = Math.round(amt * (st.grossYieldPct / 100));
            const netInr = grossInr - feeInr;
            return (
              <View key={st.cardName} style={styles.partnerRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.partnerName}>{st.cardName}</Text>
                  <Text style={styles.partnerMeta}>{st.note}</Text>
                </View>
                <Text
                  style={[
                    styles.partnerVal,
                    { color: netInr >= 0 ? LedgerTheme.colors.accent : LedgerTheme.colors.danger },
                  ]}
                >
                  {netInr >= 0 ? '+' : ''}
                  {formatInr(netInr)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: LedgerTheme.colors.surface,
    borderRadius: LedgerTheme.radius.lg,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 15,
    gap: 10,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  sub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: LedgerTheme.colors.inkSecondary,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '500',
    color: LedgerTheme.colors.inkSecondary,
  },
  input: {
    backgroundColor: LedgerTheme.colors.canvas,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairlineStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13.5,
    color: LedgerTheme.colors.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: LedgerTheme.colors.canvas,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
  },
  chipActive: {
    backgroundColor: LedgerTheme.colors.accent,
    borderColor: LedgerTheme.colors.accent,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '500',
    color: LedgerTheme.colors.inkPrimary,
  },
  progHeader: {
    fontSize: 13,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: LedgerTheme.colors.canvas,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 11,
  },
  partnerName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  partnerMeta: {
    fontSize: 11.5,
    color: LedgerTheme.colors.inkSecondary,
    marginTop: 2,
  },
  partnerVal: {
    fontSize: 13.5,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  partnerInr: {
    fontSize: 11.5,
    fontWeight: '500',
    color: LedgerTheme.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: LedgerTheme.colors.canvas,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: LedgerTheme.colors.accent,
    borderColor: LedgerTheme.colors.accent,
  },
  segText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: LedgerTheme.colors.inkPrimary,
  },
  resultBox: {
    backgroundColor: LedgerTheme.colors.tintPrimary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.tintBorder,
    padding: 12,
    gap: 7,
  },
  bigNet: {
    fontSize: 15.5,
    fontWeight: '700',
    color: LedgerTheme.colors.accent,
    fontVariant: ['tabular-nums'],
  },
});
