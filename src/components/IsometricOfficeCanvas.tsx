import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import {
  AGENT_DESK_MAP,
  getActiveReceptionist,
  getAgentScheduleStatus,
  getDeskAvailabilityInfo,
  getDeskOccupants,
  isReceptionOpen,
} from '../lib/schedule';
import type {
  AgentHoverInfo,
  AgentId,
  DeskInspectId,
  MissionMode,
  ShiftType,
  SpecialistDeskId,
  StepStatus,
} from '../types/studio';

export interface ReceptionHandoffAnim {
  id: number;
  type: 'research' | 'tech' | 'commercial';
  targetDesk: SpecialistDeskId;
  targetAgent: AgentId;
  bubbleText: string;
  replyText: string;
}

export interface SocialCollabAnim {
  id: number;
  mode?: 'tech' | 'commercial';
  socialAgent: 'social1' | 'social2';
  socialDesk: 'mesa3a' | 'mesa3b';
  techAgent: 'tecDia' | 'tecNoite';
  commercialAgent: 'comDia' | 'comNoite';
  socialBubble: string;
  commercialBubble: string;
  techBubble: string;
}

export interface AlignmentBroadcastAnim {
  id: number;
  researcherAgent: AgentId;
  researcherDesk: 'mesa1a' | 'mesa1b';
  receptionAgent: 'recepcao1' | 'recepcao2' | null;
  scriptAgent: AgentId;
  socialAgent: 'social1' | 'social2';
  techAgent: 'tecDia' | 'tecNoite';
  commercialAgent: 'comDia' | 'comNoite';
  researcherBubble: string;
  teamReplyBubble: string;
}

interface IsometricOfficeCanvasProps {
  simHour: number;
  simMinute: number;
  shift: ShiftType;
  missionMode: MissionMode;
  activeResearcherAgent: AgentId;
  activeResearcherDesk: 'mesa1a' | 'mesa1b';
  activeScriptAgent: AgentId;
  activeScriptDesk: 'mesa2a' | 'mesa2b';
  activeSocialAgent: 'social1' | 'social2';
  activeSocialDesk: 'mesa3a' | 'mesa3b';
  activeTechAgent: 'tecDia' | 'tecNoite';
  activeCommercialAgent: 'comDia' | 'comNoite';
  isNewsScanning: boolean;
  isGeneratingAlignment?: boolean;
  isSocialTriaging?: boolean;
  isTriagingQueue?: boolean;
  gmailConnected: boolean;
  unseenEmailCount: number;
  receptionBubbleText: string | null;
  step1Status: StepStatus;
  step2Status: StepStatus;
  step3Status: StepStatus;
  step4Status: StepStatus;
  step5Status: StepStatus;
  selectedInspect: DeskInspectId | null;
  handoffEvent: ReceptionHandoffAnim | null;
  socialCollabEvent?: SocialCollabAnim | null;
  alignmentEvent?: AlignmentBroadcastAnim | null;
  commercialStatusBubble?: { text: string; color?: string } | null;
  onSelectInspect: (target: DeskInspectId) => void;
}

interface IsoPoint {
  x: number;
  y: number;
}

interface AgentAppearance {
  id: AgentId;
  name: string;
  role: string;
  shiftLabel: string;
  bedIndex: number; // 0..13 (14 beds)
  shirtColor: string;
  shirtShade: string;
  hairColor: string;
  skinColor: string;
  accessory: 'glasses' | 'headphones' | 'bun' | 'cap' | 'headset' | 'clip' | 'tie' | 'visor' | 'beret';
}

interface DeskConfig {
  id: SpecialistDeskId;
  shortLabel: string;
  fullTitle: string;
  role: string;
  shiftLabel: string;
  room: 'conteudo' | 'tecnico';
  gx: number;
  gy: number;
  seatGx: number;
  seatGy: number;
}

type DeliveryPhase =
  | 'none'
  | 'walk-1-to-2'
  | 'return-1'
  | 'walk-2-to-3'
  | 'return-2'
  | 'walk-4-to-5'
  | 'return-4'
  | 'walk-rec-to-target'
  | 'return-rec'
  | 'walk-social-to-com'
  | 'return-social'
  | 'walk-align-announce'
  | 'return-align';

interface DeliveryAnimState {
  deliveryPhase: DeliveryPhase;
  deliveryProgress: number;
  pending2To3: boolean;
  researcherAgent: AgentId;
  researcherDesk: 'mesa1a' | 'mesa1b';
  scriptAgent: AgentId;
  scriptDesk: 'mesa2a' | 'mesa2b';
  socialAgent: 'social1' | 'social2';
  socialDesk: 'mesa3a' | 'mesa3b';
  techAgent: 'tecDia' | 'tecNoite';
  commercialAgent: 'comDia' | 'comNoite';
  recId: 'recepcao1' | 'recepcao2';
  recTargetDesk: SpecialistDeskId;
  recBubbleText: string;
  replyTargetAgent: AgentId | null;
  replyText: string;
  replyTimer: number;
  collabTimer: number;
  collabMode: 'tech' | 'commercial';
  collabSocialAgent: 'social1' | 'social2';
  collabTechAgent: 'tecDia' | 'tecNoite';
  collabCommercialAgent: 'comDia' | 'comNoite';
  collabSocialBubble: string;
  collabCommercialBubble: string;
  collabTechBubble: string;
  alignTimer: number;
  alignResearcherAgent: AgentId;
  alignResponders: AgentId[];
  alignResearcherBubble: string;
  alignTeamReplyBubble: string;
}

interface AgentMotionState {
  gx: number;
  gy: number;
}

const LOGICAL_W = 1120;
const LOGICAL_H = 760;
const ORIGIN_X = 483;
const ORIGIN_Y = 140;
const TILE_HALF_W = 28;
const TILE_HALF_H = 14;

function toIso(gx: number, gy: number, gz = 0): IsoPoint {
  return {
    x: ORIGIN_X + (gx - gy) * TILE_HALF_W,
    y: ORIGIN_Y + (gx + gy) * TILE_HALF_H - gz,
  };
}

const AGENTS: Record<AgentId, AgentAppearance> = {
  recepcao1: {
    id: 'recepcao1',
    name: 'Recepcionista 1',
    role: 'Escala 8h · Triagem de E-mails Inéditos',
    shiftLabel: '07h00–16h00 (Almoço 11h30–12h30)',
    bedIndex: 0,
    shirtColor: '#EC4899',
    shirtShade: '#DB2777',
    hairColor: '#451A03',
    skinColor: '#F0C5AA',
    accessory: 'clip',
  },
  recepcao2: {
    id: 'recepcao2',
    name: 'Recepcionista 2',
    role: 'Escala 8h · Triagem de E-mails Inéditos',
    shiftLabel: '12h00–21h00 (Jantar 17h30–18h30)',
    bedIndex: 1,
    shirtColor: '#8B5CF6',
    shirtShade: '#7C3AED',
    hairColor: '#18181B',
    skinColor: '#D9A07E',
    accessory: 'tie',
  },
  pesqD1: {
    id: 'pesqD1',
    name: 'Pesquisador D1',
    role: 'Pesquisa Tech, CVEs & Radar 3h',
    shiftLabel: '12x36 Dia 07h–19h (Pausa 12h–13h)',
    bedIndex: 2,
    shirtColor: '#0284C7',
    shirtShade: '#0369A1',
    hairColor: '#1E293B',
    skinColor: '#E6B89C',
    accessory: 'glasses',
  },
  pesqD2: {
    id: 'pesqD2',
    name: 'Pesquisador D2',
    role: 'Pesquisa Tech, IA & Radar 3h',
    shiftLabel: '12x36 Dia 07h–19h (Pausa 13h–14h)',
    bedIndex: 3,
    shirtColor: '#0EA5E9',
    shirtShade: '#0284C7',
    hairColor: '#3F2A1D',
    skinColor: '#DDA887',
    accessory: 'visor',
  },
  pesqN1: {
    id: 'pesqN1',
    name: 'Pesquisador N1',
    role: 'Pesquisa Tech, CVEs & Radar 3h',
    shiftLabel: '12x36 Noite 19h–07h (Pausa 00h–01h)',
    bedIndex: 4,
    shirtColor: '#0369A1',
    shirtShade: '#075985',
    hairColor: '#0F172A',
    skinColor: '#D6A180',
    accessory: 'glasses',
  },
  pesqN2: {
    id: 'pesqN2',
    name: 'Pesquisador N2',
    role: 'Pesquisa Tech, IA & Radar 3h',
    shiftLabel: '12x36 Noite 19h–07h (Pausa 01h–02h)',
    bedIndex: 5,
    shirtColor: '#38BDF8',
    shirtShade: '#0284C7',
    hairColor: '#27272A',
    skinColor: '#F0C5AA',
    accessory: 'visor',
  },
  rotD1: {
    id: 'rotD1',
    name: 'Roteirista D1',
    role: 'Roteiros Reels 35–45s',
    shiftLabel: '12x36 Dia 07h–19h (Pausa 12h30–13h30)',
    bedIndex: 6,
    shirtColor: '#2563EB',
    shirtShade: '#1D4ED8',
    hairColor: '#3B2820',
    skinColor: '#D49B78',
    accessory: 'headphones',
  },
  rotD2: {
    id: 'rotD2',
    name: 'Roteirista D2',
    role: 'Roteiros Reels 35–45s',
    shiftLabel: '12x36 Dia 07h–19h (Pausa 13h30–14h30)',
    bedIndex: 7,
    shirtColor: '#4F46E5',
    shirtShade: '#4338CA',
    hairColor: '#1E1B18',
    skinColor: '#E9BEA3',
    accessory: 'headphones',
  },
  rotN1: {
    id: 'rotN1',
    name: 'Roteirista N1',
    role: 'Roteiros Reels 35–45s',
    shiftLabel: '12x36 Noite 19h–07h (Pausa 00h30–01h30)',
    bedIndex: 8,
    shirtColor: '#1D4ED8',
    shirtShade: '#1E40AF',
    hairColor: '#292524',
    skinColor: '#C68B67',
    accessory: 'headphones',
  },
  rotN2: {
    id: 'rotN2',
    name: 'Roteirista N2',
    role: 'Roteiros Reels 35–45s',
    shiftLabel: '12x36 Noite 19h–07h (Pausa 01h30–02h30)',
    bedIndex: 9,
    shirtColor: '#6366F1',
    shirtShade: '#4F46E5',
    hairColor: '#171717',
    skinColor: '#E5B293',
    accessory: 'headphones',
  },
  social1: {
    id: 'social1',
    name: 'Social Media 1',
    role: 'Legendas Instagram, Métricas & Agenda',
    shiftLabel: '8h Intercalado 07h–16h (Almoço 11h30–12h30)',
    bedIndex: 10,
    shirtColor: '#0D9488',
    shirtShade: '#0F766E',
    hairColor: '#171717',
    skinColor: '#F1C6AA',
    accessory: 'bun',
  },
  social2: {
    id: 'social2',
    name: 'Social Media 2',
    role: 'Legendas Instagram, Hashtags & Engajamento',
    shiftLabel: '8h Intercalado 12h–21h (Jantar 17h30–18h30)',
    bedIndex: 11,
    shirtColor: '#14B8A6',
    shirtShade: '#0D9488',
    hairColor: '#292524',
    skinColor: '#E5B293',
    accessory: 'beret',
  },
  tecDia: {
    id: 'tecDia',
    name: 'Técnico Dia',
    role: 'Diagnóstico PCs & Impressoras',
    shiftLabel: '12x36 Dia 07h–19h (Pausa 12h–13h)',
    bedIndex: 12,
    shirtColor: '#0891B2',
    shirtShade: '#0E7490',
    hairColor: '#27272A',
    skinColor: '#C68B67',
    accessory: 'cap',
  },
  tecNoite: {
    id: 'tecNoite',
    name: 'Técnico Noite',
    role: 'Diagnóstico PCs & Impressoras',
    shiftLabel: '12x36 Noite 19h–07h (Pausa 00h–01h)',
    bedIndex: 14,
    shirtColor: '#0E7490',
    shirtShade: '#155E75',
    hairColor: '#18181B',
    skinColor: '#DDA887',
    accessory: 'cap',
  },
  comDia: {
    id: 'comDia',
    name: 'Comercial Dia',
    role: 'Orçamentos & WhatsApp do Cliente',
    shiftLabel: '12x36 Dia 07h–19h (Pausa 13h–14h)',
    bedIndex: 13,
    shirtColor: '#3B82F6',
    shirtShade: '#2563EB',
    hairColor: '#1E1B18',
    skinColor: '#E9BEA3',
    accessory: 'headset',
  },
  comNoite: {
    id: 'comNoite',
    name: 'Comercial Noite',
    role: 'Orçamentos & WhatsApp do Cliente',
    shiftLabel: '12x36 Noite 19h–07h (Pausa 01h–02h)',
    bedIndex: 15,
    shirtColor: '#2563EB',
    shirtShade: '#1D4ED8',
    hairColor: '#3B2820',
    skinColor: '#D49B78',
    accessory: 'headset',
  },
};

