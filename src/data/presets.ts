import type { TechPreset, TopicPreset } from '../types/studio';

export const TOPIC_PRESETS: TopicPreset[] = [
  {
    id: 'cve-winrar',
    label: 'Falha crítica no WinRAR / 7-Zip',
    format: 'ciberseguranca',
    topic:
      'Falha crítica de segurança (CVE) no WinRAR / 7-Zip permitindo execução de código malicioso ao abrir arquivos ZIP ou RAR baixados por e-mail ou WhatsApp.',
  },
  {
    id: 'golpe-pix-falso',
    label: 'Golpe acesso remoto AnyDesk',
    format: 'ciberseguranca',
    topic:
      'Golpistas fingindo ser suporte de banco pedindo para instalar AnyDesk ou TeamViewer no celular ou PC da empresa.',
  },
  {
    id: 'ssd-superaquecendo',
    label: 'SSD NVMe lento por calor',
    format: 'hardware',
    topic:
      'Notebook ou PC travando e ficando lento durante transferências pesadas porque o SSD NVMe está sem dissipador térmico e passando de 75°C (thermal throttling).',
  },
  {
    id: 'impressora-ecotank',
    label: 'Impressora tanque falhando tinta',
    format: 'hardware',
    topic:
      'Impressora tanque de tinta (Ecotank/MegaTank) imprimindo com falhas ou linhas brancas após semanas parada — quando usar limpeza de cabeçote sem gastar tinta à toa.',
  },
];

export const TECH_SUPPORT_PRESETS: TechPreset[] = [
  {
    id: 'epson-l3250',
    label: 'Epson L3250 puxando folhas e falhando',
    symptoms:
      'Impressora Epson L3250 puxando várias folhas juntas na bandeja e falhando tinta preta nas impressões mesmo com o tanque cheio.',
  },
  {
    id: 'notebook-desligando',
    label: 'Notebook esquentando e desligando',
    symptoms:
      'Notebook Dell Inspiron fazendo barulho alto no cooler, esquentando muito perto do teclado e desligando sozinho depois de 20 minutos ligado.',
  },
  {
    id: 'pc-sem-video',
    label: 'PC liga mas não dá vídeo',
    symptoms:
      'PC desktop liga as ventoinhas e LEDs da placa-mãe, mas o monitor fica sem sinal e o teclado não acende o NumLock.',
  },
  {
    id: 'canon-almofada',
    label: 'Canon G3110 erro almofada / código 5B00',
    symptoms:
      'Impressora Canon MegaTank G3110 piscando as luzes alternadamente com erro de absorvedor de tinta cheio (código 5B00) e travada para imprimir.',
  },
];
