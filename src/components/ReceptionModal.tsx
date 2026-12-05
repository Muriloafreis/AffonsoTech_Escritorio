import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Braces,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  MessageSquareText,
  Moon,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { getAgentScheduleStatus, getDeskAvailabilityInfo } from '../lib/schedule';
import type {
  EmailTriageResult,
  GmailMessageSummary,
  QueuedEmail,
  StepStatus,
} from '../types/studio';

export type ReceptionHandoffKind = 'research' | 'tech' | 'commercial';

interface ReceptionModalProps {
  geminiModel: string;
  isOpen: boolean;
  simHour: number;
  simMinute: number;
  receptionOpen: boolean;
  activeReceptionist: 'recepcao1' | 'recepcao2' | null;
  gmailConnected: boolean;
  gmailEmail: string | null;
  gmailMessages: GmailMessageSummary[];
  emailQueue: QueuedEmail[];
  isFetchingInbox: boolean;
  isTriagingQueue: boolean;
  triageStatus: StepStatus;
  inboxError: string | null;
  triageError: string | null;
  reverifyFeedback: string | null;
  manualEmergencyNotice: string | null;
  onClose: () => void;
  onConnectGmail: () => Promise<void>;
  onDisconnectGmail: () => Promise<void>;
  onRefreshInbox: () => Promise<void>;
  onGenerateRandomUnseen: () => Promise<void>;
  onSimulatePresetEmail: (preset: {
    id: string;
    kind: ReceptionHandoffKind;
    sender: string;
    subject: string;
    body: string;
  }) => Promise<void>;
  onEnqueueManualEmail: (sender: string, subject: string, body: string) => Promise<void>;
  onTriageQueuedEmail: (emailId: string) => Promise<void>;
  onReverifyQueue: () => Promise<void>;
  onHandoffProcessedEmail: (email: QueuedEmail) => void;
}

interface SimulatedEmailPreset {
  id: string;
  kind: ReceptionHandoffKind;
  buttonLabel: string;
  sender: string;
  subject: string;
  body: string;
}

const SIMULATED_EMAIL_PRESETS: SimulatedEmailPreset[] = [
  {
    id: 'cve-news',
    kind: 'research',
    buttonLabel: 'Simular E-mail: Nova Notícia / Alerta CVE Tech',
    sender: 'alertas@cert-seguranca.org.br',
    subject: 'Alerta Crítico CVE-2026-4108: Falha em roteadores Wi-Fi domésticos e corporativos',
    body: 'Boletim de Segurança: Foi divulgada hoje uma vulnerabilidade crítica (CVE-2026-4108) afetando roteadores Wi-Fi populares usados por pequenas empresas e residências. A falha permite alteração remota de DNS sem senha caso o gerenciamento remoto esteja ativado. Recomenda-se atualizar o firmware imediatamente e desativar acesso externo ao painel.',
  },
  {
    id: 'quote-tech',
    kind: 'tech',
    buttonLabel: 'Simular E-mail: Pedido de Orçamento (PC/Impressora)',
    sender: 'carlos.escritorio@contabilidade.com.br',
    subject: 'Orçamento urgente: Impressora Epson L3250 e notebook aquecendo muito',
    body: 'Olá equipe da Affonso Tech! Nossa impressora Epson L3250 começou a puxar 3 folhas juntas e a tinta preta está saindo toda falhada mesmo após limpeza pelo software. Também temos um notebook Dell que está desligando sozinho quando abrimos planilhas pesadas. Conseguem avaliar e passar orçamento?',
  },
  {
    id: 'commercial-general',
    kind: 'commercial',
    buttonLabel: 'Simular E-mail: Dúvida Comercial / Geral',
    sender: 'marina.gestao@clinicaexemplo.com.br',
    subject: 'Dúvida sobre contrato mensal de manutenção preventiva para 8 computadores',
    body: 'Boa tarde! Gostaria de saber como funciona o plano mensal de suporte preventivo da Affonso Tech para nossa clínica (temos 8 computadores e 2 impressoras tanque de tinta), prazo de atendimento presencial e valores aproximados para fecharmos este mês.',
  },
];

