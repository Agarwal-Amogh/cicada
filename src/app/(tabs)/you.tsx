import { type Href, router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { TAB_BAR_HEIGHT, tabBarBottom } from "@/components/AppTabs";
import { BottomFade } from "@/components/BottomFade";
import { TodayHabits } from "@/components/habits/TodayHabits";
import { PressableScale } from "@/components/PressableScale";
import { CountUp } from "@/components/you/CountUp";
import { EmotionalPortrait } from "@/components/inner/EmotionalPortrait";
import { look } from "@/components/inner/look";
import { useInnerWorld } from "@/components/inner/useInnerWorld";
import {
  GrowthSection,
  PatternsSection,
  PeopleSection,
} from "@/components/inner/YouSections";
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
import { LEARNING_DAYS } from "@/insights/learning";
import { findPatterns } from "@/insights/patterns";
import { PATTERN_WINDOW_DAYS } from "@/insights/weekNote";
import { lastFullWeek, weeklyLetter } from "@/insights/weeklyLetter";
import {
  daysKept,
  moodLine,
  moodMix,
  wordCount,
  writingSince,
} from "@/insights/youStats";
import { fillIn, growIn } from "@/theme/motionCurves";
import { useReduceMotion } from "@/theme/useReduceMotion";
import { useSelfLab } from "@/selflab";
import {
  fonts,
  MOOD_LABELS,
  radius,
  space,
  type,
  useColors,
  useMoodColor,
} from "@/theme/tokens";

/** Days of writing before Cicada expects to have seen enough (the learning period). */
const NAME_KEY = "name";
const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
type Tab = "overview" | "patterns" | "people" | "growth";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "patterns", label: "Patterns" },
  { id: "people", label: "People" },
  { id: "growth", label: "Growth" },
];

