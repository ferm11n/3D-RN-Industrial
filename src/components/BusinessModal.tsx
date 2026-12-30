import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  FileText,
  Globe,
  Briefcase,
  CheckCircle2,
  Send,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import type { AreaFeature } from '../types/gis';

export type BusinessModalState =
  | { open: false }
  | { open: true; mode: 'dataroom'; area: AreaFeature }
  | { open: true; mode: 'contact'; targetLabel: string; refCode?: string };

interface BusinessModalProps {
  modal: BusinessModalState;
  onClose: () => void;
  onSwitchToContact: (targetLabel: string, refCode?: string) => void;
}

interface ContactFormValues {
  nombre: string;
  empresa: string;
  email: string;
  telefono: string;
  consulta: string;
}

interface ContactFormErrors {
  nombre?: string;
  empresa?: string;
  email?: string;
  consulta?: string;
}

export const BusinessModal: React.FC<BusinessModalProps> = ({
  modal,
  onClose,
  onSwitchToContact,
}) => {
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [form, setForm] = useState<ContactFormValues>({
    nombre: '',
    empresa: '',
    email: '',
    telefono: '',
    consulta: '',
  });
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);

  useEffect(() => {
    setDownloadFeedback(null);
    setErrors({});
    setSubmittedTicket(null);
    if (modal.open && modal.mode === 'contact') {
      setForm({
        nombre: '',
        empresa: '',
        email: '',
        telefono: '',
        consulta: `Solicito acceso técnico al Data Room y agenda de reunión con Mesa de Negocio EDHIPSA por: ${modal.targetLabel}.`,
      });
    }
  }, [modal]);

  if (!modal.open) return null;

  const handleDownloadGeoJson = (area: AreaFeature) => {
    const fc = {
      type: 'FeatureCollection',
      name: area.properties.pliego_ref,
      features: [area],
    };
    const blob = new Blob([JSON.stringify(fc, null, 2)], {
      type: 'application/geo+json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = area.properties.id.replace(/[^a-z0-9-_]/gi, '_');
    link.download = `${area.properties.codigo}_${slug}.geojson`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadFeedback(
      `Descargado ${area.properties.codigo}_${slug}.geojson (EPSG:4326, listo para QGIS / PostGIS).`
    );
  };

  const handlePlaceholderPackage = (format: 'PDF' | 'KMZ', area: AreaFeature) => {
    setDownloadFeedback(
      `Paquete ${format} oficial (${area.properties.pliego_ref}) en preparación para ronda licitatoria. Podés solicitar la versión preliminar vía Mesa de Negocio.`
    );
  };

  const validateAndSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: ContactFormErrors = {};
    if (form.nombre.trim().length < 2) {
      nextErrors.nombre = 'Ingresá tu nombre completo.';
    }
    if (form.empresa.trim().length < 2) {
      nextErrors.empresa = 'Indicá la empresa u organización.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      nextErrors.email = 'Ingresá un correo corporativo válido.';
    }
    if (form.consulta.trim().length < 10) {
      nextErrors.consulta = 'Detallá brevemente tu consulta técnica o comercial.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const randomCode = Math.floor(1000 + Math.random() * 9000);
    setSubmittedTicket(`EDH-2026-${randomCode}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-panel relative w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-700/70 text-slate-100">
        {modal.mode === 'dataroom' ? (
          <>
            <div className="flex items-start justify-between border-b border-slate-700/60 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300 border border-cyan-400/30">
                    Data Room Técnico
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {modal.area.properties.pliego_ref}
                  </span>
                </div>
                <h2 className="mt-1.5 text-lg font-bold text-white">
                  {modal.area.properties.codigo} — {modal.area.properties.nombre}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                aria-label="Cerrar Data Room"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-5 overflow-y-auto p-6">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Resumen Ejecutivo del Bloque
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {modal.area.properties.resumen_ejecutivo}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[10px] uppercase text-slate-400">Superficie</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                    {modal.area.properties.superficie_km2} km²
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[10px] uppercase text-slate-400">Ciudad Ref.</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                    {modal.area.properties.distancia_ciudad_km} km
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[10px] uppercase text-slate-400">Acceso Vial</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                    {modal.area.properties.distancia_ruta_km} km
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-[10px] uppercase text-slate-400">Red 132 kV</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                    {modal.area.properties.distancia_energia_km} km
                  </div>
                </div>
              </div>

              {/* Downloads */}
              <div>
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Descarga de Documentación y Cartografía
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => handleDownloadGeoJson(modal.area)}
                    className="flex flex-col items-start gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-3.5 text-left transition hover:bg-emerald-500/25"
                  >
                    <div className="flex w-full items-center justify-between">
                      <Globe className="h-4 w-4 text-emerald-300" />
                      <Download className="h-3.5 w-3.5 text-emerald-300" />
                    </div>
                    <div className="text-xs font-semibold text-white">
                      Polígono .GeoJSON
                    </div>
                    <div className="text-[10px] text-emerald-200/80">
                      Descarga inmediata · EPSG:4326
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlaceholderPackage('PDF', modal.area)}
                    className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 p-3.5 text-left transition hover:border-cyan-400/40 hover:bg-slate-800"
                  >
                    <div className="flex w-full items-center justify-between">
                      <FileText className="h-4 w-4 text-cyan-300" />
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                        PLIEGO
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white">
                      Pliego Técnico .PDF
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Bases y condiciones licitatorias
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlaceholderPackage('KMZ', modal.area)}
                    className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 p-3.5 text-left transition hover:border-cyan-400/40 hover:bg-slate-800"
                  >
                    <div className="flex w-full items-center justify-between">
                      <Globe className="h-4 w-4 text-amber-300" />
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                        GIS
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white">
                      Paquete .KMZ
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Google Earth + capas de apoyo
                    </div>
                  </button>
                </div>

                {downloadFeedback && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 p-3 text-xs text-cyan-200">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                    <span>{downloadFeedback}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-700/60 bg-slate-950/50 px-6 py-3.5">
              <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Información oficial preliminar · EDHIPSA Río Negro
              </span>
              <button
                type="button"
                onClick={() =>
                  onSwitchToContact(
                    `${modal.area.properties.codigo} — ${modal.area.properties.nombre}`,
                    modal.area.properties.pliego_ref
                  )
                }
                className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                <Briefcase className="h-3.5 w-3.5" />
                <span>Contactar Mesa de Negocio</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between border-b border-slate-700/60 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300 border border-emerald-400/30">
                    Mesa de Negocio EDHIPSA
                  </span>
                  {modal.refCode && (
                    <span className="font-mono text-[11px] text-slate-400">
                      Ref: {modal.refCode}
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 text-lg font-bold text-white">
                  Solicitud de Reunión &amp; Acceso a Data Room
                </h2>
                <p className="text-xs text-slate-400">
                  Área / Activo seleccionado:{' '}
                  <span className="font-medium text-cyan-300">{modal.targetLabel}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                aria-label="Cerrar Mesa de Negocio"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {submittedTicket ? (
              <div className="space-y-4 p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Consulta registrada en Mesa de Negocio
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    Nuestro equipo comercial y técnico de EDHIPSA responderá a{' '}
                    <span className="font-medium text-cyan-300">{form.email}</span>{' '}
                    dentro de las próximas 24 horas hábiles.
                  </p>
                </div>
                <div className="mx-auto max-w-sm rounded-xl border border-slate-700/80 bg-slate-900/70 p-3 font-mono text-xs">
                  <div className="text-[10px] uppercase text-slate-400">
                    Código de Radicación
                  </div>
                  <div className="mt-1 text-sm font-bold text-emerald-300">
                    {submittedTicket}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {form.empresa} · {modal.targetLabel}
                  </div>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
                  >
                    Volver al Gemelo Digital
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={validateAndSubmit} className="space-y-4 p-6" noValidate>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Nombre y Apellido *
                    </label>
                    <input
                      type="text"
                      value={form.nombre}
                      onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                      placeholder="Ej. María Laura Gómez"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/75 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                    />
                    {errors.nombre && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-400">
                        <AlertCircle className="h-3 w-3" /> {errors.nombre}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Empresa / Fondo *
                    </label>
                    <input
                      type="text"
                      value={form.empresa}
                      onChange={(e) => setForm({ ...form, empresa: e.target.value })}
                      placeholder="Ej. Patagonia Energy Partners"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/75 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                    />
                    {errors.empresa && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-400">
                        <AlertCircle className="h-3 w-3" /> {errors.empresa}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Email corporativo *
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="contacto@empresa.com"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/75 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                    />
                    {errors.email && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-400">
                        <AlertCircle className="h-3 w-3" /> {errors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Teléfono (opcional)
                    </label>
                    <input
                      type="tel"
                      value={form.telefono}
                      onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                      placeholder="+54 9 2920 ..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/75 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Consulta técnica / comercial *
                  </label>
                  <textarea
                    rows={3}
                    value={form.consulta}
                    onChange={(e) => setForm({ ...form, consulta: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950/75 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                  />
                  {errors.consulta && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-400">
                      <AlertCircle className="h-3 w-3" /> {errors.consulta}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Enviar a Mesa de Negocio</span>
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
