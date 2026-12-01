import { space } from '@/theme/tokens';

// Sizes shared by the dock (AppTabs), the + (WriteButton), and the bars the
// reader and the writing screen put in the dock's place.
export const TAB_BAR_HEIGHT = 50;
// Three tabs (Journal, Habits, You) and the + fit on a 360 pt wide phone.
export const TAB_WIDTH = 78;
export const tabBarBottom = (insetBottom: number) => insetBottom + space.md;
/** Left edge of the dock, shared with the reader and writing bars. */
export const DOCK_SIDE = space.lg;
