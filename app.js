/* Meu dinheiro — app web instalável (PWA). Tudo fica no localStorage deste aparelho. */
'use strict';

const VERSAO = '1.0.0';
const CHAVE = 'meudinheiro:v1';
const TIPOS = ['Variável', 'Fixo', 'Parcela', 'Entrada', 'Recebimento', 'Investimento'];
const ENTRA = (t) => t === 'Entrada' || t === 'Recebimento';

/* ---------------- utilidades ---------------- */
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const deISO = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const hojeISO = () => iso(new Date());
const mesDe = (s) => (s ? s.slice(0, 7) : '');
const dm = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '');
const r2 = (v) => Math.round(v * 100) / 100;
const fmt2 = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2});
const fmt0 = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0});
const brl = (v) => fmt2.format(v || 0);
const brl0 = (v) => fmt0.format(v || 0);
const n0 = (v) => new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 0}).format(v);
const n1 = (v) => new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 1}).format(v);
const cls = (pct) => (pct >= 100 ? 'bad' : pct >= 80 ? 'warn' : 'ok');
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const rotuloMes = (m) => `${MES3[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}`;
const addMeses = (s, n) => {
  const y = +s.slice(0, 4), m = +s.slice(5, 7) - 1 + n, dia = +s.slice(8, 10);
  const ult = new Date(y, m + 1, 0).getDate();
  return iso(new Date(y, m, Math.min(dia, ult)));
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
const span = (t, c) => el('span', {class: c}, t);
const vazio = (msg) => el('p', {class: 'empty'}, msg);

/* ---------------- dados ---------------- */
function padrao() {
  const h = new Date();
  return {
    versao: 1,
    config: {
      saldoInicial: 0,
      saldoData: iso(new Date(h.getFullYear(), h.getMonth(), 1)),
      metaGuardar: 0,
      cartoes: [],
      formas: ['Débito/PIX', 'Boleto', 'Conta'],
      categorias: ['Alimentação', 'Mercado', 'Transporte', 'Lazer', 'Compras', 'Viagem', 'Cuidados pessoais', 'Saúde', 'Educação',
        'Assinaturas', 'Seguros', 'Contas da casa', 'Moradia', 'Tarifas', 'Investimento', 'Salário', 'Outras entradas', 'Outros'],
      pessoas: ['Eu'],
      limites: []
    },
    lancamentos: [],
    faturas: []
  };
}
let DB = carregar();
function carregar() {
  try {
    const t = localStorage.getItem(CHAVE);
    if (!t) return padrao();
    return normalizar(JSON.parse(t));
  } catch (e) { console.error(e); return padrao(); }
}
function normalizar(o) {
  const p = padrao();
  if (!o || typeof o !== 'object') return p;
  const c = Object.assign({}, p.config, o.config || {});
  c.cartoes = Array.isArray(c.cartoes) ? c.cartoes.filter((x) => x && x.nome).map((x) => ({nome: String(x.nome), fecha: +x.fecha || null, vence: +x.vence || 1})) : [];
  for (const k of ['formas', 'categorias', 'pessoas']) c[k] = Array.isArray(c[k]) ? c[k].map(String).filter(Boolean) : p.config[k];
  if (!c.pessoas.includes('Eu')) c.pessoas.unshift('Eu');
  c.limites = Array.isArray(c.limites) ? c.limites.filter((x) => x && x.categoria).map((x) => ({categoria: String(x.categoria), teto: +x.teto || 0})) : [];
  c.saldoInicial = +c.saldoInicial || 0; c.metaGuardar = +c.metaGuardar || 0;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.saldoData || '')) c.saldoData = p.config.saldoData;
  const lanc = (Array.isArray(o.lancamentos) ? o.lancamentos : []).filter((l) => l && /^\d{4}-\d{2}-\d{2}$/.test(l.data || '')).map((l) => ({
    id: l.id || uid(), data: l.data, descricao: String(l.descricao || ''), valor: +l.valor || 0, categoria: String(l.categoria || 'Outros'),
    tipo: TIPOS.includes(l.tipo) ? l.tipo : 'Variável', forma: String(l.forma || 'Débito/PIX'), quem: String(l.quem || 'Eu'),
    situacao: l.situacao === 'Previsto' ? 'Previsto' : 'Realizado', venc: /^\d{4}-\d{2}-\d{2}$/.test(l.venc || '') ? l.venc : '',
    obs: String(l.obs || ''), conferido: !!l.conferido, serie: l.serie || ''
  }));
  const fat = (Array.isArray(o.faturas) ? o.faturas : []).filter((f) => f && f.cartao && f.vencimento).map((f) => ({cartao: String(f.cartao), vencimento: f.vencimento, total: +f.total || 0}));
  return {versao: 1, config: c, lancamentos: lanc, faturas: fat};
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(DB)); }
  catch (e) { alert('Não consegui guardar os dados neste aparelho (espaço cheio?). Baixe um backup em Ajustes.'); }
  render();
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------------- regras ---------------- */
const cartaoDe = (forma) => DB.config.cartoes.find((c) => c.nome === forma);
function fechaDe(c) { return c.fecha || ((c.vence + 20) % 28) + 1; }
// Compra antes do dia de fechamento: fatura do mês. A partir dele: fatura do mês seguinte.
function vencimentoCartao(data, c) {
  const F = fechaDe(c), V = c.vence;
  const d = deISO(data);
  let y = d.getFullYear(), m = d.getMonth();
  if (d.getDate() >= F) m += 1;
  if (V <= F) m += 1;
  const ult = new Date(y, m + 1, 0).getDate();
  return iso(new Date(y, m, Math.min(V, ult)));
}
function vencimento(l) {
  if (l.venc) return l.venc;
  const c = cartaoDe(l.forma);
  return c ? vencimentoCartao(l.data, c) : l.data;
}
// Linhas com os campos calculados (como as colunas Vencimento, Mês gasto e Mês caixa da planilha).
function linhas() {
  return DB.lancamentos.map((l) => {
    const v = vencimento(l);
    return Object.assign({}, l, {vencimento: v, mes_gasto: mesDe(l.data), mes_caixa: mesDe(v)});
  });
}

