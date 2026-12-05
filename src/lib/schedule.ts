import type { AgentId, DeskInspectId, ShiftType, SpecialistDeskId } from '../types/studio';

export type AgentScheduleStatus =
  | 'Em turno'
  | 'Almoçando'
  | 'Jantando'
  | 'Pausa'
  | 'Passando bastão'
  | 'Chegando p/ plantão'
  | 'Folga';

export type HandoverPhase = 'to-dia' | 'to-noite' | 'none';

export function getMinutesOfDay(simHour: number, simMinute: number): number {
  return simHour * 60 + simMinute;
}

export function getShiftType(simHour: number): ShiftType {
  return simHour >= 7 && simHour < 19 ? 'dia' : 'noite';
}

export function getHandoverPhase(simHour: number, simMinute: number): HandoverPhase {
  const mins = getMinutesOfDay(simHour, simMinute);
  if (mins >= 6 * 60 + 50 && mins < 7 * 60) return 'to-dia';
  if (mins >= 18 * 60 + 50 && mins < 19 * 60) return 'to-noite';
  return 'none';
}

function inRange(mins: number, startMin: number, endMin: number): boolean {
  if (startMin < endMin) {
    return mins >= startMin && mins < endMin;
  }
  return mins >= startMin || mins < endMin;
}

export const AGENT_DESK_MAP: Record<AgentId, DeskInspectId> = {
  recepcao1: 'recepcao',
  recepcao2: 'recepcao',
  pesqD1: 'mesa1a',
  pesqN1: 'mesa1a',
  pesqD2: 'mesa1b',
  pesqN2: 'mesa1b',
  rotD1: 'mesa2a',
  rotN1: 'mesa2a',
  rotD2: 'mesa2b',
  rotN2: 'mesa2b',
  social1: 'mesa3a',
  social2: 'mesa3b',
  tecDia: 'mesa4',
  tecNoite: 'mesa4',
  comDia: 'mesa5',
  comNoite: 'mesa5',
};

export function getAgentScheduleStatus(
  id: AgentId,
  simHour: number,
  simMinute: number,
): AgentScheduleStatus {
  const mins = getMinutesOfDay(simHour, simMinute);
  const handover = getHandoverPhase(simHour, simMinute);

  // 8h staggered Reception (07:00-21:00)
  if (id === 'recepcao1') {
    if (inRange(mins, 11 * 60 + 30, 12 * 60 + 30)) return 'Almoçando';
    if (inRange(mins, 7 * 60, 16 * 60)) return 'Em turno';
    if (handover === 'to-dia') return 'Chegando p/ plantão';
    return 'Folga';
  }
  if (id === 'recepcao2') {
    if (inRange(mins, 17 * 60 + 30, 18 * 60 + 30)) return 'Jantando';
    if (inRange(mins, 12 * 60, 21 * 60)) return 'Em turno';
    return 'Folga';
  }

  // 8h staggered Social Media (07:00-21:00)
  if (id === 'social1') {
    if (inRange(mins, 11 * 60 + 30, 12 * 60 + 30)) return 'Almoçando';
    if (inRange(mins, 7 * 60, 16 * 60)) return 'Em turno';
    if (handover === 'to-dia') return 'Chegando p/ plantão';
    return 'Folga';
  }
  if (id === 'social2') {
    if (inRange(mins, 17 * 60 + 30, 18 * 60 + 30)) return 'Jantando';
    if (inRange(mins, 12 * 60, 21 * 60)) return 'Em turno';
    return 'Folga';
  }

  // 12x36 Day Crew (07:00-19:00)
  const isDay12x36 =
    id === 'pesqD1' ||
    id === 'pesqD2' ||
    id === 'rotD1' ||
    id === 'rotD2' ||
    id === 'tecDia' ||
    id === 'comDia';

  if (isDay12x36) {
    if (handover === 'to-dia') return 'Chegando p/ plantão';
    if (handover === 'to-noite') return 'Passando bastão';
    if (!inRange(mins, 7 * 60, 19 * 60)) return 'Folga';

    if ((id === 'pesqD1' || id === 'tecDia') && inRange(mins, 12 * 60, 13 * 60)) return 'Almoçando';
    if ((id === 'pesqD2' || id === 'comDia') && inRange(mins, 13 * 60, 14 * 60)) return 'Almoçando';
    if (id === 'rotD1' && inRange(mins, 12 * 60 + 30, 13 * 60 + 30)) return 'Almoçando';
    if (id === 'rotD2' && inRange(mins, 13 * 60 + 30, 14 * 60 + 30)) return 'Almoçando';
    return 'Em turno';
  }

  // 12x36 Night Crew (19:00-07:00)
  if (handover === 'to-noite') return 'Chegando p/ plantão';
  if (handover === 'to-dia') return 'Passando bastão';
  if (!inRange(mins, 19 * 60, 7 * 60)) return 'Folga';

  if ((id === 'pesqN1' || id === 'tecNoite') && inRange(mins, 0, 60)) return 'Pausa';
  if ((id === 'pesqN2' || id === 'comNoite') && inRange(mins, 60, 120)) return 'Pausa';
  if (id === 'rotN1' && inRange(mins, 30, 90)) return 'Pausa';
  if (id === 'rotN2' && inRange(mins, 90, 150)) return 'Pausa';
  return 'Em turno';
}