const DESKS: DeskConfig[] = [
  {
    id: 'mesa1a',
    shortLabel: 'Pesquisa 1',
    fullTitle: 'Mesa 01A — Pesquisador Tech I',
    role: 'Pesquisa Técnica, CVEs & Fóruns (3h)',
    shiftLabel: '12x36 (D1 Dia / N1 Noite)',
    room: 'conteudo',
    gx: 1.15,
    gy: 0.95,
    seatGx: 1.7,
    seatGy: 1.98,
  },
  {
    id: 'mesa2a',
    shortLabel: 'Roteiro 1',
    fullTitle: 'Mesa 02A — Roteirista Reels I',
    role: 'Roteiros Instagram 35–45s',
    shiftLabel: '12x36 (D1 Dia / N1 Noite)',
    room: 'conteudo',
    gx: 3.85,
    gy: 0.95,
    seatGx: 4.4,
    seatGy: 1.98,
  },
  {
    id: 'mesa3a',
    shortLabel: 'Social 1',
    fullTitle: 'Mesa 03A — Social Media 1',
    role: 'Legendas Instagram, Métricas & Agenda',
    shiftLabel: '07h00–16h00 (Almoço 11h30–12h30)',
    room: 'conteudo',
    gx: 6.45,
    gy: 0.95,
    seatGx: 7.0,
    seatGy: 1.98,
  },
  {
    id: 'mesa1b',
    shortLabel: 'Pesquisa 2',
    fullTitle: 'Mesa 01B — Pesquisador Tech II',
    role: 'Pesquisa Técnica, IA & Fóruns (3h)',
    shiftLabel: '12x36 (D2 Dia / N2 Noite)',
    room: 'conteudo',
    gx: 1.95,
    gy: 2.95,
    seatGx: 2.5,
    seatGy: 3.98,
  },
  {
    id: 'mesa2b',
    shortLabel: 'Roteiro 2',
    fullTitle: 'Mesa 02B — Roteirista Reels II',
    role: 'Roteiros Instagram 35–45s',
    shiftLabel: '12x36 (D2 Dia / N2 Noite)',
    room: 'conteudo',
    gx: 4.5,
    gy: 2.95,
    seatGx: 5.05,
    seatGy: 3.98,
  },
  {
    id: 'mesa3b',
    shortLabel: 'Social 2',
    fullTitle: 'Mesa 03B — Social Media 2',
    role: 'Legendas Instagram, Hashtags & Engajamento',
    shiftLabel: '12h00–21h00 (Jantar 17h30–18h30)',
    room: 'conteudo',
    gx: 7.05,
    gy: 2.95,
    seatGx: 7.6,
    seatGy: 3.98,
  },
  {
    id: 'mesa4',
    shortLabel: 'Técnico',
    fullTitle: 'Mesa 04 — Técnico Diagnóstico',
    role: 'Hardware, Notebooks & Impressoras',
    shiftLabel: '12x36 (Técnico Dia / Noite)',
    room: 'tecnico',
    gx: 10.65,
    gy: 2.55,
    seatGx: 11.25,
    seatGy: 3.65,
  },
  {
    id: 'mesa5',
    shortLabel: 'Comercial',
    fullTitle: 'Mesa 05 — Consultor Comercial',
    role: 'Orçamentos & WhatsApp do Cliente',
    shiftLabel: '12x36 (Comercial Dia / Noite)',
    room: 'tecnico',
    gx: 13.75,
    gy: 2.55,
    seatGx: 14.35,
    seatGy: 3.65,
  },
];

// 16 individual beds in 2 crisp rows of 8 beds inside Quarto (C1..C16)
const BEDS: { gx: number; gy: number; number: number }[] = [
  { gx: 5.15, gy: 9.45, number: 1 },
  { gx: 5.89, gy: 9.45, number: 2 },
  { gx: 6.63, gy: 9.45, number: 3 },
  { gx: 7.37, gy: 9.45, number: 4 },
  { gx: 8.11, gy: 9.45, number: 5 },
  { gx: 8.85, gy: 9.45, number: 6 },
  { gx: 9.59, gy: 9.45, number: 7 },
  { gx: 10.33, gy: 9.45, number: 8 },
  { gx: 5.15, gy: 13.1, number: 9 },
  { gx: 5.89, gy: 13.1, number: 10 },
  { gx: 6.63, gy: 13.1, number: 11 },
  { gx: 7.37, gy: 13.1, number: 12 },
  { gx: 8.11, gy: 13.1, number: 13 },
  { gx: 8.85, gy: 13.1, number: 14 },
  { gx: 9.59, gy: 13.1, number: 15 },
  { gx: 10.33, gy: 13.1, number: 16 },
];

const KITCHEN_SPOTS = [
  { gx: 13.3, gy: 11.1 },
  { gx: 14.7, gy: 11.1 },
  { gx: 12.6, gy: 9.9 },
  { gx: 15.2, gy: 10.2 },
  { gx: 13.9, gy: 10.1 },
  { gx: 12.8, gy: 11.4 },
];

const SOFA_SPOTS = [
  { gx: 12.5, gy: 14.6 },
  { gx: 13.4, gy: 14.2 },
  { gx: 14.3, gy: 13.8 },
  { gx: 12.8, gy: 15.3 },
];

const SOCIAL_OVERLAP_DIALOGUE: [string, string][] = [
  ['Agendei os Reels das 18h!', 'Boa! Já otimizei as 8 hashtags do post.'],
  ['Métricas de alcance subiram 22%!', 'Show! Vou ajustar o CTA da próxima legenda.'],
  ['Conferindo comentários no Insta...', 'Separei 3 dúvidas boas para virarem Reels!'],
];

const KITCHEN_SOLO_LINES = [
  'Passando um café forte...',
  'Fazendo um lanche rápido!',
  'Hora da refeição!',
  'Recarregando as energias...',
];

const KITCHEN_PAIR_DIALOGUE: [string, string][] = [
  ['Café passado na hora, quer?', 'Opa, salvou meu turno!'],
  ['Viu o último alerta de CVE?', 'Vi sim, já deixei anotado!'],
  ['Pausa merecida na cozinha.', 'Com certeza, bom descanso!'],
];

const SOFA_SOLO_LINES = [
  'Jogando videogame!',
  'Zerando essa fase...',
  'Assistindo série tech!',
  'Descansando na sala!',
  'De olho nos jogos da noite...',
];

const SOFA_PAIR_DIALOGUE: [string, string][] = [
  ['Bora uma partida rápida antes do turno?', 'Passa o controle aí!'],
  ['Olha esse combo no console!', 'Jogada absurda, mano!'],
  ['Partiu revanche no FIFA?', 'Bora, agora não tem erro!'],
  ['Curtiu o último episódio de Mr. Robot?', 'Demais! Bateu até vontade de testar lab.'],
];

const DOOR_SALAS = { gx: 9.2, gy: 5.4 };
const DOOR_APT = { gx: 8.0, gy: 8.55 };
const DOOR_APT_HALL = { gx: 11.3, gy: 12.2 };

type ZoneId = 'sala1' | 'sala2' | 'quarto' | 'lazer';

function getZone(gx: number, gy: number): ZoneId {
  if (gy <= 8.55) {
    return gx < 9.2 ? 'sala1' : 'sala2';
  }
  return gx < 11.3 ? 'quarto' : 'lazer';
}

function getNextDoorwayWaypoint(
  curX: number,
  curY: number,
  tgtX: number,
  tgtY: number,
): { gx: number; gy: number } {
  const curZone = getZone(curX, curY);
  const tgtZone = getZone(tgtX, tgtY);

  if (curZone === tgtZone) {
    return { gx: tgtX, gy: tgtY };
  }

  if (curZone === 'sala1') {
    if (tgtZone === 'sala2') {
      return Math.hypot(curX - DOOR_SALAS.gx, curY - DOOR_SALAS.gy) < 0.35
        ? { gx: tgtX, gy: tgtY }
        : DOOR_SALAS;
    }
    return Math.hypot(curX - DOOR_APT.gx, curY - DOOR_APT.gy) < 0.35
      ? tgtZone === 'quarto'
        ? { gx: tgtX, gy: tgtY }
        : DOOR_APT_HALL
      : DOOR_APT;
  }

  if (curZone === 'sala2') {
    return Math.hypot(curX - DOOR_SALAS.gx, curY - DOOR_SALAS.gy) < 0.35
      ? tgtZone === 'sala1'
        ? { gx: tgtX, gy: tgtY }
        : DOOR_APT
      : DOOR_SALAS;
  }

  if (curZone === 'quarto') {
    if (tgtZone === 'lazer') {
      return Math.hypot(curX - DOOR_APT_HALL.gx, curY - DOOR_APT_HALL.gy) < 0.35
        ? { gx: tgtX, gy: tgtY }
        : DOOR_APT_HALL;
    }
    return Math.hypot(curX - DOOR_APT.gx, curY - DOOR_APT.gy) < 0.35
      ? tgtZone === 'sala1'
        ? { gx: tgtX, gy: tgtY }
        : DOOR_SALAS
      : DOOR_APT;
  }

  return Math.hypot(curX - DOOR_APT_HALL.gx, curY - DOOR_APT_HALL.gy) < 0.35
    ? tgtZone === 'quarto'
      ? { gx: tgtX, gy: tgtY }
      : DOOR_APT
    : DOOR_APT_HALL;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  points: IsoPoint[],
  fill: string,
  stroke?: string,
  lineWidth = 1,
) {
  if (points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  gz: number,
  w: number,
  d: number,
  h: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  strokeColor?: string,
) {
  drawPolygon(
    ctx,
    [
      toIso(gx, gy, gz + h),
      toIso(gx + w, gy, gz + h),
      toIso(gx + w, gy + d, gz + h),
      toIso(gx, gy + d, gz + h),
    ],
    topColor,
    strokeColor,
  );
  drawPolygon(
    ctx,
    [
      toIso(gx, gy + d, gz + h),
      toIso(gx + w, gy + d, gz + h),
      toIso(gx + w, gy + d, gz),
      toIso(gx, gy + d, gz),
    ],
    leftColor,
    strokeColor,
  );
  drawPolygon(
    ctx,
    [
      toIso(gx + w, gy, gz + h),
      toIso(gx + w, gy + d, gz + h),
      toIso(gx + w, gy + d, gz),
      toIso(gx + w, gy, gz),
    ],
    rightColor,
    strokeColor,
  );
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  accentColor = '#22D3EE',
) {
  ctx.save();
  ctx.font = '600 10px "Public Sans", sans-serif';
  const paddingX = 9;
  const textWidth = ctx.measureText(text).width;
  const boxW = textWidth + paddingX * 2;
  const boxH = 22;
  const bx = Math.round(x - boxW / 2);
  const by = Math.round(y - boxH);

  ctx.fillStyle = 'rgba(2, 6, 14, 0.65)';
  ctx.beginPath();
  ctx.roundRect(bx + 1, by + 2.5, boxW, boxH, 6);
  ctx.fill();

  ctx.fillStyle = '#0D1726';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 4, by + boxH - 1);
  ctx.lineTo(x + 4, by + boxH - 1);
  ctx.lineTo(x, by + boxH + 5);
  ctx.closePath();
  ctx.fillStyle = '#0D1726';
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(x - 4, by + boxH);
  ctx.lineTo(x, by + boxH + 5);
  ctx.lineTo(x + 4, by + boxH);
  ctx.stroke();

  ctx.fillStyle = '#E2F8FF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, by + boxH / 2 + 0.5);
  ctx.restore();
}