/* ---------------- cálculos ---------------- */
function calcular() {
  const L = linhas();
  const lim = DB.config.limites;
  const teto = lim.reduce((s, r) => s + r.teto, 0);
  const h = new Date(); const hoje = iso(h);
  const mes = mesDe(hoje); const ano = h.getFullYear();
  const meuVar = (r) => r.quem === 'Eu' && r.tipo === 'Variável';

  const gastoMes = new Map();
  for (const r of L) if (meuVar(r)) gastoMes.set(r.mes_gasto, (gastoMes.get(r.mes_gasto) || 0) + r.valor);
  const gastoCatMes = (cat, m) => L.filter((r) => meuVar(r) && r.categoria === cat && r.mes_gasto === m).reduce((s, r) => s + r.valor, 0);

  // resumo do mês
  const fimMes = new Date(h.getFullYear(), h.getMonth() + 1, 0);
  const diasRest = Math.max(1, Math.round((fimMes - new Date(h.getFullYear(), h.getMonth(), h.getDate())) / 864e5) + 1);
  const variaveis = gastoMes.get(mes) || 0;
  const resumo = {mes, rotulo: `${MESES[h.getMonth()]} de ${ano}`, teto_total: teto, variaveis, disponivel: teto - variaveis,
    por_semana: Math.max(0, teto - variaveis) / Math.max(1, diasRest / 7)};

  const tetosMes = lim.map((l) => {
    const gasto = gastoCatMes(l.categoria, mes);
    return {categoria: l.categoria, teto: l.teto, gasto, disponivel: l.teto - gasto, pct: l.teto ? Math.round(gasto / l.teto * 100) : (gasto ? 100 : 0)};
  });

  // semana
  const dow = (h.getDay() + 6) % 7;
  const seg = new Date(h.getFullYear(), h.getMonth(), h.getDate() - dow);
  const sA = iso(seg), sB = iso(new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + 6));
  const semana = L.filter((r) => meuVar(r) && r.data >= sA && r.data <= sB).reduce((s, r) => s + r.valor, 0);

  const ultimos = L.filter((r) => r.tipo === 'Variável').sort((x, y) => (y.data > x.data ? 1 : y.data < x.data ? -1 : 0)).slice(0, 6);

  // caixa: cada entrada e saída na data em que cai na conta
  const base = DB.config.saldoData;
  const fimHorizonte = iso(new Date(Math.max(new Date(ano, 11, 31), new Date(h.getFullYear(), h.getMonth() + 3, 0))));
  const m = new Map();
  for (const r of L) {
    if (r.vencimento < base || r.vencimento > fimHorizonte) continue;
    let sinal = 0;
    if (ENTRA(r.tipo)) sinal = 1;
    else if (r.tipo === 'Investimento') sinal = -1;
    else if (r.quem === 'Eu' || r.situacao === 'Realizado') sinal = -1;
    if (!sinal) continue;
    const nome = sinal < 0 && cartaoDe(r.forma) ? `Fatura ${r.forma}` : r.descricao;
    const k = r.vencimento + '|' + nome + '|' + sinal;
    if (!m.has(k)) m.set(k, {data: r.vencimento, nome, valor: 0, tipo: sinal > 0 ? 'entrada' : 'saida'});
    m.get(k).valor += sinal * r.valor;
  }
  // previsão do dia a dia: o que ainda cabe no limite, dividido pelos dias que restam
  const principal = DB.config.cartoes[0];
  if (teto > 0) {
    const d0 = deISO(hoje < base ? base : hoje);
    for (let d = new Date(d0); iso(d) <= fimHorizonte; d.setDate(d.getDate() + 1)) {
      const mm = mesDe(iso(d));
      const fim = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      const ini = (d.getMonth() === d0.getMonth() && d.getFullYear() === d0.getFullYear()) ? d0.getDate() : 1;
      const restantes = fim.getDate() - ini + 1;
      const venc = principal ? vencimentoCartao(iso(d), principal) : iso(d);
      if (venc > fimHorizonte) continue;
      const k = venc + '|reserva';
      if (!m.has(k)) m.set(k, {data: venc, nome: principal ? `Fatura ${principal.nome}: gastos do dia a dia previstos` : 'Gastos do dia a dia previstos', valor: 0, tipo: 'reserva'});
      m.get(k).valor -= Math.max(0, teto - (gastoMes.get(mm) || 0)) / restantes;
    }
  }
  const caixaItens = [...m.values()].map((o) => Object.assign(o, {valor: r2(o.valor)})).filter((o) => o.valor !== 0)
    .sort((x, y) => (x.data < y.data ? -1 : x.data > y.data ? 1 : x.tipo === 'reserva' ? 1 : -1));

  // período do caixa
  const virou = h.getDate() >= 25;
  const p0 = virou ? new Date(h.getFullYear(), h.getMonth(), 25) : new Date(h.getFullYear(), h.getMonth(), 1);
  const p1 = virou ? new Date(h.getFullYear(), h.getMonth() + 2, 0) : new Date(h.getFullYear(), h.getMonth() + 1, 0);
  const saldoAntes = (dia) => DB.config.saldoInicial + caixaItens.filter((i) => i.data < dia).reduce((s, i) => s + i.valor, 0);
  let saldo = saldoAntes(iso(p0));
  const caixaDiario = [];
  for (let d = new Date(p0); d <= p1; d.setDate(d.getDate() + 1)) {
    const dia = iso(d);
    const its = caixaItens.filter((i) => i.data === dia);
    const entradas = its.filter((i) => i.valor > 0).reduce((s, i) => s + i.valor, 0);
    const saidas = -its.filter((i) => i.valor < 0).reduce((s, i) => s + i.valor, 0);
    saldo += entradas - saidas;
    caixaDiario.push({data: dia, entradas, saidas, saldo});
  }
  const caixaSemanal = [];
  saldo = saldoAntes(iso(p0));
  const dias = Math.round((p1 - p0) / 864e5) + 1, tam = Math.floor(dias / 4);
  for (let n = 0; n < 4; n++) {
    const a = new Date(p0.getFullYear(), p0.getMonth(), p0.getDate() + n * tam);
    const b = n < 3 ? new Date(a.getFullYear(), a.getMonth(), a.getDate() + tam - 1) : new Date(p1);
    const A = iso(a), B = iso(b);
    const its = caixaItens.filter((i) => i.data >= A && i.data <= B);
    const gasto = L.filter((r) => meuVar(r) && r.data >= A && r.data <= B).reduce((s, r) => s + r.valor, 0);
    const entradas = its.filter((i) => i.valor > 0).reduce((s, i) => s + i.valor, 0);
    const pagamentos = -its.filter((i) => i.valor < 0 && i.tipo !== 'reserva').reduce((s, i) => s + i.valor, 0);
    const reserva = -its.filter((i) => i.tipo === 'reserva').reduce((s, i) => s + i.valor, 0);
    const inicio = saldo; saldo = saldo + entradas - pagamentos - reserva;
    caixaSemanal.push({numero: n + 1, semana: A, fim: B, rotulo: `${dm(A)} a ${dm(B)}`, saldo_inicio: inicio, entradas, pagamentos, reserva, gasto, saldo_fim: saldo});
  }
  const saldoHoje = DB.config.saldoInicial + caixaItens.filter((i) => i.tipo !== 'reserva' && i.data <= hoje).reduce((s, i) => s + i.valor, 0);
  const proximo = caixaItens.find((i) => i.data > hoje && i.valor < 0 && i.tipo !== 'reserva');

  // ano (o que a pessoa escolheu na Análise)
  const anoA = anoSel || ano;
  // Sobra do mês: entradas menos fixos, parcelas, investimento e o maior valor entre o limite do dia a dia e o já gasto.
  const sobraMes = (mm) => {
    const doMes = L.filter((r) => r.mes_caixa === mm);
    const soma = (f) => doMes.filter(f).reduce((s, r) => s + r.valor, 0);
    const entradas = soma((r) => r.tipo === 'Entrada');
    const fixos = soma((r) => r.quem === 'Eu' && (r.tipo === 'Fixo' || r.tipo === 'Parcela'));
    const invest = soma((r) => r.tipo === 'Investimento');
    const varr = soma((r) => r.quem === 'Eu' && r.tipo === 'Variável');
    const terceiros = soma((r) => r.quem !== 'Eu' && r.situacao === 'Realizado' && !ENTRA(r.tipo));
    const recebido = soma((r) => r.tipo === 'Recebimento');
    return entradas - fixos - invest - (mm >= mes ? Math.max(teto, varr) : varr) - terceiros + recebido;
  };
  const mesBase = mesDe(DB.config.saldoData);
  let acc = DB.config.saldoInicial;
  for (let mm = mesBase; mm < `${anoA}-01`; mm = mesDe(addMeses(mm + '-01', 1))) acc += sobraMes(mm);
  const anoRows = MES3.map((nm, i) => {
    const mm = `${anoA}-${pad(i + 1)}`;
    const s = sobraMes(mm);
    if (mm >= mesBase) acc += s;
    return {mes: mm, rotulo: nm, saldo: Math.round(s), acumulado: Math.round(acc)};
  });

  // quem me deve
  const rec = new Map();
  for (const r of L) {
    if (r.quem === 'Eu' || !r.quem || r.tipo === 'Entrada') continue;
    if (!rec.has(r.quem)) rec.set(r.quem, {pessoa: r.quem, falta: 0, futuro: 0});
    const o = rec.get(r.quem);
    if (r.tipo === 'Recebimento') o.falta -= r.valor; else if (r.situacao === 'Realizado') o.falta += r.valor; else o.futuro += r.valor;
  }
  const receber = [...rec.values()].filter((o) => Math.abs(o.falta) > 0.009 || o.futuro > 0.009).sort((x, y) => (y.falta + y.futuro) - (x.falta + x.futuro));

  // para onde vai o dinheiro
  const classe = (r) => (r.tipo === 'Investimento' ? 'Investimento' : r.tipo === 'Parcela' ? 'Parcelas' : r.tipo === 'Variável' ? 'Dia a dia' : 'Fixos');
  const meses = Array.from({length: 12}, (_, i) => `${anoA}-${pad(i + 1)}`);
  const gastos = {};
  for (const periodo of ['mes', 'ano']) {
    const no = (mm) => (periodo === 'mes' ? mm === mes : mm.startsWith(String(anoA)));
    const g = new Map();
    const add = (cl, cat, k, v) => { const key = cl + '|' + cat; if (!g.has(key)) g.set(key, {classe: cl, categoria: cat, lancado: 0, previsto: 0}); g.get(key)[k] += v; };
    for (const r of L) {
      if (r.quem !== 'Eu' || !['Fixo', 'Parcela', 'Variável', 'Investimento'].includes(r.tipo) || !no(r.mes_caixa)) continue;
      add(classe(r), r.tipo === 'Investimento' ? 'Investimento' : r.categoria || 'Outros', 'lancado', r.valor);
    }
    for (const l of lim) for (const mm of meses) {
      if (mm < mes || !no(mm)) continue;
      const falta = Math.max(0, l.teto - gastoCatMes(l.categoria, mm));
      if (falta) add('Dia a dia', l.categoria, 'previsto', falta);
    }
    const rows = [...g.values()].map((o) => Object.assign(o, {total: o.lancado + o.previsto}));
    const tot = rows.reduce((s, o) => s + o.total, 0) || 1;
    rows.sort((a, b) => b.total - a.total).forEach((o) => { o.pct = o.total / tot * 100; });
    const classes = CLASSES.map((cl) => { const t = rows.filter((r) => r.classe === cl).reduce((s, r) => s + r.total, 0); return {classe: cl, total: t, pct: t / tot * 100}; }).filter((c) => c.total);
    gastos[periodo] = {categorias: rows, classes};
  }

  // cartões
  const cartoes = DB.config.cartoes.map((c) => {
    const f = new Map();
    for (const r of L) {
      if (r.forma !== c.nome || r.vencimento < hoje) continue;
      if (!f.has(r.vencimento)) f.set(r.vencimento, {vencimento: r.vencimento, total: 0, meu: 0, terceiros: 0, itens: 0});
      const o = f.get(r.vencimento); o.total += r.valor; o.itens += 1; if (r.quem === 'Eu') o.meu += r.valor; else o.terceiros += r.valor;
    }
    const faturas = [...f.keys()].sort().slice(0, 3).map((v) => {
      const o = f.get(v);
      const ant = addMeses(v, -1);
      const doLanc = L.filter((r) => r.forma === c.nome && r.vencimento === ant);
      let anterior = doLanc.length ? doLanc.reduce((s, r) => s + r.valor, 0) : null;
      if (anterior === null) { const ref = DB.faturas.find((x) => x.cartao === c.nome && mesDe(x.vencimento) === mesDe(ant)); if (ref) anterior = ref.total; }
      const bk = DB.faturas.find((x) => x.cartao === c.nome && x.vencimento === v);
      return Object.assign(o, {banco: bk ? bk.total : null, diferenca: bk ? r2(bk.total - o.total) : null, anterior,
        variacao: anterior === null ? null : o.total - anterior, variacao_pct: anterior ? (o.total - anterior) / anterior * 100 : null});
    });
    return {cartao: c, faturas};
  });

  // metas
  const its = L.filter((r) => r.tipo === 'Investimento' && r.mes_caixa === mes);
  const feito = its.filter((r) => r.situacao === 'Realizado').reduce((s, r) => s + r.valor, 0);
  const prev = its.filter((r) => r.situacao !== 'Realizado').sort((a, b) => (a.vencimento < b.vencimento ? -1 : 1));
  const aberto = prev.reduce((s, r) => s + r.valor, 0);
  const metas = {meta: DB.config.metaGuardar, feito, aberto, planejado: feito + aberto, proxima_data: prev[0] ? prev[0].vencimento : ''};

  // lembretes
  const em = (n) => iso(new Date(h.getFullYear(), h.getMonth(), h.getDate() + n));
  const lembretes = [];
  for (const it of caixaItens) {
    if (it.tipo === 'reserva' || it.data < hoje || it.data > em(7)) continue;
    lembretes.push({ordem: it.data, tipo: it.valor < 0 ? 'pagar' : 'entra', quando: it.data, texto: it.valor < 0 ? `Pagar ${it.nome}` : `Vai entrar: ${it.nome}`, valor: Math.abs(it.valor)});
  }
  const cobrar = new Map();
  for (const r of L) {
    if (!r.quem || r.quem === 'Eu' || ENTRA(r.tipo) || r.vencimento < hoje || r.vencimento > em(15)) continue;
    const k = r.quem + '|' + r.vencimento + '|' + r.forma;
    if (!cobrar.has(k)) cobrar.set(k, {ordem: r.vencimento, tipo: 'cobrar', quando: r.vencimento, texto: `Cobrar ${r.quem} (fatura ${r.forma})`, valor: 0});
    cobrar.get(k).valor += r.valor;
  }
  lembretes.push(...cobrar.values());
  for (const p of receber) if (p.falta > 0.009) lembretes.push({ordem: '9999', tipo: 'cobrar', quando: '', texto: `${p.pessoa} ainda te deve`, valor: p.falta});
  for (const t of tetosMes) if (t.teto && t.pct >= 80) lembretes.push({ordem: '9998', tipo: 'limite', quando: '', texto: t.pct >= 100 ? `${t.categoria}: passou do limite` : `${t.categoria}: já usou ${t.pct}% do limite`, valor: Math.max(0, t.disponivel)});
  lembretes.sort((a, b) => (a.ordem < b.ordem ? -1 : a.ordem > b.ordem ? 1 : 0));

  return {L, hoje, mes, ano: anoA, resumo, tetosMes, semana, ultimos, caixaItens, caixaDiario, caixaSemanal, saldoHoje, proximo, anoRows, receber, gastos, cartoes, metas, lembretes};
}
let anoSel = null;
const CLASSES = ['Fixos', 'Parcelas', 'Dia a dia', 'Investimento'];
const corClasse = (cl) => `var(--c${(Math.max(0, CLASSES.indexOf(cl)) % 6) + 1})`;

