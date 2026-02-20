import React, { useState, useMemo, useRef, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Plus, Trash2, Settings2, Info, MoveVertical, MoveHorizontal } from 'lucide-react';
import * as math from 'mathjs';

// Physical constants
const MU0 = 4 * Math.PI * 1e-7;

interface Layer {
  id: string;
  thickness: number; // m
  resistivity: number; // ohm-m
}

interface PlotPoint {
  period: number;
  rhoA: number;
  phase: number;
}

const MT1DSolver = () => {
  const [layers, setLayers] = useState<Layer[]>([
    { id: '1', thickness: 500, resistivity: 100 },
    { id: '2', thickness: 1500, resistivity: 10 },
    { id: '3', thickness: 0, resistivity: 1000 }, 
  ]);

  const [periodRange, setPeriodRange] = useState({ min: -3, max: 2, steps: 50 });

  const addLayer = () => {
    const newLayers = [...layers];
    const lastIdx = newLayers.length - 1;
    const newLayer = { id: Math.random().toString(36).substr(2, 9), thickness: 1000, resistivity: 100 };
    newLayers.splice(lastIdx, 0, newLayer);
    setLayers(newLayers);
  };

  const removeLayer = (index: number) => {
    if (layers.length <= 1) return;
    const newLayers = layers.filter((_, i) => i !== index);
    setLayers(newLayers);
  };

  const updateLayer = (index: number, field: keyof Layer, value: number) => {
    const newLayers = [...layers];
    newLayers[index] = { ...newLayers[index], [field]: value };
    setLayers(newLayers);
  };

  const results = useMemo(() => {
    const periods = Array.from({ length: periodRange.steps }, (_, i) => 
      Math.pow(10, periodRange.min + (i * (periodRange.max - periodRange.min)) / (periodRange.steps - 1))
    );

    return periods.map(T => {
      const omega = 2 * Math.PI / T;
      const rhoN = layers[layers.length - 1].resistivity;
      let Z = math.sqrt(math.complex(0, omega * MU0 * rhoN));

      for (let i = layers.length - 2; i >= 0; i--) {
        const rho = layers[i].resistivity;
        const h = layers[i].thickness;
        const Z0 = math.sqrt(math.complex(0, omega * MU0 * rho));
        const k = math.divide(Z0, rho) as math.Complex;
        const kh = math.multiply(k, h);
        const tanHkh = math.tanh(kh);
        const numerator = math.add(Z, math.multiply(Z0, tanHkh));
        const denominator = math.add(Z0, math.multiply(Z, tanHkh));
        Z = math.multiply(Z0, math.divide(numerator, denominator)) as math.Complex;
      }

      const rhoA = (1 / (omega * MU0)) * Math.pow(math.abs(Z), 2);
      const phase = (math.arg(Z) as number) * (180 / Math.PI);
      return { period: T, rhoA, phase };
    });
  }, [layers, periodRange]);

  const periodTicks = useMemo(() => {
    const ticks = [];
    for (let i = periodRange.min; i <= periodRange.max; i++) {
      ticks.push(Math.pow(10, i));
    }
    return ticks;
  }, [periodRange]);

  const formatScientific = (tick: number) => {
    if (tick === 0) return '0';
    const log10 = Math.log10(tick);
    if (Math.abs(log10 - Math.round(log10)) < 1e-10) {
      if (tick === 1) return '1';
      if (tick >= 10 && tick < 1000) return tick.toString();
      return tick.toExponential(0).replace('+', '');
    }
    return tick.toExponential(2);
  };

  const rhoADomain = useMemo(() => {
    const vals = results.map(d => d.rhoA);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    if (max / min < 1.2) {
      const mid = Math.sqrt(max * min);
      return [mid / 1.5, mid * 1.5];
    }
    return ['auto', 'auto'];
  }, [results]);

  const phaseDomain = useMemo(() => {
    const vals = results.map(d => d.phase);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    if (max - min < 5) {
      const mid = (max + min) / 2;
      return [mid - 5, mid + 5];
    }
    return ['auto', 'auto'];
  }, [results]);

  // Interactive Model Plot Logic
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragInfo, setDragTarget] = useState<{ type: 'depth' | 'rho', index: number } | null>(null);

  const margin = { top: 40, right: 20, bottom: 20, left: 50 };
  const plotWidth = 320 - margin.left - margin.right;
  const plotHeight = 540 - margin.top - margin.bottom;

  const modelDepths = useMemo(() => {
    let d = 0;
    return layers.map(l => {
      const start = d;
      d += l.thickness;
      return { start, end: l.thickness > 0 ? d : d + 2000 }; 
    });
  }, [layers]);

  const maxD = modelDepths[modelDepths.length - 1].end;
  const rhoRange = { min: 0.1, max: 10000 };

  const getX = (rho: number) => {
    const logMin = Math.log10(rhoRange.min);
    const logMax = Math.log10(rhoRange.max);
    const logVal = Math.log10(Math.max(rhoRange.min, Math.min(rhoRange.max, rho)));
    return margin.left + ((logVal - logMin) / (logMax - logMin)) * plotWidth;
  };

  const getY = (depth: number) => margin.top + (depth / maxD) * plotHeight;

  const fromX = (x: number) => {
    const logMin = Math.log10(rhoRange.min);
    const logMax = Math.log10(rhoRange.max);
    const normX = (x - margin.left) / plotWidth;
    return Math.pow(10, logMin + normX * (logMax - logMin));
  };

  const fromY = (y: number) => ((y - margin.top) / plotHeight) * maxD;

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragInfo || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (dragInfo.type === 'rho') {
      const newRho = fromX(x);
      updateLayer(dragInfo.index, 'resistivity', Math.round(newRho * 10) / 10);
    } else if (dragInfo.type === 'depth') {
      const newDepth = fromY(y);
      const prevDepth = dragInfo.index > 0 ? modelDepths[dragInfo.index - 1].end : 0;
      const newThickness = Math.max(10, newDepth - prevDepth);
      updateLayer(dragInfo.index, 'thickness', Math.round(newThickness));
    }
  };

  useEffect(() => {
    const handleGlobalUp = () => setDragTarget(null);
    window.addEventListener('mouseup', handleGlobalUp);
    return () => window.removeEventListener('mouseup', handleGlobalUp);
  }, []);

  return (
    <div className="container">
      <header>
        <h1>1-D Magnetotelluric Explorer</h1>
        <p>Interactive modeling and visualization</p>
      </header>

      <main className="main-layout">
        <section className="controls">
          <div className="card">
            <div className="card-header"><Settings2 size={20} /><h2>Model Parameters</h2></div>
            <div className="layers-list">
              {layers.map((layer, index) => (
                <div key={layer.id} className="layer-item">
                  <div className="layer-header">
                    <span>{index === layers.length - 1 ? 'Half-space' : `Layer ${index + 1}`}</span>
                    {index < layers.length - 1 && (
                      <button onClick={() => removeLayer(index)} className="btn-icon"><Trash2 size={16} /></button>
                    )}
                  </div>
                  <div className="input-row">
                    <div className="input-group">
                      <label>Resistivity (Ωm)</label>
                      <input type="number" value={layer.resistivity} onChange={(e) => updateLayer(index, 'resistivity', parseFloat(e.target.value) || 0.1)} />
                    </div>
                    {index < layers.length - 1 && (
                      <div className="input-group">
                        <label>Thickness (m)</label>
                        <input type="number" value={layer.thickness} onChange={(e) => updateLayer(index, 'thickness', parseFloat(e.target.value) || 1)} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <button onClick={addLayer} className="btn-secondary"><Plus size={16} /> Add Layer</button>
            </div>
          </div>

          <div className="card mt-4">
            <div className="card-header"><Info size={20} /><h2>Period Range</h2></div>
            <div className="period-controls">
              <div className="input-group">
                <label>Min: 10^{periodRange.min} s</label>
                <input type="range" min="-6" max="0" step="1" value={periodRange.min} onChange={(e) => setPeriodRange({...periodRange, min: parseInt(e.target.value)})} />
              </div>
              <div className="input-group">
                <label>Max: 10^{periodRange.max} s</label>
                <input type="range" min="1" max="6" step="1" value={periodRange.max} onChange={(e) => setPeriodRange({...periodRange, max: parseInt(e.target.value)})} />
              </div>
            </div>
          </div>
        </section>

        <section className="plots-container-v2">
          <div className="plot-card model-plot-vertical">
            <h3>Earth Model (Interactive)</h3>
            <div className="interactive-plot-wrapper">
              <svg 
                ref={svgRef} 
                width="320" height="540" 
                onMouseMove={handleMouseMove}
                style={{ cursor: dragInfo ? (dragInfo.type === 'rho' ? 'ew-resize' : 'ns-resize') : 'default' }}
              >
                {/* Grid */}
                {[0.1, 1, 10, 100, 1000, 10000].map(r => (
                  <React.Fragment key={r}>
                    <line x1={getX(r)} y1={margin.top} x2={getX(r)} y2={margin.top + plotHeight} stroke="#e2e8f0" strokeDasharray="3,3" />
                    <text x={getX(r)} y={margin.top - 5} fontSize="10" textAnchor="middle" fill="#64748b">{formatScientific(r)}</text>
                  </React.Fragment>
                ))}

                {/* Depth Ticks */}
                {(() => {
                  const tickCount = 6;
                  const step = maxD / (tickCount - 1);
                  return Array.from({ length: tickCount }, (_, i) => {
                    const depth = i * step;
                    const y = getY(depth);
                    return (
                      <React.Fragment key={i}>
                        <line x1={margin.left - 5} y1={y} x2={margin.left + plotWidth} y2={y} stroke="#e2e8f0" strokeDasharray="3,3" />
                        <text x={margin.left - 8} y={y + 4} fontSize="10" textAnchor="end" fill="#64748b">{Math.round(depth)}</text>
                      </React.Fragment>
                    );
                  });
                })()}
                
                {/* Path */}
                <path
                  d={modelDepths.map((d, i) => {
                    const x = getX(layers[i].resistivity);
                    const yStart = getY(d.start);
                    const yEnd = getY(d.end);
                    return `${i === 0 ? 'M' : 'L'} ${x} ${yStart} L ${x} ${yEnd}`;
                  }).join(' ')}
                  fill="none" stroke="#10b981" strokeWidth="3"
                />

                {/* Interaction Handles */}
                {layers.map((layer, i) => {
                  const x = getX(layer.resistivity);
                  const yStart = getY(modelDepths[i].start);
                  const yEnd = getY(modelDepths[i].end);
                  
                  return (
                    <React.Fragment key={layer.id}>
                      {/* Resistivity Handle (Vertical Segment) */}
                      <line 
                        x1={x} y1={yStart + 5} x2={x} y2={yEnd - 5} 
                        stroke="transparent" strokeWidth="10" className="handle-rho"
                        onMouseDown={() => setDragTarget({ type: 'rho', index: i })}
                      />
                      {/* Depth Handle (Horizontal Boundary) */}
                      {i < layers.length - 1 && (
                        <line 
                          x1={x - 20} y1={yEnd} x2={x + 20} y2={yEnd} 
                          stroke="#059669" strokeWidth="4" className="handle-depth"
                          onMouseDown={() => setDragTarget({ type: 'depth', index: i })}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
                <text x={margin.left - 10} y={margin.top + plotHeight / 2} transform={`rotate(-90, ${margin.left - 35}, ${margin.top + plotHeight / 2})`} fontSize="12" fill="#64748b">Depth (m)</text>
                <text x={margin.left + plotWidth / 2} y={margin.top - 25} textAnchor="middle" fontSize="12" fill="#64748b">Resistivity (Ωm)</text>
              </svg>
            </div>
          </div>

          <div className="response-plots">
            <div className="plot-card">
              <h3>Apparent Resistivity vs Period</h3>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={results} margin={{ bottom: 20, left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" type="number" scale="log" domain={['auto', 'auto']} ticks={periodTicks} tickFormatter={formatScientific} label={{ value: 'Period (s)', position: 'insideBottom', offset: -5 }} />
                  <YAxis type="number" scale="log" domain={rhoADomain} label={{ value: 'ρₐ (Ωm)', angle: -90, position: 'insideLeft' }} />
                  <Tooltip labelFormatter={formatScientific} />
                  <Line type="monotone" dataKey="rhoA" stroke="#2563eb" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="plot-card">
              <h3>Phase vs Period</h3>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={results} margin={{ bottom: 20, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" type="number" scale="log" domain={['auto', 'auto']} ticks={periodTicks} tickFormatter={formatScientific} label={{ value: 'Period (s)', position: 'insideBottom', offset: -5 }} />
                  <YAxis domain={phaseDomain} label={{ value: 'Phase (°)', angle: -90, position: 'insideLeft' }} />
                  <Tooltip labelFormatter={formatScientific} />
                  <Line type="monotone" dataKey="phase" stroke="#dc2626" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </main>

      <style>{`
        :root { --primary: #2563eb; --bg: #f8fafc; --card: #ffffff; --text: #1e293b; --border: #e2e8f0; }
        body { margin: 0; font-family: system-ui, sans-serif; background: var(--bg); color: var(--text); }
        .container { padding: 2rem; max-width: 1400px; margin: 0 auto; }
        header { margin-bottom: 2rem; border-bottom: 1px solid var(--border); padding-bottom: 1rem; }
        header h1 { margin: 0; font-size: 1.5rem; color: var(--primary); }
        .main-layout { display: grid; grid-template-columns: 350px 1fr; gap: 2rem; }
        .card { background: var(--card); border-radius: 0.75rem; border: 1px solid var(--border); padding: 1.25rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .card-header { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; color: var(--primary); }
        .card-header h2 { font-size: 1rem; margin: 0; }
        .layer-item { background: #f1f5f9; padding: 0.75rem; border-radius: 0.5rem; margin-bottom: 0.75rem; }
        .input-row { display: flex; gap: 0.5rem; }
        .input-group { flex: 1; }
        .input-group label { display: block; font-size: 0.7rem; color: #64748b; margin-bottom: 0.2rem; }
        .input-group input { width: 100%; padding: 0.3rem; border: 1px solid var(--border); border-radius: 0.25rem; }
        .btn-secondary { width: 100%; padding: 0.5rem; border: 2px dashed var(--border); background: transparent; border-radius: 0.5rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 0.5rem; color: #64748b; }
        .btn-icon { background: transparent; border: none; color: #94a3b8; cursor: pointer; }
        .plots-container-v2 { display: grid; grid-template-columns: 320px 1fr; gap: 1.5rem; }
        .response-plots { display: flex; flex-direction: column; gap: 1.5rem; }
        .plot-card { background: var(--card); border-radius: 0.75rem; border: 1px solid var(--border); padding: 1rem; }
        .plot-card h3 { margin: 0 0 0.75rem; font-size: 0.9rem; color: #475569; }
        .handle-rho:hover { stroke: rgba(16, 185, 129, 0.2); cursor: ew-resize; }
        .handle-depth:hover { stroke: #047857; stroke-width: 6; cursor: ns-resize; }
        @media (max-width: 1200px) { .plots-container-v2 { grid-template-columns: 1fr; } }
        @media (max-width: 1000px) { .main-layout { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
};

export default MT1DSolver;
