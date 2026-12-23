// App de Inspeção — Meu Elevador
// Registra na hora, organiza depois. Funciona sem internet e envia quando houver sinal.

import { SEED_CHECKLIST, PARTES_ELEVADOR } from './seed.js';
import * as db from './db.js';
import * as api from './api.js';
import * as cam from './camera.js';

const VERSAO_APP = '1.2.0';
const MAX_FOTOS = 8;

const NOMES_PARTES = {
  '01': 'Porta de Pavimento', '02': 'Cabine', '03': 'Poço', '04': 'Freio de Segurança',
  '05': 'Quadro de Força', '06': 'Quadro de Comando', '07': 'Máquina de Tração', '08': 'Limitador',
  '09': 'Casa de Máquinas', '10': 'Cabine sem energia', '11': 'Porta da Cabine', '12': 'Topo da Cabine',
  '13': 'Caixa de Corrida', '14': 'Opcionais',
};
// Parte do elevador usada no laudo, para anotações livres (fora do checklist).
const PARTE_LAUDO_PADRAO = {
  '01': 'Porta de Pavimento', '02': 'Cabine', '03': 'Poço', '04': 'Freio de Segurança',
  '05': 'Quadro de Força', '06': 'Quadro de Comando', '07': 'Máquina de Tração', '08': 'Freio de Segurança',
  '09': 'Casa de Máquinas', '10': 'Cabine', '11': 'Cabine', '12': 'Cabine', '13': 'Caixa de Corrida', '14': 'Casa de Máquinas',
};
const DEMO = {
  inspecoes: [{ id: 'demo', idCliente: 'demo', nome: 'Edifício Exemplo', data: '', inspetor: '' }],
  elevadores: [
    { id: 'demo-social', idCliente: 'demo', nome: 'Elevador Social', tipo: 'Tração com Casa de Máquinas' },
    { id: 'demo-servico', idCliente: 'demo', nome: 'Elevador Serviço', tipo: 'Tração com Casa de Máquinas' },
  ],
};
const TIPOS_PADRAO = ['Tração com Casa de Máquinas', 'Tração MRLS', 'Hidráulico', 'Plataforma Fuso / Hidráulico'];
const ROTULO_TIPO = {
  'Tração com Casa de Máquinas': 'Com casa de máquinas', 'Tração MRLS': 'Sem casa de máquinas (MRL)',
  'Hidráulico': 'Hidráulico', 'Plataforma Fuso / Hidráulico': 'Plataforma de acessibilidade',
};
const rotuloTipo = (t) => ROTULO_TIPO[t] || t || 'Com casa de máquinas';
const SERVICOS_PADRAO = [{ id: '4', nome: 'Auditoria Técnica' }, { id: '3', nome: 'Reinspeção' }, { id: '5', nome: 'Recebimento' }, { id: '2', nome: 'Modernização' }, { id: '1', nome: 'Cabos de Tração' }];
const ESTADOS = [['irr', 'Irregular', '#B3261E'], ['conf', 'Conforme', '#1E7A3C'], ['duv', 'Dúvida', '#6B4FA0']];
const CLASSES = [['Manutenção', 'Manutenção', '#B3261E'], ['Modernização', 'Modernização', '#1F5FA8']];
const SITUACOES = {
  pend: { rot: 'Pendente', cor: '#5F6670', fundo: '#EEF0F2', bola: '', sinal: '' },
  ok: { rot: 'OK', cor: '#1E7A3C', fundo: '#E3F2E8', bola: '#1E7A3C', sinal: '✓' },
  anot: { rot: 'Anotado', cor: '#1F5FA8', fundo: '#E4EDF8', bola: '#1F5FA8', sinal: '✓' },
  irr: { rot: 'Irregular', cor: '#B3261E', fundo: '#FBE6E4', bola: '#B3261E', sinal: '✕' },
  duv: { rot: 'Dúvida', cor: '#6B4FA0', fundo: '#EEE8F6', bola: '#6B4FA0', sinal: '?' },
  na: { rot: 'Não se aplica', cor: '#5F6670', fundo: '#EEF0F2', bola: '#8A9099', sinal: '–' },
  conf: { rot: 'Conforme', cor: '#1E7A3C', fundo: '#E3F2E8', bola: '#1E7A3C', sinal: '✓' },
};

// ---------- Ícones ----------
const I = {
  camera: (t = 24) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h3l2-3h8l2 3h3v12H3z"/><circle cx="12" cy="13" r="4"/></svg>`,
  lista: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6h12M9 12h12M9 18h12"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/></svg>`,
  caixa: (t = 24) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/></svg>`,
  baixo: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`,
  esq: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>`,
  x: (t = 20) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  mais: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
  engrenagem: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
  nuvem: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z"/></svg>`,
  galeria: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-8 8"/></svg>`,
  predio: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-4h6v4M8 8h1M12 8h1M16 8h1M8 12h1M12 12h1M16 12h1"/></svg>`,
  dir: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`,
  lupa: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>`,
  lanterna: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2h8l-1 6H9z"/><path d="M9 8h6v12a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z"/><path d="M12 13v3"/></svg>`,
  elevador: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 3v18M8 10l-1.5-2L5 10M8 14l-1.5 2L5 14" transform="translate(1 0)"/><path d="M16 10l1.5-2 1.5 2" transform="translate(-1 0)"/><path d="M16 14l1.5 2 1.5-2" transform="translate(-1 0)"/></svg>`,
  menu: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`,
  pin: (t = 22) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>`,
  lapis: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>`,
  alvo: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`,
};

