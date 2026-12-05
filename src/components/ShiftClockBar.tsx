import { FastForward, Loader2, Mail, Moon, Radar, Sun } from 'lucide-react';
import { getActiveReceptionist, getHandoverPhase, isReceptionOpen } from '../lib/schedule';
import type { ShiftType } from '../types/studio';

interface ShiftClockBarProps {
  simDate: Date;
  fastSim: boolean;
  gmailConnected: boolean;
  gmailEmail: string | null;
  unseenEmailCount: number;
  newsCountdownSeconds: number;
  isNewsScanning: boolean;
  onToggleFastSim: () => void;
  onOpenReception: () => void;
  onOpenNewsRadar: () => void;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function ShiftClockBar({
  simDate,
  fastSim,
  gmailConnected,
  gmailEmail,
  unseenEmailCount,
  newsCountdownSeconds,
  isNewsScanning,
  onToggleFastSim,
  onOpenReception,
  onOpenNewsRadar,
}: ShiftClockBarProps) {
  const hour = simDate.getHours();
  const minute = simDate.getMinutes();
  const shift: ShiftType = hour >= 7 && hour < 19 ? 'dia' : 'noite';
  const handover = getHandoverPhase(hour, minute);
  const receptionOpen = isReceptionOpen(hour, minute);
  const activeReceptionist = getActiveReceptionist(hour, minute);

  const formattedTime = simDate.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const receptionTitle = !receptionOpen
    ? 'Recepção Fechada (21h–07h)'
    : activeReceptionist === 'recepcao1'
    ? 'Recepcionista 1 no Balcão'
    : 'Recepcionista 2 no Balcão';

  const receptionSubtitle = !receptionOpen
    ? unseenEmailCount > 0
      ? `${unseenEmailCount} e-mail(s) em fila até 07h00`
      : 'Descansando no apê · retorna às 07h00'
    : unseenEmailCount > 0
    ? `${unseenEmailCount} não visto(s) na fila`
    : gmailConnected
    ? `Inbox Zero · Gmail (${gmailEmail ?? 'Conectado'})`
    : 'Inbox Zero · Monitorando e-mails inéditos';

  return (
    <section
      aria-label="Relógio em tempo real, escala de turnos e radar de notícias"
      className="mx-auto flex w-full max-w-[1640px] flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800/90 bg-[#0B111C] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-lg font-semibold tabular-nums tracking-tight text-slate-50">
            {formattedTime}
          </span>
          <span className="text-slate-700" aria-hidden="true">
            ·
          </span>
          {handover !== 'none' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 whitespace-nowrap">
              <span>
                {handover === 'to-dia'
                  ? 'Passagem de Plantão (06h50 ➔ Dia)'
                  : 'Passagem de Plantão (18h50 ➔ Noite)'}
              </span>
            </span>
          ) : shift === 'dia' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 whitespace-nowrap">
              <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>Turno Dia 12x36 (07h–19h)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 whitespace-nowrap">
              <Moon className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>Turno Noite 12x36 (19h–07h)</span>
            </span>
          )}
        </div>

        <span className="hidden sm:inline text-slate-700" aria-hidden="true">
          |
        </span>

        <button
          type="button"
          onClick={onToggleFastSim}
          aria-pressed={fastSim}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            fastSim
              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-700/80 bg-[#070C14] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300'
          }`}
        >
          <FastForward
            className={`h-3.5 w-3.5 ${fastSim ? 'text-cyan-300' : 'text-slate-400'}`}
            aria-hidden="true"
          />
          <span>Modo Simulação Rápida (1 min = 1 hora)</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onOpenNewsRadar}
          className="flex items-center gap-2.5 rounded-xl border border-slate-800/90 bg-[#0B111C] px-4 py-2.5 text-left transition-colors hover:border-cyan-500/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {isNewsScanning ? (
            <Loader2 className="h-4 w-4 animate-spin text-cyan-400 shrink-0" aria-hidden="true" />
          ) : (
            <Radar className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
          )}
          <div className="flex flex-col">
            <span className="text-xs font-medium text-slate-400 whitespace-nowrap">
              {isNewsScanning ? 'Varredura Web Ativa' : 'Próxima busca de notícias em:'}
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-cyan-300 whitespace-nowrap">
              {isNewsScanning
                ? 'Pesquisador buscando destaques...'
                : formatCountdown(newsCountdownSeconds)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenReception}
          className="flex items-center gap-3 rounded-xl border border-slate-800/90 bg-[#0B111C] px-4 py-2.5 text-left transition-colors hover:border-cyan-500/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Mail
            className={`h-4 w-4 shrink-0 ${
              !receptionOpen
                ? 'text-slate-400'
                : unseenEmailCount > 0
                ? 'text-amber-400'
                : gmailConnected
                ? 'text-emerald-400'
                : 'text-cyan-400'
            }`}
            aria-hidden="true"
          />
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">
              {receptionTitle}
            </span>
            <span
              className={`text-xs whitespace-nowrap ${
                !receptionOpen
                  ? 'text-slate-400'
                  : unseenEmailCount > 0
                  ? 'text-amber-300'
                  : gmailConnected
                  ? 'text-emerald-300'
                  : 'text-slate-400'
              }`}
            >
              {receptionSubtitle}
            </span>
          </div>
        </button>
      </div>
    </section>
  );
}
