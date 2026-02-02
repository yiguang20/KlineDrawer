import { KBar, Config, getBarColor, SelectedComponent, ViewRange, Drawing } from './types';

export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  config: Config;
  selectedBarIds: Set<string>;
  selectedComponent: SelectedComponent | null;
  viewRange: ViewRange;
  panOffsetX: number;
  drawings: Drawing[];
}

// Theme Color Palettes
const THEME_COLORS = {
  dark: {
    background: '#0a0a0a', // Should be clearing to transparent anyway if canvas has CSS bg? 
    // Actually we fillRect to clear, so we need color.
    // CSS var --background is #0a0a0a
    bgClear: '#1a1a2e', // Match canvas gradient bottom roughly or just clear?
    // Let's use specific color matching the gradient bottom for seamlessness or just transparent?
    // If I use transparent, I can rely on CSS background.
    gridLine: 'rgba(255, 255, 255, 0.04)',
    gridText: 'rgba(255, 255, 255, 0.3)',
    divider: 'rgba(255, 255, 255, 0.1)',
    selection: 'rgba(64, 158, 255, 0.15)',
    selectionShadow: 'rgba(64, 158, 255, 0.5)',
    handle: '#ffffff',
    handleActive: '#409eff',
  },
  light: {
    background: '#ffffff',
    bgClear: 'rgba(255, 255, 255, 0)', // Transparent to let CSS gradient show
    gridLine: 'rgba(0, 0, 0, 0.06)',
    gridText: 'rgba(0, 0, 0, 0.4)',
    divider: 'rgba(0, 0, 0, 0.1)',
    selection: 'rgba(64, 158, 255, 0.2)',
    selectionShadow: 'rgba(64, 158, 255, 0.4)',
    handle: '#ffffff',
    handleBorder: '#000000',
    handleActive: '#409eff',
  }
};

// Calculate price and volume range for proper scaling
export function calculateViewRange(bars: KBar[], visibleIndices?: { start: number; end: number }): ViewRange {
  if (bars.length === 0) {
    return { minPrice: 0, maxPrice: 100, minVolume: 0, maxVolume: 100 };
  }
  
  const targetBars = visibleIndices 
    ? bars.slice(Math.max(0, visibleIndices.start), Math.min(bars.length, visibleIndices.end + 1))
    : bars;

  if (targetBars.length === 0) {
    // Fallback if no bars visible or slice empty
    const lastBar = bars[bars.length - 1];
    return { 
      minPrice: lastBar.low * 0.9, 
      maxPrice: lastBar.high * 1.1, 
      minVolume: 0,
      maxVolume: lastBar.volume || 100 
    };
  }
  
  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let maxVolume = 1; // Prevent division by zero
  
  targetBars.forEach(bar => {
    minPrice = Math.min(minPrice, bar.low);
    maxPrice = Math.max(maxPrice, bar.high, bar.open, bar.close); // Check all price points
    maxVolume = Math.max(maxVolume, bar.volume || 0);
  });
  
  // Add some padding to price range
  let priceRange = maxPrice - minPrice;
  if (priceRange <= 0) priceRange = maxPrice * 0.1 || 10;
  const padding = priceRange * 0.05; // 5% padding is usually enough
  
  return {
    minPrice: minPrice - padding,
    maxPrice: maxPrice + padding,
    minVolume: 0,
    maxVolume: maxVolume * 1.1, // 10% padding for volume
  };
}

// Layout constants
const PADDING_TOP = 20;
const VOLUME_HEIGHT_RATIO = 0.2; // Volume takes bottom 20%
const PRICE_VOLUME_GAP = 20;
const BOTTOM_PADDING = 10; // Original padding

// Convert price to canvas Y coordinate
export function priceToY(price: number, height: number, viewRange: ViewRange): number {
  const chartHeight = height * (1 - VOLUME_HEIGHT_RATIO) - PADDING_TOP - PRICE_VOLUME_GAP - BOTTOM_PADDING/2;
  const priceRange = viewRange.maxPrice - viewRange.minPrice;
  
  // Invert Y (canvas 0 is top)
  const normalized = (price - viewRange.minPrice) / priceRange;
  return PADDING_TOP + chartHeight * (1 - normalized);
}

