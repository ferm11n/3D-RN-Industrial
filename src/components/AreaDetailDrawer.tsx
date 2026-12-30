import React from 'react';
import {
  X,
  FileSpreadsheet,
  Briefcase,
  Navigation,
  Maximize2,
  Fuel,
  MapPin,
  Route,
  Zap,
  CheckCircle2,
  Building2,
  Activity,
} from 'lucide-react';
import type { AreaFeature, NodeFeature, SelectedEntity } from '../types/gis';
import { formatDecimalCoord, getAreaStatusStyle } from '../utils/geo';

interface AreaDetailDrawerProps {
  selectedEntity: SelectedEntity;
  onClose: () => void;
  onOpenDataRoom: (area: AreaFeature) => void;
  onOpenBusinessDesk: (targetLabel: string, refCode?: string) => void;
  onExploreGround: (area: AreaFeature) => void;
  onFocusNode?: (node: NodeFeature) => void;
  prevSiteLabel?: string;
  nextSiteLabel?: string;
  onPrevSite?: () => void;
  onNextSite?: () => void;
}

export const AreaDetailDrawer: React.FC<AreaDetailDrawerProps> = ({
  selectedEntity,
  onClose,
  onOpenDataRoom,
  onOpenBusinessDesk,
  onExploreGround,
  prevSiteLabel,
  nextSiteLabel,
  onPrevSite,
  onNextSite,
}) => {
  if (!selectedEntity) return null;

  if (selectedEntity.kind === 'node') {
    const node = selectedEntity.feature;
    const p = node.properties;
    const [lon, lat] = node.geometry.coordinates;

    return (
      <aside className="glass-panel pointer-events-auto fixed bottom-4 right-4 top-20 z-20 flex w-96 max-w-[calc(100vw-2rem)] flex-col rounded-xl text-slate-100">
        <div className="flex items-start justify-between gap-3 border-b border-slate-700/60 p-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300 border border-cyan-400/30">
                Nodo Estratégico
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  p.operativo
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                }`}
              >
                {p.operativo ? 'Operativo' : 'En desarrollo'}
              </span>
            </div>
            <h2 className="mt-2 text-base font-bold text-white">{p.nombre}</h2>
            <p className="text-xs text-slate-400">{p.subtitulo}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar ficha"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                <span>Localidad Ref.</span>
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {p.ciudad_referencia}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                <Building2 className="h-3.5 w-3.5 text-amber-400" />
                <span>Cota / Elevación</span>
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
                {p.altitud_m} m s.n.m.
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
              Capacidad e Infraestructura Clave
            </div>
            <p className="mt-1 text-xs font-medium text-slate-100">
              {p.capacidad_clave}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {p.descripcion}
            </p>
          </div>

          {p.telemetry && (
            <div className="rounded-xl border border-amber-400/25 bg-amber-500/5 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  <Activity className="h-3.5 w-3.5" />
                  Telemetría Operativa
                </span>
                <span className="font-mono text-[9px] text-amber-200/80">
                  {p.telemetry.wellCountActive}/{p.telemetry.wellCountTotal} pozos
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {p.telemetry.metrics.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-slate-800/80 bg-slate-950/70 p-2"
                  >
                    <div className="text-[10px] text-slate-400">{m.label}</div>
                    <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-white">
                      {m.value}{' '}
                      <span className="text-[10px] font-normal text-slate-400">
                        {m.unit}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 font-mono text-[9px] text-slate-400">
                * {p.telemetry.updatedLabel}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 font-mono text-[11px] tabular-nums text-slate-400">
            GPS: {formatDecimalCoord(lat, true)} · {formatDecimalCoord(lon, false)}
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-700/60 p-4">
          {onPrevSite && onNextSite && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onPrevSite}
                className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-left transition hover:border-cyan-400/50 hover:bg-slate-800"
              >
                <div className="text-[10px] text-slate-400">Anterior</div>
                <div className="truncate text-xs font-semibold text-white">
                  {prevSiteLabel}
                </div>
              </button>
              <button
                type="button"
                onClick={onNextSite}
                className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-right transition hover:border-cyan-400/50 hover:bg-slate-800"
              >
                <div className="text-[10px] text-slate-400">Siguiente</div>
                <div className="truncate text-xs font-semibold text-white">
                  {nextSiteLabel}
                </div>
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => onOpenBusinessDesk(`Nodo ${p.nombre}`, p.id.toUpperCase())}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-orange-400"
          >
            <Briefcase className="h-4 w-4" />
            <span>Consultar en Mesa de Negocio</span>
          </button>
        </div>
      </aside>
    );
  }

  // Area in offer drawer
  const area = selectedEntity.feature;
  const p = area.properties;
  const statusStyle = getAreaStatusStyle(p.estado);

  return (
    <aside className="glass-panel pointer-events-auto fixed bottom-4 right-4 top-20 z-20 flex w-[25rem] max-w-[calc(100vw-2rem)] flex-col rounded-xl text-slate-100">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-700/60 p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-slate-200 border border-slate-700">
              {p.codigo}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusStyle.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dotClass}`} />
              {p.estado}
            </span>
          </div>
          <h2 className="mt-2 text-base font-bold text-white">{p.nombre}</h2>
          <p className="text-xs text-slate-400">{p.cuenca}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Cerrar ficha del área"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable executive body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Investor KPI cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
              <Maximize2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>Superficie</span>
            </div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums text-white">
              {p.superficie_km2.toLocaleString('es-AR')}{' '}
              <span className="text-xs font-normal text-slate-400">km²</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
              <Fuel className="h-3.5 w-3.5 text-amber-400" />
              <span>Recurso</span>
            </div>
            <div className="mt-1 text-xs font-semibold leading-snug text-white">
              {p.recurso}
            </div>
          </div>
        </div>

        {/* Proximity metrics */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/55 p-3">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Conectividad e Infraestructura Cercana
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2 text-center">
              <MapPin className="mx-auto h-3.5 w-3.5 text-cyan-400" />
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                {p.distancia_ciudad_km} km
              </div>
              <div className="truncate text-[10px] text-slate-400" title={p.ciudad_cercana}>
                {p.ciudad_cercana.split('/')[0].trim()}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2 text-center">
              <Route className="mx-auto h-3.5 w-3.5 text-slate-200" />
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                {p.distancia_ruta_km} km
              </div>
              <div className="truncate text-[10px] text-slate-400">
                {p.ruta_referencia}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2 text-center">
              <Zap className="mx-auto h-3.5 w-3.5 text-yellow-300" />
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                {p.distancia_energia_km} km
              </div>
              <div className="text-[10px] text-slate-400">Red 132 kV</div>
            </div>
          </div>
        </div>

        {/* Executive Summary */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
            Resumen Ejecutivo
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {p.resumen_ejecutivo}
          </p>
          <ul className="mt-2.5 space-y-1.5 border-t border-slate-800/80 pt-2.5">
            {p.destacados.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-[11px] text-slate-300">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 3 Primary Commercial & Field Actions + Prev/Next */}
      <div className="space-y-2 border-t border-slate-700/60 p-4">
        {onPrevSite && onNextSite && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onPrevSite}
              className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-left transition hover:border-cyan-400/50 hover:bg-slate-800"
            >
              <div className="text-[10px] text-slate-400">Anterior</div>
              <div className="truncate text-xs font-semibold text-white">
                {prevSiteLabel}
              </div>
            </button>
            <button
              type="button"
              onClick={onNextSite}
              className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-right transition hover:border-cyan-400/50 hover:bg-slate-800"
            >
              <div className="text-[10px] text-slate-400">Siguiente</div>
              <div className="truncate text-xs font-semibold text-white">
                {nextSiteLabel}
              </div>
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onOpenDataRoom(area)}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Ficha / Data Room</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenBusinessDesk(`${p.codigo} — ${p.nombre}`, p.pliego_ref)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-orange-500 px-3 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-orange-400"
          >
            <Briefcase className="h-4 w-4" />
            <span>Mesa de Negocio</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onExploreGround(area)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
        >
          <Navigation className="h-4 w-4" />
          <span>Bajar al terreno en 4x4</span>
        </button>
      </div>
    </aside>
  );
};