// ---------- Menu de navegação ----------
const botaoMenu = (claro = false) => `<button class="icone-btn ${claro ? 'claro' : ''}" data-a="abrir-menu" aria-label="Abrir menu" aria-haspopup="dialog">${I.menu}</button>`;
function menuHtml() {
  const insp = S.inspecoes.find((i) => i.id === (S.sel.inspecao || S.escolhaInsp));
  const elev = S.elevadores.find((e) => e.id === S.sel.elevador);
  const naInsp = insp && S.sel.inspecao === insp.id;
  const n = aOrganizar().length;
  const t = S.tela;
  const linha = (acao, icone, titulo, sub, ativo, id = '') => `<button class="menu-item ${ativo ? 'ativo' : ''}" data-a="${acao}"${id ? ` data-id="${esc(id)}"` : ''}>
      <span class="menu-ic">${icone}</span><span class="menu-txt"><b>${esc(titulo)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span></button>`;
  return `<div class="folha-fundo" data-a="fechar-menu"></div>
  <nav class="menu" role="dialog" aria-modal="true" aria-label="Menu">
    <div class="menu-topo"><div><div class="sobre" style="color:#9AA3AD">Meu Elevador</div><div style="font-size:18px;font-weight:800">Inspeção</div></div>
      <button class="icone-btn" data-a="fechar-menu" aria-label="Fechar menu">${I.x()}</button></div>
    <div class="menu-lista">
      ${linha('menu-ir', I.predio, 'Edifícios', 'Lista por ano e busca', t === 'inicio', 'inicio')}
      ${insp ? linha('menu-ir', I.elevador, 'Elevadores', insp.nome, t === 'elevadores', 'elevadores') : ''}
      ${naInsp && elev ? linha('menu-ir', I.lista, 'Checklist', elev.nome, t === 'roteiro' || t === 'item', 'roteiro') : ''}
      ${naInsp && elev ? linha('menu-ir', I.caixa(22), 'A organizar', n ? plural(n, 'registro esperando', 'registros esperando') : 'Nada esperando', t === 'inbox' || t === 'organizar', 'inbox') : ''}
      ${insp ? `<div class="menu-sep"></div>${linha('editar-edificio', I.lapis, 'Editar edifício', insp.nome, false, insp.id)}` : ''}
      ${insp && insp.endereco ? `<a class="menu-item" href="${esc(urlMapa(insp.endereco))}" target="_blank" rel="noopener"><span class="menu-ic">${I.pin()}</span><span class="menu-txt"><b>Ver no mapa</b><span>${esc(rotuloEndereco(insp.endereco))}</span></span></a>` : ''}
      <div class="menu-sep"></div>
      ${linha('menu-ir', I.engrenagem, 'Configurações', 'Envio, câmera, tamanho das fotos', t === 'config', 'config')}
    </div>
    <div class="menu-pe"><span data-selo>${seloHtml()}</span><span class="ajuda">Versão ${VERSAO_APP}</span></div>
  </nav>`;
}
const urlMapa = (end) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(end)}`;
const ehCoordenada = (end) => /^\s*-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+\s*$/.test(String(end || ''));
const rotuloEndereco = (end) => (ehCoordenada(end) ? `Localização marcada (${String(end).split(',').map((x) => Number(x).toFixed(5)).join(', ')})` : String(end || ''));

// ---------- Estado ----------
const S = {
  tela: 'carregando',
  cfg: { url: '', chave: '', camModo: 'app' },
  checklist: SEED_CHECKLIST,
  inspecoes: [],
  elevadores: [],
  baixadoEm: 0,
  sel: { inspecao: '', elevador: '' },
  escolhaInsp: '',
  anot: [],
  fotos: new Map(),
  remotas: [],
  exclusoes: new Set(),
  elevLocais: [],
  itemId: '',
  aberta: '',
  ultimaParte: '',
  editId: '',
  cam: { de: 'roteiro', link: null, daNota: false, nativa: false, pronta: false, erro: '', res: null, lanterna: false },
  org: null,
  selecionando: false,
  marcados: new Set(),
  sync: { rodando: false, erro: '', ultima: 0 },
  tiposElevador: TIPOS_PADRAO,
  tiposServico: SERVICOS_PADRAO,
  miniEdif: {},
  inspLocais: [],
  busca: '',
  anosAbertos: null,
  formElev: null,
  novoEdif: null,
  trocaElev: false,
  capturaEdificio: false,
};
const miniaturas = new Map();
const timersTexto = new Map();
let raiz;
let telaDesenhada = '';

// ---------- Utilidades ----------
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const limpar = (s) => String(s || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
const dois = (n) => String(n).padStart(2, '0');
// 8 caracteres hexadecimais, como os do AppSheet. Começa sempre com letra para a planilha
// não confundir com número (ex.: "1234e567").
function novoId() {
  const b = new Uint8Array(4);
  crypto.getRandomValues(b);
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return 'abcdef'[b[0] % 6] + hex.slice(1);
}
function agoraBR(d = new Date()) {
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
}
const horaMin = (ms) => { const d = new Date(ms); return `${dois(d.getHours())}:${dois(d.getMinutes())}`; };
const hhmmss = () => { const d = new Date(); return `${dois(d.getHours())}${dois(d.getMinutes())}${dois(d.getSeconds())}`; };
function dataParaOrdem(s) {
  const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? Number(m[3] + m[2] + m[1]) : 0;
}
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Pergunta dentro do app (no lugar do confirm do navegador, que alguns celulares bloqueiam).
function perguntar(msg, sim = 'Sim', nao = 'Cancelar', perigo = false) {
  return new Promise((ok) => {
    const d = document.getElementById('dialogo');
    d.innerHTML = `<div class="dlg-fundo" data-r="0"></div><div class="dlg-caixa" role="alertdialog" aria-modal="true" aria-label="${esc(msg)}"><p>${esc(msg)}</p>
      <div class="grade2"><button class="btn btn-leve" data-r="0">${esc(nao)}</button><button class="btn ${perigo ? 'btn-perigo-cheio' : 'btn-escuro'}" data-r="1">${esc(sim)}</button></div></div>`;
    d.classList.remove('oculto');
    const fim = (v) => { d.classList.add('oculto'); d.innerHTML = ''; d.onclick = null; ok(v); };
    d.onclick = (ev) => { const b = ev.target.closest('[data-r]'); if (b) fim(b.dataset.r === '1'); };
    const b1 = d.querySelector('[data-r="1"]');
    if (b1) b1.focus();
  });
}

let timerAviso;
function aviso(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('oculto');
  posicionarAviso();
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => t.classList.add('oculto'), 2600);
}
// O aviso fica embaixo, logo acima da barra de botões da tela, para não tampar o título nem a navegação.
function posicionarAviso() {
  const t = document.getElementById('toast');
  if (!raiz || !t) return;
  const alt = window.innerHeight;
  let topoBarra = alt;
  raiz.querySelectorAll('.rodape, .prox-barra, .nav, .cam-base').forEach((b) => {
    const r = b.getBoundingClientRect();
    if (r.height && r.top > alt * 0.45) topoBarra = Math.min(topoBarra, r.top);
  });
  t.style.bottom = topoBarra < alt ? `${Math.round(alt - topoBarra + 10)}px` : '';
}

// ---------- Checklist derivado ----------
let cacheItens = { chave: '' };
const cachePorTipo = new Map();
function tipoAtual() {
  const e = S.elevadores.find((x) => x.id === S.sel.elevador);
  return (e && e.tipo) || 'Tração com Casa de Máquinas';
}
// O tipo tem checklist próprio na planilha? Se não tiver, o app usa o de casa de máquinas.
const temChecklistProprio = (tipo) => S.checklist.some((i) => (i.tipo || '') === tipo);
function itensAtuais() { return itensPorTipo(tipoAtual()); }
function itensPorTipo(tipo) {
  const chave = tipo + '|' + S.checklist.length + '|' + (S.checklist[0] ? S.checklist[0].id : '');
  if (cacheItens.chave === '' ) cachePorTipo.clear();
  cacheItens.chave = 'ok';
  const guardado = cachePorTipo.get(tipo);
  if (guardado && guardado.chave === chave) return guardado;
  let lista = S.checklist.filter((i) => (i.tipo || '') === tipo);
  if (!lista.length) lista = S.checklist.filter((i) => (i.tipo || '') === 'Tração com Casa de Máquinas');
  if (!lista.length) lista = S.checklist;
  const itens = lista.map((i, k) => {
    const num = String(i.parteInspecao || '').slice(0, 2);
    return { ...i, num, curto: limpar(i.nome), ordem: k };
  }).sort((a, b) => (a.num === b.num ? a.ordem - b.ordem : a.num < b.num ? -1 : 1));
  const nums = [...new Set(itens.map((i) => i.num))];
  const partes = nums.map((num) => {
    const raw = (itens.find((i) => i.num === num) || {}).parteInspecao || '';
    return { num, nome: NOMES_PARTES[num] || limpar(raw.replace(/^\d+\.\s*/, '')) };
  });
  const pronto = { chave, partes, itens, porId: new Map(itens.map((i) => [i.id, i])) };
  cachePorTipo.set(tipo, pronto);
  return pronto;
}
const nomeParte = (num) => { const p = itensAtuais().partes.find((x) => x.num === num); return p ? `${num} · ${p.nome}` : ''; };

// ---------- Anotações do contexto ----------
function anotContexto(insp = S.sel.inspecao, elev = S.sel.elevador) {
  return S.anot.filter((a) => a.inspecaoId === insp && a.elevadorId === elev && !a.rascunho);
}
function remotasContexto(insp = S.sel.inspecao, elev = S.sel.elevador) {
  const locais = new Set(S.anot.map((a) => a.id));
  return S.remotas.filter((r) => r.inspecaoId === insp && r.elevadorId === elev && !locais.has(r.id) && !S.exclusoes.has(r.id));
}
function aOrganizar() { return anotContexto().filter((a) => !a.itemId && !a.livre).sort((a, b) => a.criadoEm - b.criadoEm); }

function situacaoLocal(a) {
  if (a.ok === 'na') return 'na';
  if (a.ok === 'ok' && !a.fotos.length) return 'ok';
  if (a.estado === 'irr') return 'irr';
  if (a.estado === 'duv') return 'duv';
  return 'anot';
}
function situacaoRemota(r) {
  const s = r.status || '';
  if (s.includes('❌')) return 'irr';
  if (s.includes('❓')) return 'duv';
  if (s.includes('📁')) return /^n[ãa]o se aplica/i.test(r.texto || '') ? 'na' : 'ok';
  return 'anot';
}
const PRIORIDADE = ['irr', 'duv', 'anot', 'ok', 'na'];
function marcas(insp, elev) {
  const m = {};
  const pior = (id, k) => { if (!m[id] || PRIORIDADE.indexOf(k) < PRIORIDADE.indexOf(m[id])) m[id] = k; };
  for (const a of anotContexto(insp, elev)) if (a.itemId) pior(a.itemId, situacaoLocal(a));
  for (const r of remotasContexto(insp, elev)) if (r.itemId) pior(r.itemId, situacaoRemota(r));
  return m;
}
function progressoElevador(insp, e) {
  const { itens } = itensPorTipo(e.tipo || 'Tração com Casa de Máquinas');
  const m = marcas(insp, e.id);
  return { feitos: itens.filter((i) => m[i.id]).length, total: itens.length };
}
function proximoPendente(m, deId) {
  const itens = itensAtuais().itens;
  const ini = deId ? itens.findIndex((i) => i.id === deId) : -1;
  for (let k = 1; k <= itens.length; k++) {
    const it = itens[(ini + k + itens.length) % itens.length];
    if (!m[it.id]) return it;
  }
  return null;
}

function statusPlanilha(a) {
  if (!a.itemId && !a.livre) return '📂';
  const s = [];
  if (a.destaque) s.push('⭐');
  if (a.estado === 'irr') s.push('❌');
  if (a.estado === 'conf') s.push('✔️');
  if (a.estado === 'duv') s.push('❓');
  if (a.ok) s.push('📁');
  return s.join(' , ');
}

// ---------- Persistência ----------
async function salvarAnot(a, sujar = true) {
  if (sujar) { a.sujo = true; a.alteradoEm = Date.now(); }
  if (!S.anot.includes(a)) S.anot.push(a);
  if (a.rascunho && !a.fotos.length) return; // rascunho vazio não vai para o disco
  await db.gravar('anotacoes', a);
  agendarSync();
}
async function excluirAnot(a) {
  for (const id of a.fotos) await removerFotoDados(id);
  S.anot = S.anot.filter((x) => x !== a);
  await db.apagar('anotacoes', a.id);
  if (a.enviada) { S.exclusoes.add(a.id); await db.kvGravar('exclusoes', [...S.exclusoes]); agendarSync(); }
}
async function removerFotoDados(id) {
  await db.apagarFoto(id);
  S.fotos.delete(id);
  const u = miniaturas.get(id);
  if (u) { URL.revokeObjectURL(u); miniaturas.delete(id); }
}
function novaAnotacao(link) {
  const it = link ? itensAtuais().porId.get(link) : null;
  const a = {
    id: novoId(), inspecaoId: S.sel.inspecao, elevadorId: S.sel.elevador,
    criadoEm: Date.now(), dataHora: agoraBR(), alteradoEm: Date.now(),
    fotos: [], seqFoto: 0, texto: '', estado: '', destaque: false, classe: '', ok: null,
    itemId: link || null, livre: false, parteNum: it ? it.num : '', parteLaudo: it ? it.parteElevador : '',
    rascunho: true, sujo: true, enviada: false,
  };
  S.anot.push(a);
  return a;
}
const anotPorId = (id) => S.anot.find((a) => a.id === id);

// Tamanho da foto gravada (lado maior, em pixels). "appsheet" = o mesmo tamanho que o AppSheet grava (800×1066).
const FORMATO_CONFIG = 3; // igual ao FORMATO_CONFIG do servidor
const TAMANHOS_FOTO = { appsheet: 1066, grande: 2048, original: 0 };
const ladoFoto = () => { const t = TAMANHOS_FOTO[S.cfg.fotoTamanho || 'appsheet']; return t === undefined ? 1066 : t; };
async function prepararFoto(blob) {
  const lado = ladoFoto();
  if (!lado) return garantirJpeg(blob);
  let bmp;
  try { bmp = await createImageBitmap(blob); } catch (e) { return garantirJpeg(blob); }
  const w0 = bmp.width;
  const h0 = bmp.height;
  const escala = Math.min(1, lado / Math.max(w0, h0));
  const tipo = (blob.type || '').toLowerCase();
  if (escala === 1 && (tipo === 'image/jpeg' || tipo === 'image/jpg')) { bmp.close && bmp.close(); return blob; }
  const w = Math.max(1, Math.round(w0 * escala));
  const h = Math.max(1, Math.round(h0 * escala));
  let fonte = bmp;
  try {
    const r = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
    if (r.width === w && r.height === h) { fonte = r; bmp.close && bmp.close(); } else r.close && r.close();
  } catch (e) { /* redimensiona no canvas */ }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fonte, 0, 0, w, h);
  fonte.close && fonte.close();
  const out = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
  c.width = c.height = 0;
  return out || blob;
}
function tamanhoGravado(w, h) {
  const lado = ladoFoto();
  const s = lado ? Math.min(1, lado / Math.max(w, h)) : 1;
  return `${Math.round(w * s)}×${Math.round(h * s)}`;
}

async function garantirJpeg(blob) {
  const tipo = (blob.type || '').toLowerCase();
  if (tipo === 'image/jpeg' || tipo === 'image/jpg') return blob; // original, sem mexer
  try {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    bmp.close && bmp.close();
    const out = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.95));
    c.width = c.height = 0;
    return out || blob;
  } catch (e) { return blob; }
}

async function adicionarFoto(a, blob, dims) {
  if (a.fotos.length >= MAX_FOTOS) { aviso(`Limite de ${MAX_FOTOS} fotos por registro.`); return false; }
  blob = await prepararFoto(blob);
  const d = await cam.dimensoes(blob);
  const thumb = await cam.miniatura(blob).catch(() => null);
  a.seqFoto = (a.seqFoto || 0) + 1;
  const ext = 'jpg';
  const meta = {
    id: `${a.id}-${a.seqFoto}-${novoId()}`, anotId: a.id,
    nome: `${a.id}.Foto ${a.seqFoto}.${hhmmss()}.${ext}`,
    w: d.w, h: d.h, tamanho: blob.size, enviada: false, path: '', criadoEm: Date.now(),
  };
  await db.gravarFoto(meta, blob, thumb);
  S.fotos.set(meta.id, meta);
  if (thumb) miniaturas.set(meta.id, URL.createObjectURL(thumb));
  a.fotos.push(meta.id);
  await salvarAnot(a);
  return true;
}

// ---------- Miniaturas ----------
function img(id) {
  const u = miniaturas.get(id);
  return `<img data-thumb="${esc(id)}" alt="" ${u ? `src="${u}"` : ''}>`;
}
async function carregarMiniaturas() {
  const faltam = [...raiz.querySelectorAll('img[data-thumb]:not([src])')];
  for (const el of faltam) {
    const id = el.dataset.thumb;
    if (!miniaturas.has(id)) {
      const t = await db.ler('thumbs', id);
      if (t && t.blob) miniaturas.set(id, URL.createObjectURL(t.blob));
    }
    if (miniaturas.has(id)) document.querySelectorAll(`img[data-thumb="${CSS.escape(id)}"]`).forEach((e) => { e.src = miniaturas.get(id); });
  }
}

// ---------- Sincronização ----------
let syncDeNovo = false;
let timerSync;
const inspDemo = (id) => id === 'demo' || S.inspLocais.some((i) => i.id === id && i.demo);
const ehDemo = (a) => !a || inspDemo(a.inspecaoId);
function fotosParaEnviar() {
  const demo = new Set(S.anot.filter(ehDemo).map((a) => a.id));
  return [...S.fotos.values()].filter((f) => !f.enviada && !demo.has(f.anotId) && !(f.destino === 'edificio' && !f.inspecaoId));
}
const inspsParaEnviar = () => S.inspLocais.filter((i) => !i.enviado && !i.demo);
function anotsParaEnviar() { return S.anot.filter((a) => !a.rascunho && a.sujo && !ehDemo(a)); }
function pendencias() {
  const fotos = fotosParaEnviar().length;
  const anots = anotsParaEnviar().length;
  const elevs = S.elevLocais.filter((e) => !e.enviado && !String(e.idCliente || '').startsWith('demo')).length;
  return { fotos, anots, total: fotos + anots + elevs + inspsParaEnviar().length + S.exclusoes.size };
}
function agendarSync(ms = 1500) {
  clearTimeout(timerSync);
  timerSync = setTimeout(sincronizar, ms);
}
function payloadAnot(a) {
  const it = a.itemId ? itensAtuais().porId.get(a.itemId) || S.checklist.find((i) => i.id === a.itemId) : null;
  const el = S.elevadores.find((e) => e.id === a.elevadorId);
  return {
    id: a.id, inspecaoId: a.inspecaoId, elevadorId: a.elevadorId, nomeElevador: el ? el.nome : '',
    parte: it ? it.parteElevador : (a.livre ? a.parteLaudo : ''),
    status: statusPlanilha(a), dataHora: a.dataHora, texto: a.texto || '',
    fotos: a.fotos.map((id) => (S.fotos.get(id) || {}).path || '').filter(Boolean),
    tarefa: it ? it.nome : '', classificacao: a.classe || '', itemId: a.itemId || '',
  };
}
async function sincronizar() {
  if (!api.configurado()) { desenharSelo(); return; }
  if (S.sync.rodando) { syncDeNovo = true; return; }
  if (!navigator.onLine) { desenharSelo(); return; }
  S.sync.rodando = true;
  S.sync.erro = '';
  desenharSelo();
  try {
    // Fotos dos edifícios novos primeiro: o caminho vai na linha da inspeção.
    for (const f of fotosParaEnviar().filter((x) => x.destino === 'edificio')) {
      const b = await db.ler('blobs', f.id);
      if (!b || !b.blob) continue;
      const base64 = await api.blobParaBase64(b.blob);
      const r = await api.chamar('foto', { destino: 'edificio', nome: f.nome, mime: b.blob.type || 'image/jpeg', base64 }, 240000);
      f.enviada = true;
      f.path = r.path;
      await db.gravar('fotos', f);
      const insp = S.inspLocais.find((i) => i.id === f.inspecaoId);
      if (insp) { insp.foto = r.path; insp.enviado = false; await db.gravar('inspecoes', insp); }
      desenharSelo();
    }
    for (const i of inspsParaEnviar()) {
      await api.chamar('inspecao', { dados: { id: i.id, idCliente: i.idCliente, nome: i.nome, tipoServico: i.servicoId || '4', inspetor: i.inspetor, data: i.data, foto: i.foto || '', endereco: i.enderecoEditado === false ? '' : (i.endereco || '') } });
      i.enviado = true;
      await db.gravar('inspecoes', i);
      desenharSelo();
    }
    for (const e of S.elevLocais.filter((x) => !x.enviado && !String(x.idCliente || '').startsWith('demo'))) {
      await api.chamar('elevador', { dados: { id: e.id, idCliente: e.idCliente, nome: e.nome, tipo: e.tipo, dataHora: e.dataHora } });
      e.enviado = true;
      await db.gravar('elevadores', e);
      desenharSelo();
    }
    const fotos = fotosParaEnviar().filter((x) => x.destino !== 'edificio').sort((a, b) => a.criadoEm - b.criadoEm);
    for (const f of fotos) {
      if (!S.fotos.has(f.id)) continue;
      const b = await db.ler('blobs', f.id);
      if (!b || !b.blob) continue;
      const base64 = await api.blobParaBase64(b.blob);
      const r = await api.chamar('foto', { anotId: f.anotId, nome: f.nome, mime: b.blob.type || 'image/jpeg', base64 }, 240000);
      f.enviada = true;
      f.path = r.path;
      if (S.fotos.has(f.id)) await db.gravar('fotos', f);
      desenharSelo();
    }
    for (const id of [...S.exclusoes]) {
      await api.chamar('excluir', { id });
      S.exclusoes.delete(id);
      await db.kvGravar('exclusoes', [...S.exclusoes]);
    }
    for (const a of anotsParaEnviar()) {
      const fs = a.fotos.map((id) => S.fotos.get(id)).filter(Boolean);
      if (fs.some((f) => !f.enviada)) continue;
      const versao = a.alteradoEm;
      const r = await api.chamar('anotacao', { dados: payloadAnot(a) });
      a.enviada = true;
      if (r.numero) a.numero = r.numero;
      if (a.alteradoEm === versao) a.sujo = false;
      if (S.anot.includes(a)) await db.gravar('anotacoes', a);
      desenharSelo();
    }
    S.sync.ultima = Date.now();
  } catch (e) {
    S.sync.erro = e.message || String(e);
  } finally {
    S.sync.rodando = false;
    desenharSelo();
    if (syncDeNovo) { syncDeNovo = false; agendarSync(500); }
    else if (pendencias().total && !S.sync.erro) agendarSync(5000);
    else if (S.sync.erro) agendarSync(30000);
  }
}
function seloHtml() {
  if (!api.configurado() || S.sel.inspecao === 'demo') return `<button class="selo demo" data-a="ir-config">Demonstração</button>`;
  const p = pendencias().total;
  if (!navigator.onLine && p) return `<button class="selo off" data-a="ir-config">${I.nuvem}${p} sem internet</button>`;
  if (S.sync.erro && p) return `<button class="selo erro" data-a="ir-config">${I.nuvem}Erro ao enviar</button>`;
  if (p) return `<button class="selo pend" data-a="ir-config">${I.nuvem}Enviando ${p}</button>`;
  return `<button class="selo ok" data-a="ir-config">${I.nuvem}Tudo enviado</button>`;
}
function desenharSelo() {
  document.querySelectorAll('[data-selo]').forEach((el) => { el.innerHTML = seloHtml(); });
  if (S.tela === 'config') { const d = document.getElementById('cfg-estado'); if (d) d.innerHTML = estadoEnvioHtml(); }
}

// ---------- Dados do servidor ----------
async function baixarConfig() {
  const r = await api.chamar('config', {}, 60000);
  S.checklist = r.checklist && r.checklist.length ? r.checklist : SEED_CHECKLIST;
  S.inspecoes = mesclarInspecoes(r.inspecoes || [], Date.now());
  S.elevadores = mesclarElevadores(r.elevadores || []);
  S.anosAbertos = null;
  if (r.tiposElevador && r.tiposElevador.length) S.tiposElevador = r.tiposElevador;
  if (r.tiposServico && r.tiposServico.length) S.tiposServico = r.tiposServico;
  S.baixadoEm = Date.now();
  S.formatoConfig = r.formato || 0;
  await db.kvGravar('config', { formato: S.formatoConfig, checklist: S.checklist, inspecoes: r.inspecoes || [], elevadores: r.elevadores || [], tiposElevador: S.tiposElevador, tiposServico: S.tiposServico, baixadoEm: S.baixadoEm });
  cacheItens.chave = '';
  baixarMiniaturas();
}
// O que foi cadastrado ou editado no celular e ainda não subiu vale mais que a cópia do servidor.
function mesclarElevadores(remotos) {
  const locais = new Map(S.elevLocais.map((e) => [e.id, e]));
  const lista = remotos.map((e) => (locais.has(e.id) && !locais.get(e.id).enviado ? locais.get(e.id) : e));
  const ids = new Set(remotos.map((e) => e.id));
  return lista.concat(S.elevLocais.filter((e) => !ids.has(e.id)));
}
// Edifício editado no celular vale mais que a cópia do servidor até subir e até a lista ser baixada de novo.
function mesclarInspecoes(remotas, baixadoEm = 0) {
  const locais = new Map(S.inspLocais.map((i) => [i.id, i]));
  const lista = remotas.map((r) => {
    const l = locais.get(r.id);
    if (!l) return r;
    if (!l.enviado || (l.alteradoEm || 0) > baixadoEm) { Object.keys(r).forEach((k) => { if (l[k] === undefined) l[k] = r[k]; }); return l; }
    return r;
  });
  const ids = new Set(remotas.map((i) => i.id));
  return lista.concat(S.inspLocais.filter((i) => !ids.has(i.id)));
}
// Guarda a foto do prédio pequena (lado maior 240 px), mesmo que o servidor mande maior.
async function reduzirDataUrl(u, lado = 240) {
  if (!u || u.length < 40000) return u;
  try {
    const b = await (await fetch(u)).blob();
    const mini = await cam.miniatura(b, lado);
    if (!mini) return u;
    return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(u); fr.readAsDataURL(mini); });
  } catch (e) { return u; }
}
let baixandoMinis = false;
async function baixarMiniaturas() {
  if (!api.configurado() || !navigator.onLine || baixandoMinis) return;
  const faltam = [...S.inspecoes].filter((i) => i.foto && !S.miniEdif[i.id] && !String(i.foto).startsWith('blob'))
    .sort((a, b) => dataParaOrdem(b.data) - dataParaOrdem(a.data)).slice(0, 40).map((i) => i.id);
  if (!faltam.length) return;
  baixandoMinis = true;
  try {
    for (let k = 0; k < faltam.length; k += 8) {
      const r = await api.chamar('miniaturas', { ids: faltam.slice(k, k + 8) }, 90000);
      for (const [id, u] of Object.entries(r.miniaturas || {})) S.miniEdif[id] = await reduzirDataUrl(u);
      await db.kvGravar('miniEdif', S.miniEdif);
      if (S.tela === 'inicio') desenharListaEdificios();
      else if (S.tela === 'elevadores') desenhar();
    }
  } catch (e) { /* fotos dos prédios são opcionais */ }
  finally { baixandoMinis = false; }
}
async function baixarRemotas(inspId) {
  if (!api.configurado() || inspId === 'demo' || !navigator.onLine) return;
  try {
    const r = await api.chamar('anotacoes', { inspecao: inspId }, 60000);
    const lista = (r.anotacoes || []).map((x) => ({ ...x, inspecaoId: inspId }));
    await db.trocarRemotas(inspId, lista);
    S.remotas = S.remotas.filter((x) => x.inspecaoId !== inspId).concat(lista);
    if (['roteiro', 'item'].includes(S.tela)) desenhar();
  } catch (e) { /* segue com o que já tem */ }
}

// ---------- Navegação ----------
function ir(tela, empilhar = true) {
  if (S.tela === 'camera' && tela !== 'camera') cam.fechar();
  const antes = S.tela;
  // Versão nova baixada: abre quando o técnico volta para uma lista (nada fica pela metade).
  if (novaVersaoPronta && ['inicio', 'elevadores'].includes(tela)) { location.reload(); return; }
  S.tela = tela;
  S.menu = false;
  S.camDest = { aberto: false, parte: null };
  if (tela !== 'roteiro') S.trocaElev = false;
  if (empilhar && !['roteiro', 'inicio', 'carregando'].includes(tela) && antes !== tela) history.pushState({ t: tela }, '');
  desenhar();
  if (tela === 'camera') iniciarCamera();
}
let ignorarPop = false;
function fecharMenu() {
  S.menu = false;
  if (history.state && history.state.t === 'menu') { ignorarPop = true; history.back(); }
  desenhar();
}
function voltar() {
  const t = S.tela;
  if (S.menu) { S.menu = false; desenhar(); return; }
  if (t === 'camera' && S.camDest && S.camDest.aberto) { S.camDest = { aberto: false, parte: null }; desenharDestinoCamera(); return; }
  if (t === 'roteiro' && S.trocaElev) { S.trocaElev = false; desenhar(); return; }
  if (t === 'item' || t === 'inbox' || t === 'config') ir(S.sel.elevador ? 'roteiro' : 'inicio', false);
  else if (t === 'novo-edificio' && S.novoEdif && S.novoEdif.editId) acoes['ne-cancelar']();
  else if (t === 'elevadores' || t === 'novo-edificio') ir('inicio', false);
  else if (t === 'organizar') ir('inbox', false);
  else if (t === 'camera') acoes['cam-fechar']();
  else if (t === 'nota') ir('nota', false);
}

// ---------- Telas ----------
function nav(ativa) {
  const n = aOrganizar().length;
  return `<nav class="nav">
    <button class="nav-btn ${ativa === 'roteiro' ? 'ativo' : ''}" data-a="ir-roteiro">${I.lista}Roteiro</button>
    <div class="fab-col"><button class="fab" data-a="registrar" aria-label="Registrar agora: abre a câmera">${I.camera(30)}</button><span class="fab-rot">Registrar</span></div>
    <button class="nav-btn ${ativa === 'inbox' ? 'ativo' : ''}" data-a="ir-inbox">${I.caixa()}A organizar${n ? `<span class="contador">${n}</span>` : ''}</button>
  </nav>`;
}

function telaCarregando() {
  return `<div class="tela"><div class="rolagem pad" style="justify-content:center;align-items:center"><p class="ajuda">Abrindo…</p></div></div>`;
}

// ---------- Edifícios (1º nível) ----------
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const anoDe = (i) => { const m = String(i.data || '').match(/(\d{4})/); return m ? m[1] : 'Sem data'; };
function fotoEdificio(i, classe = '') {
  const u = S.miniEdif[i.id];
  if (u) return `<span class="foto-edif ${classe}"><img alt="" src="${esc(u)}"></span>`;
  if (i.fotoLocal) return `<span class="foto-edif ${classe}">${img(i.fotoLocal)}</span>`;
  return `<span class="foto-edif vazia ${classe}">${I.predio}</span>`;
}
function listaEdificiosHtml() {
  const q = semAcento(S.busca).trim();
  let insps = [...S.inspecoes].sort((a, b) => dataParaOrdem(b.data) - dataParaOrdem(a.data));
  if (q) insps = insps.filter((i) => semAcento(i.nome).includes(q));
  if (!insps.length) return `<p class="ajuda" style="margin:8px 0;font-size:14px">${q ? 'Nenhum edifício com esse nome.' : 'Nenhum edifício ainda.'}</p>`;
  const anos = [...new Set(insps.map(anoDe))];
  if (!S.anosAbertos) S.anosAbertos = new Set(anos.slice(0, 1));
  return anos.map((ano) => {
    const doAno = insps.filter((i) => anoDe(i) === ano);
    const aberto = !!q || S.anosAbertos.has(ano);
    return `<section class="ano">
      <button class="ano-cab" data-a="alternar-ano" data-id="${esc(ano)}" aria-expanded="${aberto}">
        <span class="ano-num">${esc(ano)}</span><span class="ajuda">${plural(doAno.length, 'edifício', 'edifícios')}</span>
        <span class="seta ${aberto ? 'aberta' : ''}" style="margin-left:auto;color:#5F6670;display:flex">${I.baixo}</span>
      </button>
      ${aberto ? `<div class="lista-edif">${doAno.map((i) => {
        const n = S.elevadores.filter((e) => e.idCliente === i.idCliente).length;
        return `<button class="edif" data-a="abrir-edificio" data-id="${esc(i.id)}">
          ${fotoEdificio(i)}
          <span class="edif-txt"><b>${esc(i.nome)}</b><span>${esc([i.data, i.inspetor].filter(Boolean).join(' · '))}</span><span>${plural(n, 'elevador', 'elevadores')}${i.enviado === false ? ' · ainda não enviado' : ''}</span></span>
          <span style="color:#5F6670;display:flex">${I.dir}</span>
        </button>`;
      }).join('')}</div>` : ''}
    </section>`;
  }).join('');
}
function desenharListaEdificios() {
  const el = document.getElementById('lista-edificios');
  if (el) { el.innerHTML = listaEdificiosHtml(); carregarMiniaturas(); }
}
function telaInicio() {
  const demo = !api.configurado();
  return `<div class="tela">
    <header class="topo"><div class="topo-linha">
      <div><div class="sobre">Meu Elevador</div><div style="font-size:20px;font-weight:800">Edifícios</div></div>
      <div style="display:flex;gap:8px;align-items:center"><span data-selo>${seloHtml()}</span>${botaoMenu()}</div>
    </div></header>
    <div class="rolagem"><div class="pad">
      ${demo && S.inspecoes.length ? `<div class="aviso">Modo demonstração: nada é enviado. Para ligar à planilha, abra as configurações e informe a chave de acesso.</div>` : ''}
      ${demo && !S.inspecoes.length ? `<div class="aviso">Primeiro uso: toque na engrenagem, informe a chave de acesso e toque em Salvar. Precisa de internet só nessa hora; depois o app funciona sem sinal.</div><button class="btn btn-escuro" data-a="ir-config">Abrir configurações</button>` : ''}
      ${!demo && !S.inspecoes.length ? `<div class="aviso">Ainda não há edifícios baixados. Conecte-se à internet e toque em Atualizar lista.</div>` : ''}
      <div style="display:flex;gap:8px">
        <div class="busca"><span aria-hidden="true">${I.lupa}</span><label class="sr" for="busca">Buscar edifício</label><input id="busca" type="search" placeholder="Buscar edifício" value="${esc(S.busca)}" autocomplete="off"></div>
        <button class="btn btn-escuro" style="flex:none" data-a="novo-edificio">${I.mais}Novo</button>
      </div>
      <div id="lista-edificios" style="display:flex;flex-direction:column;gap:12px">${listaEdificiosHtml()}</div>
      ${!demo ? `<button class="btn btn-leve" data-a="atualizar-lista">Atualizar lista</button>` : ''}
    </div></div>
  </div>`;
}

// ---------- Elevadores do edifício (2º nível) ----------
function chipsTipo(atual, acao) {
  return `<div class="grade2">${S.tiposElevador.map((t) => {
    const sel = atual === t;
    return `<button class="chip ${sel ? 'sel' : ''}" style="${sel ? 'background:#1C1F23;border-color:#1C1F23' : ''};font-size:13px;line-height:1.25" data-a="${acao}" data-id="${esc(t)}">${esc(rotuloTipo(t))}</button>`;
  }).join('')}</div>`;
}
function formElevadorHtml() {
  const f = S.formElev;
  return `<section class="cartao" style="gap:12px">
    <div class="rotulo">${f.id ? 'Editar elevador' : 'Novo elevador'}</div>
    <label class="rot" for="elev-nome">Nome</label>
    <input id="elev-nome" type="text" value="${esc(f.nome)}" placeholder="Ex.: Elevador Social" autocomplete="off">
    <div class="rot" style="font-size:13px;font-weight:700;color:#3B4148">Tipo</div>
    ${chipsTipo(f.tipo, 'form-elev-tipo')}
    <div class="grade2"><button class="btn btn-leve" data-a="form-elev-cancelar">Cancelar</button><button class="btn btn-escuro" data-a="form-elev-salvar">${f.id ? 'Salvar' : 'Adicionar'}</button></div>
  </section>`;
}
function telaElevadores() {
  const insp = S.inspecoes.find((i) => i.id === S.escolhaInsp);
  if (!insp) return telaInicio();
  const elevs = S.elevadores.filter((e) => e.idCliente === insp.idCliente);
  const end = String(insp.endereco || '').trim();
  return `<div class="tela">
    <header class="cab"><button class="voltar" data-a="ir-inicio">${I.esq}Edifícios</button><span class="dir">${esc(insp.data || '')}</span>${botaoMenu(true)}</header>
    <div class="rolagem"><div class="pad">
      <div style="display:flex;gap:14px;align-items:center">
        ${fotoEdificio(insp, 'g')}
        <div style="min-width:0"><h1 class="titulo" style="font-size:22px">${esc(insp.nome)}</h1><div class="ajuda" style="font-size:13px;margin-top:4px">${esc([insp.tipoServico, insp.inspetor].filter(Boolean).join(' · '))}</div></div>
      </div>
      <div class="edif-acoes">
        ${end ? `<a class="pin" href="${esc(urlMapa(end))}" target="_blank" rel="noopener"><span>${I.pin()}</span><span class="pin-txt"><b>Abrir no Google Maps</b><span>${esc(rotuloEndereco(end))}</span></span><span style="color:#5F6670;display:flex">${I.dir}</span></a>`
          : `<button class="pin vazio" data-a="editar-edificio" data-id="${esc(insp.id)}"><span>${I.pin()}</span><span class="pin-txt"><b>Sem endereço</b><span>Toque para digitar ou usar a localização do celular.</span></span></button>`}
        <button class="btn btn-leve" data-a="editar-edificio" data-id="${esc(insp.id)}">${I.lapis}Editar edifício</button>
      </div>
      <div class="rotulo" style="margin-top:4px">Escolha o elevador</div>
      ${elevs.map((e) => {
        const pr = progressoElevador(insp.id, e);
        const ativo = S.sel.inspecao === insp.id && S.sel.elevador === e.id;
        return `<div class="elev ${ativo ? 'ativo' : ''}">
          <button class="elev-abrir" data-a="escolher-elev" data-id="${esc(e.id)}">
            <span style="flex:1;min-width:0"><b>${esc(e.nome)}</b><span>${esc(rotuloTipo(e.tipo))}${e.enviado === false ? ' · ainda não enviado' : ''}</span></span>
            <span class="elev-prog">${pr.feitos}<small>/${pr.total}</small></span>
            <span style="color:#5F6670;display:flex">${I.dir}</span>
          </button>
          <button class="elev-editar" data-a="editar-elev" data-id="${esc(e.id)}" aria-label="Editar ${esc(e.nome)}">Editar</button>
        </div>`;
      }).join('') || '<p class="ajuda" style="margin:0;font-size:14px">Nenhum elevador cadastrado neste edifício.</p>'}
      ${S.formElev ? formElevadorHtml() : `<button class="btn btn-borda" data-a="novo-elev">${I.mais}Novo elevador</button>`}
    </div></div>
  </div>`;
}

// ---------- Novo edifício / editar edifício ----------
function telaNovoEdificio() {
  const f = S.novoEdif;
  const editando = !!f.editId;
  const insp = editando ? S.inspecoes.find((i) => i.id === f.editId) : null;
  const fotoMeta = f.fotoId ? S.fotos.get(f.fotoId) : null;
  const fotoAtual = !fotoMeta && insp && (S.miniEdif[insp.id] || insp.fotoLocal) ? fotoEdificio(insp, 'g') : '';
  const voltarPara = editando ? 'ne-cancelar' : 'ir-inicio';
  return `<div class="tela branca">
    <header class="cab"><button class="voltar" data-a="${voltarPara}">${I.esq}${editando ? 'Voltar' : 'Edifícios'}</button><span class="dir">${editando ? 'Editar edifício' : 'Novo edifício'}</span></header>
    <div class="rolagem"><div class="pad" style="gap:16px">
      <h1 class="titulo">${editando ? 'Editar edifício' : 'Novo edifício'}</h1>
      <section style="display:flex;flex-direction:column;gap:6px">
        <label class="rot" for="ne-nome">Nome do edifício</label>
        <input id="ne-nome" type="text" value="${esc(f.nome)}" placeholder="Ex.: Ed. Edgar" autocomplete="off">
      </section>
      <section style="display:flex;flex-direction:column;gap:6px">
        <label class="rot" for="ne-endereco">Endereço${editando ? '' : ' (opcional)'}</label>
        <textarea id="ne-endereco" rows="2" placeholder="Rua, número, bairro, cidade" autocomplete="off">${esc(f.endereco || '')}</textarea>
        <button class="btn btn-leve" data-a="ne-local">${I.alvo}${f.buscandoLocal ? 'Pegando a localização…' : 'Usar a localização do celular'}</button>
        ${f.enderecoOrigem === 'servico' && f.endereco === f.enderecoOriginal ? '<div class="ajuda">Este endereço veio do cadastro do cliente no Vendas.</div>' : ''}
        ${f.endereco && ehCoordenada(f.endereco) ? '<div class="ajuda">Vai como coordenadas (latitude, longitude). O Google Maps abre no ponto exato.</div>' : ''}
      </section>
      ${editando ? '' : `<section style="display:flex;flex-direction:column;gap:8px">
        <div class="rot" style="font-size:13px;font-weight:700;color:#3B4148">Quantos elevadores?</div>
        <div class="passo">
          <button class="btn btn-leve" data-a="ne-menos" aria-label="Menos um elevador">–</button>
          <span aria-live="polite">${f.qtd}</span>
          <button class="btn btn-leve" data-a="ne-mais" aria-label="Mais um elevador">+</button>
        </div>
        <div class="rot" style="font-size:13px;font-weight:700;color:#3B4148;margin-top:4px">Tipo ${f.qtd > 1 ? 'dos elevadores' : 'do elevador'}</div>
        ${chipsTipo(f.tipo, 'ne-tipo')}
        <div class="ajuda">Os elevadores entram como Elevador 1, Elevador 2… Na próxima tela dá para trocar o nome e o tipo de cada um.</div>
      </section>`}
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rot" style="font-size:13px;font-weight:700;color:#3B4148">Foto do edifício${editando ? '' : ' (opcional)'}</div>
        ${fotoMeta ? `<div class="quad" style="width:120px">${img(fotoMeta.id)}</div>` : fotoAtual}
        <button class="btn btn-leve" data-a="ne-foto">${I.camera(20)}${fotoMeta || fotoAtual ? 'Trocar a foto' : 'Tirar foto do edifício'}</button>
      </section>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rot" style="font-size:13px;font-weight:700;color:#3B4148">Serviço</div>
        <div class="grade2">${S.tiposServico.map((t) => {
          const sel = String(f.servico) === String(t.id);
          return `<button class="chip ${sel ? 'sel' : ''}" style="${sel ? 'background:#1C1F23;border-color:#1C1F23' : ''};font-size:13px" data-a="ne-servico" data-id="${esc(t.id)}">${esc(t.nome)}</button>`;
        }).join('')}</div>
      </section>
      <section style="display:flex;flex-direction:column;gap:6px">
        <label class="rot" for="ne-inspetor">Inspetor</label>
        <input id="ne-inspetor" type="text" value="${esc(f.inspetor)}" placeholder="Seu nome" autocomplete="off">
      </section>
    </div></div>
    <div class="rodape">${editando
      ? '<div class="grade2"><button class="btn btn-leve" data-a="ne-cancelar">Cancelar</button><button class="btn btn-escuro" data-a="ne-salvar">Salvar</button></div>'
      : '<button class="btn btn-escuro btn-grande" data-a="ne-salvar">Cadastrar edifício</button>'}</div>
  </div>`;
}

function telaRoteiro() {
  const { partes, itens } = itensAtuais();
  const m = marcas();
  const feitos = itens.filter((i) => m[i.id]).length;
  const nx = proximoPendente(m, null);
  const insp = S.inspecoes.find((i) => i.id === S.sel.inspecao) || {};
  const elev = S.elevadores.find((e) => e.id === S.sel.elevador) || {};
  const n = aOrganizar().length;
  const pct = itens.length ? Math.round((feitos / itens.length) * 100) : 0;
  return `<div class="tela">
    <header class="topo">
      <div class="topo-linha">
        <div style="min-width:0">
          <div class="sobre">${esc(insp.nome || '')}</div>
          <button class="troca" data-a="abrir-troca-elev" aria-label="Trocar de elevador">${esc(elev.nome || 'Escolher elevador')} ${I.baixo}</button>
        </div>
        <div><div class="progresso-num">${feitos}<small>/${itens.length}</small></div><div class="progresso-rot">itens feitos</div></div>
      </div>
      <div class="topo-linha" style="margin-top:10px"><span data-selo>${seloHtml()}</span>${botaoMenu()}</div>
      <div class="barra"><div style="width:${pct}%"></div></div>
    </header>
    <div class="rolagem"><div class="pad">
      ${n ? `<button class="faixa" data-a="ir-inbox">${I.caixa(22)}<span><b>${plural(n, 'registro', 'registros')}</b> esperando a parte e a verificação</span><b>Organizar</b></button>` : ''}
      ${!temChecklistProprio(tipoAtual()) && S.checklist.length ? `<div class="aviso">Ainda não há checklist próprio para ${esc(rotuloTipo(tipoAtual()).toLowerCase())}. Por enquanto o roteiro é o do elevador com casa de máquinas.</div>` : ''}
      ${partes.map((p) => {
        const its = itens.filter((i) => i.num === p.num);
        const feitas = its.filter((i) => m[i.id]).length;
        const completa = feitas === its.length;
        const aqui = nx && nx.num === p.num;
        const aberta = S.aberta === p.num;
        const livres = anotContexto().filter((a) => a.livre && a.parteNum === p.num);
        return `<div class="parte">
          <button class="parte-cab ${S.recem === 'parte:' + p.num ? 'recem' : ''}" data-a="alternar-parte" data-id="${p.num}" aria-expanded="${aberta}">
            <span class="selo-num ${completa ? 'feita' : aqui ? 'aqui' : ''}">${p.num}</span>
            <span style="flex:1;min-width:0"><span class="parte-nome">${esc(p.nome)}</span><span class="parte-sub">${completa ? 'Concluída' : aqui ? 'Você está aqui' : plural(its.length - feitas, 'pendente', 'pendentes')}${livres.length ? ` · ${plural(livres.length, 'anotação livre', 'anotações livres')}` : ''}</span></span>
            <span class="parte-cont">${feitas}/${its.length}</span>
            <span class="seta ${aberta ? 'aberta' : ''}" style="color:#5F6670;display:flex">${I.baixo}</span>
          </button>
          ${aberta ? its.map((i) => {
            const s = SITUACOES[m[i.id] || 'pend'];
            return `<button class="item-linha ${nx && nx.id === i.id ? 'prox' : ''} ${S.recem === i.id ? 'recem' : ''}" data-a="abrir-item" data-id="${esc(i.id)}">
              <span class="bola ${m[i.id] ? '' : 'pend'}" style="${m[i.id] ? `background:${s.bola}` : ''}">${s.sinal}</span>
              <span class="nome">${esc(i.curto)}</span><span class="est" style="color:${s.cor}">${s.rot}</span>
            </button>`;
          }).join('') + livres.map((a) => {
            const sit = SITUACOES[a.estado || 'anot'];
            return `<button class="item-linha" data-a="editar-anot" data-id="${esc(a.id)}">
              ${a.fotos[0] ? `<span class="tile" style="width:32px;height:32px;border-radius:6px">${img(a.fotos[0])}</span>` : '<span class="bola pend"></span>'}
              <span class="nome">${esc(a.texto || 'Anotação livre')}<br><span class="ajuda">Anotação livre · ${plural(a.fotos.length, 'foto', 'fotos')}</span></span><span class="est" style="color:${sit.cor}">${sit.rot}</span>
            </button>`;
          }).join('') + `<button class="item-linha nova-anot" data-a="nova-anot-parte" data-id="${p.num}">
              <span class="bola mais-bola" aria-hidden="true">+</span><span class="nome">Nova anotação de ${esc(p.nome)}</span>
            </button>` : ''}
        </div>`;
      }).join('')}
    </div></div>
    ${nx ? `<div class="prox-barra">
      <button class="prox-txt" data-a="abrir-item" data-id="${esc(nx.id)}"><span class="k">Próximo · ${esc(nomeParte(nx.num))}</span><span class="n">${esc(nx.curto)}</span></button>
      <button class="btn btn-amarelo" style="width:52px;padding:0;flex:none" data-a="foto-item" data-id="${esc(nx.id)}" aria-label="Fotografar o próximo item">${I.camera(22)}</button>
    </div>` : `<div class="prox-barra"><span class="prox-txt"><span class="k">Roteiro</span><span class="n">Todos os itens feitos neste elevador</span></span></div>`}
    ${nav('roteiro')}
    ${S.trocaElev ? folhaTrocaElevador() : ''}
  </div>`;
}
function folhaTrocaElevador() {
  const insp = S.inspecoes.find((i) => i.id === S.sel.inspecao) || {};
  const elevs = S.elevadores.filter((e) => e.idCliente === insp.idCliente);
  return `<div class="folha-fundo" data-a="fechar-troca-elev"></div>
  <div class="folha" role="dialog" aria-modal="true" aria-label="Trocar de elevador">
    <div class="rotulo">${esc(insp.nome || '')}</div>
    <div class="lista">${elevs.map((e) => {
      const pr = progressoElevador(insp.id, e);
      const sel = e.id === S.sel.elevador;
      return `<button class="opcao ${sel ? 'sel' : ''}" data-a="trocar-elev" data-id="${esc(e.id)}"><span class="radio"></span>
        <span class="nome"><b>${esc(e.nome)}</b><br><span class="ajuda">${esc(rotuloTipo(e.tipo))}</span></span><span class="extra">${pr.feitos}/${pr.total}</span></button>`;
    }).join('')}</div>
    <div class="grade2">
      <button class="btn btn-leve" data-a="troca-novo-elev">${I.mais}Novo elevador</button>
      <button class="btn btn-leve" data-a="ir-inicio">Trocar de edifício</button>
    </div>
  </div>`;
}

function telaItem() {
  const { itens, porId } = itensAtuais();
  const it = porId.get(S.itemId) || itens[0];
  const m = marcas();
  const s = SITUACOES[m[it.id] || 'pend'];
  const daParte = itens.filter((i) => i.num === it.num);
  const locais = anotContexto().filter((a) => a.itemId === it.id);
  const remotas = remotasContexto().filter((r) => r.itemId === it.id);
  const marcaLocal = locais.find((a) => a.ok && !a.fotos.length);
  const registros = locais.filter((a) => a.fotos.length).map((a) => {
    const sit = SITUACOES[a.estado || 'anot'];
    return `<div class="cartao" style="padding:10px;gap:8px">
      <div class="tiras">${a.fotos.slice(0, 5).map((id) => `<span class="tile p">${img(id)}</span>`).join('')}</div>
      <div style="display:flex;gap:8px;align-items:flex-start"><span style="flex:1;font-size:14px;line-height:1.4;color:#3B4148">${esc(a.texto || 'Sem comentário')}</span>
      <span class="pilula" style="background:${sit.fundo};color:${sit.cor};font-size:12px;padding:2px 8px">${sit.rot}</span></div>
      <button class="btn btn-leve" style="min-height:40px" data-a="editar-anot" data-id="${esc(a.id)}">Editar</button>
    </div>`;
  }).concat(remotas.map((r) => {
    const sit = SITUACOES[situacaoRemota(r)];
    return `<div class="cartao" style="padding:10px;gap:6px">
      <div class="ajuda">Feito no AppSheet · ${plural(r.fotos || 0, 'foto', 'fotos')}</div>
      <div style="display:flex;gap:8px;align-items:flex-start"><span style="flex:1;font-size:14px;line-height:1.4;color:#3B4148">${esc(r.texto || 'Sem comentário')}</span>
      <span class="pilula" style="background:${sit.fundo};color:${sit.cor};font-size:12px;padding:2px 8px">${sit.rot}</span></div>
    </div>`;
  })).join('');
  return `<div class="tela branca">
    <header class="cab"><button class="voltar" data-a="ir-roteiro">${I.esq}Roteiro</button><span class="dir">Item ${daParte.indexOf(it) + 1} de ${daParte.length} da parte</span></header>
    <div class="rolagem"><div class="pad" style="padding:18px 20px 20px">
      <div style="font-size:13px;font-weight:700;color:#5F6670">${esc(nomeParte(it.num))}</div>
      <h1 class="titulo" style="margin-top:-8px">${esc(it.curto)}</h1>
      <span class="pilula" style="background:${s.fundo};color:${s.cor}">${s.rot}</span>
      <section style="background:#F4F5F7;border-radius:14px;padding:14px 16px">
        <div class="rotulo">O que verificar</div>
        <p style="margin:6px 0 0;font-size:15px;line-height:1.5">${esc(it.descricao)}</p>
      </section>
      <div class="rotulo">Registros deste item</div>
      ${registros || (marcaLocal ? '' : '<p class="ajuda" style="margin:0;font-size:14px">Nenhum registro ainda.</p>')}
      ${marcaLocal ? `<div class="aviso">Marcado como ${marcaLocal.ok === 'na' ? 'Não se aplica' : 'OK'}. <button class="btn btn-leve" style="min-height:36px;margin-left:6px" data-a="desmarcar" data-id="${esc(marcaLocal.id)}">Desmarcar</button></div>` : ''}
    </div></div>
    <div class="rodape">
      <button class="btn btn-amarelo btn-grande" data-a="foto-item" data-id="${esc(it.id)}">${I.camera()}Fotografar este item</button>
      <div class="grade2">
        <button class="btn btn-ok" data-a="marcar" data-id="ok">Está OK</button>
        <button class="btn btn-na" data-a="marcar" data-id="na">Não se aplica</button>
      </div>
    </div>
  </div>`;
}

// Destino do registro que está sendo fotografado (item, anotação livre de uma parte ou organizar depois).
function ctxCameraHtml() {
  const a = anotPorId(S.editId);
  const it = S.cam.link ? itensAtuais().porId.get(S.cam.link) : null;
  const parte = !it && a && a.livre && a.parteNum ? a.parteNum : '';
  const titulo = it ? 'Vai para o item' : parte ? 'Anotação livre' : 'Registro livre · toque para escolher';
  const texto = it ? NOMES_PARTES[it.num] + ' › ' + it.curto : parte ? 'Vai para ' + NOMES_PARTES[parte] : 'Parte e item do elevador';
  return `<button class="cam-ctx" data-a="cam-destino" aria-haspopup="dialog" aria-label="Escolher a parte e o item deste registro">
      <span class="t">${titulo}</span><span class="x">${esc(texto)}</span><span class="seta-ctx">${I.baixo}</span></button>`;
}
function destinoCameraHtml() {
  const d = S.camDest;
  if (!d || !d.aberto) return '';
  const a = anotPorId(S.editId);
  const { partes, itens } = itensAtuais();
  const m = marcas();
  const atualItem = S.cam.link;
  const atualParte = !atualItem && a && a.livre ? a.parteNum : '';
  let corpo;
  if (!d.parte) {
    const nx = proximoPendente(m, null);
    corpo = `<div class="rotulo">Para onde vai este registro?</div>
      ${nx ? `<button class="dest-linha sugerido" data-a="cam-dest-item" data-id="${esc(nx.id)}"><span class="dest-k">Próximo do roteiro · ${esc(nomeParte(nx.num))}</span><b>${esc(nx.curto)}</b></button>` : ''}
      <div class="dest-lista">${partes.map((p) => {
        const its = itens.filter((i) => i.num === p.num);
        const feitas = its.filter((i) => m[i.id]).length;
        const aqui = (atualItem && its.some((i) => i.id === atualItem)) || atualParte === p.num;
        return `<button class="dest-parte ${aqui ? 'sel' : ''}" data-a="cam-dest-parte" data-id="${p.num}">
          <span class="selo-num ${feitas === its.length ? 'feita' : ''}">${p.num}</span><span class="nome">${esc(p.nome)}</span>
          <span class="parte-cont">${feitas}/${its.length}</span><span style="color:#5F6670;display:flex">${I.dir}</span></button>`;
      }).join('')}</div>
      <button class="dest-linha ${!atualItem && !atualParte ? 'sel' : ''}" data-a="cam-dest-nenhum"><b>Organizar depois</b><span class="dest-k">Vai para A organizar, sem parte</span></button>`;
  } else {
    const its = itens.filter((i) => i.num === d.parte);
    corpo = `<button class="voltar" style="padding:0;min-height:36px" data-a="cam-dest-partes">${I.esq}Partes</button>
      <div class="rotulo">${esc(nomeParte(d.parte))}</div>
      <div class="dest-lista">${its.map((i) => {
        const s = SITUACOES[m[i.id] || 'pend'];
        return `<button class="item-linha ${atualItem === i.id ? 'prox' : ''}" data-a="cam-dest-item" data-id="${esc(i.id)}">
          <span class="bola ${m[i.id] ? '' : 'pend'}" style="${m[i.id] ? `background:${s.bola}` : ''}">${s.sinal}</span>
          <span class="nome">${esc(i.curto)}</span><span class="est" style="color:${s.cor}">${s.rot}</span></button>`;
      }).join('')}
      <button class="item-linha nova-anot ${atualParte === d.parte ? 'prox' : ''}" data-a="cam-dest-livre" data-id="${d.parte}">
        <span class="bola mais-bola" aria-hidden="true">+</span><span class="nome">Anotação livre de ${esc(NOMES_PARTES[d.parte] || nomeParte(d.parte))}</span></button></div>`;
  }
  return `<div class="folha-fundo" data-a="cam-dest-fechar"></div>
    <div class="folha alta" role="dialog" aria-modal="true" aria-label="Parte e item do registro">${corpo}
      <button class="btn btn-leve" data-a="cam-dest-fechar">Fechar</button></div>`;
}
function desenharDestinoCamera() {
  const c = document.getElementById('cam-ctx-area');
  if (c) c.innerHTML = ctxCameraHtml();
  const f = document.getElementById('cam-destino');
  if (f) f.innerHTML = destinoCameraHtml();
}
function definirDestino(itemId, parteNum) {
  const a = anotPorId(S.editId);
  if (!a) return;
  const it = itemId ? itensAtuais().porId.get(itemId) : null;
  if (it) {
    Object.assign(a, { itemId: it.id, livre: false, parteNum: it.num, parteLaudo: it.parteElevador || '' });
    S.cam.link = it.id; S.itemId = it.id; S.ultimaParte = it.num; S.aberta = it.num;
  } else if (parteNum) {
    Object.assign(a, { itemId: null, livre: true, parteNum, parteLaudo: PARTE_LAUDO_PADRAO[parteNum] || '' });
    S.cam.link = null; S.ultimaParte = parteNum; S.aberta = parteNum;
  } else {
    Object.assign(a, { itemId: null, livre: false, parteNum: '', parteLaudo: '' });
    S.cam.link = null;
  }
  salvarAnot(a);
  S.camDest = { aberto: false, parte: null };
  desenharDestinoCamera();
}
function telaCamera() {
  const a = anotPorId(S.editId);
  return `<div class="tela camera">
    <div class="cam-topo">
      <button class="icone-btn" style="width:44px;height:44px;border-radius:22px" data-a="cam-fechar" aria-label="Fechar a câmera">${I.x()}</button>
      <div id="cam-ctx-area" class="cam-ctx-area">${ctxCameraHtml()}</div>
    </div>
    <div class="visor">
      <video id="video" playsinline muted autoplay></video>
      <div class="msg ${S.cam.pronta && !S.cam.erro ? 'oculto' : ''}" id="cam-msg">${S.cam.erro ? esc(S.cam.erro) : 'Abrindo a câmera…'}</div>
      <div class="res ${S.cam.res ? '' : 'oculto'}" id="cam-res">${S.cam.res ? `Grava ${tamanhoGravado(S.cam.res.w, S.cam.res.h)}` : ''}</div>
      <div class="flash" id="flash"></div>
    </div>
    <div class="cam-base">
      <div class="cam-tira" id="cam-tira">${tiraCamera(a)}</div>
      <div class="cam-acoes">
        <span style="width:96px" aria-hidden="true"></span>
        <button class="disparo" data-a="cam-disparar" aria-label="Tirar foto"></button>
        <button class="cam-pronto" id="cam-pronto" data-a="cam-pronto">Pronto</button>
      </div>
      <div class="cam-extra">
        <button data-a="cam-nativa">${I.camera(18)}Câmera do celular</button>
        <button data-a="cam-galeria">${I.galeria}Galeria</button>
        <button data-a="cam-lanterna" id="cam-lanterna" class="${cam.temLanterna() ? '' : 'oculto'}">${I.lanterna}Lanterna</button>
      </div>
    </div>
    <div id="cam-destino">${destinoCameraHtml()}</div>
  </div>`;
}
function tiraCamera(a) {
  const n = a ? a.fotos.length : 0;
  return (a ? a.fotos.map((id) => `<span class="mini">${img(id)}</span>`).join('') : '') + `<span class="cont">${n}/${MAX_FOTOS} fotos</span>`;
}
function atualizarCamera() {
  const a = anotPorId(S.editId);
  const t = document.getElementById('cam-tira');
  if (t) t.innerHTML = tiraCamera(a);
  const p = document.getElementById('cam-pronto');
  if (p) { const tem = a && a.fotos.length; p.style.background = tem ? '#fff' : '#2A3036'; p.style.color = tem ? '#1C1F23' : '#8A9099'; }
  const msg = document.getElementById('cam-msg');
  if (msg) { msg.classList.toggle('oculto', S.cam.pronta && !S.cam.erro); msg.textContent = S.cam.erro || 'Abrindo a câmera…'; }
  const res = document.getElementById('cam-res');
  if (res && S.cam.res) { res.classList.remove('oculto'); res.textContent = `Grava ${tamanhoGravado(S.cam.res.w, S.cam.res.h)}`; }
  const l = document.getElementById('cam-lanterna');
  if (l) { l.classList.toggle('oculto', !cam.temLanterna()); l.style.background = S.cam.lanterna ? '#FFC000' : ''; l.style.color = S.cam.lanterna ? '#1C1F23' : ''; }
  carregarMiniaturas();
}
async function iniciarCamera() {
  S.cam.pronta = false; S.cam.erro = ''; S.cam.res = null; S.cam.lanterna = false;
  atualizarCamera();
  const v = document.getElementById('video');
  try {
    S.cam.res = await cam.abrir(v);
    if (S.tela !== 'camera') { cam.fechar(); return; }
    S.cam.pronta = true;
  } catch (e) {
    S.cam.erro = 'Não deu para abrir a câmera aqui. Use o botão da câmera do celular, ao lado do disparo, ou a Galeria.';
  }
  atualizarCamera();
}

function fotosEditaveis(a, permitirMais) {
  return `<div class="grade4">${a.fotos.map((id, k) => `
    <div class="quad ${k === 0 ? 'principal' : ''}">
      <button style="all:unset;display:block;width:100%;height:100%;cursor:pointer" data-a="foto-principal" data-id="${esc(id)}" aria-label="Foto ${k + 1}: usar como principal">${img(id)}</button>
      ${k === 0 ? '<span class="estrela">Principal</span>' : ''}
      <button class="remover" data-a="foto-remover" data-id="${esc(id)}" aria-label="Remover foto ${k + 1}">${I.x(16)}</button>
    </div>`).join('')}
    ${permitirMais && a.fotos.length < MAX_FOTOS ? `<button class="quad-add" data-a="nota-mais" aria-label="Tirar mais fotos">${I.mais}</button>` : ''}
  </div>`;
}
function chips(lista, atual, acao) {
  return lista.map(([k, rot, cor]) => {
    const sel = atual === k;
    return `<button class="chip ${sel ? 'sel' : ''}" style="${sel ? `background:${cor};border-color:${cor}` : ''}" data-a="${acao}" data-id="${esc(k)}">${rot}</button>`;
  }).join('');
}

function telaNota() {
  const a = anotPorId(S.editId);
  if (!a) return telaCarregando();
  const it = a.itemId ? itensAtuais().porId.get(a.itemId) : null;
  const parte = !it && a.livre && a.parteNum ? a.parteNum : '';
  const editando = !a.rascunho;
  const kicker = it ? NOMES_PARTES[it.num] + ' › ' + it.curto : parte ? NOMES_PARTES[parte] + ' › anotação livre' : 'Registro livre';
  const titulo = editando ? 'Editar registro' : it ? 'Anotar neste item' : parte ? 'Nova anotação de ' + NOMES_PARTES[parte] : 'O que você viu?';
  return `<div class="tela branca">
    <header style="padding:calc(16px + var(--topo)) 16px 12px;border-bottom:1px solid #E3E6EA">
      <div class="rotulo">${esc(kicker)}</div>
      <h1 style="margin:4px 0 0;font-size:21px;line-height:1.25;font-weight:800">${esc(titulo)}</h1>
    </header>
    <div class="rolagem"><div class="pad" style="gap:18px">
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rot" style="font-size:13px;font-weight:700;color:#3B4148">Fotos (${a.fotos.length}/${MAX_FOTOS}) · toque para escolher a principal</div>
        ${fotosEditaveis(a, true)}
        <button class="chip ${a.destaque ? 'sel' : ''}" style="${a.destaque ? 'background:#FFC000;border-color:#FFC000;color:#1C1F23' : ''}" data-a="destaque">${a.destaque ? '★ Foto de capa da seção' : '☆ Usar como foto de capa da seção'}</button>
      </section>
      <section style="display:flex;flex-direction:column;gap:6px">
        <label class="rot" for="texto">Comentário (opcional)</label>
        <textarea id="texto" rows="3" placeholder="Ex.: fio exposto saindo do eletroduto">${esc(a.texto)}</textarea>
        <div class="ajuda">Dá para ditar pelo microfone do teclado.</div>
      </section>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rot" style="font-size:13px;font-weight:700;color:#3B4148">Como está? (opcional)</div>
        <div class="grade3">${chips(ESTADOS, a.estado, 'estado')}</div>
        ${a.estado === 'irr' ? `<div class="grade2">${chips(CLASSES, a.classe, 'classe')}</div>` : ''}
      </section>
    </div></div>
    <div class="rodape">
      ${editando ? `<button class="btn btn-escuro btn-grande" data-a="nota-concluir">Concluir</button>`
        : it ? `<button class="btn btn-escuro btn-grande" data-a="salvar-item">Salvar no item</button>`
        : parte ? `<button class="btn btn-escuro btn-grande" data-a="salvar-parte">Salvar em ${esc(NOMES_PARTES[parte])}</button>`
        : `<button class="btn btn-escuro btn-grande" data-a="salvar-depois">Guardar e organizar depois</button>
           <button class="btn btn-borda largo" data-a="organizar-agora">Organizar agora</button>`}
    </div>
  </div>`;
}

function telaInbox() {
  const lista = aOrganizar();
  const sug = S.ultimaParte ? nomeParte(S.ultimaParte) : '';
  const marcados = lista.filter((a) => S.marcados.has(a.id));
  const totalFotos = marcados.reduce((s, a) => s + a.fotos.length, 0);
  const pode = marcados.length >= 2 && totalFotos <= MAX_FOTOS;
  return `<div class="tela">
    <header style="background:#fff;padding:calc(16px + var(--topo)) 16px 16px;border-bottom:1px solid #E3E6EA">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h1 style="margin:0;font-size:22px;font-weight:800">A organizar</h1>
        <div style="display:flex;gap:8px;align-items:center">${lista.length > 1 ? `<button class="btn btn-leve" style="min-height:40px" data-a="alternar-selecao">${S.selecionando ? 'Cancelar' : 'Juntar'}</button>` : ''}${botaoMenu(true)}</div>
      </div>
      <p style="margin:6px 0 0;font-size:13px;color:#5F6670;line-height:1.4">${S.selecionando ? 'Marque os registros que são da mesma coisa. Eles viram um só, com até 8 fotos.' : 'Registros feitos fora do roteiro. Só entram no laudo depois de ganhar parte e verificação.'}</p>
    </header>
    <div class="rolagem"><div class="pad" style="gap:12px">
      ${lista.map((a) => {
        const sel = S.marcados.has(a.id);
        return `<article class="cartao" style="${sel ? 'border:2px solid #FFC000' : ''}">
          <div style="display:flex;align-items:center;gap:10px">
            ${S.selecionando ? `<button data-a="marcar-reg" data-id="${esc(a.id)}" aria-label="Selecionar registro das ${horaMin(a.criadoEm)}" style="width:30px;height:30px;border-radius:8px;border:2px solid ${sel ? '#FFC000' : '#8A9099'};background:${sel ? '#FFC000' : '#fff'};font-weight:800;padding:0">${sel ? '✓' : ''}</button>` : ''}
            <span style="font-size:14px;font-weight:800">${horaMin(a.criadoEm)}</span>
            <span style="font-size:13px;color:#5F6670">${plural(a.fotos.length, 'foto', 'fotos')}</span>
          </div>
          <div class="tiras">${a.fotos.slice(0, 4).map((id) => `<span class="tile">${img(id)}</span>`).join('')}${a.fotos.length > 4 ? `<span class="mais">+${a.fotos.length - 4}</span>` : ''}</div>
          <p style="margin:0;font-size:15px;line-height:1.4;${a.texto ? '' : 'color:#5F6670;font-style:italic'}">${esc(a.texto || 'Sem comentário')}</p>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <span style="font-size:13px;color:#5F6670;line-height:1.35">${sug ? `Sugestão: <b style="color:#1C1F23">${esc(sug)}</b>` : ''}</span>
            ${S.selecionando ? '' : `<button class="btn btn-escuro" style="min-height:44px;flex:none" data-a="organizar" data-id="${esc(a.id)}">Organizar</button>`}
          </div>
        </article>`;
      }).join('')}
      ${lista.length ? '' : `<div style="text-align:center;padding:48px 16px;color:#5F6670"><div style="font-size:17px;font-weight:800;color:#1C1F23">Tudo organizado</div><p style="margin:6px 0 0;font-size:14px;line-height:1.45">Use o botão amarelo para registrar o que aparecer na sua frente.</p></div>`}
    </div></div>
    ${S.selecionando ? `<div class="rodape"><button class="btn btn-grande ${pode ? 'btn-escuro' : 'inativo'}" data-a="juntar">${marcados.length < 2 ? 'Marque 2 ou mais registros' : totalFotos > MAX_FOTOS ? `Passa de ${MAX_FOTOS} fotos (${totalFotos})` : `Juntar ${marcados.length} registros · ${totalFotos} fotos`}</button></div>` : nav('inbox')}
  </div>`;
}

function telaOrganizar() {
  const o = S.org;
  const a = o && anotPorId(o.id);
  if (!a) return telaInbox();
  const { partes, itens } = itensAtuais();
  const m = marcas();
  const sug = S.ultimaParte;
  const pronto = o.num && o.item;
  return `<div class="tela branca">
    <header class="cab"><button class="voltar" data-a="ir-inbox">${I.esq}A organizar</button><span class="dir">${horaMin(a.criadoEm)} · ${plural(a.fotos.length, 'foto', 'fotos')}</span></header>
    <div class="rolagem"><div class="pad" style="gap:16px">
      <div style="display:flex;flex-direction:column;gap:8px">
        ${fotosEditaveis(a, false)}
        <p style="margin:0;font-size:14px;line-height:1.4;${a.texto ? '' : 'color:#5F6670;font-style:italic'}">${esc(a.texto || 'Sem comentário')} <button class="btn btn-leve" style="min-height:34px;padding:0 10px;margin-left:4px" data-a="editar-anot" data-id="${esc(a.id)}">Editar</button></p>
      </div>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">1 · Parte do elevador</div>
        ${o.num ? `<div style="display:flex;align-items:center;gap:10px;background:#F4F5F7;border-radius:12px;padding:8px 8px 8px 12px">
            <span style="flex:1;font-size:16px;font-weight:800">${esc(nomeParte(o.num))}</span>
            <button class="btn btn-leve" style="min-height:40px" data-a="org-trocar">Trocar</button></div>`
          : `<div class="grade2" style="gap:8px">${partes.map((p) => `<button class="parte-opcao ${p.num === sug ? 'sug' : ''}" data-a="org-parte" data-id="${p.num}"><b>${p.num} · ${esc(p.nome)}</b>${p.num === sug ? '<small>SUGERIDA</small>' : ''}</button>`).join('')}</div>`}
      </section>
      ${o.num ? `<section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">2 · Qual verificação?</div>
        <div class="lista">
          ${itens.filter((i) => i.num === o.num).map((i) => {
            const s = SITUACOES[m[i.id] || 'pend'];
            return `<button class="opcao ${o.item === i.id ? 'sel' : ''}" data-a="org-item" data-id="${esc(i.id)}"><span class="radio"></span><span class="nome">${esc(i.curto)}</span><span class="extra" style="color:${s.cor}">${s.rot}</span></button>`;
          }).join('')}
          <button class="opcao ${o.item === 'livre' ? 'sel' : ''}" data-a="org-item" data-id="livre"><span class="radio"></span><span class="nome">Não está no checklist (anotação livre)</span></button>
        </div>
        ${o.item === 'livre' ? `<div class="rot" style="font-size:13px;font-weight:700;color:#3B4148;margin-top:4px">Em qual seção do laudo?</div>
          <div class="grade3">${PARTES_ELEVADOR.map((p) => `<button class="chip ${o.parteLaudo === p ? 'sel' : ''}" style="${o.parteLaudo === p ? 'background:#1C1F23;border-color:#1C1F23' : ''};font-size:13px" data-a="org-parte-laudo" data-id="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : ''}
      </section>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">3 · Como está?</div>
        <div class="grade3">${chips(ESTADOS, o.estado, 'org-estado')}</div>
        ${o.estado === 'irr' ? `<div class="grade2">${chips(CLASSES, o.classe, 'org-classe')}</div>` : ''}
      </section>` : ''}
      <button class="btn btn-perigo" style="align-self:flex-start;min-height:40px" data-a="org-excluir">Excluir registro</button>
    </div></div>
    <div class="rodape"><button class="btn btn-grande ${pronto ? 'btn-escuro' : 'inativo'}" data-a="org-salvar">${!o.num ? 'Escolha a parte' : !o.item ? 'Escolha a verificação' : 'Salvar anotação'}</button></div>
  </div>`;
}

function estadoEnvioHtml() {
  const p = pendencias();
  const linhas = [];
  if (!api.configurado()) linhas.push('Servidor não configurado: o app está em modo demonstração.');
  else {
    linhas.push(navigator.onLine ? 'Com internet.' : 'Sem internet agora. O envio recomeça sozinho quando o sinal voltar e o app estiver aberto.');
    linhas.push(p.total ? `Falta enviar: ${plural(p.fotos, 'foto', 'fotos')} e ${plural(p.anots, 'anotação', 'anotações')}.` : 'Tudo enviado para a planilha.');
    if (S.sync.rodando) linhas.push('Enviando agora…');
    if (S.sync.erro) linhas.push('Último erro: ' + S.sync.erro);
    if (S.sync.ultima) linhas.push('Último envio completo às ' + horaMin(S.sync.ultima) + '.');
  }
  return `<div class="aviso ${S.sync.erro ? 'erro' : ''}">${linhas.map(esc).join('<br>')}</div>`;
}
// ---------- Atualizar o app pelo botão ----------
const numVersao = (v) => String(v || '0').split('.').map((x) => parseInt(x, 10) || 0);
function versaoMaior(a, b) {
  const x = numVersao(a); const y = numVersao(b);
  for (let k = 0; k < Math.max(x.length, y.length); k++) { if ((x[k] || 0) !== (y[k] || 0)) return (x[k] || 0) > (y[k] || 0); }
  return false;
}
function versaoAppHtml() {
  const u = S.atualizacao || { estado: '' };
  const linha = {
    verificando: 'Procurando versão nova…',
    nova: `Versão ${esc(u.versao)} disponível.`,
    atual: 'Está na versão mais nova.',
    offline: 'Sem internet. Conecte para procurar versão nova.',
    erro: 'Não deu para procurar agora. Tente de novo em instantes.',
    atualizando: 'Baixando a versão nova… o app reabre sozinho.',
  }[u.estado] || '';
  const botao = u.estado === 'nova'
    ? `<button class="btn btn-escuro" data-a="atualizar-app">Atualizar para a versão ${esc(u.versao)}</button>`
    : u.estado === 'atualizando' ? '<button class="btn btn-escuro" disabled>Atualizando…</button>'
    : `<button class="btn btn-leve" data-a="verificar-app" ${u.estado === 'verificando' ? 'disabled' : ''}>Procurar atualização</button>`;
  return `<div class="aviso">Você está na versão <b>${VERSAO_APP}</b>.${linha ? `<br>${linha}` : ''}<br>Atualizar não apaga anotações, fotos nem a chave.</div>
    <div style="margin-top:8px">${botao}</div>`;
}
function desenharVersaoApp() { const c = document.getElementById('cfg-versao'); if (c) c.innerHTML = versaoAppHtml(); }
async function verificarAtualizacao() {
  if (!navigator.onLine) { S.atualizacao = { estado: 'offline' }; desenharVersaoApp(); return; }
  S.atualizacao = { estado: 'verificando' }; desenharVersaoApp();
  try {
    const r = await fetch(`versao.json?x=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    S.atualizacao = versaoMaior(j.versao, VERSAO_APP) ? { estado: 'nova', versao: j.versao } : { estado: 'atual' };
  } catch (e) { S.atualizacao = { estado: navigator.onLine ? 'erro' : 'offline' }; }
  desenharVersaoApp();
}
async function atualizarApp() {
  S.atualizacao = { ...S.atualizacao, estado: 'atualizando' }; desenharVersaoApp();
  const forcar = () => { location.href = 'atualizar.html'; };
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (!reg) { forcar(); return; }
    // A versão nova é baixada inteira antes de trocar; só então o app reabre.
    const trocou = new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    await reg.update();
    const limite = new Promise((ok) => setTimeout(() => ok('tempo'), 45000));
    if ((await Promise.race([trocou, limite])) === 'tempo') { forcar(); return; }
    location.reload();
  } catch (e) { forcar(); }
}