// Convert volume to canvas Y coordinate
export function volumeToY(volume: number, height: number, viewRange: ViewRange): number {
  const volumeAreaHeight = height * VOLUME_HEIGHT_RATIO - BOTTOM_PADDING;
  const volumeBottom = height - BOTTOM_PADDING;
  
  const normalized = volume / viewRange.maxVolume;
  return volumeBottom - (normalized * volumeAreaHeight);
}

// Get effective bar width and gap (auto-scaling X)
export function getLayout(width: number, barCount: number, config: Config, panOffsetX: number = 0) {
  const minBarWidth = 2; // Allow smaller width for huge datasets
  const initialStartX = 60 + panOffsetX;
  
  let validBarWidth = config.barWidth;
  let validBarGap = config.barGap;
  const startX = initialStartX;
  
  // If autoScaleX is true, we force fit
  if (config.autoScaleX) {
    const availableWidth = width - 120; // 60px padding each side
    const totalContentWidthWithoutFitting = barCount * (config.barWidth + config.barGap);
    
    // Only shrink if the content would overflow the available width
    if (totalContentWidthWithoutFitting > availableWidth && availableWidth > 0) {
      const ratio = availableWidth / totalContentWidthWithoutFitting;
      validBarWidth = Math.max(config.barWidth * ratio, minBarWidth);
      validBarGap = Math.max(config.barGap * ratio, 0.5);
    }
  }
  
  return { barWidth: validBarWidth, barGap: validBarGap, startX };
}

// Get X position for a bar at given index
function getBarX(index: number, layout: { barWidth: number, barGap: number, startX: number }): number {
  return layout.startX + index * (layout.barWidth + layout.barGap);
}

// Draw the grid background
export function drawGrid(rc: RenderContext, layout: { barWidth: number, barGap: number, startX: number }): void {
  const { ctx, width, height, config, viewRange } = rc;
  const colors = THEME_COLORS[config.theme] || THEME_COLORS.dark;
  
  // Clear canvas
  // Use clearRect to allow CSS background to show through (especially for gradient)
  ctx.clearRect(0, 0, width, height);
  
  // Optional: Fill with semi-transparent if needed, but let's stick to clear
  
  if (!config.showGrid) return;
  
  // Draw divider between price and volume
  const volumeTop = height * (1 - VOLUME_HEIGHT_RATIO) - 10;
  ctx.strokeStyle = colors.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, volumeTop);
  ctx.lineTo(width, volumeTop);
  ctx.stroke();
  
  // Grid lines
  const range = viewRange.maxPrice - viewRange.minPrice;
  const gridStep = range <= 10 ? 1 : range <= 50 ? 5 : range <= 100 ? 10 : range <= 500 ? 50 : 100;
  const startValue = Math.ceil(viewRange.minPrice / gridStep) * gridStep;
  
  ctx.strokeStyle = colors.gridLine;
  
  // Horizontal grid (Price)
  for (let price = startValue; price <= viewRange.maxPrice; price += gridStep) {
    const y = priceToY(price, height, viewRange);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    
    // Label
    if (config.showPriceAxis) {
      ctx.fillStyle = colors.gridText;
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(price.toFixed(0), width - 10, y + 3);
    }
  }
  
  // Vertical grid (Time)
  const fullBarWidth = layout.barWidth + layout.barGap;
  const stride = Math.ceil(60 / fullBarWidth); // Grid every ~60px
  
  // Find visible range to avoid looping 1000s
  // x = startX + i * fullBarWidth
  // 0 = startX + i * fullBarWidth -> i = -startX / fullBarWidth
  const startI = Math.floor(-layout.startX / fullBarWidth);
  const endI = startI + Math.ceil(width / fullBarWidth) + 1;
  const safeStartI = Math.max(0, startI);
  
  // Adjust safeStartI to align with stride
  const alignedStartI = safeStartI - (safeStartI % stride);
  
  for (let i = alignedStartI; i < endI + 10; i += stride) {
    const x = getBarX(i, layout) + layout.barWidth / 2;
    // Don't draw if far offscreen
    if (x < -50 || x > width + 50) continue;
    
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
}

