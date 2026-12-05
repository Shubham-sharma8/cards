import React, { useMemo, useState } from 'react';
import { Linking, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Mail, Share2 } from 'lucide-react-native';
import { BANK_HELP_DIRECTORY } from '../lib/bankHelpDirectory';
import {
  ESCALATION_TEMPLATES,
  computeRbiEscalationTimeline,
  generateBankEscalationDraft,
  type EscalationTemplateId,
} from '../lib/interactiveTools';
import { formatInr } from '../lib/format';
import { LedgerTheme } from '../lib/theme';
import { ScalePressable } from './MotionPrimitives';

export function EscalationDraftMobile({
  initialBankSlug,
  initialTemplateId = 'ltf_conversion',
  initialCardName = '',
}: {
  initialBankSlug?: string;
  initialTemplateId?: EscalationTemplateId;
  initialCardName?: string;
}) {
  const [bankSlug, setBankSlug] = useState<string>(
    initialBankSlug || BANK_HELP_DIRECTORY[0]?.bank_slug || 'hdfc-bank'
  );
  const [templateId, setTemplateId] = useState<EscalationTemplateId>(initialTemplateId);
  const [cardName, setCardName] = useState<string>(initialCardName);
  const [last4, setLast4] = useState<string>('');
  const [srTicket, setSrTicket] = useState<string>('');
  const [amountText, setAmountText] = useState<string>('');
  const [filedDateIso, setFiledDateIso] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );

  const activeBank = useMemo(
    () =>
      BANK_HELP_DIRECTORY.find((b) => b.bank_slug === bankSlug) ?? BANK_HELP_DIRECTORY[0],
    [bankSlug]
  );

  const activeTpl = useMemo(
    () =>
      ESCALATION_TEMPLATES.find((t) => t.id === templateId) ?? ESCALATION_TEMPLATES[0],
    [templateId]
  );

  const draft = useMemo(
    () =>
      generateBankEscalationDraft({
        templateId,
        bankName: activeBank.bank,
        cardName: cardName || `${activeBank.bank} Credit Card`,
        last4Digits: last4,
        srTicketId: srTicket,
        disputeAmountInr: Number(amountText.replace(/[^\d]/g, '')) || 0,
        filedDateIso,
      }),
    [templateId, activeBank.bank, cardName, last4, srTicket, amountText, filedDateIso]
  );

  const sla = useMemo(
    () => computeRbiEscalationTimeline(filedDateIso),
    [filedDateIso]
  );

  const targetEmail =
    activeTpl.recommendedTier === 'l3'
      ? activeBank.l3PnoEmail || activeBank.l2NodalEmail || activeBank.l1Email
      : activeTpl.recommendedTier === 'l2'
        ? activeBank.l2NodalEmail || activeBank.l1Email
        : activeBank.l1Email;

  const handleOpenMail = () => {
    const clean = (targetEmail || '').split(/[,;/\s]+/)[0]?.trim() || '';
    if (!clean.includes('@')) return;
    const url = `mailto:${clean}?subject=${encodeURIComponent(
      draft.subject
    )}&body=${encodeURIComponent(draft.body)}`;
    Linking.openURL(url).catch(() => {});
  };

  const handleShareDraft = async () => {
    try {
      await Share.share({
        title: draft.subject,
        message: `To: ${targetEmail}\nSubject: ${draft.subject}\n\n${draft.body}`,
      });
    } catch {
      // ignore cancelled
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>LTF, Fee Reversal &amp; RBI Escalation Drafts</Text>
      <Text style={styles.sub}>
        Pick scenario &amp; bank to generate a formal RBI-referenced email + 30-day Ombudsman timer.
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
        {ESCALATION_TEMPLATES.map((tpl) => (
          <ScalePressable
            key={tpl.id}
            onPress={() => setTemplateId(tpl.id)}
            style={[styles.chip, templateId === tpl.id && styles.chipActive]}
          >
            <Text style={[styles.chipText, templateId === tpl.id && { color: '#FFFFFF' }]}>
              {tpl.shortLabel}
            </Text>
          </ScalePressable>
        ))}
      </ScrollView>

      {!initialBankSlug && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
          {BANK_HELP_DIRECTORY.slice(0, 16).map((b) => (
            <ScalePressable
              key={b.bank_slug}
              onPress={() => setBankSlug(b.bank_slug)}
              style={[styles.chip, bankSlug === b.bank_slug && styles.chipDark]}
            >
              <Text style={[styles.chipText, bankSlug === b.bank_slug && { color: '#FFFFFF' }]}>
                {b.bank}
              </Text>
            </ScalePressable>
          ))}
        </ScrollView>
      )}

      <View style={styles.inputsGrid}>
        <TextInput
          value={cardName}
          onChangeText={setCardName}
          placeholder={`Card Name (e.g. ${activeBank.bank} Regalia)`}
          placeholderTextColor={LedgerTheme.colors.inkMuted}
          style={[styles.input, { flex: 1 }]}
        />
        <TextInput
          value={last4}
          onChangeText={(t) => setLast4(t.replace(/\D/g, '').slice(0, 4))}
          placeholder="Last 4"
          placeholderTextColor={LedgerTheme.colors.inkMuted}
          keyboardType="number-pad"
          maxLength={4}
          style={[styles.input, { width: 82 }]}
        />
      </View>

      <View style={styles.inputsGrid}>
        <TextInput
          value={srTicket}
          onChangeText={setSrTicket}
          placeholder="Prior SR / Ticket ID"
          placeholderTextColor={LedgerTheme.colors.inkMuted}
          style={[styles.input, { flex: 1 }]}
        />
        <TextInput
          value={amountText}
          onChangeText={setAmountText}
          placeholder="₹ Amount"
          placeholderTextColor={LedgerTheme.colors.inkMuted}
          keyboardType="number-pad"
          style={[styles.input, { width: 105 }]}
        />
      </View>

      <View style={styles.inputsGrid}>
        <Text style={styles.label}>Filed Date (YYYY-MM-DD):</Text>
        <TextInput
          value={filedDateIso}
          onChangeText={setFiledDateIso}
          placeholder="2026-11-20"
          placeholderTextColor={LedgerTheme.colors.inkMuted}
          style={[styles.input, { width: 132 }]}
        />
      </View>

      <View style={styles.slaBox}>
        <Text style={styles.slaTitle}>
          RBI 30-Day SLA ({sla.daysElapsed}d elapsed) · Target: {targetEmail}
        </Text>
        <Text style={styles.slaDates}>
          L2 Nodal: {sla.l2UnlockDate} · L3 PNO: {sla.l3PnoUnlockDate} · RBI CMS: {sla.rbiOmbudsmanUnlockDate}
        </Text>
        {templateId === 'closure_delay_500' && sla.closurePenaltyAccruedInr > 0 && (
          <Text style={styles.penaltyText}>
            Est. ₹500/day RBI closure delay compensation: {formatInr(sla.closurePenaltyAccruedInr)}
          </Text>
        )}
      </View>

      <View style={styles.previewBox}>
        <Text style={styles.subjectLine}>Subject: {draft.subject}</Text>
        <Text style={styles.bodyText}>{draft.body}</Text>
      </View>

      <View style={styles.actionsRow}>
        <ScalePressable onPress={handleOpenMail} style={styles.primaryBtn}>
          <Mail size={15} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Open Mail App</Text>
        </ScalePressable>
        <ScalePressable onPress={handleShareDraft} style={styles.secondaryBtn}>
          <Share2 size={15} color={LedgerTheme.colors.accent} />
          <Text style={styles.secondaryBtnText}>Copy / Share Text</Text>
        </ScalePressable>
      </View>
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
    gap: 11,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  sub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: LedgerTheme.colors.inkSecondary,
  },
  label: {
    flex: 1,
    fontSize: 12.5,
    color: LedgerTheme.colors.inkSecondary,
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
  chipDark: {
    backgroundColor: LedgerTheme.colors.inkPrimary,
    borderColor: LedgerTheme.colors.inkPrimary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '500',
    color: LedgerTheme.colors.inkPrimary,
  },
  inputsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    backgroundColor: LedgerTheme.colors.canvas,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairlineStrong,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13,
    color: LedgerTheme.colors.inkPrimary,
  },
  slaBox: {
    backgroundColor: LedgerTheme.colors.tintPrimary,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.tintBorder,
    padding: 11,
    gap: 4,
  },
  slaTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
  slaDates: {
    fontSize: 11.5,
    color: LedgerTheme.colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  penaltyText: {
    fontSize: 12,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
  previewBox: {
    backgroundColor: LedgerTheme.colors.canvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.hairline,
    padding: 12,
    gap: 6,
  },
  subjectLine: {
    fontSize: 12.5,
    fontWeight: '600',
    color: LedgerTheme.colors.inkPrimary,
  },
  bodyText: {
    fontSize: 12,
    lineHeight: 17.5,
    color: LedgerTheme.colors.inkSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LedgerTheme.colors.accent,
    paddingVertical: 11,
    borderRadius: 11,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LedgerTheme.colors.tintPrimary,
    borderWidth: 1,
    borderColor: LedgerTheme.colors.tintBorder,
    paddingVertical: 11,
    borderRadius: 11,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: LedgerTheme.colors.accent,
  },
});
