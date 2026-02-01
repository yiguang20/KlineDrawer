'use client';

import { useState, useRef, useEffect } from 'react';
import { KBar, SelectedComponent } from '@/lib/types';

interface BarEditorProps {
  bar: KBar | null;
  selectedCount: number;
  selectedComponent: SelectedComponent;
  onSelectComponent: (component: SelectedComponent) => void;
  onAdjust: (delta: number) => void;
  onMove: (delta: number) => void;
  onClose: () => void;
}

export default function BarEditor({
  bar,
  selectedCount,
  selectedComponent,
  onSelectComponent,
  onAdjust,
  onMove,
  onClose,
}: BarEditorProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [position, setPosition] = useState({ x: 20, y: 20 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const editorRef = useRef<HTMLDivElement>(null);
  
  // Load saved position
  useEffect(() => {
    try {
      const saved = localStorage.getItem('kline-editor-position');
      if (saved) {
        setPosition(JSON.parse(saved));
      }
      const visible = localStorage.getItem('kline-editor-visible');
      if (visible !== null) {
        setIsVisible(visible === 'true');
      }
    } catch (e) {
      console.error('Failed to load editor position', e);
    }
  }, []);
  
  // Save position and visibility
  const saveState = (pos: { x: number; y: number }, visible: boolean) => {
    try {
      localStorage.setItem('kline-editor-position', JSON.stringify(pos));
      localStorage.setItem('kline-editor-visible', String(visible));
    } catch (e) {
      console.error('Failed to save editor state', e);
    }
  };
  
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.editor-controls')) return;
    
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
  };
  
  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    
    const newX = Math.max(0, e.clientX - dragStartRef.current.x);
    const newY = Math.max(0, e.clientY - dragStartRef.current.y);
    
    setPosition({ x: newX, y: newY });
  };
  
  const handleMouseUp = () => {
    if (isDragging) {
      setIsDragging(false);
      saveState(position, isVisible);
    }
  };
  
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, position]);
  
  const handleClose = () => {
    setIsVisible(false);
    saveState(position, false);
    onClose();
  };
  
  const handleReopen = () => {
    setIsVisible(true);
    saveState(position, true);
  };
  
  // Minimized button when closed
  if (!isVisible) {
    return (
      <button
        className="toolbar-button"
        onClick={handleReopen}
        style={{
          position: 'absolute',
          right: 20,
          top: 20,
          zIndex: 10,
        }}
      >
        📝 Editor
      </button>
    );
  }
  
  const components: { key: SelectedComponent; label: string; color: string }[] = [
    { key: 'high', label: 'High', color: '#ffc107' },
    { key: 'close', label: 'Close', color: '#667eea' },
    { key: 'open', label: 'Open', color: '#667eea' },
    { key: 'low', label: 'Low', color: '#ff6b6b' },
    { key: 'volume', label: 'Volume', color: '#a0a0a0' },
  ];
  
  return (
    <div
      ref={editorRef}
      className="bar-editor"
      style={{
        right: 'auto',
        top: 'auto',
        left: position.x,
        transform: `translateY(${position.y}px)`,
        cursor: isDragging ? 'grabbing' : 'grab',
        userSelect: 'none',
      }}
      onMouseDown={handleMouseDown}
    >
      {/* Header with close button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
        }}
      >
        <div className="bar-editor-title" style={{ marginBottom: 0 }}>
          📝 Bar Editor
        </div>
        <button
          onClick={handleClose}
          style={{
            background: 'rgba(255, 255, 255, 0.1)',
            border: 'none',
            borderRadius: 4,
            width: 24,
            height: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: 'rgba(255, 255, 255, 0.6)',
            fontSize: 14,
          }}
          title="Close editor (drag to move)"
        >
          ✕
        </button>
      </div>
      
      <div className="editor-controls">
        {!bar ? (
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
            Select a bar or press <span className="shortcut-badge">1-9</span> to create one
          </p>
        ) : (
          <>
            {selectedCount > 1 && (
              <div style={{ 
                padding: '8px 12px', 
                marginBottom: 12, 
                background: 'rgba(64, 158, 255, 0.15)',
                borderRadius: 8,
                fontSize: 13,
              }}>
                {selectedCount} bars selected
              </div>
            )}
            
            {components.map(({ key, label, color }) => (
              <div
                key={key}
                className="bar-editor-row"
                style={{
                  padding: '8px 12px',
                  marginBottom: 8,
                  borderRadius: 8,
                  background: selectedComponent === key ? 'rgba(64, 158, 255, 0.15)' : 'transparent',
                  border: selectedComponent === key ? '1px solid rgba(64, 158, 255, 0.3)' : '1px solid transparent',
                  cursor: 'pointer',
                }}
                onClick={() => onSelectComponent(key)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: color,
                    }}
                  />
                  <span className="bar-editor-label">{label}</span>
                </div>
                <span className="bar-editor-value">{bar[key].toFixed(0)}</span>
              </div>
            ))}
            
            <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
              <button
                className="toolbar-button"
                onClick={() => onAdjust(5)}
                style={{ flex: 1, justifyContent: 'center' }}
                title="Increase (↑)"
              >
                ↑ +5
              </button>
              <button
                className="toolbar-button"
                onClick={() => onAdjust(-5)}
                style={{ flex: 1, justifyContent: 'center' }}
                title="Decrease (↓)"
              >
                ↓ -5
              </button>
            </div>
            
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <button
                className="toolbar-button"
                onClick={() => onMove(5)}
                style={{ flex: 1, justifyContent: 'center' }}
                title="Move bar up (PageUp)"
              >
                ⬆ Move Up
              </button>
              <button
                className="toolbar-button"
                onClick={() => onMove(-5)}
                style={{ flex: 1, justifyContent: 'center' }}
                title="Move bar down (PageDown)"
              >
                ⬇ Move Down
              </button>
            </div>
          </>
        )}
        
        <div style={{ marginTop: 16, padding: '12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>
          <strong>Shortcuts:</strong> ← → Cycle | ↑ ↓ Adjust | PgUp/PgDn Move<br />
          <strong>Mouse:</strong> Drag bar body to move | Ctrl+click multi-select
        </div>
      </div>
    </div>
  );
}