export function inferHandoffKind(triage: EmailTriageResult): ReceptionHandoffKind {
  const dest = triage.departamentoDestino.toLowerCase();
  const cat = triage.categoria.toLowerCase();
  if (
    dest.includes('01') ||
    dest.includes('pesquis') ||
    cat.includes('notícia') ||
    cat.includes('noticia') ||
    cat.includes('cve') ||
    cat.includes('alerta') ||
    cat.includes('segurança') ||
    cat.includes('conteúdo')
  ) {
    return 'research';
  }
  if (
    dest.includes('04') ||
    dest.includes('técnico') ||
    dest.includes('tecnico') ||
    cat.includes('orçamento técnico') ||
    cat.includes('suporte')
  ) {
    return 'tech';
  }
  return 'commercial';
}

export function ReceptionModal({
  geminiModel,
  isOpen,
  simHour,
  simMinute,
  receptionOpen,
  activeReceptionist,
  gmailConnected,
  gmailEmail,
  gmailMessages,
  emailQueue,
  isFetchingInbox,
  isTriagingQueue,
  triageStatus,
  inboxError,
  triageError,
  reverifyFeedback,
  manualEmergencyNotice,
  onClose,
  onConnectGmail,
  onDisconnectGmail,
  onRefreshInbox,
  onGenerateRandomUnseen,
  onSimulatePresetEmail,
  onEnqueueManualEmail,
  onTriageQueuedEmail,
  onReverifyQueue,
  onHandoffProcessedEmail,
}: ReceptionModalProps) {
  const [manualSender, setManualSender] = useState('');
  const [manualSubject, setManualSubject] = useState('');
  const [emailText, setEmailText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedJsonId, setCopiedJsonId] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const rec1Status = getAgentScheduleStatus('recepcao1', simHour, simMinute);
  const rec2Status = getAgentScheduleStatus('recepcao2', simHour, simMinute);
  const receptionAvailability = getDeskAvailabilityInfo('recepcao', simHour, simMinute);

  const unseenEmails = emailQueue.filter((item) => item.status === 'unseen');
  const processedEmails = emailQueue.filter((item) => item.status === 'processed');
  const processedIds = new Set(processedEmails.map((p) => p.id));

  const receptionBannerText = !receptionOpen
    ? 'Recepção em Plantão (21h00–07h00) · Fila protegida / Acionamento direto ativo'
    : receptionAvailability.shortLabel;

  const handleSignInClick = async () => {
    setIsSigningIn(true);
    try {
      await onConnectGmail();
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleManualSubmit = async () => {
    if (emailText.trim().length < 5 || isTriagingQueue) return;
    await onEnqueueManualEmail(
      manualSender.trim() || 'contato@cliente.com.br',
      manualSubject.trim() || 'E-mail manual enviado para triagem',
      emailText.trim(),
    );
    setEmailText('');
    setManualSubject('');
    setManualSender('');
  };

  const handleCopyReply = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const handleCopyJson = async (email: QueuedEmail) => {
    if (!email.triage) return;
    try {
      const payload = {
        studio: 'Affonso Tech',
        desk: 'recepcao',
        event: 'email_triage_output',
        emailId: email.id,
        status: email.status,
        sender: email.sender,
        subject: email.subject,
        processedAt: email.processedAt ?? new Date().toISOString(),
        triage: email.triage,
      };
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedJsonId(email.id);
      setTimeout(() => setCopiedJsonId(null), 2000);
    } catch {
      setCopiedJsonId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reception-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-700/90 bg-[#0B111C] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs font-medium text-cyan-400">
              Escala 8h Intercalada (07h–21h) · {receptionBannerText}
            </span>
            <h2
              id="reception-modal-title"
              className="font-display text-lg font-semibold text-slate-50 truncate"
            >
              Recepção, Fila de E-mails &amp; Deduplicação (Inbox Zero)
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel da recepção"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status da Escala + Contador de Fila Não Vista */}
          <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#070C14] p-4">
              <p className="text-xs font-medium text-slate-400">E-mails não vistos na fila</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
                {unseenEmails.length}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {unseenEmails.length === 0
                  ? 'Inbox Zero — nada pendente'
                  : receptionOpen
                  ? 'Prontos para triagem imediata'
                  : 'Em fila aguardando retorno às 07h00'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070C14] p-4">
              <p className="text-xs font-medium text-slate-400">Já processados (Deduplicados)</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-300">
                {processedEmails.length}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Ignorados automaticamente em novas leituras
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070C14] p-4 space-y-1.5">
              <p className="text-xs font-medium text-slate-400">Escala &amp; Cobertura Recepção</p>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200">Recep. 1 (07h–16h)</span>
                <span className="font-semibold text-cyan-300">{rec1Status}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200">Recep. 2 (12h–21h)</span>
                <span className="font-semibold text-sky-300">{rec2Status}</span>
              </div>
              <p className="pt-1 border-t border-slate-800/80 text-[11px] leading-snug text-slate-400">
                {receptionAvailability.detailMessage}
              </p>
            </div>
          </section>

          {/* Status da Chamada Gemini (Agente Recepção) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070C14] px-4 py-2.5 text-xs">
            <span className="text-slate-400">
              Agente Recepção · Modelo IA:{' '}
              <code className="font-mono font-semibold text-cyan-300">{geminiModel}</code>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                triageStatus === 'running'
                  ? 'text-cyan-300'
                  : triageStatus === 'completed'
                  ? 'text-emerald-400'
                  : triageStatus === 'error'
                  ? 'text-rose-400'
                  : 'text-slate-400'
              }`}
            >
              {triageStatus === 'running' && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              {triageStatus === 'completed' && (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {triageStatus === 'error' && (
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                Estado:{' '}
                {triageStatus === 'running'
                  ? 'Chamando API Gemini...'
                  : triageStatus === 'completed'
                  ? 'Concluído'
                  : triageStatus === 'error'
                  ? 'Erro de API'
                  : 'Aguardando e-mail'}
              </span>
            </span>
          </div>

          {!receptionOpen && (
            <div className="flex items-start gap-3 rounded-xl border border-slate-700/80 bg-[#070E18] p-4 text-xs text-slate-200">
              <Moon className="mt-0.5 h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-slate-100">
                  Fora do horário da Recepção (21h00 às 07h00)
                </p>
                <p className="text-slate-400 leading-relaxed">
                  As duas recepcionistas estão descansando no mini apartamento. Novos e-mails entram na fila com status <strong className="text-amber-300">Não visto</strong> e serão triados automaticamente às <strong className="text-cyan-300">07h00</strong> (ou ao clicar em &ldquo;Triar Agora&rdquo; em um item da fila).
                </p>
              </div>
            </div>
          )}

          {/* Status & Google Sign-In for Gmail */}
          <section className="rounded-xl border border-slate-800 bg-[#070C14] p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Mail
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    gmailConnected ? 'text-emerald-400' : 'text-cyan-400'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {gmailConnected
                      ? `Monitorando Caixa de Entrada (Gmail) — ${gmailEmail}`
                      : 'Monitorando Caixa de Entrada (Gmail) — Conectar ou Simular'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {gmailConnected
                      ? 'E-mails inéditos do Gmail entram automaticamente na fila; IDs já triados são ignorados.'
                      : 'Conecte sua conta Google para ler e-mails reais, ou gere e-mails inéditos abaixo.'}
                  </p>
                </div>
              </div>

              {gmailConnected ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onRefreshInbox}
                    disabled={isFetchingInbox}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1420] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isFetchingInbox ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Atualizar Gmail</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnectGmail}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1420] px-3 py-2 text-xs font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sair</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSignInClick}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-2.5 rounded-lg border border-slate-300/20 bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>{isSigningIn ? 'Conectando...' : 'Sign in with Google'}</span>
                </button>
              )}
            </div>

            {inboxError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-950/25 p-3 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
                <span>{inboxError}</span>
              </div>
            )}

            {gmailConnected && gmailMessages.length > 0 && (
              <div className="mt-4 border-t border-slate-800 pt-3">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-cyan-400">
                  <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Últimos e-mails sincronizados do Gmail</span>
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {gmailMessages.map((msg) => {
                    const alreadyProcessed = processedIds.has(msg.id);
                    return (
                      <div
                        key={msg.id}
                        className="rounded-lg border border-slate-800 bg-[#0B111C] p-2.5 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-slate-100">
                            {msg.subject}
                          </p>
                          <span
                            className={`text-[11px] font-medium whitespace-nowrap ${
                              alreadyProcessed ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {alreadyProcessed ? 'Já processado' : 'Não visto'}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-400">{msg.from}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Ações de Teste: Aleatório + 3 Simulações + Reverificar Caixa */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Gerar E-mails Inéditos &amp; Testar Deduplicação
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isTriagingQueue}
                  onClick={() => void onGenerateRandomUnseen()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Simular Chegada de Novo E-mail</span>
                </button>

                <button
                  type="button"
                  disabled={isTriagingQueue}
                  onClick={() => void onReverifyQueue()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070C14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Reverificar Caixa (Testar Inbox Zero)</span>
                </button>
              </div>
            </div>

            {reverifyFeedback && (
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/20 px-4 py-2.5 text-xs text-emerald-200">
                {reverifyFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {SIMULATED_EMAIL_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isTriagingQueue}
                  onClick={() => void onSimulatePresetEmail(preset)}
                  className="flex items-start gap-2 rounded-lg border border-slate-800 bg-[#070C14] p-3 text-left text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50"
                >
                  {preset.kind === 'research' ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
                  ) : preset.kind === 'tech' ? (
                    <Wrench className="mt-0.5 h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <MessageSquareText className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                  <span className="leading-snug">{preset.buttonLabel}</span>
                </button>
              ))}
            </div>
          </section>

          {manualEmergencyNotice && (
            <div
              role="status"
              className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs font-medium text-amber-200"
            >
              {manualEmergencyNotice}
            </div>
          )}

          {triageError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-950/25 p-4 text-sm text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-rose-300">
                  Erro de API na Recepção ({geminiModel})
                </p>
                <p className="mt-1 text-xs leading-relaxed">{triageError}</p>
              </div>
            </div>
          )}

          {/* Fila de E-mails Não Vistos */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                Fila de Entrada — Não Vistos ({unseenEmails.length})
              </h3>
              {isTriagingQueue && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Recepção triando e-mail inédito...</span>
                </span>
              )}
            </div>

            {unseenEmails.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-[#070C14] p-4 text-xs text-slate-400">
                Inbox Zero! Nenhum e-mail não visto pendente na fila.
              </div>
            ) : (
              <div className="space-y-2.5">
                {unseenEmails.map((email) => (
                  <article
                    key={email.id}
                    className="rounded-xl border border-amber-500/35 bg-[#0B121E] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Não visto</span>
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className="font-mono text-[11px] text-slate-400">
                            ID: {email.id}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-400">{email.sender}</span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-100">
                          {email.subject}
                        </h4>
                      </div>

                      <button
                        type="button"
                        disabled={isTriagingQueue}
                        onClick={() => void onTriageQueuedEmail(email.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 disabled:opacity-50 shrink-0"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {receptionOpen ? 'Triar Agora' : 'Triagem Manual de Emergência'}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300 line-clamp-3">
                      {email.body}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Manual Email Triage Input */}
          <section className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#070C14] p-4">
            <label
              htmlFor="reception-email-text"
              className="text-sm font-semibold text-slate-100"
            >
              Inserir Novo E-mail Manual na Fila
            </label>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={manualSender}
                onChange={(e) => setManualSender(e.target.value)}
                placeholder="Remetente (ex: cliente@empresa.com.br)"
                className="rounded-lg border border-slate-700/80 bg-[#060A11] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <input
                type="text"
                value={manualSubject}
                onChange={(e) => setManualSubject(e.target.value)}
                placeholder="Assunto do e-mail"
                className="rounded-lg border border-slate-700/80 bg-[#060A11] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <textarea
              id="reception-email-text"
              rows={3}
              value={emailText}
              onChange={(e) => setEmailText(e.target.value)}
              placeholder="Cole aqui o texto completo de um e-mail recebido para a Recepção triar (se colar o mesmo texto já processado, ele será ignorado pela regra Inbox Zero)..."
              className="w-full resize-y rounded-lg border border-slate-700/80 bg-[#060A11] px-3.5 py-2.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
            />

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => void handleManualSubmit()}
                disabled={emailText.trim().length < 5 || isTriagingQueue}
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enviar à Fila de Triagem</span>
              </button>
            </div>
          </section>

          {/* Histórico de E-mails Já Processados (Ignorados na Nova Leitura) */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-100">
              Histórico Já Processado ({processedEmails.length})
            </h3>

            {processedEmails.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nenhum e-mail foi processado nesta sessão ainda.
              </p>
            ) : (
              <div className="space-y-3">
                {processedEmails.map((email) => (
                  <article
                    key={email.id}
                    className="rounded-xl border border-slate-800 bg-[#070E18] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Já triado — ignorado na nova leitura</span>
                          </span>
                          {(email.skippedCount ?? 0) > 0 && (
                            <span className="font-mono text-[11px] text-slate-400">
                              ({email.skippedCount}x ignorado)
                            </span>
                          )}
                          <span className="text-slate-600">·</span>
                          <span className="font-mono text-[11px] text-slate-400">
                            ID: {email.id}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-100">
                          {email.subject}
                        </h4>
                        <p className="text-xs text-slate-400">
                          De: {email.sender} · Encaminhado para:{' '}
                          <strong className="text-cyan-300">
                            {email.routedTo ?? email.triage?.departamentoDestino}
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopyJson(email)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B111C] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
                        >
                          {copiedJsonId === email.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                              <span className="text-emerald-300">JSON Copiado!</span>
                            </>
                          ) : (
                            <>
                              <Braces className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                              <span>Copiar JSON / Webhook</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onHandoffProcessedEmail(email);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                        >
                          <span>Reabrir na Mesa</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {email.triage && (
                      <div className="space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-cyan-300">
                              Decisão: {email.triage.categoria}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="font-medium text-amber-300">
                              Urgência: {email.triage.urgencia}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400">
                            Agente IA: {email.triage.trace?.agentName ?? 'Recepção'} ({email.triage.modelUsed ?? geminiModel})
                          </span>
                        </div>
                        {email.triage.trace && (
                          <div className="rounded-lg border border-cyan-500/25 bg-[#060C15] px-3 py-2 text-[11px] text-slate-300 space-y-0.5">
                            <p>
                              <strong className="text-cyan-300">Executor:</strong>{' '}
                              {email.triage.trace.agentName} ({email.triage.trace.coverageStatus ?? 'Em turno'}) ·{' '}
                              <strong className="text-slate-400">Handoff:</strong>{' '}
                              {email.triage.trace.handoffTarget ?? email.routedTo}
                            </p>
                          </div>
                        )}
                        {email.whatsappEscalation && (
                          <div
                            className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium ${
                              email.whatsappEscalation.status === 'sent'
                                ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-300'
                                : email.whatsappEscalation.status === 'unconfigured'
                                ? 'border-amber-500/35 bg-amber-950/25 text-amber-300'
                                : email.whatsappEscalation.status === 'error'
                                ? 'border-rose-500/35 bg-rose-950/25 text-rose-300'
                                : 'border-cyan-500/35 bg-cyan-950/25 text-cyan-200'
                            }`}
                          >
                            WhatsApp Comercial: {email.whatsappEscalation.message}
                          </div>
                        )}
                        <p className="text-slate-200 leading-relaxed">{email.triage.resumo}</p>
                        {email.triage.dadosPrincipais && (
                          <p className="text-slate-400 leading-relaxed">
                            <strong className="text-slate-300">Dados extraídos:</strong>{' '}
                            {email.triage.dadosPrincipais}
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                          <span className="font-medium text-emerald-400">
                            Rascunho de resposta inicial:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyReply(email.id, email.triage!.rascunhoResposta)
                            }
                            className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200"
                          >
                            {copiedId === email.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                                <span className="text-emerald-300">Copiado!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                <span>Copiar Rascunho</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="whitespace-pre-line text-slate-300 leading-relaxed">
                          {email.triage.rascunhoResposta}
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
