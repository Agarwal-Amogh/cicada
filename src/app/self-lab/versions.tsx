import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Body, Card, Empty, Label, LabScreen, Loading, Row, Why } from '@/components/lab/ui';
import { formatDay } from '@/domain/dates';
import { clock, label, STATE_LABEL, type StateVar, timeMachine, useSelfLab, type Version } from '@/selflab';
import { fonts, space, type, useColors } from '@/theme/tokens';

const STATUS: Record<string, string> = { supported: 'holds up', tentative: 'possible', explained: 'explained away', contradicted: 'changed' };

// The cognitive time machine: regime changes found in your days, the model refitted
// at earlier points, and what changed between versions (links, equations, rhythms,
// hypothesis verdicts), all tied back to dates in your journal.
export default function Versions() {
  const colors = useColors();
  const lab = useSelfLab();
  const [versions, setVersions] = useState<Version[] | null>(null);
  useEffect(() => {
    if (!lab) return;
    const t = setTimeout(() => setVersions(timeMachine(lab)), 60);
    return () => clearTimeout(t);
  }, [lab]);
  const evo = lab?.evolution;
  return (
    <LabScreen label="Self Lab · time machine" title="How you've changed." line="Different, not better or worse: a model of you should change when you do.">
      {!lab || !evo ? (
        <Loading />
      ) : (
        <>
          <Card>
            <Label>Chapters the maths found</Label>
            {evo.regimes.length <= 1 ? (
              <Body dim>{evo.status === 'insufficient_data' ? evo.limitations[0] : 'No clear shift in your energy, emotion or workload yet.'}</Body>
            ) : (
              evo.regimes.map((r, i) => (
                <View key={r.from} style={{ gap: 2, paddingVertical: space.xs, borderLeftWidth: 3, borderLeftColor: ['#9DB0CF', '#D9A8A0', '#A9BFA6', '#D9B24C'][i % 4], paddingLeft: space.sm }}>
                  <Text style={[type.callout, { color: colors.text, fontFamily: fonts.semibold }]}>{`${formatDay(r.from)} – ${formatDay(r.to)} · ${r.days} days`}</Text>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{`energy ${r.means.energy}, emotion ${r.means.emotion}, workload ${r.means.workload}`}</Text>
                </View>
              ))
            )}
            {evo.changes.length > 0 && (
              <>
                <Label>Links that changed between the last two chapters</Label>
                {evo.changes.slice(0, 6).map((c) => (
                  <Body key={c.link}>{`${label(c.predictor)} → ${STATE_LABEL[c.target as StateVar].toLowerCase()}: ${c.before} → ${c.after}${c.flipped ? ' (changed direction)' : ''}`}</Body>
                ))}
              </>
            )}
            <Why n={evo.n} limitations={[...evo.limitations, 'Optimal partitioning with a k·ln(n) penalty per extra segment, minimum 7 days per chapter.']} />
          </Card>
          {!versions ? (
            <Loading text="Refitting at earlier points…" />
          ) : versions.length === 0 ? (
            <Empty title="One version so far" text="Earlier versions appear once there are 30 or more written days." />
          ) : (
            versions.map((v, i) => {
              const prev = versions[i - 1];
              const peaks = Object.entries(v.rhythmPeaks).filter(([k, h]) => prev && prev.rhythmPeaks[k] !== h && (h !== null || prev.rhythmPeaks[k] !== null));
              const verdicts = prev ? Object.entries(v.hypotheses).filter(([id, s]) => prev.hypotheses[id] && prev.hypotheses[id] !== s) : [];
              const newEq = prev ? v.equations.filter((e) => !prev.equations.includes(e)) : v.equations;
              return (
                <Card key={v.modelVersion + i}>
                  <Row>
                    <Label>{i === versions.length - 1 ? 'Now' : `Version ${i + 1}`}</Label>
                    <Text style={[type.caption, { color: colors.textSecondary }]}>{`${v.days} days · to ${formatDay(v.cutoff)}`}</Text>
                  </Row>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>{v.modelVersion}</Text>
                  {i === 0 && <Body dim>The first model. Later versions are compared with the one before.</Body>}
                  {v.changes.map((c) => (
                    <Text key={c.link} style={[type.callout, { color: colors.text, fontFamily: c.flipped ? fonts.bold : fonts.regular }]}>{`${c.link}: ${c.before} → ${c.after}${c.flipped ? ' · changed direction' : ''}`}</Text>
                  ))}
                  {newEq.map((e) => (
                    <Text key={e} style={{ fontFamily: 'monospace', fontSize: 12, color: colors.text }}>{`${i ? 'new equation: ' : ''}${e}`}</Text>
                  ))}
                  {peaks.map(([k, h]) => (
                    <Body key={k} dim>{`${k} peak: ${prev.rhythmPeaks[k] === null ? 'none' : clock(prev.rhythmPeaks[k]!)} → ${h === null ? 'none' : clock(h)}`}</Body>
                  ))}
                  {verdicts.map(([id, s]) => (
                    <Body key={id} dim>{`${id.replace(/>/g, ' → ')}: ${STATUS[prev.hypotheses[id]]} → ${STATUS[s]}`}</Body>
                  ))}
                  {i > 0 && !v.changes.length && !newEq.length && !peaks.length && !verdicts.length && <Body dim>Nothing moved much since the last version.</Body>}
                </Card>
              );
            })
          )}
        </>
      )}
    </LabScreen>
  );
}