export function isReceptionOpen(simHour: number, simMinute: number): boolean {
  const mins = getMinutesOfDay(simHour, simMinute);
  return mins >= 7 * 60 && mins < 21 * 60;
}

export function getActiveReceptionist(
  simHour: number,
  simMinute: number,
): 'recepcao1' | 'recepcao2' | null {
  const mins = getMinutesOfDay(simHour, simMinute);
  if (!isReceptionOpen(simHour, simMinute)) return null;
  if (mins >= 12 * 60) {
    // Recepcionista 2 covers 12h00-21h00 (if on dinner 17h30-18h30, wakes for urgent queue)
    return 'recepcao2';
  }
  return 'recepcao1';
}

export function getActiveResearcherAgent(
  simHour: number,
  simMinute: number,
): { agentId: AgentId; deskId: 'mesa1a' | 'mesa1b' } {
  const shift = getShiftType(simHour);
  if (shift === 'dia') {
    const s1 = getAgentScheduleStatus('pesqD1', simHour, simMinute);
    if (s1 === 'Em turno') return { agentId: 'pesqD1', deskId: 'mesa1a' };
    return { agentId: 'pesqD2', deskId: 'mesa1b' };
  }
  const sN1 = getAgentScheduleStatus('pesqN1', simHour, simMinute);
  if (sN1 === 'Em turno') return { agentId: 'pesqN1', deskId: 'mesa1a' };
  return { agentId: 'pesqN2', deskId: 'mesa1b' };
}

export function getActiveScriptAgent(
  simHour: number,
  simMinute: number,
): { agentId: AgentId; deskId: 'mesa2a' | 'mesa2b' } {
  const shift = getShiftType(simHour);
  if (shift === 'dia') {
    const s1 = getAgentScheduleStatus('rotD1', simHour, simMinute);
    if (s1 === 'Em turno') return { agentId: 'rotD1', deskId: 'mesa2a' };
    return { agentId: 'rotD2', deskId: 'mesa2b' };
  }
  const sN1 = getAgentScheduleStatus('rotN1', simHour, simMinute);
  if (sN1 === 'Em turno') return { agentId: 'rotN1', deskId: 'mesa2a' };
  return { agentId: 'rotN2', deskId: 'mesa2b' };
}

export function getActiveSocialAgent(
  simHour: number,
  simMinute: number,
): { agentId: 'social1' | 'social2'; deskId: 'mesa3a' | 'mesa3b' } {
  const mins = getMinutesOfDay(simHour, simMinute);
  if (mins >= 7 * 60 && mins < 12 * 60) {
    return { agentId: 'social1', deskId: 'mesa3a' };
  }
  if (mins >= 12 * 60 && mins < 12 * 60 + 30) {
    return { agentId: 'social2', deskId: 'mesa3b' };
  }
  if (mins >= 12 * 60 + 30 && mins < 14 * 60) {
    return { agentId: 'social1', deskId: 'mesa3a' };
  }
  if (mins >= 14 * 60 && mins < 21 * 60) {
    return { agentId: 'social2', deskId: 'mesa3b' };
  }
  if (mins >= 21 * 60 || mins < 2 * 60) {
    return { agentId: 'social2', deskId: 'mesa3b' };
  }
  return { agentId: 'social1', deskId: 'mesa3a' };
}

export function getActiveTechAgent(simHour: number): 'tecDia' | 'tecNoite' {
  return getShiftType(simHour) === 'dia' ? 'tecDia' : 'tecNoite';
}

export function getActiveCommercialAgent(simHour: number): 'comDia' | 'comNoite' {
  return getShiftType(simHour) === 'dia' ? 'comDia' : 'comNoite';
}