function telaConfig() {
  return `<div class="tela branca">
    <header class="cab"><button class="voltar" data-a="${S.sel.elevador ? 'ir-roteiro' : 'ir-inicio'}">${I.esq}Voltar</button><span class="dir">Versão ${VERSAO_APP}</span></header>
    <div class="rolagem"><div class="pad" style="gap:18px">
      <h1 class="titulo">Configurações</h1>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">Versão do app</div>
        <div id="cfg-versao">${versaoAppHtml()}</div>
      </section>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">Envio</div>
        <div id="cfg-estado">${estadoEnvioHtml()}</div>
        <button class="btn btn-escuro" data-a="sync-agora">Enviar agora</button>
      </section>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">Câmera do botão amarelo</div>
        <div class="lista">
          <button class="opcao ${S.cfg.camModo !== 'celular' ? 'sel' : ''}" data-a="cfg-cam" data-id="app"><span class="radio"></span><span class="nome"><b>Câmera do app</b><br><span class="ajuda">Várias fotos seguidas sem sair da tela.</span></span></button>
          <button class="opcao ${S.cfg.camModo === 'celular' ? 'sel' : ''}" data-a="cfg-cam" data-id="celular"><span class="radio"></span><span class="nome"><b>Câmera do celular</b><br><span class="ajuda">Abre o app de câmera do aparelho, uma foto por vez.</span></span></button>
        </div>
      </section>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">Tamanho das fotos</div>
        <div class="lista">${[
          ['appsheet', 'Igual ao AppSheet', '800×1066, cerca de 300 KB. É o tamanho que vai hoje para o laudo.'],
          ['grande', 'Grande', '2048 px no lado maior, cerca de 1 MB.'],
          ['original', 'Original do celular', 'Sem reduzir, de 2 a 6 MB por foto.'],
        ].map(([id, nome, txt]) => `<button class="opcao ${(S.cfg.fotoTamanho || 'appsheet') === id ? 'sel' : ''}" data-a="cfg-foto" data-id="${id}"><span class="radio"></span><span class="nome"><b>${nome}</b><br><span class="ajuda">${txt}</span></span></button>`).join('')}</div>
        <div class="ajuda">Vale para as próximas fotos. As que já foram tiradas não mudam.</div>
      </section>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">Servidor</div>
        <label class="rot" for="cfg-url">Endereço do servidor (Apps Script)</label>
        <input id="cfg-url" type="url" value="${esc(S.cfg.url)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off">
        <label class="rot" for="cfg-chave">Chave de acesso</label>
        <input id="cfg-chave" type="text" value="${esc(S.cfg.chave)}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="xxxx-xxxx-xxxx-xxxx">
        <label class="rot" for="cfg-inspetor">Seu nome (inspetor)</label>
        <input id="cfg-inspetor" type="text" value="${esc(S.cfg.inspetor || '')}" autocomplete="off" placeholder="Usado ao cadastrar edifício">
        <div class="grade2"><button class="btn btn-escuro" data-a="cfg-salvar">Salvar</button><button class="btn btn-leve" data-a="cfg-testar">Testar conexão</button></div>
      </section>
      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="rotulo">Espaço no celular</div>
        <div class="aviso" id="cfg-espaco">Calculando…</div>
        <button class="btn btn-leve" data-a="cfg-limpar">Apagar do celular as fotos já enviadas</button>
        <div class="ajuda">As fotos ficam guardadas no Drive. Aqui ficam só as miniaturas.</div>
      </section>
    </div></div>
  </div>`;
}
async function mostrarEspaco() {
  const el = document.getElementById('cfg-espaco');
  if (!el) return;
  const fotos = [...S.fotos.values()];
  const total = fotos.reduce((s, f) => s + (f.tamanho || 0), 0);
  const enviadas = fotos.filter((f) => f.enviada).length;
  let txt = `${plural(fotos.length, 'foto guardada', 'fotos guardadas')} no app (${(total / 1048576).toFixed(1)} MB), ${enviadas} já enviadas.`;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      if (e.quota) txt += ` Espaço livre para o app: ${((e.quota - e.usage) / 1073741824).toFixed(1)} GB.`;
    }
  } catch (e) { /* ignora */ }
  el.textContent = txt;
}

