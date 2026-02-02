'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Config, BarTemplate } from '@/lib/types';
import { DEFAULT_CONFIG } from '@/lib/templates';

const STORAGE_KEY = 'kline-drawer-config';

export default function SettingsPage() {
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  const [saved, setSaved] = useState(false);
  
  // Load config from localStorage
  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem(STORAGE_KEY);
      if (savedConfig) {
        setConfig({ ...DEFAULT_CONFIG, ...JSON.parse(savedConfig) });
      }
    } catch (e) {
      console.error('Failed to load config', e);
    }
  }, []);
  
  // Save config
  const saveConfig = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error('Failed to save config', e);
    }
  };
  
  // Update template
  const updateTemplate = (index: number, updates: Partial<BarTemplate>) => {
    const newTemplates = [...config.templates];
    newTemplates[index] = { ...newTemplates[index], ...updates };
    setConfig({ ...config, templates: newTemplates });
  };
  
  return (
    <main style={{ padding: 32, maxWidth: 800, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
        <Link href="/" className="toolbar-button">
          ← Back
        </Link>
        <h1 style={{ fontSize: 28, fontWeight: 700 }}>⚙️ Settings</h1>
      </div>
      
      {/* Color Polarity */}
      <section style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Bar Colors</h2>
        <div style={{ background: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.redMeansIncrease}
                onChange={e => setConfig({ ...config, redMeansIncrease: e.target.checked })}
                style={{ width: 20, height: 20 }}
              />
              <span>Red means increase (Asian style)</span>
            </label>
          </div>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>
            {config.redMeansIncrease
              ? 'Red = Bullish (price up), Green = Bearish (price down)'
              : 'Green = Bullish (price up), Red = Bearish (price down)'}
          </p>
        </div>
      </section>
      
      {/* Bar Templates */}
      <section style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Bar Templates</h2>
        <div style={{ display: 'grid', gap: 12 }}>
          {config.templates.map((template, index) => (
            <div
              key={template.id}
              style={{
                background: 'rgba(255,255,255,0.05)',
                padding: 16,
                borderRadius: 12,
                display: 'grid',
                gridTemplateColumns: '50px 1fr 80px 80px 80px',
                gap: 16,
                alignItems: 'center',
              }}
            >
              <div className="shortcut-badge" style={{ justifySelf: 'center', fontSize: 16, minWidth: 32, height: 32 }}>
                {template.key}
              </div>
              <input
                type="text"
                value={template.name}
                onChange={e => updateTemplate(index, { name: e.target.value })}
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 6,
                  padding: '8px 12px',
                  color: 'white',
                  fontSize: 14,
                }}
              />
              <div style={{ fontSize: 12, textAlign: 'center' }}>
                <span style={{ color: 'rgba(255,255,255,0.5)' }}>Body</span>
                <input
                  type="number"
                  value={template.bodySize}
                  onChange={e => updateTemplate(index, { bodySize: Number(e.target.value) })}
                  style={{
                    background: 'rgba(255,255,255,0.1)',
                    border: 'none',
                    borderRadius: 4,
                    padding: 4,
                    color: 'white',
                    width: '100%',
                    textAlign: 'center',
                    marginTop: 4,
                  }}
                />
              </div>
              <div style={{ fontSize: 12, textAlign: 'center' }}>
                <span style={{ color: 'rgba(255,255,255,0.5)' }}>Upper</span>
                <input
                  type="number"
                  value={template.upperWick}
                  onChange={e => updateTemplate(index, { upperWick: Number(e.target.value) })}
                  style={{
                    background: 'rgba(255,255,255,0.1)',
                    border: 'none',
                    borderRadius: 4,
                    padding: 4,
                    color: 'white',
                    width: '100%',
                    textAlign: 'center',
                    marginTop: 4,
                  }}
                />
              </div>
              <div style={{ fontSize: 12, textAlign: 'center' }}>
                <span style={{ color: 'rgba(255,255,255,0.5)' }}>Lower</span>
                <input
                  type="number"
                  value={template.lowerWick}
                  onChange={e => updateTemplate(index, { lowerWick: Number(e.target.value) })}
                  style={{
                    background: 'rgba(255,255,255,0.1)',
                    border: 'none',
                    borderRadius: 4,
                    padding: 4,
                    color: 'white',
                    width: '100%',
                    textAlign: 'center',
                    marginTop: 4,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
      
      {/* Display Options */}
      <section style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Display Options</h2>
        <div style={{ background: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.showGrid}
              onChange={e => setConfig({ ...config, showGrid: e.target.checked })}
              style={{ width: 20, height: 20 }}
            />
            <span>Show Grid</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.showPriceAxis}
              onChange={e => setConfig({ ...config, showPriceAxis: e.target.checked })}
              style={{ width: 20, height: 20 }}
            />
            <span>Show Price Axis</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.allowWidthStretch}
              onChange={e => setConfig({ ...config, allowWidthStretch: e.target.checked })}
              style={{ width: 20, height: 20 }}
            />
            <span>Allow Width Stretching</span>
          </label>
        </div>
      </section>
      
      {/* Bar Dimensions */}
      <section style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Bar Dimensions</h2>
        <div style={{ background: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, color: 'rgba(255,255,255,0.6)' }}>Bar Width (px)</label>
            <input
              type="range"
              min="12"
              max="48"
              value={config.barWidth}
              onChange={e => setConfig({ ...config, barWidth: Number(e.target.value) })}
              className="bar-editor-slider"
              style={{ width: '100%' }}
            />
            <span style={{ fontSize: 14 }}>{config.barWidth}px</span>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, color: 'rgba(255,255,255,0.6)' }}>Bar Gap (px)</label>
            <input
              type="range"
              min="2"
              max="24"
              value={config.barGap}
              onChange={e => setConfig({ ...config, barGap: Number(e.target.value) })}
              className="bar-editor-slider"
              style={{ width: '100%' }}
            />
            <span style={{ fontSize: 14 }}>{config.barGap}px</span>
          </div>
        </div>
      </section>
      
      {/* Keyboard Shortcuts */}
      <section style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Keyboard Shortcuts</h2>
        <div style={{ background: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32 }}>
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#409eff' }}>Drawing & Selection</h3>
              <ul className="settings-list">
                <li><span>Add Bar (Template)</span> <span className="shortcut-badge">1-9</span></li>
                <li><span>Smart Copy Right</span> <span className="shortcut-badge">0</span></li>
                <li><span>Select All</span> <span className="shortcut-badge">Ctrl+A</span></li>
                <li><span>Copy / Paste</span> <span className="shortcut-badge">Ctrl+C / V</span></li>
                <li><span>Undo / Redo</span> <span className="shortcut-badge">Ctrl+Z / Y</span></li>
                <li><span>Marquee Select</span> <span className="shortcut-badge">Drag Empty</span></li>
              </ul>
            </div>
            
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#409eff' }}>Volume & Controls</h3>
              <ul className="settings-list">
                <li><span>Set Volume 10-80%</span> <span className="shortcut-badge">Shift + 1-8</span></li>
                <li><span>Set Huge Volume</span> <span className="shortcut-badge">Shift + 9</span></li>
                <li><span>Smart Copy Volume</span> <span className="shortcut-badge">Shift + 0</span></li>
                <li><span>Adjust Volume</span> <span className="shortcut-badge">[ ]</span></li>
                <li><span>Pan Canvas</span> <span className="shortcut-badge">Right-Click Drag</span></li>
                <li><span>Zoom In/Out</span> <span className="shortcut-badge">Scroll Wheel</span></li>
              </ul>
            </div>
          </div>
        </div>
      </section>
      
      {/* Save Button */}
      <button
        className="toolbar-button primary"
        onClick={saveConfig}
        style={{ width: '100%', justifyContent: 'center', padding: '14px 24px', fontSize: 16 }}
      >
        {saved ? '✓ Saved!' : 'Save Settings'}
      </button>
      
      <p style={{ marginTop: 16, textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>
        Settings are saved to your browser's local storage
      </p>
    </main>
  );
}
