'use client';

interface HelpOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function HelpOverlay({ isOpen, onClose }: HelpOverlayProps) {
  if (!isOpen) return null;
  
  const sections = [
    {
      title: 'Create Bars',
      shortcuts: [
        { key: '1-4', desc: 'Create bullish bar (Full, Pin, Inverted, Doji)' },
        { key: '5-9', desc: 'Create bearish bar (Full, Pin, Hanging, Hammer, Star)' },
      ],
    },
    {
      title: 'Edit Selected Bar',
      shortcuts: [
        { key: '↑ / ↓', desc: 'Adjust selected component value' },
        { key: '← / →', desc: 'Cycle through components (High → Close → Low → Open)' },
        { key: 'PageUp', desc: 'Move entire bar up' },
        { key: 'PageDown', desc: 'Move entire bar down' },
        { key: 'Delete', desc: 'Delete selected bar(s)' },
      ],
    },
    {
      title: 'Volume Control',
      shortcuts: [
        { key: 'Shift + 1-9', desc: 'Set volume (1=10%, 9=90%) for selected bars' },
        { key: 'Drag Vol', desc: 'Adjust volume level visually' },
      ],
    },
    {
      title: 'Selection & Clipboard',
      shortcuts: [
        { key: 'Ctrl+A', desc: 'Select all bars' },
        { key: 'Ctrl+C', desc: 'Copy selected bars' },
        { key: 'Ctrl+V', desc: 'Paste copied bars (appends to end)' },
        { key: 'Ctrl+Click', desc: 'Add/remove from selection' },
        { key: 'Drag Empty', desc: 'Marquee select range' },
      ],
    },
    {
      title: 'General',
      shortcuts: [
        { key: 'Ctrl+Z', desc: 'Undo' },
        { key: 'Ctrl+Shift+Z', desc: 'Redo' },
        { key: '?', desc: 'Toggle this help' },
      ],
    },
    {
      title: 'Mouse Controls',
      shortcuts: [
        { key: 'Click bar', desc: 'Select bar' },
        { key: 'Drag handle', desc: 'Adjust component value' },
        { key: 'Drag body', desc: 'Move bar(s) up/down' },
        { key: 'Drag editor', desc: 'Reposition editor panel' },
      ],
    },
  ];
  
  return (
    <div className="help-overlay" onClick={onClose}>
      <div className="help-content" onClick={e => e.stopPropagation()}>
        <h2 className="help-title">⌨️ Keyboard Shortcuts</h2>
        
        {sections.map(section => (
          <div key={section.title} className="help-section">
            <h3 className="help-section-title">{section.title}</h3>
            {section.shortcuts.map(({ key, desc }) => (
              <div key={key} className="help-shortcut">
                <span className="help-key">{key}</span>
                <span className="help-description">{desc}</span>
              </div>
            ))}
          </div>
        ))}
        
        <button
          className="toolbar-button primary"
          onClick={onClose}
          style={{ width: '100%', justifyContent: 'center', marginTop: 24 }}
        >
          Got it!
        </button>
      </div>
    </div>
  );
}