export function getDeskOccupants(
  deskId: SpecialistDeskId,
  simHour: number,
  simMinute: number,
): { primary: AgentId; status: AgentScheduleStatus } {
  const shift = getShiftType(simHour);
  switch (deskId) {
    case 'mesa1a': {
      const agent = shift === 'dia' ? 'pesqD1' : 'pesqN1';
      return { primary: agent, status: getAgentScheduleStatus(agent, simHour, simMinute) };
    }
    case 'mesa1b': {
      const agent = shift === 'dia' ? 'pesqD2' : 'pesqN2';
      return { primary: agent, status: getAgentScheduleStatus(agent, simHour, simMinute) };
    }
    case 'mesa2a': {
      const agent = shift === 'dia' ? 'rotD1' : 'rotN1';
      return { primary: agent, status: getAgentScheduleStatus(agent, simHour, simMinute) };
    }
    case 'mesa2b': {
      const agent = shift === 'dia' ? 'rotD2' : 'rotN2';
      return { primary: agent, status: getAgentScheduleStatus(agent, simHour, simMinute) };
    }
    case 'mesa3a':
      return {
        primary: 'social1',
        status: getAgentScheduleStatus('social1', simHour, simMinute),
      };
    case 'mesa3b':
      return {
        primary: 'social2',
        status: getAgentScheduleStatus('social2', simHour, simMinute),
      };
    case 'mesa4': {
      const agent = shift === 'dia' ? 'tecDia' : 'tecNoite';
      return { primary: agent, status: getAgentScheduleStatus(agent, simHour, simMinute) };
    }
    case 'mesa5': {
      const agent = shift === 'dia' ? 'comDia' : 'comNoite';
      return { primary: agent, status: getAgentScheduleStatus(agent, simHour, simMinute) };
    }
  }
}

