export type ContentFormat = 'ciberseguranca' | 'hardware';

export type MissionMode = 'conteudo' | 'tecnico';

export type StepStatus = 'idle' | 'running' | 'completed' | 'error';

export type AgentId =
  | 'recepcao1'
  | 'recepcao2'
  | 'pesqD1'
  | 'pesqD2'
  | 'pesqN1'
  | 'pesqN2'
  | 'rotD1'
  | 'rotD2'
  | 'rotN1'
  | 'rotN2'
  | 'social1'
  | 'social2'
  | 'tecDia'
  | 'comDia'
  | 'tecNoite'
  | 'comNoite';

export type SpecialistDeskId =
  | 'mesa1a'
  | 'mesa1b'
  | 'mesa2a'
  | 'mesa2b'
  | 'mesa3a'
  | 'mesa3b'
  | 'mesa4'
  | 'mesa5';

export type DeskInspectId = 'recepcao' | SpecialistDeskId;

export type ShiftType = 'dia' | 'noite';

export interface AgentExecutionTrace {
  agentId?: AgentId;
  agentName: string;
  agentRole: string;
  deskLabel: string;
  modelUsed: string;
  decisionTaken: string;
  handoffTarget?: string;
  coverageStatus?: string;
  executedAt: string;
}

export interface ResearchAnalysis {
  resumoSimples: string;
  impactoPratico: string;
  riscoOuGanho: string;
  analogia: string;
  fontesOficiais?: { title: string; uri: string }[];
  modelUsed?: string;
  completedAt?: string;
  trace?: AgentExecutionTrace;
}

export interface ScriptBlock {
  tempo: string;
  fala: string;
  visual: string;
}

export interface WrittenPostScript {
  titulo: string;
  formato: 'Carrossel' | 'Post Escrito';
  slidesOuTopicos: string[];
  textoBase: string;
}

export interface ReelsScript {
  duracaoEstimadaSegundos: number;
  gancho: ScriptBlock;
  desenvolvimento: ScriptBlock;
  fechamento: ScriptBlock;
  publicacaoEscrita?: WrittenPostScript;
  modelUsed?: string;
  completedAt?: string;
  trace?: AgentExecutionTrace;
}

export interface SocialPackage {
  legenda: string;
  hashtags: string[];
  imagemUrl?: string | null;
  mediaPath?: string;
  imageModelUsed?: string;
  modelUsed?: string;
  completedAt?: string;
  trace?: AgentExecutionTrace;
}

export interface DiagnosticReport {
  equipamentoIdentificado: string;
  resumoTecnico: string;
  provaveisCausas: string[];
  pecasEnvolvidas: string[];
  checklistBancada: string[];
  modelUsed?: string;
  completedAt?: string;
  trace?: AgentExecutionTrace;
}

export interface CommercialMessage {
  mensagemWhatsApp: string;
  resumoInterno: string;
  whatsappEscalation?: WhatsappEscalationState;
  modelUsed?: string;
  completedAt?: string;
  trace?: AgentExecutionTrace;
}

export interface GmailMessageSummary {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  body: string;
}

export interface EmailTriageResult {
  resumo: string;
  dadosPrincipais?: string;
  categoria: string;
  urgencia: 'Alta' | 'Média' | 'Baixa';
  departamentoDestino: string;
  acaoSugerida: string;
  rascunhoResposta: string;
  modelUsed?: string;
  completedAt?: string;
  trace?: AgentExecutionTrace;
}

export type EmailQueueStatus = 'unseen' | 'processed';

export interface QueuedEmail {
  id: string;
  source: 'gmail' | 'simulado' | 'manual';
  sender: string;
  subject: string;
  body: string;
  receivedAt: string;
  status: EmailQueueStatus;
  triage?: EmailTriageResult;
  routedTo?: string;
  processedAt?: string;
  skippedCount?: number;
  whatsappEscalation?: WhatsappEscalationState;
}

export interface NewsHighlightItem {
  titulo: string;
  categoria: 'Cibersegurança' | 'IA' | 'Hardware';
  fonteForum?: string;
  resumo: string;
  sugestaoReels: string;
}

export interface NewsScanResult {
  scannedAt: string;
  researcherLabel: string;
  modelUsed?: string;
  toolsUsed?: string[];
  highlights: NewsHighlightItem[];
  sources: { title: string; uri: string }[];
}

export interface AlignmentRoleGuide {
  cargo: string;
  orientacao: string;
}

export interface AffonsoAlignmentGuide {
  titulo: string;
  pesquisaResumo: string;
  posicionamentoMarca: string;
  tomDeVoz: string;
  tratamentoAssistenciaTecnica: string;
  transformacaoConteudo: string;
  diretrizesPorCargo: AlignmentRoleGuide[];
  sources: { title: string; uri: string }[];
  researcherLabel: string;
  modelUsed?: string;
  toolsUsed?: string[];
  generatedAt: string;
}

export type InstagramChannel = 'direct' | 'comentario';

export type InstagramMessageStatus = 'unanswered' | 'answered';

export type InstagramTriageTipo =
  | 'elogio_duvida_conteudo'
  | 'suporte_tecnico'
  | 'orcamento';

export interface InstagramTriageResult {
  intencao:
    | 'Elogio / Dúvida Simples'
    | 'Suporte Técnico / Dúvida Técnica'
    | 'Orçamento / Assistência Técnica';
  tipoAtendimento?: InstagramTriageTipo;
  requerAssistenciaTecnica: boolean;
  isPedidoOrcamento?: boolean;
  resumoDemanda: string;
  equipamentoCitado: string;
  respostaDireta: string;
  modelUsed?: string;
  completedAt?: string;
  trace?: AgentExecutionTrace;
}