// ---------- Desenho ----------
function desenhar() {
  if (S.tela === 'camera' && telaDesenhada === 'camera') { atualizarCamera(); return; }
  const rol = raiz.querySelector('.rolagem');
  const topo = telaDesenhada === S.tela && rol ? rol.scrollTop : 0;
  const telas = { carregando: telaCarregando, inicio: telaInicio, elevadores: telaElevadores, 'novo-edificio': telaNovoEdificio, roteiro: telaRoteiro, item: telaItem, camera: telaCamera, nota: telaNota, inbox: telaInbox, organizar: telaOrganizar, config: telaConfig };
  raiz.innerHTML = (telas[S.tela] || telaCarregando)() + (S.menu ? menuHtml() : '');
  const novo = raiz.querySelector('.rolagem');
  if (novo && topo) novo.scrollTop = topo;
  telaDesenhada = S.tela;
  carregarMiniaturas();
  if (S.tela === 'config') { mostrarEspaco(); if (!S.atualizacao || ['', 'erro', 'offline'].includes(S.atualizacao.estado)) verificarAtualizacao(); }
  if (S.tela === 'roteiro' && S.recem) {
    const alvo = raiz.querySelector('.recem');
    if (alvo) alvo.scrollIntoView({ block: S.recem.startsWith('parte:') ? 'start' : 'center' });
    S.recem = null;
  }
  const t = document.getElementById('toast');
  if (t && !t.classList.contains('oculto')) posicionarAviso();
}