/* ---------------- abas ---------------- */
const ABAS = ['hoje', 'cartoes', 'lancamentos', 'analise', 'ajustes'];
let abaAtual = (location.hash || '').slice(1);
if (!ABAS.includes(abaAtual)) abaAtual = 'hoje';
function abrirAba(id) {
  if (!ABAS.includes(id)) id = 'hoje';
  abaAtual = id;
  $$('section.aba').forEach((s) => { s.hidden = s.id !== id; });
  $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === id)));
  history.replaceState(null, '', '#' + id);
  desenharGraficos();
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => { abrirAba(b.dataset.aba); window.scrollTo({top: 0}); }));
$$('[data-ir]').forEach((b) => b.addEventListener('click', () => abrirAba(b.dataset.ir)));

/* ---------------- desenho ---------------- */
let C = null;
function render() {
  C = calcular();
  const vazioTotal = !DB.lancamentos.length && !DB.config.cartoes.length && !DB.config.limites.length;
  $('#card-boasvindas').hidden = !vazioTotal;
  $('#rotulo-mes').textContent = C.resumo.rotulo.charAt(0).toUpperCase() + C.resumo.rotulo.slice(1);
  renderHoje(); renderCartoes(); preencherSelects(); renderLista(); renderAnalise(); renderAjustes();
  desenharGraficos();
}

function renderHoje() {
  const r = C.resumo;
  const disp = $('#v-disp');
  disp.textContent = r.teto_total ? brl(r.disponivel) : '—';
  disp.classList.toggle('bad', r.disponivel < 0);
  const pct = r.teto_total ? r.variaveis / r.teto_total * 100 : 0;
  $('#bar-disp').style.width = Math.min(100, pct) + '%';
  $('#bar-disp').style.background = `var(--${cls(pct)})`;
  $('#v-gasto-mes').textContent = brl0(r.variaveis);
  $('#v-teto-mes').textContent = r.teto_total ? brl0(r.teto_total) : 'sem limite';
  $('#v-semana-livre').textContent = brl0(r.por_semana);

  const s = $('#v-saldo'); s.textContent = brl(C.saldoHoje); s.classList.toggle('bad', C.saldoHoje < 0);
  const p = C.proximo;
  $('#v-proximo').replaceChildren(p ? `Próximo pagamento: ${dm(p.data)} · ${p.nome} · ${brl(-p.valor)}` : 'Nenhum pagamento previsto.');

  $('#lembretes').replaceChildren(...(C.lembretes.length ? C.lembretes.map((l) => {
    const ic = {pagar: '💸', entra: '💰', cobrar: '📣', limite: '⚠️'}[l.tipo] || '•';
    const quando = l.quando ? (l.quando === C.hoje ? 'hoje' : dm(l.quando)) : l.tipo === 'limite' ? 'resta no limite' : 'em aberto';
    return el('div', {class: 'row'}, el('div', null, span(ic + ' ' + l.texto), el('br'), span(quando, 'd')),
      span(brl(l.valor), 'v' + (l.tipo === 'entra' ? ' ok' : l.tipo === 'limite' ? ' warn' : '')));
  }) : [vazio('Nada para lembrar agora.')]));

  const mt = C.metas;
  $('#v-meta-feito').textContent = brl(mt.feito);
  $('#bar-meta').style.width = (mt.meta ? Math.min(100, mt.feito / mt.meta * 100) : 0) + '%';
  $('#bar-meta').style.background = 'var(--ok)';
  const parts = [];
  if (mt.meta) parts.push(`de ${brl0(mt.meta)} na meta.`); else parts.push('Defina a meta de guardar em Ajustes.');
  if (mt.aberto) parts.push(` Falta guardar ${brl(mt.aberto)}${mt.proxima_data ? ` (próximo aporte em ${dm(mt.proxima_data)})` : ''}.`);
  if (mt.meta && mt.planejado < mt.meta) parts.push(` Este mês o planejado fica ${brl0(mt.meta - mt.planejado)} abaixo da meta.`);
  $('#v-meta-sub').textContent = parts.join('');

  $('#tetos-hoje').replaceChildren(...(C.tetosMes.length ? C.tetosMes.map((t) => blocoTeto(t, true)) : [vazio('Nenhum limite cadastrado.')]));

  const cd = C.caixaDiario;
  $('#caixa-titulo').textContent = cd.length ? `Caixa de ${dm(cd[0].data)} a ${dm(cd[cd.length - 1].data)}` : 'Caixa do mês';
  renderSemanas();

  const prox = C.caixaItens.filter((i) => i.data > C.hoje && i.tipo !== 'reserva').slice(0, 6);
  $('#proximos').replaceChildren(...(prox.length ? prox.map((it) => el('div', {class: 'row'},
    el('div', null, span(it.nome), el('br'), span(dm(it.data), 'd')),
    span((it.valor > 0 ? '+ ' : '− ') + brl(Math.abs(it.valor)), 'v' + (it.valor > 0 ? ' ok' : '')))) : [vazio('Nada previsto.')]));

  $('#v-semana').textContent = brl(C.semana);
  $('#ultimos').replaceChildren(...(C.ultimos.length ? C.ultimos.map((r) => el('div', {class: 'row clk', onclick: () => abrirForm(r)},
    el('div', null, span(r.descricao), el('br'), span(`${dm(r.data)} · ${r.categoria}${r.quem !== 'Eu' ? ' · ' + r.quem : ''}`, 'd')),
    span(brl(r.valor), 'v'))) : [vazio('Nenhum gasto do dia a dia lançado ainda.')]));
}

