"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";

interface HourRow {
  id: string;
  day_of_week: number;
  is_open: boolean;
  periods: { open: string; close: string }[];
}

const DAYS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

export default function HorariosPage() {
  const [hours, setHours] = useState<HourRow[]>([]);
  const [is24Hours, setIs24Hours] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/client/hours")
      .then((r) => r.json())
      .then((data) => {
        setHours(data.hours || []);
        setIs24Hours(Boolean(data.is24Hours));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    await fetch("/api/client/hours", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hours, is24Hours }),
    });
    setSaving(false);
    setSaved(true);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando horários...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Horários de Funcionamento</h1>
          <p className="text-sm text-slate-400">
            Fora do horário, a IA continua o pré-atendimento e informa quando a equipe retorna.
          </p>
        </div>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> Horários atualizados!
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-white">
              Meu estabelecimento funciona 24 horas por dia.
            </p>
            <p className="text-xs text-slate-400">
              Quando ativado, o agente considera o negócio disponível continuamente.
            </p>
          </div>
          <input
            type="checkbox"
            checked={is24Hours}
            onChange={(e) => setIs24Hours(e.target.checked)}
            className="h-5 w-5 rounded border-slate-700 bg-slate-950 text-emerald-500"
          />
        </label>
      </div>

      {!is24Hours && (
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          {hours.map((h, idx) => (
            <div
              key={h.id}
              className="flex flex-col justify-between gap-3 border-b border-slate-800/80 pb-3 last:border-none last:pb-0 sm:flex-row sm:items-center"
            >
              <label className="flex items-center gap-2.5 text-sm font-medium text-white">
                <input
                  type="checkbox"
                  checked={h.is_open}
                  onChange={(e) => {
                    const next = [...hours];
                    next[idx] = {
                      ...h,
                      is_open: e.target.checked,
                      periods:
                        e.target.checked && h.periods.length === 0
                          ? [{ open: "09:00", close: "18:00" }]
                          : h.periods,
                    };
                    setHours(next);
                  }}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500"
                />
                {DAYS[h.day_of_week]}
              </label>

              {h.is_open ? (
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={h.periods[0]?.open || "09:00"}
                    onChange={(e) => {
                      const next = [...hours];
                      next[idx] = {
                        ...h,
                        periods: [{ open: e.target.value, close: h.periods[0]?.close || "18:00" }],
                      };
                      setHours(next);
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <span className="text-xs text-slate-400">às</span>
                  <input
                    type="time"
                    value={h.periods[0]?.close || "18:00"}
                    onChange={(e) => {
                      const next = [...hours];
                      next[idx] = {
                        ...h,
                        periods: [{ open: h.periods[0]?.open || "09:00", close: e.target.value }],
                      };
                      setHours(next);
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              ) : (
                <span className="text-xs text-slate-500">Fechado</span>
              )}
            </div>
          ))}
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
      >
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        Salvar Horários
      </button>
    </div>
  );
}
