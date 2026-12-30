import React from 'react';
import {
  Layers,
  MapPin,
  Route,
  Zap,
  Flame,
  Hexagon,
  Tag,
  X,
} from 'lucide-react';
import type { LayerVisibility } from '../types/gis';

interface LayerControlsProps {
  isOpen: boolean;
  layers: LayerVisibility;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onClose: () => void;
}

const LAYER_ITEMS: {
  key: keyof LayerVisibility;
  label: string;
  sublabel: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: 'areas',
    label: 'Áreas en oferta',
    sublabel: 'Polígonos licitatorios EDHIPSA',
    accent: 'text-emerald-400',
    icon: Hexagon,
  },
  {
    key: 'ductos',
    label: 'Ductos troncales',
    sublabel: 'VMOS (crudo) & Gasoducto San Matías',
    accent: 'text-orange-400',
    icon: Flame,
  },
  {
    key: 'rutas',
    label: 'Rutas nacionales',
    sublabel: 'RN 22 · RN 250 · RN 3',
    accent: 'text-slate-200',
    icon: Route,
  },
  {
    key: 'electricidad',
    label: 'Red eléctrica 132 kV',
    sublabel: 'Tendido de alta tensión provincial',
    accent: 'text-yellow-300',
    icon: Zap,
  },
  {
    key: 'nodos',
    label: 'Nodos / Ciudades',
    sublabel: 'Alto Valle a Golfo San Matías y Viedma',
    accent: 'text-cyan-300',
    icon: MapPin,
  },
  {
    key: 'etiquetas',
    label: 'Etiquetas 3D',
    sublabel: 'Rótulos cartográficos sobre el mapa',
    accent: 'text-indigo-300',
    icon: Tag,
  },
];

export const LayerControls: React.FC<LayerControlsProps> = ({
  isOpen,
  layers,
  onToggleLayer,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="glass-panel pointer-events-auto absolute right-4 top-20 z-30 w-80 rounded-xl p-4 text-slate-100">
      <div className="mb-3 flex items-center justify-between border-b border-slate-700/60 pb-2.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-400" />
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
              Capas Geoespaciales
            </h3>
            <p className="text-[11px] text-slate-400">
              Control en tiempo real · Río Negro
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800/80 hover:text-white"
          aria-label="Cerrar panel de capas"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-1.5">
        {LAYER_ITEMS.map(({ key, label, sublabel, accent, icon: Icon }) => {
          const active = layers[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => onToggleLayer(key)}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                active
                  ? 'border-slate-600/60 bg-slate-800/70 hover:bg-slate-800'
                  : 'border-slate-800/70 bg-slate-950/40 opacity-60 hover:opacity-90'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon className={`h-4 w-4 shrink-0 ${accent}`} />
                <div>
                  <div className="text-xs font-medium text-slate-100">{label}</div>
                  <div className="text-[10px] text-slate-400">{sublabel}</div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  active ? 'bg-cyan-500/80' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    active ? 'translate-x-4' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-700/50 pt-2.5 text-[10px] text-slate-400">
        <span>Fuente: GeoJSON EDHIPSA</span>
        <span className="font-mono text-cyan-400/90">EPSG:4326</span>
      </div>
    </div>
  );
};
