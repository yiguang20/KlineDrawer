'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { KBar, Config, SelectedComponent } from '@/lib/types';
import { 
  render, 
  getBarIndexAtX, 
  getComponentAtY, 
  yToPrice, 
  yToVolume, 
  calculateViewRange, 
  isInsideBar, 
  getLayout 
} from '@/lib/renderer';

interface KLineCanvasProps {
  bars: KBar[];
  config: Config;
  selectedBarIds: Set<string>;
  selectedComponent: SelectedComponent;
  onSelectBar: (barId: string | null, addToSelection?: boolean) => void;
  onSelectBarsInRange: (startIndex: number, endIndex: number) => void;
  onSelectComponent: (component: SelectedComponent) => void;
  onUpdateComponent: (barId: string, component: SelectedComponent, value: number) => void;
  onMoveSelectedBars: (deltaY: number) => void;
  onFinalizeMoveSelectedBars: () => void;
  onPushUndo: () => void;
  onConfigUpdate: (newConfig: Config) => void;
}

// Get which bar indices fall within a screen X range
function getBarsInXRange(startX: number, endX: number, barCount: number, config: Config, width: number, panOffsetX: number): number[] {
  const indices: number[] = [];
  const layout = getLayout(width, barCount, config, panOffsetX);
  
  const minX = Math.min(startX, endX);
  const maxX = Math.max(startX, endX);
  
  for (let i = 0; i < barCount; i++) {
    const barX = layout.startX + i * (layout.barWidth + layout.barGap);
    const barRight = barX + layout.barWidth;
    
    // Check if bar overlaps with selection rectangle
    if (barRight >= minX && barX <= maxX) {
      indices.push(i);
    }
  }
  
  return indices;
}

