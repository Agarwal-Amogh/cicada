# Cicada brand

The final brand, picked by Amogh on Board 5 (vault Decision 0015). Use this file as the reference for anything with the name, the logo, the tagline or the display font. Don't redraw the mark or swap fonts without asking Amogh.

## At a glance

| | Choice |
|---|---|
| Name | **Cicada** |
| Tagline | **A journal that notices.** |
| Mark | A cicada from above: wide head, eyes at its ends. The left wing is a wing with veins. The right wing is a journal page with written lines and a folded corner. |
| Brand colours | Deep Ocean `#2C365A` and Cream `#EEE8DF`. Nothing else. |
| Display face | **Fraunces**: the name (italic) and big titles |
| Reading face | **Newsreader**: entry text (already in the app) |
| UI face | **Inter**: everything else (already in the app) |

## Name and tagline

- Always "Cicada", capital C. Not "CICADA", not "cicada app".
- The tagline is exactly **A journal that notices.** with the full stop, in sentence case. Don't paraphrase it.
- Where it goes:
  - under the name on the store listing;
  - the pitch deck title slide;
  - the welcome screen of onboarding, if there is one.
- Why this line: Cicada never chats with you. It quietly notices patterns in what you write, sleep and do, and it stays on your phone.

## The mark

The cicada surfaces after years underground, the way patterns surface from a journal. One wing is a page, so the mark says both "cicada" and "journal".

### Files

All of these are in `docs/brand/assets/`. Every cut-out (veins, eye highlights, page lines, the fold) is a real hole, so they work on any background.

| File | Use |
|---|---|
| `mark-navy.svg` | The mark alone, navy, on light backgrounds |
| `mark-cream.svg` | The mark alone, cream, on navy or dark backgrounds |
| `app-icon.svg` | The full app icon: a cream mark on a navy square (master for the PNGs) |
| `icon.png` (1024²) | → `assets/images/icon.png` |
| `android-icon-foreground.png` (512²) | → `assets/images/`; the mark sits inside Android's 66 dp safe circle |
| `android-icon-background.png` (512²) | → `assets/images/`; plain navy |
| `android-icon-monochrome.png` (432²) | → `assets/images/`; Android 13+ themed icons (the system tints it) |
| `splash-icon.png` (456²) | → `assets/images/`; navy mark for the cream splash |
| `splash-icon-dark.png` (456²) | → `assets/images/`; cream mark for the dark splash |
| `favicon.png` (48²) | → `assets/images/favicon.png` |
| `store-icon-512.png` | The Play Store listing icon |

To regenerate them, run `python docs/brand/make-assets.py docs/brand/assets`. It needs Pillow. The shapes are defined there on a 100×100 grid.

### Rules

- **Navy and cream only.** The mood green is for moods inside the app. It is never part of the logo.
- Keep the page on the right and the wing on the left. Don't mirror, rotate, outline or recolour the mark.
- Smallest size: 24 px tall. Below that, use the app icon tile.
- Clear space around the mark: at least the width of the head on every side.

## Colours

| Token | Hex | Use |
|---|---|---|
| Deep Ocean | `#2C365A` | Icon tile, the mark on light backgrounds |
| Cream | `#EEE8DF` | Splash background, the mark on navy |
| Night | `#0B0F1C` | Dark splash background (the app's dark ground) |

The full in-app palette lives in `src/theme/tokens.ts` (Decision 0014).

## Type

| Role | Font | Weights | Where |
|---|---|---|---|
| Display | **Fraunces** | 500 italic (wordmark), 600 (titles) | the "Cicada" wordmark; big screen titles (Journal, You, Patterns, Habits, Recently Deleted, Sources); the calendar's big date |
| Reading | **Newsreader** | 400, 500 | entry text in the reader and the writing screen |
| UI | **Inter** | 400, 500, 600, 700 | everything else, including home cards |

Fraunces is used with restraint. It goes on the name and the biggest titles only, never on body text, buttons or labels.

### Adding Fraunces

```sh
npx expo install @expo-google-fonts/fraunces
```

1. In `src/app/_layout.tsx`, add these to `useFonts`:
   - `Fraunces_500Medium_Italic`;
   - `Fraunces_600SemiBold`.
2. In `src/theme/tokens.ts`:
   - add `display: 'Fraunces_600SemiBold'` and `wordmark: 'Fraunces_500Medium_Italic'` to `fonts`;
   - point `type.largeTitle` and `type.bigDate` at `fonts.display`.

   Serif titles need less negative tracking than Inter: about `-0.2` for `largeTitle` and `-1.5` for `bigDate`. Check that the count superscript next to "Journal" still lines up.
3. Leave `type.title`, `type.stat` and everything smaller on Inter.

The wordmark sample: "Cicada" in `Fraunces_500Medium_Italic`, size 40, letter spacing -0.4, colour Deep Ocean on cream.

## Applying the icon and splash

Do this in one small PR, because `app.json` is a shared file.

1. Copy the PNGs from the table above into `assets/images/`, replacing the Expo defaults.
2. Make these changes in `app.json`:
   ```diff
    "adaptiveIcon": {
   -  "backgroundColor": "#0B0F1C",
   +  "backgroundColor": "#2C365A",
    ...
    "expo-splash-screen", {
      "backgroundColor": "#EEE8DF",
      "image": "./assets/images/splash-icon.png",
   -  "imageWidth": 76,
   +  "imageWidth": 120,
      "dark": {
        "backgroundColor": "#0B0F1C",
   -    "image": "./assets/images/splash-icon.png"
   +    "image": "./assets/images/splash-icon-dark.png"
      }
   ```
3. The icon and splash are native, so rebuild with `npx expo prebuild --clean`, then `npx expo run:android`. A JS reload won't show them.
4. iOS uses `assets/expo.icon` (an Icon Composer file). Leave it until we build for iOS.

The native splash can only show an image. To show the wordmark and tagline at launch, add them to the first screen after the splash, not to `splash-icon.png`.

## Status

- Picked by Amogh on Board 5: the mark (option I), Fraunces, Newsreader, the tagline.
- Assets generated and checked as images at every size. They aren't in the app yet; that's the "Applying" steps above.
- Fraunces is not installed yet.