function blocoTeto(t, curto) {
  const fill = el('i'); fill.style.width = Math.min(100, t.pct) + '%'; fill.style.background = `var(--${cls(t.pct)})`;
  if (curto) {
    return el('div', {class: 'teto'},
      el('div', {class: 'top'}, span(t.categoria), span(t.disponivel >= 0 ? `resta ${brl0(t.disponivel)}` : `passou ${brl0(-t.disponivel)}`, 'v ' + cls(t.pct))),
      el('div', {class: 'bar'}, fill), el('div', {class: 'rest'}, `${brl0(t.gasto)} de ${brl0(t.teto)}`));
  }
  return el('div', {class: 'teto'},
    el('div', {class: 'top'}, span(t.categoria), span(`${brl0(t.gasto)} de ${brl0(t.teto)}`, 'v')),
    el('div', {class: 'bar'}, fill),
    el('div', {class: 'rest'}, t.disponivel >= 0 ? ['Ainda pode: ', span(brl0(t.disponivel), cls(t.pct))] : ['Passou ', span(brl0(-t.disponivel), 'bad'), ' do limite']));
}

const semanasAbertas = {};
function renderSemanas() {
  const tit = (t) => el('div', {class: 'wk-h'}, t);
  $('#caixa').replaceChildren(...C.caixaSemanal.map((w) => {
    const agora = C.hoje >= w.semana && C.hoje <= w.fim;
    const det = el('details', {class: 'wk'});
    det.open = w.semana in semanasAbertas ? semanasAbertas[w.semana] : agora;
    det.addEventListener('toggle', () => { semanasAbertas[w.semana] = det.open; });
    det.append(el('summary', null,
      el('div', null, span(`Semana ${w.numero}`, 'wk-n'), agora ? span('agora', 'tag') : null, el('br'), span(w.rotulo, 'd')),
      el('div', {style: 'text-align:right'}, span('gastei ', 'd'), span(brl0(w.gasto), 'v'), el('br'), span('fica na conta ', 'd'), span(brl0(w.saldo_fim), 'd ' + (w.saldo_fim < 0 ? 'bad' : 'ok')))));
    const gastos = C.L.filter((r) => r.quem === 'Eu' && r.tipo === 'Variável' && r.data >= w.semana && r.data <= w.fim).sort((a, b) => (a.data < b.data ? -1 : 1));
    det.append(tit('Gastos do dia a dia na semana'));
    if (gastos.length) gastos.forEach((r) => det.append(linhaLanc(r)));
    else det.append(el('div', {class: 'it'}, w.semana > C.hoje ? 'Ainda não chegou.' : 'Nenhum gasto lançado.'));
    det.append(tit('Entra e sai da conta'));
    const mov = C.caixaItens.filter((it) => it.data >= w.semana && it.data <= w.fim);
    mov.forEach((it) => det.append(el('div', {class: 'it'}, span(`${dm(it.data)} · ${it.tipo === 'reserva' ? 'Previsão do dia a dia' : it.nome}`),
      span((it.valor > 0 ? '+ ' : '− ') + brl(Math.abs(it.valor)), 'v' + (it.valor > 0 ? ' in' : '')))));
    if (!mov.length) det.append(el('div', {class: 'it'}, 'Nada entra nem sai.'));
    det.append(el('div', {class: 'it'}, span(`Saldo: começa ${brl0(w.saldo_inicio)} · entra ${brl0(w.entradas)} · sai ${brl0(w.pagamentos + w.reserva)}`), span(brl(w.saldo_fim), 'v')));
    return det;
  }));
}

/* ---------- gráficos em SVG ---------- */
const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; }
function niceDom(lo, hi) {
  if (lo === hi) { hi = lo + 1; }
  const span_ = hi - lo, step = Math.pow(10, Math.floor(Math.log10(span_))) / 2;
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}
function dica(box, ev, linhasTxt) {
  let tip = box.querySelector('.tip');
  if (!tip) { tip = el('div', {class: 'tip'}); box.append(tip); }
  tip.replaceChildren(...linhasTxt.flatMap((t, i) => (i ? [el('br'), span(t, 'm')] : [span(t)])));
  tip.hidden = false;
  const b = box.getBoundingClientRect();
  let tx = ev.clientX - b.left + 10;
  if (tx + tip.offsetWidth > b.width) tx = Math.max(0, ev.clientX - b.left - tip.offsetWidth - 10);
  tip.style.left = tx + 'px';
  tip.style.top = Math.max(0, Math.min(ev.clientY - b.top + 10, b.height - tip.offsetHeight)) + 'px';
}
function esconderDica(box) { const t = box.querySelector('.tip'); if (t) t.hidden = true; }

function graficoCaixa() {
  const box = $('#grafico-caixa');
  if (!box || !box.clientWidth) return;
  const rows = C.caixaDiario; box.replaceChildren();
  if (!rows.length) return;
  const W = box.clientWidth, H = 190, m = {t: 20, r: 6, b: 22, l: 6};
  const vals = rows.map((r) => r.saldo);
  const [lo, hi] = niceDom(Math.min(0, ...vals), Math.max(0, ...vals));
  const y = (v) => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const bw = (W - m.l - m.r) / rows.length;
  const cx = (i) => m.l + bw * i + bw / 2;
  const svg = svgEl('svg', {width: W, height: H, role: 'img', 'aria-label': 'Saldo previsto da conta no fim de cada dia do período'});
  svg.append(svgEl('line', {class: 'zero', x1: m.l, x2: W - m.r, y1: y(0), y2: y(0)}));
  const ih = rows.findIndex((r) => r.data === C.hoje);
  if (ih >= 0) {
    svg.append(svgEl('line', {x1: cx(ih), x2: cx(ih), y1: m.t - 8, y2: H - m.b, stroke: 'var(--muted)', 'stroke-dasharray': '3 3'}));
    const t = svgEl('text', {x: cx(ih), y: m.t - 10, 'text-anchor': 'middle', class: 'axis'}); t.textContent = 'hoje'; svg.append(t);
  }
  let d = '';
  rows.forEach((r, i) => { const X = cx(i), Y = y(r.saldo); d += i ? `H${X}V${Y}` : `M${X},${Y}`; });
  svg.append(svgEl('path', {d, fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2}));
  rows.forEach((r, i) => { if (r.entradas || r.saidas) svg.append(svgEl('circle', {cx: cx(i), cy: y(r.saldo), r: 3.5, fill: r.saldo < 0 ? 'var(--bad)' : 'var(--ok)', stroke: 'var(--panel)', 'stroke-width': 1.5})); });
  rows.forEach((r, i) => {
    if (i === 0 || i === rows.length - 1 || ['01', '05', '10', '15', '20', '25'].includes(r.data.slice(8, 10))) {
      if (i > 0 && i < rows.length - 1 && (i < 2 || i > rows.length - 3)) return;
      const t = svgEl('text', {x: cx(i), y: H - 6, 'text-anchor': 'middle', class: 'axis'}); t.textContent = dm(r.data); svg.append(t);
    }
  });
  rows.forEach((r, i) => {
    const rc = svgEl('rect', {x: m.l + bw * i, width: bw, y: m.t, height: H - m.t - m.b, fill: 'transparent'});
    rc.addEventListener('pointermove', (ev) => {
      const l = [dm(r.data) + (r.data === C.hoje ? ' (hoje)' : ''), 'Fica na conta: ' + brl(r.saldo)];
      if (r.entradas) l.push('Entra: ' + brl(r.entradas)); if (r.saidas) l.push('Sai: ' + brl(r.saidas));
      dica(box, ev, l);
    });
    rc.addEventListener('pointerleave', () => esconderDica(box));
    svg.append(rc);
  });
  box.append(svg);
}

