// K-Bar data types

export interface KBar {
  id: string;
  open: number;    // 0-100 grid position
  close: number;
  high: number;
  low: number;
  volume: number;  // 0-100 relative volume
}

// Drawing types
export interface DrawingPoint {
  barIndex: number;
  price: number;
}

export type DrawingType = 'line' | 'box' | 'trend';

export interface Drawing {
  id: string;
  type: DrawingType;
  points: DrawingPoint[];
  color: string;
  lineWidth?: number;
}

export interface DrawingState {
  drawings: Drawing[];
  activeDrawing: Drawing | null;
}

export interface ViewRange {
  minPrice: number;
  maxPrice: number;
  minVolume: number;
  maxVolume: number;
}

export interface BarTemplate {
  id: string;
  name: string;
  key: string;        // Keyboard shortcut (1-9)
  isBullish: boolean; // true = close > open
  // Offsets relative to base (in grid units)
  bodySize: number;   // Difference between open and close
  upperWick: number;  // Distance from body top to high
  lowerWick: number;  // Distance from body bottom to low
}

export interface Config {
  // Bar appearance
  redMeansIncrease: boolean;  // true = red for bullish (Asian style)
  bullishColor: string;
  bearishColor: string;
  
  // Templates
  templates: BarTemplate[];
  
  // Canvas
  gridSize: number;           // Pixels per grid unit
  barWidth: number;           // Pixels
  barGap: number;             // Pixels between bars
  allowWidthStretch: boolean; // Allow horizontal stretching
  autoScaleX: boolean;        // If true, shrink bars to fit screen width
  
  // Display
  showGrid: boolean;
  showTimeline: boolean;
  showPriceAxis: boolean;
  
  // Theme
  theme: 'light' | 'dark';
}

export type SelectedComponent = 'high' | 'close' | 'open' | 'low' | 'volume';

export interface AppState {
  bars: KBar[];
  selectedBarId: string | null;
  selectedComponent: SelectedComponent;
  config: Config;
  undoStack: KBar[][];
  redoStack: KBar[][];
}

// Helper functions
export function isBullish(bar: KBar): boolean {
  return bar.close > bar.open;
}

export function getBarColor(bar: KBar, config: Config): string {
  const bullish = isBullish(bar);
  if (config.redMeansIncrease) {
    return bullish ? config.bearishColor : config.bullishColor;
  }
  return bullish ? config.bullishColor : config.bearishColor;
}
