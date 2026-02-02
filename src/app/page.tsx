'use client';

import { useState, useCallback } from 'react';
import KLineCanvas from '@/components/KLineCanvas';
import Toolbar from '@/components/Toolbar';
import BarEditor from '@/components/BarEditor';
import HelpOverlay from '@/components/HelpOverlay';
import { useKBars } from '@/hooks/useKBars';
import { useKeyboard } from '@/hooks/useKeyboard';

export default function Home() {
  const [editorClosed, setEditorClosed] = useState(false);
  
  const {
    bars,
    selectedBarIds,
    selectedBarId,
    selectedComponent,
    config,
    saveConfig,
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
      if (level === 0) {
        smartCopyVolumeRight();
        return;
      }
      const val = level === 9 ? 150 : level * 10;
      if (selectedBarIds.size > 0) {
        setComponentValue('volume', val);
      }
    },
    onBracketLeft: () => adjustSelectedVolume(-5),
    onBracketRight: () => adjustSelectedVolume(5),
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
    onSelectAll: selectAll,
    onCopy: copySelectedBars,
    onPaste: pasteBars,
    // Help key (?) removed or redirect to settings? 
    // We can just remove it or maybe flash a message, but simplest is remove.
    onHelp: () => {}, 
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
          onToggleEditor={() => setEditorClosed(prev => !prev)}
        />
        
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
    </main>
  );
}
