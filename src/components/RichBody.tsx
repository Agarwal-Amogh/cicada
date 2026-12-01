import { StyleSheet, Text, View } from 'react-native';

import { parseRich, type Span } from '@/domain/richText';
import { fonts, space, type, useColors } from '@/theme/tokens';

// An entry's words with their light formatting (bold, italic, underline,
// strike, lists, quotes) drawn, in the reading face.
export function RichBody({ body }: { body: string }) {
  const colors = useColors();
  const lines = parseRich(body);
  return (
    <View style={styles.wrap}>
      {lines.map((line, i) => {
        const words = line.spans.map((s, j) => <SpanText key={j} span={s} />);
        if (line.kind === 'bullet' || line.kind === 'number') {
          return (
            <View key={i} style={styles.item}>
              <Text style={[type.entry, styles.marker, { color: colors.textSecondary }]}>{line.marker}</Text>
              <Text selectable style={[type.entry, styles.flex, { color: colors.text }]}>
                {words}
              </Text>
            </View>
          );
        }
        if (line.kind === 'quote') {
          return (
            <View key={i} style={[styles.quote, { borderColor: colors.accent }]}>
              <Text selectable style={[type.entry, { color: colors.textSecondary, fontStyle: 'italic' }]}>
                {words}
              </Text>
            </View>
          );
        }
        return (
          <Text key={i} selectable style={[type.entry, { color: colors.text }]}>
            {line.spans.length ? words : ' '}
          </Text>
        );
      })}
    </View>
  );
}

function SpanText({ span }: { span: Span }) {
  const decoration = [span.underline && 'underline', span.strike && 'line-through'].filter(Boolean).join(' ');
  return (
    <Text
      style={{
        fontFamily: span.bold ? fonts.readMedium : undefined,
        fontStyle: span.italic ? 'italic' : undefined,
        textDecorationLine: (decoration || undefined) as 'underline' | 'line-through' | 'underline line-through' | undefined,
      }}>
      {span.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  item: { flexDirection: 'row', gap: space.sm },
  marker: { minWidth: 18 },
  flex: { flex: 1 },
  quote: { borderLeftWidth: 2, paddingLeft: space.md },
});
