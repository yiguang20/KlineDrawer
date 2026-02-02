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
        { key: 'Shift + 1-8', desc: 'Set volume 10-80%' },
        { key: 'Shift + 9', desc: 'Set HUGE volume (150)' },
        { key: 'Shift + 0', desc: 'Copy volume to right bar' },
        { key: '[  ]', desc: 'Adjust volume - / + 5' },
        { key: 'Drag Vol', desc: 'Adjust volume level visually' },
      ],
    },
    {
      title: 'Selection & Clipboard',
      shortcuts: [
        { key: '0', desc: 'Smart Copy/Replace to Right' },
        { key: 'Ctrl+C / V', desc: 'Copy / Paste bars' },
        { key: 'Ctrl+A', desc: 'Select all bars' },
        { key: 'Drag Empty', desc: 'Marquee select range' },
      ],
    },
    {
      title: 'General',
      shortcuts: [
        { key: 'Theme', desc: 'Toggle Light/Dark (Toolbar)' },
        { key: 'Ctrl+Z / Y', desc: 'Undo / Redo' },
        { key: '?', desc: 'Toggle this help' },
      ],
    },
    {
      title: 'Mouse Controls',
      shortcuts: [
        { key: 'Right-Drag', desc: 'Pan Canvas' },
        { key: 'Scroll', desc: 'Zoom In / Out' },
        { key: 'Click bar', desc: 'Select bar' },
        { key: 'Drag handle', desc: 'Adjust component value' },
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
