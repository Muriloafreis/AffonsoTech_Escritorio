import { RotateCcw } from 'lucide-react';
import type { DeskInspectId, StepStatus } from '../types/studio';

interface HeaderProps {
  hasContent: boolean;
  isRunning: boolean;
  step1Status: StepStatus;
  step2Status: StepStatus;
  step3Status: StepStatus;
  step4Status: StepStatus;
  step5Status: StepStatus;
  activeResearcherDesk: 'mesa1a' | 'mesa1b';
  activeScriptDesk: 'mesa2a' | 'mesa2b';
  activeSocialDesk: 'mesa3a' | 'mesa3b';
  unseenEmailCount: number;
  onInspectDesk: (desk: DeskInspectId) => void;
  onReset: () => void;
}

export function Header({
  hasContent,
  isRunning,
  step1Status,
  step2Status,
  step3Status,
  step4Status,
  step5Status,
  activeResearcherDesk,
  activeScriptDesk,
  activeSocialDesk,
  unseenEmailCount,
  onInspectDesk,
  onReset,
}: HeaderProps) {
  const desks: { id: DeskInspectId; label: string; done: boolean; badge?: string }[] = [
    {
      id: 'recepcao',
      label: 'Recepção',
      done: unseenEmailCount === 0,
      badge: unseenEmailCount > 0 ? String(unseenEmailCount) : undefined,
    },
    {
      id: 'mesa1a',
      label: 'Pesq. 1',
      done: step1Status === 'completed' && activeResearcherDesk === 'mesa1a',
    },
    {
      id: 'mesa1b',
      label: 'Pesq. 2',
      done: step1Status === 'completed' && activeResearcherDesk === 'mesa1b',
    },
    {
      id: 'mesa2a',
      label: 'Rot. 1',
      done: step2Status === 'completed' && activeScriptDesk === 'mesa2a',
    },
    {
      id: 'mesa2b',
      label: 'Rot. 2',
      done: step2Status === 'completed' && activeScriptDesk === 'mesa2b',
    },
    {
      id: 'mesa3a',
      label: 'Social 1',
      done: step3Status === 'completed' && activeSocialDesk === 'mesa3a',
    },
    {
      id: 'mesa3b',
      label: 'Social 2',
      done: step3Status === 'completed' && activeSocialDesk === 'mesa3b',
    },
    { id: 'mesa4', label: 'Técnico', done: step4Status === 'completed' },
    { id: 'mesa5', label: 'Comercial', done: step5Status === 'completed' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060A11]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1640px] items-center justify-between gap-4 px-6 py-3.5">
        <span className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
          Escritório <span className="text-cyan-400">Affonso Tech</span>
        </span>

        <nav
          aria-label="Inspecionar estações do escritório"
          className="hidden xl:flex items-center gap-3.5 text-xs font-medium text-slate-400"
        >
          {desks.map((desk) => (
            <button
              key={desk.id}
              type="button"
              onClick={() => onInspectDesk(desk.id)}
              className={`inline-flex items-center gap-1 transition-colors hover:text-cyan-300 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded ${
                desk.done ? 'text-slate-100' : 'text-slate-400'
              }`}
            >
              <span>{desk.label}</span>
              {desk.badge && (
                <span className="font-mono text-[11px] font-semibold text-amber-300">
                  ({desk.badge})
                </span>
              )}
              {desk.done && !desk.badge && (
                <span className="text-xs text-emerald-400" aria-label="Ativo ou concluído">
                  ✓
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onReset}
            disabled={!hasContent || isRunning}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#0D1420] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Limpar Escritório</span>
          </button>
        </div>
      </div>
    </header>
  );
}