function graficoAno() {
  const box = $('#grafico-ano');
  if (!box || !box.clientWidth) return;
  const rows = C.anoRows; box.replaceChildren();
  const W = box.clientWidth, H = 200, m = {t: 22, r: 4, b: 24, l: 4};
  const vals = rows.map((r) => r.saldo);
  const [lo, hi] = niceDom(Math.min(0, ...vals), Math.max(0, ...vals));
  const y = (v) => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const step = (W - m.l - m.r) / rows.length, bw = step * 0.8;
  const svg = svgEl('svg', {width: W, height: H, role: 'img', 'aria-label': `Sobra ou falta prevista em cada mês de ${C.ano}`});
  rows.forEach((r, i) => {
    const x = m.l + step * i + (step - bw) / 2;
    const rc = svgEl('rect', {x, width: bw, y: y(Math.max(0, r.saldo)), height: Math.max(1, Math.abs(y(r.saldo) - y(0))), rx: 2, fill: r.saldo < 0 ? 'var(--bad)' : 'var(--ok)'});
    rc.addEventListener('pointermove', (ev) => dica(box, ev, [`${r.rotulo}/${String(C.ano).slice(2)}`, 'No mês: ' + brl0(r.saldo), 'Acumulado: ' + brl0(r.acumulado)]));
    rc.addEventListener('pointerleave', () => esconderDica(box));
    svg.append(rc);
    const t = svgEl('text', {x: x + bw / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis'}); t.textContent = r.rotulo; svg.append(t);
    if (bw >= 34 && r.saldo) {
      const v = svgEl('text', {x: x + bw / 2, y: r.saldo < 0 ? y(0) - 4 : y(r.saldo) - 4, 'text-anchor': 'middle', class: 'axis', style: 'font-size:10px'});
      v.textContent = Math.abs(r.saldo) >= 1000 ? n1(r.saldo / 1000) + 'k' : n0(r.saldo); svg.append(v);
    }
  });
  svg.append(svgEl('line', {class: 'zero', x1: m.l, x2: W - m.r, y1: y(0), y2: y(0)}));
  box.append(svg);
}
function desenharGraficos() { if (!C) return; if (abaAtual === 'hoje') graficoCaixa(); if (abaAtual === 'analise') graficoAno(); }
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(desenharGraficos, 120); });

