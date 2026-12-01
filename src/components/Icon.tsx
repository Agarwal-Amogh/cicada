import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'calendar'
  | 'back'
  | 'down'
  | 'up'
  | 'next'
  | 'play'
  | 'stop'
  | 'more'
  | 'photo'
  | 'camera'
  | 'mic'
  | 'close'
  | 'trash'
  | 'voice'
  | 'open'
  | 'edit'
  | 'search'
  | 'overview'
  | 'patterns'
  | 'people'
  | 'growth'
  | 'mindmap'
  | 'loop'
  | 'book'
  | 'branch'
  | 'compass'
  | 'scale'
  | 'clock'
  | 'gauge';

// Cicada's line icons, drawn once here so every screen uses the same strokes.
// 24-unit grid, round caps, stroke follows the text colour passed in.
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  const s = { stroke: color, strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'calendar' && (
        <>
          <Rect x={3.5} y={5} width={17} height={15.5} rx={3.5} {...s} />
          <Path d="M3.5 10h17M8 3v4M16 3v4" {...s} />
          <Circle cx={8.5} cy={14.5} r={1} fill={color} />
          <Circle cx={12} cy={14.5} r={1} fill={color} />
          <Circle cx={15.5} cy={14.5} r={1} fill={color} />
        </>
      )}
      {name === 'back' && <Path d="M15 5l-7 7 7 7" {...s} strokeWidth={2.2} />}
      {name === 'next' && <Path d="M9 5l7 7-7 7" {...s} strokeWidth={2.2} />}
      {name === 'down' && <Path d="M5 9l7 7 7-7" {...s} strokeWidth={2.2} />}
      {name === 'up' && <Path d="M6 15l6-6 6 6" {...s} strokeWidth={2.2} />}
      {name === 'play' && <Path d="M7 4.5v15l13-7.5z" fill={color} />}
      {name === 'stop' && <Rect x={6} y={6} width={12} height={12} rx={2.5} fill={color} />}
      {name === 'more' && (
        <>
          <Circle cx={5} cy={12} r={1.9} fill={color} />
          <Circle cx={12} cy={12} r={1.9} fill={color} />
          <Circle cx={19} cy={12} r={1.9} fill={color} />
        </>
      )}
      {name === 'photo' && (
        <>
          <Rect x={3} y={4.5} width={18} height={15} rx={3.5} {...s} />
          <Circle cx={9} cy={10} r={1.8} {...s} />
          <Path d="M3.5 17l5-4.5 4 3.5 3-2.5 5 4" {...s} />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path d="M3 8.5A2.5 2.5 0 015.5 6H8l1.6-2.2h4.8L16 6h2.5A2.5 2.5 0 0121 8.5v9a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 17.5z" {...s} />
          <Circle cx={12} cy={13} r={3.6} {...s} />
        </>
      )}
      {name === 'mic' && (
        <>
          <Rect x={8.5} y={2.5} width={7} height={12} rx={3.5} {...s} />
          <Path d="M5 11a7 7 0 0014 0M12 18v3.5" {...s} />
        </>
      )}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...s} strokeWidth={2.1} />}
      {name === 'trash' && <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" {...s} />}
      {name === 'voice' && <Path d="M11 5L6 9H3v6h3l5 4zM15.5 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" {...s} />}
      {name === 'open' && <Path d="M7 17L17 7M8 7h9v9" {...s} />}
      {name === 'edit' && <Path d="M4 20h4L19 9l-4-4L4 16z" {...s} />}
      {name === 'search' && <Path d="M10.5 4.5a6 6 0 110 12 6 6 0 010-12zM19.5 19.5l-4.6-4.6" {...s} />}
      {/* The four You sections (Board 6, 2B): a portrait, a wave, two people, a sprout. */}
      {name === 'overview' && (
        <>
          <Circle cx={12} cy={12} r={8} {...s} />
          <Circle cx={12} cy={12} r={2.6} fill={color} />
        </>
      )}
      {name === 'patterns' && <Path d="M3 14c3-6 6-6 9-2s6 4 9-2" {...s} />}
      {name === 'people' && (
        <>
          <Circle cx={9} cy={9} r={3} {...s} />
          <Path d="M3.5 19c.5-3 2.8-4.6 5.5-4.6s5 1.6 5.5 4.6M16 13.2c2.4 0 4.3 1.3 4.8 3.8" {...s} />
          <Circle cx={16.5} cy={8} r={2.4} {...s} />
        </>
      )}
      {name === 'growth' && <Path d="M12 20v-9M12 13c-4 0-6-2.2-6-6 4 0 6 2.2 6 6zM12 11c0-3.4 2-5.6 6-5.6 0 3.4-2 5.6-6 5.6z" {...s} />}
      {/* Mind map (Decision 0020): three linked systems, and its tools. */}
      {name === 'mindmap' && (
        <>
          <Circle cx={7.5} cy={8.5} r={3.5} {...s} />
          <Circle cx={17} cy={8.5} r={3} {...s} />
          <Circle cx={12} cy={17} r={3} {...s} />
          <Path d="M10.4 10.6l.6 3.6M14.6 10.6l-1.4 3.8" {...s} />
        </>
      )}
      {name === 'loop' && <Path d="M4.5 12a7.5 7.5 0 0112.75-5.25L19.5 9M19.5 3.75V9h-5.25M19.5 12a7.5 7.5 0 01-12.75 5.25L4.5 15M4.5 20.25V15h5.25" {...s} />}
      {name === 'book' && (
        <Path d="M4 5.5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5.5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z" {...s} />
      )}
      {name === 'branch' && (
        <>
          <Circle cx={6} cy={18} r={2.2} {...s} />
          <Circle cx={6} cy={6} r={2.2} {...s} />
          <Circle cx={18} cy={9} r={2.2} {...s} />
          <Path d="M6 8.2v7.6M6 15c0-3 2.2-4.5 9.8-5.4" {...s} />
        </>
      )}
      {name === 'compass' && (
        <>
          <Circle cx={12} cy={12} r={8.5} {...s} />
          <Path d="M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z" {...s} />
        </>
      )}
      {name === 'scale' && <Path d="M12 3.8v16.4M7.5 20.2h9M4.5 7.5h15M4.5 7.5l-2.3 6h4.6zM19.5 7.5l-2.3 6h4.6z" {...s} />}
      {name === 'clock' && (
        <>
          <Circle cx={12} cy={12} r={8.5} {...s} />
          <Path d="M12 7.5V12l3 2.2" {...s} />
        </>
      )}
      {name === 'gauge' && <Path d="M3.8 16.5a8.2 8.2 0 1116.4 0M12 16.5l3.8-4.5" {...s} />}
    </Svg>
  );
}