// You (Decision 0013, Board 3 3A, from the "kept" video): a soft wash, your
// initial, the days you kept last week (a week, not a streak: a missed day
// is never a failure), your counts, the month's mood in green shades, the
// week's letter, and the patterns card that opens the detailed graphs.
export default function YouScreen() {
  const colors = useColors();
  const moodColor = useMoodColor();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const entries = useEntries();
  const { mode, store, changed } = useData();
  const today = useMemo(() => dayKey(new Date()), []);
  const from = addDays(today, -(PATTERN_WINDOW_DAYS - 1));
  const days = useDays(from, today);
  const habits = useHabits(addDays(today, -60), today);
  const [name, setName] = useState<string | null>(null);
  // Fit the Self Lab in the background while You is open, so opening it is instant.
  const lab = useSelfLab();
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const inner = useInnerWorld();

  useEffect(() => {
    if (!store) return;
    let live = true;
    store.getMeta(NAME_KEY).then((n) => live && setName(n ?? ""));
    return () => {
      live = false;
    };
  }, [store]);

  const patterns = useMemo(
    () =>
      entries && days && habits
        ? findPatterns(entries, days, from, today, habits)
        : [],
    [entries, days, habits, from, today],
  );
  const letter = useMemo(
    () =>
      entries && days && habits
        ? weeklyLetter(entries, days, today, habits)
        : null,
    [entries, days, habits, today],
  );
  const doneToday = useMemo(
    () =>
      new Set(
        (habits?.checks ?? [])
          .filter((c) => c.day === today)
          .map((c) => c.habitId),
      ),
    [habits, today],
  );
  const week = lastFullWeek(today);
  const lastWeekFrom = addDays(weekStart(today), -7);
  const kept = useMemo(
    () => daysKept(entries ?? [], lastWeekFrom),
    [entries, lastWeekFrom],
  );
  const month = monthStart(today);
  const thisMonth = (entries ?? []).filter((e) => e.day >= month).length;
  const words = useMemo(() => wordCount(entries ?? []), [entries]);
  // Early in a month there is little to show, so the card looks back 30 days instead.
  const young = dayOfMonth(today) < 8;
  const mixFrom = young ? addDays(today, -29) : month;
  const mix = useMemo(
    () => moodMix(entries ?? [], mixFrom, today),
    [entries, mixFrom, today],
  );
  const mixDays = mix.reduce((a, b) => a + b, 0);
  const since = writingSince(entries ?? []);
  const daysWritten = useMemo(
    () =>
      new Set((entries ?? []).filter((e) => e.day >= from).map((e) => e.day))
        .size,
    [entries, from],
  );
  const initial = (name?.trim()[0] ?? "✦").toUpperCase();

  const saveName = async (n: string) => {
    setEditing(false);
    setName(n.trim());
    await store?.setMeta(NAME_KEY, n.trim());
  };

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
        <Wash />
        <View style={styles.profile}>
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

        <Text
          style={[look.italic, styles.tagline, { color: colors.textSecondary }]}
        >
          Getting to know yourself, slowly.
        </Text>

        <PressableScale
          onPress={() => router.push("/self-lab" as Href)}
          accessibilityRole="button"
          accessibilityLabel="Open the Self Lab"
          style={[styles.lab, { backgroundColor: colors.accent }]}
        >
          <Text style={[type.label, { color: colors.onAccent, opacity: 0.8 }]}>
            SELF LAB
          </Text>
          <Text style={[look.bigTitle, { color: colors.onAccent }]}>
            A model of you.
          </Text>
          <Text style={[type.callout, { color: colors.onAccent, opacity: 0.85 }]}>
            Your three systems, your best hours, the loops you get stuck in, and a plan for tomorrow built backwards from the day you want.
          </Text>
          <Text style={[type.caption, { color: colors.onAccent, opacity: 0.7 }]}>
            {lab ? `Model up to date · ${lab.days.length} days` : "Fitting your model…"}
          </Text>
        </PressableScale>

        <View
          style={[styles.tabs, { backgroundColor: colors.dock }]}
          accessibilityRole="tablist"
        >
          {TABS.map((t) => (
            <PressableScale
              key={t.id}
              onPress={() => setTab(t.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t.id }}
              style={[
                styles.tab,
                tab === t.id && { backgroundColor: colors.knob },
              ]}
            >
              <Text
                style={[
                  type.callout,
                  {
                    color: tab === t.id ? colors.onKnob : colors.onDock,
                    fontFamily: fonts.semibold,
                  },
                ]}
              >
                {t.label}
              </Text>
            </PressableScale>
          ))}
        </View>

        {tab !== "overview" && !inner.v && (
          <Text style={[look.italic, { color: colors.textSecondary }]}>
            Reading your journal…
          </Text>
        )}
        {tab === "patterns" && inner.v && <PatternsSection w={inner} />}
        {tab === "people" && inner.v && <PeopleSection w={inner} />}
        {tab === "growth" && inner.v && <GrowthSection w={inner} />}

        {tab === "overview" && (
          <>
            {inner.v && <EmotionalPortrait profile={inner.v.profile} />}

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
                        <Animated.View
                          entering={
                            reduceMotion
                              ? undefined
                              : fillIn(kept.slice(0, i).filter(Boolean).length)
                          }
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

            <View
              style={[
                styles.card,
                styles.trio,
                { backgroundColor: colors.surface },
              ]}
            >
              {[
                { label: "Entries", value: entries?.length ?? 0 },
                {
                  label: "Words",
                  value: words,
                  format: (n: number) => n.toLocaleString("en-IN"),
                },
                { label: "This month", value: thisMonth },
              ].map((s, i) => (
                <View
                  key={s.label}
                  style={[
                    styles.trioCell,
                    i > 0 && {
                      borderLeftWidth: StyleSheet.hairlineWidth,
                      borderColor: colors.line,
                    },
                  ]}
                >
                  <CountUp
                    value={s.value}
                    format={s.format}
                    style={[styles.trioValue, { color: colors.text }]}
                  />
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    {s.label}
                  </Text>
                </View>
              ))}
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
                      <Animated.View
                        key={lvl}
                        entering={reduceMotion ? undefined : growIn(i)}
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

            {patterns.length > 0 ? (
              <PressableScale
                onPress={() => router.push("/patterns" as Href)}
                accessibilityRole="button"
                accessibilityHint="Opens the detailed graphs"
                style={[styles.card, { backgroundColor: colors.surface }]}
              >
                <View style={styles.head}>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    Patterns · last four weeks
                  </Text>
                  <Text
                    style={[
                      type.caption,
                      { color: colors.accent, fontFamily: fonts.semibold },
                    ]}
                  >
                    See the graphs ›
                  </Text>
                </View>
                {patterns.slice(0, 3).map((p, i) => (
                  <View
                    key={p.id}
                    style={[
                      styles.patRow,
                      i > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderColor: colors.line,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.patDot,
                        {
                          backgroundColor:
                            p.direction === "good"
                              ? moodColor(2)
                              : moodColor(-1),
                          borderColor: colors.moodRing,
                        },
                      ]}
                    />
                    <Text
                      style={[type.callout, { color: colors.text, flex: 1 }]}
                    >
                      {p.title}
                    </Text>
                    <Text
                      style={[type.caption, { color: colors.textSecondary }]}
                    >
                      {p.held} of {p.of}
                    </Text>
                  </View>
                ))}
              </PressableScale>
            ) : (
              entries && (
                <View
                  style={[styles.card, { backgroundColor: colors.accentTint }]}
                >
                  <Text style={[type.label, { color: colors.accent }]}>
                    LEARNING
                  </Text>
                  <Text style={[type.entry, { color: colors.text }]}>
                    {
                      "I'm learning your patterns. I'll tell you when I notice something real."
                    }
                  </Text>
                  <View
                    style={[styles.track, { backgroundColor: colors.surface }]}
                  >
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: colors.accent,
                          width: `${Math.min(1, daysWritten / LEARNING_DAYS) * 100}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    {Math.min(daysWritten, LEARNING_DAYS)} of {LEARNING_DAYS}{" "}
                    days written
                  </Text>
                </View>
              )
            )}

            {habits && (
              <View style={[styles.card, { backgroundColor: colors.surface }]}>
                <PressableScale
                  onPress={() => router.push("/habits")}
                  accessibilityRole="button"
                  accessibilityHint="Opens your habits"
                  style={styles.head}
                >
                  <Text
                    style={[type.headline, { color: colors.text, flex: 1 }]}
                  >
                    Habits · {monthTitle(today)}
                  </Text>
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    {habits.habits.length ? "Edit ›" : "Add ›"}
                  </Text>
                </PressableScale>
                {habits.habits.length ? (
                  <TodayHabits
                    habits={habits.habits}
                    done={doneToday}
                    onToggle={async (id, done) => {
                      await store?.setHabitCheck(id, today, done);
                      changed();
                    }}
                    onManage={() => router.push("/habits")}
                  />
                ) : (
                  <Text
                    style={[type.entrySmall, { color: colors.textSecondary }]}
                  >
                    Track a few daily habits, and Cicada will tell you which
                    ones really change your days.
                  </Text>
                )}
              </View>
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
          </>
        )}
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
  profile: { alignItems: "center", gap: space.xs, paddingVertical: space.md },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.sm,
  },
  initial: { fontFamily: fonts.bold, fontSize: 26 },
  badge: {
    position: "absolute",
    right: -3,
    bottom: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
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
  tagline: {
    textAlign: "center",
    marginTop: -space.sm,
    marginBottom: space.xs,
  },
  lab: {
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.xs + 2,
    marginBottom: space.sm,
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