// Draw a single K-bar (Price + Volume)
export function drawBar(
  rc: RenderContext,
  bar: KBar,
  index: number,
  layout: { barWidth: number, barGap: number, startX: number }
): void {
  const { ctx, height, config, selectedBarIds, selectedComponent, viewRange } = rc;
  const colors = THEME_COLORS[config.theme] || THEME_COLORS.dark;
  
  const x = getBarX(index, layout);
  
  // Culling: check visibility
  if (x > rc.width + 50 || x + layout.barWidth < -50) return;
  
  const color = getBarColor(bar, config);
  const isSelected = selectedBarIds.has(bar.id);
  
  // --- Price Chart ---
  const highY = priceToY(bar.high, height, viewRange);
  const lowY = priceToY(bar.low, height, viewRange);
  const openY = priceToY(bar.open, height, viewRange);
  const closeY = priceToY(bar.close, height, viewRange);
  
  const bodyTop = Math.min(openY, closeY);
  const bodyHeight = Math.max(Math.abs(openY - closeY), 1);
  const centerX = x + layout.barWidth / 2;
  
  // Selection highlight
  if (isSelected) {
    ctx.fillStyle = colors.selection;
    ctx.fillRect(x - (layout.barGap/2), 0, layout.barWidth + layout.barGap, height);
    
    ctx.shadowColor = colors.selectionShadow;
    ctx.shadowBlur = 8;
  } else {
    ctx.shadowBlur = 0;
  }
  
  // Wick
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, layout.barWidth * 0.1);
  ctx.beginPath();
  ctx.moveTo(centerX, highY);
  ctx.lineTo(centerX, lowY);
  ctx.stroke();
  
  // Body
  ctx.fillStyle = color;
  ctx.fillRect(x, bodyTop, layout.barWidth, bodyHeight);
  
  // --- Volume Chart ---
  const volHeight = Math.abs(volumeToY(bar.volume || 0, height, viewRange) - (height - 10));
  const volY = height - 10 - volHeight;
  
  // Volume bar (slightly transparent)
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = color;
  ctx.fillRect(x, volY, layout.barWidth, volHeight);
  ctx.globalAlpha = 1.0;
  
  // Reset shadow
  ctx.shadowBlur = 0;
  
  // Draw handles if single selected
  if (isSelected && selectedBarIds.size === 1) {
    const handleRadius = Math.max(3, Math.min(6, layout.barWidth / 3));
    
    const handles = [
      { component: 'high', y: highY },
      { component: 'close', y: closeY },
      { component: 'open', y: openY },
      { component: 'low', y: lowY },
      { component: 'volume', y: volY }, // Volume handle at top of vol bar
    ];
    
    handles.forEach(({ component, y }) => {
      const isActive = component === selectedComponent;
      
      ctx.fillStyle = isActive ? colors.handleActive : colors.handle;
      ctx.strokeStyle = config.theme === 'light' ? '#000' : '#000'; // Border
      ctx.lineWidth = 1;
      
      ctx.beginPath();
      ctx.arc(centerX, y, handleRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      
      if (isActive && layout.barWidth > 12) {
        ctx.fillStyle = colors.handleActive;
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(component.toUpperCase(), x + layout.barWidth + 4, y + 3);
      }
    });
  }
}

// Draw technical analysis drawings
export function drawDrawings(rc: RenderContext, bars: KBar[]): void {
  const { ctx, height, config, viewRange, width, panOffsetX, drawings } = rc;
  const layout = getLayout(width, bars.length, config, panOffsetX);

  drawings.forEach(drawing => {
    ctx.strokeStyle = drawing.color;
    ctx.lineWidth = drawing.lineWidth || 2;
    ctx.beginPath();

    const pts = drawing.points.map(p => ({
      x: getBarX(p.barIndex, layout) + layout.barWidth / 2,
      y: priceToY(p.price, height, viewRange)
    }));

    if (drawing.type === 'line' || drawing.type === 'trend') {
      if (pts.length >= 2) {
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
      }
    } else if (drawing.type === 'box') {
      if (pts.length >= 2) {
        const x = Math.min(pts[0].x, pts[1].x);
        const y = Math.min(pts[0].y, pts[1].y);
        const w = Math.abs(pts[1].x - pts[0].x);
        const h = Math.abs(pts[1].y - pts[0].y);
        
        ctx.strokeRect(x, y, w, h);
        
        ctx.globalAlpha = 0.1;
        ctx.fillStyle = drawing.color;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 1.0;
      }
    }
  });
}

