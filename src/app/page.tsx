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
  
  // Setup keyboard handlers
  useKeyboard({
    onNumberKey: addBar,
    onVolumeKey: (level) => {
      // Maps 1-9 to 10-90 volume
      // Only set volume if we have a selection, otherwise ignore or maybe set default?
      // User said "Shortcuts 1-9 denote strength", likely wants to SET volume of selected bar
      if (selectedBarIds.size > 0) {
        setComponentValue('volume', level * 10);
      }
    },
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
