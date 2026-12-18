
(function (global) {
  'use strict';

  var ETAPAS = [
    {
      id: 'novo',
      nome: 'Novo lead',
      descricao: 'Chegou pelo formulário ou pelo WhatsApp e ainda não recebeu contato.',
      cor: '#4f86a0',
      slaFollowup: 1,
      requisitos: []
    },
    {
      id: 'contato',
      nome: 'Contato realizado',
      descricao: 'A equipe já chamou. Aguardando resposta.',
      cor: '#2b7f86',
      slaFollowup: 2,
      requisitos: []
    },
    {
      id: 'qualificado',
      nome: 'Lead qualificado',
      descricao: 'Respondeu, tem perfil e demonstrou interesse real.',
      cor: '#1f5443',
      slaFollowup: 3,
      requisitos: []
    },
    {
      id: 'avaliacao',
      nome: 'Avaliação / orçamento',
      descricao: 'Avaliação fisioterapêutica agendada ou orçamento entregue.',
      cor: '#b0882f',
      slaFollowup: 3,
      requisitos: [
        { campo: 'dataAgendamento', label: 'Data da avaliação', tipo: 'date', obrigatorio: true }
      ]
    },
    {
      id: 'proposta',
      nome: 'Proposta enviada / em decisão',
      descricao: 'Recebeu o plano de tratamento e o valor. Está decidindo.',
      cor: '#b86a2e',
      slaFollowup: 2,
      requisitos: [
        { campo: 'dataProposta', label: 'Data da proposta', tipo: 'date', obrigatorio: true },
        { campo: 'valorProposta', label: 'Valor proposto (R$)', tipo: 'number', obrigatorio: true }
      ]
    },
    {
      id: 'fechado',
      nome: 'Fechado',
      descricao: 'Pacote fechado. A partir daqui é acompanhamento do tratamento.',
      cor: '#3a9160',
      slaFollowup: 30,
      requisitos: [
        { campo: 'produtoVendido', label: 'Tratamento contratado', tipo: 'select', obrigatorio: true, opcoesDe: 'produtos' },
        { campo: 'valorFechado', label: 'Valor fechado (R$)', tipo: 'number', obrigatorio: true },
        { campo: 'dataFechamento', label: 'Data do fechamento', tipo: 'date', obrigatorio: true }
      ]
    }
  ];

  var STATUS = [
    { id: 'ativo', nome: 'Ativo', cor: '#1f5443' },
    { id: 'sem_resposta', nome: 'Sem resposta', cor: '#b0882f' },
    { id: 'perdido', nome: 'Perdido', cor: '#9b4a3a' },
    { id: 'cliente', nome: 'Cliente', cor: '#3a9160' }
  ];

  var PRIORIDADES = [
    { id: 'alta', nome: 'Alta', cor: '#c0452a' },
    { id: 'media', nome: 'Média', cor: '#b0882f' },
    { id: 'baixa', nome: 'Baixa', cor: '#3f7d68' }
  ];

  var ORIGENS = [
    'Tráfego pago · Meta',
    'Instagram orgânico',
    'Indicação',
    'Indicação médica',
    'Google',
    'WhatsApp direto'
  ];

  var CAMPANHAS = [
    'DOR-LOMBAR-CONVERSAO',
    'PILATES-TRAFEGO-FRIO',
    'REMARKETING-30D',
    'POS-CIRURGICO',
    '—'
  ];

  var PRODUTOS = [
    'Reabilitação Ortopédica · 10 sessões',
    'Pilates Clínico · Plano Mensal',
    'RPG · Reeducação Postural Global',
    'Fisioterapia Esportiva',
    'Tratamento de Dor Lombar',
    'Reabilitação Pós-Cirúrgica',
    'Fisioterapia Pélvica',
    'Liberação Miofascial e Dry Needling'
  ];

  var PAGINAS = [
    'LP Dor nas Costas',
    'LP Pilates Clínico',
    'Bio link',
    'Contato direto'
  ];

  var TIPOS_FOLLOWUP = [
    { id: 'mensagem', nome: 'Mensagem personalizada' },
    { id: 'audio', nome: 'Áudio personalizado' },
    { id: 'video', nome: 'Vídeo de exercícios' },
    { id: 'ligacao', nome: 'Ligação' },
    { id: 'presencial', nome: 'Convite presencial' }
  ];

  var SUGESTOES_MENSAGEM = {
    novo: 'Cumprimente pelo nome, cite o tratamento que a pessoa buscou e pergunte onde é a dor e há quanto tempo ela incomoda.',
    contato: 'Ainda sem resposta. Mande um áudio curto, chamando pelo nome, retomando a queixa que a pessoa deixou na página.',
    qualificado: 'Explique como funciona a avaliação fisioterapêutica e ofereça dois horários concretos.',
    avaliacao: 'Confirme a avaliação, reforce o endereço e peça para trazer exames, laudos e roupa confortável.',
    proposta: 'Retome a dor e a limitação que a pessoa citou, não o preço. Pergunte o que ficou em aberto para decidir.',
    fechado: 'Pergunte como está a evolução depois das primeiras sessões antes de oferecer qualquer coisa.'
  };

  var CAMPOS_TRAVAVEIS = [
    { campo: 'dataAgendamento', label: 'Data da avaliação',   tipo: 'date' },
    { campo: 'dataProposta',    label: 'Data da proposta',    tipo: 'date' },
    { campo: 'valorProposta',   label: 'Valor proposto (R$)', tipo: 'number' },
    { campo: 'dataFechamento',  label: 'Data do fechamento',  tipo: 'date' },
    { campo: 'valorFechado',    label: 'Valor fechado (R$)',  tipo: 'number' },
    { campo: 'produtoVendido',  label: 'Tratamento contratado', tipo: 'select', opcoesDe: 'produtos' }
  ];

  var CONFIG = {
    clinica: 'Clínica Movimento',
    unidade: 'Unidade Centro',
    waNumber: '5500900000000',
    etapas: ETAPAS,
    status: STATUS,
    prioridades: PRIORIDADES,
    origens: ORIGENS,
    campanhas: CAMPANHAS,
    produtos: PRODUTOS,
    paginas: PAGINAS,
    tiposFollowup: TIPOS_FOLLOWUP,
    sugestoesMensagem: SUGESTOES_MENSAGEM,
    camposTravaveis: CAMPOS_TRAVAVEIS,

    camposComHora: ['dataAgendamento'],
    
    diasReativacao: 45,
    
    telaInicial: 'painel'
  };

  global.CRM_CONFIG = CONFIG;

})(typeof window !== 'undefined' ? window : globalThis);
