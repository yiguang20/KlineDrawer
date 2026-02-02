'use client';

import { useState, useCallback } from 'react';
import KLineCanvas from '@/components/KLineCanvas';
import Toolbar from '@/components/Toolbar';
import BarEditor from '@/components/BarEditor';
import HelpOverlay from '@/components/HelpOverlay';
import { useKBars } from '@/hooks/useKBars';
import { useKeyboard } from '@/hooks/useKeyboard';

export default function Home() {
  const [showHelp, setShowHelp] = useState(false);
  const [editorClosed, setEditorClosed] = useState(false);
  
  const {
    bars,
    selectedBarIds,
    selectedBarId,
    selectedComponent,
    config,
    saveConfig, // Exposed for theme/zoom updates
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
    setComponentValue,
    deleteSelectedBar,
    clearAll,
    undo,
    redo,
    pushUndo,
    canUndo,
    canRedo,
    copySelectedBars,
    pasteBars,
    smartCopyRight,
    smartCopyVolumeRight,
    adjustSelectedVolume,
  } = useKBars();
  
  // Get selected bar
  const selectedBar = bars.find(b => b.id === selectedBarId) || null;
  
  // Export canvas as PNG
  const handleExport = useCallback(() => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    
    const link = document.createElement('a');
    link.download = `kline-chart-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, []);
  
  // Toggle Theme
  const toggleTheme = useCallback(() => {
    const newTheme = config.theme === 'light' ? 'dark' : 'light';
    saveConfig({ ...config, theme: newTheme });
  }, [config, saveConfig]);
  
  // Apply theme class to body
  // Actually Next.js 15 app router body is in layout, but we can toggle global class via logic
  // Since we are in client component, we can access document.body
  if (typeof document !== 'undefined') {
    if (config.theme === 'light') {
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
    }
  }
  
  // Setup keyboard handlers
  useKeyboard({
    onNumberKey: (key: string) => {
      if (key === '0') {
        // Smart Copy Right
        smartCopyRight();
      } else {
        // Templates 1-9
        addBar(key);
      }
    },
    onVolumeKey: (level) => {
      // Maps 1-9 to 10-90 volume
      // 9 -> Huge? User said "9 button increase volume huge".
      // Let's set it to 150 for huge effect, or just 100?
      // "let 9 button increase volume huge" vs "Shift+1-9 set volume".
      // If 9 is pressed with Shift, volume = 100 (Max normal) or 150 (Huge).
      // Standard is 1=10, 8=80. 9=100? or 9=200?
      // Let's make 9 = 150 (Huge) and 0 = Smart Vol Copy.
      if (level === 0) {
        smartCopyVolumeRight();
        return;
      }
      
      const val = level === 9 ? 150 : level * 10;
      
      if (selectedBarIds.size > 0) {
        setComponentValue('volume', val);
      }
    },
    onBracketLeft: () => adjustSelectedVolume(-10),
    onBracketRight: () => adjustSelectedVolume(10),
    onArrowUp: () => adjustComponent(2),
    onArrowDown: () => adjustComponent(-2),
    onArrowLeft: () => cycleComponent('prev'),
    onArrowRight: () => cycleComponent('next'),
    onPageUp: () => moveBar(5),
    onPageDown: () => moveBar(-5),
    onDelete: deleteSelectedBar,
    onUndo: undo,
    onRedo: redo,
    onEscape: () => selectBar(null),
    onHelp: () => setShowHelp(prev => !prev),
    onSelectAll: selectAll,
    onCopy: copySelectedBars,
    onPaste: pasteBars,
  });
  
  return (
    <main>
      <div style={{ position: 'relative' }}>
        <Toolbar
          templates={config.templates}
          onUndo={undo}
          onRedo={redo}
          onClear={clearAll}
          onExport={handleExport}
          onSelectAll={selectAll}
          canUndo={canUndo}
          canRedo={canRedo}
          redMeansIncrease={config.redMeansIncrease}
        />
        
        {/* Toggle Theme Button in fixed position or integrated? 
            Let's add a small button near toolbar buttons or separate 
            since Toolbar component is defined elsewhere.
            I'll hack it in via absolute for now or pass context later if needed.
        */}
        <button
          className="toolbar-button"
          onClick={toggleTheme}
          title="Toggle Theme"
          style={{ position: 'absolute', top: 12, right: 100, zIndex: 50, padding: '4px 8px' }}
        >
          {config.theme === 'light' ? '🌙' : '☀️'}
        </button>
      </div>

      <KLineCanvas
        bars={bars}
        config={config}
        selectedBarIds={selectedBarIds}
        selectedComponent={selectedComponent}
        onSelectBar={selectBar}
        onSelectBarsInRange={selectBarsInRange}
        onSelectComponent={setSelectedComponent}
        onUpdateComponent={updateBarComponent}
        onMoveSelectedBars={moveSelectedBars}
        onFinalizeMoveSelectedBars={finalizeMoveSelectedBars}
        onPushUndo={pushUndo}
        onConfigUpdate={saveConfig}
      />
      
      {!editorClosed && (
        <BarEditor
          bar={selectedBar}
          selectedCount={selectedBarIds.size}
          selectedComponent={selectedComponent}
          onSelectComponent={setSelectedComponent}
          onAdjust={adjustComponent}
          onMove={moveBar}
          onClose={() => setEditorClosed(true)}
        />
      )}
      
      {editorClosed && (
        <button
          className="toolbar-button"
          onClick={() => setEditorClosed(false)}
          style={{
            position: 'absolute',
            right: 20,
            top: 84,
            zIndex: 10,
          }}
        >
          📝 Editor
        </button>
      )}
      
      <HelpOverlay
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
      />
    </main>
  );
}
