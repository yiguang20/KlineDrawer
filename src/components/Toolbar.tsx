'use client';

import Link from 'next/link';
import { BarTemplate } from '@/lib/types';

interface ToolbarProps {
  templates: BarTemplate[];
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onExport: () => void;
  onSelectAll: () => void;
  canUndo: boolean;
  canRedo: boolean;
  redMeansIncrease: boolean;
  onToggleEditor: () => void;
  onFitScreen: () => void;
  activeTool: string | null;
  onSelectTool: (tool: string | null) => void;
  onDeleteDrawing: () => void;
  onClearDrawings: () => void;
  selectedDrawingId: string | null;
}

// Mini K-bar preview component
function BarPreview({ template, bullishColor, bearishColor }: { 
  template: BarTemplate; 
  bullishColor: string;
  bearishColor: string;
}) {
  const color = template.isBullish ? bullishColor : bearishColor;
  const height = 28;
  const width = 14;
  
  // Calculate proportions
  const totalHeight = template.bodySize + template.upperWick + template.lowerWick;
  const scale = height / Math.max(totalHeight, 1);
  
  const bodyHeight = Math.max(template.bodySize * scale, 2);
  const upperWick = template.upperWick * scale;
  const lowerWick = template.lowerWick * scale;
  
  const bodyTop = upperWick;
  
  return (
    <div
      style={{
        width: width,
        height: height,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      {/* Wick line */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          transform: 'translateX(-50%)',
          top: 0,
          width: 2,
          height: height,
          background: color,
          opacity: 0.8,
        }}
      />
      {/* Body */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          transform: 'translateX(-50%)',
          top: bodyTop,
          width: 8,
          height: bodyHeight,
          background: color,
          borderRadius: 1,
        }}
      />
    </div>
  );
}

export default function Toolbar({
  templates,
  onUndo,
  onRedo,
  onClear,
  onExport,
  onSelectAll,
  canUndo,
  canRedo,
  redMeansIncrease,
  onToggleEditor,
  onFitScreen,
  activeTool,
  onSelectTool,
  onDeleteDrawing,
  onClearDrawings,
  selectedDrawingId,
}: ToolbarProps) {
  const bullishColor = redMeansIncrease ? '#ff4757' : '#00d26a';
  const bearishColor = redMeansIncrease ? '#00d26a' : '#ff4757';
  
  const bullishTemplates = templates.filter(t => t.isBullish);
  const bearishTemplates = templates.filter(t => !t.isBullish);
  
  return (
    <div className="toolbar">
      <div style={{ fontWeight: 700, fontSize: 18, marginRight: 16 }}>
        📊 K-Line Drawer
      </div>
      
      <div className="toolbar-divider" />
      
      <button
        className="toolbar-button"
        onClick={onUndo}
        disabled={!canUndo}
        style={{ opacity: canUndo ? 1 : 0.5 }}
        title="Undo (Ctrl+Z)"
      >
        ↩ Undo
      </button>
      
      <button
        className="toolbar-button"
        onClick={onRedo}
        disabled={!canRedo}
        style={{ opacity: canRedo ? 1 : 0.5 }}
        title="Redo (Ctrl+Shift+Z)"
      >
        ↪ Redo
      </button>
      
      <div className="toolbar-divider" />
      
      <button
        className="toolbar-button"
        onClick={onFitScreen}
        title="Fit All Bars to Screen"
      >
        📺 Fit Screen
      </button>
 
      <div className="toolbar-divider" />
 
      {/* Drawing Tools */}
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <button
          className={`toolbar-button ${activeTool === 'line' ? 'active' : ''}`}
          onClick={() => onSelectTool(activeTool === 'line' ? null : 'line')}
          title="Line Tool"
          style={{ background: activeTool === 'line' ? 'rgba(64, 158, 255, 0.2)' : '' }}
        >
          📏 Line
        </button>
        <button
          className={`toolbar-button ${activeTool === 'box' ? 'active' : ''}`}
          onClick={() => onSelectTool(activeTool === 'box' ? null : 'box')}
          title="Box Tool"
          style={{ background: activeTool === 'box' ? 'rgba(64, 158, 255, 0.2)' : '' }}
        >
          📦 Box
        </button>
        <button
          className={`toolbar-button ${activeTool === 'trend' ? 'active' : ''}`}
          onClick={() => onSelectTool(activeTool === 'trend' ? null : 'trend')}
          title="Trend Line Tool"
          style={{ background: activeTool === 'trend' ? 'rgba(64, 158, 255, 0.2)' : '' }}
        >
          📈 Trend
        </button>
        
        <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.1)', margin: '0 4px' }} />
        
        <button
          className="toolbar-button"
          onClick={onDeleteDrawing}
          disabled={!selectedDrawingId}
          title="Delete selected drawing"
          style={{ opacity: selectedDrawingId ? 1 : 0.4 }}
        >
          🧽 Eraser
        </button>
        
        <button
          className="toolbar-button"
          onClick={onClearDrawings}
          title="Delete all drawings"
        >
          🗑️ Clear All
        </button>
      </div>
 
      <div className="toolbar-divider" />
      
      <button
        className="toolbar-button"
        onClick={onSelectAll}
        title="Select All (Ctrl+A)"
      >
        ☐ Select All
      </button>
      
      <button
        className="toolbar-button"
        onClick={onClear}
        title="Clear all bars"
      >
        🗑️ Clear
      </button>
      
      <button
        className="toolbar-button primary"
        onClick={onExport}
        title="Export as PNG"
      >
        📥 Export
      </button>
      
      <div className="toolbar-divider" />
      
      {/* Bullish templates with previews */}
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        {bullishTemplates.slice(0, 4).map(template => (
          <div
            key={template.key}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
              padding: '4px 6px',
              background: 'rgba(255,255,255,0.05)',
              borderRadius: 6,
              cursor: 'default',
            }}
            title={`Press ${template.key}: ${template.name}`}
          >
            <BarPreview template={template} bullishColor={bullishColor} bearishColor={bearishColor} />
            <span className="shortcut-badge" style={{ fontSize: 10, minWidth: 16, height: 16 }}>
              {template.key}
            </span>
          </div>
        ))}
        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginLeft: 4 }}>Bullish</span>
      </div>
      
      <div className="toolbar-divider" />
      
      {/* Bearish templates with previews */}
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        {bearishTemplates.slice(0, 5).map(template => (
          <div
            key={template.key}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
              padding: '4px 6px',
              background: 'rgba(255,255,255,0.05)',
              borderRadius: 6,
              cursor: 'default',
            }}
            title={`Press ${template.key}: ${template.name}`}
          >
            <BarPreview template={template} bullishColor={bullishColor} bearishColor={bearishColor} />
            <span className="shortcut-badge" style={{ fontSize: 10, minWidth: 16, height: 16 }}>
              {template.key}
            </span>
          </div>
        ))}
        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginLeft: 4 }}>Bearish</span>
      </div>
      
      <div style={{ flex: 1 }} />
      
      <button 
        className="toolbar-button"
        onClick={onToggleEditor}
        title="Toggle Editor Panel"
      >
        📝 Editor
      </button>

      <Link href="/settings" className="toolbar-button">
        ⚙️ Settings
      </Link>
    </div>
  );
}
