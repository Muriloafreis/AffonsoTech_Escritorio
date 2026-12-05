import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Braces,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Hash,
  Instagram,
  Loader2,
  MessageSquare,
  Mic,
  MonitorPlay,
  Play,
  Radar,
  RefreshCw,
  Wrench,
  X,
} from 'lucide-react';
import { getDeskAvailabilityInfo, getDeskOccupants } from '../lib/schedule';
import { formatCountdown } from './ShiftClockBar';
import type {
  AffonsoAlignmentGuide,
  AgentExecutionTrace,
  AgentId,
  CommercialMessage,
  DiagnosticReport,
  NewsScanResult,
  QueuedInstagramMessage,
  ReadyDelivery,
  ReelsScript,
  ResearchAnalysis,
  SocialPackage,
  SpecialistDeskId,
  StepStatus,
} from '../types/studio';

interface AgentResultModalProps {
  geminiModel: string;
  activeDesk: SpecialistDeskId | null;
  activeResearcherDesk: 'mesa1a' | 'mesa1b';
  activeScriptDesk: 'mesa2a' | 'mesa2b';
  activeSocialDesk: 'mesa3a' | 'mesa3b';
  simHour: number;
  simMinute: number;
  onClose: () => void;
  onSwitchDesk: (desk: SpecialistDeskId) => void;
  step1Status: StepStatus;
  step2Status: StepStatus;
  step3Status: StepStatus;
  step4Status: StepStatus;
  step5Status: StepStatus;
  researchData: ResearchAnalysis | null;
  scriptData: ReelsScript | null;
  socialData: SocialPackage | null;
  diagnosticData: DiagnosticReport | null;
  commercialData: CommercialMessage | null;
  deliveries?: ReadyDelivery[];
  instagramQueue: QueuedInstagramMessage[];
  instagramStatus: StepStatus;
  instagramError: string | null;
  selectedInstagramMessage: QueuedInstagramMessage | null;
  newsScanData: NewsScanResult | null;
  newsScanStatus: StepStatus;
  isNewsScanning: boolean;
  newsScanError: string | null;
  newsCountdownSeconds: number;
  alignmentGuide: AffonsoAlignmentGuide | null;
  isGeneratingAlignment: boolean;
  alignmentError: string | null;
  onTriggerNewsScan: () => void;
  onTriggerAlignmentClass: () => void;
  onUseHighlightForReels: (topicText: string) => void;
  onProcessInstagramMessage?: (messageId: string) => void;
  step1Error: string | null;
  step2Error: string | null;
  step3Error: string | null;
  step4Error: string | null;
  step5Error: string | null;
}

const OCCUPANT_SCHEDULE_TEXT: Record<AgentId, string> = {
  recepcao1: 'Recepcionista 1 · 07h00–16h00 (Almoço 11h30–12h30)',
  recepcao2: 'Recepcionista 2 · 12h00–21h00 (Jantar 17h30–18h30)',
  pesqD1: 'Pesquisador Dia 1 · 12x36 07h–19h (Pausa 12h–13h)',
  pesqD2: 'Pesquisador Dia 2 · 12x36 07h–19h (Pausa 13h–14h)',
  pesqN1: 'Pesquisador Noite 1 · 12x36 19h–07h (Pausa 00h–01h)',
  pesqN2: 'Pesquisador Noite 2 · 12x36 19h–07h (Pausa 01h–02h)',
  rotD1: 'Roteirista Dia 1 · 12x36 07h–19h (Pausa 12h30–13h30)',
  rotD2: 'Roteirista Dia 2 · 12x36 07h–19h (Pausa 13h30–14h30)',
  rotN1: 'Roteirista Noite 1 · 12x36 19h–07h (Pausa 00h30–01h30)',
  rotN2: 'Roteirista Noite 2 · 12x36 19h–07h (Pausa 01h30–02h30)',
  social1: 'Social Media 1 · 8h 07h00–16h00 (Almoço 11h30–12h30)',
  social2: 'Social Media 2 · 8h 12h00–21h00 (Jantar 17h30–18h30)',
  tecDia: 'Técnico Dia · 12x36 07h–19h (Pausa 12h–13h)',
  comDia: 'Comercial Dia · 12x36 07h–19h (Pausa 13h–14h)',
  tecNoite: 'Técnico Noite · 12x36 19h–07h (Pausa 00h–01h)',
  comNoite: 'Comercial Noite · 12x36 19h–07h (Pausa 01h–02h)',
};