function drawFloorAndWalls(
  ctx: CanvasRenderingContext2D,
  time: number,
  shift: ShiftType,
) {
  drawPolygon(
    ctx,
    [toIso(0, 8.5, 0), toIso(5.0, 8.5, 0), toIso(5.0, 8.5, -12), toIso(0, 8.5, -12)],
    '#0C121D',
    '#172233',
  );
  drawPolygon(
    ctx,
    [toIso(5.0, 8.5, 0), toIso(5.0, 16.5, 0), toIso(5.0, 16.5, -12), toIso(5.0, 8.5, -12)],
    '#14100E',
    '#271F1B',
  );
  drawPolygon(
    ctx,
    [toIso(5.0, 16.5, 0), toIso(17.0, 16.5, 0), toIso(17.0, 16.5, -12), toIso(5.0, 16.5, -12)],
    '#18120F',
    '#2B211B',
  );
  drawPolygon(
    ctx,
    [toIso(17.0, 0, 0), toIso(17.0, 16.5, 0), toIso(17.0, 16.5, -12), toIso(17.0, 0, -12)],
    '#0A0F17',
    '#151F2E',
  );

  for (let gx = 0; gx < 17; gx++) {
    for (let gy = 0; gy < 8; gy++) {
      const tileD = gy === 7 ? 1.5 : 1;
      const isWood = (gx >= 5 && gx < 9) || gx >= 13;
      const isEsd = gx >= 9 && gx < 13;
      let fill: string;
      let stroke: string;
      if (isWood) {
        fill = (gx + gy) % 2 === 0 ? '#2A201A' : '#251C17';
        stroke = '#362821';
      } else if (isEsd) {
        fill = (gx + gy) % 2 === 0 ? '#111C2B' : '#0F1926';
        stroke = 'rgba(34, 211, 238, 0.14)';
      } else {
        fill = (gx + gy) % 2 === 0 ? '#151E2C' : '#131B28';
        stroke = '#1D293B';
      }
      drawPolygon(
        ctx,
        [
          toIso(gx, gy, 0),
          toIso(gx + 1, gy, 0),
          toIso(gx + 1, gy + tileD, 0),
          toIso(gx, gy + tileD, 0),
        ],
        fill,
        stroke,
        0.65,
      );
    }
  }

  for (let gx = 5; gx < 17; gx++) {
    for (let gy = 8.5; gy < 16.5; gy += 1) {
      const isKitchen = gx >= 11.4 && gy < 12.5;
      const isLiving = gx >= 11.4 && gy >= 12.5;
      let fill: string;
      let stroke: string;
      if (isKitchen) {
        fill = (gx + Math.floor(gy)) % 2 === 0 ? '#1D2633' : '#161E29';
        stroke = '#273447';
      } else if (isLiving) {
        fill = (gx + Math.floor(gy)) % 2 === 0 ? '#271E19' : '#231A16';
        stroke = '#332620';
      } else {
        fill = (gx + Math.floor(gy)) % 2 === 0 ? '#2D211A' : '#281D17';
        stroke = '#3B2B22';
      }
      drawPolygon(
        ctx,
        [
          toIso(gx, gy, 0),
          toIso(gx + 1, gy, 0),
          toIso(gx + 1, gy + 1, 0),
          toIso(gx, gy + 1, 0),
        ],
        fill,
        stroke,
        0.65,
      );
    }
  }

  drawPolygon(
    ctx,
    [toIso(0.5, 6.45, 0.4), toIso(4.15, 6.45, 0.4), toIso(4.15, 8.35, 0.4), toIso(0.5, 8.35, 0.4)],
    'rgba(14, 165, 233, 0.08)',
    'rgba(34, 211, 238, 0.25)',
  );

  // Doorway 1: Estúdio <-> Depto. Técnico
  drawPolygon(
    ctx,
    [toIso(9.05, 4.6, 0.6), toIso(9.35, 4.6, 0.6), toIso(9.35, 6.2, 0.6), toIso(9.05, 6.2, 0.6)],
    'rgba(34, 211, 238, 0.18)',
    'rgba(34, 211, 238, 0.45)',
  );

  // Doorway 2: Office <-> Mini Apartamento
  drawPolygon(
    ctx,
    [toIso(7.0, 8.35, 0.6), toIso(9.0, 8.35, 0.6), toIso(9.0, 8.7, 0.6), toIso(7.0, 8.7, 0.6)],
    'rgba(34, 211, 238, 0.22)',
    'rgba(34, 211, 238, 0.55)',
  );

  // Doorway 3: Quarto <-> Cozinha/Sala
  drawPolygon(
    ctx,
    [toIso(11.15, 11.5, 0.6), toIso(11.45, 11.5, 0.6), toIso(11.45, 13.0, 0.6), toIso(11.15, 13.0, 0.6)],
    'rgba(251, 191, 36, 0.16)',
    'rgba(251, 191, 36, 0.42)',
  );

  drawPolygon(
    ctx,
    [toIso(11.9, 13.0, 0.5), toIso(16.4, 13.0, 0.5), toIso(16.4, 15.9, 0.5), toIso(11.9, 15.9, 0.5)],
    'rgba(15, 28, 46, 0.85)',
    'rgba(56, 189, 248, 0.28)',
    1.2,
  );

  const wallH = 95;
  drawPolygon(
    ctx,
    [toIso(0, 0, 0), toIso(0, 8.5, 0), toIso(0, 8.5, wallH), toIso(0, 0, wallH)],
    '#101723',
    '#1E293B',
  );
  drawPolygon(
    ctx,
    [toIso(0, 0, 0), toIso(17, 0, 0), toIso(17, 0, wallH), toIso(0, 0, wallH)],
    '#141E2E',
    '#1E293B',
  );

  const skyColor = shift === 'dia' ? '#0C3559' : '#061121';
  drawPolygon(
    ctx,
    [toIso(1.4, 0.03, 28), toIso(4.0, 0.03, 28), toIso(4.0, 0.03, 76), toIso(1.4, 0.03, 76)],
    skyColor,
    '#334155',
    1.6,
  );
  if (shift === 'noite') {
    const star = toIso(2.1, 0.04, 64);
    ctx.fillStyle = '#BAE6FD';
    ctx.fillRect(star.x, star.y, 2, 2);
    const star2 = toIso(3.4, 0.04, 68);
    ctx.fillRect(star2.x, star2.y, 2, 2);
  }

  drawPolygon(
    ctx,
    [toIso(4.6, 0.03, 52), toIso(8.4, 0.03, 52), toIso(8.4, 0.03, 76), toIso(4.6, 0.03, 76)],
    '#0B1422',
    'rgba(34, 211, 238, 0.45)',
  );
  const s1 = toIso(6.5, 0.05, 64);
  ctx.save();
  ctx.translate(s1.x, s1.y);
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  ctx.font = '700 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#22D3EE';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ESTÚDIO CONTEÚDO (6 MESAS)', 0, 0);
  ctx.restore();

  drawPolygon(
    ctx,
    [toIso(11.3, 0.03, 52), toIso(15.6, 0.03, 52), toIso(15.6, 0.03, 76), toIso(11.3, 0.03, 76)],
    '#0B1422',
    'rgba(56, 189, 248, 0.48)',
  );
  const s2 = toIso(13.45, 0.05, 64);
  ctx.save();
  ctx.translate(s2.x, s2.y);
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  ctx.font = '700 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#38BDF8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DEPTO. TÉCNICO & COMERCIAL', 0, 0);
  ctx.restore();

  const bedroomLabel = toIso(7.7, 16.7, 0);
  ctx.save();
  ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'center';
  ctx.fillText('MINI APARTAMENTO · QUARTO (16 CAMAS)', bedroomLabel.x, bedroomLabel.y + 10);

  const livingLabel = toIso(14.5, 16.7, 0);
  ctx.fillText('SALA DE ESTAR & LAZER (TV + CONSOLE)', livingLabel.x, livingLabel.y + 10);

  const kitchenLabel = toIso(17.5, 10.6, 0);
  ctx.textAlign = 'left';
  ctx.fillText('COZINHA', kitchenLabel.x + 6, kitchenLabel.y);
  ctx.restore();

  drawPolygon(
    ctx,
    [toIso(0.03, 3.3, 34), toIso(0.03, 5.5, 34), toIso(0.03, 5.5, 74), toIso(0.03, 3.3, 74)],
    '#07101C',
    '#334155',
    1.4,
  );
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const gyPos = 3.5 + (i / 12) * 1.8;
    const zWave = 54 + Math.sin(time * 2.5 + i * 0.9) * 6;
    const pt = toIso(0.04, gyPos, zWave);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawInteriorPartitions(ctx: CanvasRenderingContext2D) {
  drawIsoBox(ctx, 9.14, 0.25, 0, 0.12, 4.15, 22, '#1E293B', '#0F172A', '#162235', '#334155');
  drawIsoBox(ctx, 9.14, 6.35, 0, 0.12, 2.0, 22, '#1E293B', '#0F172A', '#162235', '#334155');

  drawIsoBox(ctx, 5.05, 8.42, 0, 1.9, 0.14, 18, '#263142', '#121A26', '#1B2536', '#334155');
  drawIsoBox(ctx, 9.05, 8.42, 0, 7.85, 0.14, 18, '#263142', '#121A26', '#1B2536', '#334155');

  drawIsoBox(ctx, 11.24, 8.65, 0, 0.12, 2.7, 16, '#3B2B22', '#1F1612', '#2B1F19', '#4E3A2E');
  drawIsoBox(ctx, 11.24, 13.15, 0, 0.12, 3.2, 16, '#3B2B22', '#1F1612', '#2B1F19', '#4E3A2E');
}

function drawServerRack(ctx: CanvasRenderingContext2D, gx: number, gy: number, time: number, seed: number) {
  drawIsoBox(ctx, gx, gy, 0, 0.56, 0.64, 64, '#1E293B', '#0F172A', '#162133', '#2E3D54');
  for (let row = 0; row < 4; row++) {
    const z = 12 + row * 12;
    const blink = Math.sin(time * 4 + row * 1.3 + seed) > 0;
    const led1 = toIso(gx + 0.57, gy + 0.2, z + 2);
    ctx.fillStyle = blink ? '#22D3EE' : '#0EA5E9';
    ctx.fillRect(led1.x - 1.3, led1.y - 1.3, 2.6, 2.6);
  }
}

