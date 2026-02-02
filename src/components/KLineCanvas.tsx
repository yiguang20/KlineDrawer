'use client';

import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { KBar, Config, SelectedComponent, ViewRange, Drawing, DrawingPoint, DrawingType } from '@/lib/types';
import { getLayout, render, priceToY, yToPrice, calculateViewRange, getBarIndexAtX, isInsideBar, getComponentAtY } from '@/lib/renderer';
import { generateId } from '@/lib/utils';

interface KLineCanvasProps {
  bars: KBar[];
  config: Config;
  selectedBarIds: Set<string>;
  selectedComponent: SelectedComponent | null;
  onSelectBar: (id: string | null, multi?: boolean) => void;
  onSelectBarsInRange: (startId: string, endId: string) => void;
  onSelectComponent: (component: SelectedComponent | null) => void;
  onUpdateComponent: (barId: string, component: string, value: number) => void;
  onMoveSelectedBars: (deltaIndices: number, deltaPrice: number) => void;
  onFinalizeMoveSelectedBars: () => void;
  onPushUndo: () => void;
  onConfigUpdate: (config: Config) => void;
  activeTool: string | null;
  drawings: Drawing[];
  onAddDrawing: (drawing: Drawing) => void;
  onUpdateDrawing: (id: string, updates: Partial<Drawing>) => void;
  onSelectDrawing: (id: string | null) => void;
  selectedDrawingId: string | null;
}

// Distance from point to line segment
function distToSegment(p: { x: number; y: number }, v: { x: number; y: number }, w: { x: number; y: number }) {
  const l2 = Math.pow(v.x - w.x, 2) + Math.pow(v.y - w.y, 2);
  if (l2 === 0) return Math.sqrt(Math.pow(p.x - v.x, 2) + Math.pow(p.y - v.y, 2));
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.sqrt(Math.pow(p.x - (v.x + t * (w.x - v.x)), 2) + Math.pow(p.y - (v.y + t * (w.y - v.y)), 2));
}

function isPointNearDrawing(x: number, y: number, drawing: Drawing, height: number, viewRange: ViewRange, layout: any): boolean {
  const pts = drawing.points.map(p => ({
    x: layout.startX + p.barIndex * (layout.barWidth + layout.barGap) + layout.barWidth / 2,
    y: priceToY(p.price, height, viewRange)
  }));

  if (drawing.type === 'line' || drawing.type === 'trend') {
    if (pts.length < 2) return false;
    return distToSegment({ x, y }, pts[0], pts[1]) < 10;
  } else if (drawing.type === 'box') {
    if (pts.length < 2) return false;
    const minX = Math.min(pts[0].x, pts[1].x);
    const maxX = Math.max(pts[0].x, pts[1].x);
    const minY = Math.min(pts[0].y, pts[1].y);
    const maxY = Math.max(pts[0].y, pts[1].y);
    return x >= minX - 5 && x <= maxX + 5 && y >= minY - 5 && y <= maxY + 5;
  }
  return false;
}