export function render(rc: RenderContext, bars: KBar[]): void {
  // Calculate layout (auto-fit X or manual pan)
  const layout = getLayout(rc.width, bars.length, rc.config, rc.panOffsetX);
  
  drawGrid(rc, layout);
  bars.forEach((bar, index) => {
    drawBar(rc, bar, index, layout);
  });
  
  drawDrawings(rc, bars);
}

// Get bar index at X
export function getBarIndexAtX(
  x: number,
  bars: KBar[],
  config: Config,
  width: number,
  panOffsetX: number = 0
): number | null {
  const layout = getLayout(width, bars.length, config, panOffsetX);
  
  // Inverse of getBarX
  const index = Math.floor((x - layout.startX) / (layout.barWidth + layout.barGap));
  
  if (index >= 0 && index < bars.length) {
    // Check if within bar width (allow some gap leniency for easier clicking)
    const barStart = getBarX(index, layout);
    if (x >= barStart && x <= barStart + layout.barWidth + layout.barGap) {
      return index;
    }
  }
  
  return null;
}

// Get component at Y
export function getComponentAtY(
  y: number,
  bar: KBar,
  height: number,
  viewRange: ViewRange
): 'high' | 'close' | 'open' | 'low' | 'volume' | null {
  const threshold = 10;
  
  const priceComps = [
    { component: 'high' as const, y: priceToY(bar.high, height, viewRange) },
    { component: 'close' as const, y: priceToY(bar.close, height, viewRange) },
    { component: 'open' as const, y: priceToY(bar.open, height, viewRange) },
    { component: 'low' as const, y: priceToY(bar.low, height, viewRange) },
  ];
  
  for (const pos of priceComps) {
    if (Math.abs(y - pos.y) < threshold) return pos.component;
  }
  
  // Volume handle (top of volume bar)
  const volHeight = Math.abs(volumeToY(bar.volume || 0, height, viewRange) - (height - 10));
  const volY = height - 10 - volHeight;
  if (Math.abs(y - volY) < threshold) return 'volume';
  
  return null;
}

// Check drag
export function isInsideBar(
  x: number,
  y: number,
  bar: KBar,
  index: number,
  height: number,
  config: Config,
  viewRange: ViewRange,
  width: number,
  panOffsetX: number = 0
): boolean {
  // We need to check Y-bounds. X-bounds is handled by getBarIndexAtX caller
  
  const highY = priceToY(bar.high, height, viewRange);
  const lowY = priceToY(bar.low, height, viewRange);
  
  // Check price body
  if (y >= highY && y <= lowY) return true;
  
  // Check volume body
  const volHeight = Math.abs(volumeToY(bar.volume || 0, height, viewRange) - (height - 10));
  const volY = height - 10 - volHeight;
  const volBottom = height - 10;
  
  if (y >= volY && y <= volBottom) return true;
  
  return false;
}

// Helpers to get value from Y (inverse)
export function yToPrice(y: number, height: number, viewRange: ViewRange): number {
  const chartHeight = height * (1 - VOLUME_HEIGHT_RATIO) - PADDING_TOP - PRICE_VOLUME_GAP - BOTTOM_PADDING/2;
  const priceRange = viewRange.maxPrice - viewRange.minPrice;
  
  // Inverse of priceToY
  const normalized = 1 - (y - PADDING_TOP) / chartHeight;
  return viewRange.minPrice + normalized * priceRange;
}

export function yToVolume(y: number, height: number, viewRange: ViewRange): number {
  const volumeAreaHeight = height * VOLUME_HEIGHT_RATIO;
  const volumeBottom = height - 10;
  
  const normalized = (volumeBottom - y) / volumeAreaHeight;
  return Math.max(0, normalized * viewRange.maxVolume);
}