export const AGENT_DISPLAY_NAMES: Record<AgentId, string> = {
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

export interface DeskAvailabilityInfo {
  primaryAgent: AgentId;
  primaryStatus: AgentScheduleStatus;
  coveringAgent: AgentId | null;
  coveringDesk: DeskInspectId | null;
  availabilityMode: 'ativo' | 'cobertura_turno' | 'pausa_acionamento_direto' | 'fora_turno_fila';
  shortLabel: string;
  detailMessage: string;
}

export function getDeskAvailabilityInfo(
  inspectId: DeskInspectId,
  simHour: number,
  simMinute: number,
): DeskAvailabilityInfo {
  if (inspectId === 'recepcao') {
    const open = isReceptionOpen(simHour, simMinute);
    if (!open) {
      return {
        primaryAgent: 'recepcao2',
        primaryStatus: 'Folga',
        coveringAgent: null,
        coveringDesk: null,
        availabilityMode: 'fora_turno_fila',
        shortLabel: 'Fora do turno (21h–07h) · Fila protegida / Plantão',
        detailMessage:
          'Recepção fora do expediente (21h–07h). Nenhum e-mail é perdido: mensagens ficam na fila e podem ser triadas por acionamento direto (Plantão) ou às 07h00.',
      };
    }

    const mins = getMinutesOfDay(simHour, simMinute);
    const activeRec = getActiveReceptionist(simHour, simMinute) ?? 'recepcao1';
    const rec1Status = getAgentScheduleStatus('recepcao1', simHour, simMinute);
    const rec2Status = getAgentScheduleStatus('recepcao2', simHour, simMinute);

    // 12h00-12h30: recepcao1 on lunch, recepcao2 actively covering
    if (mins >= 12 * 60 && mins < 12 * 60 + 30 && rec1Status === 'Almoçando' && rec2Status === 'Em turno') {
      return {
        primaryAgent: 'recepcao1',
        primaryStatus: rec1Status,
        coveringAgent: 'recepcao2',
        coveringDesk: 'recepcao',
        availabilityMode: 'cobertura_turno',
        shortLabel: 'Recep. 1 em almoço · Recepcionista 2 cobrindo turno',
        detailMessage:
          'Recepcionista 1 em pausa de almoço, mas Recepcionista 2 já assumiu o balcão (12h–21h) executando a triagem sem interrupção.',
      };
    }

    const status = getAgentScheduleStatus(activeRec, simHour, simMinute);
    if (status === 'Almoçando' || status === 'Jantando' || status === 'Pausa') {
      return {
        primaryAgent: activeRec,
        primaryStatus: status,
        coveringAgent: null,
        coveringDesk: null,
        availabilityMode: 'pausa_acionamento_direto',
        shortLabel: `${AGENT_DISPLAY_NAMES[activeRec]} (${status}) · Acionamento direto ativo`,
        detailMessage: `${AGENT_DISPLAY_NAMES[activeRec]} está em pausa alimentar, mas a fila permanece protegida e qualquer e-mail novo ou acionamento direto interrompe a pausa imediatamente.`,
      };
    }

    return {
      primaryAgent: activeRec,
      primaryStatus: status,
      coveringAgent: null,
      coveringDesk: null,
      availabilityMode: 'ativo',
      shortLabel: `Em turno (${AGENT_DISPLAY_NAMES[activeRec]})`,
      detailMessage: `${AGENT_DISPLAY_NAMES[activeRec]} está em turno no balcão analisando e-mails inéditos via @google/genai.`,
    };
  }

  const occupant = getDeskOccupants(inspectId, simHour, simMinute);
  const primaryName = AGENT_DISPLAY_NAMES[occupant.primary];

  if (
    occupant.status === 'Em turno' ||
    occupant.status === 'Passando bastão' ||
    occupant.status === 'Chegando p/ plantão'
  ) {
    return {
      primaryAgent: occupant.primary,
      primaryStatus: occupant.status,
      coveringAgent: null,
      coveringDesk: null,
      availabilityMode: 'ativo',
      shortLabel: `${occupant.status} (${primaryName})`,
      detailMessage: `${primaryName} está disponível na estação executando demandas via @google/genai.`,
    };
  }

  // Check shift partner coverage for Research (M01A/M01B), Script (M02A/M02B), Social (M03A/M03B)
  if (inspectId === 'mesa1a' || inspectId === 'mesa1b') {
    const active = getActiveResearcherAgent(simHour, simMinute);
    const activeStatus = getAgentScheduleStatus(active.agentId, simHour, simMinute);
    if (active.deskId !== inspectId && activeStatus === 'Em turno') {
      const covName = AGENT_DISPLAY_NAMES[active.agentId];
      return {
        primaryAgent: occupant.primary,
        primaryStatus: occupant.status,
        coveringAgent: active.agentId,
        coveringDesk: active.deskId,
        availabilityMode: 'cobertura_turno',
        shortLabel: `${occupant.status} (${primaryName}) · Cobertura: ${covName}`,
        detailMessage: `${primaryName} está em ${occupant.status.toLowerCase()}, com cobertura ativa de ${covName} (${active.deskId.toUpperCase()}) sem perda de pautas.`,
      };
    }
  }

  if (inspectId === 'mesa2a' || inspectId === 'mesa2b') {
    const active = getActiveScriptAgent(simHour, simMinute);
    const activeStatus = getAgentScheduleStatus(active.agentId, simHour, simMinute);
    if (active.deskId !== inspectId && activeStatus === 'Em turno') {
      const covName = AGENT_DISPLAY_NAMES[active.agentId];
      return {
        primaryAgent: occupant.primary,
        primaryStatus: occupant.status,
        coveringAgent: active.agentId,
        coveringDesk: active.deskId,
        availabilityMode: 'cobertura_turno',
        shortLabel: `${occupant.status} (${primaryName}) · Cobertura: ${covName}`,
        detailMessage: `${primaryName} está em ${occupant.status.toLowerCase()}, com cobertura ativa de ${covName} (${active.deskId.toUpperCase()}) sem perda de roteiros.`,
      };
    }
  }

  if (inspectId === 'mesa3a' || inspectId === 'mesa3b') {
    const partner: AgentId = inspectId === 'mesa3a' ? 'social2' : 'social1';
    const partnerDesk: DeskInspectId = inspectId === 'mesa3a' ? 'mesa3b' : 'mesa3a';
    const partnerStatus = getAgentScheduleStatus(partner, simHour, simMinute);
    if (partnerStatus === 'Em turno') {
      const covName = AGENT_DISPLAY_NAMES[partner];
      return {
        primaryAgent: occupant.primary,
        primaryStatus: occupant.status,
        coveringAgent: partner,
        coveringDesk: partnerDesk,
        availabilityMode: 'cobertura_turno',
        shortLabel: `${occupant.status} (${primaryName}) · Cobertura: ${covName}`,
        detailMessage: `${primaryName} está em ${occupant.status.toLowerCase()}/folga, com ${covName} (${partnerDesk.toUpperCase()}) cobrindo o Instagram @affonsotech sem interrupção.`,
      };
    }
  }

  if (occupant.status === 'Folga') {
    return {
      primaryAgent: occupant.primary,
      primaryStatus: occupant.status,
      coveringAgent: null,
      coveringDesk: null,
      availabilityMode: 'fora_turno_fila',
      shortLabel: `Fora do turno (${primaryName}) · Fila protegida / Plantão`,
      detailMessage: `${primaryName} está fora do turno (21h–07h). Mensagens recebidas permanecem na fila sem perda e podem ser executadas imediatamente via acionamento direto.`,
    };
  }

  return {
    primaryAgent: occupant.primary,
    primaryStatus: occupant.status,
    coveringAgent: null,
    coveringDesk: null,
    availabilityMode: 'pausa_acionamento_direto',
    shortLabel: `${occupant.status} (${primaryName}) · Acionamento direto ativo`,
    detailMessage: `${primaryName} está em ${occupant.status.toLowerCase()}, mas demandas recebidas não se perdem: o agente interrompe a pausa ao ser acionado diretamente ou pela esteira.`,
  };
}