/* ---------- análise ---------- */
let periodoOnde = 'mes';
$$('#seg-periodo button').forEach((b) => b.addEventListener('click', () => {
  periodoOnde = b.dataset.periodo;
  $$('#seg-periodo button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  renderAnalise();
}));
$('#ano-menos').addEventListener('click', () => { anoSel = (anoSel || new Date().getFullYear()) - 1; render(); });
$('#ano-mais').addEventListener('click', () => { anoSel = (anoSel || new Date().getFullYear()) + 1; render(); });
function renderAnalise() {
  $('#seg-ano').textContent = `Ano de ${C.ano}`;
  $('#ano-titulo').textContent = `Como fecha ${C.ano}`;
  $('#tetos').replaceChildren(...(C.tetosMes.length ? C.tetosMes.map((t) => blocoTeto(t, false)) : [vazio('Nenhum limite cadastrado. Cadastre em Ajustes.')]));
  const g = C.gastos[periodoOnde];
  const stack = el('div', {class: 'stack', role: 'img', 'aria-label': 'Divisão dos gastos por tipo: ' + g.classes.map((r) => `${r.classe} ${n0(r.pct)}%`).join(', ')},
    ...g.classes.map((r) => { const i = el('i'); i.style.width = r.pct + '%'; i.style.background = corClasse(r.classe); return i; }));
  $('#onde-classe').replaceChildren(...(g.classes.length ? [stack, ...g.classes.map((r) => {
    const sw = el('i', {class: 'sw'}); sw.style.background = corClasse(r.classe);
    return el('div', {class: 'leg'}, el('span', null, sw, r.classe), el('span', null, span(brl0(r.total), 'v'), span(n0(r.pct) + '%', 'p')));
  })] : [vazio('Nenhum gasto no período.')]));
  const max = Math.max(1, ...g.categorias.map((r) => r.total));
  $('#onde-cat').replaceChildren(...g.categorias.map((r) => {
    const a = el('i'); a.style.width = (r.lancado / max * 100) + '%'; a.style.background = corClasse(r.classe);
    const b = el('i'); b.style.width = (r.previsto / max * 100) + '%'; b.style.background = corClasse(r.classe); b.style.opacity = '0.35';
    return el('div', {class: 'cat'}, el('div', {class: 'top'},
      el('div', null, span(r.categoria), el('br'), span(`${r.classe} · ${n0(r.pct)}% do total${r.previsto ? ' · ' + brl0(r.previsto) + ' ainda no limite' : ''}`, 'd')),
      span(brl0(r.total), 'v')), el('div', {class: 'bar2'}, a, b));
  }));
  const dez = C.anoRows[11];
  const fa = $('#v-fim-ano'); fa.textContent = brl0(dez.acumulado); fa.className = dez.acumulado < 0 ? 'bad' : 'ok';
  $('#receber').replaceChildren(...(C.receber.length ? C.receber.map((r) => el('div', {class: 'row'},
    el('div', null, span(r.pessoa), el('br'), span(r.futuro ? `+ ${brl0(r.futuro)} em parcelas que ainda vão cair` : 'sem parcelas futuras', 'd')),
    span(brl(r.falta), 'v'))) : [vazio('Ninguém te deve nada.')]));
  if (abaAtual === 'analise') graficoAno();
}

/* ---------- cartões e conferência ---------- */
const confAberto = {}, confPend = {};
function confAviso(t, tipo) { const p = $('#conf-status'); p.textContent = t; p.className = 'msg ' + (tipo || ''); }
function renderCartoes() {
  const box = $('#lista-cartoes');
  if (!C.cartoes.length) { box.replaceChildren(el('div', {class: 'card'}, vazio('Nenhum cartão cadastrado. '), el('button', {class: 'btn', type: 'button', onclick: () => abrirAba('ajustes')}, 'Cadastrar em Ajustes'))); return; }
  const hoje = deISO(C.hoje);
  box.replaceChildren(...C.cartoes.map(({cartao: c, faturas}) => {
    const card = el('div', {class: 'card cc'}, el('div', {class: 'nm'}, el('b', null, c.nome), span(`fecha dia ${fechaDe(c)} · vence dia ${c.vence}`, 'd')));
    const f0 = faturas[0];
    if (!f0) { card.append(span('Nenhuma fatura prevista.', 'd')); return card; }
    const dias = Math.round((deISO(f0.vencimento) - hoje) / 864e5);
    const quem = [...new Set(C.L.filter((r) => r.forma === c.nome && r.vencimento === f0.vencimento && r.quem !== 'Eu').map((r) => r.quem))];
    card.append(el('div', {class: 'lbl', style: 'margin-top:8px'}, `Próxima fatura · vence ${dm(f0.vencimento)} (${dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : 'em ' + dias + ' dias'}) · sua parte`),
      el('div', {class: 'tot'}, brl(f0.meu)),
      el('div', {class: 'd'}, `Fatura total: ${brl(f0.total)}`, f0.terceiros ? ` · ${quem.join(', ')} paga${quem.length > 1 ? 'm' : ''} ${brl(f0.terceiros)}` : ''));
    if (f0.anterior !== null) {
      const sobe = f0.variacao > 0;
      card.append(el('div', {class: 'd'}, `Mês anterior: ${brl(f0.anterior)} · `,
        span(`${sobe ? '▲' : f0.variacao < 0 ? '▼' : '='} ${brl0(Math.abs(f0.variacao))}${f0.variacao_pct !== null ? ' (' + (sobe ? '+' : '') + n0(f0.variacao_pct) + '%)' : ''}`, sobe ? 'bad' : 'ok')));
    }
    if (faturas.length > 1) card.append(el('div', {class: 'd', style: 'margin-top:6px'}, 'Depois: ' + faturas.slice(1).map((f) => `${dm(f.vencimento)} ${brl0(f.total)}`).join(' · ')));
    card.append(blocoConferencia(c, f0, C.L.filter((r) => r.forma === c.nome && r.vencimento === f0.vencimento)));
    return card;
  }));
}
function blocoConferencia(c, f0, compras) {
  const chave = c.nome + '|' + f0.vencimento;
  compras = compras.slice().sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  const feitas = compras.filter((r) => r.conferido);
  const vFeito = feitas.reduce((s, r) => s + r.valor, 0);
  const det = el('details', {class: 'conf'});
  det.open = !!confAberto[chave];
  det.addEventListener('toggle', () => { confAberto[chave] = det.open; });
  const tudo = compras.length && feitas.length === compras.length;
  det.append(el('summary', null, span(tudo ? '✓ Fatura conferida' : 'Conferir fatura'), span(` · ${feitas.length} de ${compras.length} marcadas`, 'd')));
  const fill = el('i'); fill.style.width = (f0.total ? Math.min(100, vFeito / f0.total * 100) : 0) + '%'; fill.style.background = 'var(--ok)';
  det.append(el('div', {class: 'bar'}, fill), el('div', {class: 'd'}, `Conferido ${brl(vFeito)} de ${brl(f0.total)} · falta conferir ${brl(Math.max(0, f0.total - vFeito))}`));
  const inp = el('input', {type: 'number', step: '0.01', min: '0', inputmode: 'decimal'});
  if (f0.banco !== null) inp.value = String(f0.banco);
  const bt = el('button', {type: 'button', class: 'btn'}, 'Salvar');
  bt.addEventListener('click', () => {
    const v = Number(String(inp.value).replace(',', '.'));
    if (!(v > 0)) { confAviso('Digite o valor total da fatura.', 'bad'); return; }
    const ex = DB.faturas.find((x) => x.cartao === c.nome && x.vencimento === f0.vencimento);
    if (ex) ex.total = v; else DB.faturas.push({cartao: c.nome, vencimento: f0.vencimento, total: v});
    confAberto[chave] = true; confAviso('Valor da fatura salvo.', 'ok'); salvar();
  });
  det.append(el('div', {class: 'conf-banco'}, el('label', null, 'Valor da fatura no banco (R$)', inp), bt));
  if (f0.diferenca !== null) {
    const d = f0.diferenca;
    det.append(Math.abs(d) < 0.01 ? el('div', {class: 'conf-dif ok'}, '✓ Bate com o que está lançado.')
      : d > 0 ? el('div', {class: 'conf-dif warn'}, `Faltam ${brl(d)} em lançamentos: tem compra na fatura do banco que não está aqui.`)
        : el('div', {class: 'conf-dif warn'}, `Sobram ${brl(-d)}: tem lançamento aqui que não veio na fatura do banco.`));
  }
  const fc = el('input', {type: 'checkbox'}); fc.checked = !!confPend[chave];
  fc.addEventListener('change', () => { confPend[chave] = fc.checked; renderCartoes(); });
  det.append(el('label', {class: 'conf-filtro'}, fc, ' Mostrar só as que faltam conferir'));
  const lista = compras.filter((r) => !confPend[chave] || !r.conferido);
  if (!lista.length) det.append(el('div', {class: 'empty'}, compras.length ? 'Tudo conferido.' : 'Nenhuma compra nesta fatura.'));
  lista.forEach((r) => {
    const cb = el('input', {type: 'checkbox'}); cb.checked = r.conferido;
    cb.addEventListener('change', () => {
      const o = DB.lancamentos.find((x) => x.id === r.id); if (!o) return;
      o.conferido = cb.checked; confAberto[chave] = true; salvar();
    });
    det.append(el('div', {class: 'conf-it' + (r.conferido ? ' feito' : '')},
      el('label', null, cb, el('span', {class: 'conf-txt'}, span(r.descricao), el('br'), span(`${dm(r.data)} · ${r.categoria}${r.quem !== 'Eu' ? ' · ' + r.quem : ''}`, 'd'))),
      span(brl(r.valor), 'v'),
      el('button', {type: 'button', class: 'conf-ed', 'aria-label': 'Editar ' + r.descricao, onclick: () => abrirForm(r)}, '✎')));
  });
  return det;
}

/* ---------- lançamentos ---------- */
const FORM = $('#form-lanc');
const campo = (n) => FORM.elements[n];
let editando = null;
const filtro = {mes: mesDe(hojeISO()), forma: '', busca: ''};
function aviso(t, tipo) { const p = $('#form-status'); p.textContent = t; p.className = 'msg ' + (tipo || ''); }
const formasTodas = () => [...DB.config.cartoes.map((c) => c.nome), ...DB.config.formas];
function opcoes(sel, lista, atual, extra) {
  const vals = [...lista]; if (atual && !vals.includes(atual)) vals.push(atual);
  sel.replaceChildren(...(extra || []), ...vals.map((v) => el('option', {value: v}, v)));
  if (atual !== undefined) sel.value = atual;
}
function preencherSelects() {
  if (FORM.hidden) {
    opcoes(campo('forma'), formasTodas());
    opcoes(campo('categoria'), DB.config.categorias);
    opcoes(campo('quem'), DB.config.pessoas);
  }
  const meses = [...new Set([...C.L.map((r) => r.mes_caixa), C.mes])].sort();
  opcoes($('#f-mes'), [], undefined, [el('option', {value: ''}, 'Todos'), ...meses.map((m) => el('option', {value: m}, rotuloMes(m)))]);
  $('#f-mes').value = filtro.mes;
  opcoes($('#f-forma'), [], undefined, [el('option', {value: ''}, 'Todas'), ...formasTodas().map((f) => el('option', {value: f}, f))]);
  $('#f-forma').value = filtro.forma;
}
function atualizarVencAuto() {
  const data = campo('data').value, forma = campo('forma').value;
  const c = cartaoDe(forma);
  $('#venc-auto').textContent = campo('venc').value ? 'definido por você' : data ? `vazio = automático (${dm(c ? vencimentoCartao(data, c) : data)})` : 'vazio = automático';
}
['data', 'forma', 'venc'].forEach((n) => campo(n).addEventListener('change', atualizarVencAuto));
function abrirForm(r) {
  abrirAba('lancamentos');
  editando = r ? DB.lancamentos.find((x) => x.id === r.id) || null : null;
  const v = editando || {valor: '', descricao: '', data: hojeISO(), forma: formasTodas()[0] || 'Débito/PIX', categoria: DB.config.categorias[0] || 'Outros', tipo: 'Variável', quem: 'Eu', situacao: 'Realizado', venc: '', obs: ''};
  opcoes(campo('forma'), formasTodas(), v.forma);
  opcoes(campo('categoria'), DB.config.categorias, v.categoria);
  opcoes(campo('quem'), DB.config.pessoas, v.quem);
  for (const n of ['valor', 'descricao', 'data', 'tipo', 'situacao', 'venc', 'obs']) campo(n).value = v[n] ?? '';
  campo('repetir').value = '1';
  FORM.hidden = false;
  $('#t-novo').hidden = !!editando; $('#t-editar').hidden = !editando; $('#btn-excluir').hidden = !editando;
  $('#lbl-repetir').hidden = !!editando;
  $('#confirma-exclusao').hidden = true;
  atualizarVencAuto(); aviso('', '');
  FORM.scrollIntoView({block: 'start', behavior: 'smooth'});
  campo('valor').focus({preventScroll: true});
}
function fecharForm() { FORM.hidden = true; editando = null; $('#confirma-exclusao').hidden = true; }
FORM.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const valor = Number(String(campo('valor').value).replace(',', '.'));
  const descricao = campo('descricao').value.trim();
  const data = campo('data').value;
  if (!(valor > 0) || !descricao || !data) { aviso('Preencha valor, descrição e data.', 'bad'); return; }
  const base = {valor: r2(valor), descricao, data, forma: campo('forma').value, categoria: campo('categoria').value, tipo: campo('tipo').value,
    quem: campo('quem').value, situacao: campo('situacao').value, venc: campo('venc').value || '', obs: campo('obs').value.trim()};
  if (editando) {
    Object.assign(editando, base);
    aviso('Alteração salva.', 'ok');
  } else {
    const n = +campo('repetir').value || 1;
    const serie = n > 1 ? uid() : '';
    for (let i = 0; i < n; i++) {
      const l = Object.assign({}, base, {id: uid(), data: addMeses(data, i), venc: base.venc ? addMeses(base.venc, i) : '', conferido: false, serie});
      if (n > 1 && base.tipo === 'Parcela') l.descricao = `${descricao} (${i + 1}/${n})`;
      if (i > 0) l.situacao = 'Previsto';
      DB.lancamentos.push(l);
    }
    aviso(n > 1 ? `${n} lançamentos salvos, um por mês.` : 'Lançamento salvo.', 'ok');
    filtro.mes = mesDe(vencimento(DB.lancamentos[DB.lancamentos.length - n]));
  }
  fecharForm(); salvar();
});
$$('.btn-novo').forEach((b) => b.addEventListener('click', () => abrirForm(null)));
$('#btn-cancelar').addEventListener('click', () => { fecharForm(); aviso('', ''); });
$('#btn-excluir').addEventListener('click', () => {
  $('#confirma-exclusao').hidden = false;
  $('#btn-confirmar-serie').hidden = !(editando && editando.serie && DB.lancamentos.some((x) => x.serie === editando.serie && x.id !== editando.id && x.data > editando.data));
});
$('#btn-confirmar').addEventListener('click', () => {
  if (!editando) return;
  DB.lancamentos = DB.lancamentos.filter((x) => x.id !== editando.id);
  fecharForm(); aviso('Lançamento excluído.', 'ok'); salvar();
});
$('#btn-confirmar-serie').addEventListener('click', () => {
  if (!editando) return;
  const s = editando.serie, d = editando.data;
  const antes = DB.lancamentos.length;
  DB.lancamentos = DB.lancamentos.filter((x) => !(x.serie === s && x.data >= d));
  fecharForm(); aviso(`${antes - DB.lancamentos.length} lançamentos excluídos.`, 'ok'); salvar();
});
$('#f-mes').addEventListener('change', (e) => { filtro.mes = e.target.value; renderLista(); });
$('#f-forma').addEventListener('change', (e) => { filtro.forma = e.target.value; renderLista(); });
$('#f-busca').addEventListener('input', (e) => { filtro.busca = e.target.value.trim().toLowerCase(); renderLista(); });

