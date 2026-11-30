import React, { useRef, useEffect } from 'react';
import { BreathMetrics, TriggerType } from './types';
import { LoopPoint } from './useVentilatorEngine';

interface VentilatorCanvasProps {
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
  triggerType: TriggerType;
  isTriggerBlinking: boolean;
  peep: number;
  flow: number;
  vt: number;
  pmaxAlarm: number;
}

export const VentilatorCanvas: React.FC<VentilatorCanvasProps> = ({
  getBuffers,
  metrics,
  triggerType,
  isTriggerBlinking,
  peep,
  flow,
  vt,
  pmaxAlarm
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

      // Handle dynamic resize
      const expectedWidth = Math.floor(rect.width * dpr);
      const expectedHeight = Math.floor(rect.height * dpr);
      if (canvas.width !== expectedWidth || canvas.height !== expectedHeight) {
        canvas.width = expectedWidth;
        canvas.height = expectedHeight;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      const channelHeight = h / 3;

      // Background - Deep hospital monitor black
      ctx.fillStyle = '#050811';
      ctx.fillRect(0, 0, w, h);

      // Fine Medical Grid
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
      ctx.lineWidth = 0.5;

      // Vertical time grid (every ~40px)
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // Horizontal scale grid (every ~20px)
      for (let y = 0; y < h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Channel Dividers
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, channelHeight);
      ctx.lineTo(w, channelHeight);
      ctx.moveTo(0, channelHeight * 2);
      ctx.lineTo(w, channelHeight * 2);
      ctx.stroke();

      const buffers = getBuffers();
      const pBuf = buffers.pressure;
      const fBuf = buffers.flow;
      const vBuf = buffers.volume;
      const bufLen = buffers.bufferSize;
      const cursorIdx = buffers.cursorIndex;
      const cursorX = (cursorIdx / bufLen) * w;

      // ==========================================
      // 1. CHANNEL 1: AIRWAY PRESSURE (Paw) - AMBER
      // ==========================================
      const pZeroY = channelHeight - 16;
      const pScaleY = (channelHeight - 34) / 50; // Scale: 0 to 50 cmH2O

      // Header Labels
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('Paw', 14, 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('cmH2O', 45, 16);

      // Numeric telemetry on curve
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText(`Pico: ${metrics.pPeak}  Platô: ${metrics.pPlat}  ΔP: ${metrics.drivingPressure}`, 110, 16);

      // PEEP Reference Dash Line
      const peepY = pZeroY - peep * pScaleY;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, peepY);
      ctx.lineTo(w, peepY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.6)';
      ctx.font = '8px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText(`PEEP ${peep}`, w - 50, peepY - 3);

      // Pmax Alarm Limit Line
      if (pmaxAlarm < 50) {
        const pmaxY = pZeroY - pmaxAlarm * pScaleY;
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.4)';
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(0, pmaxY);
        ctx.lineTo(w, pmaxY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw Pressure Waveform
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.6)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      let isDrawing = false;

      for (let i = 0; i < bufLen; i++) {
        const val = pBuf[i];
        if (val === -999) {
          isDrawing = false;
          continue;
        }
        const x = (i / bufLen) * w;
        const y = pZeroY - val * pScaleY;

        if (!isDrawing) {
          ctx.moveTo(x, y);
          isDrawing = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // ==========================================
      // 2. CHANNEL 2: FLOW (V' / Fluxo) - CYAN
      // ==========================================
      const fZeroY = channelHeight + channelHeight / 2;
      const fScaleY = (channelHeight / 2 - 20) / 75; // Scale: -75 to +75 L/min

      // Header Labels
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('Fluxo', 14, channelHeight + 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('L/min', 55, channelHeight + 16);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText(`Pico Insp: +${flow}  |  Auto-PEEP: ${metrics.autoPeep > 0 ? `+${metrics.autoPeep} cmH2O` : '0'}`, 110, channelHeight + 16);

      // Flow Zero Reference Line
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, fZeroY);
      ctx.lineTo(w, fZeroY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.6)';
      ctx.font = '8px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('0 L/min', w - 45, fZeroY - 3);

      // Draw Flow Waveform
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(34, 211, 238, 0.6)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      isDrawing = false;

      for (let i = 0; i < bufLen; i++) {
        const val = fBuf[i];
        if (val === -999) {
          isDrawing = false;
          continue;
        }
        const x = (i / bufLen) * w;
        const y = fZeroY - val * fScaleY;

        if (!isDrawing) {
          ctx.moveTo(x, y);
          isDrawing = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // ==========================================
      // 3. CHANNEL 3: VOLUME (V) - EMERALD GREEN
      // ==========================================
      const vZeroY = h - 16;
      const vScaleY = (channelHeight - 34) / 750; // Scale: 0 to 750 mL

      // Header Labels
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('Volume', 14, channelHeight * 2 + 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText('mL', 62, channelHeight * 2 + 16);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';
      ctx.fillText(`VTe: ${metrics.effectiveVt} mL (${metrics.effectiveVtKg} mL/kg)  |  VE: ${metrics.minuteVolume} L/min`, 110, channelHeight * 2 + 16);

      // Draw Volume Waveform
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(52, 211, 153, 0.6)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      isDrawing = false;

      for (let i = 0; i < bufLen; i++) {
        const val = vBuf[i];
        if (val === -999) {
          isDrawing = false;
          continue;
        }
        const x = (i / bufLen) * w;
        const y = vZeroY - val * vScaleY;

        if (!isDrawing) {
          ctx.moveTo(x, y);
          isDrawing = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // ==========================================
      // 4. VERTICAL SWEEP ERASE BAR (ICU MONITOR BEAM)
      // ==========================================
      // Glowing vertical line at cursorX
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(cursorX, 0);
      ctx.lineTo(cursorX, h);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Gradient shadow ahead of cursor
      const grad = ctx.createLinearGradient(cursorX, 0, cursorX + 22, 0);
      grad.addColorStop(0, 'rgba(5, 8, 17, 0.95)');
      grad.addColorStop(1, 'rgba(5, 8, 17, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cursorX, 0, 22, h);

      // ==========================================
      // 5. TRIGGER INDICATOR (C / A / S)
      // ==========================================
      const badgeX = w - 42;
      const badgeY = 12;

      ctx.fillStyle = isTriggerBlinking
        ? (triggerType === 'C' ? '#3b82f6' : triggerType === 'A' ? '#eab308' : '#a855f7')
        : '#1e293b';
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, 28, 18, 4);
      ctx.fill();

      ctx.fillStyle = isTriggerBlinking ? '#ffffff' : '#64748b';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(triggerType, badgeX + 14, badgeY + 13);
      ctx.textAlign = 'left';

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [getBuffers, metrics, triggerType, isTriggerBlinking, peep, flow, vt, pmaxAlarm]);

  return (
    <div className="relative w-full h-full min-h-[380px] lg:min-h-[440px] bg-[#050811] rounded-2xl overflow-hidden shadow-2xl border border-slate-800">
      <canvas ref={canvasRef} className="w-full h-full block" />
      
      {/* Live Badge Telemetry */}
      <div className="absolute bottom-2 right-3 flex items-center gap-2 bg-slate-900/80 backdrop-blur px-2.5 py-1 rounded-lg border border-slate-800 text-[10px] font-mono text-slate-400 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
        <span>60 FPS True Sweep</span>
        <span className="text-slate-600">|</span>
        <span>I:E {metrics.ieRatio}</span>
      </div>
    </div>
  );
};
