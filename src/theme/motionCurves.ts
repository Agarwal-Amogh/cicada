import { Easing, FadeIn, FadeOut, Keyframe } from 'react-native-reanimated';

// The app's one motion system (vault Decision 0003). The rules for using these, and
// a list of every animation in the app, are in the vault's Architecture/Motion.md.
// Screens take their curves and springs from here, never their own numbers.

// Easing curves for UI motion. Never ease-in on UI: it delays the moment the
// eye is on. The one exception is a fall, which should gather speed.
export const curves = {
  // Entering, exiting, and the default.
  out: Easing.bezier(0.23, 1, 0.32, 1),
  // Moving or morphing on screen.
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
  // Something dropping under gravity, like the launch logo's dot.
  fall: Easing.in(Easing.quad),
};

// Springs, as duration and damping ratio. A finger that let go hands its
// velocity to these. Tuned after Apple's own: unhurried, and
// settling without a bounce, except the one landing squish.
export const springs = {
  // Settles with no overshoot: something small moving into place on a tap.
  settle: { duration: 380, dampingRatio: 1 },
  // A sheet rising over the screen, like iOS's: about half a second, no bounce.
  sheetIn: { duration: 520, dampingRatio: 1 },
  // The sheet going away: a little quicker than it came, but never a snap.
  sheetOut: { duration: 420, dampingRatio: 1 },
  // A sheet let go after a drag: it keeps the finger's speed, barely any give.
  release: { duration: 420, dampingRatio: 0.92 },
  // Chrome gliding out of the way and back: unhurried, no overshoot.
  glide: { duration: 520, dampingRatio: 1 },
  // A tab bar shrinking while reading and growing back: slower than any tap
  // feedback, so the size change is felt rather than seen, with no overshoot.
  dockResize: { duration: 700, dampingRatio: 1 },
  // A tab page settling after a sideways swipe: the finger's
  // speed carries on into it, and it comes to rest without a bounce.
  page: { duration: 460, dampingRatio: 1 },
  // A landing squish springing back: a soft give, not a wobble.
  squish: { duration: 480, dampingRatio: 0.7 },
} as const;

// A screen growing out of what was tapped and shrinking back into it: the +
// into the writing page, a card into its entry. A big move, so about half a
// second like a sheet, no bounce, and back is quicker than out.
export const morph = {
  open: { duration: 560, dampingRatio: 1 },
  close: { duration: 440, dampingRatio: 1 },
} as const;

// Stages of a morph, as a fraction of the way open. The tapped thing's face
// (a card's words, the + mark) rides on the shape below `face`, so the shape
// grows out of the thing and lands as it. On the way home the screen lets go
// once the shape is within `releasePx` of the thing's own size and place:
// any sooner and the thing snaps into shape in the last frame.
export const morphLanding = { face: 0.3, releasePx: 0.5 } as const;

// A swipe between Journal and You that runs past either end gives way to the
// finger at this fraction, so the edge is felt rather than hit.
export const pageRubberBand = 0.25;

// A page or section arriving builds itself, one piece after another (Board:
// the founder's "kept" video): blocks rise and settle in, dots pop in, bar
// segments grow from the left. `delay` is before the first piece, `stagger`
// between pieces. Pieces past `maxSteps` are below the fold, so they simply
// show, which keeps a long Journal light to switch to. A page you come back
// to within `replayAfter` ms (quick back and forth on the dock) shows as you
// left it instead of building again.
export const reveal = {
  block: { duration: 460, delay: 0, stagger: 55, maxSteps: 8, rise: 16, scale: 0.96 },
  dot: { duration: 380, delay: 160, stagger: 70, maxSteps: 7, scale: 0.4 },
  bar: { duration: 600, delay: 220, stagger: 60, maxSteps: 5, scale: 0.2 },
} as const;
export const revealReplayAfter = 1000;

// The opening screen after the native splash (Decision 0015): the mark sits
// where the splash left it, lifts by `lift` as the name and tagline rise in
// under it, holds, then the screen fades into Journal. Times in ms from the
// first frame. About two seconds in all, so it greets without making anyone wait.
export const opening = {
  liftDelay: 150,
  lift: { duration: 560 },
  wordmarkDelay: 260,
  taglineDelay: 400,
  textIn: 520,
  rise: 14,
  fadeAt: 1500,
  fadeOut: 380,
} as const;

// Feelings floating on their orbits around your initial on You (Board 6, 1B).
// One lap takes `period` ms, the inner ring one way and the outer the other.
// Each bobs `bob` pt in and out, `bobCycles` times per lap (about 6 s each).
// Slow on purpose (Motion rule 5): it should feel alive, never busy.
export const orbit = { period: 120000, bob: 3, bobCycles: 20 } as const;

// The three systems on the Mind map (Decision 0020) drift `reach` pt round a
// small circle, once every `period` ms, each starting at its own point. Like
// the orbits: alive, never busy (Motion rule 5).
export const drift = { period: 40000, reach: 3 } as const;

