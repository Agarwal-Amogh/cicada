import { router, usePathname } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { TAB_BAR_HEIGHT, tabBarBottom } from "@/components/AppTabs";
import { BottomFade } from "@/components/BottomFade";
import { PressableScale } from "@/components/PressableScale";
import { RevealScope, RevealView, Stagger } from "@/components/reveal/Reveal";
import { CountUp } from "@/components/you/CountUp";
import { PortraitOrbits } from "@/components/you/PortraitOrbits";
import { type Section, SectionFan } from "@/components/you/SectionFan";
import { look } from "@/components/inner/look";
import { useInnerWorld } from "@/components/inner/useInnerWorld";
import {
  GrowthSection,
  PeopleSection,
} from "@/components/inner/YouSections";
import { MindMapSection } from "@/components/mindmap/MindMapSection";
import { useData, useDays, useEntries, useHabits } from "@/data/DataProvider";
import {
  addDays,
  dayKey,
  dayOfMonth,
  monthTitle,
  shortDate,
  weekStart,
} from "@/domain/dates";
import { monthStart } from "@/insights/moodGrid";
import { PATTERN_WINDOW_DAYS } from "@/insights/weekNote";
import { lastFullWeek, weeklyLetter } from "@/insights/weeklyLetter";
import {
  daysKept,
  moodLine,
  moodMix,
  writingSince,
} from "@/insights/youStats";
import {
  fonts,
  MOOD_LABELS,
  radius,
  space,
  type,
  useColors,
  useMoodColor,
} from "@/theme/tokens";

const NAME_KEY = "name";
/** Your portrait at the centre of the orbits. */
const AVATAR = 96;
const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
type Tab = "overview" | "mindmap" | "people" | "growth";
const SECTIONS: Section<Tab>[] = [
  { id: "overview", label: "Overview", icon: "overview" },
  // Mind map replaced Patterns (Decision 0020).
  { id: "mindmap", label: "Mind map", icon: "mindmap" },
  { id: "people", label: "People", icon: "people" },
  { id: "growth", label: "Growth", icon: "growth" },
];