function safeExternalHref(rawUri?: string): string | undefined {
  if (!rawUri) return undefined;
  try {
    const parsed = new URL(rawUri);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function safeMediaSrc(rawPathOrUri?: string | null): string | undefined {
  if (!rawPathOrUri) return undefined;
  const trimmed = rawPathOrUri.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/api/media/posts/') && !trimmed.includes('..')) {
    return trimmed;
  }
  return safeExternalHref(trimmed);
}

function formatResearchClipboard(data: ResearchAnalysis): string {
  const lines = [
    'ANÁLISE TÉCNICA — AFFONSO TECH',
    '',
    `1. O que é / O que aconteceu:\n${data.resumoSimples}`,
    '',
    `2. Impacto na prática:\n${data.impactoPratico}`,
    '',
    `3. Risco real ou ganho de desempenho/economia:\n${data.riscoOuGanho}`,
    '',
    `4. Analogia do dia a dia:\n${data.analogia}`,
  ];
  if (data.fontesOficiais && data.fontesOficiais.length > 0) {
    lines.push(
      '',
      `FONTES OFICIAIS & FÓRUNS TÉCNICOS:\n${data.fontesOficiais
        .map((s) => `- ${s.title}: ${s.uri}`)
        .join('\n')}`,
    );
  }
  return lines.join('\n');
}

function formatScriptClipboard(script: ReelsScript): string {
  const lines = [
    `ROTEIRO REELS — AFFONSO TECH (~${script.duracaoEstimadaSegundos}s)`,
    '',
    `GANCHO (${script.gancho.tempo})`,
    `[FALA] ${script.gancho.fala}`,
    `[TELA/VISUAL] ${script.gancho.visual}`,
    '',
    `DESENVOLVIMENTO (${script.desenvolvimento.tempo})`,
    `[FALA] ${script.desenvolvimento.fala}`,
    `[TELA/VISUAL] ${script.desenvolvimento.visual}`,
    '',
    `FECHAMENTO (${script.fechamento.tempo})`,
    `[FALA] ${script.fechamento.fala}`,
    `[TELA/VISUAL] ${script.fechamento.visual}`,
  ];
  if (script.publicacaoEscrita) {
    lines.push(
      '',
      `PUBLICAÇÃO (${script.publicacaoEscrita.formato.toUpperCase()}): ${script.publicacaoEscrita.titulo}`,
      'SLIDES / TÓPICOS:',
      ...script.publicacaoEscrita.slidesOuTopicos.map((s, idx) => `${idx + 1}. ${s}`),
      '',
      'TEXTO BASE:',
      script.publicacaoEscrita.textoBase,
    );
  }
  return lines.join('\n');
}

function formatSocialClipboard(social: SocialPackage): string {
  return `${social.legenda.trim()}\n\n${social.hashtags.join(' ')}`;
}

function formatDiagnosticClipboard(diag: DiagnosticReport): string {
  return [
    'DIAGNÓSTICO TÉCNICO — AFFONSO TECH',
    `Equipamento: ${diag.equipamentoIdentificado}`,
    '',
    `Resumo técnico:\n${diag.resumoTecnico}`,
    '',
    `Prováveis causas:\n${diag.provaveisCausas.map((c) => `- ${c}`).join('\n')}`,
    '',
    `Peças envolvidas:\n${diag.pecasEnvolvidas.map((p) => `- ${p}`).join('\n')}`,
    '',
    `Checklist de bancada:\n${diag.checklistBancada.map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
  ].join('\n');
}

function formatAlignmentClipboard(guide: AffonsoAlignmentGuide): string {
  return [
    `${guide.titulo.toUpperCase()} — AFFONSO TECH`,
    `Pesquisador responsável: ${guide.researcherLabel}`,
    '',
    `PESQUISA E REFERÊNCIAS:\n${guide.pesquisaResumo}`,
    '',
    `POSICIONAMENTO DA MARCA:\n${guide.posicionamentoMarca}`,
    '',
    `TOM DE VOZ:\n${guide.tomDeVoz}`,
    '',
    `ASSISTÊNCIA TÉCNICA (PCs, NOTEBOOKS E IMPRESSORAS):\n${guide.tratamentoAssistenciaTecnica}`,
    '',
    `NOTÍCIAS & FÓRUNS -> CONTEÚDO EDUCATIVO:\n${guide.transformacaoConteudo}`,
    '',
    'DIRETRIZES POR CARGO:',
    ...guide.diretrizesPorCargo.map((item) => `- ${item.cargo}: ${item.orientacao}`),
  ].join('\n');
}

export function AgentResultModal({
  geminiModel,
  activeDesk,
  activeResearcherDesk,
  activeScriptDesk,
  activeSocialDesk,
  simHour,
  simMinute,
  onClose,
  onSwitchDesk,
  step1Status,
  step2Status,
  step3Status,
  step4Status,
  step5Status,
  researchData,
  scriptData,
  socialData,
  diagnosticData,
  commercialData,
  deliveries = [],
  instagramQueue,
  instagramStatus,
  instagramError,
  selectedInstagramMessage,
  newsScanData,
  newsScanStatus,
  isNewsScanning,
  newsScanError,
  newsCountdownSeconds,
  alignmentGuide,
  isGeneratingAlignment,
  alignmentError,
  onTriggerNewsScan,
  onTriggerAlignmentClass,
  onUseHighlightForReels,
  onProcessInstagramMessage,
  step1Error,
  step2Error,
  step3Error,
  step4Error,
  step5Error,
}: AgentResultModalProps) {
  const [copiedDesk, setCopiedDesk] = useState<SpecialistDeskId | null>(null);
  const [copiedJsonDesk, setCopiedJsonDesk] = useState<SpecialistDeskId | null>(null);
  const [copiedInstaId, setCopiedInstaId] = useState<string | null>(null);
  const [copiedAlignment, setCopiedAlignment] = useState(false);

  useEffect(() => {
    if (!activeDesk) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeDesk, onClose]);

  if (!activeDesk) return null;

  const isResearchDesk = activeDesk === 'mesa1a' || activeDesk === 'mesa1b';
  const isScriptDesk = activeDesk === 'mesa2a' || activeDesk === 'mesa2b';
  const isSocialDesk = activeDesk === 'mesa3a' || activeDesk === 'mesa3b';

  const getSocialDeskStatus = (deskId: 'mesa3a' | 'mesa3b'): StepStatus => {
    if (activeSocialDesk === deskId && instagramStatus === 'running') return 'running';
    if (activeSocialDesk === deskId && step3Status !== 'idle') return step3Status;
    if (activeSocialDesk === deskId && instagramStatus === 'error') return 'error';
    if (selectedInstagramMessage?.status === 'answered' || socialData) return 'completed';
    return 'idle';
  };

  const tabs: { id: SpecialistDeskId; title: string; status: StepStatus }[] = [
    {
      id: 'mesa1a',
      title: 'M01A · Pesq. 1',
      status: activeResearcherDesk === 'mesa1a' ? step1Status : researchData ? 'completed' : 'idle',
    },
    {
      id: 'mesa1b',
      title: 'M01B · Pesq. 2',
      status: activeResearcherDesk === 'mesa1b' ? step1Status : researchData ? 'completed' : 'idle',
    },
    {
      id: 'mesa2a',
      title: 'M02A · Rot. 1',
      status: activeScriptDesk === 'mesa2a' ? step2Status : scriptData ? 'completed' : 'idle',
    },
    {
      id: 'mesa2b',
      title: 'M02B · Rot. 2',
      status: activeScriptDesk === 'mesa2b' ? step2Status : scriptData ? 'completed' : 'idle',
    },
    {
      id: 'mesa3a',
      title: 'M03A · Social 1',
      status: getSocialDeskStatus('mesa3a'),
    },
    {
      id: 'mesa3b',
      title: 'M03B · Social 2',
      status: getSocialDeskStatus('mesa3b'),
    },
    { id: 'mesa4', title: 'M04 · Técnico', status: step4Status },
    { id: 'mesa5', title: 'M05 · WhatsApp', status: step5Status },
  ];

  const statusMap: Record<SpecialistDeskId, StepStatus> = {
    mesa1a: activeResearcherDesk === 'mesa1a' ? step1Status : researchData ? 'completed' : 'idle',
    mesa1b: activeResearcherDesk === 'mesa1b' ? step1Status : researchData ? 'completed' : 'idle',
    mesa2a: activeScriptDesk === 'mesa2a' ? step2Status : scriptData ? 'completed' : 'idle',
    mesa2b: activeScriptDesk === 'mesa2b' ? step2Status : scriptData ? 'completed' : 'idle',
    mesa3a: getSocialDeskStatus('mesa3a'),
    mesa3b: getSocialDeskStatus('mesa3b'),
    mesa4: step4Status,
    mesa5: step5Status,
  };

  const errorMap: Record<SpecialistDeskId, string | null> = {
    mesa1a: step1Error,
    mesa1b: step1Error,
    mesa2a: step2Error,
    mesa2b: step2Error,
    mesa3a: step3Error || instagramError,
    mesa3b: step3Error || instagramError,
    mesa4: step4Error,
    mesa5: step5Error,
  };

  const currentStatus = statusMap[activeDesk];
  const currentError = errorMap[activeDesk];
  const currentOccupant = getDeskOccupants(activeDesk, simHour, simMinute);
  const currentAvailability = getDeskAvailabilityInfo(activeDesk, simHour, simMinute);

  const currentModelUsed = (() => {
    if (isResearchDesk) return researchData?.modelUsed ?? alignmentGuide?.modelUsed ?? geminiModel;
    if (isScriptDesk) return scriptData?.modelUsed ?? geminiModel;
    if (isSocialDesk) {
      return (
        selectedInstagramMessage?.commercialReply?.modelUsed ??
        selectedInstagramMessage?.triage?.modelUsed ??
        socialData?.modelUsed ??
        geminiModel
      );
    }
    if (activeDesk === 'mesa4') return diagnosticData?.modelUsed ?? geminiModel;
    return commercialData?.modelUsed ?? geminiModel;
  })();

  const currentTrace: AgentExecutionTrace | undefined = (() => {
    if (isResearchDesk) return researchData?.trace;
    if (isScriptDesk) return scriptData?.trace;
    if (isSocialDesk) {
      return (
        selectedInstagramMessage?.commercialReply?.trace ??
        selectedInstagramMessage?.triage?.trace ??
        socialData?.trace
      );
    }
    if (activeDesk === 'mesa4') return diagnosticData?.trace;
    return commercialData?.trace;
  })();

  const matchedDelivery: ReadyDelivery | undefined = (() => {
    if (isResearchDesk) {
      return deliveries.find((d) => d.kind === 'reels' || d.kind === 'alinhamento');
    }
    if (isScriptDesk) {
      return deliveries.find((d) => d.kind === 'reels');
    }
    if (isSocialDesk) {
      if (selectedInstagramMessage) {
        return deliveries.find((d) => d.instagramMessage?.id === selectedInstagramMessage.id);
      }
      return deliveries.find((d) => d.kind === 'reels' || d.kind === 'instagram');
    }
    if (activeDesk === 'mesa4') {
      return deliveries.find((d) => Boolean(d.diagnostic));
    }
    return deliveries.find((d) => d.kind === 'orcamento' || Boolean(d.whatsappEscalation));
  })();

  const effectiveWhatsappEscalation =
    matchedDelivery?.whatsappEscalation ?? commercialData?.whatsappEscalation;

  const callStateLabel = (() => {
    if (currentStatus === 'running') return 'Chamando API Gemini...';
    if (currentStatus === 'completed') return 'Concluído';
    if (currentStatus === 'error') return 'Erro de API';
    return 'Aguardando demanda';
  })();

  const copyPayload = (() => {
    if (isResearchDesk && researchData) {
      return { label: 'Copiar Análise', text: formatResearchClipboard(researchData) };
    }
    if (isResearchDesk && alignmentGuide) {
      return { label: 'Copiar Aula da Equipe', text: formatAlignmentClipboard(alignmentGuide) };
    }
    if (isScriptDesk && scriptData) {
      return { label: 'Copiar Roteiro', text: formatScriptClipboard(scriptData) };
    }
    if (isSocialDesk && selectedInstagramMessage?.replyText) {
      return {
        label: 'Copiar Resposta para Enviar',
        text: selectedInstagramMessage.replyText,
      };
    }
    if (isSocialDesk && socialData) {
      return { label: 'Copiar Legenda', text: formatSocialClipboard(socialData) };
    }
    if (activeDesk === 'mesa4' && diagnosticData) {
      return { label: 'Copiar Diagnóstico', text: formatDiagnosticClipboard(diagnosticData) };
    }
    if (activeDesk === 'mesa5' && commercialData) {
      return { label: 'Copiar Mensagem WhatsApp', text: commercialData.mensagemWhatsApp };
    }
    return null;
  })();

  const webhookJsonPayload = (() => {
    if (isResearchDesk && alignmentGuide && !researchData && !newsScanData) {
      return {
        canal: 'instagram_post',
        acao: 'publicar_post',
        sender_id: alignmentGuide.researcherLabel,
        assunto: alignmentGuide.titulo,
        mensagem_original: alignmentGuide.pesquisaResumo,
        resposta_gerada: formatAlignmentClipboard(alignmentGuide),
        imagem_url: '',
        agente: alignmentGuide.researcherLabel,
      };
    }
    if (isResearchDesk && (researchData || newsScanData || alignmentGuide)) {
      return {
        canal: 'instagram_post',
        acao: 'publicar_post',
        sender_id: activeResearcherDesk,
        assunto: researchData?.resumoSimples || alignmentGuide?.titulo || 'Pauta Affonso Tech',
        mensagem_original: researchData?.impactoPratico || '',
        resposta_gerada: researchData
          ? formatResearchClipboard(researchData)
          : alignmentGuide
          ? formatAlignmentClipboard(alignmentGuide)
          : JSON.stringify(newsScanData?.highlights ?? [], null, 2),
        imagem_url: '',
        agente: 'Pesquisador Tech',
      };
    }
    if (isScriptDesk && scriptData) {
      return {
        canal: 'instagram_post',
        acao: 'publicar_post',
        sender_id: activeScriptDesk,
        assunto: scriptData.gancho.fala,
        mensagem_original: scriptData.desenvolvimento.fala,
        resposta_gerada: formatScriptClipboard(scriptData),
        imagem_url: '',
        agente: 'Roteirista Reels',
      };
    }
    if (isSocialDesk && (selectedInstagramMessage || socialData)) {
      const isComment = selectedInstagramMessage?.channel === 'comentario';
      const isPostOnly = !selectedInstagramMessage && Boolean(socialData);
      return {
        canal: isPostOnly
          ? 'instagram_post'
          : isComment
          ? 'instagram_comentario'
          : 'instagram_dm',
        acao: isPostOnly
          ? 'publicar_post'
          : isComment
          ? 'responder_comentario'
          : 'responder_dm',
        sender_id:
          selectedInstagramMessage?.sender_id ??
          selectedInstagramMessage?.authorHandle ??
          '@affonsotech',
        assunto: selectedInstagramMessage
          ? `${isComment ? 'Comentário' : 'Direct'} ${selectedInstagramMessage.authorHandle}`
          : 'Publicação Instagram (@affonsotech)',
        mensagem_original: selectedInstagramMessage?.text ?? '',
        resposta_gerada:
          selectedInstagramMessage?.replyText ??
          (socialData ? formatSocialClipboard(socialData) : ''),
        imagem_url: isPostOnly ? (socialData?.imagemUrl || '') : '',
        agente: selectedInstagramMessage?.commercialReply
          ? 'Social Media + Comercial'
          : 'Social Media',
      };
    }
    if (activeDesk === 'mesa4' && diagnosticData) {
      return {
        canal: 'gmail',
        acao: 'responder_email',
        sender_id: 'mesa4',
        assunto: diagnosticData.equipamentoIdentificado,
        mensagem_original: diagnosticData.resumoTecnico,
        resposta_gerada: formatDiagnosticClipboard(diagnosticData),
        imagem_url: '',
        agente: 'Técnico Diagnóstico',
      };
    }
    if (activeDesk === 'mesa5' && commercialData) {
      return {
        canal: 'gmail',
        acao: 'responder_email',
        sender_id: 'mesa5',
        assunto: commercialData.resumoInterno,
        mensagem_original: commercialData.resumoInterno,
        resposta_gerada: commercialData.mensagemWhatsApp,
        imagem_url: '',
        agente: 'Consultor Comercial',
      };
    }
    return null;
  })();

  const handleCopy = async () => {
    if (!copyPayload) return;
    try {
      await navigator.clipboard.writeText(copyPayload.text);
      setCopiedDesk(activeDesk);
      setTimeout(() => setCopiedDesk(null), 2000);
    } catch {
      setCopiedDesk(null);
    }
  };

  const handleCopyJson = async () => {
    if (!webhookJsonPayload) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(webhookJsonPayload, null, 2));
      setCopiedJsonDesk(activeDesk);
      setTimeout(() => setCopiedJsonDesk(null), 2000);
    } catch {
      setCopiedJsonDesk(null);
    }
  };

  const handleCopyInstagramReply = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInstaId(id);
      setTimeout(() => setCopiedInstaId(null), 2000);
    } catch {
      setCopiedInstaId(null);
    }
  };

  const handleCopyAlignment = async () => {
    if (!alignmentGuide) return;
    try {
      await navigator.clipboard.writeText(formatAlignmentClipboard(alignmentGuide));
      setCopiedAlignment(true);
      setTimeout(() => setCopiedAlignment(false), 2000);
    } catch {
      setCopiedAlignment(false);
    }
  };

  const hasDataForCurrent =
    (isResearchDesk && Boolean(researchData || alignmentGuide)) ||
    (isScriptDesk && Boolean(scriptData)) ||
    (isSocialDesk &&
      Boolean(socialData || selectedInstagramMessage || instagramQueue.length > 0)) ||
    (activeDesk === 'mesa4' && Boolean(diagnosticData)) ||
    (activeDesk === 'mesa5' && Boolean(commercialData));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-agent-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700/90 bg-[#0B111C] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-6 py-4">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs font-medium text-cyan-400">
              {activeDesk === 'mesa4' || activeDesk === 'mesa5'
                ? 'Departamento Técnico & Comercial · Escritório Affonso Tech'
                : 'Estúdio de Conteúdo · Escritório Affonso Tech'}
            </span>
            <h2
              id="modal-agent-title"
              className="font-display text-lg font-semibold text-slate-50 truncate"
            >
              {activeDesk === 'mesa1a' && 'Mesa 01A — Pesquisador Tech 1 (12x36)'}
              {activeDesk === 'mesa1b' && 'Mesa 01B — Pesquisador Tech 2 (12x36)'}
              {activeDesk === 'mesa2a' && 'Mesa 02A — Roteirista Reels 1 (12x36)'}
              {activeDesk === 'mesa2b' && 'Mesa 02B — Roteirista Reels 2 (12x36)'}
              {activeDesk === 'mesa3a' && 'Mesa 03A — Social Media 1 (07h00–16h00)'}
              {activeDesk === 'mesa3b' && 'Mesa 03B — Social Media 2 (12h00–21h00)'}
              {activeDesk === 'mesa4' && 'Mesa 04 — Técnico Diagnóstico (12x36)'}
              {activeDesk === 'mesa5' && 'Mesa 05 — Consultor Comercial & Orçamentos (12x36)'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {webhookJsonPayload && (
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#070C14] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
                title="Copiar estrutura JSON pronta para n8n / Make"
              >
                {copiedJsonDesk === activeDesk ? (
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
            )}

            {copyPayload && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                {copiedDesk === activeDesk ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copyPayload.label}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar modal"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 8 Specialist Desk Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1 border-b border-slate-800/80 bg-[#070C14] p-1.5">
          {tabs.map((tab) => {
            const isActive = tab.id === activeDesk;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSwitchDesk(tab.id)}
                className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isActive
                    ? 'bg-[#121D2F] text-cyan-300 ring-1 ring-inset ring-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="truncate">{tab.title}</span>
                {tab.status === 'completed' && (
                  <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" aria-hidden="true" />
                )}
                {tab.status === 'running' && (
                  <Loader2 className="h-3 w-3 animate-spin text-cyan-400 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Occupant, Coverage & Direct Trigger Banner + Gemini API Telemetry */}
          <div className="space-y-2">
            <div
              className={`rounded-lg border px-4 py-2.5 text-xs space-y-1 ${
                currentAvailability.availabilityMode === 'ativo'
                  ? 'border-slate-800 bg-[#070C14]'
                  : currentAvailability.availabilityMode === 'cobertura_turno'
                  ? 'border-sky-500/35 bg-sky-950/20'
                  : 'border-amber-500/35 bg-amber-950/20'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-300">
                  {OCCUPANT_SCHEDULE_TEXT[currentOccupant.primary]}
                </span>
                <span
                  className={`font-semibold ${
                    currentAvailability.availabilityMode === 'ativo'
                      ? 'text-teal-300'
                      : currentAvailability.availabilityMode === 'cobertura_turno'
                      ? 'text-sky-300'
                      : 'text-amber-300'
                  }`}
                >
                  {currentAvailability.shortLabel}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">
                {currentAvailability.detailMessage}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-[#070C14] px-4 py-2 text-xs">
              <span className="text-slate-400">
                Agente IA Autônomo · Modelo:{' '}
                <code className="font-mono font-semibold text-cyan-300">{currentModelUsed}</code>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  currentStatus === 'running'
                    ? 'text-cyan-300'
                    : currentStatus === 'completed'
                    ? 'text-emerald-400'
                    : currentStatus === 'error'
                    ? 'text-rose-400'
                    : 'text-slate-400'
                }`}
              >
                {currentStatus === 'running' && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                {currentStatus === 'completed' && (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {currentStatus === 'error' && (
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Estado da chamada: {callStateLabel}</span>
              </span>
            </div>

            {(currentTrace || matchedDelivery) && (
              <div className="rounded-lg border border-cyan-500/30 bg-[#070F1B] px-4 py-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-cyan-300">
                    Rastreabilidade do Agente IA (@google/genai)
                  </span>
                  {currentTrace && (
                    <span className="font-mono text-[11px] text-slate-400">
                      {currentTrace.deskLabel} · {currentTrace.executedAt}
                    </span>
                  )}
                </div>
                {currentTrace && (
                  <>
                    <p className="text-slate-200">
                      <strong className="text-slate-400">Agente executor:</strong>{' '}
                      <span className="font-semibold text-slate-100">{currentTrace.agentName}</span>{' '}
                      <span className="text-slate-400">({currentTrace.agentRole})</span>
                      {currentTrace.coverageStatus && (
                        <span className="ml-2 text-sky-300">· {currentTrace.coverageStatus}</span>
                      )}
                    </p>
                    <p className="text-slate-200">
                      <strong className="text-slate-400">Decisão tomada:</strong>{' '}
                      {currentTrace.decisionTaken}
                    </p>
                    {currentTrace.handoffTarget && (
                      <p className="text-slate-300">
                        <strong className="text-slate-400">Handoff estruturado:</strong>{' '}
                        {currentTrace.handoffTarget}
                      </p>
                    )}
                  </>
                )}
                {(matchedDelivery?.webhookState || effectiveWhatsappEscalation) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-800/90 pt-1.5 text-[11px]">
                    {matchedDelivery?.webhookState?.message && (
                      <span
                        className={
                          matchedDelivery.webhookState.status === 'sent'
                            ? 'text-emerald-300 font-medium'
                            : matchedDelivery.webhookState.status === 'error'
                            ? 'text-rose-300'
                            : 'text-cyan-300'
                        }
                      >
                        Webhook saída: {matchedDelivery.webhookState.message}
                      </span>
                    )}
                    {effectiveWhatsappEscalation?.message && (
                      <span
                        className={
                          effectiveWhatsappEscalation.status === 'sent'
                            ? 'text-emerald-300 font-medium'
                            : effectiveWhatsappEscalation.status === 'unconfigured' ||
                              effectiveWhatsappEscalation.status === 'duplicate_skipped'
                            ? 'text-amber-300'
                            : effectiveWhatsappEscalation.status === 'failed' ||
                              effectiveWhatsappEscalation.status === 'error'
                            ? 'text-rose-300'
                            : 'text-cyan-300'
                        }
                      >
                        WhatsApp Comercial ({effectiveWhatsappEscalation.status}
                        {effectiveWhatsappEscalation.origem
                          ? ` · ${effectiveWhatsappEscalation.origem}`
                          : ''}
                        ): {effectiveWhatsappEscalation.message}
                        {effectiveWhatsappEscalation.dedupeKey
                          ? ` [${effectiveWhatsappEscalation.dedupeKey}]`
                          : ''}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {currentStatus === 'running' && (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-cyan-400" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-200">
                Chamando API Gemini ({currentModelUsed})...
              </p>
              <p className="text-xs text-slate-400">
                {isResearchDesk && 'Pesquisador Tech estruturando análise real para leigos e analogia.'}
                {isScriptDesk && 'Roteirista Reels gerando roteiro falado de 35–45s a partir da pesquisa.'}
                {isSocialDesk &&
                  (instagramStatus === 'running'
                    ? 'Social Media @affonsotech analisando Direct/Comentário e integrando com Comercial e Técnico.'
                    : 'Social Media criando legenda para Instagram e 8 hashtags.')}
                {activeDesk === 'mesa4' && 'Técnico Diagnóstico avaliando sintomas e checklist de bancada.'}
                {activeDesk === 'mesa5' && 'Consultor Comercial redigindo resposta e orçamento ao cliente.'}
              </p>
            </div>
          )}

          {currentStatus === 'error' && currentError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-rose-500/35 bg-rose-950/25 p-4 text-sm text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 text-rose-400 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-rose-300">
                  Erro de API ({currentModelUsed})
                </p>
                <p className="mt-1 leading-relaxed">{currentError}</p>
              </div>
            </div>
          )}

          {!isResearchDesk && currentStatus === 'idle' && !hasDataForCurrent && (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-300">
                Esta mesa ainda não recebeu uma demanda nesta sessão.
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                As estações trabalham de forma autônoma a partir dos e-mails da Recepção (07h–21h) ou do Radar de Fóruns Abertos (3h).
              </p>
            </div>
          )}

          {/* Mesa 01A / 01B */}
          {isResearchDesk && (
            <>
              {researchData ? (
                <dl className="flex flex-col">
                  <div className="pb-4">
                    <dt className="text-xs font-medium text-cyan-400">
                      1. O que é ou o que aconteceu
                    </dt>
                    <dd className="mt-1.5 text-sm leading-relaxed text-slate-100">
                      {researchData.resumoSimples}
                    </dd>
                  </div>
                  <div className="border-t border-slate-800/80 py-4">
                    <dt className="text-xs font-medium text-cyan-400">
                      2. Impacto prático (usuário comum e pequenas empresas)
                    </dt>
                    <dd className="mt-1.5 text-sm leading-relaxed text-slate-200">
                      {researchData.impactoPratico}
                    </dd>
                  </div>
                  <div className="border-t border-slate-800/80 py-4">
                    <dt className="text-xs font-medium text-cyan-400">
                      3. Risco real ou ganho de desempenho/economia
                    </dt>
                    <dd className="mt-1.5 text-sm leading-relaxed text-slate-200">
                      {researchData.riscoOuGanho}
                    </dd>
                  </div>
                  <div className="border-t border-slate-800/80 pt-4">
                    <dt className="text-xs font-medium text-cyan-400">
                      4. Analogia simples do dia a dia
                    </dt>
                    <dd className="mt-1.5 text-sm leading-relaxed text-slate-100">
                      {researchData.analogia}
                    </dd>
                  </div>
                  {researchData.fontesOficiais && researchData.fontesOficiais.length > 0 && (
                    <div className="border-t border-slate-800/80 pt-4">
                      <dt className="text-xs font-medium text-emerald-400">
                        5. Fontes oficiais &amp; fóruns técnicos verificados (entregues ao Roteirista)
                      </dt>
                      <dd className="mt-2 flex flex-wrap gap-3">
                        {researchData.fontesOficiais.map((src, idx) => {
                          const href = safeExternalHref(src.uri);
                          if (!href) return null;
                          return (
                            <a
                              key={`${href}-${idx}`}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200 underline underline-offset-4"
                            >
                              <span className="max-w-[240px] truncate">{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                            </a>
                          );
                        })}
                      </dd>
                    </div>
                  )}
                </dl>
              ) : (
                currentStatus !== 'running' && !alignmentGuide && (
                  <div className="rounded-lg border border-slate-800 bg-[#070C14] p-4 text-center">
                    <p className="text-sm font-medium text-slate-300">
                      Nenhuma pesquisa de missão executada ainda.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      A equipe de Pesquisa (4 colaboradores em escala 12x36) também gera a Aula de Alinhamento Affonso Tech e monitora notícias automaticamente a cada 3 horas abaixo.
                    </p>
                  </div>
                )
              )}

              {/* Aula / Guia de Alinhamento Affonso Tech para Todos os Agentes */}
              <section className="rounded-xl border border-amber-500/35 bg-[#120F07] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-3">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                    <div>
                      <h3 className="font-display text-sm font-semibold text-amber-100">
                        Aula &amp; Guia de Alinhamento — Padrão Affonso Tech (Todos os Agentes)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Pesquisa da marca + diretrizes para Recepção, Pesquisa, Roteiro, Social, Técnico e Comercial
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {alignmentGuide && (
                      <button
                        type="button"
                        onClick={() => void handleCopyAlignment()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-[#070C14] px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/15"
                      >
                        {copiedAlignment ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                            <span className="text-emerald-300">Aula Copiada!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copiar Aula Completa</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onTriggerAlignmentClass}
                      disabled={isGeneratingAlignment || isNewsScanning}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-50"
                    >
                      {isGeneratingAlignment ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          <span>Pesquisando &amp; Gerando...</span>
                        </>
                      ) : (
                        <>
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{alignmentGuide ? 'Atualizar Aula' : 'Pesquisar Affonso Tech & Gerar Aula'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-amber-500/15 pb-2.5">
                  <span className="text-slate-400">
                    Modelo:{' '}
                    <code className="font-mono font-semibold text-amber-300">
                      {alignmentGuide?.modelUsed ?? geminiModel}
                    </code>{' '}
                    · Ferramenta:{' '}
                    <code className="font-mono text-sky-300">googleSearch</code>
                  </span>
                  <span
                    className={`font-semibold ${
                      isGeneratingAlignment
                        ? 'text-amber-300'
                        : alignmentError
                        ? 'text-rose-400'
                        : alignmentGuide
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {isGeneratingAlignment
                      ? 'Chamando API Gemini...'
                      : alignmentError
                      ? 'Erro de API'
                      : alignmentGuide
                      ? 'Aula publicada para toda a equipe'
                      : 'Aguardando geração'}
                  </span>
                </div>

                {isGeneratingAlignment && (
                  <div className="flex items-center gap-2.5 rounded-lg border border-amber-500/30 bg-[#070C14] p-3.5 text-xs text-amber-200">
                    <Loader2 className="h-4 w-4 animate-spin text-amber-400 shrink-0" aria-hidden="true" />
                    <span>
                      Pesquisador Tech consultando Google Search sobre Affonso Tech, manutenção de PCs/notebooks/impressoras e produção de conteúdo educativo...
                    </span>
                  </div>
                )}

                {alignmentError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-500/35 bg-rose-950/25 p-3 text-xs text-rose-200 space-y-0.5"
                  >
                    <p className="font-semibold text-rose-300">
                      Erro de API na Aula Affonso Tech ({geminiModel} + Google Search)
                    </p>
                    <p>{alignmentError}</p>
                  </div>
                )}

                {alignmentGuide && !isGeneratingAlignment && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span>
                        Ministrada por{' '}
                        <strong className="text-amber-200">{alignmentGuide.researcherLabel}</strong>
                      </span>
                      <span>
                        Gerada em {new Date(alignmentGuide.generatedAt).toLocaleTimeString('pt-BR')}
                      </span>
                    </div>

                    <h4 className="font-display text-base font-semibold text-slate-50">
                      {alignmentGuide.titulo}
                    </h4>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-slate-800 bg-[#070C14] p-3.5 space-y-1.5">
                        <span className="text-[11px] font-semibold text-amber-300">
                          Pesquisa &amp; Referências de Mercado
                        </span>
                        <p className="text-xs leading-relaxed text-slate-200">
                          {alignmentGuide.pesquisaResumo}
                        </p>
                      </div>

                      <div className="rounded-lg border border-slate-800 bg-[#070C14] p-3.5 space-y-1.5">
                        <span className="text-[11px] font-semibold text-cyan-300">
                          Posicionamento da Marca Affonso Tech
                        </span>
                        <p className="text-xs leading-relaxed text-slate-200">
                          {alignmentGuide.posicionamentoMarca}
                        </p>
                      </div>

                      <div className="rounded-lg border border-slate-800 bg-[#070C14] p-3.5 space-y-1.5">
                        <span className="text-[11px] font-semibold text-pink-300">
                          Tom de Voz Oficial
                        </span>
                        <p className="text-xs leading-relaxed text-slate-200">
                          {alignmentGuide.tomDeVoz}
                        </p>
                      </div>

                      <div className="rounded-lg border border-slate-800 bg-[#070C14] p-3.5 space-y-1.5">
                        <span className="text-[11px] font-semibold text-emerald-300">
                          Assistência Técnica (PCs, Notebooks &amp; Impressoras)
                        </span>
                        <p className="text-xs leading-relaxed text-slate-200">
                          {alignmentGuide.tratamentoAssistenciaTecnica}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-800 bg-[#070C14] p-3.5 space-y-1.5">
                      <span className="text-[11px] font-semibold text-sky-300">
                        Notícias &amp; Fóruns ➔ Conteúdo Educativo de Valor
                      </span>
                      <p className="text-xs leading-relaxed text-slate-200">
                        {alignmentGuide.transformacaoConteudo}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h5 className="text-xs font-semibold text-amber-300">
                        Diretrizes Práticas por Cargo (Equipe Completa)
                      </h5>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {alignmentGuide.diretrizesPorCargo.map((item, idx) => (
                          <div
                            key={`${item.cargo}-${idx}`}
                            className="rounded-lg border border-slate-800 bg-[#0B111C] p-3 space-y-1"
                          >
                            <p className="text-xs font-semibold text-cyan-300">{item.cargo}</p>
                            <p className="text-xs leading-relaxed text-slate-300">
                              {item.orientacao}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {alignmentGuide.sources.length > 0 && (
                      <div className="border-t border-slate-800 pt-3">
                        <p className="mb-1.5 text-xs font-medium text-slate-400">
                          Referências consultadas via Google Search:
                        </p>
                        <div className="flex flex-wrap gap-3">
                          {alignmentGuide.sources.map((src, i) => {
                            const href = safeExternalHref(src.uri);
                            if (!href) return null;
                            return (
                              <a
                                key={i}
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 underline underline-offset-4"
                              >
                                <span className="max-w-[200px] truncate">{src.title}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-slate-800 bg-[#070C14] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <Radar
                      className={`h-4 w-4 text-cyan-400 ${isNewsScanning ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-display text-sm font-semibold text-slate-100">
                        Radar Autônomo em Fóruns Abertos (A cada 3 horas)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Próxima busca em:{' '}
                        <span className="font-mono font-semibold text-cyan-300">
                          {isNewsScanning ? 'Vasculhando fóruns...' : formatCountdown(newsCountdownSeconds)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onTriggerNewsScan}
                    disabled={isNewsScanning}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isNewsScanning ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isNewsScanning ? 'Vasculhando...' : 'Forçar Varredura em Fóruns Agora'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-800/80 pb-2.5">
                  <span className="text-slate-400">
                    Modelo:{' '}
                    <code className="font-mono font-semibold text-cyan-300">
                      {newsScanData?.modelUsed ?? geminiModel}
                    </code>{' '}
                    · Ferramenta:{' '}
                    <code className="font-mono text-sky-300">googleSearch</code>
                  </span>
                  <span
                    className={`font-semibold ${
                      newsScanStatus === 'running'
                        ? 'text-cyan-300'
                        : newsScanStatus === 'completed'
                        ? 'text-emerald-400'
                        : newsScanStatus === 'error'
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {newsScanStatus === 'running'
                      ? 'Chamando API Gemini...'
                      : newsScanStatus === 'completed'
                      ? 'Concluído'
                      : newsScanStatus === 'error'
                      ? 'Erro de API'
                      : 'Aguardando varredura'}
                  </span>
                </div>

                {newsScanError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-500/35 bg-rose-950/25 p-3 text-xs text-rose-200 space-y-0.5"
                  >
                    <p className="font-semibold text-rose-300">
                      Erro de API na varredura ({geminiModel} + Google Search)
                    </p>
                    <p>{newsScanError}</p>
                  </div>
                )}

                {newsScanData ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-400">
                      Última varredura real por{' '}
                      <strong className="text-slate-200">{newsScanData.researcherLabel}</strong> em{' '}
                      {new Date(newsScanData.scannedAt).toLocaleTimeString('pt-BR')}
                    </p>

                    <div className="grid grid-cols-1 gap-3">
                      {newsScanData.highlights.map((item, idx) => (
                        <article
                          key={idx}
                          className="rounded-lg border border-slate-800 bg-[#0B111C] p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-0.5">
                              <span className="text-[11px] font-semibold text-cyan-400">
                                {item.categoria}
                                {item.fonteForum ? ` · ${item.fonteForum}` : ''}
                              </span>
                              <h4 className="text-sm font-semibold text-slate-100">
                                {item.titulo}
                              </h4>
                            </div>
                            <button
                              type="button"
                              onClick={() => onUseHighlightForReels(item.sugestaoReels)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-400 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 shrink-0"
                            >
                              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                              <span>Transformar em Reels</span>
                            </button>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-300">{item.resumo}</p>
                          <p className="text-xs text-sky-300">
                            Pauta sugerida: {item.sugestaoReels}
                          </p>
                        </article>
                      ))}
                    </div>

                    {newsScanData.sources.length > 0 && (
                      <div className="border-t border-slate-800 pt-3">
                        <p className="mb-1.5 text-xs font-medium text-slate-400">
                          Fontes consultadas via Google Search:
                        </p>
                        <div className="flex flex-wrap gap-3">
                          {newsScanData.sources.map((src, i) => {
                            const href = safeExternalHref(src.uri);
                            if (!href) return null;
                            return (
                              <a
                                key={i}
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 underline underline-offset-4"
                              >
                                <span className="max-w-[200px] truncate">{src.title}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Nenhuma varredura concluída nesta sessão ainda. Clique em &ldquo;Forçar Varredura Agora&rdquo; ou aguarde o cronômetro zerar.
                  </p>
                )}
              </section>
            </>
          )}

          {/* Mesa 02A / 02B */}
          {isScriptDesk && scriptData && currentStatus !== 'running' && (
            <div className="flex flex-col">
              <div className="mb-4 flex items-center justify-between text-xs text-slate-400">
                <span>Padrão Affonso Tech · Roteiro Falado</span>
                <span className="font-mono tabular-nums text-cyan-400">
                  Duração estimada: {scriptData.duracaoEstimadaSegundos}s
                </span>
              </div>

              {[
                { key: 'gancho', label: 'GANCHO', block: scriptData.gancho },
                {
                  key: 'desenvolvimento',
                  label: 'DESENVOLVIMENTO',
                  block: scriptData.desenvolvimento,
                },
                { key: 'fechamento', label: 'FECHAMENTO', block: scriptData.fechamento },
              ].map((item, idx) => (
                <section
                  key={item.key}
                  className={idx > 0 ? 'mt-5 border-t border-slate-800/80 pt-5' : ''}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      {item.label}
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-cyan-400">
                      {item.block.tempo}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-col gap-3">
                    <div className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-100">
                      <Mic className="mt-1 h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                      <div>
                        <span className="mr-2 font-mono text-xs font-semibold text-cyan-400">
                          [FALA]
                        </span>
                        <span>{item.block.fala}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-400">
                      <MonitorPlay
                        className="mt-1 h-3.5 w-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <div>
                        <span className="mr-2 font-mono text-xs font-semibold text-slate-400">
                          [TELA/VISUAL]
                        </span>
                        <span>{item.block.visual}</span>
                      </div>
                    </div>
                  </div>
                </section>
              ))}

              {scriptData.publicacaoEscrita && (
                <section className="mt-6 rounded-xl border border-cyan-500/35 bg-[#070C14] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <h3 className="font-display text-sm font-semibold text-cyan-200">
                      Entregável 2 — {scriptData.publicacaoEscrita.formato}
                    </h3>
                    <span className="font-mono text-[11px] text-emerald-300">
                      Enviado para Social Media
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-100">
                    {scriptData.publicacaoEscrita.titulo}
                  </p>
                  {scriptData.publicacaoEscrita.slidesOuTopicos.length > 0 && (
                    <ol className="space-y-1.5 text-xs text-slate-200">
                      {scriptData.publicacaoEscrita.slidesOuTopicos.map((slide, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono text-cyan-400 shrink-0">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span>{slide}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  <div className="border-t border-slate-800/80 pt-2.5">
                    <span className="text-[11px] font-medium text-cyan-400">Texto base da publicação:</span>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {scriptData.publicacaoEscrita.textoBase}
                    </p>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Mesa 03A / 03B — Social Media (Direct Instagram + Legenda Reels) */}
          {isSocialDesk && currentStatus !== 'running' && (
            <div className="flex flex-col gap-6">
              {(selectedInstagramMessage || instagramQueue.length > 0) && (
                <section className="rounded-xl border border-pink-500/35 bg-[#120A17] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pink-500/20 pb-3">
                    <div className="flex items-center gap-2">
                      <Instagram className="h-4 w-4 text-pink-400" aria-hidden="true" />
                      <h3 className="font-display text-sm font-semibold text-pink-200">
                        Atendimento Direct &amp; Comentários @affonsotech
                      </h3>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono text-slate-300">
                      <span>
                        Respondidas:{' '}
                        <strong className="text-emerald-400">
                          {instagramQueue.filter((m) => m.status === 'answered').length}
                        </strong>
                      </span>
                      <span>
                        Pendentes:{' '}
                        <strong className="text-pink-300">
                          {instagramQueue.filter((m) => m.status === 'unanswered').length}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {selectedInstagramMessage ? (
                    <div className="space-y-4">
                      <div className="rounded-lg border border-slate-800 bg-[#070C14] p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-pink-300">
                            {selectedInstagramMessage.authorHandle} ·{' '}
                            <code className="font-mono text-[11px] text-slate-300">
                              sender_id: {selectedInstagramMessage.sender_id}
                            </code>{' '}
                            ·{' '}
                            {selectedInstagramMessage.channel === 'comentario'
                              ? 'Comentário'
                              : 'Direct'}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              selectedInstagramMessage.status === 'answered'
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }`}
                          >
                            {selectedInstagramMessage.status === 'answered'
                              ? `Respondida (${selectedInstagramMessage.answeredAt ?? ''})`
                              : 'Não respondida'}
                          </span>
                        </div>
                        <p className="text-sm text-slate-100 leading-relaxed">
                          &ldquo;{selectedInstagramMessage.text}&rdquo;
                        </p>
                        {selectedInstagramMessage.triage && (
                          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-cyan-300 font-medium">
                              Intenção: {selectedInstagramMessage.triage.intencao}
                            </span>
                            <span className="text-slate-400">
                              Equipamento: {selectedInstagramMessage.triage.equipamentoCitado}
                            </span>
                          </div>
                        )}
                      </div>

                      {selectedInstagramMessage.commercialReply && (
                        <>
                          <div className="rounded-lg border border-emerald-500/30 bg-[#071512] p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-emerald-300">
                                {selectedInstagramMessage.triage?.tipoAtendimento === 'suporte_tecnico'
                                  ? 'Orientação técnica pronta para Instagram (Social Media + Técnico M04)'
                                  : 'Resposta imediata pronta para enviar no Direct (Social Media + Comercial)'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyInstagramReply(
                                    selectedInstagramMessage.id,
                                    selectedInstagramMessage.commercialReply!.respostaDirect,
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-300"
                              >
                                {copiedInstaId === selectedInstagramMessage.id ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Resposta Copiada!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Copiar Resposta para Enviar</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-100">
                              {selectedInstagramMessage.commercialReply.respostaDirect}
                            </p>
                          </div>

                          {selectedInstagramMessage.commercialReply.perguntasTriagem.length > 0 && (
                            <div className="rounded-lg border border-slate-800 bg-[#070C14] p-3.5 space-y-2">
                              <h4 className="text-xs font-medium text-pink-300">
                                {selectedInstagramMessage.triage?.tipoAtendimento === 'suporte_tecnico'
                                  ? 'Orientações Técnicas & Próximos Passos'
                                  : '3 Perguntas Objetivas de Triagem Incluídas'}
                              </h4>
                              <ol className="space-y-1.5 text-xs text-slate-200">
                                {selectedInstagramMessage.commercialReply.perguntasTriagem.map(
                                  (q, idx) => (
                                    <li key={idx} className="flex items-start gap-2">
                                      <span className="font-mono text-pink-400">{idx + 1}.</span>
                                      <span>{q}</span>
                                    </li>
                                  ),
                                )}
                              </ol>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#070C14] p-3 text-xs">
                            <p className="text-slate-300 flex-1 min-w-[200px]">
                              <strong className="text-cyan-300">Orientação interna:</strong>{' '}
                              {selectedInstagramMessage.commercialReply.orientacaoInterna}
                            </p>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => onSwitchDesk('mesa4')}
                                className="rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
                              >
                                Ver Pré-diagnóstico (M04)
                              </button>
                              {selectedInstagramMessage.triage?.tipoAtendimento !== 'suporte_tecnico' && (
                                <button
                                  type="button"
                                  onClick={() => onSwitchDesk('mesa5')}
                                  className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                                >
                                  Mesa 05 Comercial
                                </button>
                              )}
                            </div>
                          </div>
                        </>
                      )}

                      {!selectedInstagramMessage.commercialReply &&
                        selectedInstagramMessage.replyText && (
                          <div className="rounded-lg border border-pink-500/30 bg-[#070C14] p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-pink-300">
                                Resposta cordial pronta para Instagram
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyInstagramReply(
                                    selectedInstagramMessage.id,
                                    selectedInstagramMessage.replyText!,
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-md bg-pink-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-pink-300"
                              >
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {copiedInstaId === selectedInstagramMessage.id
                                    ? 'Copiado!'
                                    : 'Copiar Resposta para Enviar'}
                                </span>
                              </button>
                            </div>
                            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-100">
                              {selectedInstagramMessage.replyText}
                            </p>
                          </div>
                        )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-400">
                        Há mensagens do Instagram na fila aguardando resposta. Acione diretamente sem esperar o próximo turno.
                      </p>
                      {onProcessInstagramMessage &&
                        instagramQueue.find((m) => m.status === 'unanswered') && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextMsg = instagramQueue.find((m) => m.status === 'unanswered');
                              if (nextMsg) onProcessInstagramMessage(nextMsg.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-pink-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-pink-300 shrink-0"
                          >
                            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                            <span>Responder Próximo Agora (Acionamento Direto)</span>
                          </button>
                        )}
                    </div>
                  )}
                </section>
              )}

              {socialData && (
                <div className="flex flex-col gap-5 rounded-xl border border-slate-800 bg-[#070C14] p-5">
                  {(socialData.mediaPath || socialData.imagemUrl) && (
                    <div className="flex flex-col gap-2.5 border-b border-slate-800/80 pb-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-cyan-400">
                          Arte do Post Gerada (1080×1080 JPEG · Instagram Ready)
                        </span>
                        {socialData.imageModelUsed && (
                          <code className="font-mono text-[11px] text-slate-400">
                            {socialData.imageModelUsed}
                          </code>
                        )}
                      </div>
                      {(() => {
                        const imgSrc = safeMediaSrc(socialData.mediaPath || socialData.imagemUrl);
                        if (!imgSrc) return null;
                        return (
                          <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#05080F] max-w-[320px]">
                            <img
                              src={imgSrc}
                              alt="Arte gerada para publicação no Instagram Affonso Tech"
                              className="aspect-square w-full object-cover"
                            />
                          </div>
                        );
                      })()}
                      {socialData.imagemUrl && (
                        <p className="font-mono text-[11px] text-emerald-300 break-all">
                          imagem_url: {socialData.imagemUrl}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <h3 className="text-xs font-medium text-cyan-400">
                      Legenda para Instagram (com CTA para comentários)
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-100">
                      {socialData.legenda}
                    </p>
                  </div>

                  <div className="border-t border-slate-800/80 pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400">
                        <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hashtags estratégicas</span>
                      </h3>
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        {socialData.hashtags.length}/8
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 font-mono text-xs text-sky-300">
                      {socialData.hashtags.map((tag, idx) => (
                        <span key={`${tag}-${idx}`}>{tag}</span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mesa 04 */}
          {activeDesk === 'mesa4' && diagnosticData && currentStatus !== 'running' && (
            <div className="flex flex-col">
              <div className="pb-4">
                <span className="text-xs font-medium text-cyan-400">
                  Equipamento identificado
                </span>
                <p className="mt-1 font-display text-base font-semibold text-slate-50">
                  {diagnosticData.equipamentoIdentificado}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  {diagnosticData.resumoTecnico}
                </p>
              </div>

              <div className="border-t border-slate-800/80 py-4">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400">
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prováveis causas</span>
                </h3>
                <ul className="mt-2.5 flex flex-col gap-2 text-sm text-slate-200">
                  {diagnosticData.provaveisCausas.map((causa, i) => (
                    <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="font-mono text-xs tabular-nums text-cyan-400 mt-0.5">
                        0{i + 1}.
                      </span>
                      <span>{causa}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-slate-800/80 py-4">
                <h3 className="text-xs font-medium text-cyan-400">
                  Peças e componentes envolvidos
                </h3>
                <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-sm text-slate-200">
                  {diagnosticData.pecasEnvolvidas.map((peca, i) => (
                    <li key={i} className="flex items-start gap-2 leading-relaxed">
                      <span className="text-cyan-400" aria-hidden="true">·</span>
                      <span>{peca}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-slate-800/80 pt-4">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400">
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Checklist de bancada</span>
                </h3>
                <ol className="mt-2.5 flex flex-col gap-2 text-sm text-slate-200">
                  {diagnosticData.checklistBancada.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="font-mono text-xs tabular-nums text-emerald-400 mt-0.5">
                        [{i + 1}]
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {/* Mesa 05 */}
          {activeDesk === 'mesa5' && commercialData && currentStatus !== 'running' && (
            <div className="flex flex-col gap-5">
              <div>
                <h3 className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mensagem pronta para WhatsApp</span>
                </h3>
                <div className="mt-2.5 rounded-lg border border-emerald-500/30 bg-[#071512] p-4">
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-100">
                    {commercialData.mensagemWhatsApp}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-800/80 pt-4">
                <h3 className="text-xs font-medium text-cyan-400">
                  Orientação interna ao consultor
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {commercialData.resumoInterno}
                </p>
              </div>

              {commercialData.whatsappEscalation && (
                <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-medium text-emerald-400">
                      Escalonamento para WhatsApp do Proprietário
                    </h3>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        commercialData.whatsappEscalation.status === 'sent'
                          ? 'text-emerald-300'
                          : commercialData.whatsappEscalation.status === 'sending' ||
                            commercialData.whatsappEscalation.status === 'pending' ||
                            commercialData.whatsappEscalation.status === 'processing'
                          ? 'text-cyan-300'
                          : commercialData.whatsappEscalation.status === 'unconfigured' ||
                            commercialData.whatsappEscalation.status === 'duplicate_skipped'
                          ? 'text-amber-300'
                          : 'text-rose-300'
                      }`}
                    >
                      [{commercialData.whatsappEscalation.status}] {commercialData.whatsappEscalation.message}
                    </span>
                  </div>
                  {(commercialData.whatsappEscalation.dedupeKey ||
                    commercialData.whatsappEscalation.origem ||
                    commercialData.whatsappEscalation.reason) && (
                    <div className="rounded border border-slate-800/80 bg-[#05080F] px-3 py-2 text-[11px] space-y-1">
                      {commercialData.whatsappEscalation.origem && (
                        <p className="text-slate-300">
                          <strong className="text-slate-400">Origem:</strong>{' '}
                          <span className="font-mono">{commercialData.whatsappEscalation.origem}</span>
                          {commercialData.whatsappEscalation.attempts
                            ? ` · Tentativas: ${commercialData.whatsappEscalation.attempts}/3`
                            : ''}
                        </p>
                      )}
                      {commercialData.whatsappEscalation.dedupeKey && (
                        <p className="font-mono text-[10px] text-cyan-200/90 break-all">
                          dedupeKey: {commercialData.whatsappEscalation.dedupeKey}
                        </p>
                      )}
                      {commercialData.whatsappEscalation.reason && (
                        <p className="text-amber-200/95">
                          <strong className="text-slate-400">Motivo:</strong>{' '}
                          {commercialData.whatsappEscalation.reason}
                        </p>
                      )}
                    </div>
                  )}
                  {commercialData.whatsappEscalation.payload && (
                    <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#05080F] p-3 font-mono text-[11px] leading-relaxed text-emerald-200">
                      {JSON.stringify(commercialData.whatsappEscalation.payload, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
