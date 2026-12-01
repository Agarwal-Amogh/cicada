import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/PressableScale';
import { SYNTHETIC_META, useData } from '@/data/DataProvider';
import { addDays, dayKey } from '@/domain/dates';
import { tagAndSave } from '@/insights/tagger/runTagger';
import { compare, demoEnd, design, generate, label, search, selfLab, tokenLabel, typicalPlan } from '@/selflab';
import { fonts, radius, space, type, useColors } from '@/theme/tokens';

// Dev builds only: replaces the journal with 60 days of SYNTHETIC entries (a
// made-up person, planted equations) and prints what the Self Lab engine finds.
// Plain text on purpose: the real screens are built on useSelfLab().
export default function DevLabScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { store, switchMode, changed } = useData();
  const [state, setState] = useState('');
  const [report, setReport] = useState('');

  const load = async (shifted = false) => {
    if (!store) return;
    try {
      // Always ends on a Tuesday so every load is the same 60 days; the shifted version
      // changes one rule from day 45 (exercise stops lifting emotion) to show revision.
      const syn = generate({ end: demoEnd(addDays(dayKey(new Date()), -1)), shiftFrom: shifted ? 45 : undefined });
      setState('Clearing the journal…');
      await switchMode('mine');
      await store.setMeta(SYNTHETIC_META, '1');
      await store.upsertDays(syn.signals);
      for (const [i, e] of syn.entries.entries()) {
        setState(`Saving and tagging ${i + 1} of ${syn.entries.length}…`);
        await store.addEntry(e);
        await tagAndSave(store, e);
      }
      changed();
      setState('Fitting…');
      const started = Date.now();
      const lab = selfLab(syn.entries, { signals: syn.signals });
      const took = Date.now() - started;
      const lines: string[] = [`Fitted in ${took} ms · ${lab.version} · ${lab.model.status}`, '', 'STATE MODEL (supported input links)'];
      for (const c of lab.model.coefficients.filter((x) => x.supported && !x.predictor.startsWith('prev.'))) lines.push(`  ${label(c.predictor)} -> ${c.target}: ${c.estimate} [${c.low}, ${c.high}]`);
      lines.push('', 'HELD-OUT ERROR (model / mean / yesterday / 7-day)');
      for (const e of lab.model.evaluation) lines.push(`  ${e.target}: ${e.maeModel} / ${e.maeMean} / ${e.maePersistence} / ${e.maeMovingAverage}${e.beatsBaselines ? '  beats all' : ''}`);
      lines.push('', 'EQUATIONS');
      for (const e of lab.equations.equations) lines.push(`  ${e.accepted ? 'OK' : 'NO'} ${e.text}`);
      lines.push('', 'RHYTHM');
      for (const r of lab.rhythm) lines.push(`  ${r.task}: ${r.status}, ${r.chosen}${r.peak ? `, peak ${r.peak.hour}h` : ''} (n=${r.n})`);
      lines.push('', `INERTIA k_d ${lab.inertia.kd}/h, span ${lab.inertia.medianSpan} h · ENERGY capacity ${lab.energy.capacityHours} h`);
      lines.push('', 'HYPOTHESES');
      for (const h of lab.hypotheses.hypotheses.slice(0, 8)) lines.push(`  ${h.status}: ${h.text}${h.alternatives.length ? ` [${h.alternatives[0].factor}]` : ''}`);
      lines.push('', `CHANGE POINTS ${lab.evolution.changeDays.join(', ') || 'none'}`);
      lines.push('', 'LOOPS');
      for (const l of lab.loops.loops) lines.push(`  ${l.tokens.map(tokenLabel).join(' -> ')} (${l.strength})`);
      const q = search(lab.days, 'days when I felt fulfilled and focused without feeling exhausted', lab.texts);
      lines.push('', `SEARCH: ${q.matches.length} days, ${q.nearMisses.length} near misses, ${q.unknown} unknown`);
      const d = design({ wake: 7, bed: 23, tasks: [{ name: 'Revision', kind: 'learning', hours: 3 }, { name: 'Poster', kind: 'creative', hours: 2 }], fixed: [{ label: 'Classes', start: 10, end: 13 }] }, { rhythm: lab.rhythm, model: lab.model, inertia: lab.inertia, energy: lab.energy, recovery: lab.recovery, today: lab.latest });
      lines.push('', `DESIGN TOMORROW (${d.mode})`);
      for (const c of d.candidates) lines.push(`  ${c.style}: ${c.blocks.map((b) => `${b.name} ${b.start}-${b.end}`).join(', ')}`);
      const base = typicalPlan(lab.model);
      const sim = compare(lab.model, lab.latest, [base, base, base], [0, 1, 2].map(() => ({ ...base, sleep: 8, lateScreen: 0 })));
      lines.push('', `SIMULATION: 8 h sleep, no late phone, day 3 energy ${sim.diff[2]?.energy ?? '-'} vs usual`);
      lines.push('', 'MANUAL');
      for (const s of lab.manual) lines.push(`  ${s.text}`);
      setReport(lines.join('\n'));
      setState('Done.');
    } catch (e) {
      setState(`Failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}>
      <Text style={[type.title, { color: colors.text }]}>Self Lab: synthetic 60 days (dev only)</Text>
      <Text style={[type.caption, { color: colors.textSecondary }]}>Replaces this phone&apos;s journal with 60 made-up entries that follow planted equations, then runs the engine.</Text>
      <PressableScale onPress={() => load(false)} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.accent }]}>
        <Text style={[type.callout, { color: colors.onAccent, fontFamily: fonts.semibold }]}>Load 60 synthetic days</Text>
      </PressableScale>
      <PressableScale onPress={() => load(true)} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.elevated }]}>
        <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>Load with contradicting days from day 45</Text>
      </PressableScale>
      {!!state && <Text style={[type.callout, { color: colors.text }]}>{state}</Text>}
      {!!report && <Text style={[styles.mono, { color: colors.text }]}>{report}</Text>}
      {state === 'Done.' && (
        <PressableScale onPress={() => router.replace('/you')} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.elevated }]}>
          <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>Open You</Text>
        </PressableScale>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.sm, paddingBottom: 80 },
  button: { borderRadius: radius.pill, paddingVertical: space.md, alignItems: 'center', marginVertical: space.sm },
  mono: { fontFamily: 'monospace', fontSize: 11, lineHeight: 16 },
});
