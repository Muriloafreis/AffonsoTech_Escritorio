import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { ShiftClockBar } from './components/ShiftClockBar';
import {
  IsometricOfficeCanvas,
  type AlignmentBroadcastAnim,
  type ReceptionHandoffAnim,
  type SocialCollabAnim,
} from './components/IsometricOfficeCanvas';
import { ControlSidebar } from './components/ControlSidebar';
import { AgentResultModal } from './components/AgentResultModal';
import {
  inferHandoffKind,
  ReceptionModal,
  type ReceptionHandoffKind,
} from './components/ReceptionModal';
import {
  getCachedGmailToken,
  initGmailAuth,
  signInWithGmail,
  signOutGmail,
} from './lib/gmailAuth';
import {
  AGENT_DISPLAY_NAMES,
  getActiveCommercialAgent,
  getActiveReceptionist,
  getActiveResearcherAgent,
  getActiveScriptAgent,
  getActiveSocialAgent,
  getActiveTechAgent,
  getAgentScheduleStatus,
  getDeskAvailabilityInfo,
  getHandoverPhase,
  getShiftType,
  isReceptionOpen,
  type HandoverPhase,
} from './lib/schedule';
import type {
  ActivityLogEntry,
  AffonsoAlignmentGuide,
  AgentExecutionTrace,
  AgentId,
  CommercialMessage,
  CompanyChatEntry,
  ContentFormat,
  DeskInspectId,
  DiagnosticReport,
  EmailTriageResult,
  GmailMessageSummary,
  InstagramChannel,
  InstagramCommercialReply,
  InstagramTriageResult,
  MissionMode,
  NewsScanResult,
  QueuedEmail,
  QueuedInstagramMessage,
  ReadyDelivery,
  ReelsScript,
  ResearchAnalysis,
  ShiftType,
  SocialPackage,
  StepStatus,
  StoredWebhook,
  StoredWebhookCanal,
  WebhookOutboundPayload,
  WebhookTestResult,
  WhatsappEscalationState,
  WhatsappQuoteDeliveryRecord,
} from './types/studio';

const THREE_HOURS_SECONDS = 3 * 3600;
const GEMINI_MODEL = 'gemini-4-hydrogen';
const WEBHOOK_AUTO_SEND_STORAGE_KEY = 'affonso_tech_webhook_auto_send';

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(
      payload?.error || `Falha na comunicação com o servidor (HTTP ${response.status}).`,
    );
  }
  return payload;
}

function nowTimeString(date: Date = new Date()): string {
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function hashManualEmail(sender: string, subject: string, body: string): string {
  const input = `${sender.trim().toLowerCase()}|${subject.trim().toLowerCase()}|${body.trim()}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `manual-${(h >>> 0).toString(36)}`;
}

function hashManualInstagram(
  authorHandle: string,
  channel: InstagramChannel,
  text: string,
): string {
  const input = `${authorHandle.trim().toLowerCase()}|${channel}|${text.trim()}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `ig-manual-${(h >>> 0).toString(36)}`;
}

function formatReelsDeliveryCopy(
  title: string,
  script: ReelsScript,
  social: SocialPackage,
): string {
  const lines = [
    `REELS AFFONSO TECH — ${title}`,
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
      ...script.publicacaoEscrita.slidesOuTopicos.map((s, idx) => `${idx + 1}. ${s}`),
      '',
      script.publicacaoEscrita.textoBase,
    );
  }
  lines.push('', 'LEGENDA INSTAGRAM:', social.legenda.trim(), '', social.hashtags.join(' '));
  return lines.join('\n');
}

