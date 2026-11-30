import React, { useRef, useEffect } from 'react';
import { BreathMetrics } from './types';
import { LoopPoint } from './useVentilatorEngine';

interface VentilatorLoopsProps {
  getBuffers: () => {
    pressure: Float32Array;
    flow: Float32Array;
    volume: Float32Array;
    pmus: Float32Array;
    cursorIndex: number;
    bufferSize: number;
    loopPoints: LoopPoint[];
    sweepXProgress: number;
  };
  metrics: BreathMetrics;
  cStat: number;
  raw: number;
  peep: number;
}

export const VentilatorLoops: React.FC<VentilatorLoopsProps> = ({
  getBuffers,
  metrics,
  cStat,
  raw,
  peep
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let animId: number;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;

      const expectedW = Math.floor(rect.width * dpr);
      const expectedH = Math.floor(rect.height * dpr);
      if (canvas.width !== expectedW || canvas.height !== expectedH) {
        canvas.width = expectedW;
        canvas.height = expectedH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      const halfW = w / 2;

      // Background
      ctx.fillStyle = '#050811';
      ctx.fillRect(0, 0, w, h);

      // Grid
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
      ctx.lineWidth = 0.5;
      for (let x = 0; x < w; x += 35) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 25) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Middle Divider
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(halfW, 0);
      ctx.lineTo(halfW, h);
      ctx.stroke();

      const buffers = getBuffers();
      const points = buffers.loopPoints;

      // ==========================================
      // 1. LEFT PANEL: PRESSURE - VOLUME (P-V) LOOP
      // ==========================================
      const pvZeroX = 35;
      const pvZeroY = h - 35;
      const pvScaleX = (halfW - 65) / 55; // 0 to 55 cmH2O
      const pvScaleY = (h - 75) / 750; // 0 to 750 mL

      // Header
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('Alça Pressão - Volume (P-V)', 16, 22);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText(`Inclinação = Cst (${cStat} mL/cmH2O) | PEEP: ${peep}`, 16, 38);

      // Axes
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pvZeroX, 48);
      ctx.lineTo(pvZeroX, pvZeroY);
      ctx.lineTo(halfW - 15, pvZeroY);
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = '#64748b';
      ctx.font = '9px monospace';
      ctx.fillText('Paw (cmH2O) →', halfW - 95, pvZeroY + 18);
      ctx.fillText('↑ Vol (mL)', pvZeroX - 10, 44);

      // Compliance Tangent Line (Slope guideline)
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      const slopeStartX = pvZeroX + peep * pvScaleX;
      const slopeStartY = pvZeroY;
      const slopeEndX = pvZeroX + Math.min(50, (peep + metrics.drivingPressure)) * pvScaleX;
      const slopeEndY = pvZeroY - metrics.effectiveVt * pvScaleY;
      ctx.moveTo(slopeStartX, slopeStartY);
      ctx.lineTo(slopeEndX, slopeEndY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw P-V Loop
      if (points.length > 5) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(251, 191, 36, 0.6)';
        ctx.shadowBlur = 4;
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
          const pt = points[i];
          const x = pvZeroX + Math.max(0, pt.p) * pvScaleX;
          const y = pvZeroY - Math.max(0, pt.v) * pvScaleY;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // ==========================================
      // 2. RIGHT PANEL: FLOW - VOLUME (F-V) LOOP
      // ==========================================
      const fvZeroX = halfW + 35;
      const fvZeroY = h / 2;
      const fvScaleX = (halfW - 65) / 750; // 0 to 750 mL
      const fvScaleY = (h / 2 - 45) / 75; // -75 to +75 L/min

      // Header
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('Alça Fluxo - Volume (F-V)', halfW + 16, 22);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText(`Resistência = Raw (${raw} cmH2O/L/s)`, halfW + 16, 38);

      // Axes
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fvZeroX, 48);
      ctx.lineTo(fvZeroX, h - 25);
      ctx.moveTo(fvZeroX, fvZeroY);
      ctx.lineTo(w - 15, fvZeroY);
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = '#64748b';
      ctx.font = '9px monospace';
      ctx.fillText('Insp (+)', fvZeroX + 5, fvZeroY - 10);
      ctx.fillText('Exp (-)', fvZeroX + 5, fvZeroY + 18);
      ctx.fillText('Volume (mL) →', w - 90, fvZeroY - 8);

      // Draw F-V Loop
      if (points.length > 5) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(34, 211, 238, 0.6)';
        ctx.shadowBlur = 4;
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
          const pt = points[i];
          const x = fvZeroX + Math.max(0, pt.v) * fvScaleX;
          const y = fvZeroY - pt.f * fvScaleY;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [getBuffers, metrics, cStat, raw, peep]);

  return (
    <div className="relative w-full h-full min-h-[380px] lg:min-h-[440px] bg-[#050811] rounded-2xl overflow-hidden shadow-2xl border border-slate-800">
      <canvas ref={canvasRef} className="w-full h-full block" />
      
      <div className="absolute bottom-2 left-4 flex items-center gap-3 bg-slate-900/80 backdrop-blur px-3 py-1 rounded-lg border border-slate-800 text-[10px] font-mono text-slate-400">
        <span>Curva fechada = Ausência de Fuga</span>
        <span className="text-slate-600">•</span>
        <span>Histerese Elástica Pulmonar</span>
      </div>
    </div>
  );
};
