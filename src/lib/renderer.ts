import { KBar, Config, getBarColor } from './types';

export interface ViewRange {
  minPrice: number;
  maxPrice: number;
  minVolume: number;
  maxVolume: number;
}

export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  config: Config;
  selectedBarIds: Set<string>;
  selectedComponent: 'high' | 'close' | 'open' | 'low' | 'volume';
  viewRange: ViewRange;
}

// Calculate auto-scaling view range based on bar values
export function calculateViewRange(bars: KBar[]): ViewRange {
  if (bars.length === 0) {
    return { minPrice: 0, maxPrice: 100, minVolume: 0, maxVolume: 100 };
  }
  
  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let maxVolume = 0;
  
  for (const bar of bars) {
    minPrice = Math.min(minPrice, bar.low);
    maxPrice = Math.max(maxPrice, bar.high);
    maxVolume = Math.max(maxVolume, bar.volume || 0);
  }
  
  // Add padding to price range
  const range = maxPrice - minPrice;
  const paddingAmount = Math.max(range * 0.1, 5); // 10% padding
  
  // Ensure we have some range even if flat
  const effectiveMin = minPrice - paddingAmount;
  const effectiveMax = maxPrice + paddingAmount;
  
  return {
    minPrice: effectiveMin,
    maxPrice: effectiveMax,
    minVolume: 0,
    maxVolume: Math.max(maxVolume * 1.2, 100), // 20% top padding for volume
  };
}

// Layout constants
const PADDING_TOP = 20;
const VOLUME_HEIGHT_RATIO = 0.2; // Volume takes bottom 20%
const PRICE_VOLUME_GAP = 20;

// Convert price to canvas Y coordinate
export function priceToY(price: number, height: number, viewRange: ViewRange): number {
  const chartHeight = height * (1 - VOLUME_HEIGHT_RATIO) - PADDING_TOP - PRICE_VOLUME_GAP;
  const priceRange = viewRange.maxPrice - viewRange.minPrice;
  
  // Invert Y (canvas 0 is top)
  const normalized = (price - viewRange.minPrice) / priceRange;
  return PADDING_TOP + chartHeight * (1 - normalized);
}

// Convert volume to canvas Y coordinate
export function volumeToY(volume: number, height: number, viewRange: ViewRange): number {
  const volumeAreaHeight = height * VOLUME_HEIGHT_RATIO;
  const volumeBottom = height - 10; // 10px padding bottom
  
  const normalized = volume / viewRange.maxVolume;
  return volumeBottom - (normalized * volumeAreaHeight);
}

// Get effective bar width and gap (auto-scaling X)
export function getLayout(width: number, barCount: number, config: Config) {
  const minBarWidth = 4;
  const standardTotalWidth = barCount * (config.barWidth + config.barGap) + 120; // 60px padding each side
  
  let validBarWidth = config.barWidth;
  let validBarGap = config.barGap;
  const startX = 60;
  
  // If content exceeds width, scale down (zoom out)
  // Actually, user wants "automated adjust and zoom out to let more bars shown"
  // So we fit ALL bars into the screen if they don't fit
  if (standardTotalWidth > width) {
    const availableWidth = width - 120;
    const ratio = availableWidth / (barCount * (config.barWidth + config.barGap));
    
    validBarWidth = Math.max(config.barWidth * ratio, minBarWidth);
    validBarGap = Math.max(config.barGap * ratio, 1);
    
    // If we hit min width, we might still overflow, but that's standard chart behavior
    // (infinite scrolling would be another approach, but user asked for "zoom out")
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
  const chartHeight = height * (1 - VOLUME_HEIGHT_RATIO) - PADDING_TOP - PRICE_VOLUME_GAP;
  
  // Clear canvas
  ctx.fillStyle = '#1e1e2d'; // slightly lighter than before
  ctx.fillRect(0, 0, width, height);
  
  if (!config.showGrid) return;
  
  // Draw divider between price and volume
  const volumeTop = height * (1 - VOLUME_HEIGHT_RATIO) - 10;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, volumeTop);
  ctx.lineTo(width, volumeTop);
  ctx.stroke();
  
  // Grid lines
  const range = viewRange.maxPrice - viewRange.minPrice;
  const gridStep = range <= 10 ? 1 : range <= 50 ? 5 : range <= 100 ? 10 : range <= 500 ? 50 : 100;
  const startValue = Math.ceil(viewRange.minPrice / gridStep) * gridStep;
  
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  
  // Horizontal grid (Price)
  for (let price = startValue; price <= viewRange.maxPrice; price += gridStep) {
    const y = priceToY(price, height, viewRange);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    
    // Label
    if (config.showPriceAxis) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(price.toFixed(0), width - 10, y + 3);
    }
  }
  
  // Vertical grid (Time)
  // Determine stride based on bar width to avoid crowding
  const stride = Math.ceil(50 / (layout.barWidth + layout.barGap));
  
  for (let i = 0; i < 1000; i += stride) { // Arbitrary limit, loop breaks when off-screen
    const x = getBarX(i, layout) + layout.barWidth / 2;
    if (x > width) break;
    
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
  
  const x = getBarX(index, layout);
  const color = getBarColor(bar, config);
  const isSelected = selectedBarIds.has(bar.id);
  const volumeTop = height * (1 - VOLUME_HEIGHT_RATIO);
  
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
    ctx.fillStyle = 'rgba(64, 158, 255, 0.15)';
    ctx.fillRect(x - (layout.barGap/2), 0, layout.barWidth + layout.barGap, height);
    
    ctx.shadowColor = 'rgba(64, 158, 255, 0.5)';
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
      
      // Don't draw volume handle if volume component not active? 
      // Actually draw it so user knows they can click
      
      ctx.fillStyle = isActive ? '#409eff' : '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      
      ctx.beginPath();
      ctx.arc(centerX, y, handleRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      
      if (isActive && layout.barWidth > 12) {
        ctx.fillStyle = '#409eff';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(component.toUpperCase(), x + layout.barWidth + 4, y + 3);
      }
    });
  }
}

export function render(rc: RenderContext, bars: KBar[]): void {
  // Calculate layout (auto-fit X)
  const layout = getLayout(rc.width, bars.length, rc.config);
  
  drawGrid(rc, layout);
  bars.forEach((bar, index) => {
    drawBar(rc, bar, index, layout);
  });
}

// Get bar index at X
export function getBarIndexAtX(
  x: number,
  bars: KBar[],
  config: Config,
  width: number
): number | null {
  const layout = getLayout(width, bars.length, config);
  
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
  const volY = height - 10 - Math.abs(volumeToY(bar.volume || 0, height, viewRange) - (height - 10));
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
  width: number
): boolean {
  const layout = getLayout(width, 1, config); // Just need width/gap potentially? No, specific layout
  // We need the ACTUAL layout used in render
  // This is a bit inefficient re-calculating layout everywhere, but fine for now
  
  // Wait, I can't access bars.length here easily to get global layout.
  // I need to change signature or pass layout.
  // For now let's assume standard layout if we can't get global context, 
  // BUT the mouse event handler in KLineCanvas DOES have access to bars.length.
  
  // Let's rely on getBarIndexAtX to find the bar, and this function just checks Y
  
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
  const chartHeight = height * (1 - VOLUME_HEIGHT_RATIO) - PADDING_TOP - PRICE_VOLUME_GAP;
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
