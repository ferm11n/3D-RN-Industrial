import React, { useState } from 'react';
import {
  Compass,
  Sun,
  Moon,
  Layers,
  Plane,
  Car,
  Globe2,
  Cpu,
  Briefcase,
  Plus,
  Minus,
  ChevronRight,
  Keyboard,
  X,
  FolderKanban,
} from 'lucide-react';
import type { AreaStatus, CameraTelemetry, DisplayMode } from '../types/gis';
import type { PlayMode } from './WorldCanvas';
import { formatDecimalCoord } from '../utils/geo';

export type BottomFilter = 'Todos' | AreaStatus | 'Nodos';

interface FilterOption {
  key: BottomFilter;
  label: string;
  count: number;
  dotColor?: string;
}

interface GameHudProps {
  playMode: PlayMode;
  onChangePlayMode: (mode: PlayMode) => void;
  isNight: boolean;
  onToggleDayNight: () => void;
  displayMode: DisplayMode;
  onToggleDisplayMode: () => void;
  layersOpen: boolean;
  onToggleLayers: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onNextSite: () => void;
  onOpenBusinessDesk: () => void;
  telemetry: CameraTelemetry;
  speedKmh: number;
  activeFilter: BottomFilter;
  filterOptions: FilterOption[];
  onChangeFilter: (f: BottomFilter) => void;
  hasRightDrawer: boolean;
}