export default function KLineCanvas({
  bars,
  config,
  selectedBarIds,
  selectedComponent,
  onSelectBar,
  onSelectBarsInRange,
  onSelectComponent,
  onUpdateComponent,
  onMoveSelectedBars,
  onFinalizeMoveSelectedBars,
  onPushUndo,
  onConfigUpdate,
}: KLineCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Drag state
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<'component' | 'bar' | 'marquee' | 'pan' | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; barValues: Map<string, KBar>; panStart: number } | null>(null);
  const dragBarIdRef = useRef<string | null>(null);
  const dragComponentRef = useRef<SelectedComponent | null>(null);
  
  // Pan state
  const [panOffsetX, setPanOffsetX] = useState(0);
  
  // Marquee selection state
  const [marquee, setMarquee] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  
  // View range for auto-scaling
  const viewRange = calculateViewRange(bars);
  
  // Resize canvas to fit container
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    
    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
    }
  }, []);
  
  // Render the canvas (including marquee)
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    
    render(
      { ctx, width, height, config, selectedBarIds, selectedComponent, viewRange, panOffsetX },
      bars
    );
    
    // Draw marquee selection rectangle
    if (marquee) {
      const x = Math.min(marquee.startX, marquee.endX);
      const y = Math.min(marquee.startY, marquee.endY);
      const w = Math.abs(marquee.endX - marquee.startX);
      const h = Math.abs(marquee.endY - marquee.startY);
      
      const themeColor = config.theme === 'light' ? 'rgba(64, 158, 255, 0.4)' : 'rgba(64, 158, 255, 0.6)';
      const fillColor = config.theme === 'light' ? 'rgba(64, 158, 255, 0.1)' : 'rgba(64, 158, 255, 0.15)';
      
      ctx.fillStyle = fillColor;
      ctx.fillRect(x, y, w, h);
      
      ctx.strokeStyle = themeColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
    }
  }, [bars, config, selectedBarIds, selectedComponent, viewRange, marquee, panOffsetX]);
  
  // Handle resize
  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [resizeCanvas]);
  
  // Render on state change
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);
  
  // Wheel handler for Zoom
  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    
    // Zoom logic
    // DeltaY negative = zoom in (scroll up)
    // DeltaY positive = zoom out (scroll down)
    
    // Changing bar width
    // Disable autoScaleX if manual zoom happens
    let newBarWidth = config.barWidth;
    let newAuto = config.autoScaleX;
    
    if (e.deltaY < 0) {
      newBarWidth = Math.min(200, config.barWidth * 1.1); // Max width 200
      newAuto = false;
    } else {
      newBarWidth = Math.max(2, config.barWidth * 0.9); // Min width 2
      newAuto = false;
    }
    
    // Also adjust pan to keep center? (Optional polish, skipping for now)
    
    if (newBarWidth !== config.barWidth || newAuto !== config.autoScaleX) {
      onConfigUpdate({ 
        ...config, 
        barWidth: newBarWidth,
        autoScaleX: newAuto,
        barGap: config.barGap * (newBarWidth / config.barWidth) // Scale gap proportionally
      });
    }
  }, [config, onConfigUpdate]);
  
  // Mouse handlers
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Check for Right Click for Panning
    if (e.button === 2) {
      e.preventDefault();
      setIsDragging(true);
      setDragMode('pan');
      dragStartRef.current = { x: e.clientX, y: e.clientY, barValues: new Map(), panStart: panOffsetX };
      return;
    }
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dpr = window.devicePixelRatio || 1;
    const height = canvas.height / dpr;
    const width = canvas.width / dpr;
    
    const barIndex = getBarIndexAtX(x, bars, config, width, panOffsetX);
    
    if (barIndex !== null) {
      const bar = bars[barIndex];
      const component = getComponentAtY(y, bar, height, viewRange);
      const isCtrlPressed = e.ctrlKey || e.metaKey;
      
      if (component) {
        // Dragging a component handle
        if (!selectedBarIds.has(bar.id)) {
          onSelectBar(bar.id, isCtrlPressed);
        }
        onSelectComponent(component);
        setIsDragging(true);
        setDragMode('component');
        dragBarIdRef.current = bar.id;
        dragComponentRef.current = component;
      } else if (isInsideBar(x, y, bar, barIndex, height, config, viewRange, width, panOffsetX)) {
        // Clicked inside bar body - start dragging bar(s)
        if (!selectedBarIds.has(bar.id)) {
          onSelectBar(bar.id, isCtrlPressed);
        }
        
        // Save initial state for undo
        onPushUndo();
        
        // Store start position and initial bar values
        const barValues = new Map<string, KBar>();
        bars.forEach(b => barValues.set(b.id, { ...b }));
        dragStartRef.current = { x, y, barValues, panStart: 0 };
        
        setIsDragging(true);
        setDragMode('bar');
      } else {
        // Clicked near bar but not on body or handle
        onSelectBar(bar.id, isCtrlPressed);
      }
    } else {
      // Clicked on empty space - start marquee selection
      if (!e.ctrlKey && !e.metaKey) {
        onSelectBar(null);
      }
      
      // Start marquee
      setMarquee({ startX: x, startY: y, endX: x, endY: y });
      setIsDragging(true);
      setDragMode('marquee');
      dragStartRef.current = { x, y, barValues: new Map(), panStart: 0 };
    }
  }, [bars, config, selectedBarIds, viewRange, panOffsetX, onSelectBar, onSelectComponent, onPushUndo]);
  
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dpr = window.devicePixelRatio || 1;
    const height = canvas.height / dpr;
    const width = canvas.width / dpr;
    
    if (dragMode === 'pan' && dragStartRef.current) {
        // Panning logic
        const deltaX = e.clientX - dragStartRef.current.x;
        setPanOffsetX(dragStartRef.current.panStart + deltaX);
        
        // If panning, we might want to disable auto-fit if it was on?
        // Let's assume user wants to pan manually, so update config only if autoScaleX was true
        if (config.autoScaleX) {
            onConfigUpdate({ ...config, autoScaleX: false });
        }
    } else if (dragMode === 'component' && dragBarIdRef.current && dragComponentRef.current) {
      let value: number;
      
      if (dragComponentRef.current === 'volume') {
        value = yToVolume(y, height, viewRange);
      } else {
        value = yToPrice(y, height, viewRange);
      }
      
      onUpdateComponent(dragBarIdRef.current, dragComponentRef.current, value);
    } else if (dragMode === 'bar' && dragStartRef.current) {
      const startY = dragStartRef.current.y;
      
      const startValue = yToPrice(startY, height, viewRange);
      const currentValue = yToPrice(y, height, viewRange);
      const deltaValue = currentValue - startValue;
      
      onMoveSelectedBars(deltaValue);
      
      // Update start Y to current for incremental movement
      dragStartRef.current.y = y;
    } else if (dragMode === 'marquee' && dragStartRef.current) {
      setMarquee({
        startX: dragStartRef.current.x,
        startY: dragStartRef.current.y,
        endX: x,
        endY: y,
      });
    }
  }, [isDragging, dragMode, viewRange, panOffsetX, config, onUpdateComponent, onMoveSelectedBars, onConfigUpdate]);
  
  const handleMouseUp = useCallback(() => {
    if (isDragging && dragMode === 'bar') {
      onFinalizeMoveSelectedBars();
    } else if (isDragging && dragMode === 'marquee' && marquee) {
      // Select all bars within the marquee
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const width = canvas.width / dpr;
        const indices = getBarsInXRange(marquee.startX, marquee.endX, bars.length, config, width, panOffsetX);
        
        if (indices.length > 0) {
          onSelectBarsInRange(indices[0], indices[indices.length - 1]);
        }
      }
      
      setMarquee(null);
    }
    
    setIsDragging(false);
    setDragMode(null);
    dragBarIdRef.current = null;
    dragComponentRef.current = null;
    dragStartRef.current = null;
  }, [isDragging, dragMode, marquee, bars.length, config, panOffsetX, onFinalizeMoveSelectedBars, onSelectBarsInRange]);
  
  // Context menu handler to prevent default
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);
  
  // Get cursor style
  const getCursor = () => {
    if (isDragging) {
      if (dragMode === 'component') return 'ns-resize';
      if (dragMode === 'bar') return 'move';
      if (dragMode === 'marquee') return 'crosshair';
      if (dragMode === 'pan') return 'grabbing';
    }
    return 'default';
  };
  
  return (
    <div ref={containerRef} className="canvas-container">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onContextMenu={handleContextMenu}
        onWheel={handleWheel}
        style={{ cursor: getCursor() }}
      />
      
      {/* Status bar */}
      <div className="status-bar">
        <div className="status-item">
          <span className="status-dot bullish"></span>
          <span>Up: {config.redMeansIncrease ? 'Red' : 'Green'}</span>
        </div>
        <div className="status-item">
          <span className="status-dot bearish"></span>
          <span>Down: {config.redMeansIncrease ? 'Green' : 'Red'}</span>
        </div>
        <div className="status-item">
          Bars: {bars.length}
        </div>
        {selectedBarIds.size > 0 && (
          <div className="status-item">
            Selected: {selectedBarIds.size}
          </div>
        )}
        <div className="status-item">
          Price: {viewRange.minPrice.toFixed(0)} - {viewRange.maxPrice.toFixed(0)}
        </div>
        <div className="status-item" style={{ marginLeft: 'auto' }}>
          Right-Drag Pan | Scroll Zoom | Shift+1-9 Vol
        </div>
      </div>
    </div>
  );
}