// A placeholder card while the Mind map is being fitted: it fades to `low`
// and back once every `period` ms (Motion rule 5: a skeleton breathes every 1.4 s).
export const breathe = { period: 1400, low: 0.55 } as const;

// A page sliding in from the right over the one below (a Mind map row, whose ›
// points that way), and back out. Android's own slide can't be sped up and
// felt slow (founder, 2026-12-02). `dim` is how dark the page below gets.
export const push = {
  in: { duration: 320, easing: curves.out },
  out: { duration: 240, easing: curves.out },
  dim: 0.6,
} as const;

// The You section fan on the right edge (Board 6, 2B): the pills slide out
// from the edge, each a little later than the one above, and settle with no bounce.
export const fan = { open: springs.settle, close: { duration: 240, dampingRatio: 1 }, stagger: 8, travel: 28 } as const;

// The + turning into a ✕ on Habits (a ✕ is how a habit is ticked). Degrees,
// reached when the pages have moved all the way to Habits; it follows the
// swipe, so it has no timing of its own. 135 rather than 45, so the turn
// is seen as a turn.
export const plusTurn = 135;

// A habit ticked on Habits: the ✕ is drawn as two pen strokes, the second
// starting before the first ends. Ticking is a daily act, so it stays quick.
export const tickDraw = { stroke: 140, second: 90 } as const;

// The reduce-motion stand-in for a slide or spring: a short fade, out quicker
// than in. Pass to withTiming.
export const reduceFade = {
  in: { duration: 200, easing: curves.out },
  out: { duration: 160, easing: curves.out },
};

// A pill sliding between two tabs: it moves on screen, so in-out.
export const slide = { duration: 300, easing: curves.inOut };

// Dialogs: the backdrop fades, the card scales up from just
// under full size. Out is quicker than in. Reduce motion skips both.
export const dialogMotion = {
  backdropIn: FadeIn.duration(280),
  backdropOut: FadeOut.duration(220),
  cardIn: new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.95 }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: curves.out },
  }).duration(320),
  cardOut: new Keyframe({
    0: { opacity: 1, transform: [{ scale: 1 }] },
    100: { opacity: 0, transform: [{ scale: 0.97 }], easing: curves.out },
  }).duration(220),
};

// A card rising into place from just below (an insight note, a toast).
export const riseIn = (delay = 0) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 24 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: curves.out },
  })
    .duration(420)
    .delay(delay);

// Leaving: about two thirds of the way in, and eased the whole way, so it
// fades rather than vanishes.
export const sinkOut = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }] },
  100: { opacity: 0, transform: [{ translateY: 16 }], easing: curves.inOut },
}).duration(280);

// The calendar's big date changing digit by digit (Decision 0013). The old
// digit lifts and fades, the new one rises in, staggered left to right.
// Fade and slide only: blurring text every frame stutters on Android.
export const digitRoll = {
  out: new Keyframe({
    0: { opacity: 1, transform: [{ translateY: 0 }] },
    100: { opacity: 0, transform: [{ translateY: -22 }], easing: curves.out },
  }).duration(200),
  in: (index: number) =>
    new Keyframe({
      0: { opacity: 0, transform: [{ translateY: 22 }] },
      100: { opacity: 1, transform: [{ translateY: 0 }], easing: curves.out },
    })
      .duration(340)
      .delay(120 + index * 40),
};

// Numbers on You counting up once when the screen first opens (Decision 0013).
export const countUp = { duration: 700, easing: curves.out };

// Dots filling one by one: the gap between each.
export const fillStagger = 70;

// A dot filling in: it grows from small into place, one after another.
export const fillIn = (index: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.4 }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: curves.out },
  })
    .duration(380)
    .delay(120 + index * fillStagger);

// A bar segment growing from the left.
export const growIn = (index: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ scaleX: 0.2 }] },
    100: { opacity: 1, transform: [{ scaleX: 1 }], easing: curves.out },
  })
    .duration(600)
    .delay(200 + index * 60);

// The bar swapping what it holds (tabs ↔ reader ↔ write dock): the old
// contents fade and dip, the new ones come up, out quicker than in.
export const dockSwap = {
  in: new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 10 }, { scale: 0.96 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: curves.out },
  }).duration(420),
  out: new Keyframe({
    0: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
    100: { opacity: 0, transform: [{ translateY: 10 }, { scale: 0.96 }], easing: curves.out },
  }).duration(220),
};

// A step in a multi-step card sliding in: forward from the right, back from the left.
export const stepIn = (direction: 'forward' | 'back') =>
  new Keyframe({
    0: { opacity: 0, transform: [{ translateX: direction === 'forward' ? 24 : -24 }] },
    100: { opacity: 1, transform: [{ translateX: 0 }], easing: curves.out },
  }).duration(320);