function linhaLanc(r) {
  const sinal = ENTRA(r.tipo) ? '+ ' : '';
  return el('div', {class: 'row clk', onclick: () => abrirForm(r)},
    el('div', null, span(r.descricao), r.situacao === 'Previsto' ? span('previsto', 'tag') : null, el('br'),
      span(`${dm(r.data)} · ${r.categoria} · ${r.forma}${r.quem !== 'Eu' ? ' · ' + r.quem : ''}`, 'd')),
    span(sinal + brl(r.valor), 'v' + (sinal ? ' ok' : '')));
}
let mostrarTodos = false;
function renderLista() {
  const f = filtro;
  const rows = C.L.filter((r) => (!f.mes || r.mes_caixa === f.mes) && (!f.forma || r.forma === f.forma)
    && (!f.busca || (r.descricao + ' ' + r.categoria + ' ' + r.quem + ' ' + r.obs).toLowerCase().includes(f.busca)))
    .sort((a, b) => (a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : (a.data < b.data ? -1 : 1)));
  const box = $('#lanc-lista');
  if (!rows.length) { box.replaceChildren(vazio(DB.lancamentos.length ? 'Nenhum lançamento com esses filtros.' : 'Nenhum lançamento ainda. Toque em + Novo.')); return; }
  const sai = rows.filter((r) => !ENTRA(r.tipo)).reduce((s, r) => s + r.valor, 0);
  const ent = rows.filter((r) => ENTRA(r.tipo)).reduce((s, r) => s + r.valor, 0);
  const lim = mostrarTodos ? rows.length : 100;
  box.replaceChildren(el('div', {class: 'lbl'}, `${rows.length} lançamentos · entradas ${brl(ent)} · saídas ${brl(sai)} · toque em um para editar`),
    ...rows.slice(0, lim).map(linhaLanc),
    rows.length > lim ? el('button', {type: 'button', class: 'btn', style: 'margin-top:8px', onclick: () => { mostrarTodos = true; renderLista(); }}, `Mostrar todos (${rows.length})`) : null);
}

/* ---------- ajustes ---------- */
function renderAjustes() {
  const c = DB.config;
  const ativo = document.activeElement;
  if (ativo !== $('#a-saldo')) $('#a-saldo').value = c.saldoInicial || '';
  if (ativo !== $('#a-saldo-data')) $('#a-saldo-data').value = c.saldoData;
  if (ativo !== $('#a-meta')) $('#a-meta').value = c.metaGuardar || '';
  if (!['a-categorias', 'a-formas', 'a-pessoas'].includes(ativo && ativo.id)) {
    $('#a-categorias').value = c.categorias.join('\n');
    $('#a-formas').value = c.formas.join('\n');
    $('#a-pessoas').value = c.pessoas.filter((p) => p !== 'Eu').join('\n');
  }
  const boxC = $('#a-cartoes');
  if (!boxC.contains(ativo)) boxC.replaceChildren(...(c.cartoes.length ? c.cartoes.map((k, i) => {
    const nome = el('input', {type: 'text', value: k.nome, maxlength: '40'});
    const fecha = el('input', {type: 'number', min: '1', max: '31', inputmode: 'numeric', value: k.fecha || ''});
    const vence = el('input', {type: 'number', min: '1', max: '31', inputmode: 'numeric', value: k.vence});
    const salvarCartao = () => {
      const novo = nome.value.trim();
      if (!novo) return;
      if (novo !== k.nome) {
        if (DB.config.cartoes.some((x, j) => j !== i && x.nome === novo)) { alert('Já existe um cartão com esse nome.'); nome.value = k.nome; return; }
        DB.lancamentos.forEach((l) => { if (l.forma === k.nome) l.forma = novo; });
        DB.faturas.forEach((f) => { if (f.cartao === k.nome) f.cartao = novo; });
      }
      k.nome = novo;
      k.fecha = Math.min(31, Math.max(1, +fecha.value || 0)) || null;
      k.vence = Math.min(31, Math.max(1, +vence.value || 1));
      salvar();
    };
    [nome, fecha, vence].forEach((x) => x.addEventListener('change', salvarCartao));
    const del = el('button', {type: 'button', class: 'x', 'aria-label': 'Remover ' + k.nome, onclick: () => {
      const usados = DB.lancamentos.filter((l) => l.forma === k.nome).length;
      if (!confirm(usados ? `${usados} lançamentos usam ${k.nome}. Remover o cartão? Os lançamentos continuam, mas sem as regras de fatura.` : `Remover ${k.nome}?`)) return;
      DB.config.cartoes.splice(i, 1); salvar();
    }}, '×');
    return el('div', {class: 'three'}, el('label', null, i === 0 ? 'Nome (principal)' : 'Nome', nome), el('label', null, 'Fecha dia', fecha), el('label', null, 'Vence dia', vence), del);
  }) : [vazio('Nenhum cartão cadastrado.')]));
  const boxL = $('#a-limites');
  if (!boxL.contains(ativo)) boxL.replaceChildren(...(c.limites.length ? c.limites.map((l, i) => {
    const cat = el('select'); opcoes(cat, c.categorias, l.categoria);
    const val = el('input', {type: 'number', step: '0.01', min: '0', inputmode: 'decimal', value: l.teto || ''});
    const sv = () => { l.categoria = cat.value; l.teto = +String(val.value).replace(',', '.') || 0; salvar(); };
    cat.addEventListener('change', sv); val.addEventListener('change', sv);
    return el('div', {class: 'lim'}, el('label', null, 'Categoria', cat), el('label', null, 'Por mês (R$)', val),
      el('button', {type: 'button', class: 'x', 'aria-label': 'Remover limite', onclick: () => { DB.config.limites.splice(i, 1); salvar(); }}, '×'));
  }) : [vazio('Nenhum limite cadastrado.')]));
  const tot = c.limites.reduce((s, l) => s + l.teto, 0);
  if (tot) boxL.append(el('div', {class: 'd', style: 'margin-top:8px'}, `Total por mês: ${brl(tot)}`));
}
$('#a-saldo').addEventListener('change', (e) => { DB.config.saldoInicial = +String(e.target.value).replace(',', '.') || 0; salvar(); });
$('#a-saldo-data').addEventListener('change', (e) => { if (e.target.value) { DB.config.saldoData = e.target.value; salvar(); } });
$('#a-meta').addEventListener('change', (e) => { DB.config.metaGuardar = +String(e.target.value).replace(',', '.') || 0; salvar(); });
$('#btn-add-cartao').addEventListener('click', () => {
  let n = 1; while (DB.config.cartoes.some((c) => c.nome === `Cartão ${n}`)) n++;
  DB.config.cartoes.push({nome: `Cartão ${n}`, fecha: 1, vence: 8}); salvar();
});
$('#btn-add-limite').addEventListener('click', () => {
  const livre = DB.config.categorias.find((c) => !DB.config.limites.some((l) => l.categoria === c)) || DB.config.categorias[0] || 'Outros';
  DB.config.limites.push({categoria: livre, teto: 0}); salvar();
});
$('#btn-salvar-listas').addEventListener('click', () => {
  const lista = (id) => [...new Set($(id).value.split('\n').map((s) => s.trim()).filter(Boolean))];
  const cats = lista('#a-categorias');
  if (!cats.length) { alert('Deixe pelo menos uma categoria.'); return; }
  DB.config.categorias = cats;
  DB.config.formas = lista('#a-formas').filter((f) => !DB.config.cartoes.some((c) => c.nome === f));
  DB.config.pessoas = ['Eu', ...lista('#a-pessoas').filter((p) => p !== 'Eu')];
  document.activeElement.blur(); salvar(); bkAviso('Listas salvas.', 'ok');
});

/* ---------- backup ---------- */
function bkAviso(t, tipo) { const p = $('#backup-status'); p.textContent = t; p.className = 'msg ' + (tipo || ''); }
function baixar(nome, texto, tipo) {
  const url = URL.createObjectURL(new Blob([texto], {type: tipo}));
  const a = el('a', {href: url, download: nome}); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
$('#btn-exportar').addEventListener('click', () => {
  baixar(`meu-dinheiro-backup-${hojeISO()}.json`, JSON.stringify(Object.assign({app: 'meu-dinheiro', exportadoEm: new Date().toISOString()}, DB), null, 1), 'application/json');
  bkAviso('Backup baixado. Guarde o arquivo em um lugar seguro (Drive, e-mail para você mesmo).', 'ok');
});
function lerArquivo(f) {
  if (f.text) return f.text();
  return new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = erro; r.readAsText(f); });
}
$('#in-backup').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const o = JSON.parse(await lerArquivo(f));
    if (!o || !o.config || !Array.isArray(o.lancamentos)) throw new Error('formato');
    if (!confirm(`Restaurar este backup com ${o.lancamentos.length} lançamentos? Os dados atuais deste aparelho serão substituídos.`)) return;
    DB = normalizar(o); salvar(); bkAviso('Backup restaurado.', 'ok');
  } catch (err) { bkAviso('Esse arquivo não é um backup do Meu dinheiro.', 'bad'); }
});