// You (Decision 0013, Board 3 3A, from the "kept" video): a soft wash, your
// initial, the days you kept last week (a week, not a streak: a missed day
// is never a failure), your counts, the month's mood in green shades, the
// week's letter, and the patterns card that opens the detailed graphs.
export default function YouScreen() {
  const colors = useColors();
  const moodColor = useMoodColor();
  const insets = useSafeAreaInsets();
  const entries = useEntries();
  const { mode, store } = useData();
  const today = useMemo(() => dayKey(new Date()), []);
  const from = addDays(today, -(PATTERN_WINDOW_DAYS - 1));
  const days = useDays(from, today);
  const habits = useHabits(addDays(today, -60), today);
  const [name, setName] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const inner = useInnerWorld();
  const onYou = usePathname().startsWith("/you");

  useEffect(() => {
    if (!store) return;
    let live = true;
    store.getMeta(NAME_KEY).then((n) => live && setName(n ?? ""));
    return () => {
      live = false;
    };
  }, [store]);

  const letter = useMemo(
    () =>
      entries && days && habits
        ? weeklyLetter(entries, days, today, habits)
        : null,
    [entries, days, habits, today],
  );
  const week = lastFullWeek(today);
  const lastWeekFrom = addDays(weekStart(today), -7);
  const kept = useMemo(
    () => daysKept(entries ?? [], lastWeekFrom),
    [entries, lastWeekFrom],
  );
  const month = monthStart(today);
  // Early in a month there is little to show, so the card looks back 30 days instead.
  const young = dayOfMonth(today) < 8;
  const mixFrom = young ? addDays(today, -29) : month;
  const mix = useMemo(
    () => moodMix(entries ?? [], mixFrom, today),
    [entries, mixFrom, today],
  );
  const mixDays = mix.reduce((a, b) => a + b, 0);
  const since = writingSince(entries ?? []);
  const initial = (name?.trim()[0] ?? "✦").toUpperCase();

  const saveName = async (n: string) => {
    setEditing(false);
    setName(n.trim());
    await store?.setMeta(NAME_KEY, n.trim());
  };

  // Your initial, at the centre of the portrait.
  const avatar = (
          <View style={[styles.avatar, { backgroundColor: colors.surface }]}>
            <Text style={[styles.initial, { color: colors.text }]}>
              {initial}
            </Text>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: moodColor(2),
                  borderColor: colors.background,
                },
              ]}
            />
          </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.lg,
          paddingBottom:
            tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + space.xl,
          paddingHorizontal: space.md + 2,
          gap: space.sm + 2,
        }}
      >
        {tab === "overview" && <Wash />}
        {/* Each section builds itself as it opens, from the first step. */}
        <RevealScope key={tab}>
        {/* Each section stands on its own: Overview opens with you, the
            others with their own title (Board 6). */}
        {tab !== "overview" && (
          <RevealView>
            <Text
              style={[type.largeTitle, { color: colors.text }]}
              accessibilityRole="header"
            >
              {SECTIONS.find((t) => t.id === tab)?.label}
            </Text>
          </RevealView>
        )}
        {tab !== "overview" && tab !== "mindmap" && !inner.v && (
          <Text style={[look.italic, { color: colors.textSecondary }]}>
            Reading your journal…
          </Text>
        )}
        {tab === "mindmap" && (
          <Text style={[type.subtitle, styles.blurb, { color: colors.textSecondary }]}>
            How your days fit together. Fitted on this phone.
          </Text>
        )}
        {tab === "mindmap" && <MindMapSection active={onYou} />}
        {tab === "people" && inner.v && <PeopleSection w={inner} />}
        {tab === "growth" && inner.v && <GrowthSection w={inner} />}

        {tab === "overview" && (
          <Stagger>
            {/* Who this is, above the feelings that orbit them. */}
            <View style={styles.profileText}>
          {editing ? (
            <TextInput
              autoFocus
              defaultValue={name ?? ""}
              placeholder="Your name"
              placeholderTextColor={colors.textSecondary}
              onSubmitEditing={(e) => saveName(e.nativeEvent.text)}
              onEndEditing={(e) => saveName(e.nativeEvent.text)}
              returnKeyType="done"
              style={[
                styles.name,
                styles.nameInput,
                { color: colors.text, borderColor: colors.line },
              ]}
            />
          ) : (
            <PressableScale
              onPress={() => setEditing(true)}
              accessibilityRole="button"
              accessibilityHint="Change your name"
            >
              <Text
                style={[
                  styles.name,
                  { color: name ? colors.text : colors.textSecondary },
                ]}
                accessibilityRole="header"
              >
                {name || "Add your name"}
              </Text>
            </PressableScale>
          )}
          {since && (
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              Writing since {monthTitle(since)}
            </Text>
          )}
            </View>

            {inner.v && inner.v.profile.ready ? (
              <PortraitOrbits
                avatar={avatar}
                feelings={inner.v.profile.feelings}
                active={onYou}
              />
            ) : (
              <View style={styles.profile}>
                {avatar}
                {inner.v && !inner.v.profile.ready && (
                  <Text style={[look.italic, styles.center, { color: colors.textSecondary }]}>
                    Your feelings gather around you after{" "}
                    {inner.v.profile.needDays} days of writing.{" "}
                    {inner.v.profile.writtenDays} so far.
                  </Text>
                )}
              </View>
            )}


            <Text
              style={[look.italic, styles.tagline, { color: colors.textSecondary }]}
            >
              Getting to know yourself, slowly.
            </Text>

            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              <View style={styles.head}>
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  Days kept last week
                </Text>
                <Text style={[type.caption, { color: colors.textSecondary }]}>
                  {shortDate(lastWeekFrom)} –{" "}
                  {shortDate(addDays(lastWeekFrom, 6))}
                </Text>
              </View>
              <View style={styles.bigLine}>
                <CountUp
                  value={kept.filter(Boolean).length}
                  style={[type.stat, { color: colors.text }]}
                />
                <Text style={[type.callout, { color: colors.textSecondary }]}>
                  of 7
                </Text>
              </View>
              <View style={styles.week}>
                {kept.map((k, i) => (
                  <View key={i} style={styles.dayCol}>
                    <View
                      style={[
                        styles.weekDot,
                        { backgroundColor: colors.elevated },
                      ]}
                    >
                      {k && (
                        <RevealView
                          variant="dot"
                          index={kept.slice(0, i).filter(Boolean).length}
                          style={[
                            StyleSheet.absoluteFill,
                            styles.weekFill,
                            { backgroundColor: colors.text },
                          ]}
                        />
                      )}
                    </View>
                    <Text
                      style={[type.caption, { color: colors.textSecondary }]}
                    >
                      {LETTERS[i]}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {entries && (
              <View style={[styles.card, { backgroundColor: colors.surface }]}>
                <View style={styles.head}>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    {young ? "Mood, last 30 days" : "Mood this month"}
                  </Text>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    {mixDays} {mixDays === 1 ? "day" : "days"}
                  </Text>
                </View>
                {mixDays === 0 && (
                  <Text
                    style={[type.entrySmall, { color: colors.textSecondary }]}
                  >
                    No moods yet. Tap one when you finish an entry.
                  </Text>
                )}
                <View
                  style={styles.mix}
                  accessible
                  accessibilityLabel={MOOD_LABELS.map(
                    (l, i) => `${l} ${mix[i]}`,
                  )
                    .reverse()
                    .join(", ")}
                >
                  {[4, 3, 2, 1, 0].map((lvl, i) =>
                    mix[lvl] > 0 ? (
                      <RevealView
                        key={lvl}
                        variant="bar"
                        index={i}
                        style={[
                          styles.mixPart,
                          {
                            flex: mix[lvl],
                            backgroundColor: moodColor(lvl - 2),
                            borderColor: colors.moodRing,
                          },
                        ]}
                      />
                    ) : null,
                  )}
                </View>
                <View style={styles.legend}>
                  {[4, 3, 2, 1, 0].map((lvl) => (
                    <View key={lvl} style={styles.legendItem}>
                      <View
                        style={[
                          styles.legendDot,
                          {
                            backgroundColor: moodColor(lvl - 2),
                            borderColor: colors.moodRing,
                          },
                        ]}
                      />
                      <Text
                        style={[type.caption, { color: colors.textSecondary }]}
                      >
                        {MOOD_LABELS[lvl]} {mix[lvl]}
                      </Text>
                    </View>
                  ))}
                </View>
                {mixDays > 0 && (
                  <Text style={[type.entrySmall, { color: colors.text }]}>
                    {moodLine(mix, young ? "lately" : "this month")}
                  </Text>
                )}
              </View>
            )}

            {letter && letter.paragraphs.length > 0 && (
              <PressableScale
                onPress={() => router.push("/report")}
                accessibilityRole="button"
                accessibilityHint="Opens this week's letter"
                style={[styles.card, { backgroundColor: colors.surface }]}
              >
                <Text style={[type.label, { color: colors.accent }]}>
                  YOUR WEEK · {shortDate(week.from).toUpperCase()} –{" "}
                  {shortDate(week.to).toUpperCase()}
                </Text>
                <Text
                  style={[type.entry, { color: colors.text }]}
                  numberOfLines={3}
                >
                  {letter.paragraphs[0]}
                </Text>
                <Text
                  style={[
                    type.callout,
                    { color: colors.accent, fontFamily: fonts.semibold },
                  ]}
                >
                  Read the letter ›
                </Text>
              </PressableScale>
            )}

            <PressableScale
              onPress={() => router.push("/sources")}
              accessibilityRole="button"
              style={[
                styles.card,
                styles.row,
                { backgroundColor: colors.surface },
              ]}
            >
              <Text style={[type.headline, { color: colors.text, flex: 1 }]}>
                Your data
              </Text>
              <Text style={[type.caption, { color: colors.textSecondary }]}>
                {mode === "sample" ? "Sample month" : "This phone"} ›
              </Text>
            </PressableScale>
          </Stagger>
        )}
        </RevealScope>
      </ScrollView>
      <BottomFade
        height={tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + space.xl}
      />
      <View
        pointerEvents="none"
        style={[
          styles.statusBar,
          { height: insets.top, backgroundColor: colors.background },
        ]}
      />
      <SectionFan sections={SECTIONS} value={tab} onChange={setTab} active={onYou} />
    </View>
  );
}

/** The soft wash behind the profile, from the video: two faint glows, cream-beige and a hint of navy. */
function Wash() {
  const colors = useColors();
  return (
    <View pointerEvents="none" style={styles.wash}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="a" cx="15%" cy="0%" r="75%">
            <Stop offset="0" stopColor={colors.wash} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.wash} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="b" cx="100%" cy="10%" r="65%">
            <Stop offset="0" stopColor={colors.wash2} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.wash2} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#a)" />
        <Rect width="100%" height="100%" fill="url(#b)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  statusBar: { position: "absolute", top: 0, left: 0, right: 0 },
  wash: { position: "absolute", top: -200, left: -20, right: -20, height: 460 },
  profile: { alignItems: "center", gap: space.sm, paddingVertical: space.md },
  profileText: { alignItems: "center", gap: space.xs },
  center: { textAlign: "center" },
  // A round portrait, clearly bigger than the feelings orbiting it (Board 6).
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { fontFamily: fonts.bold, fontSize: 38 },
  badge: {
    position: "absolute",
    right: 6,
    bottom: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
  },
  name: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26 },
  nameInput: {
    minWidth: 160,
    textAlign: "center",
    borderBottomWidth: 1,
    paddingVertical: 0,
  },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  head: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: space.sm,
  },
  bigLine: { flexDirection: "row", alignItems: "baseline", gap: space.xs + 2 },
  week: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: space.xs,
  },
  dayCol: { alignItems: "center", gap: space.xs },
  weekDot: { width: 30, height: 30, borderRadius: 15, overflow: "hidden" },
  weekFill: { borderRadius: 15 },
  trio: { flexDirection: "row", paddingHorizontal: 0 },
  trioCell: { flex: 1, alignItems: "center", gap: 2 },
  trioValue: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  mix: { flexDirection: "row", gap: 3, height: 12, marginTop: space.xs },
  mixPart: { borderRadius: 4, borderWidth: StyleSheet.hairlineWidth },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: space.xs + 2 },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  patRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm + 2,
  },
  patDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: space.xs,
  },
  fill: { height: 4, borderRadius: 2 },
  row: { flexDirection: "row", alignItems: "center" },
  blurb: { marginTop: -space.sm },
  tagline: {
    textAlign: "center",
    marginTop: -space.sm,
    marginBottom: space.xs,
  },
  tabs: {
    flexDirection: "row",
    borderRadius: radius.pill,
    padding: 4,
    marginBottom: space.xs,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: space.sm + 2,
    borderRadius: radius.pill,
  },
});