// ---------- Ações ----------
const entradaCamera = () => document.getElementById('entrada-camera');
const entradaGaleria = () => document.getElementById('entrada-galeria');

function registrar(link, parteNum) {
  if (!S.sel.elevador) { aviso('Escolha o edifício e o elevador primeiro.'); ir('inicio'); return; }
  // descarta rascunhos vazios de tentativas anteriores
  S.anot = S.anot.filter((x) => !(x.rascunho && !x.fotos.length));
  const a = novaAnotacao(link || null);
  if (!link && parteNum) { a.livre = true; a.parteNum = parteNum; a.parteLaudo = PARTE_LAUDO_PADRAO[parteNum] || ''; S.ultimaParte = parteNum; S.aberta = parteNum; }
  S.editId = a.id;
  S.cam = { ...S.cam, de: S.tela, link: link || null, daNota: false, nativa: S.cfg.camModo === 'celular' };
  if (link) { const it = itensAtuais().porId.get(link); if (it) { S.ultimaParte = it.num; S.itemId = link; } }
  if (S.cfg.camModo === 'celular') { entradaCamera().click(); return; }
  ir('camera');
}

async function marcarItem(tipo) {
  const it = itensAtuais().porId.get(S.itemId);
  if (!it) return;
  const a = novaAnotacao(it.id);
  a.rascunho = false;
  a.ok = tipo;
  if (tipo === 'na') a.texto = 'Não se aplica';
  await salvarAnot(a);
  // Volta para o roteiro e mostra o item que acabou de ser marcado.
  // Se a parte terminou, abre a parte do próximo pendente.
  const m = marcas();
  const { itens } = itensAtuais();
  const parteFeita = itens.filter((i) => i.num === it.num).every((i) => m[i.id]);
  const prox = proximoPendente(m, it.id);
  if (parteFeita && prox && prox.num !== it.num) {
    S.aberta = prox.num; S.ultimaParte = prox.num; S.recem = 'parte:' + it.num;
  } else {
    S.aberta = it.num; S.ultimaParte = it.num; S.recem = it.id;
  }
  ir('roteiro');
}

