import { BarTemplate, Config } from './types';
import { generateId } from './utils';

// Default bar templates
export const DEFAULT_TEMPLATES: BarTemplate[] = [
  // Bullish/Increasing bars (1-4) - RED in Asian style
  {
    id: generateId(),
    name: 'Full Bullish',
    key: '1',
    isBullish: true,
    bodySize: 20,
    upperWick: 0,
    lowerWick: 0,
  },
  {
    id: generateId(),
    name: 'Pin Bullish',
    key: '2',
    isBullish: true,
    bodySize: 15,
    upperWick: 0,
    lowerWick: 12,
  },
  {
    id: generateId(),
    name: 'Inverted Hammer',
    key: '3',
    isBullish: true,
    bodySize: 15,
    upperWick: 12,
    lowerWick: 0,
  },
  {
    id: generateId(),
    name: 'Doji',
    key: '4',
    isBullish: true,
    bodySize: 2,
    upperWick: 10,
    lowerWick: 10,
  },
  // Bearish/Decreasing bars (5-9) - GREEN in Asian style
  {
    id: generateId(),
    name: 'Full Bearish',
    key: '5',
    isBullish: false,
    bodySize: 20,
    upperWick: 0,
    lowerWick: 0,
  },
  {
    id: generateId(),
    name: 'Pin Bearish',
    key: '6',
    isBullish: false,
    bodySize: 15,
    upperWick: 0,
    lowerWick: 12,
  },
  {
    id: generateId(),
    name: 'Hanging Man',
    key: '7',
    isBullish: false,
    bodySize: 15,
    upperWick: 12,
    lowerWick: 0,
  },
  {
    id: generateId(),
    name: 'Hammer',
    key: '8',
    isBullish: true,
    bodySize: 8,
    upperWick: 3,
    lowerWick: 25,
  },
  {
    id: generateId(),
    name: 'Shooting Star',
    key: '9',
    isBullish: false,
    bodySize: 8,
    upperWick: 25,
    lowerWick: 3,
  },
];

export const DEFAULT_CONFIG: Config = {
  redMeansIncrease: true, // Asian style: red = up (bullish), green = down (bearish)
  bullishColor: '#00d26a',
  bearishColor: '#ff4757',
  templates: DEFAULT_TEMPLATES,
  gridSize: 6,
  barWidth: 24,
  barGap: 8,
  allowWidthStretch: false,
  autoScaleX: true,
  showGrid: true,
  showTimeline: true,
  showPriceAxis: true,
  theme: 'dark',
};

// Create a KBar from a template following "close-to-open" rule
// baseOpen = previous bar's close (new bar's open must equal this)
export function createBarFromTemplate(
  template: BarTemplate,
  baseOpen: number,
  index: number
): { open: number; close: number; high: number; low: number; volume: number } {
  let open: number, close: number, high: number, low: number;

  // The new bar's OPEN always equals the previous bar's CLOSE (close-to-open rule)
  open = baseOpen;
  
  if (template.isBullish) {
    // Bullish: close > open (price goes up)
    close = open + template.bodySize;
    low = open - template.lowerWick;
    high = close + template.upperWick;
  } else {
    // Bearish: close < open (price goes down)
    close = open - template.bodySize;
    high = open + template.upperWick;
    low = close - template.lowerWick;
  }

  // NO CLAMPING - let auto-scaling handle the range
  // Default random volume between 20-80
  const volume = Math.floor(Math.random() * 60) + 20;

  return { open, close, high, low, volume };
}
