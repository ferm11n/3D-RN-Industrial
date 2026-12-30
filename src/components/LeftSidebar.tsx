import React, { useMemo, useState } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Hexagon,
  MapPin,
  Filter,
  Building2,
  X,
} from 'lucide-react';
import type {
  AreaFeature,
  AreaStatus,
  NodeFeature,
  SelectedEntity,
} from '../types/gis';
import { getAreaStatusStyle } from '../utils/geo';

interface LeftSidebarProps {
  areas: AreaFeature[];
  nodes: NodeFeature[];
  selectedEntity: SelectedEntity;
  onSelectArea: (area: AreaFeature) => void;
  onSelectNode: (node: NodeFeature) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

const STATUS_FILTERS: ('Todos' | AreaStatus)[] = [
  'Todos',
  'Disponible',
  'En evaluación',
  'En producción',
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  areas,
  nodes,
  selectedEntity,
  onSelectArea,
  onSelectNode,
  isCollapsed,
  onToggleCollapse,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | AreaStatus>('Todos');
  const [activeTab, setActiveTab] = useState<'areas' | 'nodos'>('areas');

  const normalizedQuery = query.trim().toLowerCase();

  const filteredAreas = useMemo(() => {
    return areas.filter((area) => {
      const p = area.properties;
      const matchesStatus =
        statusFilter === 'Todos' || p.estado === statusFilter;
      if (!matchesStatus) return false;
      if (!normalizedQuery) return true;
      return (
        p.nombre.toLowerCase().includes(normalizedQuery) ||
        p.codigo.toLowerCase().includes(normalizedQuery) ||
        p.recurso.toLowerCase().includes(normalizedQuery) ||
        p.ciudad_cercana.toLowerCase().includes(normalizedQuery) ||
        p.cuenca.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [areas, statusFilter, normalizedQuery]);

  const filteredNodes = useMemo(() => {
    return nodes.filter((node) => {
      if (!normalizedQuery) return true;
      const p = node.properties;
      return (
        p.nombre.toLowerCase().includes(normalizedQuery) ||
        p.subtitulo.toLowerCase().includes(normalizedQuery) ||
        p.ciudad_referencia.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [nodes, normalizedQuery]);

  if (isCollapsed) {
    return (
      <div className="pointer-events-auto fixed left-4 top-20 z-20">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="glass-panel flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
          title="Expandir explorador de áreas y nodos"
        >
          <Hexagon className="h-4 w-4 text-emerald-400" />
          <span>Áreas &amp; Nodos</span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </button>
      </div>
    );
  }

  return (
    <aside className="glass-panel pointer-events-auto fixed bottom-24 left-4 top-20 z-20 flex w-80 flex-col rounded-xl text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-700/60 px-3.5 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
            Explorador Territorial
          </h2>
          <p className="text-[11px] text-slate-400">
            Ronda licitatoria &amp; nodos estratégicos
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800/80 hover:text-white"
          aria-label="Colapsar panel lateral"
          title="Colapsar panel"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1 border-b border-slate-800/80 p-2">
        <button
          type="button"
          onClick={() => setActiveTab('areas')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
            activeTab === 'areas'
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
              : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Hexagon className="h-3.5 w-3.5" />
          <span>Áreas ({areas.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('nodos')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
            activeTab === 'nodos'
              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/35'
              : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border border-transparent'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          <span>Nodos ({nodes.length})</span>
        </button>
      </div>

      {/* Search input */}
      <div className="px-3 pt-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              activeTab === 'areas'
                ? 'Buscar área, recurso o ciudad...'
                : 'Buscar nodo o localidad...'
            }
            className="w-full rounded-lg border border-slate-700/70 bg-slate-950/70 py-1.5 pl-8 pr-7 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400/60"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Status filters (Areas tab) */}
      {activeTab === 'areas' && (
        <div className="px-3 pt-2">
          <div className="mb-1 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
            <Filter className="h-3 w-3" />
            <span>Estado</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                    active
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700/60 bg-slate-900/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* List content */}
      <div className="mt-2.5 flex-1 space-y-2 overflow-y-auto px-3 pb-3">
        {activeTab === 'areas' ? (
          filteredAreas.length > 0 ? (
            filteredAreas.map((area) => {
              const p = area.properties;
              const statusStyle = getAreaStatusStyle(p.estado);
              const isSelected =
                selectedEntity?.kind === 'area' &&
                selectedEntity.feature.properties.id === p.id;

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectArea(area)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? 'border-cyan-400/60 bg-cyan-500/10 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                      : 'border-slate-800/80 bg-slate-900/55 hover:border-slate-600/80 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-400">
                      {p.codigo}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusStyle.badgeClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${statusStyle.dotClass}`}
                      />
                      {p.estado}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-white">
                    {p.nombre}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {p.recurso}
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-1.5 font-mono text-[10px] tabular-nums text-slate-400">
                    <span>{p.superficie_km2.toLocaleString('es-AR')} km²</span>
                    <span>
                      {p.ciudad_cercana.split('/')[0].trim()} · {p.distancia_ciudad_km} km
                    </span>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-center text-xs text-slate-400">
              No se encontraron áreas con los filtros seleccionados.
            </div>
          )
        ) : filteredNodes.length > 0 ? (
          filteredNodes.map((node) => {
            const p = node.properties;
            const isSelected =
              selectedEntity?.kind === 'node' &&
              selectedEntity.feature.properties.id === p.id;

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectNode(node)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-cyan-400/60 bg-cyan-500/10 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                    : 'border-slate-800/80 bg-slate-900/55 hover:border-slate-600/80 hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Building2 className="h-3.5 w-3.5 text-cyan-400" />
                    {p.nombre}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                      p.operativo
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                    }`}
                  >
                    {p.operativo ? 'Activo' : 'Proyecto'}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {p.subtitulo}
                </div>
                <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-500">
                  <span>{p.ciudad_referencia}</span>
                  <span>Cota {p.altitud_m} m</span>
                </div>
              </button>
            );
          })
        ) : (
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-center text-xs text-slate-400">
            No se encontraron nodos que coincidan con la búsqueda.
          </div>
        )}
      </div>
    </aside>
  );
};