function abrirOrganizar(id) {
  const a = anotPorId(id);
  if (!a) return;
  const it = a.itemId ? itensAtuais().porId.get(a.itemId) : null;
  S.org = { id, num: a.parteNum || (it ? it.num : ''), item: a.itemId || (a.livre ? 'livre' : ''), estado: a.estado || '', classe: a.classe || '', parteLaudo: a.parteLaudo || '' };
  ir('organizar');
}

function hojeBR() { const d = new Date(); return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`; }
function abrirEdificio(id) {
  S.escolhaInsp = id;
  S.formElev = null;
  ir('elevadores');
  baixarRemotas(id);
}
async function salvarElevador(e) {
  e.enviado = String(e.idCliente || '').startsWith('demo'); // demonstração nunca é enviada
  const k = S.elevLocais.findIndex((x) => x.id === e.id);
  if (k >= 0) S.elevLocais[k] = e; else S.elevLocais.push(e);
  const j = S.elevadores.findIndex((x) => x.id === e.id);
  if (j >= 0) S.elevadores[j] = e; else S.elevadores.push(e);
  await db.gravar('elevadores', e);
  cacheItens.chave = '';
  agendarSync();
}

const acoes = {
  'ir-inicio': () => { S.formElev = null; ir('inicio'); },
  'alternar-ano': (ano) => { if (!S.anosAbertos) S.anosAbertos = new Set(); if (S.anosAbertos.has(ano)) S.anosAbertos.delete(ano); else S.anosAbertos.add(ano); desenharListaEdificios(); },
  'abrir-edificio': (id) => abrirEdificio(id),
  'novo-elev': () => { S.formElev = { id: '', nome: '', tipo: 'Tração com Casa de Máquinas' }; desenhar(); const c = document.getElementById('elev-nome'); if (c) c.focus(); },
  'editar-elev': (id) => { const e = S.elevadores.find((x) => x.id === id); if (!e) return; S.formElev = { id, nome: e.nome, tipo: e.tipo || 'Tração com Casa de Máquinas' }; desenhar(); },
  'form-elev-tipo': (t) => { S.formElev.tipo = t; desenhar(); },
  'form-elev-cancelar': () => { S.formElev = null; desenhar(); },
  'form-elev-salvar': async () => {
    const f = S.formElev;
    const nome = (f.nome || '').trim();
    const insp = S.inspecoes.find((i) => i.id === S.escolhaInsp);
    if (!nome) { aviso('Escreva o nome do elevador.'); return; }
    if (!insp) return;
    const antigo = f.id ? S.elevadores.find((x) => x.id === f.id) : null;
    const e = antigo ? { ...antigo, nome, tipo: f.tipo } : { id: novoId(), idCliente: insp.idCliente, nome, tipo: f.tipo, dataHora: agoraBR() };
    await salvarElevador(e);
    S.formElev = null;
    aviso(antigo ? 'Elevador atualizado.' : 'Elevador adicionado.');
    desenhar();
  },
  'abrir-troca-elev': () => { S.trocaElev = true; desenhar(); },
  'fechar-troca-elev': () => { S.trocaElev = false; desenhar(); },
  'trocar-elev': async (id) => {
    S.sel = { inspecao: S.sel.inspecao, elevador: id };
    await db.kvGravar('selecao', S.sel);
    S.trocaElev = false;
    cacheItens.chave = '';
    const nx = proximoPendente(marcas(), null);
    S.aberta = nx ? nx.num : '';
    S.ultimaParte = nx ? nx.num : '';
    const e = S.elevadores.find((x) => x.id === id);
    aviso('Agora em ' + (e ? e.nome : 'outro elevador') + '.');
    desenhar();
  },
  'troca-novo-elev': () => { S.trocaElev = false; S.escolhaInsp = S.sel.inspecao; S.formElev = { id: '', nome: '', tipo: 'Tração com Casa de Máquinas' }; ir('elevadores'); },
  'nova-anot-parte': (num) => registrar(null, num),
  'novo-edificio': () => {
    S.novoEdif = { nome: '', endereco: '', qtd: 1, tipo: 'Tração com Casa de Máquinas', servico: '4', inspetor: S.cfg.inspetor || '', fotoId: '' };
    ir('novo-edificio');
  },
  'editar-edificio': (id) => {
    const insp = S.inspecoes.find((i) => i.id === id);
    if (!insp) return;
    const servico = S.tiposServico.find((t) => String(t.id) === String(insp.servicoId)) || S.tiposServico.find((t) => t.nome === insp.tipoServico) || {};
    S.novoEdif = {
      editId: id, nome: insp.nome || '', endereco: insp.endereco || '', enderecoOriginal: insp.endereco || '', enderecoOrigem: insp.enderecoOrigem || '',
      servico: servico.id || insp.servicoId || '4', inspetor: insp.inspetor || '', fotoId: '',
    };
    S.escolhaInsp = id;
    S.menu = false;
    ir('novo-edificio');
  },
  'ne-cancelar': async () => {
    const f = S.novoEdif;
    if (f && f.fotoId) await removerFotoDados(f.fotoId);
    S.novoEdif = null;
    ir('elevadores', false);
  },
  'ne-local': () => {
    const f = S.novoEdif;
    if (!navigator.geolocation) { aviso('Este celular não informa a localização.'); return; }
    f.buscandoLocal = true; desenhar();
    navigator.geolocation.getCurrentPosition((p) => {
      f.buscandoLocal = false;
      f.endereco = `${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`;
      aviso(`Localização marcada (precisão de ${Math.round(p.coords.accuracy)} m).`);
      desenhar();
    }, (e) => {
      f.buscandoLocal = false;
      aviso(e && e.code === 1 ? 'O celular não deixou usar a localização. Libere nas permissões do navegador.' : 'Não deu para pegar a localização agora. Tente de novo perto de uma janela.');
      desenhar();
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  },
  'ne-menos': () => { S.novoEdif.qtd = Math.max(1, S.novoEdif.qtd - 1); desenhar(); },
  'ne-mais': () => { S.novoEdif.qtd = Math.min(20, S.novoEdif.qtd + 1); desenhar(); },
  'ne-tipo': (t) => { S.novoEdif.tipo = t; desenhar(); },
  'ne-servico': (id) => { S.novoEdif.servico = id; desenhar(); },
  'ne-foto': () => { S.capturaEdificio = true; entradaCamera().click(); },
  'ne-salvar': async () => {
    const f = S.novoEdif;
    const nome = (f.nome || '').trim();
    if (!nome) { aviso('Escreva o nome do edifício.'); return; }
    const demo = !api.configurado();
    const servico = S.tiposServico.find((t) => String(t.id) === String(f.servico)) || {};
    const endereco = (f.endereco || '').trim();
    if (f.editId) {
      const atual = S.inspecoes.find((i) => i.id === f.editId);
      if (!atual) { ir('inicio'); return; }
      let l = S.inspLocais.find((i) => i.id === f.editId);
      if (!l) { l = { ...atual }; S.inspLocais.push(l); }
      const doServicoSemMudar = f.enderecoOrigem === 'servico' && endereco === f.enderecoOriginal;
      Object.assign(l, {
        nome, endereco, enderecoOrigem: endereco ? (doServicoSemMudar ? 'servico' : 'inspecao') : '', enderecoEditado: !doServicoSemMudar,
        servicoId: f.servico, tipoServico: servico.nome || l.tipoServico || '', inspetor: (f.inspetor || '').trim(),
        enviado: demo || inspDemo(l.id), demo: demo || inspDemo(l.id), alteradoEm: Date.now(),
      });
      if (f.fotoId) {
        const meta = S.fotos.get(f.fotoId);
        if (meta) { meta.inspecaoId = l.id; meta.nome = `${l.id}.Foto_Edificio.${hhmmss()}.jpg`; await db.gravar('fotos', meta); }
        l.fotoLocal = f.fotoId;
        delete S.miniEdif[l.id];
        await db.kvGravar('miniEdif', S.miniEdif);
      }
      const k = S.inspecoes.indexOf(atual);
      if (k >= 0) S.inspecoes[k] = l;
      await db.gravar('inspecoes', l);
      S.novoEdif = null;
      agendarSync();
      aviso('Edifício atualizado.');
      ir('elevadores', false);
      return;
    }
    const insp = {
      id: novoId(), idCliente: demo ? 'demo-' + novoId() : novoId(), nome, data: hojeBR(), inspetor: (f.inspetor || '').trim(),
      servicoId: f.servico, tipoServico: servico.nome || '', foto: '', fotoLocal: f.fotoId || '', enviado: demo, demo,
      endereco, enderecoOrigem: endereco ? 'inspecao' : '', alteradoEm: Date.now(),
    };
    if (insp.inspetor && insp.inspetor !== S.cfg.inspetor) { S.cfg.inspetor = insp.inspetor; await db.kvGravar('cfg', S.cfg); }
    if (f.fotoId) {
      const meta = S.fotos.get(f.fotoId);
      if (meta) { meta.inspecaoId = insp.id; meta.nome = `${insp.id}.Foto_Edificio.${hhmmss()}.jpg`; await db.gravar('fotos', meta); }
    }
    S.inspLocais.push(insp);
    S.inspecoes.push(insp);
    await db.gravar('inspecoes', insp);
    for (let k = 1; k <= f.qtd; k++) {
      const e = { id: novoId(), idCliente: insp.idCliente, nome: f.qtd === 1 ? 'Elevador 1' : `Elevador ${k}`, tipo: f.tipo, dataHora: agoraBR(), enviado: demo };
      S.elevLocais.push(e);
      S.elevadores.push(e);
      await db.gravar('elevadores', e);
    }
    S.novoEdif = null;
    S.anosAbertos = null;
    agendarSync();
    aviso('Edifício cadastrado. Confira os nomes dos elevadores.');
    S.escolhaInsp = insp.id;
    ir('elevadores', false);
  },
  'salvar-parte': async () => {
    const a = anotPorId(S.editId);
    a.rascunho = false;
    await salvarAnot(a);
    S.aberta = a.parteNum;
    aviso('Anotação salva em ' + (NOMES_PARTES[a.parteNum] || 'parte') + '.');
    ir('roteiro', false);
  },
  'ir-roteiro': () => { if (!S.sel.elevador) { ir('inicio'); return; } ir('roteiro'); },
  'ir-inbox': () => { S.selecionando = false; S.marcados.clear(); ir('inbox'); },
  'ir-config': () => ir('config'),
  'abrir-menu': () => { S.menu = true; history.pushState({ t: 'menu' }, ''); desenhar(); },
  'fechar-menu': () => fecharMenu(),
  'menu-ir': (destino) => {
    S.menu = false;
    if (history.state && history.state.t === 'menu') history.replaceState({ t: 'base' }, '');
    if (destino === 'inicio') acoes['ir-inicio']();
    else if (destino === 'elevadores') { S.escolhaInsp = S.sel.inspecao || S.escolhaInsp; S.formElev = null; ir('elevadores'); }
    else if (destino === 'roteiro') acoes['ir-roteiro']();
    else if (destino === 'inbox') acoes['ir-inbox']();
    else if (destino === 'config') acoes['ir-config']();
  },
  'atualizar-lista': async () => {
    if (!navigator.onLine) { aviso('Sem internet agora.'); return; }
    aviso('Atualizando…');
    try { await baixarConfig(); aviso('Lista atualizada.'); } catch (e) { aviso('Não deu para atualizar: ' + e.message); }
    desenhar();
  },
  'escolher-elev': async (id) => {
    S.sel = { inspecao: S.escolhaInsp, elevador: id };
    await db.kvGravar('selecao', S.sel);
    cacheItens.chave = '';
    const nx = proximoPendente(marcas(), null);
    S.aberta = nx ? nx.num : '';
    S.ultimaParte = nx ? nx.num : '';
    ir('roteiro');
    baixarRemotas(S.sel.inspecao);
  },
  'alternar-parte': (num) => { S.aberta = S.aberta === num ? '' : num; desenhar(); },
  'abrir-item': (id) => { const it = itensAtuais().porId.get(id); S.itemId = id; if (it) { S.aberta = it.num; S.ultimaParte = it.num; } ir('item'); },
  'foto-item': (id) => registrar(id),
  'marcar': (tipo) => marcarItem(tipo),
  'desmarcar': async (id) => { const a = anotPorId(id); if (a) await excluirAnot(a); desenhar(); },
  'registrar': () => registrar(null),

  'cam-fechar': async () => {
    const a = anotPorId(S.editId);
    if (S.cam.daNota) { ir('nota', false); return; }
    if (a && a.fotos.length) {
      if (!(await perguntar(`Descartar ${plural(a.fotos.length, 'foto', 'fotos')} deste registro?`, 'Descartar', 'Continuar', true))) return;
      await excluirAnot(a);
    } else if (a) {
      S.anot = S.anot.filter((x) => x !== a);
    }
    ir(S.cam.de || 'roteiro', false);
  },
  'cam-soltar': () => definirDestino(null, null),
  'cam-destino': () => {
    const a = anotPorId(S.editId);
    const it = S.cam.link ? itensAtuais().porId.get(S.cam.link) : null;
    S.camDest = { aberto: true, parte: it ? it.num : (a && a.livre && a.parteNum) || null };
    desenharDestinoCamera();
  },
  'cam-dest-fechar': () => { S.camDest = { aberto: false, parte: null }; desenharDestinoCamera(); },
  'cam-dest-parte': (num) => { S.camDest.parte = num; desenharDestinoCamera(); },
  'cam-dest-partes': () => { S.camDest.parte = null; desenharDestinoCamera(); },
  'cam-dest-item': (id) => definirDestino(id, null),
  'cam-dest-livre': (num) => definirDestino(null, num),
  'cam-dest-nenhum': () => definirDestino(null, null),
  'cam-disparar': async () => {
    const a = anotPorId(S.editId);
    if (!a) return;
    if (a.fotos.length >= MAX_FOTOS) { aviso(`Limite de ${MAX_FOTOS} fotos. Toque em Pronto.`); return; }
    if (!S.cam.pronta) { aviso('A câmera ainda não está pronta.'); return; }
    const f = document.getElementById('flash');
    if (f) { f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
    try {
      const v = document.getElementById('video');
      const foto = await cam.fotografar(v);
      await adicionarFoto(a, foto.blob, { w: foto.w, h: foto.h });
      atualizarCamera();
    } catch (e) { aviso('Não deu para tirar a foto: ' + e.message); }
  },
  'cam-pronto': () => {
    const a = anotPorId(S.editId);
    if (!a || !a.fotos.length) { aviso('Tire pelo menos uma foto.'); return; }
    ir('nota', false);
  },
  'cam-nativa': () => { S.cam.nativa = true; entradaCamera().click(); },
  'cam-galeria': () => { entradaGaleria().click(); },
  'cam-lanterna': async () => { S.cam.lanterna = await cam.alternarLanterna(); atualizarCamera(); },

  'foto-principal': async (id) => {
    const a = anotPorId(S.tela === 'organizar' ? S.org.id : S.editId);
    if (!a) return;
    a.fotos = [id, ...a.fotos.filter((x) => x !== id)];
    await salvarAnot(a);
    desenhar();
  },
  'foto-remover': async (id) => {
    const a = anotPorId(S.tela === 'organizar' ? S.org.id : S.editId);
    if (!a) return;
    if (!(await perguntar('Remover esta foto?', 'Remover', 'Cancelar', true))) return;
    a.fotos = a.fotos.filter((x) => x !== id);
    await removerFotoDados(id);
    await salvarAnot(a);
    desenhar();
  },
  'nota-mais': () => {
    const a = anotPorId(S.editId);
    if (!a) return;
    S.cam = { ...S.cam, daNota: true, link: a.itemId };
    if (S.cfg.camModo === 'celular') { entradaCamera().click(); return; }
    ir('camera', false);
  },
  'destaque': async () => { const a = anotPorId(S.editId); a.destaque = !a.destaque; await salvarAnot(a); desenhar(); },
  'estado': async (k) => { const a = anotPorId(S.editId); a.estado = a.estado === k ? '' : k; if (a.estado !== 'irr') a.classe = ''; await salvarAnot(a); desenhar(); },
  'classe': async (k) => { const a = anotPorId(S.editId); a.classe = a.classe === k ? '' : k; await salvarAnot(a); desenhar(); },
  'salvar-item': async () => {
    const a = anotPorId(S.editId);
    a.rascunho = false;
    await salvarAnot(a);
    S.itemId = a.itemId;
    aviso('Anotação salva no item.');
    ir('item', false);
  },
  'salvar-depois': async () => {
    const a = anotPorId(S.editId);
    a.rascunho = false;
    await salvarAnot(a);
    aviso('Guardado em A organizar. Siga a inspeção.');
    const volta = ['inbox', 'item'].includes(S.cam.de) ? S.cam.de : 'roteiro';
    ir(volta, false);
  },
  'organizar-agora': async () => {
    const a = anotPorId(S.editId);
    a.rascunho = false;
    await salvarAnot(a);
    abrirOrganizar(a.id);
  },
  'nota-concluir': async () => {
    const a = anotPorId(S.editId);
    await salvarAnot(a);
    if (S.voltarDaEdicao === 'organizar' && S.org) { ir('organizar', false); return; }
    if (S.voltarDaEdicao === 'roteiro') { S.aberta = a.parteNum || S.aberta; ir('roteiro', false); return; }
    if (a.itemId) { S.itemId = a.itemId; ir('item', false); return; }
    ir('inbox', false);
  },
  'editar-anot': (id) => { S.voltarDaEdicao = S.tela; S.editId = id; ir('nota'); },

  'alternar-selecao': () => { S.selecionando = !S.selecionando; S.marcados.clear(); desenhar(); },
  'marcar-reg': (id) => { if (S.marcados.has(id)) S.marcados.delete(id); else S.marcados.add(id); desenhar(); },
  'juntar': async () => {
    const lista = aOrganizar().filter((a) => S.marcados.has(a.id));
    const total = lista.reduce((s, a) => s + a.fotos.length, 0);
    if (lista.length < 2) { aviso('Marque 2 ou mais registros.'); return; }
    if (total > MAX_FOTOS) { aviso(`Passa de ${MAX_FOTOS} fotos. Marque menos registros.`); return; }
    const [alvo, ...outros] = lista;
    for (const o of outros) {
      for (const id of o.fotos) { const f = S.fotos.get(id); if (f) { f.anotId = alvo.id; await db.gravar('fotos', f); } }
      alvo.fotos = alvo.fotos.concat(o.fotos);
      if (o.texto) alvo.texto = [alvo.texto, o.texto].filter(Boolean).join(' / ');
      if (!alvo.estado && o.estado) alvo.estado = o.estado;
      o.fotos = [];
      await excluirAnot(o);
    }
    await salvarAnot(alvo);
    S.selecionando = false;
    S.marcados.clear();
    aviso(`${lista.length} registros viraram um só, com ${plural(total, 'foto', 'fotos')}.`);
    desenhar();
  },
  'organizar': (id) => abrirOrganizar(id),
  'org-parte': (num) => { S.org.num = num; S.org.item = ''; S.org.parteLaudo = PARTE_LAUDO_PADRAO[num] || ''; S.ultimaParte = num; desenhar(); },
  'org-trocar': () => { S.org.num = ''; S.org.item = ''; desenhar(); },
  'org-item': (id) => { S.org.item = id; if (id === 'livre' && !S.org.parteLaudo) S.org.parteLaudo = PARTE_LAUDO_PADRAO[S.org.num] || ''; desenhar(); },
  'org-parte-laudo': (p) => { S.org.parteLaudo = p; desenhar(); },
  'org-estado': (k) => { S.org.estado = S.org.estado === k ? '' : k; if (S.org.estado !== 'irr') S.org.classe = ''; desenhar(); },
  'org-classe': (k) => { S.org.classe = S.org.classe === k ? '' : k; desenhar(); },
  'org-salvar': async () => {
    const o = S.org;
    if (!o.num) { aviso('Escolha a parte do elevador.'); return; }
    if (!o.item) { aviso('Escolha a verificação.'); return; }
    const a = anotPorId(o.id);
    const it = o.item !== 'livre' ? itensAtuais().porId.get(o.item) : null;
    a.itemId = it ? it.id : null;
    a.livre = !it;
    a.parteNum = o.num;
    a.parteLaudo = it ? it.parteElevador : o.parteLaudo;
    a.estado = o.estado;
    a.classe = o.classe;
    await salvarAnot(a);
    S.ultimaParte = o.num;
    aviso(`Salvo em ${NOMES_PARTES[o.num] || o.num} › ${it ? it.curto : 'anotação livre'}.`);
    S.org = null;
    ir(aOrganizar().length ? 'inbox' : 'roteiro', false);
  },
  'org-excluir': async () => {
    const a = anotPorId(S.org.id);
    if (!a || !(await perguntar('Excluir este registro e as fotos dele?', 'Excluir', 'Cancelar', true))) return;
    await excluirAnot(a);
    S.org = null;
    aviso('Registro excluído.');
    ir('inbox', false);
  },

  'sync-agora': () => { if (!navigator.onLine) { aviso('Sem internet agora.'); return; } sincronizar(); },
  'cfg-cam': async (modo) => { S.cfg.camModo = modo; await db.kvGravar('cfg', S.cfg); desenhar(); },
  'verificar-app': () => verificarAtualizacao(),
  'atualizar-app': () => atualizarApp(),
  'cfg-foto': async (t) => { S.cfg.fotoTamanho = t; await db.kvGravar('cfg', S.cfg); desenhar(); },
  'cfg-salvar': async () => {
    S.cfg.url = document.getElementById('cfg-url').value.trim();
    S.cfg.chave = document.getElementById('cfg-chave').value.trim();
    S.cfg.inspetor = document.getElementById('cfg-inspetor').value.trim();
    await db.kvGravar('cfg', S.cfg);
    api.configurar(S.cfg);
    aviso('Salvo.');
    if (api.configurado() && navigator.onLine) {
      try { await baixarConfig(); aviso('Conectado. Lista de inspeções atualizada.'); } catch (e) { aviso('Salvo, mas não conectou: ' + e.message); }
      if (S.sel.inspecao === 'demo') { S.sel = { inspecao: '', elevador: '' }; await db.kvGravar('selecao', S.sel); }
    }
    desenhar();
  },
  'cfg-testar': async () => {
    const url = document.getElementById('cfg-url').value.trim();
    const chave = document.getElementById('cfg-chave').value.trim();
    if (!chave) { aviso('Digite a chave de acesso primeiro.'); return; }
    api.configurar({ url, chave });
    try { await api.chamar('ping'); aviso('Conexão funcionando.'); } catch (e) { aviso('Falhou: ' + e.message); }
    api.configurar(S.cfg);
  },
  'cfg-limpar': async () => {
    const enviadas = [...S.fotos.values()].filter((f) => f.enviada);
    if (!enviadas.length) { aviso('Nenhuma foto enviada para apagar.'); return; }
    if (!(await perguntar(`Apagar do celular ${plural(enviadas.length, 'foto já enviada', 'fotos já enviadas')}? Elas continuam no Drive.`, 'Apagar', 'Cancelar', true))) return;
    for (const f of enviadas) await db.apagar('blobs', f.id);
    aviso('Fotos apagadas do celular. As miniaturas continuam.');
    mostrarEspaco();
  },
};

async function fotoDoEdificio(arquivo) {
  const blob = await prepararFoto(arquivo);
  const d = await cam.dimensoes(blob);
  const thumb = await cam.miniatura(blob).catch(() => null);
  const antigo = S.novoEdif && S.novoEdif.fotoId;
  if (antigo) await removerFotoDados(antigo);
  const meta = { id: 'edif-' + novoId() + novoId(), anotId: null, destino: 'edificio', inspecaoId: '', nome: '', w: d.w, h: d.h, tamanho: blob.size, enviada: false, path: '', criadoEm: Date.now() };
  await db.gravarFoto(meta, blob, thumb);
  S.fotos.set(meta.id, meta);
  if (thumb) miniaturas.set(meta.id, URL.createObjectURL(thumb));
  if (S.novoEdif) S.novoEdif.fotoId = meta.id;
  desenhar();
}
async function arquivosEscolhidos(ev) {
  const arquivos = [...(ev.target.files || [])];
  ev.target.value = '';
  if (S.capturaEdificio) { S.capturaEdificio = false; if (arquivos[0]) await fotoDoEdificio(arquivos[0]); return; }
  if (!arquivos.length) return;
  const a = anotPorId(S.editId);
  if (!a) return;
  let n = 0;
  for (const f of arquivos) {
    if (a.fotos.length >= MAX_FOTOS) { aviso(`Só cabem ${MAX_FOTOS} fotos por registro.`); break; }
    if (await adicionarFoto(a, f)) n++;
  }
  if (S.tela === 'camera') { atualizarCamera(); if (n) aviso(plural(n, 'foto adicionada', 'fotos adicionadas') + '.'); return; }
  ir('nota', false);
}

// ---------- Início ----------
async function iniciar() {
  raiz = document.getElementById('app');
  desenhar();
  await db.abrir();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const padrao = (window.APP_CONFIG && window.APP_CONFIG.apiUrl) || '';
  S.cfg = { url: padrao, chave: '', camModo: 'app', ...(await db.kvLer('cfg', {})) };
  if (!S.cfg.url) S.cfg.url = padrao;
  api.configurar(S.cfg);
  S.exclusoes = new Set(await db.kvLer('exclusoes', []));
  S.elevLocais = await db.todos('elevadores');
  S.inspLocais = await db.todos('inspecoes');
  S.miniEdif = await db.kvLer('miniEdif', {});

  const conf = await db.kvLer('config', null);
  if (conf) {
    S.checklist = conf.checklist && conf.checklist.length ? conf.checklist : SEED_CHECKLIST;
    S.inspecoes = mesclarInspecoes(conf.inspecoes || [], conf.baixadoEm || 0);
    S.elevadores = mesclarElevadores(conf.elevadores || []);
    if (conf.tiposElevador && conf.tiposElevador.length) S.tiposElevador = conf.tiposElevador;
    if (conf.tiposServico && conf.tiposServico.length) S.tiposServico = conf.tiposServico;
    S.baixadoEm = conf.baixadoEm || 0;
    S.formatoConfig = conf.formato || 0;
  }
  if (!api.configurado()) {
    // Demonstração só quando o checklist vem junto com o app (versão de teste).
    S.inspecoes = SEED_CHECKLIST.length ? DEMO.inspecoes.concat(S.inspLocais.filter((i) => i.demo)) : [];
    S.elevadores = SEED_CHECKLIST.length ? DEMO.elevadores.concat(S.elevLocais.filter((e) => String(e.idCliente || '').startsWith('demo'))) : [];
  }

  S.anot = await db.todos('anotacoes');
  for (const f of await db.todos('fotos')) S.fotos.set(f.id, f);
  // Rascunhos que ficaram pela metade (app fechou no meio) vão para A organizar.
  for (const a of S.anot) {
    a.fotos = a.fotos.filter((id) => S.fotos.has(id));
    if (a.rascunho && a.fotos.length) { a.rascunho = false; await db.gravar('anotacoes', a); }
  }
  S.anot = S.anot.filter((a) => !(a.rascunho && !a.fotos.length));
  S.remotas = await db.todos('remotas');

  S.sel = await db.kvLer('selecao', { inspecao: '', elevador: '' });
  const okSel = S.inspecoes.some((i) => i.id === S.sel.inspecao) && S.elevadores.some((e) => e.id === S.sel.elevador);
  if (!okSel) S.sel = { inspecao: '', elevador: '' };
  S.escolhaInsp = S.sel.inspecao;

  raiz.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]');
    if (!el || !raiz.contains(el)) return;
    const f = acoes[el.dataset.a];
    if (f) { ev.preventDefault(); f(el.dataset.id); }
  });
  document.getElementById('toast').addEventListener('click', (ev) => { const el = ev.target.closest('[data-a]'); if (el && acoes[el.dataset.a]) acoes[el.dataset.a](el.dataset.id); });
  raiz.addEventListener('input', (ev) => {
    const id = ev.target.id;
    if (id === 'busca') { S.busca = ev.target.value; desenharListaEdificios(); return; }
    if (id === 'elev-nome' && S.formElev) { S.formElev.nome = ev.target.value; return; }
    if (id === 'ne-nome' && S.novoEdif) { S.novoEdif.nome = ev.target.value; return; }
    if (id === 'ne-inspetor' && S.novoEdif) { S.novoEdif.inspetor = ev.target.value; return; }
    if (id === 'ne-endereco' && S.novoEdif) { S.novoEdif.endereco = ev.target.value; return; }
    if (ev.target.id === 'texto') {
      const a = anotPorId(S.editId);
      if (a) { a.texto = ev.target.value; clearTimeout(timersTexto.get(a.id)); timersTexto.set(a.id, setTimeout(() => salvarAnot(a), 600)); }
    }
  });
  raiz.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'elev-nome') acoes['form-elev-salvar'](); });
  entradaCamera().addEventListener('change', arquivosEscolhidos);
  entradaGaleria().addEventListener('change', arquivosEscolhidos);
  window.addEventListener('online', () => { desenharSelo(); agendarSync(500); });
  window.addEventListener('offline', desenharSelo);
  window.addEventListener('popstate', () => { if (ignorarPop) { ignorarPop = false; return; } voltar(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) agendarSync(800); else if (S.tela === 'camera') cam.fechar(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.tela === 'camera') iniciarCamera(); });

  if (S.sel.elevador) {
    const nx = proximoPendente(marcas(), null);
    S.aberta = nx ? nx.num : '';
    S.ultimaParte = nx ? nx.num : '';
    ir('roteiro', false);
  } else {
    ir('inicio', false);
  }

  if (api.configurado() && navigator.onLine) {
    // Lista baixada por uma versão antiga do servidor (sem foto e endereço): baixa de novo agora.
    if (!S.baixadoEm || Date.now() - S.baixadoEm > 6 * 3600 * 1000 || S.formatoConfig !== FORMATO_CONFIG) {
      baixarConfig().then(() => { if (['inicio', 'roteiro', 'elevadores'].includes(S.tela)) desenhar(); }).catch(() => {});
    } else {
      baixarMiniaturas();
    }
    if (S.sel.inspecao) baixarRemotas(S.sel.inspecao);
    agendarSync(1200);
  }
}

let novaVersaoPronta = false;
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const tinhaVersao = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinhaVersao || novaVersaoPronta) return;
    novaVersaoPronta = true;
    if (['inicio', 'elevadores', 'carregando'].includes(S.tela)) location.reload();
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
iniciar().catch((e) => {
  document.getElementById('app').innerHTML = `<div class="pad"><div class="aviso erro">O app não conseguiu abrir: ${esc(e.message || e)}</div></div>`;
});
