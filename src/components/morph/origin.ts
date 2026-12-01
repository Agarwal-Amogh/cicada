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
};

let pending: MorphOrigin | null = null;

export function takeMorphOrigin(): MorphOrigin | null {
  const o = pending;
  pending = null;
  return o;
}

/** Measures `view` on screen, keeps it as the next screen's origin, then calls `go`. */
export function openFrom(
  view: ViewRef | null,
  look: Pick<MorphOrigin, 'radius' | 'color' | 'border' | 'shape' | 'face'>,
  go: () => void,
) {
  if (!view) {
    pending = null;
    go();
    return;
  }
  view.measureInWindow((x, y, width, height) => {
    pending = width > 0 && height > 0 ? { x, y, width, height, ...look } : null;
    go();
  });
}
