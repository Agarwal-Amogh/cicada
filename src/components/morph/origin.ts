import type { ComponentRef, ReactNode } from 'react';
import type { View } from 'react-native';

export type ViewRef = ComponentRef<typeof View>;

// Where a growing screen starts from (the + or a journal card), handed from
// the tap to the screen it opens. One at a time: the screen takes it on mount.
export type MorphOrigin = {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Corner radius of the tapped thing, in points. */
  radius: number;
  /** Its colour, so the growing shape starts as the thing itself. */
  color: string;
  /** Its hairline border, if it has one. */
  border?: string;
  /** A circle grows as a circle (the +); a card grows as a rounded rectangle. */
  shape: 'circle' | 'card';
  /**
   * What the thing shows, drawn at its own size. It rides in the shape's
   * top-left corner and shows as the shape nears the thing's size, so the
   * shape landing is the thing itself.
   */
  face?: ReactNode;
  /**
   * What sits on top of the thing where it lives (the dock, the + and the
   * fade over Journal), drawn over the shape as it lands so the thing lands
   * under them, as it really is.
   */
  cover?: ReactNode;
};

let pending: MorphOrigin | null = null;

export function takeMorphOrigin(): MorphOrigin | null {
  const o = pending;
  pending = null;
  return o;
}

/**
 * Measures `view` on screen and keeps a spot inside it (`at`, relative to the
 * view) as the next screen's origin, then calls `go`. For things drawn inside
 * one view, like the leaves and knots of the People flowers.
 */
export function openAt(
  view: ViewRef | null,
  at: { x: number; y: number; width: number; height: number },
  look: Pick<MorphOrigin, 'radius' | 'color' | 'border' | 'shape' | 'face' | 'cover'>,
  go: () => void,
) {
  if (!view) {
    pending = null;
    go();
    return;
  }
  view.measureInWindow((x, y) => {
    pending = { x: x + at.x, y: y + at.y, width: at.width, height: at.height, ...look };
    go();
  });
}

/** Measures `view` on screen, keeps it as the next screen's origin, then calls `go`. */
export function openFrom(
  view: ViewRef | null,
  look: Pick<MorphOrigin, 'radius' | 'color' | 'border' | 'shape' | 'face' | 'cover'>,
  go: () => void,
  /** Ignore the tap unless at least `fraction` of the thing shows between `top` and `bottom`. */
  visible?: { top: number; bottom: number; fraction: number },
) {
  if (!view) {
    pending = null;
    go();
    return;
  }
  view.measureInWindow((x, y, width, height) => {
    if (visible && height > 0) {
      const shown = Math.min(y + height, visible.bottom) - Math.max(y, visible.top);
      if (shown / height < visible.fraction) return;
    }
    pending = width > 0 && height > 0 ? { x, y, width, height, ...look } : null;
    go();
  });
}