function formatAlignmentDeliveryCopy(guide: AffonsoAlignmentGuide): string {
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

const AGENT_NAMES: Record<AgentId, string> = {
  recepcao1: 'Recepcionista 1',
  recepcao2: 'Recepcionista 2',
  pesqD1: 'Pesq. Dia 1',
  pesqD2: 'Pesq. Dia 2',
  pesqN1: 'Pesq. Noite 1',
  pesqN2: 'Pesq. Noite 2',
  rotD1: 'Rot. Dia 1',
  rotD2: 'Rot. Dia 2',
  rotN1: 'Rot. Noite 1',
  rotN2: 'Rot. Noite 2',
  social1: 'Social Media 1',
  social2: 'Social Media 2',
  tecDia: 'Técnico Dia',
  comDia: 'Comercial Dia',
  tecNoite: 'Técnico Noite',
  comNoite: 'Comercial Noite',
};

const RANDOM_EMAIL_POOL: {
  kind: ReceptionHandoffKind;
  sender: string;
  subject: string;
  body: string;
}[] = [
  {
    kind: 'research',
    sender: 'security-watch@cve-alerta.org',
    subject: 'CVE-2026-5921: Falha crítica de zero-click em navegadores Chromium',
    body: 'Alerta urgente de segurança: atualização emergencial liberada para corrigir falha de corrupção de memória (CVE-2026-5921) explorada ativamente via páginas maliciosas. Usuários devem reiniciar o navegador para aplicar o patch imediatamente.',
  },
  {
    kind: 'tech',
    sender: 'oficina.alpha@gmail.com',
    subject: 'PC reiniciando em jogos e placa-mãe apitando 3 vezes',
    body: 'Boa tarde! Meu computador começou a desligar sozinho depois de 10 minutos jogando e às vezes dá 3 bipes curtos ao ligar sem dar vídeo. Uso fonte de 500W e 16GB de RAM DDR4. Qual o diagnóstico provável e valor estimado?',
  },
  {
    kind: 'commercial',
    sender: 'compras@escritorioadv.com.br',
    subject: 'Cotação de upgrade SSD NVMe + limpeza preventiva em 5 estações',
    body: 'Olá Affonso Tech! Precisamos acelerar 5 computadores do nosso escritório que ainda usam HD mecânico e estão muito lentos. Queremos orçamento para troca por SSD NVMe de 500GB com clonagem do sistema e manutenção preventiva.',
  },
  {
    kind: 'research',
    sender: 'boletim@infotechbrasil.com.br',
    subject: 'Golpe do falso comprovante PIX via WhatsApp Web rouba sessões',
    body: 'Novo alerta de cibersegurança: criminosos estão enviando arquivos .zip disfarçados de comprovante de PIX para pequenos comércios, instalando trojan bancário que sequestra sessões ativas no computador.',
  },
  {
    kind: 'tech',
    sender: 'ana.design@studioarte.com.br',
    subject: 'Impressora Canon G3110 com erro 5B00 e almofada cheia',
    body: 'Oi pessoal! Minha impressora Canon Mega Tank G3110 travou piscando a luz laranja 7 vezes com código 5B00 na tela e não imprime mais nada. Vocês fazem reset e troca/limpeza do feltro reservatório?',
  },
  {
    kind: 'commercial',
    sender: 'diretoria@escolanova.edu.br',
    subject: 'Parceria mensal para suporte de rede Wi-Fi e impressoras',
    body: 'Bom dia! Temos 12 computadores administrativos e 3 impressoras Epson em rede cabeada e Wi-Fi. Gostaria de saber os planos de atendimento mensal e SLA da Affonso Tech.',
  },
];

const RANDOM_INSTAGRAM_POOL: {
  channel: InstagramChannel;
  authorHandle: string;
  sender_id: string;
  post_id?: string;
  text: string;
}[] = [
  {
    channel: 'direct',
    authorHandle: '@lucas_mendes_sp',
    sender_id: 'ig_sender_884120',
    text: 'Oi pessoal da Affonso Tech! Meu notebook Lenovo parou de ligar hoje de manhã, só pisca o LED da fonte quando aperto o botão power e não dá imagem na tela. Vocês fazem orçamento?',
  },
  {
    channel: 'direct',
    authorHandle: '@carla.arquitetura',
    sender_id: 'ig_sender_551904',
    text: 'Olá! Meu computador desktop está muito lento para abrir o AutoCAD e demora 5 minutos para iniciar o Windows. Queria saber se vocês fazem upgrade para SSD e formatação com backup.',
  },
  {
    channel: 'comentario',
    authorHandle: '@grafica_expressa',
    sender_id: 'ig_sender_773018',
    post_id: '17984512093847561',
    text: 'Minha impressora Epson L3250 está falhando a tinta preta mesmo com o tanque cheio e puxando duas folhas juntas. Vocês atendem impressora tanque de tinta?',
  },
  {
    channel: 'direct',
    authorHandle: '@rafael_gamer94',
    sender_id: 'ig_sender_319442',
    text: 'Boa tarde! Meu notebook Dell está esquentando demais, fazendo barulho forte na ventoinha e desligando no meio das reuniões. Quanto custa uma revisão e troca de pasta térmica?',
  },
  {
    channel: 'comentario',
    authorHandle: '@mariana_techlife',
    sender_id: 'ig_sender_602875',
    post_id: '17984512093847892',
    text: 'Adorei o Reels explicando os golpes no PIX! Vocês recomendam algum gerenciador de senhas gratuito para iniciantes?',
  },
];

export default function App() {
  // Real clock + Fast Simulation Mode (1 real min = 1 sim hour => 60x speed)
  const [fastSim, setFastSim] = useState(false);
  const [simTimestamp, setSimTimestamp] = useState<number>(() => Date.now());
  const [newsCountdownSeconds, setNewsCountdownSeconds] = useState<number>(THREE_HOURS_SECONDS);
  const lastTickRef = useRef<number>(Date.now());

  const simDate = new Date(simTimestamp);
  const simHour = simDate.getHours();
  const simMinute = simDate.getMinutes();
  const shift: ShiftType = getShiftType(simHour);
  const handoverPhase: HandoverPhase = getHandoverPhase(simHour, simMinute);
  const receptionOpen = isReceptionOpen(simHour, simMinute);
  const activeReceptionist = getActiveReceptionist(simHour, simMinute);

  const activeResearcher = getActiveResearcherAgent(simHour, simMinute);
  const activeScript = getActiveScriptAgent(simHour, simMinute);
  const activeSocial = getActiveSocialAgent(simHour, simMinute);
  const activeTechAgent = getActiveTechAgent(simHour);
  const activeCommercialAgent = getActiveCommercialAgent(simHour);

  // News / Forum Radar + Affonso Tech Alignment Class State
  const [newsScanData, setNewsScanData] = useState<NewsScanResult | null>(null);
  const [newsScanStatus, setNewsScanStatus] = useState<StepStatus>('idle');
  const [isNewsScanning, setIsNewsScanning] = useState(false);
  const [newsScanError, setNewsScanError] = useState<string | null>(null);
  const newsScanInFlightRef = useRef(false);
  const processedForumTopicsRef = useRef<Set<string>>(new Set());

  const [alignmentGuide, setAlignmentGuide] = useState<AffonsoAlignmentGuide | null>(null);
  const [isGeneratingAlignment, setIsGeneratingAlignment] = useState(false);
  const [alignmentError, setAlignmentError] = useState<string | null>(null);
  const alignmentInFlightRef = useRef(false);
  const [alignmentEvent, setAlignmentEvent] = useState<AlignmentBroadcastAnim | null>(null);
  const alignmentTimerRef = useRef<number | null>(null);

  // Gmail OAuth + Deduplicated Queue State
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [emailQueue, setEmailQueue] = useState<QueuedEmail[]>([]);
  const emailQueueRef = useRef<QueuedEmail[]>([]);
  const triagingIdsRef = useRef<Set<string>>(new Set());
  const randomSeqRef = useRef<number>(0);

  const [isFetchingInbox, setIsFetchingInbox] = useState(false);
  const [isTriagingQueue, setIsTriagingQueue] = useState(false);
  const [triageStatus, setTriageStatus] = useState<StepStatus>('idle');
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [triageError, setTriageError] = useState<string | null>(null);
  const [reverifyFeedback, setReverifyFeedback] = useState<string | null>(null);
  const [manualEmergencyNotice, setManualEmergencyNotice] = useState<string | null>(null);
  const manualEmergencyTimerRef = useRef<number | null>(null);
  const [receptionBubbleText, setReceptionBubbleText] = useState<string | null>(null);
  const receptionBubbleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    emailQueueRef.current = emailQueue;
  }, [emailQueue]);

  // Autonomous Pipeline State + Ready Deliveries + Multi-Webhooks (/api/webhooks)
  const [activeMissionMode, setActiveMissionMode] = useState<MissionMode>('conteudo');
  const [deliveries, setDeliveries] = useState<ReadyDelivery[]>([]);
  const [webhooks, setWebhooks] = useState<StoredWebhook[]>([]);
  const [isLoadingWebhooks, setIsLoadingWebhooks] = useState<boolean>(true);
  const [webhookAutoSend, setWebhookAutoSend] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(WEBHOOK_AUTO_SEND_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const webhookAutoSendRef = useRef(webhookAutoSend);
  const isWebhookConfiguredRef = useRef(false);
  const [inboundSecretConfigured, setInboundSecretConfigured] = useState(false);
  const [serverOutboundConfigured, setServerOutboundConfigured] = useState(false);
  const [webhookSyncError, setWebhookSyncError] = useState<string | null>(null);
  const [whatsappDeliveries, setWhatsappDeliveries] = useState<WhatsappQuoteDeliveryRecord[]>([]);

  useEffect(() => {
    webhookAutoSendRef.current = webhookAutoSend;
  }, [webhookAutoSend]);

  const applyWebhooksSnapshot = useCallback(
    (
      nextWebhooks: StoredWebhook[],
      outboundConfiguredFlag?: boolean,
      inboundSecretFlag?: boolean,
    ) => {
      setWebhooks(nextWebhooks);
      const hasActive =
        nextWebhooks.some((w) => w.ativo) || Boolean(outboundConfiguredFlag);
      isWebhookConfiguredRef.current = hasActive;
      if (typeof outboundConfiguredFlag === 'boolean') {
        setServerOutboundConfigured(outboundConfiguredFlag);
      } else {
        setServerOutboundConfigured(hasActive);
      }
      if (typeof inboundSecretFlag === 'boolean') {
        setInboundSecretConfigured(inboundSecretFlag);
      }
    },
    [],
  );

  const fetchWebhooks = useCallback(async () => {
    setIsLoadingWebhooks(true);
    try {
      setWebhookSyncError(null);
      const res = await fetch('/api/webhooks');
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        webhooks?: StoredWebhook[];
        outboundConfigured?: boolean;
        inboundSecretConfigured?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao carregar webhooks do servidor.');
      }
      const list = Array.isArray(data.webhooks) ? data.webhooks : [];
      applyWebhooksSnapshot(
        list,
        Boolean(data.outboundConfigured),
        Boolean(data.inboundSecretConfigured),
      );
    } catch (error) {
      setWebhookSyncError(
        error instanceof Error
          ? error.message
          : 'Erro ao carregar webhooks salvos no servidor.',
      );
    } finally {
      setIsLoadingWebhooks(false);
    }
  }, [applyWebhooksSnapshot]);

  const fetchWhatsappDeliveries = useCallback(async () => {
    try {
      const res = await fetch('/api/webhook/whatsapp-deliveries');
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        deliveries?: WhatsappQuoteDeliveryRecord[];
      };
      if (res.ok && Array.isArray(data.deliveries)) {
        setWhatsappDeliveries(data.deliveries);
      }
    } catch {
      // silent background log refresh
    }
  }, []);

  useEffect(() => {
    void fetchWebhooks();
    void fetchWhatsappDeliveries();
  }, [fetchWebhooks, fetchWhatsappDeliveries]);

  const [step1Status, setStep1Status] = useState<StepStatus>('idle');
  const [step2Status, setStep2Status] = useState<StepStatus>('idle');
  const [step3Status, setStep3Status] = useState<StepStatus>('idle');
  const [step4Status, setStep4Status] = useState<StepStatus>('idle');
  const [step5Status, setStep5Status] = useState<StepStatus>('idle');

  const [researchData, setResearchData] = useState<ResearchAnalysis | null>(null);
  const [scriptData, setScriptData] = useState<ReelsScript | null>(null);
  const [socialData, setSocialData] = useState<SocialPackage | null>(null);
  const [diagnosticData, setDiagnosticData] = useState<DiagnosticReport | null>(null);
  const [commercialData, setCommercialData] = useState<CommercialMessage | null>(null);

  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [step3Error, setStep3Error] = useState<string | null>(null);
  const [step4Error, setStep4Error] = useState<string | null>(null);
  const [step5Error, setStep5Error] = useState<string | null>(null);

  const [selectedInspect, setSelectedInspect] = useState<DeskInspectId | null>(null);
  const [handoffEvent, setHandoffEvent] = useState<ReceptionHandoffAnim | null>(null);
  const [socialCollabEvent, setSocialCollabEvent] = useState<SocialCollabAnim | null>(null);
  const socialCollabTimerRef = useRef<number | null>(null);
  const [commercialStatusBubble, setCommercialStatusBubble] = useState<{
    text: string;
    color?: string;
  } | null>(null);
  const commercialBubbleTimerRef = useRef<number | null>(null);

  // Instagram Direct & Comments Queue (@affonsotech)
  const [instagramQueue, setInstagramQueue] = useState<QueuedInstagramMessage[]>([]);
  const instagramQueueRef = useRef<QueuedInstagramMessage[]>([]);
  const processingInstaIdsRef = useRef<Set<string>>(new Set());
  const instaSeqRef = useRef<number>(0);
  const [isTriagingInstagram, setIsTriagingInstagram] = useState(false);
  const [instagramStatus, setInstagramStatus] = useState<StepStatus>('idle');
  const [instagramError, setInstagramError] = useState<string | null>(null);
  const [instagramFeedback, setInstagramFeedback] = useState<string | null>(null);
  const [selectedInstagramId, setSelectedInstagramId] = useState<string | null>(null);

  useEffect(() => {
    instagramQueueRef.current = instagramQueue;
  }, [instagramQueue]);

  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [companyChats, setCompanyChats] = useState<CompanyChatEntry[]>(() => [
    {
      id: 'init-1',
      time: nowTimeString(),
      speaker: 'Recepcionista 1',
      agentId: 'recepcao1',
      message: 'Modo autônomo ativo! Monitorando apenas e-mails inéditos (Inbox Zero).',
      context: 'recepcao',
    },
    {
      id: 'init-2',
      time: nowTimeString(),
      speaker: 'Pesq. Dia 1',
      agentId: 'pesqD1',
      message: 'De olho nos fóruns abertos (Reddit, BleepingComputer e hardware) para gerar Reels!',
      context: 'expediente',
    },
  ]);

  const abortControllerRef = useRef<AbortController | null>(null);

  const isRunning =
    step1Status === 'running' ||
    step2Status === 'running' ||
    step3Status === 'running' ||
    step4Status === 'running' ||
    step5Status === 'running';
  const isRunningRef = useRef(isRunning);
  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  const showReceptionBubble = useCallback((text: string) => {
    setReceptionBubbleText(text);
    if (receptionBubbleTimerRef.current) {
      window.clearTimeout(receptionBubbleTimerRef.current);
    }
    receptionBubbleTimerRef.current = window.setTimeout(() => {
      setReceptionBubbleText(null);
    }, 4500);
  }, []);

  const showCommercialStatusBubble = useCallback((text: string, color = '#34D399') => {
    setCommercialStatusBubble({ text, color });
    if (commercialBubbleTimerRef.current) {
      window.clearTimeout(commercialBubbleTimerRef.current);
    }
    commercialBubbleTimerRef.current = window.setTimeout(() => {
      setCommercialStatusBubble(null);
    }, 9000);
  }, []);

  const pushLog = useCallback(
    (agentId: AgentId, message: string, kind: ActivityLogEntry['kind'] = 'info') => {
      setLogs((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          time: nowTimeString(),
          agentId,
          message,
          kind,
        },
      ]);
    },
    [],
  );

  const pushChat = useCallback(
    (
      agentId: AgentId,
      message: string,
      context: CompanyChatEntry['context'] = 'expediente',
    ) => {
      setCompanyChats((prev) => [
        ...prev.slice(-45),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          time: nowTimeString(),
          speaker: AGENT_NAMES[agentId],
          agentId,
          message,
          context,
        },
      ]);
    },
    [],
  );

  const buildAgentTrace = useCallback(
    (params: {
      agentId: AgentId;
      agentRole: string;
      inspectId: DeskInspectId;
      deskLabel: string;
      modelUsed?: string;
      decisionTaken: string;
      handoffTarget?: string;
      isManualTrigger?: boolean;
    }): AgentExecutionTrace => {
      const avail = getDeskAvailabilityInfo(params.inspectId, simHour, simMinute);
      let coverageStatus = 'Em turno';
      if (params.isManualTrigger && avail.availabilityMode === 'fora_turno_fila') {
        coverageStatus = 'Plantão / Acionamento direto';
      } else if (avail.coveringAgent && avail.coveringAgent === params.agentId) {
        coverageStatus = `Cobertura ativa (${AGENT_DISPLAY_NAMES[avail.coveringAgent]})`;
      } else if (avail.coveringAgent) {
        coverageStatus = `Cobertura de turno (${AGENT_DISPLAY_NAMES[avail.coveringAgent]})`;
      } else if (avail.availabilityMode === 'pausa_acionamento_direto') {
        coverageStatus = `Acionamento direto (${avail.primaryStatus.toLowerCase()})`;
      } else if (avail.availabilityMode === 'fora_turno_fila') {
        coverageStatus = 'Plantão / Acionamento direto';
      }
      return {
        agentId: params.agentId,
        agentName: AGENT_DISPLAY_NAMES[params.agentId],
        agentRole: params.agentRole,
        deskLabel: params.deskLabel,
        modelUsed: params.modelUsed ?? GEMINI_MODEL,
        decisionTaken: params.decisionTaken,
        handoffTarget: params.handoffTarget,
        coverageStatus,
        executedAt: nowTimeString(),
      };
    },
    [simHour, simMinute],
  );

  const handleCreateWebhook = useCallback(
    async (input: {
      nome: string;
      url: string;
      canal: StoredWebhookCanal;
      padrao: boolean;
      secret?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        setWebhookSyncError(null);
        const res = await fetch('/api/webhooks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...input, ativo: true }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          webhook?: StoredWebhook;
          webhooks?: StoredWebhook[];
          error?: string;
        };
        if (!res.ok || !data.ok) {
          const msg = data.error || 'Falha ao cadastrar webhook.';
          setWebhookSyncError(msg);
          return { ok: false, error: msg };
        }
        if (Array.isArray(data.webhooks)) {
          applyWebhooksSnapshot(data.webhooks);
        }
        pushLog(
          activeSocial.agentId,
          `Webhook "${data.webhook?.nome || input.nome}" cadastrado (${input.canal}).`,
          'success',
        );
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro de rede ao cadastrar webhook.';
        setWebhookSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [activeSocial.agentId, applyWebhooksSnapshot, pushLog],
  );

  const handleUpdateWebhook = useCallback(
    async (
      id: string,
      patch: Partial<Pick<StoredWebhook, 'nome' | 'url' | 'canal' | 'ativo' | 'padrao'>> & {
        secret?: string;
      },
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        setWebhookSyncError(null);
        const res = await fetch(`/api/webhooks/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          webhook?: StoredWebhook;
          webhooks?: StoredWebhook[];
          error?: string;
        };
        if (!res.ok || !data.ok) {
          const msg = data.error || 'Falha ao atualizar webhook.';
          setWebhookSyncError(msg);
          return { ok: false, error: msg };
        }
        if (Array.isArray(data.webhooks)) {
          applyWebhooksSnapshot(data.webhooks);
        }
        pushLog(
          activeSocial.agentId,
          `Webhook "${data.webhook?.nome || id}" atualizado no servidor.`,
          'info',
        );
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro de rede ao atualizar webhook.';
        setWebhookSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [activeSocial.agentId, applyWebhooksSnapshot, pushLog],
  );

  const handleDeleteWebhook = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        setWebhookSyncError(null);
        const res = await fetch(`/api/webhooks/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          webhooks?: StoredWebhook[];
          error?: string;
        };
        if (!res.ok || !data.ok) {
          const msg = data.error || 'Falha ao excluir webhook.';
          setWebhookSyncError(msg);
          return { ok: false, error: msg };
        }
        if (Array.isArray(data.webhooks)) {
          applyWebhooksSnapshot(data.webhooks);
        }
        pushLog(activeSocial.agentId, 'Webhook removido do servidor.', 'info');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro de rede ao excluir webhook.';
        setWebhookSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [activeSocial.agentId, applyWebhooksSnapshot, pushLog],
  );

  const handleToggleWebhookAutoSend = useCallback((enabled: boolean) => {
    setWebhookAutoSend(enabled);
    webhookAutoSendRef.current = enabled;
    try {
      window.localStorage.setItem(WEBHOOK_AUTO_SEND_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const buildWebhookPayload = useCallback(
    (delivery: ReadyDelivery): WebhookOutboundPayload => {
      const timestamp = new Date().toISOString();
      const emptyInstagram = {
        post_id: null,
        comment_id: null,
        sender_id: null,
        legenda: null,
        roteiro_video: null,
        texto_publicacao: null,
        resposta_texto: null,
      };
      const emptyComercial = {
        origem: null,
        cliente: null,
        contato: null,
        resumo_orcamento: null,
        pre_diagnostico: null,
        mensagem_whatsapp: null,
      };

      if (delivery.kind === 'instagram') {
        const isComment = delivery.instagramMessage?.channel === 'comentario';
        const rawPostId = (delivery.postId || delivery.instagramMessage?.post_id || '').trim();
        const postId = isComment && rawPostId ? rawPostId : null;
        const rawCommentId = (
          delivery.commentId ||
          delivery.instagramMessage?.comment_id ||
          delivery.instagramMessage?.id ||
          ''
        ).trim();
        const commentId = isComment && rawCommentId ? rawCommentId : null;
        const senderId =
          (
            delivery.instagramMessage?.sender_id ||
            delivery.senderId ||
            delivery.instagramMessage?.authorHandle ||
            ''
          ).trim() || null;

        return {
          event_type: isComment ? 'responder_comentario' : 'responder_direct',
          canal: 'instagram',
          dedupeKey:
            delivery.dedupeKey ||
            (isComment
              ? `ig_comment:${commentId || delivery.id}`
              : `ig_dm:${delivery.instagramMessage?.id || delivery.id}`),
          timestamp,
          instagram: {
            ...emptyInstagram,
            post_id: postId,
            comment_id: commentId,
            sender_id: senderId,
            resposta_texto: delivery.copyText.trim() || null,
          },
          comercial: emptyComercial,
        };
      }

      if (delivery.kind === 'reels') {
        const script = delivery.script;
        const roteiroVideo = script
          ? [
              `DURACAO_ESTIMADA: ${script.duracaoEstimadaSegundos}s`,
              `GANCHO (${script.gancho.tempo}): ${script.gancho.fala} [Visual: ${script.gancho.visual}]`,
              `DESENVOLVIMENTO (${script.desenvolvimento.tempo}): ${script.desenvolvimento.fala} [Visual: ${script.desenvolvimento.visual}]`,
              `FECHAMENTO / CTA (${script.fechamento.tempo}): ${script.fechamento.fala} [Visual: ${script.fechamento.visual}]`,
            ].join('\n\n')
          : null;

        const textoPublicacao = script?.publicacaoEscrita
          ? [
              script.publicacaoEscrita.titulo
                ? `${script.publicacaoEscrita.titulo} (${script.publicacaoEscrita.formato})`
                : '',
              script.publicacaoEscrita.textoBase,
              script.publicacaoEscrita.slidesOuTopicos.length > 0
                ? `Tópicos / Slides:\n${script.publicacaoEscrita.slidesOuTopicos
                    .map((p) => `• ${p}`)
                    .join('\n')}`
                : '',
            ]
              .filter(Boolean)
              .join('\n\n')
          : delivery.copyText.trim() || null;

        return {
          event_type: roteiroVideo ? 'publicar_reel' : 'publicar_post',
          canal: 'instagram',
          dedupeKey: delivery.dedupeKey || `ig_content:${delivery.id}`,
          timestamp,
          instagram: {
            ...emptyInstagram,
            legenda: (delivery.captionText || delivery.copyText).trim() || null,
            roteiro_video: roteiroVideo,
            texto_publicacao: textoPublicacao,
          },
          comercial: emptyComercial,
        };
      }

      if (delivery.kind === 'alinhamento') {
        return {
          event_type: 'publicar_post',
          canal: 'instagram',
          dedupeKey: delivery.dedupeKey || `ig_post:${delivery.id}`,
          timestamp,
          instagram: {
            ...emptyInstagram,
            legenda: delivery.title.trim() || null,
            texto_publicacao: delivery.copyText.trim() || null,
          },
          comercial: emptyComercial,
        };
      }

      const preDiag = delivery.diagnostic
        ? `${delivery.diagnostic.equipamentoIdentificado}: ${delivery.diagnostic.resumoTecnico}`
        : delivery.originalMessage?.slice(0, 300) || null;
      const resumoOrc = delivery.commercial?.resumoInterno
        ? `${delivery.title} — ${delivery.commercial.resumoInterno}`
        : delivery.title || 'Orçamento / Atendimento Affonso Tech';
      const contato = (delivery.senderId || delivery.sourceLabel || '').trim() || null;

      return {
        event_type: 'orcamento_whatsapp',
        canal: 'gmail',
        dedupeKey: delivery.dedupeKey || `gmail:${delivery.id}:reply`,
        timestamp,
        instagram: emptyInstagram,
        comercial: {
          origem: 'gmail',
          cliente: contato || 'Cliente Gmail',
          contato,
          resumo_orcamento: resumoOrc,
          pre_diagnostico: preDiag,
          mensagem_whatsapp: delivery.copyText.trim() || null,
        },
      };
    },
    [],
  );

  const sendDeliveryWebhook = useCallback(
    async (delivery: ReadyDelivery, isAuto = false) => {
      const payload = buildWebhookPayload(delivery);

      if (
        (payload.event_type === 'responder_comentario' ||
          payload.event_type === 'consultar_post_insights') &&
        (!payload.instagram.post_id || !payload.instagram.post_id.trim())
      ) {
        const blockMessage = `Envio bloqueado: o evento "${payload.event_type}" exige um instagram.post_id válido (ID da publicação) para evitar erro no Make.`;
        setDeliveries((prev) =>
          prev.map((d) =>
            d.id === delivery.id
              ? {
                  ...d,
                  webhookState: {
                    status: 'error',
                    autoDispatched: isAuto,
                    payload,
                    message: blockMessage,
                  },
                }
              : d,
          ),
        );
        pushLog(activeSocial.agentId, blockMessage, 'error');
        return;
      }

      if (!isWebhookConfiguredRef.current) {
        setDeliveries((prev) =>
          prev.map((d) =>
            d.id === delivery.id
              ? {
                  ...d,
                  webhookState: {
                    status: 'error',
                    autoDispatched: isAuto,
                    message:
                      'Cadastre ou ative um Webhook no botão "Conectar Webhook (Instagram / Gmail)" no topo do painel.',
                  },
                }
              : d,
          ),
        );
        return;
      }

      setDeliveries((prev) =>
        prev.map((d) =>
          d.id === delivery.id
            ? {
                ...d,
                webhookState: {
                  status: 'sending',
                  autoDispatched: isAuto,
                  payload,
                  message: isAuto
                    ? 'Roteando e disparando automaticamente via Webhook...'
                    : 'Enviando POST JSON padronizado para o Router do Make...',
                },
              }
            : d,
        ),
      );

      try {
        const res = await fetch('/api/webhook/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payload }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          status?: number;
          statusText?: string;
          error?: string;
          sentAt?: string;
          routedWebhookName?: string;
          routedWebhookCanal?: StoredWebhookCanal;
        };

        if (!res.ok || !data.ok) {
          const errMessage =
            data.error || `Erro ao enviar Webhook (HTTP ${data.status ?? res.status}).`;
          const displayError = isAuto ? `Erro no envio automático: ${errMessage}` : errMessage;
          setDeliveries((prev) =>
            prev.map((d) =>
              d.id === delivery.id
                ? {
                    ...d,
                    webhookState: {
                      status: 'error',
                      statusCode: data.status ?? res.status,
                      statusText: data.statusText,
                      autoDispatched: isAuto,
                      routedWebhookName: data.routedWebhookName,
                      routedWebhookCanal: data.routedWebhookCanal,
                      message: displayError,
                      payload,
                    },
                  }
                : d,
            ),
          );
          pushLog(activeSocial.agentId, `Falha no envio via Webhook: ${errMessage}`, 'error');
          return;
        }

        const code = data.status ?? 200;
        const label = data.statusText || 'OK';
        const viaLabel = data.routedWebhookName ? ` para "${data.routedWebhookName}"` : '';
        const successMessage = isAuto
          ? `Enviado automaticamente${viaLabel} (${code} ${label})`
          : `Enviado com sucesso${viaLabel} (${code} ${label})`;
        setDeliveries((prev) =>
          prev.map((d) =>
            d.id === delivery.id
              ? {
                  ...d,
                  webhookState: {
                    status: 'sent',
                    statusCode: code,
                    statusText: label,
                    autoDispatched: isAuto,
                    routedWebhookName: data.routedWebhookName,
                    routedWebhookCanal: data.routedWebhookCanal,
                    message: successMessage,
                    sentAt: data.sentAt ?? new Date().toISOString(),
                    payload,
                  },
                }
              : d,
          ),
        );
        pushLog(
          activeSocial.agentId,
          isAuto
            ? `Entrega "${delivery.title}" enviada automaticamente${viaLabel} (${code} ${label}).`
            : `Entrega "${delivery.title}" enviada${viaLabel} (${code} ${label}).`,
          'success',
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Erro de rede ao enviar para o Webhook.';
        const displayError = isAuto ? `Erro no envio automático: ${msg}` : msg;
        setDeliveries((prev) =>
          prev.map((d) =>
            d.id === delivery.id
              ? {
                  ...d,
                  webhookState: {
                    status: 'error',
                    autoDispatched: isAuto,
                    message: displayError,
                    payload,
                  },
                }
              : d,
          ),
        );
        pushLog(activeSocial.agentId, `Erro de rede no Webhook: ${msg}`, 'error');
      }
    },
    [activeSocial.agentId, buildWebhookPayload, pushLog],
  );

  const handleTestWebhookById = useCallback(
    async (id: string): Promise<WebhookTestResult> => {
      try {
        const res = await fetch(`/api/webhooks/${encodeURIComponent(id)}/test`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        const data = (await res.json().catch(() => ({}))) as WebhookTestResult;
        const httpStatus = data.status ?? res.status;
        if (!res.ok || !data.ok) {
          const msg = data.error || `Erro HTTP ${httpStatus} ao testar Webhook.`;
          pushLog(
            activeSocial.agentId,
            `Teste do webhook "${data.webhookName || id}" falhou: ${msg}`,
            'error',
          );
          return {
            ok: false,
            status: httpStatus,
            statusText: data.statusText,
            error: msg,
            webhookId: id,
            webhookName: data.webhookName,
          };
        }
        pushLog(
          activeSocial.agentId,
          `Webhook "${data.webhookName || id}" testado com sucesso (${httpStatus} ${data.statusText || 'OK'}).`,
          'success',
        );
        return {
          ok: true,
          status: httpStatus,
          statusText: data.statusText || 'OK',
          sentAt: data.sentAt,
          webhookId: id,
          webhookName: data.webhookName,
          payload: data.payload,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro de rede ao testar Webhook.';
        pushLog(activeSocial.agentId, `Erro de rede no teste do webhook: ${msg}`, 'error');
        return { ok: false, error: msg, webhookId: id };
      }
    },
    [activeSocial.agentId, pushLog],
  );

  const handleSendMakeMappingExample = useCallback(
    async (webhookId?: string): Promise<WebhookTestResult> => {
      try {
        const res = await fetch('/api/webhook/test-outbound', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(webhookId ? { webhookId } : {}),
        });
        const data = (await res.json().catch(() => ({}))) as WebhookTestResult;
        const httpStatus = data.status ?? res.status;
        if (!res.ok || !data.ok) {
          const msg =
            data.error ||
            `Erro HTTP ${httpStatus} ao enviar payload de exemplo para mapeamento no Make.`;
          pushLog(activeSocial.agentId, `Mapeamento Make falhou: ${msg}`, 'error');
          return {
            ok: false,
            status: httpStatus,
            statusText: data.statusText,
            error: msg,
            webhookId: data.webhookId || webhookId,
            webhookName: data.webhookName,
            payload: data.payload,
          };
        }
        pushLog(
          activeSocial.agentId,
          `Payload de exemplo completo enviado para mapeamento no Make${
            data.webhookName ? ` (${data.webhookName})` : ''
          } (${httpStatus} ${data.statusText || 'OK'}).`,
          'success',
        );
        return {
          ok: true,
          status: httpStatus,
          statusText: data.statusText || 'OK',
          sentAt: data.sentAt,
          webhookId: data.webhookId || webhookId,
          webhookName: data.webhookName,
          payload: data.payload,
        };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Erro de rede ao enviar payload de exemplo para mapeamento no Make.';
        pushLog(activeSocial.agentId, `Erro no mapeamento Make: ${msg}`, 'error');
        return { ok: false, error: msg, webhookId };
      }
    },
    [activeSocial.agentId, pushLog],
  );

  const registerDelivery = useCallback(
    (delivery: ReadyDelivery) => {
      setDeliveries((prev) => [delivery, ...prev]);
      if (webhookAutoSendRef.current && isWebhookConfiguredRef.current) {
        void sendDeliveryWebhook(delivery, true);
      }
    },
    [sendDeliveryWebhook],
  );

  const triggerWhatsappCommercialEscalation = useCallback(
    async (
      deliveryId: string,
      params: {
        origem: 'gmail' | 'direct' | 'instagram';
        eventId?: string;
        senderId?: string;
        dedupeKey?: string;
        rawContent?: string;
        cliente: string;
        resumoOrcamento: string;
        preDiagnostico: string;
        mensagemWhatsapp: string;
        emailId?: string;
      },
    ) => {
      const comId = activeCommercialAgent;
      const sendingState: WhatsappEscalationState = {
        status: 'sending',
        origem: params.origem === 'instagram' ? 'direct' : params.origem,
        dedupeKey: params.dedupeKey,
        message: 'Enviando resumo de orçamento para WhatsApp Comercial...',
      };
      const syncEmailEscalation = (state: WhatsappEscalationState) => {
        if (!params.emailId) return;
        const updated = emailQueueRef.current.map((item) =>
          item.id === params.emailId ? { ...item, whatsappEscalation: state } : item,
        );
        emailQueueRef.current = updated;
        setEmailQueue(updated);
      };

      setDeliveries((prev) =>
        prev.map((d) =>
          d.id === deliveryId ? { ...d, whatsappEscalation: sendingState } : d,
        ),
      );
      setCommercialData((prev) =>
        prev ? { ...prev, whatsappEscalation: sendingState } : prev,
      );
      syncEmailEscalation(sendingState);
      showCommercialStatusBubble('Enviando p/ meu WhatsApp...', '#22D3EE');

      try {
        const res = await fetch('/api/webhook/whatsapp-commercial', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origem: params.origem,
            eventId: params.eventId,
            senderId: params.senderId,
            dedupeKey: params.dedupeKey,
            rawContent: params.rawContent,
            cliente: params.cliente,
            resumo_orcamento: params.resumoOrcamento,
            pre_diagnostico: params.preDiagnostico,
            resposta_cliente: params.mensagemWhatsapp,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          escalation?: WhatsappEscalationState;
          error?: string;
        };
        const escalation: WhatsappEscalationState = data.escalation ?? {
          status: res.ok && data.ok ? 'sent' : 'failed',
          origem: params.origem === 'instagram' ? 'direct' : params.origem,
          dedupeKey: params.dedupeKey,
          reason: data.error,
          message:
            data.error ||
            (res.ok ? 'Notificação enviada para WhatsApp.' : `Erro HTTP ${res.status}`),
        };

        setDeliveries((prev) =>
          prev.map((d) =>
            d.id === deliveryId ? { ...d, whatsappEscalation: escalation } : d,
          ),
        );
        setCommercialData((prev) =>
          prev ? { ...prev, whatsappEscalation: escalation } : prev,
        );
        syncEmailEscalation(escalation);

        if (escalation.status === 'sent') {
          showCommercialStatusBubble('WhatsApp enviado! (Orçamento)', '#34D399');
          pushLog(
            comId,
            `Escalonamento WhatsApp Comercial (${escalation.dedupeKey || params.origem}): ${escalation.message}`,
            'success',
          );
          pushChat(
            comId,
            `Resumo de orçamento de ${params.cliente} enviado para o seu WhatsApp!`,
            'missao',
          );
        } else if (escalation.status === 'duplicate_skipped') {
          showCommercialStatusBubble('Duplicidade bloqueada', '#FBBF24');
          pushLog(
            comId,
            `WhatsApp bloqueado por idempotência (${escalation.dedupeKey || params.origem}): ${escalation.reason || escalation.message}`,
            'info',
          );
        } else if (escalation.status === 'unconfigured') {
          showCommercialStatusBubble('WhatsApp s/ webhook config.', '#FBBF24');
          pushLog(comId, escalation.message, 'info');
        } else {
          showCommercialStatusBubble('Falha envio WhatsApp', '#FB7185');
          pushLog(
            comId,
            `Erro WhatsApp Comercial (${escalation.dedupeKey || params.origem}): ${escalation.reason || escalation.message}`,
            'error',
          );
        }
        void fetchWhatsappDeliveries();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro de rede no WhatsApp Comercial.';
        const errState: WhatsappEscalationState = {
          status: 'failed',
          origem: params.origem === 'instagram' ? 'direct' : params.origem,
          dedupeKey: params.dedupeKey,
          reason: msg,
          message: `Falha ao notificar WhatsApp: ${msg}`,
        };
        setDeliveries((prev) =>
          prev.map((d) =>
            d.id === deliveryId ? { ...d, whatsappEscalation: errState } : d,
          ),
        );
        setCommercialData((prev) =>
          prev ? { ...prev, whatsappEscalation: errState } : prev,
        );
        syncEmailEscalation(errState);
        showCommercialStatusBubble('Erro envio WhatsApp', '#FB7185');
        pushLog(comId, errState.message, 'error');
        void fetchWhatsappDeliveries();
      }
    },
    [activeCommercialAgent, fetchWhatsappDeliveries, pushChat, pushLog, showCommercialStatusBubble],
  );

  // Full autonomous Content Chain: Pesquisador -> Roteirista Reels -> Social Media -> ReadyDelivery
  const runContentMission = useCallback(
    async (
      cleanTopic: string,
      formatOverride: ContentFormat,
      signal: AbortSignal,
      sourceLabel: string,
      deliveryTitle?: string,
    ) => {
      setActiveMissionMode('conteudo');
      setResearchData(null);
      setScriptData(null);
      setSocialData(null);
      setStep1Error(null);
      setStep2Error(null);
      setStep3Error(null);

      const researcherId = activeResearcher.agentId;
      const researcherDesk = activeResearcher.deskId;
      const scriptId = activeScript.agentId;
      const scriptDesk = activeScript.deskId;
      const socialId = activeSocial.agentId;
      const socialDesk = activeSocial.deskId;

      setStep1Status('running');
      setStep2Status('idle');
      setStep3Status('idle');
      pushLog(
        researcherId,
        `${AGENT_NAMES[researcherId]} iniciou pauta (${sourceLabel}): "${cleanTopic.slice(0, 60)}"`,
        'info',
      );
      pushChat(
        researcherId,
        `Destrinchando "${cleanTopic.slice(0, 55)}" para passar ao Roteirista!`,
        'missao',
      );

      let researchResult: ResearchAnalysis;
      let researchTrace: AgentExecutionTrace;
      try {
        const rawResearch = await postJson<ResearchAnalysis>(
          '/api/pipeline/research',
          { topic: cleanTopic, format: formatOverride },
          signal,
        );
        researchTrace = buildAgentTrace({
          agentId: researcherId,
          agentRole: 'Pesquisador Tech (Fontes Oficiais & Fóruns)',
          inspectId: researcherDesk,
          deskLabel: researcherDesk.toUpperCase(),
          modelUsed: rawResearch.modelUsed,
          decisionTaken: `Dossiê técnico (${formatOverride === 'ciberseguranca' ? 'Cibersegurança/CVE' : 'Hardware/Tech'}) com ${rawResearch.fontesOficiais?.length ?? 0} fonte(s) oficial(is)/fórum`,
          handoffTarget: `${AGENT_NAMES[scriptId]} (${scriptDesk.toUpperCase()})`,
        });
        researchResult = { ...rawResearch, trace: researchTrace };
        setResearchData(researchResult);
        setStep1Status('completed');
        pushLog(
          researcherId,
          `${AGENT_NAMES[researcherId]} concluiu pesquisa técnica e passou para ${AGENT_NAMES[scriptId]}.`,
          'success',
        );
      } catch (error) {
        if (signal.aborted) return;
        const msg = error instanceof Error ? error.message : 'Erro ao analisar tema.';
        setStep1Status('error');
        setStep1Error(msg);
        pushLog(researcherId, `Pesquisa falhou: ${msg}`, 'error');
        return;
      }

      pushChat(researcherId, `Pauta estruturada entregue para ${AGENT_NAMES[scriptId]}!`, 'missao');
      pushChat(scriptId, 'Recebido! Escrevendo roteiro Reels + publicação escrita.', 'missao');

      setStep2Status('running');
      pushLog(scriptId, `${AGENT_NAMES[scriptId]} acionado — escrevendo roteiro Reels + post.`, 'info');

      let scriptResult: ReelsScript;
      let scriptTrace: AgentExecutionTrace;
      try {
        const rawScript = await postJson<ReelsScript>(
          '/api/pipeline/script',
          { topic: cleanTopic, format: formatOverride, research: researchResult },
          signal,
        );
        scriptTrace = buildAgentTrace({
          agentId: scriptId,
          agentRole: 'Roteirista Reels & Publicações',
          inspectId: scriptDesk,
          deskLabel: scriptDesk.toUpperCase(),
          modelUsed: rawScript.modelUsed,
          decisionTaken: `Gerou roteiro Reels (${rawScript.duracaoEstimadaSegundos}s) + ${rawScript.publicacaoEscrita?.formato ?? 'Post Escrito'}`,
          handoffTarget: `${AGENT_NAMES[socialId]} (${socialDesk.toUpperCase()})`,
        });
        scriptResult = { ...rawScript, trace: scriptTrace };
        setScriptData(scriptResult);
        setStep2Status('completed');
        pushLog(
          scriptId,
          `${AGENT_NAMES[scriptId]} finalizou roteiro e entregou para ${AGENT_NAMES[socialId]}.`,
          'success',
        );
        pushChat(scriptId, `Roteiro + publicação prontos! Passando para ${AGENT_NAMES[socialId]}.`, 'missao');
      } catch (error) {
        if (signal.aborted) return;
        const msg = error instanceof Error ? error.message : 'Erro ao escrever roteiro.';
        setStep2Status('error');
        setStep2Error(msg);
        pushLog(scriptId, `${AGENT_NAMES[scriptId]} falhou: ${msg}`, 'error');
        return;
      }

      pushChat(socialId, 'Fechado! Criando arte 1080×1080 JPEG, legenda + 8 hashtags.', 'missao');
      setStep3Status('running');
      pushLog(
        socialId,
        `${AGENT_NAMES[socialId]} acionado — criando arte JPEG, legenda e 8 hashtags.`,
        'info',
      );

      try {
        const rawSocial = await postJson<SocialPackage>(
          '/api/pipeline/social',
          { topic: cleanTopic, format: formatOverride, script: scriptResult },
          signal,
        );
        const socialTrace = buildAgentTrace({
          agentId: socialId,
          agentRole: 'Social Media @affonsotech',
          inspectId: socialDesk,
          deskLabel: socialDesk.toUpperCase(),
          modelUsed: rawSocial.modelUsed,
          decisionTaken: `Pacote instagram_post pronto (${rawSocial.hashtags.length} hashtags${rawSocial.imagemUrl ? ' + arte JPEG' : ''})`,
          handoffTarget: 'Fila de Entregas & Webhook Make (instagram_post)',
        });
        const socialResult: SocialPackage = { ...rawSocial, trace: socialTrace };
        setSocialData(socialResult);
        setStep3Status('completed');
        pushLog(
          socialId,
          `Entrega pronta por ${AGENT_NAMES[socialId]}! Adicionada à fila de aprovação.`,
          'success',
        );
        pushChat(socialId, 'Roteiro + legenda prontos na fila de entregas!', 'missao');

        const captionWithHashtags = [
          socialResult.legenda.trim(),
          socialResult.hashtags.join(' '),
        ]
          .filter(Boolean)
          .join('\n\n');
        const title = deliveryTitle || cleanTopic.slice(0, 72);
        const delivery: ReadyDelivery = {
          id: `del-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'reels',
          title,
          sourceLabel,
          createdAt: nowTimeString(),
          targetDesk: socialDesk,
          copyLabel: 'Copiar Roteiro + Legenda',
          copyText: formatReelsDeliveryCopy(title, scriptResult, socialResult),
          captionText: captionWithHashtags,
          previewText: `${scriptResult.gancho.fala} — ${socialResult.legenda}`,
          senderId: sourceLabel,
          originalMessage: cleanTopic,
          imagemUrl: socialResult.imagemUrl ?? null,
          agentLabel: `${AGENT_DISPLAY_NAMES[researcherId]} ➔ ${AGENT_DISPLAY_NAMES[scriptId]} ➔ ${AGENT_DISPLAY_NAMES[socialId]}`,
          decisionLabel: `${formatOverride === 'ciberseguranca' ? 'Notícia/CVE Tech' : 'Hardware/Tech'} ➔ Reels + Post Escrito`,
          stageTraces: [researchTrace, scriptTrace, socialTrace],
          research: researchResult,
          script: scriptResult,
          social: socialResult,
        };
        registerDelivery(delivery);
      } catch (error) {
        if (signal.aborted) return;
        const msg = error instanceof Error ? error.message : 'Erro ao criar legenda.';
        setStep3Status('error');
        setStep3Error(msg);
        pushLog(socialId, `${AGENT_NAMES[socialId]} falhou: ${msg}`, 'error');
      }
    },
    [
      activeResearcher.agentId,
      activeResearcher.deskId,
      activeScript.agentId,
      activeScript.deskId,
      activeSocial.agentId,
      activeSocial.deskId,
      buildAgentTrace,
      pushChat,
      pushLog,
      registerDelivery,
    ],
  );

  // Full autonomous Tech Chain: Técnico Diagnóstico -> Consultor Comercial -> ReadyDelivery
  const runTechMission = useCallback(
    async (
      cleanSymptoms: string,
      signal: AbortSignal,
      sourceLabel = 'Recepção (E-mail Inédito)',
      deliveryTitle?: string,
      senderId?: string,
      emailId?: string,
    ) => {
      setActiveMissionMode('tecnico');
      setDiagnosticData(null);
      setCommercialData(null);
      setStep4Error(null);
      setStep5Error(null);

      const techId = activeTechAgent;
      const comId = activeCommercialAgent;

      setStep4Status('running');
      setStep5Status('idle');
      pushLog(techId, `${AGENT_NAMES[techId]} acionado — diagnosticando equipamento.`, 'info');
      pushChat(techId, 'Analisando os sintomas na bancada técnica...', 'missao');

      let diagnosticResult: DiagnosticReport;
      let diagnosticTrace: AgentExecutionTrace;
      try {
        const rawDiagnostic = await postJson<DiagnosticReport>(
          '/api/pipeline/diagnostic',
          { symptoms: cleanSymptoms },
          signal,
        );
        diagnosticTrace = buildAgentTrace({
          agentId: techId,
          agentRole: 'Técnico Diagnóstico (Bancada)',
          inspectId: 'mesa4',
          deskLabel: 'M04',
          modelUsed: rawDiagnostic.modelUsed,
          decisionTaken: `Pré-diagnóstico: ${rawDiagnostic.equipamentoIdentificado} (${rawDiagnostic.provaveisCausas.length} causa(s))`,
          handoffTarget: `${AGENT_NAMES[comId]} (M05)`,
        });
        diagnosticResult = { ...rawDiagnostic, trace: diagnosticTrace };
        setDiagnosticData(diagnosticResult);
        setStep4Status('completed');
        pushLog(
          techId,
          `${AGENT_NAMES[techId]} concluiu o diagnóstico e levou a ${AGENT_NAMES[comId]}.`,
          'success',
        );
        pushChat(
          techId,
          `Diagnóstico pronto: ${diagnosticResult.equipamentoIdentificado}.`,
          'missao',
        );
      } catch (error) {
        if (signal.aborted) return;
        const msg = error instanceof Error ? error.message : 'Erro ao diagnosticar equipamento.';
        setStep4Status('error');
        setStep4Error(msg);
        pushLog(techId, `${AGENT_NAMES[techId]} falhou: ${msg}`, 'error');
        return;
      }

      pushChat(comId, 'Beleza, montando orçamento cordial no WhatsApp!', 'missao');
      setStep5Status('running');
      pushLog(comId, `${AGENT_NAMES[comId]} acionado — redigindo mensagem de WhatsApp.`, 'info');

      try {
        const rawCommercial = await postJson<CommercialMessage>(
          '/api/pipeline/commercial',
          { symptoms: cleanSymptoms, diagnostic: diagnosticResult },
          signal,
        );
        const commercialTrace = buildAgentTrace({
          agentId: comId,
          agentRole: 'Consultor Comercial & Orçamentos',
          inspectId: 'mesa5',
          deskLabel: 'M05',
          modelUsed: rawCommercial.modelUsed,
          decisionTaken: `Proposta técnica (${diagnosticResult.equipamentoIdentificado}) + escalonamento WhatsApp Comercial`,
          handoffTarget: 'Webhook Make (Gmail) + Webhook WhatsApp Comercial',
        });
        const commercialResult: CommercialMessage = { ...rawCommercial, trace: commercialTrace };
        setCommercialData(commercialResult);
        setStep5Status('completed');
        pushLog(comId, 'Atendimento técnico concluído! Orçamento pronto na fila.', 'success');
        pushChat(comId, 'Mensagem de WhatsApp pronta na fila de entregas!', 'missao');

        const delivery: ReadyDelivery = {
          id: `del-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'orcamento',
          title: deliveryTitle || diagnosticResult.equipamentoIdentificado,
          sourceLabel,
          createdAt: nowTimeString(),
          targetDesk: 'mesa5',
          copyLabel: 'Copiar WhatsApp',
          copyText: commercialResult.mensagemWhatsApp,
          previewText: commercialResult.mensagemWhatsApp,
          senderId: senderId || sourceLabel,
          originalMessage: cleanSymptoms,
          agentLabel: `${AGENT_DISPLAY_NAMES[techId]} ➔ ${AGENT_DISPLAY_NAMES[comId]}`,
          decisionLabel: `Suporte Técnico (${diagnosticResult.equipamentoIdentificado}) ➔ Bancada M04 ➔ Comercial M05 + WhatsApp`,
          stageTraces: [diagnosticTrace, commercialTrace],
          diagnostic: diagnosticResult,
          commercial: commercialResult,
        };
        registerDelivery(delivery);
        void triggerWhatsappCommercialEscalation(delivery.id, {
          origem: 'gmail',
          eventId: emailId || delivery.id,
          senderId: senderId || sourceLabel,
          dedupeKey: emailId ? `gmail:${emailId}:orcamento` : undefined,
          rawContent: cleanSymptoms,
          cliente: senderId || sourceLabel,
          resumoOrcamento: `${delivery.title} — ${commercialResult.resumoInterno}`,
          preDiagnostico: `${diagnosticResult.equipamentoIdentificado}: ${diagnosticResult.resumoTecnico}`,
          mensagemWhatsapp: commercialResult.mensagemWhatsApp,
          emailId,
        });
      } catch (error) {
        if (signal.aborted) return;
        const msg = error instanceof Error ? error.message : 'Erro ao redigir mensagem comercial.';
        setStep5Status('error');
        setStep5Error(msg);
        pushLog(comId, `${AGENT_NAMES[comId]} falhou: ${msg}`, 'error');
      }
    },
    [
      activeCommercialAgent,
      activeTechAgent,
      buildAgentTrace,
      pushChat,
      pushLog,
      registerDelivery,
      triggerWhatsappCommercialEscalation,
    ],
  );

  // Fonte 2: Autonomous Open-Forum Scan every 3h (or forced) -> automatically triggers full Reels chain!
  const triggerNewsScan = useCallback(async () => {
    if (newsScanInFlightRef.current) return;
    newsScanInFlightRef.current = true;
    setIsNewsScanning(true);
    setNewsScanStatus('running');
    setNewsScanError(null);
    setNewsCountdownSeconds(THREE_HOURS_SECONDS);

    const researcherId = activeResearcher.agentId;
    const researcherLabel = AGENT_NAMES[researcherId];
    pushLog(
      researcherId,
      `${researcherLabel} chamou API Gemini (${GEMINI_MODEL} + Google Search) para varredura em fóruns abertos.`,
      'info',
    );
    pushChat(
      researcherId,
      'Vasculhando fóruns abertos via Google Search com Gemini!',
      'expediente',
    );

    try {
      const result = await postJson<NewsScanResult>('/api/pipeline/news-scan', {
        researcherLabel,
      });
      setNewsScanData(result);
      setNewsScanStatus('completed');
      pushLog(
        researcherId,
        `Varredura em fóruns concluída (${result.modelUsed ?? GEMINI_MODEL}): ${result.highlights.length} assunto(s) real(is) encontrado(s).`,
        'success',
      );

      // Pick first fresh highlight and automatically run full Research -> Script -> Social Media chain
      const chosen =
        result.highlights.find((h) => !processedForumTopicsRef.current.has(h.titulo)) ??
        result.highlights[0];

      if (chosen) {
        processedForumTopicsRef.current.add(chosen.titulo);
        const forumSource = chosen.fonteForum
          ? `Fóruns Abertos (${chosen.fonteForum})`
          : 'Fóruns Abertos (Radar 3h)';
        const formatChoice: ContentFormat =
          chosen.categoria === 'Cibersegurança' ? 'ciberseguranca' : 'hardware';

        pushChat(
          researcherId,
          `Achei pauta quente (${chosen.fonteForum || chosen.categoria}): "${chosen.titulo}". Acionando equipe!`,
          'missao',
        );

        if (!isRunningRef.current) {
          abortControllerRef.current?.abort();
          const controller = new AbortController();
          abortControllerRef.current = controller;
          await runContentMission(
            `${chosen.titulo} — ${chosen.resumo} — Pauta sugerida: ${chosen.sugestaoReels}`,
            formatChoice,
            controller.signal,
            forumSource,
            chosen.titulo,
          );
        }
      }
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Erro ao vasculhar fóruns abertos via Gemini.';
      setNewsScanData(null);
      setNewsScanStatus('error');
      setNewsScanError(msg);
      pushLog(researcherId, `Erro de API na varredura de fóruns: ${msg}`, 'error');
    } finally {
      newsScanInFlightRef.current = false;
      setIsNewsScanning(false);
    }
  }, [activeResearcher.agentId, pushChat, pushLog, runContentMission]);

  // Pesquisa sobre a Affonso Tech + Aula/Guia de Alinhamento para Todos os Agentes
  const triggerAlignmentClass = useCallback(async () => {
    if (alignmentInFlightRef.current) return;
    alignmentInFlightRef.current = true;
    setIsGeneratingAlignment(true);
    setAlignmentError(null);

    const researcherId = activeResearcher.agentId;
    const researcherDesk = activeResearcher.deskId;
    const researcherLabel = AGENT_NAMES[researcherId];

    pushLog(
      researcherId,
      `${researcherLabel} iniciou pesquisa sobre a Affonso Tech (${GEMINI_MODEL} + Google Search) para montar aula de alinhamento para toda a equipe.`,
      'info',
    );
    pushChat(
      researcherId,
      'Pesquisando referências da Affonso Tech e montando a aula de alinhamento para todo o time!',
      'missao',
    );

    try {
      const result = await postJson<AffonsoAlignmentGuide>('/api/pipeline/affonso-alignment', {
        researcherLabel,
      });
      setAlignmentGuide(result);

      if (alignmentTimerRef.current) {
        window.clearTimeout(alignmentTimerRef.current);
      }
      setAlignmentEvent({
        id: Date.now(),
        researcherAgent: researcherId,
        researcherDesk,
        receptionAgent: activeReceptionist,
        scriptAgent: activeScript.agentId,
        socialAgent: activeSocial.agentId,
        techAgent: activeTechAgent,
        commercialAgent: activeCommercialAgent,
        researcherBubble: 'Pessoal, montei a aula de alinhamento da Affonso Tech para todo o time!',
        teamReplyBubble: 'Ótimo, já vamos aplicar nas próximas demandas!',
      });
      alignmentTimerRef.current = window.setTimeout(() => {
        setAlignmentEvent(null);
      }, 8500);

      pushChat(
        researcherId,
        'Pessoal, montei a aula de alinhamento da Affonso Tech para todo o time!',
        'missao',
      );
      pushChat(
        activeReceptionist ?? 'recepcao1',
        'Ótimo, já vamos aplicar na triagem de entrada e encaminhamentos!',
        'recepcao',
      );
      pushChat(
        activeScript.agentId,
        'Excelente! Vamos usar esse tom de voz e didática nos próximos Reels!',
        'missao',
      );
      pushChat(
        activeSocial.agentId,
        'Alinhado! Direct Instagram @affonsotech e legendas seguindo o guia.',
        'missao',
      );
      pushChat(
        activeTechAgent,
        'Show! Diagnósticos de PCs, notebooks e impressoras alinhados com o padrão!',
        'missao',
      );
      pushChat(
        activeCommercialAgent,
        'Perfeito! Propostas comerciais e WhatsApp seguindo o posicionamento da marca!',
        'missao',
      );

      pushLog(
        researcherId,
        `Aula de alinhamento "${result.titulo}" publicada por ${researcherLabel} para todos os 6 cargos.`,
        'success',
      );

      const researcherTrace = buildAgentTrace({
        agentId: researcherId,
        agentRole: 'Pesquisador Tech (Aula de Alinhamento)',
        inspectId: researcherDesk,
        deskLabel: researcherDesk.toUpperCase(),
        modelUsed: result.modelUsed,
        decisionTaken: `Publicou Aula "${result.titulo}" (${result.diretrizesPorCargo.length} cargos)`,
        handoffTarget: 'Todos os 6 cargos do escritório',
      });

      const delivery: ReadyDelivery = {
        id: `del-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'alinhamento',
        title: result.titulo,
        sourceLabel: `Aula Affonso Tech · ${researcherLabel}`,
        createdAt: nowTimeString(),
        targetDesk: researcherDesk,
        copyLabel: 'Copiar Aula Completa',
        copyText: formatAlignmentDeliveryCopy(result),
        previewText: result.posicionamentoMarca,
        senderId: researcherLabel,
        originalMessage: 'Pesquisa Affonso Tech & Alinhamento da Equipe',
        agentLabel: researcherLabel,
        decisionLabel: 'Aula & Guia de Alinhamento Padrão Affonso Tech (6 cargos)',
        stageTraces: [researcherTrace],
        alignment: result,
      };
      registerDelivery(delivery);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Erro ao gerar pesquisa e aula da Affonso Tech via Gemini.';
      setAlignmentError(msg);
      pushLog(researcherId, `Erro de API na Aula Affonso Tech: ${msg}`, 'error');
    } finally {
      alignmentInFlightRef.current = false;
      setIsGeneratingAlignment(false);
    }
  }, [
    activeCommercialAgent,
    activeReceptionist,
    activeResearcher.agentId,
    activeResearcher.deskId,
    activeScript.agentId,
    activeSocial.agentId,
    activeTechAgent,
    buildAgentTrace,
    pushChat,
    pushLog,
    registerDelivery,
  ]);

  // Clock + Fast Sim + 3-hour countdown ticker
  useEffect(() => {
    lastTickRef.current = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const realDeltaMs = now - lastTickRef.current;
      lastTickRef.current = now;

      const simDeltaSec = fastSim
        ? (realDeltaMs / 1000) * 60
        : realDeltaMs / 1000;

      if (fastSim) {
        setSimTimestamp((prev) => prev + realDeltaMs * 60);
      } else {
        setSimTimestamp(now);
      }

      setNewsCountdownSeconds((prev) => {
        if (newsScanInFlightRef.current) return prev;
        const next = prev - simDeltaSec;
        if (next <= 0) {
          void triggerNewsScan();
          return THREE_HOURS_SECONDS;
        }
        return next;
      });
    }, 500);
    return () => window.clearInterval(interval);
  }, [fastSim, triggerNewsScan]);

  // Log & chat for 10-minute shift handovers (06h50 & 18h50) and 12x36 shift change
  const prevHandoverRef = useRef<HandoverPhase>(handoverPhase);
  const prevShiftRef = useRef<ShiftType>(shift);

  useEffect(() => {
    if (prevHandoverRef.current !== handoverPhase) {
      prevHandoverRef.current = handoverPhase;
      if (handoverPhase === 'to-dia') {
        pushLog(
          'pesqD1',
          'Passagem de plantão (06h50): Equipe Dia chegando para alinhamento com Equipe Noite.',
          'info',
        );
        pushChat(
          'pesqN1',
          'Passando o bastão às 06h50! Radar de fóruns e pendências atualizados para o Turno Dia.',
          'expediente',
        );
        pushChat(
          'pesqD1',
          'Bom descanso! Já estamos assumindo as mesas às 07h00.',
          'expediente',
        );
      } else if (handoverPhase === 'to-noite') {
        pushLog(
          'pesqN1',
          'Passagem de plantão (18h50): Equipe Noite chegando para alinhamento com Equipe Dia.',
          'info',
        );
        pushChat(
          'tecDia',
          'Passando os chamados da bancada às 18h50 para o Técnico Noite!',
          'expediente',
        );
        pushChat(
          'tecNoite',
          'Recebido! Plantão noturno 12x36 assumindo a bancada.',
          'expediente',
        );
      }
    }

    if (prevShiftRef.current !== shift) {
      prevShiftRef.current = shift;
      if (shift === 'noite') {
        pushLog('pesqN1', 'Turno Noite 12x36 (19h–07h) assumiu as bancadas.', 'info');
        pushChat('pesqD1', 'Turno encerrado! Indo descansar nas camas do apartamento.', 'apartamento');
      } else {
        pushLog('pesqD1', 'Turno Dia 12x36 (07h–19h) assumiu as bancadas.', 'info');
        pushChat('pesqN1', 'Plantão noturno concluído! Partiu cama no apartamento.', 'apartamento');
      }
    }
  }, [handoverPhase, shift, pushChat, pushLog]);

  // Log & chat for Social Media meal breaks
  const prevReceptionOpenRef = useRef<boolean>(receptionOpen);
  const social1Status = getAgentScheduleStatus('social1', simHour, simMinute);
  const social2Status = getAgentScheduleStatus('social2', simHour, simMinute);
  const prevSocial1Ref = useRef(social1Status);
  const prevSocial2Ref = useRef(social2Status);

  useEffect(() => {
    if (prevSocial1Ref.current !== social1Status) {
      prevSocial1Ref.current = social1Status;
      if (social1Status === 'Almoçando') {
        pushChat('social1', 'Pausa do almoço (11h30–12h30)! Indo para a cozinha.', 'apartamento');
      } else if (social1Status === 'Em turno') {
        pushChat('social1', 'Mesa 03A ativa! Publicações e métricas em dia.', 'expediente');
      } else if (social1Status === 'Folga') {
        pushChat('social1', 'Fim de expediente (16h00)! Social 2 segura o restante.', 'apartamento');
      }
    }
    if (prevSocial2Ref.current !== social2Status) {
      prevSocial2Ref.current = social2Status;
      if (social2Status === 'Jantando') {
        pushChat('social2', 'Hora do jantar (17h30–18h30)! Já volto para o fechamento.', 'apartamento');
      } else if (social2Status === 'Em turno') {
        pushChat('social2', 'Mesa 03B online! Alinhando pauta com Social 1.', 'expediente');
      } else if (social2Status === 'Folga') {
        pushChat('social2', 'Turno encerrado (21h00)! Descansando no apartamento.', 'apartamento');
      }
    }
  }, [social1Status, social2Status, pushChat]);

  const executeHandoffForTriagedEmail = useCallback(
    async (
      email: QueuedEmail,
      triage: EmailTriageResult,
      kindOverride?: ReceptionHandoffKind,
    ) => {
      const recId: 'recepcao1' | 'recepcao2' = activeReceptionist ?? 'recepcao1';
      const kind = kindOverride ?? inferHandoffKind(triage);
      const summaryText = email.subject
        ? `${email.subject}\nResumo da Recepção: ${triage.resumo}\nConteúdo: ${email.body.slice(0, 600)}`
        : email.body.slice(0, 600);

      if (kind === 'research') {
        setHandoffEvent({
          id: Date.now(),
          type: 'research',
          targetDesk: activeResearcher.deskId,
          targetAgent: activeResearcher.agentId,
          bubbleText: 'Alerta/Notícia Tech classificada!',
          replyText: 'Recebido! Pesquisando e passando ao Roteirista!',
        });

        pushChat(
          recId,
          `E-mail "${triage.categoria}" (${email.id}) encaminhado para ${AGENT_NAMES[activeResearcher.agentId]}!`,
          'recepcao',
        );
        pushChat(
          activeResearcher.agentId,
          'Recebido! Estruturando pauta e acionando Roteirista + Social Media!',
          'missao',
        );
        pushLog(
          recId,
          `Recepção classificou como "${triage.categoria}" e encaminhou para ${AGENT_NAMES[activeResearcher.agentId]} (cadeia completa Reels).`,
          'info',
        );

        if (!isRunningRef.current) {
          abortControllerRef.current?.abort();
          const controller = new AbortController();
          abortControllerRef.current = controller;
          await runContentMission(
            summaryText,
            'ciberseguranca',
            controller.signal,
            'Recepção (E-mail Inédito)',
            email.subject || triage.resumo,
          );
        }
        return;
      }

      if (kind === 'tech') {
        setHandoffEvent({
          id: Date.now(),
          type: 'tech',
          targetDesk: 'mesa4',
          targetAgent: activeTechAgent,
          bubbleText: 'Pedido de Orçamento Técnico!',
          replyText: 'Entendido! Diagnosticando na bancada...',
        });

        pushChat(
          recId,
          `Pedido técnico inédito (${email.id}) encaminhado para ${AGENT_NAMES[activeTechAgent]}!`,
          'recepcao',
        );
        pushChat(activeTechAgent, 'Recebido! Iniciando diagnóstico e checklist de bancada.', 'missao');
        pushLog(recId, `Recepção classificou como "${triage.categoria}" e encaminhou para Mesa 04 & Mesa 05.`, 'info');

        if (!isRunningRef.current) {
          abortControllerRef.current?.abort();
          const controller = new AbortController();
          abortControllerRef.current = controller;
          await runTechMission(
            email.body,
            controller.signal,
            'Recepção (E-mail Inédito)',
            email.subject,
            email.sender,
            email.id,
          );
        }
        return;
      }

      setActiveMissionMode('tecnico');
      setHandoffEvent({
        id: Date.now(),
        type: 'tech',
        targetDesk: 'mesa4',
        targetAgent: activeTechAgent,
        bubbleText: 'Orçamento no e-mail — pré-diagnóstico!',
        replyText: 'Analisando escopo técnico p/ Comercial!',
      });

      pushChat(
        recId,
        `E-mail "${triage.categoria}" (${email.id}) enviado primeiro para ${AGENT_NAMES[activeTechAgent]} (pré-diagnóstico) ➔ ${AGENT_NAMES[activeCommercialAgent]}.`,
        'recepcao',
      );
      pushChat(activeTechAgent, 'Recebido! Gerando pré-diagnóstico técnico e pontos de atenção.', 'missao');
      pushLog(
        recId,
        `Recepção classificou como "${triage.categoria}" e encaminhou para Mesa 04 (pré-diagnóstico) ➔ Mesa 05 Comercial.`,
        'info',
      );

      if (!isRunningRef.current) {
        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;
        setDiagnosticData(null);
        setStep4Status('running');
        setStep4Error(null);
        setCommercialData(null);
        setStep5Status('idle');
        setStep5Error(null);
        try {
          const rawDiagnostic = await postJson<DiagnosticReport>(
            '/api/pipeline/diagnostic',
            { symptoms: email.body },
            controller.signal,
          );
          const diagnosticTrace = buildAgentTrace({
            agentId: activeTechAgent,
            agentRole: 'Técnico Diagnóstico (Pré-Diagnóstico Orçamento)',
            inspectId: 'mesa4',
            deskLabel: 'M04',
            modelUsed: rawDiagnostic.modelUsed,
            decisionTaken: `Pré-diagnóstico técnico (${rawDiagnostic.equipamentoIdentificado}) + pontos de atenção`,
            handoffTarget: `${AGENT_NAMES[activeCommercialAgent]} (M05 Comercial)`,
          });
          const diagnosticResult: DiagnosticReport = { ...rawDiagnostic, trace: diagnosticTrace };
          setDiagnosticData(diagnosticResult);
          setStep4Status('completed');
          pushLog(
            activeTechAgent,
            `Mesa 04 concluiu pré-diagnóstico (${diagnosticResult.equipamentoIdentificado}) e passou para Mesa 05.`,
            'success',
          );

          setStep5Status('running');
          pushChat(activeCommercialAgent, 'Pré-diagnóstico recebido! Estruturando orçamento e WhatsApp.', 'missao');

          const rawCommercial = await postJson<CommercialMessage>(
            '/api/pipeline/commercial',
            { symptoms: email.body, diagnostic: diagnosticResult, triage },
            controller.signal,
          );
          const commercialTrace = buildAgentTrace({
            agentId: activeCommercialAgent,
            agentRole: 'Consultor Comercial & Orçamentos',
            inspectId: 'mesa5',
            deskLabel: 'M05',
            modelUsed: rawCommercial.modelUsed,
            decisionTaken: `Orçamento estruturado (${triage.categoria}) c/ pré-diagnóstico M04 + WhatsApp Comercial`,
            handoffTarget: 'Webhook Make (Gmail) + Webhook WhatsApp Comercial',
          });
          const commercialResult: CommercialMessage = { ...rawCommercial, trace: commercialTrace };
          setCommercialData(commercialResult);
          setStep5Status('completed');
          pushLog(activeCommercialAgent, 'Mesa 05 gerou resposta comercial completa via Gemini.', 'success');

          const delivery: ReadyDelivery = {
            id: `del-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            kind: 'orcamento',
            title: email.subject || 'Resposta Comercial',
            sourceLabel: 'Recepção (E-mail Inédito)',
            createdAt: nowTimeString(),
            targetDesk: 'mesa5',
            copyLabel: 'Copiar WhatsApp',
            copyText: commercialResult.mensagemWhatsApp,
            previewText: commercialResult.mensagemWhatsApp,
            senderId: email.sender,
            originalMessage: email.body,
            agentLabel: `${AGENT_DISPLAY_NAMES[recId]} ➔ ${AGENT_DISPLAY_NAMES[activeTechAgent]} ➔ ${AGENT_DISPLAY_NAMES[activeCommercialAgent]}`,
            decisionLabel: `Orçamento (${diagnosticResult.equipamentoIdentificado}) ➔ M04 + M05 + WhatsApp`,
            stageTraces: [
              ...(triage.trace ? [triage.trace] : []),
              diagnosticTrace,
              commercialTrace,
            ],
            diagnostic: diagnosticResult,
            commercial: commercialResult,
          };
          registerDelivery(delivery);
          void triggerWhatsappCommercialEscalation(delivery.id, {
            origem: 'gmail',
            eventId: email.id,
            senderId: email.sender,
            dedupeKey: `gmail:${email.id}:orcamento`,
            rawContent: email.body,
            cliente: email.sender,
            resumoOrcamento: `${delivery.title} — ${commercialResult.resumoInterno}`,
            preDiagnostico: `${diagnosticResult.equipamentoIdentificado}: ${diagnosticResult.resumoTecnico}`,
            mensagemWhatsapp: commercialResult.mensagemWhatsApp,
            emailId: email.id,
          });
        } catch (err) {
          if (!controller.signal.aborted) {
            const msg = err instanceof Error ? err.message : 'Erro no fluxo técnico/comercial.';
            setStep4Status((prev) => (prev === 'running' ? 'error' : prev));
            setStep5Status('error');
            setStep5Error(msg);
            pushLog(activeCommercialAgent, `Fluxo de orçamento falhou: ${msg}`, 'error');
          }
        }
      }
    },
    [
      activeCommercialAgent,
      activeReceptionist,
      activeResearcher.agentId,
      activeResearcher.deskId,
      activeTechAgent,
      buildAgentTrace,
      pushChat,
      pushLog,
      registerDelivery,
      runContentMission,
      runTechMission,
      triggerWhatsappCommercialEscalation,
    ],
  );

  // Strict deduplicated triage: NEVER reprocesses any email with status === 'processed'
  const triageEmailById = useCallback(
    async (
      emailId: string,
      kindOverride?: ReceptionHandoffKind,
      isManualTrigger = false,
    ) => {
      const target = emailQueueRef.current.find((item) => item.id === emailId);
      if (!target) return;

      if (target.status === 'processed') {
        setEmailQueue((prev) =>
          prev.map((item) =>
            item.id === emailId
              ? { ...item, skippedCount: (item.skippedCount ?? 0) + 1 }
              : item,
          ),
        );
        setReverifyFeedback(
          `E-mail ${emailId} já foi triado antes — ignorado na nova leitura (Inbox Zero).`,
        );
        return;
      }

      if (triagingIdsRef.current.has(emailId)) return;
      triagingIdsRef.current.add(emailId);
      setIsTriagingQueue(true);
      setTriageStatus('running');
      setTriageError(null);
      setReverifyFeedback(null);

      const recId: 'recepcao1' | 'recepcao2' = activeReceptionist ?? 'recepcao1';
      if (!receptionOpen && isManualTrigger) {
        setManualEmergencyNotice('Plantão acionado manualmente para triar e-mail');
        if (manualEmergencyTimerRef.current) {
          window.clearTimeout(manualEmergencyTimerRef.current);
        }
        manualEmergencyTimerRef.current = window.setTimeout(() => {
          setManualEmergencyNotice(null);
        }, 6500);
        showReceptionBubble('Plantão manual! Triando e-mail...');
        pushChat(recId, 'Plantão acionado manualmente para triar e-mail da fila!', 'recepcao');
        pushLog(recId, `Plantão acionado manualmente (21h–07h) para triar ${target.id}.`, 'info');
      } else {
        showReceptionBubble('E-mail novo detectado! Triando...');
        pushChat(recId, 'E-mail novo detectado! Classificando via API Gemini...', 'recepcao');
        pushLog(recId, `Triando e-mail inédito (${target.id}) via Gemini: "${target.subject}"`, 'info');
      }

      try {
        const rawTriage = await postJson<EmailTriageResult>('/api/pipeline/triage-email', {
          emailText: target.body,
          sender: target.sender,
          subject: target.subject,
        });

        const routedKind = kindOverride ?? inferHandoffKind(rawTriage);
        const routedToLabel =
          routedKind === 'research'
            ? `Pesquisador (${activeResearcher.deskId.toUpperCase()}) ➔ Reels`
            : routedKind === 'tech'
            ? 'Mesa 04 Técnico & Mesa 05'
            : 'Mesa 05 Comercial';

        const triageTrace = buildAgentTrace({
          agentId: recId,
          agentRole: 'Recepção · Triagem de Gmail',
          inspectId: 'recepcao',
          deskLabel: 'RECEPÇÃO',
          modelUsed: rawTriage.modelUsed,
          decisionTaken: `Classificou como "${rawTriage.categoria}" (Urgência ${rawTriage.urgencia})`,
          handoffTarget: routedToLabel,
          isManualTrigger,
        });
        const triage: EmailTriageResult = { ...rawTriage, trace: triageTrace };

        setTriageStatus('completed');
        const nextQueue = emailQueueRef.current.map((item) =>
          item.id === emailId
            ? {
                ...item,
                status: 'processed' as const,
                triage,
                routedTo: routedToLabel,
                processedAt: nowTimeString(),
              }
            : item,
        );
        emailQueueRef.current = nextQueue;
        setEmailQueue(nextQueue);

        pushLog(
          recId,
          `E-mail ${target.id} classificado pela IA como "${triage.categoria}" e marcado como Já processado -> ${routedToLabel}.`,
          'success',
        );

        await executeHandoffForTriagedEmail(target, triage, routedKind);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro ao triar e-mail na API Gemini.';
        setTriageStatus('error');
        setTriageError(msg);
        pushLog(recId, `Erro de API na triagem do e-mail ${target.id}: ${msg}`, 'error');
      } finally {
        triagingIdsRef.current.delete(emailId);
        setIsTriagingQueue(false);
      }
    },
    [
      activeReceptionist,
      activeResearcher.deskId,
      buildAgentTrace,
      executeHandoffForTriagedEmail,
      pushChat,
      pushLog,
      receptionOpen,
      showReceptionBubble,
    ],
  );

  // Strict deduplicated processing for Instagram Direct / Comments (@affonsotech)
  const processInstagramMessageById = useCallback(
    async (messageId: string, isManualTrigger = false) => {
      const target = instagramQueueRef.current.find((item) => item.id === messageId);
      if (!target) return;

      if (target.status === 'answered') {
        setInstagramQueue((prev) =>
          prev.map((item) =>
            item.id === messageId
              ? { ...item, skippedCount: (item.skippedCount ?? 0) + 1 }
              : item,
          ),
        );
        setInstagramFeedback(
          `Mensagem ${messageId} já foi respondida antes — ignorada na nova leitura.`,
        );
        return;
      }

      if (processingInstaIdsRef.current.has(messageId)) return;
      processingInstaIdsRef.current.add(messageId);
      setIsTriagingInstagram(true);
      setInstagramStatus('running');
      setInstagramError(null);
      setInstagramFeedback(null);

      const socialId = activeSocial.agentId;
      const socialDesk = activeSocial.deskId;
      const techId = activeTechAgent;
      const comId = activeCommercialAgent;

      if (!receptionOpen && isManualTrigger) {
        pushChat(
          socialId,
          `Plantão manual no Direct @affonsotech! Analisando mensagem de ${target.authorHandle}...`,
          'missao',
        );
        pushLog(
          socialId,
          `Plantão manual acionado (21h–07h) para responder ${target.authorHandle} no Instagram.`,
          'info',
        );
      } else {
        pushChat(
          socialId,
          `Nova mensagem de ${target.authorHandle} no Instagram! Analisando intenção...`,
          'missao',
        );
        pushLog(
          socialId,
          `${AGENT_NAMES[socialId]} iniciou triagem Gemini para ${target.channel} de ${target.authorHandle}.`,
          'info',
        );
      }

      try {
        const rawTriage = await postJson<InstagramTriageResult>(
          '/api/pipeline/instagram-triage',
          {
            messageText: target.text,
            authorHandle: target.authorHandle,
            channel: target.channel,
          },
        );

        const tipoAtendimento =
          rawTriage.tipoAtendimento ??
          (rawTriage.isPedidoOrcamento
            ? 'orcamento'
            : rawTriage.requerAssistenciaTecnica
            ? 'suporte_tecnico'
            : 'elogio_duvida_conteudo');

        const triageHandoff =
          tipoAtendimento === 'elogio_duvida_conteudo'
            ? `Resposta Direta (${socialDesk.toUpperCase()})`
            : tipoAtendimento === 'suporte_tecnico'
            ? `${AGENT_NAMES[techId]} (M04) ➔ ${AGENT_NAMES[socialId]}`
            : `${AGENT_NAMES[techId]} (M04) + ${AGENT_NAMES[comId]} (M05) + WhatsApp`;

        const triageTrace = buildAgentTrace({
          agentId: socialId,
          agentRole: 'Social Media @affonsotech · Triagem',
          inspectId: socialDesk,
          deskLabel: socialDesk.toUpperCase(),
          modelUsed: rawTriage.modelUsed,
          decisionTaken: `${rawTriage.intencao} (${rawTriage.equipamentoCitado})`,
          handoffTarget: triageHandoff,
          isManualTrigger,
        });
        const triage: InstagramTriageResult = { ...rawTriage, trace: triageTrace };

        if (tipoAtendimento === 'elogio_duvida_conteudo') {
          const answeredAt = nowTimeString();
          const answeredMsg: QueuedInstagramMessage = {
            ...target,
            status: 'answered',
            triage,
            replyText: triage.respostaDireta,
            routedTo: `Social Media (${socialDesk.toUpperCase()})`,
            answeredAt,
          };

          const updatedQueue = instagramQueueRef.current.map((item) =>
            item.id === messageId ? answeredMsg : item,
          );
          instagramQueueRef.current = updatedQueue;
          setInstagramQueue(updatedQueue);
          setInstagramStatus('completed');
          setSelectedInstagramId(messageId);

          pushChat(
            socialId,
            `${target.authorHandle} enviou ${triage.intencao}. Resposta cordial pronta!`,
            'missao',
          );
          pushLog(
            socialId,
            `${AGENT_NAMES[socialId]} respondeu ${target.authorHandle} (${triage.intencao}).`,
            'success',
          );

          const delivery: ReadyDelivery = {
            id: `del-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            kind: 'instagram',
            title: `${target.authorHandle} · ${triage.intencao}`,
            sourceLabel: `Instagram @affonsotech (${target.channel === 'comentario' ? 'Comentário' : 'Direct'})`,
            createdAt: answeredAt,
            targetDesk: socialDesk,
            copyLabel: 'Copiar Resposta para Enviar',
            copyText: triage.respostaDireta,
            previewText: triage.respostaDireta,
            senderId: target.sender_id,
            postId: target.post_id,
            commentId: target.comment_id || (target.channel === 'comentario' ? target.id : undefined),
            dedupeKey:
              target.channel === 'comentario'
                ? `ig_comment:${target.comment_id || target.id}`
                : `ig_dm:${target.id}`,
            originalMessage: target.text,
            agentLabel: AGENT_DISPLAY_NAMES[socialId],
            decisionLabel: `${triage.intencao} ➔ Resposta Direta Social Media`,
            stageTraces: [triageTrace],
            instagramMessage: answeredMsg,
          };
          registerDelivery(delivery);
          return;
        }

        // Branch 2: Dúvida Técnica / Suporte (sem pedido de orçamento) -> Social Media aciona apenas Time Técnico (M04)
        if (tipoAtendimento === 'suporte_tecnico') {
          setActiveMissionMode('tecnico');
          setSocialCollabEvent({
            id: Date.now(),
            mode: 'tech',
            socialAgent: socialId,
            socialDesk,
            techAgent: techId,
            commercialAgent: comId,
            socialBubble: 'Dúvida técnica no Insta! Acionando Técnico...',
            commercialBubble: '',
            techBubble: 'Analisando na bancada p/ Social responder!',
          });
          if (socialCollabTimerRef.current) {
            window.clearTimeout(socialCollabTimerRef.current);
          }
          socialCollabTimerRef.current = window.setTimeout(() => {
            setSocialCollabEvent(null);
          }, 8000);

          pushChat(
            socialId,
            `Dúvida técnica no Instagram (${target.authorHandle})! Acionando ${AGENT_NAMES[techId]} na bancada!`,
            'missao',
          );
          pushChat(
            techId,
            `Gerando pré-diagnóstico e orientação técnica de "${triage.equipamentoCitado}" para o Social Media responder!`,
            'missao',
          );
          pushLog(
            socialId,
            `Triagem identificou dúvida técnica (${triage.equipamentoCitado}). Acionando Mesa 04 Técnico.`,
            'info',
          );

          setDiagnosticData(null);
          setStep4Error(null);
          setStep4Status('running');
          let diagnosticResult: DiagnosticReport;
          let diagTrace: AgentExecutionTrace;
          try {
            const rawDiag = await postJson<DiagnosticReport>('/api/pipeline/diagnostic', {
              symptoms: `Dúvida técnica Instagram (${target.authorHandle} via ${target.channel}): ${target.text}`,
            });
            diagTrace = buildAgentTrace({
              agentId: techId,
              agentRole: 'Técnico Diagnóstico (Pré-diagnóstico Instagram)',
              inspectId: 'mesa4',
              deskLabel: 'M04',
              modelUsed: rawDiag.modelUsed,
              decisionTaken: `Pré-diagnóstico técnico (${rawDiag.equipamentoIdentificado}) para orientação no Instagram`,
              handoffTarget: `${AGENT_NAMES[socialId]} (${socialDesk.toUpperCase()})`,
              isManualTrigger,
            });
            diagnosticResult = { ...rawDiag, trace: diagTrace };
            setDiagnosticData(diagnosticResult);
            setStep4Status('completed');
            pushLog(
              techId,
              `${AGENT_NAMES[techId]} concluiu pré-diagnóstico (${diagnosticResult.equipamentoIdentificado}) para Social responder.`,
              'success',
            );
          } catch (diagErr) {
            const msg =
              diagErr instanceof Error
                ? diagErr.message
                : 'Erro na Mesa 04 ao gerar pré-diagnóstico técnico.';
            setStep4Status('error');
            setStep4Error(msg);
            setInstagramStatus('error');
            setInstagramError(msg);
            pushLog(techId, `Erro no pré-diagnóstico (Instagram): ${msg}`, 'error');
            return;
          }

          let techReply: InstagramCommercialReply;
          let replyTrace: AgentExecutionTrace;
          try {
            const rawTechReply = await postJson<InstagramCommercialReply>(
              '/api/pipeline/instagram-tech-reply',
              {
                messageText: target.text,
                authorHandle: target.authorHandle,
                channel: target.channel,
                diagnostic: diagnosticResult,
              },
            );
            replyTrace = buildAgentTrace({
              agentId: socialId,
              agentRole: 'Social Media @affonsotech (Orientação Técnica)',
              inspectId: socialDesk,
              deskLabel: socialDesk.toUpperCase(),
              modelUsed: rawTechReply.modelUsed,
              decisionTaken: `Redigiu resposta técnica educativa (${diagnosticResult.equipamentoIdentificado})`,
              handoffTarget: `Webhook Make (${target.channel === 'comentario' ? 'instagram_comentario' : 'instagram_dm'})`,
              isManualTrigger,
            });
            techReply = { ...rawTechReply, trace: replyTrace };
          } catch (replyErr) {
            const msg =
              replyErr instanceof Error
                ? replyErr.message
                : 'Erro ao montar orientação técnica para Instagram.';
            setInstagramStatus('error');
            setInstagramError(msg);
            pushLog(socialId, `Erro na resposta técnica do Instagram: ${msg}`, 'error');
            return;
          }

          const answeredAt = nowTimeString();
          const answeredMsg: QueuedInstagramMessage = {
            ...target,
            status: 'answered',
            triage,
            diagnostic: diagnosticResult,
            commercialReply: techReply,
            replyText: techReply.respostaDirect,
            routedTo: `Social (${socialDesk.toUpperCase()}) + M04 Técnico`,
            answeredAt,
          };

          const updatedQueue = instagramQueueRef.current.map((item) =>
            item.id === messageId ? answeredMsg : item,
          );
          instagramQueueRef.current = updatedQueue;
          setInstagramQueue(updatedQueue);
          setInstagramStatus('completed');
          setSelectedInstagramId(messageId);

          pushChat(
            socialId,
            `Orientação técnica para ${target.authorHandle} pronta para responder no Instagram!`,
            'missao',
          );

          const delivery: ReadyDelivery = {
            id: `del-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            kind: 'instagram',
            title: `${target.authorHandle} · Suporte (${diagnosticResult.equipamentoIdentificado})`,
            sourceLabel: `Instagram @affonsotech (${target.channel === 'comentario' ? 'Comentário' : 'Direct'})`,
            createdAt: answeredAt,
            targetDesk: socialDesk,
            copyLabel: 'Copiar Orientação Técnica',
            copyText: techReply.respostaDirect,
            previewText: techReply.respostaDirect,
            senderId: target.sender_id,
            postId: target.post_id,
            commentId: target.comment_id || (target.channel === 'comentario' ? target.id : undefined),
            dedupeKey:
              target.channel === 'comentario'
                ? `ig_comment:${target.comment_id || target.id}`
                : `ig_dm:${target.id}`,
            originalMessage: target.text,
            agentLabel: `${AGENT_DISPLAY_NAMES[socialId]} + ${AGENT_DISPLAY_NAMES[techId]}`,
            decisionLabel: `Dúvida Técnica (${diagnosticResult.equipamentoIdentificado}) ➔ Técnico M04 ➔ Social`,
            stageTraces: [triageTrace, diagTrace, replyTrace],
            diagnostic: diagnosticResult,
            instagramMessage: answeredMsg,
            instagramCommercial: techReply,
          };
          registerDelivery(delivery);
          return;
        }

        // Branch 3: Pedido de Orçamento -> Social + Técnico (M04) + Comercial (M05) + Escalonamento WhatsApp!
        setActiveMissionMode('tecnico');
        setSocialCollabEvent({
          id: Date.now(),
          mode: 'commercial',
          socialAgent: socialId,
          socialDesk,
          techAgent: techId,
          commercialAgent: comId,
          socialBubble: 'Novo orçamento no Insta! Acionando Comercial e Técnico...',
          commercialBubble: 'Preparando orçamento e escalando WhatsApp!',
          techBubble: 'Engatilhando pré-diagnóstico na bancada!',
        });
        if (socialCollabTimerRef.current) {
          window.clearTimeout(socialCollabTimerRef.current);
        }
        socialCollabTimerRef.current = window.setTimeout(() => {
          setSocialCollabEvent(null);
        }, 8000);

        pushChat(
          socialId,
          `Novo orçamento no Instagram (${target.authorHandle})! Acionando ${AGENT_NAMES[comId]} e ${AGENT_NAMES[techId]}!`,
          'missao',
        );
        pushChat(
          techId,
          `Engatilhando pré-diagnóstico de "${triage.equipamentoCitado}" na bancada!`,
          'missao',
        );
        pushChat(
          comId,
          'Montando resposta acolhedora pro Direct e notificando seu WhatsApp!',
          'missao',
        );
        pushLog(
          socialId,
          `Triagem identificou "${triage.intencao}" (${triage.equipamentoCitado}). Acionando Mesa 04 e Mesa 05.`,
          'info',
        );

        // Step 1: Mesa 04 Técnico Diagnóstico prepares internal pre-diagnostic
        setDiagnosticData(null);
        setStep4Error(null);
        setStep4Status('running');
        let diagnosticResult: DiagnosticReport;
        let diagTrace: AgentExecutionTrace;
        try {
          const rawDiag = await postJson<DiagnosticReport>(
            '/api/pipeline/diagnostic',
            {
              symptoms: `Cliente Instagram (${target.authorHandle} via ${target.channel}): ${target.text}`,
            },
          );
          diagTrace = buildAgentTrace({
            agentId: techId,
            agentRole: 'Técnico Diagnóstico (Pré-diagnóstico Orçamento)',
            inspectId: 'mesa4',
            deskLabel: 'M04',
            modelUsed: rawDiag.modelUsed,
            decisionTaken: `Pré-diagnóstico (${rawDiag.equipamentoIdentificado}) para apoiar orçamento`,
            handoffTarget: `${AGENT_NAMES[comId]} (M05) + ${AGENT_NAMES[socialId]}`,
            isManualTrigger,
          });
          diagnosticResult = { ...rawDiag, trace: diagTrace };
          setDiagnosticData(diagnosticResult);
          setStep4Status('completed');
          pushLog(
            techId,
            `${AGENT_NAMES[techId]} engatilhou pré-diagnóstico interno (${diagnosticResult.equipamentoIdentificado}) para o Direct.`,
            'success',
          );
        } catch (diagErr) {
          const msg =
            diagErr instanceof Error
              ? diagErr.message
              : 'Erro na Mesa 04 ao gerar pré-diagnóstico.';
          setStep4Status('error');
          setStep4Error(msg);
          setInstagramStatus('error');
          setInstagramError(msg);
          pushLog(techId, `Erro no pré-diagnóstico (Direct): ${msg}`, 'error');
          return;
        }

        // Step 2: Social Media + Consultor Comercial generate immediate Direct reply with 3 questions
        setStep5Error(null);
        setStep5Status('running');
        let commercialReply: InstagramCommercialReply;
        let commReplyTrace: AgentExecutionTrace;
        try {
          const rawCommReply = await postJson<InstagramCommercialReply>(
            '/api/pipeline/instagram-commercial',
            {
              messageText: target.text,
              authorHandle: target.authorHandle,
              channel: target.channel,
              diagnostic: diagnosticResult,
            },
          );
          commReplyTrace = buildAgentTrace({
            agentId: comId,
            agentRole: 'Consultor Comercial + Social Media (Direct Orçamento)',
            inspectId: 'mesa5',
            deskLabel: 'M05',
            modelUsed: rawCommReply.modelUsed,
            decisionTaken: `Resposta comercial c/ 3 perguntas + escalonamento WhatsApp (${diagnosticResult.equipamentoIdentificado})`,
            handoffTarget: 'Webhook Make (Instagram) + Webhook WhatsApp Comercial',
            isManualTrigger,
          });
          commercialReply = { ...rawCommReply, trace: commReplyTrace };
          setStep5Status('completed');
          pushLog(
            comId,
            `${AGENT_NAMES[comId]} + ${AGENT_NAMES[socialId]} geraram resposta para Direct com 3 perguntas objetivas.`,
            'success',
          );
        } catch (commErr) {
          const msg =
            commErr instanceof Error
              ? commErr.message
              : 'Erro na Mesa 05 ao redigir resposta para o Direct.';
          setStep5Status('error');
          setStep5Error(msg);
          setInstagramStatus('error');
          setInstagramError(msg);
          pushLog(comId, `Erro na resposta comercial do Direct: ${msg}`, 'error');
          return;
        }

        const answeredAt = nowTimeString();
        const answeredMsg: QueuedInstagramMessage = {
          ...target,
          status: 'answered',
          triage,
          diagnostic: diagnosticResult,
          commercialReply,
          replyText: commercialReply.respostaDirect,
          routedTo: `Social (${socialDesk.toUpperCase()}) + M05 Comercial + M04 Técnico`,
          answeredAt,
        };

        const updatedQueue = instagramQueueRef.current.map((item) =>
          item.id === messageId ? answeredMsg : item,
        );
        instagramQueueRef.current = updatedQueue;
        setInstagramQueue(updatedQueue);
        setInstagramStatus('completed');
        setSelectedInstagramId(messageId);

        pushChat(
          socialId,
          `Resposta imediata pro Direct de ${target.authorHandle} pronta para envio!`,
          'missao',
        );

        const delivery: ReadyDelivery = {
          id: `del-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'instagram',
          title: `${target.authorHandle} · ${diagnosticResult.equipamentoIdentificado}`,
          sourceLabel: `Instagram @affonsotech (${target.channel === 'comentario' ? 'Comentário' : 'Direct'})`,
          createdAt: answeredAt,
          targetDesk: socialDesk,
          copyLabel: 'Copiar Resposta para Enviar',
          copyText: commercialReply.respostaDirect,
          previewText: commercialReply.respostaDirect,
          senderId: target.sender_id,
          postId: target.post_id,
          commentId: target.comment_id || (target.channel === 'comentario' ? target.id : undefined),
          dedupeKey:
            target.channel === 'comentario'
              ? `ig_comment:${target.comment_id || target.id}`
              : `ig_dm:${target.id}`,
          originalMessage: target.text,
          agentLabel: `${AGENT_DISPLAY_NAMES[socialId]} + ${AGENT_DISPLAY_NAMES[techId]} + ${AGENT_DISPLAY_NAMES[comId]}`,
          decisionLabel: `Orçamento (${diagnosticResult.equipamentoIdentificado}) ➔ M04 + M05 + WhatsApp`,
          stageTraces: [triageTrace, diagTrace, commReplyTrace],
          diagnostic: diagnosticResult,
          instagramMessage: answeredMsg,
          instagramCommercial: commercialReply,
        };
        registerDelivery(delivery);
        void triggerWhatsappCommercialEscalation(delivery.id, {
          origem: 'direct',
          eventId: target.id,
          senderId: target.sender_id,
          dedupeKey: `direct:${target.sender_id.replace(/[^a-zA-Z0-9@._-]+/g, '_')}:${target.id.replace(/[^a-zA-Z0-9@._-]+/g, '_')}:orcamento`,
          rawContent: target.text,
          cliente: `${target.authorHandle} (${target.sender_id})`,
          resumoOrcamento: `${diagnosticResult.equipamentoIdentificado} — ${commercialReply.orientacaoInterna}`,
          preDiagnostico: `${diagnosticResult.equipamentoIdentificado}: ${diagnosticResult.resumoTecnico}`,
          mensagemWhatsapp: commercialReply.respostaDirect,
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Erro ao classificar mensagem do Instagram via Gemini.';
        setInstagramStatus('error');
        setInstagramError(msg);
        pushLog(socialId, `Erro de API no Direct Instagram (${target.id}): ${msg}`, 'error');
      } finally {
        processingInstaIdsRef.current.delete(messageId);
        setIsTriagingInstagram(false);
      }
    },
    [
      activeCommercialAgent,
      activeSocial.agentId,
      activeSocial.deskId,
      activeTechAgent,
      buildAgentTrace,
      pushChat,
      pushLog,
      receptionOpen,
      registerDelivery,
      triggerWhatsappCommercialEscalation,
    ],
  );

  const enqueueInstagramMessage = useCallback(
    async (
      msg: Omit<QueuedInstagramMessage, 'status' | 'receivedAt'>,
      options?: { autoProcessIfOpen?: boolean },
    ) => {
      const existing = instagramQueueRef.current.find((item) => item.id === msg.id);
      if (existing) {
        if (existing.status === 'answered') {
          setInstagramQueue((prev) =>
            prev.map((item) =>
              item.id === existing.id
                ? { ...item, skippedCount: (item.skippedCount ?? 0) + 1 }
                : item,
            ),
          );
          setInstagramFeedback(
            `Mensagem (${existing.id}) já foi respondida antes — ignorada pela deduplicação!`,
          );
          pushLog(
            activeSocial.agentId,
            `Deduplicação Instagram: mensagem ${existing.id} já respondida foi ignorada.`,
            'info',
          );
        }
        return;
      }

      const queued: QueuedInstagramMessage = {
        ...msg,
        status: 'unanswered',
        receivedAt: nowTimeString(simDate),
      };

      const nextList = [queued, ...instagramQueueRef.current];
      instagramQueueRef.current = nextList;
      setInstagramQueue(nextList);
      setInstagramFeedback(null);

      if (!receptionOpen) {
        pushLog(
          'social2',
          `Nova mensagem no Instagram (${queued.authorHandle}) recebida fora do expediente (21h–07h) — aguardando 07h00 ou plantão manual.`,
          'info',
        );
        return;
      }

      if (options?.autoProcessIfOpen !== false) {
        await processInstagramMessageById(queued.id);
      }
    },
    [activeSocial.agentId, processInstagramMessageById, pushLog, receptionOpen, simDate],
  );

  const handleSimulateInstagramArrival = async () => {
    instaSeqRef.current += 1;
    const template = RANDOM_INSTAGRAM_POOL[(instaSeqRef.current - 1) % RANDOM_INSTAGRAM_POOL.length];
    const uniqueId = `ig-${Date.now().toString(36)}-${instaSeqRef.current}`;
    await enqueueInstagramMessage(
      {
        id: uniqueId,
        sender_id: `${template.sender_id}_${instaSeqRef.current}`,
        ...(template.channel === 'comentario'
          ? {
              post_id: template.post_id || '17984512093847561',
              comment_id: `ig_comment_${uniqueId}`,
            }
          : {}),
        source: 'simulado',
        channel: template.channel,
        authorHandle: template.authorHandle,
        text: template.text,
      },
      { autoProcessIfOpen: true },
    );
  };

  const handleEnqueueManualInstagram = async (
    authorHandle: string,
    channel: InstagramChannel,
    text: string,
    senderId?: string,
    postId?: string,
  ) => {
    const deterministicId = hashManualInstagram(authorHandle, channel, text);
    const resolvedSenderId =
      senderId?.trim() || `ig_${deterministicId.replace('ig-manual-', '')}`;
    const cleanedPostId = postId?.trim() || undefined;
    await enqueueInstagramMessage(
      {
        id: deterministicId,
        sender_id: resolvedSenderId,
        ...(channel === 'comentario'
          ? {
              post_id: cleanedPostId,
              comment_id: deterministicId,
            }
          : {}),
        source: 'manual',
        channel,
        authorHandle,
        text,
      },
      { autoProcessIfOpen: true },
    );
  };

  // Process accumulated unseen emails & unanswered Instagram messages when 07h00 opens
  const processAllUnseenQueue = useCallback(async () => {
    const unseen = emailQueueRef.current.filter((item) => item.status === 'unseen');
    for (const item of unseen) {
      await triageEmailById(item.id);
    }
    const unansweredIg = instagramQueueRef.current.filter(
      (item) => item.status === 'unanswered',
    );
    for (const item of unansweredIg) {
      await processInstagramMessageById(item.id);
    }
  }, [processInstagramMessageById, triageEmailById]);

  useEffect(() => {
    if (prevReceptionOpenRef.current === receptionOpen) return;
    prevReceptionOpenRef.current = receptionOpen;

    if (receptionOpen) {
      const pendingCount = emailQueueRef.current.filter((e) => e.status === 'unseen').length;
      const pendingIgCount = instagramQueueRef.current.filter(
        (m) => m.status === 'unanswered',
      ).length;
      pushLog(
        'recepcao1',
        pendingCount > 0
          ? `Recepção aberta às 07h00! Iniciando triagem de ${pendingCount} e-mail(s) acumulado(s).`
          : 'Recepção aberta às 07h00! Caixa de entrada em Inbox Zero.',
        'info',
      );
      pushChat(
        'recepcao1',
        pendingCount > 0
          ? `Bom dia! Assumindo o balcão às 07h00 — temos ${pendingCount} e-mail(s) na fila para triar.`
          : 'Bom dia! Recepção aberta às 07h00. Caixa zerada!',
        'recepcao',
      );
      if (pendingCount > 0 || pendingIgCount > 0) {
        void processAllUnseenQueue();
      }
    } else {
      pushLog(
        'recepcao2',
        'Recepção encerrada às 21h00. Novos e-mails e directs ficarão em fila até 07h00.',
        'info',
      );
      pushChat(
        'recepcao2',
        'Recepção fechando às 21h00! Indo descansar no apê — demandas da madrugada ficam na fila.',
        'apartamento',
      );
    }
  }, [processAllUnseenQueue, pushChat, pushLog, receptionOpen]);

  // Enqueue helper with strict deduplication
  const enqueueEmail = useCallback(
    async (
      email: Omit<QueuedEmail, 'status' | 'receivedAt'>,
      options?: { autoTriageIfOpen?: boolean; kindOverride?: ReceptionHandoffKind },
    ) => {
      const existing = emailQueueRef.current.find((item) => item.id === email.id);
      if (existing) {
        if (existing.status === 'processed') {
          setEmailQueue((prev) =>
            prev.map((item) =>
              item.id === existing.id
                ? { ...item, skippedCount: (item.skippedCount ?? 0) + 1 }
                : item,
            ),
          );
          setReverifyFeedback(
            `E-mail (${existing.id}) já foi processado antes — ignorado na nova leitura!`,
          );
          pushLog(
            activeReceptionist ?? 'recepcao1',
            `Deduplicação: e-mail ${existing.id} já processado foi ignorado.`,
            'info',
          );
        }
        return;
      }

      const queued: QueuedEmail = {
        ...email,
        status: 'unseen',
        receivedAt: nowTimeString(simDate),
      };

      const nextList = [queued, ...emailQueueRef.current];
      emailQueueRef.current = nextList;
      setEmailQueue(nextList);
      setReverifyFeedback(null);

      if (!receptionOpen) {
        pushLog(
          'recepcao2',
          `Novo e-mail (${queued.id}) recebido fora do expediente (21h–07h) — aguardando 07h00 na fila.`,
          'info',
        );
        return;
      }

      if (options?.autoTriageIfOpen !== false) {
        await triageEmailById(queued.id, options?.kindOverride);
      }
    },
    [activeReceptionist, pushLog, receptionOpen, simDate, triageEmailById],
  );

  const handleGenerateRandomUnseen = async () => {
    randomSeqRef.current += 1;
    const template = RANDOM_EMAIL_POOL[(randomSeqRef.current - 1) % RANDOM_EMAIL_POOL.length];
    const uniqueId = `inbox-${Date.now().toString(36)}-${randomSeqRef.current}`;
    await enqueueEmail(
      {
        id: uniqueId,
        source: 'simulado',
        sender: template.sender,
        subject: `${template.subject} [#${randomSeqRef.current}]`,
        body: template.body,
      },
      { autoTriageIfOpen: true },
    );
  };

  const handleSimulatePresetEmail = async (preset: {
    id: string;
    kind: ReceptionHandoffKind;
    sender: string;
    subject: string;
    body: string;
  }) => {
    randomSeqRef.current += 1;
    const uniqueId = `${preset.id}-${Date.now().toString(36)}-${randomSeqRef.current}`;
    await enqueueEmail(
      {
        id: uniqueId,
        source: 'simulado',
        sender: preset.sender,
        subject: preset.subject,
        body: preset.body,
      },
      { autoTriageIfOpen: true },
    );
  };

  const handleEnqueueManualEmail = async (
    sender: string,
    subject: string,
    body: string,
  ) => {
    const deterministicId = hashManualEmail(sender, subject, body);
    await enqueueEmail(
      {
        id: deterministicId,
        source: 'manual',
        sender,
        subject,
        body,
      },
      { autoTriageIfOpen: true },
    );
  };

  const handleReverifyQueue = async () => {
    const unseen = emailQueueRef.current.filter((item) => item.status === 'unseen');
    const processed = emailQueueRef.current.filter((item) => item.status === 'processed');

    if (processed.length > 0) {
      setEmailQueue((prev) =>
        prev.map((item) =>
          item.status === 'processed'
            ? { ...item, skippedCount: (item.skippedCount ?? 0) + 1 }
            : item,
        ),
      );
    }

    if (unseen.length === 0) {
      setReverifyFeedback(
        processed.length > 0
          ? `Inbox Zero confirmado: ${processed.length} e-mail(s) já processado(s) marcado(s) como "Já triado — ignorado na nova leitura".`
          : 'Inbox Zero: nenhum e-mail novo ou antigo na caixa.',
      );
      pushLog(
        activeReceptionist ?? 'recepcao1',
        `Reverificação Inbox Zero: ${processed.length} e-mail(s) já triado(s) ignorado(s).`,
        'info',
      );
      return;
    }

    if (!receptionOpen) {
      setReverifyFeedback(
        `Recepção fechada (21h–07h): ${unseen.length} e-mail(s) não visto(s) aguardando às 07h00 (${processed.length} já processado(s) ignorado(s)).`,
      );
      return;
    }

    setReverifyFeedback(
      `Reverificação encontrou ${unseen.length} não visto(s) e ignorou ${processed.length} já processado(s).`,
    );
    for (const item of unseen) {
      await triageEmailById(item.id);
    }
  };

  // Gmail OAuth wiring — sync unseen messages into emailQueue without ever reprocessing old IDs
  const fetchGmailInbox = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? getCachedGmailToken();
      if (!token) return;
      setIsFetchingInbox(true);
      setInboxError(null);
      try {
        const res = await fetch('/api/gmail/inbox', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json().catch(() => ({}))) as {
          messages?: GmailMessageSummary[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Erro ao carregar mensagens do Gmail.');
        }
        const fetched = data.messages ?? [];
        setGmailMessages(fetched);

        const knownIds = new Set(emailQueueRef.current.map((e) => e.id));
        const brandNew = fetched.filter((m) => !knownIds.has(m.id));
        if (brandNew.length > 0) {
          const newQueued: QueuedEmail[] = brandNew.map((m) => ({
            id: m.id,
            source: 'gmail',
            sender: m.from,
            subject: m.subject,
            body: m.body || m.snippet,
            receivedAt: nowTimeString(),
            status: 'unseen',
          }));
          const updated = [...newQueued, ...emailQueueRef.current];
          emailQueueRef.current = updated;
          setEmailQueue(updated);
          if (receptionOpen) {
            await triageEmailById(newQueued[0].id);
          }
        } else if (fetched.length > 0) {
          setReverifyFeedback(
            `Gmail atualizado: todos os ${fetched.length} e-mails já foram vistos/processados antes.`,
          );
        }
      } catch (err) {
        setInboxError(
          err instanceof Error ? err.message : 'Erro ao consultar caixa de entrada.',
        );
      } finally {
        setIsFetchingInbox(false);
      }
    },
    [receptionOpen, triageEmailById],
  );

  useEffect(() => {
    const unsub = initGmailAuth(
      (user, token) => {
        setGmailConnected(true);
        setGmailEmail(user.email);
        void fetchGmailInbox(token);
      },
      () => {
        setGmailConnected(false);
        setGmailEmail(null);
        setGmailMessages([]);
      },
    );
    return () => unsub();
  }, [fetchGmailInbox]);

  const handleConnectGmail = async () => {
    setInboxError(null);
    try {
      const result = await signInWithGmail();
      setGmailConnected(true);
      setGmailEmail(result.user.email);
      await fetchGmailInbox(result.accessToken);
    } catch (err) {
      setInboxError(
        err instanceof Error ? err.message : 'Falha na autenticação com Google.',
      );
    }
  };

  const handleDisconnectGmail = async () => {
    await signOutGmail();
    setGmailConnected(false);
    setGmailEmail(null);
    setGmailMessages([]);
  };

  const unseenEmailCount = emailQueue.filter((e) => e.status === 'unseen').length;
  const selectedInstagramMessage =
    instagramQueue.find((m) => m.id === selectedInstagramId) ??
    instagramQueue.find((m) => m.status === 'answered') ??
    null;

  const hasContent = Boolean(
    researchData ||
      scriptData ||
      socialData ||
      diagnosticData ||
      commercialData ||
      newsScanData ||
      alignmentGuide ||
      emailQueue.length > 0 ||
      instagramQueue.length > 0 ||
      deliveries.length > 0 ||
      logs.length > 0 ||
      step1Error ||
      step2Error ||
      step3Error ||
      step4Error ||
      step5Error ||
      instagramError ||
      alignmentError,
  );

  const handleToggleFastSim = () => {
    setFastSim((prev) => {
      const next = !prev;
      if (!next) {
        setSimTimestamp(Date.now());
      }
      return next;
    });
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    setStep1Status('idle');
    setStep2Status('idle');
    setStep3Status('idle');
    setStep4Status('idle');
    setStep5Status('idle');
    setResearchData(null);
    setScriptData(null);
    setSocialData(null);
    setDiagnosticData(null);
    setCommercialData(null);
    setStep1Error(null);
    setStep2Error(null);
    setStep3Error(null);
    setStep4Error(null);
    setStep5Error(null);
    setNewsScanStatus('idle');
    setNewsScanError(null);
    setAlignmentGuide(null);
    setAlignmentError(null);
    setAlignmentEvent(null);
    setTriageStatus('idle');
    setEmailQueue([]);
    emailQueueRef.current = [];
    setInstagramQueue([]);
    instagramQueueRef.current = [];
    setInstagramStatus('idle');
    setInstagramError(null);
    setInstagramFeedback(null);
    setSelectedInstagramId(null);
    setSocialCollabEvent(null);
    setCommercialStatusBubble(null);
    setDeliveries([]);
    processedForumTopicsRef.current.clear();
    setReverifyFeedback(null);
    setTriageError(null);
    setSelectedInspect(null);
    setLogs([]);
  };

  const handleUseHighlightForReels = async (highlightTopic: string) => {
    setSelectedInspect(null);
    if (isRunningRef.current) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    await runContentMission(
      highlightTopic,
      'ciberseguranca',
      controller.signal,
      'Fóruns Abertos (Pauta Manual)',
      highlightTopic.slice(0, 72),
    );
  };

  const handleOpenDelivery = (delivery: ReadyDelivery) => {
    if (delivery.kind === 'alinhamento') {
      if (delivery.alignment) {
        setAlignmentGuide(delivery.alignment);
      }
    } else if (delivery.kind === 'reels') {
      setSelectedInstagramId(null);
      if (delivery.research) {
        setResearchData(delivery.research);
        setStep1Status('completed');
      }
      if (delivery.script) {
        setScriptData(delivery.script);
        setStep2Status('completed');
      }
      if (delivery.social) {
        setSocialData(delivery.social);
        setStep3Status('completed');
      }
    } else if (delivery.kind === 'instagram') {
      if (delivery.instagramMessage) {
        setSelectedInstagramId(delivery.instagramMessage.id);
      }
      if (delivery.diagnostic) {
        setDiagnosticData(delivery.diagnostic);
        setStep4Status('completed');
      }
      if (delivery.instagramCommercial && delivery.whatsappEscalation) {
        setCommercialData({
          mensagemWhatsApp: delivery.instagramCommercial.respostaDirect,
          resumoInterno: delivery.instagramCommercial.orientacaoInterna,
          whatsappEscalation: delivery.whatsappEscalation,
          trace: delivery.instagramCommercial.trace,
        });
        setStep5Status('completed');
      }
      setInstagramStatus('completed');
    } else {
      if (delivery.diagnostic) {
        setDiagnosticData(delivery.diagnostic);
        setStep4Status('completed');
      } else {
        setDiagnosticData(null);
        setStep4Status('idle');
      }
      if (delivery.commercial) {
        setCommercialData({
          ...delivery.commercial,
          whatsappEscalation:
            delivery.whatsappEscalation ?? delivery.commercial.whatsappEscalation,
        });
        setStep5Status('completed');
      }
    }
    setSelectedInspect(delivery.targetDesk);
  };

  const activeSpecialistModal =
    selectedInspect && selectedInspect !== 'recepcao' ? selectedInspect : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#060A11] text-slate-100">
      <Header
        hasContent={hasContent}
        isRunning={isRunning}
        step1Status={step1Status}
        step2Status={step2Status}
        step3Status={step3Status}
        step4Status={step4Status}
        step5Status={step5Status}
        activeResearcherDesk={activeResearcher.deskId}
        activeScriptDesk={activeScript.deskId}
        activeSocialDesk={activeSocial.deskId}
        unseenEmailCount={unseenEmailCount}
        onInspectDesk={setSelectedInspect}
        onReset={handleReset}
      />

      <ShiftClockBar
        simDate={simDate}
        fastSim={fastSim}
        gmailConnected={gmailConnected}
        gmailEmail={gmailEmail}
        unseenEmailCount={unseenEmailCount}
        newsCountdownSeconds={newsCountdownSeconds}
        isNewsScanning={isNewsScanning}
        onToggleFastSim={handleToggleFastSim}
        onOpenReception={() => setSelectedInspect('recepcao')}
        onOpenNewsRadar={() => setSelectedInspect(activeResearcher.deskId)}
      />

      <main className="mx-auto flex w-full max-w-[1640px] flex-1 flex-col gap-5 px-4 py-4 sm:px-6 lg:flex-row lg:items-stretch">
        <section
          aria-label="Mapa Isométrico Completo do Escritório Affonso Tech"
          className="w-full lg:w-[70%] lg:min-w-0"
        >
          <IsometricOfficeCanvas
            simHour={simHour}
            simMinute={simMinute}
            shift={shift}
            missionMode={activeMissionMode}
            activeResearcherAgent={activeResearcher.agentId}
            activeResearcherDesk={activeResearcher.deskId}
            activeScriptAgent={activeScript.agentId}
            activeScriptDesk={activeScript.deskId}
            activeSocialAgent={activeSocial.agentId}
            activeSocialDesk={activeSocial.deskId}
            activeTechAgent={activeTechAgent}
            activeCommercialAgent={activeCommercialAgent}
            isNewsScanning={isNewsScanning}
            isGeneratingAlignment={isGeneratingAlignment}
            isSocialTriaging={isTriagingInstagram}
            isTriagingQueue={isTriagingQueue}
            gmailConnected={gmailConnected}
            unseenEmailCount={unseenEmailCount}
            receptionBubbleText={receptionBubbleText}
            step1Status={step1Status}
            step2Status={step2Status}
            step3Status={step3Status}
            step4Status={step4Status}
            step5Status={step5Status}
            selectedInspect={selectedInspect}
            handoffEvent={handoffEvent}
            socialCollabEvent={socialCollabEvent}
            alignmentEvent={alignmentEvent}
            commercialStatusBubble={commercialStatusBubble}
            onSelectInspect={setSelectedInspect}
          />
        </section>

        <div className="w-full lg:w-[30%] lg:min-w-[340px]">
          <ControlSidebar
            geminiModel={GEMINI_MODEL}
            simHour={simHour}
            simMinute={simMinute}
            receptionOpen={receptionOpen}
            activeReceptionist={activeReceptionist}
            activeResearcherDesk={activeResearcher.deskId}
            activeSocialDesk={activeSocial.deskId}
            gmailConnected={gmailConnected}
            gmailEmail={gmailEmail}
            emailQueue={emailQueue}
            isFetchingInbox={isFetchingInbox}
            isTriagingQueue={isTriagingQueue}
            triageStatus={triageStatus}
            triageError={triageError}
            inboxError={inboxError}
            manualEmergencyNotice={manualEmergencyNotice}
            instagramQueue={instagramQueue}
            isTriagingInstagram={isTriagingInstagram}
            instagramStatus={instagramStatus}
            instagramError={instagramError}
            instagramFeedback={instagramFeedback}
            isNewsScanning={isNewsScanning}
            newsScanStatus={newsScanStatus}
            newsScanError={newsScanError}
            newsCountdownSeconds={newsCountdownSeconds}
            newsScanData={newsScanData}
            alignmentGuide={alignmentGuide}
            isGeneratingAlignment={isGeneratingAlignment}
            alignmentError={alignmentError}
            isRunning={isRunning || isTriagingInstagram}
            step1Status={step1Status}
            step2Status={step2Status}
            step3Status={step3Status}
            step4Status={step4Status}
            step5Status={step5Status}
            pipelineError={
              step1Error || step2Error || step3Error || step4Error || step5Error || instagramError
            }
            deliveries={deliveries}
            whatsappDeliveries={whatsappDeliveries}
            webhooks={webhooks}
            isLoadingWebhooks={isLoadingWebhooks}
            webhookAutoSend={webhookAutoSend}
            inboundSecretConfigured={inboundSecretConfigured}
            serverOutboundConfigured={serverOutboundConfigured}
            webhookSyncError={webhookSyncError}
            onRefreshWebhooks={fetchWebhooks}
            onCreateWebhook={handleCreateWebhook}
            onUpdateWebhook={handleUpdateWebhook}
            onDeleteWebhook={handleDeleteWebhook}
            onTestWebhookById={handleTestWebhookById}
            onSendMakeMappingExample={handleSendMakeMappingExample}
            onToggleWebhookAutoSend={handleToggleWebhookAutoSend}
            onSendDeliveryWebhook={(delivery) => sendDeliveryWebhook(delivery, false)}
            onConnectGmail={handleConnectGmail}
            onRefreshInbox={() => fetchGmailInbox()}
            onSimulateArrival={handleGenerateRandomUnseen}
            onEnqueueManualEmail={handleEnqueueManualEmail}
            onTriageQueuedEmail={(id) => triageEmailById(id, undefined, true)}
            onOpenReceptionModal={() => setSelectedInspect('recepcao')}
            onSimulateInstagramArrival={handleSimulateInstagramArrival}
            onEnqueueManualInstagram={handleEnqueueManualInstagram}
            onProcessInstagramMessage={(id) => processInstagramMessageById(id, true)}
            onTriggerNewsScan={() => void triggerNewsScan()}
            onTriggerAlignmentClass={() => void triggerAlignmentClass()}
            onOpenDesk={(desk) => setSelectedInspect(desk)}
            onOpenDelivery={handleOpenDelivery}
          />
        </div>
      </main>

      <AgentResultModal
        geminiModel={GEMINI_MODEL}
        activeDesk={activeSpecialistModal}
        activeResearcherDesk={activeResearcher.deskId}
        activeScriptDesk={activeScript.deskId}
        activeSocialDesk={activeSocial.deskId}
        simHour={simHour}
        simMinute={simMinute}
        onClose={() => setSelectedInspect(null)}
        onSwitchDesk={(desk) => setSelectedInspect(desk)}
        step1Status={step1Status}
        step2Status={step2Status}
        step3Status={step3Status}
        step4Status={step4Status}
        step5Status={step5Status}
        researchData={researchData}
        scriptData={scriptData}
        socialData={socialData}
        diagnosticData={diagnosticData}
        commercialData={commercialData}
        deliveries={deliveries}
        instagramQueue={instagramQueue}
        instagramStatus={instagramStatus}
        instagramError={instagramError}
        selectedInstagramMessage={selectedInstagramMessage}
        newsScanData={newsScanData}
        newsScanStatus={newsScanStatus}
        isNewsScanning={isNewsScanning}
        newsScanError={newsScanError}
        newsCountdownSeconds={newsCountdownSeconds}
        alignmentGuide={alignmentGuide}
        isGeneratingAlignment={isGeneratingAlignment}
        alignmentError={alignmentError}
        onTriggerNewsScan={() => void triggerNewsScan()}
        onTriggerAlignmentClass={() => void triggerAlignmentClass()}
        onUseHighlightForReels={(text) => void handleUseHighlightForReels(text)}
        onProcessInstagramMessage={(id) => void processInstagramMessageById(id, true)}
        step1Error={step1Error}
        step2Error={step2Error}
        step3Error={step3Error}
        step4Error={step4Error}
        step5Error={step5Error}
      />

      <ReceptionModal
        geminiModel={GEMINI_MODEL}
        isOpen={selectedInspect === 'recepcao'}
        simHour={simHour}
        simMinute={simMinute}
        receptionOpen={receptionOpen}
        activeReceptionist={activeReceptionist}
        gmailConnected={gmailConnected}
        gmailEmail={gmailEmail}
        gmailMessages={gmailMessages}
        emailQueue={emailQueue}
        isFetchingInbox={isFetchingInbox}
        isTriagingQueue={isTriagingQueue}
        triageStatus={triageStatus}
        inboxError={inboxError}
        triageError={triageError}
        reverifyFeedback={reverifyFeedback}
        manualEmergencyNotice={manualEmergencyNotice}
        onClose={() => setSelectedInspect(null)}
        onConnectGmail={handleConnectGmail}
        onDisconnectGmail={handleDisconnectGmail}
        onRefreshInbox={() => fetchGmailInbox()}
        onGenerateRandomUnseen={handleGenerateRandomUnseen}
        onSimulatePresetEmail={handleSimulatePresetEmail}
        onEnqueueManualEmail={handleEnqueueManualEmail}
        onTriageQueuedEmail={(id) => triageEmailById(id, undefined, true)}
        onReverifyQueue={handleReverifyQueue}
        onHandoffProcessedEmail={(email) => {
          if (email.triage) {
            void executeHandoffForTriagedEmail(email, email.triage);
          }
        }}
      />
    </div>
  );
}
