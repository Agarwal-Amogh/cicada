import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import { useMindMap } from '@/mindMap/mindMap';
import type { SystemId } from '@/mindMap/types';
import { slide } from '@/theme/motionCurves';
import { fonts, radius, space, useColors } from '@/theme/tokens';

import { Breathing, CardTitle, Ends, Label, LinkRow, MCard, MindPage, Note, QuoteRow, ShareRow, Steps } from './parts';

const ORDER: SystemId[] = ['emotion', 'cognition', 'rhythm'];

// One system's page (Board 7, round 2). The knob on top slides between the
// three systems (Motion: `slide`), and the cards build in again for each.
export function SystemPage({ start }: { start: SystemId }) {
  const map = useMindMap();
  const [id, setId] = useState<SystemId>(start);
  const system = map?.systems.find((s) => s.id === id);

  return (
    <MindPage
      title={system ? `${system.name}.` : ''}
      blurb={system?.blurb ?? 'Fitting your model on this phone…'}
      top={<Knob value={id} onChange={setId} labels={ORDER.map((o) => map?.systems.find((s) => s.id === o)?.name ?? o)} />}>
      {!system ? (
        <>
          <Breathing height={120} />
          <Breathing height={240} />
        </>
      ) : (
        <View key={id} style={styles.body}>
          <Steps>
            <MCard>
              <Label>HOW OFTEN YOU WRITE ABOUT IT</Label>
              {system.mentions.map((m, i) => (
                <ShareRow key={m.label} label={m.label} share={m.share} note={`${Math.round(m.share * 100)}% of days`} index={i} />
              ))}
              <Note>Days you didn’t mention it are left out, not counted as zero.</Note>
            </MCard>
            <MCard>
              <CardTitle>What moves it.</CardTitle>
              {system.links.map((l, i) => (
                <LinkRow key={`${l.cause}-${l.outcome}`} link={l} index={i} />
              ))}
              <Ends left="← less" right="more →" />
              <Note>The dot is the model’s best guess; the band around it is how sure it is.</Note>
            </MCard>
            <MCard>
              <CardTitle>In your words.</CardTitle>
              <View>
                {system.words.map((q, i) => (
                  <QuoteRow key={`${q.day}-${i}`} quote={q} first={i === 0} />
                ))}
              </View>
            </MCard>
          </Steps>
        </View>
      )}
    </MindPage>
  );
}

function Knob({ value, onChange, labels }: { value: SystemId; onChange: (id: SystemId) => void; labels: string[] }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const at = ORDER.indexOf(value);
  const x = useSharedValue(at);
  useEffect(() => {
    x.set(reduced ? at : withTiming(at, slide));
  }, [at, reduced, x]);
  const seg = (w - 6) / 3;
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * seg }] }));
  return (
    <View
      style={[styles.knobBar, { backgroundColor: colors.elevated }]}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessibilityRole="tablist">
      {w > 0 && <Animated.View style={[styles.knob, { width: seg, backgroundColor: colors.surface }, knob]} />}
      {ORDER.map((o, i) => (
        <PressableScale
          key={o}
          style={styles.knobItem}
          accessibilityRole="tab"
          accessibilityState={{ selected: o === value }}
          onPress={() => o !== value && onChange(o)}>
          <Text style={[styles.knobText, { color: o === value ? colors.text : colors.textSecondary }]}>{labels[i]}</Text>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.sm + 2 },
  knobBar: { flexDirection: 'row', borderRadius: radius.pill, padding: 3 },
  knob: { position: 'absolute', top: 3, bottom: 3, left: 3, borderRadius: radius.pill },
  knobItem: { flex: 1, alignItems: 'center', paddingVertical: space.sm },
  knobText: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
});
