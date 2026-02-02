import { useState, useCallback } from 'react';
import { Drawing, DrawingPoint, DrawingType } from '@/lib/types';
import { generateId } from '@/lib/utils';

export function useDrawings() {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  
  const addDrawing = useCallback((drawing: Drawing) => {
    setDrawings(prev => [...prev, drawing]);
    setSelectedDrawingId(drawing.id);
  }, []);

  const updateDrawing = useCallback((id: string, updates: Partial<Drawing>) => {
    setDrawings(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));
  }, []);

  const deleteDrawing = useCallback((id: string) => {
    setDrawings(prev => prev.filter(d => d.id !== id));
    if (selectedDrawingId === id) setSelectedDrawingId(null);
  }, [selectedDrawingId]);

  const clearDrawings = useCallback(() => {
    setDrawings([]);
    setSelectedDrawingId(null);
  }, []);

  const selectDrawing = useCallback((id: string | null) => {
    setSelectedDrawingId(id);
  }, []);

  return {
    drawings,
    selectedDrawingId,
    setDrawings,
    addDrawing,
    updateDrawing,
    deleteDrawing,
    clearDrawings,
    selectDrawing,
  };
}