function drawCoffeeStation(ctx: CanvasRenderingContext2D, time: number) {
  const gx = 7.65;
  const gy = 0.25;
  drawIsoBox(ctx, gx, gy, 0, 1.3, 0.62, 24, '#4A3428', '#2A1D16', '#36261D', '#5C4234');
  drawIsoBox(ctx, gx + 0.18, gy + 0.12, 24, 0.4, 0.34, 16, '#334155', '#0F172A', '#1E293B', '#475569');
  const steamBase = toIso(gx + 0.38, gy + 0.28, 42);
  ctx.save();
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 2; i++) {
    const offset = (time * 12 + i * 8) % 13;
    const alpha = Math.max(0, 1 - offset / 13) * 0.4;
    ctx.strokeStyle = `rgba(226, 232, 240, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(steamBase.x + i * 4 - 2, steamBase.y - offset);
    ctx.lineTo(steamBase.x + i * 4, steamBase.y - offset - 9);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPartsShelf(ctx: CanvasRenderingContext2D) {
  drawIsoBox(ctx, 9.9, 0.25, 0, 1.3, 0.5, 62, '#1E293B', '#0F172A', '#172233', '#334155');
  drawIsoBox(ctx, 10.0, 0.32, 42, 0.46, 0.34, 14, '#0284C7', '#075985', '#0369A1');
  drawIsoBox(ctx, 10.6, 0.32, 42, 0.46, 0.34, 14, '#0891B2', '#155E75', '#0E7490');
}

function drawShortNameplate(
  ctx: CanvasRenderingContext2D,
  centerPos: IsoPoint,
  title: string,
  accentStroke: string,
  textColor: string,
  statusDot?: string,
) {
  ctx.save();
  ctx.font = '600 9.2px "Plus Jakarta Sans", sans-serif';
  const tw = ctx.measureText(title).width;
  const dotExtra = statusDot ? 10 : 0;
  const pw = tw + 13 + dotExtra;
  const ph = 17.5;
  const px = Math.round(centerPos.x - pw / 2);
  const py = Math.round(centerPos.y - ph / 2 + 4);

  ctx.fillStyle = 'rgba(6, 10, 17, 0.92)';
  ctx.strokeStyle = accentStroke;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 4.5);
  ctx.fill();
  ctx.stroke();

  if (statusDot) {
    ctx.fillStyle = statusDot;
    ctx.beginPath();
    ctx.arc(px + 7.5, py + ph / 2 + 0.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, centerPos.x + (statusDot ? 4 : 0), py + ph / 2 + 0.5);
  ctx.restore();
}

function drawReceptionCounter(
  ctx: CanvasRenderingContext2D,
  isHovered: boolean,
  isSelected: boolean,
  gmailConnected: boolean,
  receptionOpen: boolean,
  unseenCount: number,
) {
  const gx = 1.15;
  const gy = 6.85;
  if (isHovered || isSelected) {
    drawPolygon(
      ctx,
      [toIso(gx - 0.3, gy - 0.5, 1), toIso(gx + 2.6, gy - 0.5, 1), toIso(gx + 2.6, gy + 1.4, 1), toIso(gx - 0.3, gy + 1.4, 1)],
      isSelected ? 'rgba(34, 211, 238, 0.16)' : 'rgba(34, 211, 238, 0.09)',
      '#22D3EE',
      1.4,
    );
  }
  drawIsoBox(
    ctx,
    gx,
    gy,
    0,
    2.2,
    0.72,
    24,
    '#1E293B',
    '#0F172A',
    '#162235',
    isHovered ? '#38BDF8' : '#334155',
  );
  const trimColor = !receptionOpen
    ? '#475569'
    : unseenCount > 0
    ? '#F59E0B'
    : gmailConnected
    ? '#10B981'
    : '#22D3EE';
  drawPolygon(
    ctx,
    [toIso(gx + 0.1, gy + 0.73, 8), toIso(gx + 2.1, gy + 0.73, 8), toIso(gx + 2.1, gy + 0.73, 12), toIso(gx + 0.1, gy + 0.73, 12)],
    trimColor,
  );
  drawIsoBox(ctx, gx + 0.35, gy + 0.25, 24, 0.52, 0.07, 13, '#0F172A', '#090E17', '#1E293B');
  drawIsoBox(ctx, gx + 1.3, gy + 0.25, 24, 0.52, 0.07, 13, '#0F172A', '#090E17', '#1E293B');
  drawPolygon(
    ctx,
    [toIso(gx + 0.38, gy + 0.24, 26), toIso(gx + 0.84, gy + 0.24, 26), toIso(gx + 0.84, gy + 0.24, 35), toIso(gx + 0.38, gy + 0.24, 35)],
    trimColor,
  );
  drawPolygon(
    ctx,
    [toIso(gx + 1.33, gy + 0.24, 26), toIso(gx + 1.79, gy + 0.24, 26), toIso(gx + 1.79, gy + 0.24, 35), toIso(gx + 1.33, gy + 0.24, 35)],
    trimColor,
  );

  const platePos = toIso(gx + 1.1, gy + 1.24, 0);
  const label = !receptionOpen
    ? unseenCount > 0
      ? `Recepção (${unseenCount} fila)`
      : 'Recepção (Fechada)'
    : unseenCount > 0
    ? `Recepção (${unseenCount} nova)`
    : 'Recepção';

  drawShortNameplate(
    ctx,
    platePos,
    label,
    !receptionOpen
      ? '#475569'
      : unseenCount > 0
      ? '#F59E0B'
      : gmailConnected
      ? '#10B981'
      : isHovered || isSelected
      ? '#38BDF8'
      : '#2A374C',
    !receptionOpen
      ? '#94A3B8'
      : unseenCount > 0
      ? '#FDE68A'
      : gmailConnected
      ? '#A7F3D0'
      : '#67E8F9',
    trimColor,
  );
}

function drawBed(
  ctx: CanvasRenderingContext2D,
  bed: { gx: number; gy: number; number: number },
  isOccupied: boolean,
) {
  const { gx, gy } = bed;
  drawIsoBox(ctx, gx, gy, 0, 0.6, 1.24, 6.2, '#3E2A20', '#241812', '#2E1F17', '#4E3629');
  drawIsoBox(ctx, gx + 0.04, gy + 0.04, 6.2, 0.52, 1.14, 4.2, '#CBD5E1', '#94A3B8', '#64748B');
  drawIsoBox(ctx, gx + 0.08, gy + 0.09, 10.4, 0.44, 0.24, 2.3, '#F8FAFC', '#E2E8F0', '#CBD5E1');
  drawIsoBox(
    ctx,
    gx + 0.04,
    gy + 0.39,
    10.4,
    0.52,
    0.78,
    2.1,
    isOccupied ? '#0E7490' : '#1E3A5F',
    '#0C4A6E',
    '#164E63',
  );
  const p = toIso(gx + 0.3, gy + 1.4, 0);
  ctx.save();
  ctx.font = '600 7.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'center';
  ctx.fillText(`C${bed.number}`, p.x, p.y + 3);
  ctx.restore();
}

function drawKitchenFurniture(ctx: CanvasRenderingContext2D) {
  drawIsoBox(ctx, 11.7, 8.9, 0, 0.85, 0.8, 56, '#94A3B8', '#475569', '#64748B', '#CBD5E1');
  drawIsoBox(ctx, 12.8, 8.9, 0, 0.95, 0.8, 25, '#334155', '#0F172A', '#1E293B', '#475569');
  drawIsoBox(ctx, 12.95, 9.05, 25, 0.24, 0.24, 1, '#090E17', '#090E17', '#090E17');
  drawIsoBox(ctx, 13.35, 9.05, 25, 0.24, 0.24, 1, '#090E17', '#090E17', '#090E17');
  drawIsoBox(ctx, 13.9, 8.9, 0, 1.9, 0.8, 25, '#4A3428', '#261A14', '#33241C', '#644839');
  drawIsoBox(ctx, 14.4, 9.05, 25, 0.65, 0.45, 1, '#0F172A', '#1E293B', '#334155');
  drawIsoBox(ctx, 13.5, 10.6, 0, 1.5, 1.0, 18, '#5C4033', '#36251D', '#473127', '#785645');
  drawIsoBox(ctx, 13.1, 10.9, 0, 0.32, 0.32, 10, '#1E293B', '#0F172A', '#151E2E');
  drawIsoBox(ctx, 15.1, 10.9, 0, 0.32, 0.32, 10, '#1E293B', '#0F172A', '#151E2E');
}

function drawLivingRoomFurniture(ctx: CanvasRenderingContext2D, time: number, tvActive: boolean) {
  drawIsoBox(ctx, 11.7, 12.9, 0, 0.55, 1.3, 52, '#4A3428', '#261A14', '#36261D', '#5C4234');
  drawIsoBox(ctx, 11.8, 13.05, 36, 0.35, 0.4, 10, '#0284C7', '#0369A1', '#075985');
  drawIsoBox(ctx, 11.8, 13.55, 36, 0.35, 0.4, 10, '#0D9488', '#0F766E', '#115E59');

  drawIsoBox(ctx, 12.3, 13.6, 0, 0.95, 2.2, 11, '#1E3A5F', '#0F1F38', '#162C4D', '#334155');
  drawIsoBox(ctx, 12.3, 13.6, 11, 0.28, 2.2, 14, '#254875', '#152A4A', '#1B365E', '#38BDF8');

  drawIsoBox(ctx, 15.1, 13.2, 0, 0.65, 2.2, 16, '#1E293B', '#0F172A', '#151E2E', '#334155');
  drawIsoBox(ctx, 15.22, 13.35, 16, 0.35, 0.45, 5, '#0F172A', '#22D3EE', '#1E293B');
  drawIsoBox(ctx, 15.32, 13.5, 21, 0.12, 1.6, 30, '#0F172A', '#090E17', '#1E293B', '#475569');
  const gameScreenColor = tvActive
    ? Math.sin(time * 3) > 0
      ? '#0EA5E9'
      : '#22D3EE'
    : '#1E293B';
  drawPolygon(
    ctx,
    [toIso(15.31, 13.56, 23), toIso(15.31, 15.04, 23), toIso(15.31, 15.04, 49), toIso(15.31, 13.56, 49)],
    gameScreenColor,
  );
  if (tvActive) {
    drawPolygon(
      ctx,
      [toIso(15.3, 13.7, 32), toIso(15.3, 14.8, 32), toIso(15.3, 14.8, 39), toIso(15.3, 13.7, 39)],
      '#A5F3FC',
    );
  }
}

function drawWorkstation(
  ctx: CanvasRenderingContext2D,
  desk: DeskConfig,
  opts: {
    status: StepStatus;
    isHovered: boolean;
    isSelected: boolean;
    isScanning: boolean;
    isOnMealBreak: boolean;
  },
) {
  const { gx, gy } = desk;
  const isWorking = opts.status === 'running' || opts.isScanning;
  const isDone = opts.status === 'completed';

  if (opts.isHovered || opts.isSelected) {
    drawPolygon(
      ctx,
      [toIso(gx - 0.12, gy - 0.12, 1), toIso(gx + 1.25, gy - 0.12, 1), toIso(gx + 1.25, gy + 1.38, 1), toIso(gx - 0.12, gy + 1.38, 1)],
      opts.isSelected ? 'rgba(34, 211, 238, 0.14)' : 'rgba(34, 211, 238, 0.08)',
      opts.isSelected ? '#22D3EE' : 'rgba(34, 211, 238, 0.65)',
      1.3,
    );
  }

  drawIsoBox(ctx, gx, gy, 15, 1.08, 0.68, 3.2, desk.room === 'tecnico' ? '#1F2C3E' : '#273549', '#141D2C', '#1A2537', opts.isHovered ? '#38BDF8' : '#334155');
  drawIsoBox(ctx, gx + 0.05, gy + 0.05, 0, 0.08, 0.08, 15, '#1E293B', '#0F172A', '#151E2E');
  drawIsoBox(ctx, gx + 0.94, gy + 0.05, 0, 0.08, 0.08, 15, '#1E293B', '#0F172A', '#151E2E');
  drawIsoBox(ctx, gx + 0.05, gy + 0.54, 0, 0.08, 0.08, 15, '#1E293B', '#0F172A', '#151E2E');
  drawIsoBox(ctx, gx + 0.94, gy + 0.54, 0, 0.08, 0.08, 15, '#1E293B', '#0F172A', '#151E2E');

  const screenGlow = isWorking ? '#22D3EE' : isDone ? '#10B981' : '#1E3A5F';
  if (desk.id === 'mesa4') {
    drawIsoBox(ctx, gx + 0.08, gy + 0.1, 18.2, 0.4, 0.32, 12, '#334155', '#0F172A', '#1E293B', '#475569');
    drawIsoBox(ctx, gx + 0.5, gy + 0.16, 18.2, 0.1, 0.2, 8, '#1E293B', '#0284C7', '#0F172A');
    drawIsoBox(ctx, gx + 0.65, gy + 0.12, 18.2, 0.38, 0.06, 12, '#0F172A', screenGlow, '#1E293B');
  } else {
    drawIsoBox(ctx, gx + 0.18, gy + 0.12, 18.2, 0.66, 0.06, 13, '#0F172A', '#090E17', '#1E293B', '#334155');
    drawPolygon(
      ctx,
      [toIso(gx + 0.21, gy + 0.19, 20), toIso(gx + 0.81, gy + 0.19, 20), toIso(gx + 0.81, gy + 0.19, 29), toIso(gx + 0.21, gy + 0.19, 29)],
      desk.id === 'mesa5' && isWorking ? '#10B981' : screenGlow,
    );
  }

  drawIsoBox(ctx, desk.seatGx - 0.15, desk.seatGy - 0.15, 0, 0.32, 0.32, 7.5, '#1E293B', '#0F172A', '#151E2E', '#334155');
  drawIsoBox(ctx, desk.seatGx - 0.15, desk.seatGy + 0.1, 7.5, 0.32, 0.08, 12, '#263449', '#0F172A', '#1E293B');

  const platePos = toIso(desk.seatGx + 0.05, desk.seatGy + 0.58, 0);
  const strokeCol = isWorking
    ? '#22D3EE'
    : opts.isOnMealBreak
    ? '#FBBF24'
    : isDone
    ? 'rgba(16, 185, 129, 0.55)'
    : opts.isHovered || opts.isSelected
    ? '#38BDF8'
    : '#2A374C';
  const textCol = isWorking
    ? '#67E8F9'
    : opts.isOnMealBreak
    ? '#FDE68A'
    : isDone
    ? '#A7F3D0'
    : '#CBD5E1';
  const dotCol = isWorking
    ? '#22D3EE'
    : opts.isOnMealBreak
    ? '#FBBF24'
    : isDone
    ? '#10B981'
    : undefined;

  drawShortNameplate(ctx, platePos, desk.shortLabel, strokeCol, textCol, dotCol);
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  agent: AgentAppearance,
  opts: {
    activity: 'typing' | 'walking' | 'sleeping' | 'eating' | 'gaming' | 'idle';
    carryingDoc: boolean;
    isCompleted: boolean;
    time: number;
  },
) {
  if (opts.activity === 'sleeping') {
    const headPos = toIso(gx, gy, 13.5);
    ctx.save();
    ctx.beginPath();
    ctx.arc(headPos.x, headPos.y, 5.8, 0, Math.PI * 2);
    ctx.fillStyle = agent.skinColor;
    ctx.fill();
    ctx.fillStyle = agent.hairColor;
    ctx.beginPath();
    ctx.arc(headPos.x, headPos.y - 2, 6, Math.PI, Math.PI * 2);
    ctx.fill();

    const zOffset = (opts.time * 10) % 14;
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(147, 197, 253, 0.9)';
    ctx.fillText('Zzz...', headPos.x + 7, headPos.y - 9 - zOffset);
    ctx.restore();
    return;
  }

  const isWalking = opts.activity === 'walking';
  const isTyping = opts.activity === 'typing';
  const isGaming = opts.activity === 'gaming';

  const bob = isWalking
    ? Math.abs(Math.sin(opts.time * 12)) * 2.8
    : isTyping
    ? Math.sin(opts.time * 14) * 0.9
    : Math.sin(opts.time * 2.0 + gx) * 0.8;

  const baseZ = isWalking ? bob : 6 + bob;
  const footPos = toIso(gx, gy, 0);

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(footPos.x, footPos.y + 1, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(2, 6, 14, 0.55)';
  ctx.fill();

  const bodyPos = toIso(gx, gy, baseZ);

  const legSwing = isWalking ? Math.sin(opts.time * 12) * 3.2 : 0;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bodyPos.x - 3, bodyPos.y - 2);
  ctx.lineTo(bodyPos.x - 3 - legSwing, bodyPos.y + 6);
  ctx.moveTo(bodyPos.x + 3, bodyPos.y - 2);
  ctx.lineTo(bodyPos.x + 3 + legSwing, bodyPos.y + 6);
  ctx.stroke();

  ctx.fillStyle = agent.shirtColor;
  ctx.beginPath();
  ctx.roundRect(bodyPos.x - 6.5, bodyPos.y - 16, 13, 15, 4);
  ctx.fill();
  ctx.fillStyle = agent.shirtShade;
  ctx.beginPath();
  ctx.roundRect(bodyPos.x, bodyPos.y - 16, 6.5, 15, [0, 4, 4, 0]);
  ctx.fill();

  const typeL = isTyping ? Math.sin(opts.time * 20) * 2.2 : 0;
  const typeR = isTyping ? Math.cos(opts.time * 20) * 2.2 : 0;
  ctx.strokeStyle = agent.shirtColor;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  if (isGaming) {
    ctx.moveTo(bodyPos.x - 6, bodyPos.y - 13);
    ctx.lineTo(bodyPos.x + 5, bodyPos.y - 9);
    ctx.moveTo(bodyPos.x + 6, bodyPos.y - 13);
    ctx.lineTo(bodyPos.x + 9, bodyPos.y - 9);
  } else {
    ctx.moveTo(bodyPos.x - 6.5, bodyPos.y - 12);
    ctx.lineTo(bodyPos.x - 9.5, bodyPos.y - 7 + typeL);
    ctx.moveTo(bodyPos.x + 6.5, bodyPos.y - 12);
    ctx.lineTo(bodyPos.x + 9.5, bodyPos.y - 7 + typeR);
  }
  ctx.stroke();

  if (isGaming) {
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(bodyPos.x + 4, bodyPos.y - 11, 7, 4, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(bodyPos.x, bodyPos.y - 22, 6.4, 0, Math.PI * 2);
  ctx.fillStyle = agent.skinColor;
  ctx.fill();

  if (agent.accessory === 'cap') {
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y - 24, 6.6, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(bodyPos.x - 8, bodyPos.y - 25, 11, 2);
  } else {
    ctx.fillStyle = agent.hairColor;
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y - 24, 6.6, Math.PI, Math.PI * 2);
    ctx.fill();
    if (agent.accessory === 'bun') {
      ctx.beginPath();
      ctx.arc(bodyPos.x + 4, bodyPos.y - 29, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (agent.accessory === 'visor') {
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(bodyPos.x - 5, bodyPos.y - 23, 10, 2);
    } else if (agent.accessory === 'beret') {
      ctx.fillStyle = '#14B8A6';
      ctx.beginPath();
      ctx.ellipse(bodyPos.x - 1, bodyPos.y - 28, 6.2, 2.3, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (opts.carryingDoc) {
    ctx.fillStyle = '#22D3EE';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bodyPos.x - 4, bodyPos.y - 11, 10, 7, 2);
    ctx.fill();
    ctx.stroke();
  }

  if (opts.isCompleted && !isTyping && !isWalking) {
    const badgePos = toIso(gx, gy, baseZ + 36);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(badgePos.x, badgePos.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawNightLightingOverlay(
  ctx: CanvasRenderingContext2D,
  tvActive: boolean,
  activeDeskPositions: IsoPoint[],
) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 8, 18, 0.28)';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  ctx.globalCompositeOperation = 'lighter';

  const bedGlow = toIso(7.8, 12.0, 20);
  const bedGrad = ctx.createRadialGradient(bedGlow.x, bedGlow.y, 8, bedGlow.x, bedGlow.y, 130);
  bedGrad.addColorStop(0, 'rgba(251, 191, 36, 0.16)');
  bedGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = bedGrad;
  ctx.beginPath();
  ctx.arc(bedGlow.x, bedGlow.y, 130, 0, Math.PI * 2);
  ctx.fill();

  const kitGlow = toIso(13.8, 10.3, 25);
  const kitGrad = ctx.createRadialGradient(kitGlow.x, kitGlow.y, 6, kitGlow.x, kitGlow.y, 105);
  kitGrad.addColorStop(0, 'rgba(251, 191, 36, 0.15)');
  kitGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = kitGrad;
  ctx.beginPath();
  ctx.arc(kitGlow.x, kitGlow.y, 105, 0, Math.PI * 2);
  ctx.fill();

  if (tvActive) {
    const tvPos = toIso(14.3, 14.3, 28);
    const tvGrad = ctx.createRadialGradient(tvPos.x, tvPos.y, 6, tvPos.x, tvPos.y, 95);
    tvGrad.addColorStop(0, 'rgba(34, 211, 238, 0.18)');
    tvGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = tvGrad;
    ctx.beginPath();
    ctx.arc(tvPos.x, tvPos.y, 95, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const pt of activeDeskPositions) {
    const monGrad = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, 68);
    monGrad.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
    monGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = monGrad;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 68, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function IsometricOfficeCanvas({
  simHour,
  simMinute,
  shift,
  activeResearcherAgent,
  activeResearcherDesk,
  activeScriptAgent,
  activeScriptDesk,
  activeSocialAgent,
  activeSocialDesk,
  activeTechAgent,
  activeCommercialAgent,
  isNewsScanning,
  isGeneratingAlignment = false,
  isSocialTriaging = false,
  isTriagingQueue = false,
  gmailConnected,
  unseenEmailCount,
  receptionBubbleText,
  step1Status,
  step2Status,
  step3Status,
  step4Status,
  step5Status,
  selectedInspect,
  handoffEvent,
  socialCollabEvent = null,
  alignmentEvent = null,
  commercialStatusBubble = null,
  onSelectInspect,
}: IsometricOfficeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<DeskInspectId | null>(null);
  const [hoverScreenPos, setHoverScreenPos] = useState<{ leftPct: number; topPct: number } | null>(
    null,
  );
  const hoveredRef = useRef<DeskInspectId | null>(null);
  const selectedRef = useRef<DeskInspectId | null>(selectedInspect);
  const lastHandoffIdRef = useRef<number | null>(null);
  const lastSocialCollabIdRef = useRef<number | null>(null);
  const lastAlignmentIdRef = useRef<number | null>(null);

  const liveStateRef = useRef({
    simHour,
    simMinute,
    shift,
    activeResearcherAgent,
    activeResearcherDesk,
    activeScriptAgent,
    activeScriptDesk,
    activeSocialAgent,
    activeSocialDesk,
    activeTechAgent,
    activeCommercialAgent,
    isNewsScanning,
    isGeneratingAlignment,
    isSocialTriaging,
    isTriagingQueue,
    gmailConnected,
    unseenEmailCount,
    receptionBubbleText,
    commercialStatusBubble,
    step1Status,
    step2Status,
    step3Status,
    step4Status,
    step5Status,
  });

  const deliveryRef = useRef<DeliveryAnimState>({
    deliveryPhase: 'none',
    deliveryProgress: 0,
    pending2To3: false,
    researcherAgent: activeResearcherAgent,
    researcherDesk: activeResearcherDesk,
    scriptAgent: activeScriptAgent,
    scriptDesk: activeScriptDesk,
    socialAgent: activeSocialAgent,
    socialDesk: activeSocialDesk,
    techAgent: activeTechAgent,
    commercialAgent: activeCommercialAgent,
    recId: getActiveReceptionist(simHour, simMinute) ?? 'recepcao1',
    recTargetDesk: activeResearcherDesk,
    recBubbleText: '',
    replyTargetAgent: null,
    replyText: '',
    replyTimer: 0,
    collabTimer: 0,
    collabMode: 'commercial',
    collabSocialAgent: activeSocialAgent,
    collabTechAgent: activeTechAgent,
    collabCommercialAgent: activeCommercialAgent,
    collabSocialBubble: '',
    collabCommercialBubble: '',
    collabTechBubble: '',
    alignTimer: 0,
    alignResearcherAgent: activeResearcherAgent,
    alignResponders: [],
    alignResearcherBubble: '',
    alignTeamReplyBubble: '',
  });

  const motionRef = useRef<Record<AgentId, AgentMotionState>>({
    recepcao1: { gx: 1.9, gy: 5.9 },
    recepcao2: { gx: BEDS[1].gx + 0.36, gy: BEDS[1].gy + 0.35 },
    pesqD1: { gx: DESKS[0].seatGx, gy: DESKS[0].seatGy },
    pesqD2: { gx: DESKS[3].seatGx, gy: DESKS[3].seatGy },
    pesqN1: { gx: BEDS[4].gx + 0.36, gy: BEDS[4].gy + 0.35 },
    pesqN2: { gx: BEDS[5].gx + 0.36, gy: BEDS[5].gy + 0.35 },
    rotD1: { gx: DESKS[1].seatGx, gy: DESKS[1].seatGy },
    rotD2: { gx: DESKS[4].seatGx, gy: DESKS[4].seatGy },
    rotN1: { gx: BEDS[8].gx + 0.36, gy: BEDS[8].gy + 0.35 },
    rotN2: { gx: BEDS[9].gx + 0.36, gy: BEDS[9].gy + 0.35 },
    social1: { gx: DESKS[2].seatGx, gy: DESKS[2].seatGy },
    social2: { gx: BEDS[11].gx + 0.36, gy: BEDS[11].gy + 0.35 },
    tecDia: { gx: DESKS[6].seatGx, gy: DESKS[6].seatGy },
    tecNoite: { gx: BEDS[12].gx + 0.36, gy: BEDS[12].gy + 0.35 },
    comDia: { gx: DESKS[7].seatGx, gy: DESKS[7].seatGy },
    comNoite: { gx: BEDS[13].gx + 0.36, gy: BEDS[13].gy + 0.35 },
  });

  useEffect(() => {
    hoveredRef.current = hoveredTarget;
  }, [hoveredTarget]);

  useEffect(() => {
    selectedRef.current = selectedInspect;
  }, [selectedInspect]);

  useEffect(() => {
    if (!handoffEvent || handoffEvent.id === lastHandoffIdRef.current) return;
    lastHandoffIdRef.current = handoffEvent.id;

    const anim = deliveryRef.current;
    anim.recId = getActiveReceptionist(simHour, simMinute) ?? 'recepcao1';
    anim.recTargetDesk = handoffEvent.targetDesk;
    anim.recBubbleText = handoffEvent.bubbleText;
    anim.replyTargetAgent = handoffEvent.targetAgent;
    anim.replyText = handoffEvent.replyText;
    anim.replyTimer = 4.2;
    anim.deliveryPhase = 'walk-rec-to-target';
    anim.deliveryProgress = 0;
  }, [handoffEvent, simHour, simMinute]);

  useEffect(() => {
    if (!socialCollabEvent || socialCollabEvent.id === lastSocialCollabIdRef.current) return;
    lastSocialCollabIdRef.current = socialCollabEvent.id;

    const anim = deliveryRef.current;
    anim.socialAgent = socialCollabEvent.socialAgent;
    anim.socialDesk = socialCollabEvent.socialDesk;
    anim.collabMode = socialCollabEvent.mode ?? 'commercial';
    anim.collabSocialAgent = socialCollabEvent.socialAgent;
    anim.collabTechAgent = socialCollabEvent.techAgent;
    anim.collabCommercialAgent = socialCollabEvent.commercialAgent;
    anim.collabSocialBubble = socialCollabEvent.socialBubble;
    anim.collabCommercialBubble = socialCollabEvent.commercialBubble;
    anim.collabTechBubble = socialCollabEvent.techBubble;
    anim.collabTimer = 6.5;
    anim.deliveryPhase = 'walk-social-to-com';
    anim.deliveryProgress = 0;
  }, [socialCollabEvent]);

  useEffect(() => {
    if (!alignmentEvent || alignmentEvent.id === lastAlignmentIdRef.current) return;
    lastAlignmentIdRef.current = alignmentEvent.id;

    const anim = deliveryRef.current;
    anim.researcherAgent = alignmentEvent.researcherAgent;
    anim.researcherDesk = alignmentEvent.researcherDesk;
    anim.alignResearcherAgent = alignmentEvent.researcherAgent;
    anim.alignResponders = [
      ...(alignmentEvent.receptionAgent ? [alignmentEvent.receptionAgent] : []),
      alignmentEvent.scriptAgent,
      alignmentEvent.socialAgent,
      alignmentEvent.techAgent,
      alignmentEvent.commercialAgent,
    ];
    anim.alignResearcherBubble = alignmentEvent.researcherBubble;
    anim.alignTeamReplyBubble = alignmentEvent.teamReplyBubble;
    anim.alignTimer = 8.0;
    anim.deliveryPhase = 'walk-align-announce';
    anim.deliveryProgress = 0;
  }, [alignmentEvent]);

  useEffect(() => {
    const prev = liveStateRef.current;
    const anim = deliveryRef.current;

    if (prev.step1Status === 'running' && step1Status === 'completed') {
      anim.researcherAgent = activeResearcherAgent;
      anim.researcherDesk = activeResearcherDesk;
      anim.scriptAgent = activeScriptAgent;
      anim.scriptDesk = activeScriptDesk;
      anim.deliveryPhase = 'walk-1-to-2';
      anim.deliveryProgress = 0;
      anim.replyTargetAgent = activeScriptAgent;
      anim.replyText = 'Recebido! Escrevendo roteiro...';
      anim.replyTimer = 3.5;
    }
    if (prev.step2Status === 'running' && step2Status === 'completed') {
      anim.scriptAgent = activeScriptAgent;
      anim.scriptDesk = activeScriptDesk;
      anim.socialAgent = activeSocialAgent;
      anim.socialDesk = activeSocialDesk;
      if (anim.deliveryPhase === 'none') {
        anim.deliveryPhase = 'walk-2-to-3';
        anim.deliveryProgress = 0;
        anim.replyTargetAgent = activeSocialAgent;
        anim.replyText = 'Fechado! Criando legenda e hashtags!';
        anim.replyTimer = 3.5;
      } else {
        anim.pending2To3 = true;
      }
    }
    if (prev.step4Status === 'running' && step4Status === 'completed') {
      anim.techAgent = activeTechAgent;
      anim.commercialAgent = activeCommercialAgent;
      anim.deliveryPhase = 'walk-4-to-5';
      anim.deliveryProgress = 0;
      anim.replyTargetAgent = activeCommercialAgent;
      anim.replyText = 'Beleza, montando orçamento!';
      anim.replyTimer = 3.5;
    }

    liveStateRef.current = {
      simHour,
      simMinute,
      shift,
      activeResearcherAgent,
      activeResearcherDesk,
      activeScriptAgent,
      activeScriptDesk,
      activeSocialAgent,
      activeSocialDesk,
      activeTechAgent,
      activeCommercialAgent,
      isNewsScanning,
      isGeneratingAlignment,
      isSocialTriaging,
      isTriagingQueue,
      gmailConnected,
      unseenEmailCount,
      receptionBubbleText,
      commercialStatusBubble,
      step1Status,
      step2Status,
      step3Status,
      step4Status,
      step5Status,
    };
  }, [
    simHour,
    simMinute,
    shift,
    activeResearcherAgent,
    activeResearcherDesk,
    activeScriptAgent,
    activeScriptDesk,
    activeSocialAgent,
    activeSocialDesk,
    activeTechAgent,
    activeCommercialAgent,
    isNewsScanning,
    isGeneratingAlignment,
    isSocialTriaging,
    isTriagingQueue,
    gmailConnected,
    unseenEmailCount,
    receptionBubbleText,
    commercialStatusBubble,
    step1Status,
    step2Status,
    step3Status,
    step4Status,
    step5Status,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastFrameTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
      lastFrameTime = now;
      const time = now / 1000;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = LOGICAL_W * dpr;
      const targetH = LOGICAL_H * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      const bgGrad = ctx.createRadialGradient(560, 380, 90, 560, 380, 680);
      bgGrad.addColorStop(0, '#0B1320');
      bgGrad.addColorStop(1, '#060A11');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      const st = liveStateRef.current;
      const anim = deliveryRef.current;

      if (anim.replyTimer > 0) {
        anim.replyTimer = Math.max(0, anim.replyTimer - dt);
        if (anim.replyTimer === 0) {
          anim.replyTargetAgent = null;
        }
      }

      if (anim.collabTimer > 0) {
        anim.collabTimer = Math.max(0, anim.collabTimer - dt);
      }

      if (anim.alignTimer > 0) {
        anim.alignTimer = Math.max(0, anim.alignTimer - dt);
      }

      if (anim.deliveryPhase !== 'none') {
        const speedMult =
          anim.deliveryPhase === 'walk-rec-to-target' ||
          anim.deliveryPhase === 'return-rec' ||
          anim.deliveryPhase === 'walk-social-to-com' ||
          anim.deliveryPhase === 'return-social' ||
          anim.deliveryPhase === 'walk-align-announce' ||
          anim.deliveryPhase === 'return-align'
            ? 0.55
            : 1.05;
        anim.deliveryProgress += dt * speedMult;
        if (anim.deliveryProgress >= 1) {
          anim.deliveryProgress = 0;
          if (anim.deliveryPhase === 'walk-1-to-2') anim.deliveryPhase = 'return-1';
          else if (anim.deliveryPhase === 'return-1') {
            if (anim.pending2To3) {
              anim.pending2To3 = false;
              anim.deliveryPhase = 'walk-2-to-3';
            } else anim.deliveryPhase = 'none';
          } else if (anim.deliveryPhase === 'walk-2-to-3') anim.deliveryPhase = 'return-2';
          else if (anim.deliveryPhase === 'return-2') anim.deliveryPhase = 'none';
          else if (anim.deliveryPhase === 'walk-4-to-5') anim.deliveryPhase = 'return-4';
          else if (anim.deliveryPhase === 'return-4') anim.deliveryPhase = 'none';
          else if (anim.deliveryPhase === 'walk-rec-to-target') anim.deliveryPhase = 'return-rec';
          else if (anim.deliveryPhase === 'return-rec') anim.deliveryPhase = 'none';
          else if (anim.deliveryPhase === 'walk-social-to-com') anim.deliveryPhase = 'return-social';
          else if (anim.deliveryPhase === 'return-social') anim.deliveryPhase = 'none';
          else if (anim.deliveryPhase === 'walk-align-announce') anim.deliveryPhase = 'return-align';
          else if (anim.deliveryPhase === 'return-align') anim.deliveryPhase = 'none';
        }
      }

      drawFloorAndWalls(ctx, time, st.shift);
      drawInteriorPartitions(ctx);

      const statusMap: Record<SpecialistDeskId, StepStatus> = {
        mesa1a: st.activeResearcherDesk === 'mesa1a' ? st.step1Status : 'idle',
        mesa1b: st.activeResearcherDesk === 'mesa1b' ? st.step1Status : 'idle',
        mesa2a: st.activeScriptDesk === 'mesa2a' ? st.step2Status : 'idle',
        mesa2b: st.activeScriptDesk === 'mesa2b' ? st.step2Status : 'idle',
        mesa3a: st.activeSocialDesk === 'mesa3a' ? st.step3Status : 'idle',
        mesa3b: st.activeSocialDesk === 'mesa3b' ? st.step3Status : 'idle',
        mesa4: st.step4Status,
        mesa5: st.step5Status,
      };

      const agentTargets: Record<
        AgentId,
        {
          gx: number;
          gy: number;
          targetActivity: 'typing' | 'sleeping' | 'eating' | 'gaming' | 'idle';
          carryingDoc: boolean;
          bubble?: string;
          bubbleColor?: string;
          overrideInstantWalk?: boolean;
        }
      > = {} as Record<
        AgentId,
        {
          gx: number;
          gy: number;
          targetActivity: 'typing' | 'sleeping' | 'eating' | 'gaming' | 'idle';
          carryingDoc: boolean;
          bubble?: string;
          bubbleColor?: string;
          overrideInstantWalk?: boolean;
        }
      >;

      const allIds: AgentId[] = Object.keys(AGENTS) as AgentId[];
      const simBlock = Math.floor((st.simHour * 60 + st.simMinute) / 20);
      const receptionOpen = isReceptionOpen(st.simHour, st.simMinute);
      const s1Status = getAgentScheduleStatus('social1', st.simHour, st.simMinute);
      const s2Status = getAgentScheduleStatus('social2', st.simHour, st.simMinute);
      const socialOverlap = s1Status === 'Em turno' && s2Status === 'Em turno';

      let gamingCount = 0;
      let kitchenCount = 0;
      let offShiftIndex = 0;
      const kitchenRestAgents: AgentId[] = [];
      const sofaAgents: AgentId[] = [];
      let tvActive = false;

      allIds.forEach((id, idx) => {
        const agent = AGENTS[id];
        const schedStatus = getAgentScheduleStatus(id, st.simHour, st.simMinute);
        const mappedDeskId = AGENT_DESK_MAP[id];

        // A. Receptionists (Escala 8h: 07h-21h)
        if (id === 'recepcao1' || id === 'recepcao2') {
          const counterGx = id === 'recepcao1' ? 1.75 : 2.45;
          const counterGy = 6.4;

          if (
            (st.receptionBubbleText || st.isTriagingQueue) &&
            (getActiveReceptionist(st.simHour, st.simMinute) ?? 'recepcao1') === id
          ) {
            agentTargets[id] = {
              gx: counterGx,
              gy: counterGy,
              targetActivity: 'typing',
              carryingDoc: false,
              bubble: st.receptionBubbleText || 'Triando e-mail via @google/genai...',
              bubbleColor: '#FBBF24',
              overrideInstantWalk: true,
            };
            return;
          }

          if (schedStatus === 'Almoçando' || schedStatus === 'Jantando') {
            if (kitchenCount < 2) {
              const spot = KITCHEN_SPOTS[kitchenCount % KITCHEN_SPOTS.length];
              kitchenCount++;
              agentTargets[id] = {
                gx: spot.gx,
                gy: spot.gy,
                targetActivity: 'eating',
                carryingDoc: false,
                bubble: schedStatus === 'Almoçando' ? 'Hora do almoço!' : 'Pausa para o jantar!',
                bubbleColor: '#FBBF24',
              };
              return;
            }
            const spot = SOFA_SPOTS[gamingCount % SOFA_SPOTS.length];
            gamingCount++;
            sofaAgents.push(id);
            tvActive = true;
            agentTargets[id] = {
              gx: spot.gx,
              gy: spot.gy,
              targetActivity: 'gaming',
              carryingDoc: false,
            };
            return;
          }

          if (schedStatus === 'Chegando p/ plantão') {
            agentTargets[id] = {
              gx: counterGx,
              gy: counterGy,
              targetActivity: 'idle',
              carryingDoc: false,
              bubble: 'Abrindo a Recepção às 07h!',
              bubbleColor: '#34D399',
            };
            return;
          }

          if (anim.alignTimer > 0 && anim.alignResponders.includes(id)) {
            agentTargets[id] = {
              gx: counterGx,
              gy: counterGy,
              targetActivity: 'idle',
              carryingDoc: false,
              bubble: anim.alignTeamReplyBubble,
              bubbleColor: '#34D399',
              overrideInstantWalk: true,
            };
            return;
          }

          if (schedStatus === 'Em turno') {
            const recPhrases =
              st.unseenEmailCount > 0
                ? ['E-mail novo detectado! Triando...', 'Processando fila inédita...']
                : st.gmailConnected
                ? ['Inbox Zero! Gmail monitorado', 'Aguardando novos e-mails...']
                : ['Caixa de entrada limpa', 'Somente e-mails inéditos'];

            agentTargets[id] = {
              gx: counterGx,
              gy: counterGy,
              targetActivity: 'typing',
              carryingDoc: false,
              bubble:
                Math.floor(time / 4.2 + idx) % 2 === 0
                  ? recPhrases[Math.floor(time / 4.2) % recPhrases.length]
                  : undefined,
              bubbleColor:
                st.unseenEmailCount > 0
                  ? '#FBBF24'
                  : st.gmailConnected
                  ? '#34D399'
                  : '#22D3EE',
            };
            return;
          }
        } else {
          // B. Specialist Agents
          const desk = DESKS.find((d) => d.id === mappedDeskId)!;

          const isPriorityRunning =
            (id === st.activeResearcherAgent && st.step1Status === 'running') ||
            (id === st.activeScriptAgent && st.step2Status === 'running') ||
            (id === st.activeSocialAgent && st.step3Status === 'running') ||
            (id === st.activeTechAgent && st.step4Status === 'running') ||
            (id === st.activeCommercialAgent && st.step5Status === 'running');

          const isScanningAtDesk = st.isNewsScanning && id === st.activeResearcherAgent;
          const isAlignAtDesk = st.isGeneratingAlignment && id === st.activeResearcherAgent;
          const isSocialDirectAtDesk = st.isSocialTriaging && id === st.activeSocialAgent;

          if (isPriorityRunning || isScanningAtDesk || isAlignAtDesk || isSocialDirectAtDesk) {
            const phrases = isAlignAtDesk
              ? ['Pesquisando Affonso Tech...', 'Consultando Google Search...', 'Montando aula para todo o time!']
              : isScanningAtDesk
              ? ['Vasculhando fóruns Tech...', 'Buscando CVEs no Reddit...', 'Filtrando tópicos de IA...']
              : isSocialDirectAtDesk
              ? ['Lendo Direct @affonsotech...', 'Analisando intenção via Gemini...', 'Atendendo seguidor no Insta!']
              : mappedDeskId === 'mesa1a' || mappedDeskId === 'mesa1b'
              ? ['Analisando vulnerabilidade...', 'Mapeando impacto...', 'Criando analogia...']
              : mappedDeskId === 'mesa2a' || mappedDeskId === 'mesa2b'
              ? ['Escrevendo roteiro...', 'Criando gancho 0-3s...', 'Aplicando analogia...']
              : mappedDeskId === 'mesa3a' || mappedDeskId === 'mesa3b'
              ? ['Criando legenda...', 'Escrevendo CTA...', 'Escolhendo 8 hashtags...']
              : mappedDeskId === 'mesa4'
              ? ['Diagnosticando sintomas...', 'Checando peças...', 'Montando checklist...']
              : ['Redigindo WhatsApp...', 'Simplificando texto...', 'Passando confiança...'];

            agentTargets[id] = {
              gx: desk.seatGx,
              gy: desk.seatGy,
              targetActivity: 'typing',
              carryingDoc: false,
              bubble: phrases[Math.floor(time / 2.2) % phrases.length],
              bubbleColor: isAlignAtDesk ? '#FBBF24' : mappedDeskId === 'mesa5' ? '#34D399' : '#22D3EE',
              overrideInstantWalk: true,
            };
            return;
          }

          if (anim.alignTimer > 0) {
            if (id === anim.alignResearcherAgent) {
              agentTargets[id] = {
                gx: desk.seatGx,
                gy: desk.seatGy,
                targetActivity: 'idle',
                carryingDoc: true,
                bubble: anim.alignResearcherBubble,
                bubbleColor: '#FBBF24',
                overrideInstantWalk: true,
              };
              return;
            }
            if (anim.alignResponders.includes(id)) {
              agentTargets[id] = {
                gx: desk.seatGx,
                gy: desk.seatGy,
                targetActivity: 'typing',
                carryingDoc: false,
                bubble: anim.alignTeamReplyBubble,
                bubbleColor: '#34D399',
                overrideInstantWalk: true,
              };
              return;
            }
          }

          if (anim.collabTimer > 0) {
            if (id === anim.collabSocialAgent) {
              agentTargets[id] = {
                gx: desk.seatGx,
                gy: desk.seatGy,
                targetActivity: 'typing',
                carryingDoc: false,
                bubble: anim.collabSocialBubble,
                bubbleColor: '#F472B6',
                overrideInstantWalk: true,
              };
              return;
            }
            if (id === anim.collabCommercialAgent && anim.collabMode !== 'tech') {
              agentTargets[id] = {
                gx: desk.seatGx,
                gy: desk.seatGy,
                targetActivity: 'typing',
                carryingDoc: false,
                bubble: anim.collabCommercialBubble,
                bubbleColor: '#34D399',
                overrideInstantWalk: true,
              };
              return;
            }
            if (id === anim.collabTechAgent) {
              agentTargets[id] = {
                gx: desk.seatGx,
                gy: desk.seatGy,
                targetActivity: 'typing',
                carryingDoc: false,
                bubble: anim.collabTechBubble,
                bubbleColor: '#38BDF8',
                overrideInstantWalk: true,
              };
              return;
            }
          }

          if (anim.replyTargetAgent === id && anim.replyTimer > 0) {
            agentTargets[id] = {
              gx: desk.seatGx,
              gy: desk.seatGy,
              targetActivity: 'typing',
              carryingDoc: false,
              bubble: anim.replyText,
              bubbleColor: '#34D399',
              overrideInstantWalk: true,
            };
            return;
          }

          // 10-min Handover: incoming stands beside desk, outgoing finishes seated
          if (schedStatus === 'Chegando p/ plantão') {
            agentTargets[id] = {
              gx: desk.seatGx - 0.55,
              gy: desk.seatGy + 0.32,
              targetActivity: 'idle',
              carryingDoc: false,
              bubble: 'Chegando p/ passagem de plantão!',
              bubbleColor: '#34D399',
            };
            return;
          }

          if (schedStatus === 'Passando bastão') {
            agentTargets[id] = {
              gx: desk.seatGx,
              gy: desk.seatGy,
              targetActivity: 'idle',
              carryingDoc: false,
              bubble: 'Passando o bastão do turno!',
              bubbleColor: '#38BDF8',
            };
            return;
          }

          // Staggered meal/break in apartment kitchen (strictly capped at 2 occupants)
          if (
            schedStatus === 'Almoçando' ||
            schedStatus === 'Jantando' ||
            schedStatus === 'Pausa'
          ) {
            if (kitchenCount < 2) {
              const spot = KITCHEN_SPOTS[kitchenCount % KITCHEN_SPOTS.length];
              kitchenCount++;
              agentTargets[id] = {
                gx: spot.gx,
                gy: spot.gy,
                targetActivity: 'eating',
                carryingDoc: false,
                bubble:
                  schedStatus === 'Almoçando'
                    ? 'Hora do almoço!'
                    : schedStatus === 'Jantando'
                    ? 'Pausa para o jantar!'
                    : 'Pausa na cozinha!',
                bubbleColor: '#FBBF24',
              };
              return;
            }
            const spot = SOFA_SPOTS[gamingCount % SOFA_SPOTS.length];
            gamingCount++;
            sofaAgents.push(id);
            tvActive = true;
            agentTargets[id] = {
              gx: spot.gx,
              gy: spot.gy,
              targetActivity: 'gaming',
              carryingDoc: false,
            };
            return;
          }

          // On-shift desk work
          if (schedStatus === 'Em turno') {
            let bubbleText: string | undefined;
            let bubbleColor =
              mappedDeskId === 'mesa3a' || mappedDeskId === 'mesa3b' ? '#2DD4BF' : '#38BDF8';
            if (id === st.activeCommercialAgent && st.commercialStatusBubble?.text) {
              bubbleText = st.commercialStatusBubble.text;
              bubbleColor = st.commercialStatusBubble.color || '#34D399';
            } else if (socialOverlap && (id === 'social1' || id === 'social2')) {
              const dialogSlot = Math.floor(time / 3.8);
              const pair =
                SOCIAL_OVERLAP_DIALOGUE[Math.floor(dialogSlot / 2) % SOCIAL_OVERLAP_DIALOGUE.length];
              const firstSpeaks = dialogSlot % 2 === 0;
              bubbleText =
                id === 'social1'
                  ? firstSpeaks
                    ? pair[0]
                    : undefined
                  : !firstSpeaks
                  ? pair[1]
                  : undefined;
            } else {
              const idlePhrases =
                mappedDeskId === 'mesa1a' || mappedDeskId === 'mesa1b'
                  ? 'Monitorando fóruns e CVEs...'
                  : mappedDeskId === 'mesa2a' || mappedDeskId === 'mesa2b'
                  ? 'Ajustando gancho Reels...'
                  : mappedDeskId === 'mesa3a'
                  ? 'Agendando Reels da manhã...'
                  : mappedDeskId === 'mesa3b'
                  ? 'Métricas e hashtags...'
                  : mappedDeskId === 'mesa4'
                  ? 'Bancada técnica pronta'
                  : 'Atendendo orçamentos';

              bubbleText = Math.floor(time / 6.0 + idx) % 5 === 0 ? idlePhrases : undefined;
            }

            agentTargets[id] = {
              gx: desk.seatGx,
              gy: desk.seatGy,
              targetActivity: 'typing',
              carryingDoc: false,
              bubble: bubbleText,
              bubbleColor,
            };
            return;
          }
        }

        // C. Off-shift autonomous apartment routine (16 beds + max 2 in kitchen + up to 4 in TV/console lounge)
        const offIdx = offShiftIndex++;
        const bucket = (simBlock + offIdx) % 7;
        if (bucket === 0 && kitchenCount < 2) {
          const spot = KITCHEN_SPOTS[kitchenCount % KITCHEN_SPOTS.length];
          kitchenCount++;
          kitchenRestAgents.push(id);
          agentTargets[id] = {
            gx: spot.gx,
            gy: spot.gy,
            targetActivity: 'eating',
            carryingDoc: false,
          };
        } else if ((bucket === 2 || bucket === 5) && gamingCount < 4) {
          const spot = SOFA_SPOTS[gamingCount % SOFA_SPOTS.length];
          gamingCount++;
          sofaAgents.push(id);
          tvActive = true;
          agentTargets[id] = {
            gx: spot.gx,
            gy: spot.gy,
            targetActivity: 'gaming',
            carryingDoc: false,
          };
        } else {
          const bed = BEDS[agent.bedIndex];
          agentTargets[id] = {
            gx: bed.gx + 0.3,
            gy: bed.gy + 0.34,
            targetActivity: 'sleeping',
            carryingDoc: false,
          };
        }
      });

      // Paired / Alternating The Sims-style dialogue in Kitchen & Living Room
      const dialogSlot = Math.floor(time / 3.8);
      if (kitchenRestAgents.length >= 2) {
        const pair = KITCHEN_PAIR_DIALOGUE[Math.floor(dialogSlot / 2) % KITCHEN_PAIR_DIALOGUE.length];
        const firstSpeaks = dialogSlot % 2 === 0;
        agentTargets[kitchenRestAgents[0]].bubble = firstSpeaks ? pair[0] : undefined;
        agentTargets[kitchenRestAgents[0]].bubbleColor = '#FBBF24';
        agentTargets[kitchenRestAgents[1]].bubble = !firstSpeaks ? pair[1] : undefined;
        agentTargets[kitchenRestAgents[1]].bubbleColor = '#FDE68A';
      } else if (kitchenRestAgents.length === 1 && dialogSlot % 2 === 0) {
        agentTargets[kitchenRestAgents[0]].bubble =
          KITCHEN_SOLO_LINES[dialogSlot % KITCHEN_SOLO_LINES.length];
        agentTargets[kitchenRestAgents[0]].bubbleColor = '#FBBF24';
      }

      if (sofaAgents.length >= 2) {
        const pair = SOFA_PAIR_DIALOGUE[Math.floor(dialogSlot / 2) % SOFA_PAIR_DIALOGUE.length];
        const firstSpeaks = dialogSlot % 2 === 0;
        agentTargets[sofaAgents[0]].bubble = firstSpeaks ? pair[0] : undefined;
        agentTargets[sofaAgents[0]].bubbleColor = '#A78BFA';
        agentTargets[sofaAgents[1]].bubble = !firstSpeaks ? pair[1] : undefined;
        agentTargets[sofaAgents[1]].bubbleColor = '#C4B5FD';
        if (sofaAgents.length >= 3 && dialogSlot % 3 === 2) {
          const speakerIdx = 2 + (dialogSlot % (sofaAgents.length - 2));
          agentTargets[sofaAgents[speakerIdx]].bubble =
            SOFA_SOLO_LINES[(dialogSlot + speakerIdx) % SOFA_SOLO_LINES.length];
          agentTargets[sofaAgents[speakerIdx]].bubbleColor = '#38BDF8';
        }
      } else if (sofaAgents.length === 1 && dialogSlot % 2 === 1) {
        agentTargets[sofaAgents[0]].bubble = SOFA_SOLO_LINES[dialogSlot % SOFA_SOLO_LINES.length];
        agentTargets[sofaAgents[0]].bubbleColor = '#A78BFA';
      }

      // Apply handoff walking animations
      const rDesk = DESKS.find((d) => d.id === anim.researcherDesk) ?? DESKS[0];
      const scDesk = DESKS.find((d) => d.id === anim.scriptDesk) ?? DESKS[1];
      const soDesk = DESKS.find((d) => d.id === anim.socialDesk) ?? DESKS[2];
      const tDesk = DESKS[6];
      const cDesk = DESKS[7];

      if (anim.deliveryPhase === 'walk-1-to-2') {
        agentTargets[anim.researcherAgent] = {
          gx: scDesk.seatGx - 0.5,
          gy: scDesk.seatGy + 0.45,
          targetActivity: 'idle',
          carryingDoc: true,
          bubble: 'Relatório técnico entregue!',
          bubbleColor: '#38BDF8',
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'return-1') {
        agentTargets[anim.researcherAgent] = {
          gx: rDesk.seatGx,
          gy: rDesk.seatGy,
          targetActivity: 'idle',
          carryingDoc: false,
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'walk-2-to-3') {
        agentTargets[anim.scriptAgent] = {
          gx: soDesk.seatGx - 0.5,
          gy: soDesk.seatGy + 0.45,
          targetActivity: 'idle',
          carryingDoc: true,
          bubble: 'Roteiro pronto pro Insta!',
          bubbleColor: '#38BDF8',
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'return-2') {
        agentTargets[anim.scriptAgent] = {
          gx: scDesk.seatGx,
          gy: scDesk.seatGy,
          targetActivity: 'idle',
          carryingDoc: false,
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'walk-4-to-5') {
        agentTargets[anim.techAgent] = {
          gx: cDesk.seatGx - 0.55,
          gy: cDesk.seatGy + 0.45,
          targetActivity: 'idle',
          carryingDoc: true,
          bubble: 'Diagnóstico concluído!',
          bubbleColor: '#38BDF8',
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'return-4') {
        agentTargets[anim.techAgent] = {
          gx: tDesk.seatGx,
          gy: tDesk.seatGy,
          targetActivity: 'idle',
          carryingDoc: false,
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'walk-rec-to-target') {
        const destDesk = DESKS.find((d) => d.id === anim.recTargetDesk) ?? DESKS[0];
        agentTargets[anim.recId] = {
          gx: destDesk.seatGx - 0.3,
          gy: destDesk.seatGy + 0.65,
          targetActivity: 'idle',
          carryingDoc: true,
          bubble: anim.recBubbleText,
          bubbleColor: '#22D3EE',
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'return-rec') {
        agentTargets[anim.recId] = {
          gx: anim.recId === 'recepcao1' ? 1.75 : 2.45,
          gy: 6.4,
          targetActivity: 'idle',
          carryingDoc: false,
          bubble: 'Retornando ao balcão...',
          bubbleColor: '#38BDF8',
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'walk-social-to-com') {
        const destCollabDesk = anim.collabMode === 'tech' ? tDesk : cDesk;
        agentTargets[anim.socialAgent] = {
          gx: destCollabDesk.seatGx - 0.55,
          gy: destCollabDesk.seatGy + 0.35,
          targetActivity: 'idle',
          carryingDoc: true,
          bubble: anim.collabSocialBubble,
          bubbleColor: '#F472B6',
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'return-social') {
        agentTargets[anim.socialAgent] = {
          gx: soDesk.seatGx,
          gy: soDesk.seatGy,
          targetActivity: 'idle',
          carryingDoc: false,
          bubble: 'Voltando p/ responder o Direct...',
          bubbleColor: '#F472B6',
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'walk-align-announce') {
        agentTargets[anim.researcherAgent] = {
          gx: 6.9,
          gy: 4.5,
          targetActivity: 'idle',
          carryingDoc: true,
          bubble: anim.alignResearcherBubble,
          bubbleColor: '#FBBF24',
          overrideInstantWalk: true,
        };
      } else if (anim.deliveryPhase === 'return-align') {
        agentTargets[anim.researcherAgent] = {
          gx: rDesk.seatGx,
          gy: rDesk.seatGy,
          targetActivity: 'idle',
          carryingDoc: false,
          bubble: 'Aula Affonso Tech entregue!',
          bubbleColor: '#34D399',
          overrideInstantWalk: true,
        };
      }

      // Smooth doorway pathfinding movement
      const activeMotion: Record<
        AgentId,
        {
          gx: number;
          gy: number;
          activity: 'typing' | 'walking' | 'sleeping' | 'eating' | 'gaming' | 'idle';
          carryingDoc: boolean;
          bubble?: string;
          bubbleColor?: string;
        }
      > = {} as Record<
        AgentId,
        {
          gx: number;
          gy: number;
          activity: 'typing' | 'walking' | 'sleeping' | 'eating' | 'gaming' | 'idle';
          carryingDoc: boolean;
          bubble?: string;
          bubbleColor?: string;
        }
      >;

      allIds.forEach((id) => {
        const cur = motionRef.current[id];
        const tgt = agentTargets[id];
        const finalDist = Math.hypot(tgt.gx - cur.gx, tgt.gy - cur.gy);

        if (finalDist > 0.1) {
          const wp = getNextDoorwayWaypoint(cur.gx, cur.gy, tgt.gx, tgt.gy);
          const dx = wp.gx - cur.gx;
          const dy = wp.gy - cur.gy;
          const dist = Math.hypot(dx, dy);
          const walkSpeed = tgt.overrideInstantWalk ? 5.6 : 3.2;
          const step = Math.min(dist, walkSpeed * dt);
          if (dist > 0.001) {
            cur.gx += (dx / dist) * step;
            cur.gy += (dy / dist) * step;
          }
          const sched = getAgentScheduleStatus(id, st.simHour, st.simMinute);
          const transitBubble = tgt.overrideInstantWalk
            ? tgt.bubble || 'A caminho!'
            : sched === 'Almoçando'
            ? 'Hora do almoço!'
            : sched === 'Jantando'
            ? 'Pausa para o jantar!'
            : sched === 'Chegando p/ plantão'
            ? 'Passagem de plantão!'
            : undefined;

          activeMotion[id] = {
            gx: cur.gx,
            gy: cur.gy,
            activity: 'walking',
            carryingDoc: tgt.carryingDoc,
            bubble: transitBubble,
            bubbleColor: tgt.bubbleColor || '#38BDF8',
          };
        } else {
          cur.gx = tgt.gx;
          cur.gy = tgt.gy;
          activeMotion[id] = {
            gx: cur.gx,
            gy: cur.gy,
            activity: tgt.targetActivity,
            carryingDoc: tgt.carryingDoc,
            bubble: tgt.bubble,
            bubbleColor: tgt.bubbleColor,
          };
        }
      });

      const occupiedBeds = new Set<number>();
      allIds.forEach((id) => {
        if (activeMotion[id].activity === 'sleeping') {
          occupiedBeds.add(AGENTS[id].bedIndex);
        }
      });

      const renderables: { depth: number; draw: () => void }[] = [
        { depth: 1.4, draw: () => drawServerRack(ctx, 0.22, 1.0, time, 0) },
        { depth: 2.5, draw: () => drawServerRack(ctx, 0.22, 2.2, time, 2.2) },
        { depth: 7.9, draw: () => drawCoffeeStation(ctx, time) },
        {
          depth: 8.6,
          draw: () =>
            drawReceptionCounter(
              ctx,
              hoveredRef.current === 'recepcao',
              selectedRef.current === 'recepcao',
              st.gmailConnected,
              receptionOpen,
              st.unseenEmailCount,
            ),
        },
        { depth: 10.5, draw: () => drawPartsShelf(ctx) },
        { depth: 21.5, draw: () => drawKitchenFurniture(ctx) },
        { depth: 29.5, draw: () => drawLivingRoomFurniture(ctx, time, tvActive) },
      ];

      // 14 Beds
      BEDS.forEach((bed, idx) => {
        renderables.push({
          depth: bed.gx + bed.gy + 1.1,
          draw: () => drawBed(ctx, bed, occupiedBeds.has(idx)),
        });
      });

      // 8 Workstations
      const activeDeskScreenPts: IsoPoint[] = [];
      DESKS.forEach((desk) => {
        const stDesk = statusMap[desk.id];
        const isScan = st.isNewsScanning && desk.id === st.activeResearcherDesk;
        const occupant = getDeskOccupants(desk.id, st.simHour, st.simMinute);
        const isMealBreak =
          occupant.status === 'Almoçando' ||
          occupant.status === 'Jantando' ||
          occupant.status === 'Pausa';

        if (
          stDesk === 'running' ||
          stDesk === 'completed' ||
          isScan ||
          occupant.status === 'Em turno'
        ) {
          activeDeskScreenPts.push(toIso(desk.gx + 0.5, desk.gy + 0.2, 24));
        }
        renderables.push({
          depth: desk.gx + desk.gy + 0.45,
          draw: () =>
            drawWorkstation(ctx, desk, {
              status: stDesk,
              isHovered: hoveredRef.current === desk.id,
              isSelected: selectedRef.current === desk.id,
              isScanning: isScan,
              isOnMealBreak: isMealBreak,
            }),
        });
      });

      // All Agents
      allIds.forEach((id) => {
        const m = activeMotion[id];
        const mappedDesk = AGENT_DESK_MAP[id];
        renderables.push({
          depth:
            m.activity === 'sleeping'
              ? BEDS[AGENTS[id].bedIndex].gx + BEDS[AGENTS[id].bedIndex].gy + 1.25
              : m.gx + m.gy + 0.25,
          draw: () =>
            drawAvatar(ctx, m.gx, m.gy, AGENTS[id], {
              activity: m.activity,
              carryingDoc: m.carryingDoc,
              isCompleted:
                mappedDesk !== 'recepcao'
                  ? statusMap[mappedDesk] === 'completed'
                  : false,
              time,
            }),
        });
      });

      renderables.sort((a, b) => a.depth - b.depth);
      for (const item of renderables) {
        item.draw();
      }

      if (st.shift === 'noite') {
        if (receptionOpen) activeDeskScreenPts.push(toIso(2.2, 6.9, 28));
        drawNightLightingOverlay(ctx, tvActive, activeDeskScreenPts);
      }

      allIds.forEach((id) => {
        const m = activeMotion[id];
        if (m.bubble) {
          const pos = toIso(m.gx, m.gy, 42);
          drawSpeechBubble(ctx, pos.x, pos.y, m.bubble, m.bubbleColor || '#22D3EE');
        }
      });

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const hitTestTarget = (
    e: ReactMouseEvent<HTMLCanvasElement>,
  ): { id: DeskInspectId; screenPt: IsoPoint } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const lx = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const ly = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;

    const recCenter = toIso(2.25, 7.1, 10);
    const rdx = (lx - recCenter.x) / 68;
    const rdy = (ly - recCenter.y) / 48;
    if (rdx * rdx + rdy * rdy <= 1.0) {
      return { id: 'recepcao', screenPt: recCenter };
    }

    let closest: { id: DeskInspectId; dist: number; screenPt: IsoPoint } | null = null;
    for (const desk of DESKS) {
      const center = toIso(desk.gx + 0.55, desk.gy + 0.6, 8);
      const dx = (lx - center.x) / 42;
      const dy = (ly - center.y) / 36;
      const dist = dx * dx + dy * dy;
      if (dist <= 1.0 && (!closest || dist < closest.dist)) {
        closest = { id: desk.id, dist, screenPt: center };
      }
    }
    return closest ? { id: closest.id, screenPt: closest.screenPt } : null;
  };

  const handleMouseMove = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const hit = hitTestTarget(e);
    if (!hit) {
      if (hoveredTarget !== null) setHoveredTarget(null);
      if (hoverScreenPos !== null) setHoverScreenPos(null);
      return;
    }
    if (hit.id !== hoveredTarget) {
      setHoveredTarget(hit.id);
    }
    const leftPct = Math.min(80, Math.max(20, (hit.screenPt.x / LOGICAL_W) * 100));
    const topPct = Math.min(72, Math.max(10, (hit.screenPt.y / LOGICAL_H) * 100 - 11));
    setHoverScreenPos({ leftPct, topPct });
  };

  const handleClick = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const hit = hitTestTarget(e);
    if (hit) {
      onSelectInspect(hit.id);
    }
  };

  const hoverInfo: AgentHoverInfo | null = (() => {
    if (!hoveredTarget) return null;
    if (hoveredTarget === 'recepcao') {
      const open = isReceptionOpen(simHour, simMinute);
      const activeRec = getActiveReceptionist(simHour, simMinute);
      const activeRecLabel =
        activeRec === 'recepcao1' ? 'Recepcionista 1' : 'Recepcionista 2';
      const recAvailability = getDeskAvailabilityInfo('recepcao', simHour, simMinute);
      return {
        inspectId: 'recepcao',
        title: open ? `Balcão da Recepção (${activeRecLabel})` : 'Balcão da Recepção (Plantão)',
        role: 'Agente IA Recepção · Escala 8h Intercalada (07h–21h)',
        shiftLabel: 'Rec. 1 (07h–16h) · Rec. 2 (12h–21h)',
        statusLabel:
          unseenEmailCount > 0
            ? `${recAvailability.shortLabel} · ${unseenEmailCount} na fila`
            : recAvailability.shortLabel,
        currentTask:
          recAvailability.availabilityMode === 'fora_turno_fila' ||
          recAvailability.availabilityMode === 'pausa_acionamento_direto' ||
          recAvailability.availabilityMode === 'cobertura_turno'
            ? recAvailability.detailMessage
            : 'Clique para abrir fila, simular inéditos ou conectar Gmail.',
      };
    }

    const desk = DESKS.find((d) => d.id === hoveredTarget);
    if (!desk) return null;

    const occupant = getDeskOccupants(desk.id, simHour, simMinute);
    const agentInfo = AGENTS[occupant.primary];
    const deskAvailability = getDeskAvailabilityInfo(desk.id, simHour, simMinute);
    const deskStatus =
      desk.id === 'mesa1a' || desk.id === 'mesa1b'
        ? activeResearcherDesk === desk.id
          ? step1Status
          : 'idle'
        : desk.id === 'mesa2a' || desk.id === 'mesa2b'
        ? activeScriptDesk === desk.id
          ? step2Status
          : 'idle'
        : desk.id === 'mesa3a' || desk.id === 'mesa3b'
        ? activeSocialDesk === desk.id
          ? step3Status
          : 'idle'
        : desk.id === 'mesa4'
        ? step4Status
        : step5Status;

    const isScanningHere = isNewsScanning && activeResearcherDesk === desk.id;
    const statusLabel = isScanningHere
      ? 'Varredura de notícias Tech (3h)'
      : deskStatus === 'running'
      ? `Em execução (${agentInfo.name})`
      : deskStatus === 'completed'
      ? `Missão concluída · ${deskAvailability.shortLabel}`
      : deskAvailability.shortLabel;

    return {
      inspectId: desk.id,
      title: desk.fullTitle,
      role: desk.role,
      shiftLabel: agentInfo.shiftLabel,
      statusLabel,
      currentTask:
        deskAvailability.availabilityMode !== 'ativo'
          ? deskAvailability.detailMessage
          : 'Clique na mesa para inspecionar agente IA, decisões e webhooks.',
    };
  })();

  return (
    <div className="relative flex h-full min-h-[460px] flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#070C14]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-semibold text-slate-100 truncate">
            Campus Isométrico · Escritório, Recepção 8h &amp; Mini Apartamento
          </h2>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0">
          <span className="whitespace-nowrap">
            {hoverInfo
              ? `Inspecionar: ${hoverInfo.title}`
              : '16 colaboradores · 16 camas · Escala 12x36 & 8h · Passe o mouse ou clique nas mesas'}
          </span>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center p-2 sm:p-3">
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => {
            setHoveredTarget(null);
            setHoverScreenPos(null);
          }}
          onClick={handleClick}
          aria-label="Mapa isométrico interativo com Recepção 8h, Estúdio de Conteúdo com 6 mesas, Departamento Técnico e Mini Apartamento com 16 camas"
          className={`h-auto w-full max-w-[1120px] aspect-[1120/760] select-none ${
            hoveredTarget ? 'cursor-pointer' : 'cursor-default'
          }`}
        />

        {hoverInfo && hoverScreenPos && (
          <div
            role="status"
            style={{
              left: `${hoverScreenPos.leftPct}%`,
              top: `${hoverScreenPos.topPct}%`,
            }}
            className="pointer-events-none absolute z-20 w-72 -translate-x-1/2 -translate-y-full rounded-xl border border-cyan-500/45 bg-[#080F1B]/95 p-3 shadow-2xl backdrop-blur-md"
          >
            <p className="font-display text-xs font-semibold text-cyan-300">
              {hoverInfo.title}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-300">{hoverInfo.role}</p>
            <div className="mt-2 flex flex-col gap-1 border-t border-slate-800/90 pt-1.5 text-[11px]">
              <span className="text-slate-400">
                Escala: <strong className="font-medium text-slate-200">{hoverInfo.shiftLabel}</strong>
              </span>
              <span className="text-slate-400">
                Status: <strong className="font-medium text-emerald-300">{hoverInfo.statusLabel}</strong>
              </span>
              <span className="text-slate-400">{hoverInfo.currentTask}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
