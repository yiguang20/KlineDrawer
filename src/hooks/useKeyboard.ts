'use client';

import { useEffect, useCallback } from 'react';

interface KeyboardHandlers {
  onNumberKey: (key: string) => void;
  onVolumeKey?: (level: number) => void;
  onArrowUp: () => void;
  onArrowDown: () => void;
  onArrowLeft: () => void;
  onArrowRight: () => void;
  onPageUp: () => void;
  onPageDown: () => void;
  onDelete: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onEscape: () => void;
  onHelp: () => void;
  onSelectAll?: () => void;
  onCopy?: () => void;
  onPaste?: () => void;
  onBracketLeft?: () => void;
  onBracketRight?: () => void;
  onLimitUp?: () => void;
  onLimitDown?: () => void;
}

export function useKeyboard(handlers: KeyboardHandlers) {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Ignore if typing in an input
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }
    
    const isCtrl = e.ctrlKey || e.metaKey;
    const isShift = e.shiftKey;
    const isAlt = e.altKey;
    
    // Number keys 0-9 (using code to handle Shift state correctly)
    if (e.code >= 'Digit0' && e.code <= 'Digit9') {
      if (!isCtrl && !isAlt) {
        const num = parseInt(e.code.replace('Digit', ''));
        if (isShift) {
          // Shift + 0-9 for Volume
          e.preventDefault();
          handlers.onVolumeKey?.(num);
          return;
        } else {
          // 0-9 for Templates commonly, but user asked for 0=SmartCopy
          e.preventDefault();
          handlers.onNumberKey(num.toString());
          return;
        }
      }
    }

    // Limit Up/Down
    if (e.key === '=') {
      e.preventDefault();
      handlers.onLimitUp?.();
      return;
    }
    if (e.key === '-') {
      e.preventDefault();
      handlers.onLimitDown?.();
      return;
    }
    
    // Brackets [ ]
    if (e.key === '[') {
      e.preventDefault();
      handlers.onBracketLeft?.();
      return;
    }
    if (e.key === ']') {
      e.preventDefault();
      handlers.onBracketRight?.();
      return;
    }
    
    // Arrow keys
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handlers.onArrowUp();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      handlers.onArrowDown();
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlers.onArrowLeft();
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handlers.onArrowRight();
      return;
    }
    
    // Page Up/Down
    if (e.key === 'PageUp') {
      e.preventDefault();
      handlers.onPageUp();
      return;
    }
    if (e.key === 'PageDown') {
      e.preventDefault();
      handlers.onPageDown();
      return;
    }
    
    // Delete/Backspace
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      handlers.onDelete();
      return;
    }
    
    // Copy: Ctrl+C
    if (isCtrl && e.key === 'c') {
      e.preventDefault();
      handlers.onCopy?.();
      return;
    }
    
    // Paste: Ctrl+V
    if (isCtrl && e.key === 'v') {
      e.preventDefault();
      handlers.onPaste?.();
      return;
    }
    
    // Select All: Ctrl+A
    if (isCtrl && e.key === 'a') {
      e.preventDefault();
      handlers.onSelectAll?.();
      return;
    }
    
    // Undo: Ctrl+Z
    if (isCtrl && e.key === 'z' && !isShift) {
      e.preventDefault();
      handlers.onUndo();
      return;
    }
    
    // Redo: Ctrl+Shift+Z or Ctrl+Y
    if (isCtrl && (e.key === 'y' || (e.key === 'z' && isShift))) {
      e.preventDefault();
      handlers.onRedo();
      return;
    }
    
    // Escape
    if (e.key === 'Escape') {
      e.preventDefault();
      handlers.onEscape();
      return;
    }
    
    // Help: ?
    if (e.key === '?' || (isShift && e.key === '/')) {
      e.preventDefault();
      handlers.onHelp();
      return;
    }
  }, [handlers]);
  
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyDown]);
}
