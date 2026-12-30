import React from 'react';
import { Activity, Gauge, Droplets, Radio, AlertTriangle } from 'lucide-react';
import type { DisplayMode, NodeFeature } from '../types/gis';

interface TelemetryOverlayProps {
  activeNode: NodeFeature | null;
  distanceKm: number;
  displayMode: DisplayMode;
  onFocusNode: (node: NodeFeature) => void;
}

export const TelemetryOverlay: React.FC<TelemetryOverlayProps> = ({
  activeNode,
  distanceKm,
  displayMode,
  onFocusNode,
}) => {
  if (displayMode !== 'tecnico' || !activeNode || !activeNode.properties.telemetry) {
    return null;
  }

  const telemetry = activeNode.properties.telemetry;

  return (
    <div className="pointer-events-none fixed left-1/2 top-24 z-20 w-[30rem] max-w-[calc(100vw-2rem)] -translate-x-1/2">
      <div className="glass-panel pointer-events-auto rounded-xl border border-amber-400/35 p-3.5 text-slate-100 shadow-[0_0_28px_rgba(245,158,11,0.12)]">
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/60 pb-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold tracking-wide text-white">
                  TELEMETRÍA OPERATIVA · {activeNode.properties.nombre.toUpperCase()}
                </h3>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300 border border-amber-400/30">
                  MOCK DEMO
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                Pozos activos: {telemetry.wellCountActive}/{telemetry.wellCountTotal} · Dist. cámara: {distanceKm.toFixed(1)} km
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onFocusNode(activeNode)}
            className="flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            title="Abrir ficha técnica y enfocar el nodo operativo"
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Ficha</span>
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {telemetry.metrics.map((m) => {
            const statusColor =
              m.status === 'optimo'
                ? 'border-emerald-400/35 text-emerald-300'
                : m.status === 'alerta'
                  ? 'border-amber-400/45 text-amber-300'
                  : 'border-cyan-400/30 text-cyan-300';

            return (
              <div
                key={m.id}
                className={`rounded-lg border bg-slate-950/75 p-2 ${statusColor}`}
              >
                <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-slate-400">
                  <span className="truncate">{m.label}</span>
                  {m.status === 'alerta' ? (
                    <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400" />
                  ) : m.id.includes('pressure') ? (
                    <Gauge className="h-3 w-3 shrink-0 text-cyan-400" />
                  ) : m.id.includes('bsw') ? (
                    <Droplets className="h-3 w-3 shrink-0 text-sky-400" />
                  ) : (
                    <Activity className="h-3 w-3 shrink-0 text-emerald-400" />
                  )}
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                  {m.value}{' '}
                  <span className="text-[10px] font-normal text-slate-400">
                    {m.unit}
                  </span>
                </div>
                {m.delta && (
                  <div className="font-mono text-[9px] text-emerald-400">
                    {m.delta} 24h
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-2 flex items-center justify-between font-mono text-[9px] text-slate-400">
          <span>{telemetry.updatedLabel}</span>
          <span>SCADA Ready · FastAPI / WebSocket</span>
        </div>
      </div>
    </div>
  );
};