export const GameHud: React.FC<GameHudProps> = ({
  playMode,
  onChangePlayMode,
  isNight,
  onToggleDayNight,
  displayMode,
  onToggleDisplayMode,
  layersOpen,
  onToggleLayers,
  sidebarOpen,
  onToggleSidebar,
  onZoomIn,
  onZoomOut,
  onNextSite,
  onOpenBusinessDesk,
  telemetry,
  speedKmh,
  activeFilter,
  filterOptions,
  onChangeFilter,
  hasRightDrawer,
}) => {
  const [showKeyGuide, setShowKeyGuide] = useState(true);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
      {/* TOP BAR — Clean game-style pill controls */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        {/* Left Brand + Mode Switcher */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-[#12142b]/85 px-4 py-1.5 backdrop-blur-md shadow-lg">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/35">
              <Compass className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold tracking-wider text-white">
                  EDHIPSA
                </span>
                <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 font-mono text-[9px] font-semibold text-emerald-300">
                  RÍO NEGRO 3D
                </span>
              </div>
              <p className="text-[10px] text-slate-300/80">
                Corredor Energético &amp; Data Room
              </p>
            </div>
          </div>

          {/* Vehicle / Camera Mode Pill Switcher */}
          <div className="flex items-center gap-1 rounded-full border border-white/15 bg-[#12142b]/85 p-1 backdrop-blur-md shadow-lg">
            <button
              type="button"
              onClick={() => onChangePlayMode('helicopter')}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                playMode === 'helicopter'
                  ? 'bg-cyan-400 text-slate-950 shadow'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <Plane className="h-3.5 w-3.5" />
              <span>Helicóptero</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePlayMode('ground4x4')}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                playMode === 'ground4x4'
                  ? 'bg-emerald-400 text-slate-950 shadow'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              <span>4x4 Terreno</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePlayMode('aerial')}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                playMode === 'aerial'
                  ? 'bg-white text-slate-950 shadow'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span>Vista aérea</span>
            </button>
          </div>
        </div>

        {/* Right Pill Controls (inspired by reference screenshots: Proyectos, Mesa de Negocio, Noche, Capas, - / +) */}
        <div
          className={`pointer-events-auto flex flex-wrap items-center gap-1.5 transition-all ${
            hasRightDrawer ? 'mr-[25rem] hidden xl:flex' : ''
          }`}
        >
          <button
            type="button"
            onClick={onToggleSidebar}
            className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
              sidebarOpen
                ? 'border-cyan-400/60 bg-cyan-500/25 text-white'
                : 'border-white/15 bg-[#12142b]/82 text-slate-100 hover:bg-[#1d2147]'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5 text-cyan-300" />
            <span>Proyectos</span>
          </button>

          <button
            type="button"
            onClick={onOpenBusinessDesk}
            className="flex items-center gap-1.5 rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg transition hover:bg-orange-400"
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Mesa de Negocio</span>
          </button>

          <button
            type="button"
            onClick={onToggleDisplayMode}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
              displayMode === 'tecnico'
                ? 'border-amber-400/50 bg-amber-500/25 text-amber-100'
                : 'border-white/15 bg-[#12142b]/82 text-slate-200 hover:bg-[#1d2147]'
            }`}
            title="Alternar Modo Técnico (telemetría operativa) / Modo Comercial"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>{displayMode === 'tecnico' ? 'Técnico' : 'Comercial'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDayNight}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#12142b]/82 px-3 py-1.5 text-xs font-semibold text-slate-100 backdrop-blur-md transition hover:bg-[#1d2147]"
          >
            {isNight ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-300" />
                <span>Día</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-300" />
                <span>Noche</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLayers}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
              layersOpen
                ? 'border-cyan-400/60 bg-cyan-500/25 text-white'
                : 'border-white/15 bg-[#12142b]/82 text-slate-100 hover:bg-[#1d2147]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-cyan-300" />
            <span>Capas</span>
          </button>

          {/* Zoom - / + pill */}
          <div className="flex items-center overflow-hidden rounded-full border border-white/15 bg-[#12142b]/82 backdrop-blur-md">
            <button
              type="button"
              onClick={onZoomOut}
              className="px-2.5 py-1.5 text-slate-200 transition hover:bg-white/10 hover:text-white"
              aria-label="Alejar cámara"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <div className="h-4 w-px bg-white/15" />
            <button
              type="button"
              onClick={onZoomIn}
              className="px-2.5 py-1.5 text-slate-200 transition hover:bg-white/10 hover:text-white"
              aria-label="Acercar cámara"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* MIDDLE LEFT — GAME KEYBOARD CONTROLS CARD (just like screenshot #1!) */}
      <div className="pointer-events-none flex flex-1 items-end justify-start pb-4">
        {!sidebarOpen && (
          <div className="pointer-events-auto">
            {showKeyGuide ? (
              <div className="w-56 rounded-2xl border border-white/15 bg-[#14142b]/82 p-3 text-slate-100 backdrop-blur-md shadow-xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                    <Keyboard className="h-3.5 w-3.5 text-cyan-300" />
                    Controles ({playMode === 'helicopter' ? 'Vuelo' : playMode === 'ground4x4' ? '4x4' : 'Aérea'})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowKeyGuide(false)}
                    className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                    aria-label="Ocultar controles"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
                  <div className="rounded-lg border border-white/15 bg-white/5 py-1.5 text-slate-300">
                    <div className="font-bold text-white">Q</div>
                    <div className="text-[9px] text-slate-400">Bajar</div>
                  </div>
                  <div className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 py-1.5">
                    <div className="font-bold text-white">W</div>
                    <div className="text-[9px] text-cyan-200">Avanzar</div>
                  </div>
                  <div className="rounded-lg border border-white/15 bg-white/5 py-1.5 text-slate-300">
                    <div className="font-bold text-white">E</div>
                    <div className="text-[9px] text-slate-400">Subir</div>
                  </div>
                  <div className="rounded-lg border border-white/15 bg-white/5 py-1.5">
                    <div className="font-bold text-white">A</div>
                    <div className="text-[9px] text-slate-400">Izq</div>
                  </div>
                  <div className="rounded-lg border border-white/15 bg-white/5 py-1.5">
                    <div className="font-bold text-white">S</div>
                    <div className="text-[9px] text-slate-400">Atrás</div>
                  </div>
                  <div className="rounded-lg border border-white/15 bg-white/5 py-1.5">
                    <div className="font-bold text-white">D</div>
                    <div className="text-[9px] text-slate-400">Der</div>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onChangePlayMode(
                        playMode === 'helicopter' ? 'ground4x4' : 'helicopter'
                      )
                    }
                    className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-center text-[10px] font-medium text-slate-200 transition hover:bg-white/15"
                  >
                    <span className="font-mono font-bold text-emerald-300">G</span>{' '}
                    {playMode === 'helicopter' ? 'Bajar a 4x4' : 'Helicóptero'}
                  </button>
                  <button
                    type="button"
                    onClick={onNextSite}
                    className="flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-[10px] font-medium text-slate-200 transition hover:bg-white/15"
                  >
                    <span className="font-mono font-bold text-cyan-300">N</span> Siguiente
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>

                {/* Mini Flight / 4x4 Telemetry strip */}
                <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[10px] tabular-nums text-slate-300">
                  <span>HDG {String(Math.round(telemetry.headingDeg)).padStart(3, '0')}°</span>
                  <span>{speedKmh} km/h</span>
                  <span>{Math.round(telemetry.altitudeFt)} ft</span>
                </div>
                <div className="mt-0.5 truncate font-mono text-[9px] tabular-nums text-slate-400">
                  {telemetry.nearestCity} · {formatDecimalCoord(telemetry.cameraLat, true)} {formatDecimalCoord(telemetry.cameraLon, false)}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowKeyGuide(true)}
                className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#14142b]/82 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md hover:bg-[#1e1f45]"
              >
                <Keyboard className="h-3.5 w-3.5 text-cyan-300" />
                <span>Controles</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM CENTER — STATUS FILTER PILL BAR (inspired directly by reference screenshots!) */}
      <footer className="pointer-events-none flex items-center justify-center">
        <div
          className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#121329]/85 p-1.5 backdrop-blur-md shadow-2xl transition-all ${
            hasRightDrawer ? 'xl:mr-[24rem]' : ''
          }`}
        >
          {filterOptions.map((opt) => {
            const active = activeFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onChangeFilter(opt.key)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-slate-950 shadow'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {opt.dotColor && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: opt.dotColor }}
                  />
                )}
                <span>{opt.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