export interface InstagramCommercialReply {
  respostaDirect: string;
  perguntasTriagem: string[];
  orientacaoInterna: string;
  modelUsed?: string;
  completedAt?: string;
  trace?: AgentExecutionTrace;
}

export interface QueuedInstagramMessage {
  id: string;
  sender_id: string;
  post_id?: string;
  comment_id?: string;
  source: 'simulado' | 'manual' | 'instagram-api';
  channel: InstagramChannel;
  authorHandle: string;
  text: string;
  receivedAt: string;
  status: InstagramMessageStatus;
  triage?: InstagramTriageResult;
  commercialReply?: InstagramCommercialReply;
  diagnostic?: DiagnosticReport;
  replyText?: string;
  routedTo?: string;
  answeredAt?: string;
  skippedCount?: number;
}

export type WebhookDispatchStatus = 'idle' | 'sending' | 'sent' | 'error';

export type MakeRouterEventType =
  | 'publicar_reel'
  | 'publicar_post'
  | 'responder_comentario'
  | 'responder_direct'
  | 'consultar_post_insights'
  | 'orcamento_whatsapp';

export type MakeRouterCanal = 'instagram' | 'gmail' | 'whatsapp_comercial';

export interface MakeRouterInstagramFields {
  post_id: string | null;
  comment_id: string | null;
  sender_id: string | null;
  legenda: string | null;
  roteiro_video: string | null;
  texto_publicacao: string | null;
  resposta_texto: string | null;
}

export interface MakeRouterComercialFields {
  origem: 'gmail' | 'instagram' | null;
  cliente: string | null;
  contato: string | null;
  resumo_orcamento: string | null;
  pre_diagnostico: string | null;
  mensagem_whatsapp: string | null;
}

export interface WebhookOutboundPayload {
  event_type: MakeRouterEventType;
  canal: MakeRouterCanal;
  dedupeKey: string;
  timestamp: string;
  instagram: MakeRouterInstagramFields;
  comercial: MakeRouterComercialFields;
}

export type StoredWebhookCanal =
  | 'todos'
  | 'gmail'
  | 'instagram'
  | 'whatsapp_comercial';

export type WhatsappCommercialWebhookPayload = WebhookOutboundPayload;

export type WhatsappQuoteDeliveryStatus =
  | 'pending'
  | 'processing'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'error'
  | 'duplicate_skipped'
  | 'unconfigured'
  | 'idle';

export interface WhatsappEscalationState {
  status: WhatsappQuoteDeliveryStatus;
  dedupeKey?: string;
  origem?: 'gmail' | 'direct' | 'instagram';
  attempts?: number;
  reason?: string;
  statusCode?: number;
  statusText?: string;
  webhookName?: string;
  message: string;
  sentAt?: string;
  payload?: WhatsappCommercialWebhookPayload;
}

export interface WhatsappQuoteDeliveryRecord {
  dedupeKey: string;
  origem: 'gmail' | 'direct';
  eventId: string;
  cliente: string;
  resumoOrcamento: string;
  preDiagnostico: string;
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'duplicate_skipped';
  attempts: number;
  statusCode?: number;
  statusText?: string;
  webhookName?: string;
  reason?: string;
  message: string;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
}

export interface StoredWebhook {
  id: string;
  nome: string;
  url: string;
  canal: StoredWebhookCanal;
  ativo: boolean;
  padrao: boolean;
  criado_em: string;
  hasSecret?: boolean;
}

export interface WebhookTestResult {
  ok: boolean;
  status?: number;
  statusText?: string;
  error?: string;
  sentAt?: string;
  webhookId?: string;
  webhookName?: string;
  payload?: WebhookOutboundPayload;
}

export interface WebhookDispatchState {
  status: WebhookDispatchStatus;
  statusCode?: number;
  statusText?: string;
  message?: string;
  sentAt?: string;
  autoDispatched?: boolean;
  routedWebhookName?: string;
  routedWebhookCanal?: StoredWebhookCanal;
  payload?: WebhookOutboundPayload;
}

export interface ReadyDelivery {
  id: string;
  kind: 'reels' | 'orcamento' | 'instagram' | 'alinhamento';
  title: string;
  sourceLabel: string;
  createdAt: string;
  targetDesk: SpecialistDeskId;
  copyLabel: string;
  copyText: string;
  captionText?: string;
  previewText: string;
  senderId?: string;
  postId?: string;
  commentId?: string;
  dedupeKey?: string;
  originalMessage?: string;
  imagemUrl?: string | null;
  agentLabel?: string;
  decisionLabel?: string;
  stageTraces?: AgentExecutionTrace[];
  webhookState?: WebhookDispatchState;
  whatsappEscalation?: WhatsappEscalationState;
  research?: ResearchAnalysis;
  script?: ReelsScript;
  social?: SocialPackage;
  diagnostic?: DiagnosticReport;
  commercial?: CommercialMessage;
  instagramMessage?: QueuedInstagramMessage;
  instagramCommercial?: InstagramCommercialReply;
  alignment?: AffonsoAlignmentGuide;
}

export interface TopicPreset {
  id: string;
  label: string;
  format: ContentFormat;
  topic: string;
}

export interface TechPreset {
  id: string;
  label: string;
  symptoms: string;
}

export interface ActivityLogEntry {
  id: string;
  time: string;
  agentId: AgentId;
  message: string;
  kind: 'info' | 'success' | 'error';
}

export interface CompanyChatEntry {
  id: string;
  time: string;
  speaker: string;
  agentId: AgentId;
  message: string;
  context: 'missao' | 'expediente' | 'apartamento' | 'recepcao';
}

export interface AgentHoverInfo {
  inspectId: DeskInspectId;
  title: string;
  role: string;
  shiftLabel: string;
  statusLabel: string;
  currentTask: string;
}