// Get which bar indices fall within a screen X range
function getBarsInXRange(startX: number, endX: number, bars: KBar[], config: Config, width: number, panOffsetX: number): number[] {
  const indices: number[] = [];
  const layout = getLayout(width, bars.length, config, panOffsetX);
  
  const minX = Math.min(startX, endX);
  const maxX = Math.max(startX, endX);
  
  for (let i = 0; i < bars.length; i++) {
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
  activeTool,
  drawings,
  onAddDrawing,
  onUpdateDrawing,
  onSelectDrawing,
  selectedDrawingId,
}: KLineCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [panOffsetX, setPanOffsetX] = useState(0);

  // Drag state
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<'component' | 'bar' | 'marquee' | 'pan' | 'drawing' | 'moveDrawing' | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; barValues: Map<string, KBar>; panStart: number } | null>(null);
  const dragBarIdRef = useRef<string | null>(null);
  const dragComponentRef = useRef<SelectedComponent | null>(null);
  const [marquee, setMarquee] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  const [activeDrawingId, setActiveDrawingId] = useState<string | null>(null);

  // Memoize current view range based on visibility
  const viewRange = useMemo(() => {
    if (bars.length === 0) return { minPrice: 0, maxPrice: 100, minVolume: 0, maxVolume: 100 };
    
    // We need width for layout calculation
    const dpr = window.devicePixelRatio || 1;
    const width = canvasRef.current ? canvasRef.current.width / dpr : 800; // Default width if canvas not yet rendered
    const layout = getLayout(width, bars.length, config, panOffsetX);
    
    const firstVisibleIdx = Math.max(0, Math.floor((0 - layout.startX) / (layout.barWidth + layout.barGap)));
    const lastVisibleIdx = Math.min(bars.length - 1, Math.ceil((width - layout.startX) / (layout.barWidth + layout.barGap)));
    
    return calculateViewRange(bars, { start: firstVisibleIdx, end: lastVisibleIdx });
  }, [bars, config, panOffsetX]);

  // Render the canvas
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;

    render(
      { ctx, width, height, config, selectedBarIds, selectedComponent, viewRange, panOffsetX, drawings },
      bars
    );
    
    // Highlight selected drawing
    if (selectedDrawingId) {
      const drawing = drawings.find(d => d.id === selectedDrawingId);
      if (drawing) {
        const layout = getLayout(width, bars.length, config, panOffsetX);
        ctx.strokeStyle = '#409eff';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        
        drawing.points.forEach(p => {
          const px = layout.startX + p.barIndex * (layout.barWidth + layout.barGap) + layout.barWidth / 2;
          const py = priceToY(p.price, height, viewRange);
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.stroke();
        });
        ctx.setLineDash([]);
      }
    }
    
    // Render Marquee
    if (marquee) {
      ctx.strokeStyle = '#409eff';
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(
        marquee.startX, 
        marquee.startY, 
        marquee.endX - marquee.startX, 
        marquee.endY - marquee.startY
      );
      ctx.setLineDash([]);
    }
  }, [bars, config, selectedBarIds, selectedComponent, panOffsetX, marquee, viewRange, drawings, selectedDrawingId]);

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
    renderCanvas();
  }, [renderCanvas]);

  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [resizeCanvas]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Wheel handler for Zoom
  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    
    let currentBarWidth = config.barWidth;
    
    if (config.autoScaleX) {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const width = canvas.width / dpr;
        const layout = getLayout(width, bars.length, config, panOffsetX);
        currentBarWidth = layout.barWidth;
      }
    }
    
    let newBarWidth = currentBarWidth;
    let newAuto = config.autoScaleX;
    const zoomFactor = 1.1;
    
    if (e.deltaY < 0) {
      newBarWidth = Math.min(200, currentBarWidth * zoomFactor); 
      newAuto = false;
    } else {
      newBarWidth = Math.max(2, currentBarWidth / zoomFactor);
      newAuto = false;
    }
    
    if (newBarWidth !== config.barWidth || newAuto !== config.autoScaleX) {
      onConfigUpdate({ 
        ...config, 
        barWidth: newBarWidth,
        autoScaleX: newAuto,
        barGap: Math.max(1, config.barGap * (newBarWidth / (currentBarWidth || 1)))
      });
    }
  }, [config, bars.length, panOffsetX, onConfigUpdate]);
  
  // Mouse handlers
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    if (e.button === 2) { // Right-click for pan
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
    
    // Handle Drawing tool start
    if (activeTool) {
      const barIndex = getBarIndexAtX(x, bars, config, width, panOffsetX);
      const price = yToPrice(y, height, viewRange);
      
      if (barIndex !== null) {
        const newDrawingId = generateId();
        const newDrawing: Drawing = {
          id: newDrawingId,
          type: activeTool as DrawingType,
          points: [{ barIndex, price }, { barIndex, price }],
          color: '#409eff',
        };
        onAddDrawing(newDrawing);
        setActiveDrawingId(newDrawingId);
        setIsDragging(true);
        setDragMode('drawing');
        return;
      }
    }

    // Check Drawing hit (if no active tool)
    if (!activeTool) {
      const layout = getLayout(width, bars.length, config, panOffsetX);
      const hitDrawing = drawings.find(d => isPointNearDrawing(x, y, d, height, viewRange, layout));
      if (hitDrawing) {
        onSelectDrawing(hitDrawing.id);
        setIsDragging(true);
        setDragMode('moveDrawing');
        dragStartRef.current = { x, y, barValues: new Map(), panStart: 0 };
        return;
      } else {
        onSelectDrawing(null);
      }
    }

    const barIndex = getBarIndexAtX(x, bars, config, width, panOffsetX);
    
    let hitComponent: SelectedComponent | null = null;
    let hitBarId: string | null = null;
    
    if (barIndex !== null) {
      const bar = bars[barIndex];
      const component = getComponentAtY(y, bar, height, viewRange);
      
      if (component) {
        hitComponent = component;
        hitBarId = bar.id;
      } else if (isInsideBar(x, y, bar, barIndex, height, config, viewRange, width, panOffsetX)) {
        hitBarId = bar.id;
      }
    }
    
    if (hitComponent && hitBarId) {
       // Dragging a component handle
       const isCtrlPressed = e.ctrlKey || e.metaKey;
       if (!selectedBarIds.has(hitBarId)) {
         onSelectBar(hitBarId, isCtrlPressed);
       }
       onSelectComponent(hitComponent);
       setIsDragging(true);
       setDragMode('component');
       dragBarIdRef.current = hitBarId;
       dragComponentRef.current = hitComponent;
    } else if (hitBarId) { // Clicked inside bar body - start dragging bar(s)
      const isCtrlPressed = e.ctrlKey || e.metaKey;
      if (!selectedBarIds.has(hitBarId)) {
        onSelectBar(hitBarId, isCtrlPressed);
      }
      
      onPushUndo();
      
      // Store start position and initial bar values
      const barValues = new Map<string, KBar>();
      bars.forEach(b => barValues.set(b.id, { ...b }));
      dragStartRef.current = { x, y, barValues, panStart: 0 }; // panStart not used for bar drag
      
      setIsDragging(true);
      setDragMode('bar');
    } else {
      // Clicked on empty space (or bar column gap/outside body) - start Marquee
      if (!e.ctrlKey && !e.metaKey) {
        onSelectBar(null);
      }
      
      setMarquee({ startX: x, startY: y, endX: x, endY: y });
      setIsDragging(true);
      setDragMode('marquee');
      dragStartRef.current = { x, y, barValues: new Map(), panStart: 0 }; // panStart not used for marquee
    }
  }, [bars, config, selectedBarIds, viewRange, panOffsetX, onSelectBar, onSelectComponent, onPushUndo, activeTool, onAddDrawing, drawings, onSelectDrawing]);
  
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
    
    if (dragMode === 'drawing' && activeDrawingId) {
      const barIndex = getBarIndexAtX(x, bars, config, width, panOffsetX);
      const price = yToPrice(y, height, viewRange);
      if (barIndex !== null) {
        const drawing = drawings.find(d => d.id === activeDrawingId);
        if (drawing) {
          const newPoints = [...drawing.points];
          newPoints[1] = { barIndex, price };
          onUpdateDrawing(activeDrawingId, { points: newPoints });
        }
      }
      return;
    }

    if (dragMode === 'moveDrawing' && selectedDrawingId) {
      const layout = getLayout(width, bars.length, config, panOffsetX);
      const startX = dragStartRef.current!.x;
      const startY = dragStartRef.current!.y;

      const deltaX = x - startX;
      const deltaIndices = Math.round(deltaX / (layout.barWidth + layout.barGap));
      
      const startPrice = yToPrice(startY, height, viewRange);
      const currentPrice = yToPrice(y, height, viewRange);
      const deltaPrice = currentPrice - startPrice;

      if (deltaIndices !== 0 || deltaPrice !== 0) {
        const drawing = drawings.find(d => d.id === selectedDrawingId);
        if (drawing) {
           const newPoints = drawing.points.map(p => ({
             barIndex: Math.max(0, Math.min(bars.length - 1, p.barIndex + deltaIndices)),
             price: p.price + deltaPrice
           }));
           onUpdateDrawing(selectedDrawingId, { points: newPoints });
           dragStartRef.current!.x = x;
           dragStartRef.current!.y = y;
        }
      }
      return;
    }

    if (dragMode === 'pan' && dragStartRef.current) {
      const deltaX = e.clientX - dragStartRef.current.x;
      setPanOffsetX(dragStartRef.current.panStart + deltaX);
      // If panning, we might want to disable auto-fit if it was on?
      // Let's assume user wants to pan manually, so update config only if autoScaleX was true
      if (config.autoScaleX) {
          onConfigUpdate({ ...config, autoScaleX: false });
      }
      return;
    }
    
    if (dragMode === 'marquee' && dragStartRef.current) {
      setMarquee(prev => prev ? { ...prev, endX: x, endY: y } : null);
      return;
    }
    
    if (dragMode === 'component' && dragBarIdRef.current && dragComponentRef.current) {
      const price = yToPrice(y, height, viewRange);
      onUpdateComponent(dragBarIdRef.current, dragComponentRef.current, price);
      return;
    }
    
    if (dragMode === 'bar' && dragStartRef.current) {
      const deltaX = x - dragStartRef.current.x;
      const layout = getLayout(width, bars.length, config, panOffsetX);
      const deltaIndices = Math.round(deltaX / (layout.barWidth + layout.barGap));
      
      const startPrice = yToPrice(dragStartRef.current.y, height, viewRange);
      const currentPrice = yToPrice(y, height, viewRange);
      const deltaPrice = currentPrice - startPrice;
      
      if (deltaIndices !== 0 || deltaPrice !== 0) {
        onMoveSelectedBars(deltaIndices, deltaPrice);
      }
      // Update start Y to current for incremental movement
      dragStartRef.current.y = y;
      dragStartRef.current.x = x; // Also update x for incremental movement
    }
  }, [isDragging, dragMode, activeDrawingId, bars, config, panOffsetX, viewRange, drawings, onUpdateDrawing, onUpdateComponent, onMoveSelectedBars, onConfigUpdate, selectedDrawingId]);
  
  const handleMouseUp = useCallback(() => {
    if (dragMode === 'marquee' && marquee) {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const width = canvas.width / dpr;
        
        const startIdx = getBarIndexAtX(marquee.startX, bars, config, width, panOffsetX);
        const endIdx = getBarIndexAtX(marquee.endX, bars, config, width, panOffsetX);
        
        if (startIdx !== null && endIdx !== null) {
          const s = Math.min(startIdx, endIdx);
          const e = Math.max(startIdx, endIdx);
          onSelectBarsInRange(bars[s].id, bars[e].id);
        }
      }
    }
    
    if (dragMode === 'bar') {
      onFinalizeMoveSelectedBars();
    }

    setIsDragging(false);
    setDragMode(null);
    setMarquee(null);
    setActiveDrawingId(null);
  }, [dragMode, marquee, bars, config, panOffsetX, onSelectBarsInRange, onFinalizeMoveSelectedBars]);
  
  // Context menu handler to prevent default
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);
  
  // Get cursor style
  const getCursor = () => {
    if (activeTool) return 'crosshair';
    if (isDragging) {
      if (dragMode === 'component') return 'ns-resize';
      if (dragMode === 'bar' || dragMode === 'moveDrawing') return 'move';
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
      
    </div>
  );
}