// CSV: aceita o download da aba Lançamentos do Google Planilhas.
function lerCSV(texto) {
  texto = texto.replace(/^﻿/, '');
  const prim = texto.split(/\r?\n/)[0] || '';
  const sep = [',', ';', '\t'].sort((a, b) => prim.split(b).length - prim.split(a).length)[0];
  const rows = []; let row = [], cel = '', q = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (q) { if (ch === '"') { if (texto[i + 1] === '"') { cel += '"'; i++; } else q = false; } else cel += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cel); cel = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && texto[i + 1] === '\n') i++; row.push(cel); rows.push(row); row = []; cel = ''; }
    else cel += ch;
  }
  if (cel || row.length) { row.push(cel); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function numBR(s) {
  let t = String(s ?? '').replace(/R\$/g, '').replace(/\s/g, '');
  if (!t) return 0;
  const neg = t.startsWith('-') || /^\(.*\)$/.test(t); t = t.replace(/[-()]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const v = Number(t) || 0; return neg ? -v : v;
}
function dataBR(s) {
  s = String(s || '').trim();
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}
$('#in-csv').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const rows = lerCSV(await lerArquivo(f));
  if (rows.length < 2) { bkAviso('O arquivo está vazio.', 'bad'); return; }
  const cab = rows[0].map(semAcento);
  const col = (...nomes) => cab.findIndex((h) => nomes.includes(h));
  const ix = {data: col('data'), descricao: col('descricao'), valor: col('valor'), categoria: col('categoria'), tipo: col('tipo'), forma: col('forma', 'forma de pagamento'),
    quem: col('de quem', 'quem'), situacao: col('situacao'), venc: col('vencimento'), obs: col('obs', 'observacao'), conferido: col('conferido')};
  if (ix.data < 0 || ix.valor < 0 || ix.descricao < 0) { bkAviso('Não achei as colunas Data, Descrição e Valor na primeira linha do arquivo.', 'bad'); return; }
  const get = (r, k) => (ix[k] >= 0 ? String(r[ix[k]] ?? '').trim() : '');
  const tipoOk = (t) => TIPOS.find((x) => semAcento(x) === semAcento(t)) || 'Variável';
  const novos = []; let pulados = 0;
  for (const r of rows.slice(1)) {
    const data = dataBR(get(r, 'data'));
    if (!data) { pulados++; continue; }
    novos.push({id: uid(), data, descricao: get(r, 'descricao'), valor: Math.abs(numBR(get(r, 'valor'))), categoria: get(r, 'categoria') || 'Outros',
      tipo: tipoOk(get(r, 'tipo')), forma: get(r, 'forma') || 'Débito/PIX', quem: get(r, 'quem') || 'Eu', situacao: semAcento(get(r, 'situacao')) === 'previsto' ? 'Previsto' : 'Realizado',
      venc: dataBR(get(r, 'venc')) || '', obs: get(r, 'obs'), conferido: semAcento(get(r, 'conferido')) === 'sim', serie: ''});
  }
  if (!novos.length) { bkAviso('Nenhuma linha com data válida no arquivo.', 'bad'); return; }
  const substituir = DB.lancamentos.length ? confirm(`Encontrei ${novos.length} lançamentos. Toque em OK para SUBSTITUIR os ${DB.lancamentos.length} lançamentos atuais, ou em Cancelar para SOMAR aos atuais.`) : true;
  DB.lancamentos = substituir ? novos : DB.lancamentos.concat(novos);
  // completa as listas com o que veio no arquivo
  const c = DB.config;
  for (const l of novos) {
    if (!c.categorias.includes(l.categoria)) c.categorias.push(l.categoria);
    if (!c.pessoas.includes(l.quem)) c.pessoas.push(l.quem);
  }
  const novosCartoes = [];
  const formas = [...new Set(novos.map((l) => l.forma))];
  for (const fm of formas) {
    if (cartaoDe(fm) || c.formas.includes(fm)) continue;
    const comVenc = novos.filter((l) => l.forma === fm && l.venc && l.venc !== l.data);
    if (comVenc.length >= 2) {
      const cont = {}; comVenc.forEach((l) => { const dd = +l.venc.slice(8, 10); cont[dd] = (cont[dd] || 0) + 1; });
      const vence = +Object.entries(cont).sort((a, b) => b[1] - a[1])[0][0];
      c.cartoes.push({nome: fm, fecha: null, vence}); novosCartoes.push(fm);
    } else c.formas.push(fm);
  }
  salvar();
  bkAviso(`${novos.length} lançamentos importados${pulados ? ` (${pulados} linhas sem data foram ignoradas)` : ''}.` +
    (novosCartoes.length ? ` Cartões novos: ${novosCartoes.join(', ')}. Confira o dia de fechamento de cada um acima.` : ''), 'ok');
});

$('#btn-apagar').addEventListener('click', () => { $('#btn-apagar-ok').hidden = false; });
$('#btn-apagar-ok').addEventListener('click', () => { DB = padrao(); $('#btn-apagar-ok').hidden = true; salvar(); bkAviso('Dados apagados.', 'ok'); });

/* ---------- exemplo (dados inventados) ---------- */
$('#btn-exemplo').addEventListener('click', () => {
  const h = new Date(); const y = h.getFullYear(), mo = h.getMonth();
  const d = (mOff, dia) => iso(new Date(y, mo + mOff, dia));
  const o = padrao();
  o.config.saldoInicial = 3000; o.config.saldoData = d(0, 1); o.config.metaGuardar = 800;
  o.config.cartoes = [{nome: 'Cartão Azul', fecha: 16, vence: 24}, {nome: 'Cartão Roxo', fecha: 1, vence: 8}];
  o.config.pessoas = ['Eu', 'Ana'];
  o.config.limites = [{categoria: 'Alimentação', teto: 900}, {categoria: 'Transporte', teto: 400}, {categoria: 'Lazer', teto: 300}, {categoria: 'Compras', teto: 250}];
  const L = [];
  const add = (data, descricao, valor, categoria, tipo, forma, extra) => L.push(Object.assign({id: uid(), data, descricao, valor, categoria, tipo, forma, quem: 'Eu', situacao: data <= iso(h) ? 'Realizado' : 'Previsto', venc: '', obs: 'exemplo', conferido: false, serie: ''}, extra || {}));
  for (let k = -1; k <= 3; k++) {
    add(d(k, 5), 'Salário (exemplo)', 5200, 'Salário', 'Entrada', 'Conta');
    add(d(k, 10), 'Aluguel (exemplo)', 1500, 'Moradia', 'Fixo', 'Boleto');
    add(d(k, 15), 'Internet (exemplo)', 99.9, 'Contas da casa', 'Fixo', 'Boleto');
    add(d(k, 3), 'Streaming (exemplo)', 39.9, 'Assinaturas', 'Fixo', 'Cartão Azul');
    add(d(k, 7), 'Investimento (exemplo)', 800, 'Investimento', 'Investimento', 'Conta');
  }
  const dias = [1, 3, 4, 6, 8, 9, 11, 12, 14, 16, 18];
  dias.filter((x) => x <= h.getDate()).forEach((x, i) => add(d(0, x), ['Mercado', 'Almoço', 'Combustível', 'Padaria', 'Cinema', 'Farmácia'][i % 6] + ' (exemplo)',
    [86.4, 32.5, 120, 18.9, 54, 41.2][i % 6], ['Alimentação', 'Alimentação', 'Transporte', 'Alimentação', 'Lazer', 'Compras'][i % 6], 'Variável', i % 2 ? 'Cartão Roxo' : 'Cartão Azul'));
  for (let k = 0; k < 4; k++) add(d(k, 2), `Fone (exemplo) (${k + 1}/4)`, 75, 'Compras', 'Parcela', 'Cartão Azul');
  add(d(0, 2), 'Presente comprado para Ana (exemplo)', 120, 'Compras', 'Variável', 'Cartão Azul', {quem: 'Ana'});
  o.lancamentos = L;
  DB = normalizar(o); salvar(); abrirAba('hoje');
});

/* ---------- instalação e modo offline ---------- */
let pedidoInstalar = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; $('#btn-instalar').hidden = false; });
$('#btn-instalar').addEventListener('click', async () => {
  if (!pedidoInstalar) return; pedidoInstalar.prompt(); await pedidoInstalar.userChoice.catch(() => {}); pedidoInstalar = null; $('#btn-instalar').hidden = true;
});
const instalado = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (instalado) $('#instalar-texto').textContent = 'O app já está instalado neste aparelho.';
$('#versao').textContent = `Meu dinheiro ${VERSAO} · seus dados ficam só neste aparelho.`;
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e)));
}
// Outra aba ou janela mudou os dados: recarrega.
window.addEventListener('storage', (e) => { if (e.key === CHAVE) { DB = carregar(); render(); } });
// Ao voltar para o app num novo dia, atualiza as datas.
let diaRender = hojeISO();
document.addEventListener('visibilitychange', () => { if (!document.hidden && hojeISO() !== diaRender) { diaRender = hojeISO(); render(); } });

render();
abrirAba(abaAtual);
if (new URLSearchParams(location.search).get('novo') === '1') {
  history.replaceState(null, '', location.pathname + '#lancamentos');
  abrirForm(null);
}
