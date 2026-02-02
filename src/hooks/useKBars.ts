'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { KBar, Config, SelectedComponent } from '@/lib/types';
import { generateId } from '@/lib/utils';
import { DEFAULT_CONFIG, createBarFromTemplate } from '@/lib/templates';

const STORAGE_KEY = 'kline-drawer-config';
const BARS_STORAGE_KEY = 'kline-drawer-bars';

export function useKBars() {
  const [bars, setBars] = useState<KBar[]>([]);
  const [selectedBarIds, setSelectedBarIds] = useState<Set<string>>(new Set());
  const [selectedComponent, setSelectedComponent] = useState<SelectedComponent>('close');
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  
  // Internal clipboard for copy/paste
  const clipboardRef = useRef<KBar[]>([]);
  
  const undoStackRef = useRef<KBar[][]>([]);
  const redoStackRef = useRef<KBar[][]>([]);
  
  // Load config and bars from localStorage
  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem(STORAGE_KEY);
      if (savedConfig) {
        const parsed = JSON.parse(savedConfig);
        setConfig({ ...DEFAULT_CONFIG, ...parsed });
      }
      
      const savedBars = localStorage.getItem(BARS_STORAGE_KEY);
      if (savedBars) {
        setBars(JSON.parse(savedBars));
      }
    } catch (e) {
      console.error('Failed to load from localStorage', e);
    }
  }, []);
  
  // Save config to localStorage
  const saveConfig = useCallback((newConfig: Config) => {
    setConfig(newConfig);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {
      console.error('Failed to save config', e);
    }
  }, []);
  
  // Save bars to localStorage
  const saveBars = useCallback((newBars: KBar[]) => {
    try {
      localStorage.setItem(BARS_STORAGE_KEY, JSON.stringify(newBars));
    } catch (e) {
      console.error('Failed to save bars', e);
    }
  }, []);
  
  // Push current state to undo stack
  const pushUndo = useCallback(() => {
    undoStackRef.current.push([...bars]);
    redoStackRef.current = [];
    if (undoStackRef.current.length > 50) {
      undoStackRef.current.shift();
    }
  }, [bars]);
  
  // Add a new bar from template
  const addBar = useCallback((templateKey: string) => {
    const template = config.templates.find(t => t.key === templateKey);
    if (!template) return;
    
    pushUndo();
    
    // Get base open from previous bar's close, or start at 50
    const lastBar = bars[bars.length - 1];
    const baseOpen = lastBar ? lastBar.close : 50;
    
    const barData = createBarFromTemplate(template, baseOpen, bars.length);
    const newBar: KBar = {
      id: generateId(),
      ...barData,
    };
    
    const newBars = [...bars, newBar];
    setBars(newBars);
    setSelectedBarIds(new Set([newBar.id]));
    setSelectedComponent('close');
    saveBars(newBars);
  }, [bars, config.templates, pushUndo, saveBars]);
  
  // Select a bar (with Ctrl/Shift for multi-select)
  const selectBar = useCallback((barId: string | null, addToSelection: boolean = false) => {
    if (barId === null) {
      setSelectedBarIds(new Set());
      return;
    }
    
    if (addToSelection) {
      // Toggle selection
      setSelectedBarIds(prev => {
        const newSet = new Set(prev);
        if (newSet.has(barId)) {
          newSet.delete(barId);
        } else {
          newSet.add(barId);
        }
        return newSet;
      });
    } else {
      setSelectedBarIds(new Set([barId]));
      setSelectedComponent('close');
    }
  }, []);
  
  // Select multiple bars by range
  const selectBarsInRange = useCallback((startId: string, endId: string) => {
    const startIdx = bars.findIndex(b => b.id === startId);
    const endIdx = bars.findIndex(b => b.id === endId);
    if (startIdx === -1 || endIdx === -1) return;
    
    const minIdx = Math.min(startIdx, endIdx);
    const maxIdx = Math.max(startIdx, endIdx);
    const ids = bars.slice(minIdx, maxIdx + 1).map(b => b.id);
    setSelectedBarIds(new Set(ids));
  }, [bars]);
  
  // Cycle selected component
  const cycleComponent = useCallback((direction: 'next' | 'prev') => {
    const order: SelectedComponent[] = ['high', 'close', 'low', 'open', 'volume'];
    const currentIndex = order.indexOf(selectedComponent);
    let newIndex: number;
    
    if (direction === 'next') {
      newIndex = (currentIndex + 1) % order.length;
    } else {
      newIndex = (currentIndex - 1 + order.length) % order.length;
    }
    
    setSelectedComponent(order[newIndex]);
  }, [selectedComponent]);
  
  // Adjust selected component value (for all selected bars)
  const adjustComponent = useCallback((delta: number) => {
    if (selectedBarIds.size === 0) return;
    
    pushUndo();
    
    const newBars = bars.map(bar => {
      if (!selectedBarIds.has(bar.id)) return bar;
      
      const newValue = bar[selectedComponent] + delta;
      
      // Volume cannot be negative
      if (selectedComponent === 'volume' && newValue < 0) return { ...bar, [selectedComponent]: 0 };
      
      return { ...bar, [selectedComponent]: newValue };
    });
    
    setBars(newBars);
    saveBars(newBars);
  }, [selectedBarIds, selectedComponent, bars, pushUndo, saveBars]);
  
  // Set absolute value for a component on all selected bars
  const setComponentValue = useCallback((component: SelectedComponent, value: number) => {
    if (selectedBarIds.size === 0) return;
    pushUndo();

    const newBars = bars.map(bar => {
      if (!selectedBarIds.has(bar.id)) return bar;
      return { ...bar, [component]: value };
    });

    setBars(newBars);
    saveBars(newBars);
  }, [selectedBarIds, bars, pushUndo, saveBars]);
  
  // Move selected bars up/down (all selected bars)
  const moveBar = useCallback((delta: number) => {
    if (selectedBarIds.size === 0) return;
    
    pushUndo();
    
    const newBars = bars.map(bar => {
      if (!selectedBarIds.has(bar.id)) return bar;
      
      // Don't modify volume when moving bar price
      return {
        ...bar,
        open: bar.open + delta,
        close: bar.close + delta,
        high: bar.high + delta,
        low: bar.low + delta,
      };
    });
    
    setBars(newBars);
    saveBars(newBars);
  }, [selectedBarIds, bars, pushUndo, saveBars]);
  
  // Move selected bars by a specific amount (for mouse dragging)
  const moveSelectedBars = useCallback((deltaY: number) => {
    if (selectedBarIds.size === 0) return;
    
    const newBars = bars.map(bar => {
      if (!selectedBarIds.has(bar.id)) return bar;
      
      return {
        ...bar,
        open: bar.open + deltaY,
        close: bar.close + deltaY,
        high: bar.high + deltaY,
        low: bar.low + deltaY,
      };
    });
    
    setBars(newBars);
  }, [selectedBarIds, bars]);
  
  // Finalize bar move (save and push undo)
  const finalizeMoveSelectedBars = useCallback(() => {
    saveBars(bars);
  }, [bars, saveBars]);
  
  // Update a specific bar's component
  const updateBarComponent = useCallback((barId: string, component: SelectedComponent, value: number) => {
    pushUndo();
    
    const newBars = bars.map(bar => {
      if (bar.id !== barId) return bar;
      return { ...bar, [component]: value };
    });
    
    setBars(newBars);
    saveBars(newBars);
  }, [bars, pushUndo, saveBars]);
  
  // Delete selected bars
  const deleteSelectedBar = useCallback(() => {
    if (selectedBarIds.size === 0) return;
    
    pushUndo();
    
    const newBars = bars.filter(bar => !selectedBarIds.has(bar.id));
    setBars(newBars);
    setSelectedBarIds(new Set());
    saveBars(newBars);
  }, [selectedBarIds, bars, pushUndo, saveBars]);
  
  // Clear all bars
  const clearAll = useCallback(() => {
    pushUndo();
    setBars([]);
    setSelectedBarIds(new Set());
    saveBars([]);
  }, [pushUndo, saveBars]);
  
  // Copy selected bars
  const copySelectedBars = useCallback(() => {
    const selected = bars.filter(b => selectedBarIds.has(b.id));
    if (selected.length > 0) {
      clipboardRef.current = selected.map(b => ({ ...b })); // Deep copy
    }
  }, [bars, selectedBarIds]);
  
  // Helper for Set creation
  const newSet = (items: string[]) => new Set(items);
  
  // Paste bars (append to end)
  const pasteBars = useCallback(() => {
    const clipboard = clipboardRef.current;
    if (clipboard.length === 0) return;
    
    pushUndo(); 
    
    const lastBar = bars[bars.length - 1];
    let startOpen = lastBar ? lastBar.close : 50;
    
    const firstCopied = clipboard[0];
    const openDiff = startOpen - firstCopied.open;
    
    const newBars: KBar[] = clipboard.map(clipBar => {
      return {
        ...clipBar,
        id: generateId(),
        open: clipBar.open + openDiff,
        close: clipBar.close + openDiff,
        high: clipBar.high + openDiff,
        low: clipBar.low + openDiff,
        // volume stays same
      };
    });
    
    const updatedBars = [...bars, ...newBars];
    setBars(updatedBars);
    
    const newIds = newSet(newBars.map(b => b.id));
    setSelectedBarIds(newIds);
    
    saveBars(updatedBars);
  }, [bars, pushUndo, saveBars]); // newSet depends on closure but definition is static enough

  // Smart Copy (0): Copy current bar to its right (replace if exists, append if not)
  const smartCopyRight = useCallback(() => {
    const selectedIndices = bars
      .map((b, i) => selectedBarIds.has(b.id) ? i : -1)
      .filter(i => i !== -1)
      .sort((a, b) => a - b);
      
    if (selectedIndices.length === 0) return;
    
    const sourceIndex = selectedIndices[selectedIndices.length - 1];
    const sourceBar = bars[sourceIndex];
    const targetIndex = sourceIndex + 1;
    
    pushUndo();
    
    // Calculate new bar shape relative to New Open (which is Source Close)
    // We preserve the exact shape (body, wicks) but shift it to start at previous close.
    const newOpen = sourceBar.close;
    const diffClose = sourceBar.close - sourceBar.open;
    const diffHigh = sourceBar.high - sourceBar.open;
    const diffLow = sourceBar.low - sourceBar.open;
    
    const newBarData: KBar = {
      ...sourceBar,
      id: generateId(),
      open: newOpen,
      close: newOpen + diffClose,
      high: newOpen + diffHigh,
      low: newOpen + diffLow,
    };
    
    const newBars = [...bars];
    
    if (targetIndex < newBars.length) {
      // Overwrite target
      newBars[targetIndex] = {
        ...newBarData,
        id: newBars[targetIndex].id, // Keep existing ID
      };
    } else {
      // Append
      newBars.push(newBarData);
    }
    
    setBars(newBars);
    
    const targetId = targetIndex < newBars.length ? newBars[targetIndex].id : newBarData.id;
    setSelectedBarIds(new Set([targetId]));
    
    saveBars(newBars);
  }, [bars, selectedBarIds, pushUndo, saveBars]);

  // Smart Copy Volume (Shift+0): Copy volume to right
  const smartCopyVolumeRight = useCallback(() => {
    const selectedIndices = bars
      .map((b, i) => selectedBarIds.has(b.id) ? i : -1)
      .filter(i => i !== -1)
      .sort((a, b) => a - b);
      
    if (selectedIndices.length === 0) return;
    
    const sourceIndex = selectedIndices[selectedIndices.length - 1];
    const sourceBar = bars[sourceIndex];
    const targetIndex = sourceIndex + 1;
    
    pushUndo();
    
    const newBars = [...bars];
    
    if (targetIndex < newBars.length) {
      newBars[targetIndex] = {
        ...newBars[targetIndex],
        volume: sourceBar.volume
      };
    } else {
      const newBarData: KBar = {
        ...sourceBar,
        id: generateId(),
      };
      newBars.push(newBarData);
    }
    
    setBars(newBars);
    
    const targetId = targetIndex < newBars.length ? newBars[targetIndex].id : newBars[newBars.length-1].id;
    setSelectedBarIds(new Set([targetId]));
    
    saveBars(newBars);
  }, [bars, selectedBarIds, pushUndo, saveBars]);
  
  // Adjust selected volume specifically
  const adjustSelectedVolume = useCallback((delta: number) => {
    if (selectedBarIds.size === 0) return;
    pushUndo();
    
    const newBars = bars.map(bar => {
      if (!selectedBarIds.has(bar.id)) return bar;
      const newVol = Math.max(0, (bar.volume || 0) + delta);
      return { ...bar, volume: newVol };
    });
    
    setBars(newBars);
    saveBars(newBars);
  }, [bars, selectedBarIds, pushUndo, saveBars]);

  // Add a "Limit" bar (10% movement, 2 volume)
  const addLimitBar = useCallback((type: 'up' | 'down') => {
    pushUndo();
    
    const lastBar = bars[bars.length - 1];
    const baseOpen = lastBar ? lastBar.close : 50;
    
    const targetPrice = type === 'up' ? baseOpen * 1.1 : baseOpen * 0.9;
    
    // Use a tiny epsilon for color logic (isBullish)
    // Up: close = target + eps, Down: close = target - eps
    const eps = 0.00001;
    const newBar: KBar = {
      id: generateId(),
      open: targetPrice,
      close: type === 'up' ? targetPrice + eps : targetPrice - eps,
      high: type === 'up' ? targetPrice + eps : targetPrice,
      low: type === 'up' ? targetPrice : targetPrice - eps,
      volume: 2, // Very low volume (1 or 2)
    };
    
    const newBars = [...bars, newBar];
    setBars(newBars);
    setSelectedBarIds(new Set([newBar.id]));
    setSelectedComponent('close');
    saveBars(newBars);
  }, [bars, pushUndo, saveBars]);

  // Undo
  const undo = useCallback(() => {
    if (undoStackRef.current.length === 0) return;
    
    redoStackRef.current.push([...bars]);
    const previousState = undoStackRef.current.pop()!;
    setBars(previousState);
    saveBars(previousState);
  }, [bars, saveBars]);
  
  // Redo
  const redo = useCallback(() => {
    if (redoStackRef.current.length === 0) return;
    
    undoStackRef.current.push([...bars]);
    const nextState = redoStackRef.current.pop()!;
    setBars(nextState);
    saveBars(nextState);
  }, [bars, saveBars]);
  
  // Select all bars
  const selectAll = useCallback(() => {
    setSelectedBarIds(new Set(bars.map(b => b.id)));
  }, [bars]);
  
  // Get first selected bar (for single selection compatibility)
  const selectedBarId = selectedBarIds.size > 0 ? Array.from(selectedBarIds)[0] : null;
  
  return {
    bars,
    selectedBarIds,
    selectedBarId, // For backward compatibility
    selectedComponent,
    config,
    addBar,
    selectBar,
    selectBarsInRange,
    selectAll,
    setSelectedComponent,
    cycleComponent,
    adjustComponent,
    moveBar,
    moveSelectedBars,
    finalizeMoveSelectedBars,
    updateBarComponent,
    deleteSelectedBar,
    clearAll,
    undo,
    redo,
    saveConfig,
    pushUndo,
    canUndo: undoStackRef.current.length > 0,
    canRedo: redoStackRef.current.length > 0,
    copySelectedBars,
    pasteBars,
    setComponentValue,
    smartCopyRight,
    smartCopyVolumeRight,
    adjustSelectedVolume,
    addLimitBar,
  };
}
