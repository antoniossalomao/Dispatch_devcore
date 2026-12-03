// Tela "Plataforma" (só perfil dev): visão geral, empresas, contas, bancos, planos e e-mails liberados.
const num = (n) => Number(n || 0).toLocaleString('pt-BR');
const dinheiro = (c) => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
const kbTexto = (kb) => (kb >= 1024 ? (kb / 1024).toFixed(1).replace('.', ',') + ' MB' : kb + ' KB');
const ABAS = { geral: 'Visão geral', empresas: 'Empresas', contas: 'Contas', banco: 'Banco de dados', planos: 'Planos', cadastros: 'Cadastros liberados' };
const CORES = ['#3b82f6', '#14b8a6', '#f59e0b', '#a78bfa', '#94a3b8'];
const NS = 'http://www.w3.org/2000/svg';
const limiteTexto = (v) => (v === null || v === undefined ? '∞' : String(v));

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export default class TelaPlataforma {
  constructor(ctx) {
    this.ctx = ctx;
    this.toast = document.getElementById('toast-pl');
    this.planos = [];
    this.contas = [];
    this.empresas = [];
    this.carregadas = new Set();
    // O menu lateral (app.html) tem um link por seção; o roteador só troca o endereço, quem troca o painel é esta tela.
    document.addEventListener('click', (ev) => {
      const link = ev.target.closest && ev.target.closest('a[data-pl-aba]');
      if (link) this.abrirAba(link.dataset.plAba);
    }, { signal: ctx.sinal });
    document.getElementById('pl-busca-conta').addEventListener('input', () => this.desenharContas());
    document.getElementById('pl-filtro-perfil').addEventListener('change', () => this.desenharContas());
    document.getElementById('pl-novo-plano').addEventListener('click', () => this.editarPlano(null));
    document.getElementById('pl-form-email').addEventListener('submit', (ev) => this.liberarEmail(ev));
    window.addEventListener('hashchange', () => this.abrirAba(this.abaDoEndereco()), { signal: ctx.sinal });
    this.pronto = this.iniciar();
  }

  abaDoEndereco() {
    const aba = window.location.hash.slice(1);
    return ABAS[aba] ? aba : 'geral';
  }

  async iniciar() {
    const sessao = await this.ctx.sessao();
    if (!sessao.ok) {
      window.location.href = 'login';
      return;
    }
    const usuario = sessao.dados.usuario;
    if (usuario.perfil !== 'dev') {
      this.ctx.ir('resumo');
      return;
    }
    document.getElementById('perfil-nome').textContent = usuario.nome;
    document.getElementById('perfil-tipo').textContent = 'dev';
    document.getElementById('usuario-iniciais').textContent = (usuario.nome || 'DC').slice(0, 2).toUpperCase();
    document.getElementById('nome-empresa-menu').textContent = 'DevCore';
    try {
      await this.carregarPlanos();
      this.abrirAba(this.abaDoEndereco());
    } catch (erro) {
      this.aviso(erro.message, true);
    }
  }

  aviso(texto, erro) {
    this.toast.textContent = texto;
    this.toast.className = erro ? 'toast toast-erro' : 'toast';
    this.toast.hidden = false;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.toast.hidden = true; }, 4200);
  }

  async chamar(caminho, opcoes) {
    const r = await chamarApi('/api/plataforma' + caminho, opcoes);
    if (!r.ok) throw new Error((r.dados && r.dados.erro) || 'Não foi possível concluir.');
    return r.dados;
  }

  async tentar(fn) {
    try {
      const msg = await fn();
      if (typeof msg === 'string') this.aviso(msg);
    } catch (erro) {
      this.aviso(erro.message, true);
    }
  }

  abrirAba(nome) {
    document.querySelectorAll('a[data-pl-aba]').forEach((a) => {
      const ativo = a.dataset.plAba === nome;
      a.classList.toggle('ativo', ativo);
      if (ativo) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const titulo = document.querySelector('.topo-titulo');
    if (titulo) titulo.textContent = 'Plataforma · ' + ABAS[nome];
    document.querySelectorAll('[data-painel]').forEach((p) => { p.hidden = p.dataset.painel !== nome; });
    if (window.location.hash.slice(1) !== nome) history.replaceState(null, '', '#' + nome);
    const carregar = { geral: 'carregarResumo', empresas: 'carregarEmpresas', contas: 'carregarContas', banco: 'carregarBanco', planos: 'carregarPlanos', cadastros: 'carregarEmails' }[nome];
    if (carregar) this.tentar(async () => { await this[carregar](); });
  }

  // ----- componentes -----
  kpi(rotulo, valor, destaque) {
    const k = el('div', 'mini-kpi');
    k.append(el('span', 'mini-rotulo', rotulo), el('strong', 'mini-valor', String(valor)));
    if (destaque) k.querySelector('strong').style.color = 'var(--erro-texto, #c0392b)';
    return k;
  }

  celula(texto, pequeno) {
    const td = el('td');
    td.textContent = texto || '';
    if (pequeno) td.appendChild(el('span', 'pessoa-cargo', pequeno)).style.display = 'block';
    return td;
  }

  tag(texto, ativo) {
    const td = el('td');
    const t = el('span', 'status-tag ' + (ativo ? 'status-ativo' : 'status-concluido'));
    t.append(el('span', 'status-ponto'), document.createTextNode(texto));
    td.appendChild(t);
    return td;
  }

  botao(texto, aoClicar, primario) {
    const b = el('button', (primario ? 'btn-primario' : 'btn-secundario') + ' btn-pequeno', texto);
    b.type = 'button';
    b.addEventListener('click', aoClicar);
    return b;
  }

  vazio(corpo, colunas, texto) {
    const tr = el('tr');
    const td = el('td', 'texto-vazio', texto);
    td.colSpan = colunas;
    tr.appendChild(td);
    corpo.appendChild(tr);
  }

  campo(rotulo, valor, tipo, dica) {
    const g = el('div', 'campo-grupo');
    const l = el('label', 'campo-label', rotulo);
    const i = el('input', 'config-input');
    i.type = tipo || 'text';
    i.value = valor === null || valor === undefined ? '' : valor;
    i.autocomplete = 'off';
    g.append(l, i);
    if (dica) g.appendChild(el('span', 'campo-dica', dica));
    return { g, i };
  }

  caixa(rotulo, marcado) {
    const l = el('label', 'campo-label');
    l.style.cssText = 'display:flex;align-items:center;gap:10px;margin:6px 0;cursor:pointer';
    const i = el('input');
    i.type = 'checkbox';
    i.checked = Boolean(marcado);
    i.style.cssText = 'width:auto;margin:0';
    l.append(i, document.createTextNode(rotulo));
    return { l, i };
  }

  janela(titulo, rotulo, montar) {
    return window.janelas.criarDialogo(titulo, montar, rotulo, 'Cancelar');
  }

  // ----- visão geral -----
  svg(largura, altura) {
    const x = document.createElementNS(NS, 'svg');
    x.setAttribute('viewBox', '0 0 ' + largura + ' ' + altura);
    x.setAttribute('width', '100%');
    x.setAttribute('role', 'img');
    return x;
  }

  no(pai, tag, attrs, texto) {
    const n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach((k) => n.setAttribute(k, attrs[k]));
    if (texto !== undefined) n.textContent = texto;
    pai.appendChild(n);
    return n;
  }

  cartaoKpi(rotulo, valor, sub, alerta) {
    const c = el('div', 'cartao-kpi');
    const topo = el('div', 'kpi-topo');
    topo.appendChild(el('span', 'kpi-rotulo', rotulo));
    const linha = el('div', 'kpi-valor-linha');
    const n = el('strong', 'kpi-numero', String(valor));
    if (alerta) n.style.color = '#c0504d';
    linha.appendChild(n);
    c.append(topo, linha);
    if (sub) c.appendChild(el('p', 'kpi-detalhe', sub));
    return c;
  }

  // Área suave com os registros dos últimos 14 dias; passar o mouse num ponto mostra o dia e o total.
  graficoAtividade(alvo, serie) {
    alvo.replaceChildren();
    if (serie.length < 2) {
      alvo.appendChild(el('p', 'pl-vazio', 'Sem dados de atividade ainda.'));
      return;
    }
    const L = 640; const A = 230; const e = 36; const d = 26; const topo = 16; const base = 188;
    const svg = this.svg(L, A);
    const defs = this.no(svg, 'defs');
    const grad = this.no(defs, 'linearGradient', { id: 'pl-grad', x1: 0, x2: 0, y1: 0, y2: 1 });
    this.no(grad, 'stop', { offset: '0%', 'stop-color': CORES[0], 'stop-opacity': 0.35 });
    this.no(grad, 'stop', { offset: '100%', 'stop-color': CORES[0], 'stop-opacity': 0 });
    const total = serie.reduce((t, x) => t + x.total, 0);
    const maximo = Math.max(4, ...serie.map((x) => x.total));
    const passo = maximo <= 4 ? 1 : Math.ceil(maximo / 4);
    const topoEscala = passo * 4;
    const x = (i) => e + (i * (L - e - d)) / (serie.length - 1);
    const y = (v) => base - (v / topoEscala) * (base - topo);
    for (let k = 0; k <= 4; k++) {
      const yy = y(k * passo);
      this.no(svg, 'line', { x1: e, x2: L - d, y1: yy, y2: yy, stroke: 'currentColor', 'stroke-opacity': k === 0 ? 0.25 : 0.1, 'stroke-dasharray': k === 0 ? '' : '3 4' });
      this.no(svg, 'text', { x: e - 8, y: yy + 4, 'text-anchor': 'end', fill: 'currentColor', 'fill-opacity': 0.55, 'font-size': 11 }, String(k * passo));
    }
    const pontos = serie.map((p, i) => [x(i), y(p.total)]);
    // curva suave (Catmull-Rom simplificada) para a linha não ficar serrilhada
    let linha = 'M' + pontos[0][0] + ',' + pontos[0][1];
    for (let i = 0; i < pontos.length - 1; i++) {
      const p0 = pontos[i - 1] || pontos[i]; const p1 = pontos[i]; const p2 = pontos[i + 1]; const p3 = pontos[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6; const c1y = Math.min(base, Math.max(topo, p1[1] + (p2[1] - p0[1]) / 6));
      const c2x = p2[0] - (p3[0] - p1[0]) / 6; const c2y = Math.min(base, Math.max(topo, p2[1] - (p3[1] - p1[1]) / 6));
      linha += ' C' + c1x + ',' + c1y + ' ' + c2x + ',' + c2y + ' ' + p2[0] + ',' + p2[1];
    }
    this.no(svg, 'path', { d: linha + ' L' + pontos[pontos.length - 1][0] + ',' + base + ' L' + pontos[0][0] + ',' + base + ' Z', fill: 'url(#pl-grad)' });
    this.no(svg, 'path', { d: linha, fill: 'none', stroke: CORES[0], 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    serie.forEach((p, i) => {
      if (i % 2 === 0 || i === serie.length - 1) this.no(svg, 'text', { x: x(i), y: base + 22, 'text-anchor': 'middle', fill: 'currentColor', 'fill-opacity': 0.6, 'font-size': 11 }, p.dia.slice(8) + '/' + p.dia.slice(5, 7));
      const g = this.no(svg, 'g');
      this.no(g, 'title', {}, p.dia.split('-').reverse().join('/') + ': ' + p.total + (p.total === 1 ? ' alteração' : ' alterações'));
      this.no(g, 'circle', { cx: x(i), cy: y(p.total), r: 12, fill: 'transparent' });
      if (p.total > 0) this.no(g, 'circle', { cx: x(i), cy: y(p.total), r: 3.5, fill: 'var(--cartao, #fff)', stroke: CORES[0], 'stroke-width': 2 });
    });
    alvo.appendChild(svg);
    if (!total) alvo.appendChild(el('p', 'pl-vazio', 'Sem alterações registradas neste período.'));
  }

  graficoRosca(alvo, itens) {
    alvo.replaceChildren();
    const total = itens.reduce((t, x) => t + x.total, 0);
    if (!total) {
      alvo.appendChild(el('p', 'pl-vazio', 'Nenhuma empresa ainda.'));
      return;
    }
    const caixa = el('div', 'pl-rosca');
    const svg = this.svg(180, 180);
    svg.style.maxWidth = '180px';
    const r = 70; const circ = 2 * Math.PI * r;
    this.no(svg, 'circle', { cx: 90, cy: 90, r: r, fill: 'none', stroke: 'currentColor', 'stroke-opacity': 0.08, 'stroke-width': 18 });
    let acumulado = 0;
    const folga = itens.length > 1 ? 3 : 0;
    itens.forEach((x, i) => {
      const parte = (x.total / total) * circ;
      const c = this.no(svg, 'circle', { cx: 90, cy: 90, r: r, fill: 'none', stroke: CORES[i % CORES.length], 'stroke-width': 18, 'stroke-linecap': 'butt', 'stroke-dasharray': Math.max(0, parte - folga) + ' ' + (circ - Math.max(0, parte - folga)), 'stroke-dashoffset': -acumulado, transform: 'rotate(-90 90 90)' });
      this.no(c, 'title', {}, x.nome + ': ' + x.total);
      acumulado += parte;
    });
    this.no(svg, 'text', { x: 90, y: 92, 'text-anchor': 'middle', fill: 'var(--texto, currentColor)', 'font-size': 34, 'font-weight': 500 }, String(total));
    this.no(svg, 'text', { x: 90, y: 112, 'text-anchor': 'middle', fill: 'currentColor', 'fill-opacity': 0.6, 'font-size': 12 }, total === 1 ? 'empresa' : 'empresas');
    const legenda = el('ul', 'pl-legenda');
    itens.forEach((x, i) => {
      const li = el('li');
      const bola = el('span', 'pl-bola');
      bola.style.background = CORES[i % CORES.length];
      li.append(bola, el('span', 'pl-leg-nome', x.nome), el('strong', 'pl-leg-valor', x.total + ' · ' + Math.round((x.total / total) * 100) + '%'));
      legenda.appendChild(li);
    });
    caixa.append(svg, legenda);
    alvo.appendChild(caixa);
  }

  graficoEmpresas(alvo, lista) {
    alvo.replaceChildren();
    if (!lista.length) {
      alvo.appendChild(el('p', 'pl-vazio', 'Nenhuma empresa ainda.'));
      return;
    }
    const maximo = Math.max(1, ...lista.map((e) => e.colaboradores + e.veiculos + e.alojamentos));
    const series = [['colaboradores', 'Colaboradores'], ['veiculos', 'Veículos'], ['alojamentos', 'Alojamentos']];
    lista.forEach((e) => {
      const linha = el('div', 'pl-hbarra');
      const total = e.colaboradores + e.veiculos + e.alojamentos;
      linha.appendChild(el('span', 'pl-hnome', e.razaoSocial));
      const trilho = el('div', 'pl-htrilho');
      series.forEach(([k, rot], i) => {
        if (!e[k]) return;
        const seg = el('div');
        seg.style.cssText = 'height:100%;background:' + CORES[i] + ';width:' + (e[k] / maximo) * 100 + '%';
        seg.title = rot + ': ' + e[k];
        trilho.appendChild(seg);
      });
      linha.append(trilho, el('span', 'pl-hvalor', num(total)));
      alvo.appendChild(linha);
    });
    const legenda = el('ul', 'pl-legenda pl-legenda-linha');
    series.forEach(([, rot], i) => {
      const li = el('li');
      const bola = el('span', 'pl-bola');
      bola.style.background = CORES[i];
      li.append(bola, document.createTextNode(rot));
      legenda.appendChild(li);
    });
    alvo.appendChild(legenda);
  }

  async carregarResumo() {
    const r = await this.chamar('/resumo');
    const kpis = document.getElementById('pl-kpis');
    kpis.replaceChildren(
      this.cartaoKpi('Empresas', r.empresas, r.ativas + ' ativas'),
      this.cartaoKpi('Contas ativas', num(r.usuarios), num(r.colaboradores) + ' colaboradores cadastrados'),
      this.cartaoKpi(r.cobrancaAtiva ? 'Receita mensal' : 'Receita mensal estimada', dinheiro(r.receitaMensalCentavos), r.cobrancaAtiva ? 'cobrança ligada' : 'cobrança desligada'),
      this.cartaoKpi('Bancos', kbTexto(r.bancoKb), num(r.veiculos) + ' veículos · ' + num(r.alojamentos) + ' alojamentos', false)
    );
    this.graficoAtividade(document.getElementById('pl-graf-atividade'), r.atividade || []);
    this.graficoRosca(document.getElementById('pl-graf-planos'), r.porPlano || []);
    this.graficoEmpresas(document.getElementById('pl-graf-empresas'), r.topEmpresas || []);
    const caixaAlertas = document.getElementById('pl-alertas');
    caixaAlertas.replaceChildren();
    if (!(r.alertas || []).length) caixaAlertas.appendChild(el('p', 'pl-alerta pl-alerta-ok', 'Tudo em ordem: nenhuma pendência.'));
    (r.alertas || []).forEach((a) => caixaAlertas.appendChild(el('p', 'pl-alerta pl-alerta-' + a.nivel, a.texto)));
    const t = document.getElementById('pl-recentes');
    t.replaceChildren();
    if (!(r.recentes || []).length) this.vazio(t, 3, 'Nenhuma empresa ainda.');
    (r.recentes || []).forEach((e) => {
      const tr = el('tr');
      const plano = this.planos.find((p) => p.id === e.planoId);
      tr.append(this.celula(e.razaoSocial), this.celula(e.criadaEm || ''), this.celula(plano ? plano.nome : 'Sem plano'));
      t.appendChild(tr);
    });
  }

  // ----- empresas -----
  async carregarEmpresas() {
    const { empresas } = await this.chamar('/empresas');
    this.empresas = empresas;
    const alvo = document.getElementById('pl-lista-empresas');
    alvo.replaceChildren();
    if (!empresas.length) this.vazio(alvo, 5, 'Nenhuma empresa cadastrada.');
    empresas.forEach((e) => {
      const tr = el('tr');
      const plano = this.planos.find((p) => p.id === e.planoId);
      const atraso = e.situacao && e.situacao.estado !== 'em_dia' ? ' · ' + e.situacao.estado : '';
      tr.append(
        this.celula(e.razaoSocial, [e.cnpj, e.segmento, e.email].filter(Boolean).join(' · ')),
        this.celula(plano ? plano.nome : 'Sem plano', (e.vencimento ? 'vence ' + e.vencimento.split('-').reverse().join('/') : 'sem vencimento') + atraso),
        this.celula(e.contagens.usuarios + ' usuários', e.contagens.colaboradores + ' colab. · ' + e.contagens.veiculos + ' veíc. · ' + e.contagens.alojamentos + ' aloj.'),
        this.tag(e.ativa ? 'Ativa' : 'Desativada', e.ativa)
      );
      const td = el('td');
      const caixa = el('div', 'acoes-linha');
      caixa.append(
        this.botao('Abrir sistema', () => this.tentar(async () => {
          const r = await this.chamar('/empresas/' + e.id + '/entrar', { metodo: 'POST' });
          window.location.href = r.destino;
        }), true),
        this.botao('Plano', () => this.planoDaEmpresa(e)),
        this.botao('Convidar admin', () => this.convidarAdmin(e)),
        this.botao(e.ativa ? 'Desativar' : 'Reativar', async () => {
          if (e.ativa && !(await window.confirmar('Quem está logado em ' + e.razaoSocial + ' será desconectado.', { titulo: 'Desativar empresa?', confirmar: 'Desativar' }))) return;
          this.tentar(async () => {
            const r = await this.chamar('/empresas/' + e.id + '/ativa', { metodo: 'PUT', corpo: { ativa: !e.ativa } });
            await this.carregarEmpresas();
            return r.mensagem;
          });
        })
      );
      td.appendChild(caixa);
      tr.appendChild(td);
      alvo.appendChild(tr);
    });
  }

  async convidarAdmin(e) {
    let nome; let mail;
    const dados = await this.janela('Convidar admin de ' + e.razaoSocial, 'Enviar convite', (corpo) => {
      nome = this.campo('Nome', '');
      mail = this.campo('E-mail', '', 'text');
      corpo.append(nome.g, mail.g);
      return () => ({ nome: nome.i.value, email: mail.i.value });
    });
    if (!dados) return;
    this.tentar(async () => {
      const r = await this.chamar('/empresas/' + e.id + '/admin', { metodo: 'POST', corpo: dados });
      return r.mensagem + (r.link ? ' ' + r.link : '');
    });
  }

  async planoDaEmpresa(e) {
    let sel; let venc; let lim;
    const dados = await this.janela('Plano de ' + e.razaoSocial, 'Salvar', (corpo) => {
      const g = el('div', 'campo-grupo');
      g.appendChild(el('label', 'campo-label', 'Plano'));
      sel = el('select', 'config-select');
      sel.appendChild(Object.assign(el('option'), { value: '', textContent: 'Sem plano (sem limites)' }));
      this.planos.forEach((p) => sel.appendChild(Object.assign(el('option'), { value: p.id, textContent: p.nome })));
      sel.value = e.planoId || '';
      g.appendChild(sel);
      venc = this.campo('Vencimento', e.vencimento, 'date', 'Vazio = sem vencimento.');
      const l = e.limites || {};
      lim = {
        usuarios: this.campo('Usuários só desta empresa', l.usuarios, 'number', 'Vazio = usa o limite do plano.'),
        colaboradores: this.campo('Colaboradores só desta empresa', l.colaboradores, 'number'),
        veiculos: this.campo('Veículos só desta empresa', l.veiculos, 'number'),
        alojamentos: this.campo('Alojamentos só desta empresa', l.alojamentos, 'number')
      };
      corpo.append(g, venc.g);
      Object.values(lim).forEach((c) => corpo.appendChild(c.g));
      return () => {
        const limites = {};
        Object.keys(lim).forEach((k) => { if (lim[k].i.value !== '') limites[k] = lim[k].i.value; });
        return { planoId: sel.value, vencimento: venc.i.value, limites: limites };
      };
    });
    if (!dados) return;
    this.tentar(async () => {
      const r = await this.chamar('/empresas/' + e.id + '/plano', { metodo: 'PUT', corpo: dados });
      await this.carregarEmpresas();
      return r.mensagem;
    });
  }

  // ----- contas -----
  async carregarContas() {
    const d = await this.chamar('/contas');
    this.contas = d.contas;
    const ativas = d.contas.filter((c) => c.ativo);
    document.getElementById('pl-kpis-contas').replaceChildren(
      this.kpi('Contas ativas', ativas.length),
      this.kpi('Administradores', ativas.filter((c) => c.perfil === 'admin').length),
      this.kpi('Operadores', ativas.filter((c) => c.perfil !== 'admin').length),
      this.kpi('Inativas', d.contas.length - ativas.length)
    );
    this.desenharContas();
    const t = document.getElementById('pl-lista-devs');
    t.replaceChildren();
    d.devs.forEach((x) => {
      const tr = el('tr');
      tr.append(this.celula(x.nome, '@' + x.login), this.tag(x.ativo ? 'Ativo' : 'Inativo', x.ativo));
      t.appendChild(tr);
    });
  }

  desenharContas() {
    const q = document.getElementById('pl-busca-conta').value.trim().toLowerCase();
    const perfil = document.getElementById('pl-filtro-perfil').value;
    const t = document.getElementById('pl-lista-contas');
    t.replaceChildren();
    const lista = this.contas.filter((c) => (!perfil || c.perfil === perfil) &&
      (!q || [c.nome, c.email, c.login, c.empresa].some((v) => String(v || '').toLowerCase().includes(q))));
    if (!lista.length) this.vazio(t, 5, 'Nenhuma conta encontrada.');
    lista.forEach((c) => {
      const tr = el('tr');
      const tdPerfil = el('td');
      tdPerfil.appendChild(el('span', 'perfil-badge ' + (c.perfil === 'admin' ? 'perfil-admin' : 'perfil-operador'), c.perfil === 'admin' ? 'Admin' : 'Operador'));
      tr.append(this.celula(c.nome, c.email || '@' + c.login), this.celula(c.empresa, c.empresaAtiva ? '' : 'empresa desativada'), tdPerfil, this.tag(c.ativo ? 'Ativa' : 'Inativa', c.ativo));
      const td = el('td');
      const caixa = el('div', 'acoes-linha');
      caixa.appendChild(this.botao(c.ativo ? 'Desativar' : 'Reativar', async () => {
        if (c.ativo && !(await window.confirmar('O acesso de ' + c.nome + ' é cortado na hora.', { titulo: 'Desativar conta?', confirmar: 'Desativar' }))) return;
        this.tentar(async () => {
          const r = await this.chamar('/empresas/' + c.empresaId + '/contas/' + c.id + '/ativo', { metodo: 'PUT', corpo: { ativo: !c.ativo } });
          await this.carregarContas();
          return r.mensagem;
        });
      }));
      td.appendChild(caixa);
      tr.appendChild(td);
      t.appendChild(tr);
    });
  }

  // ----- banco -----
  async carregarBanco() {
    const { empresas } = await this.chamar('/banco');
    const boas = empresas.filter((e) => !e.erro);
    const problemas = boas.filter((e) => !e.integridadeBanco || !(e.integridadeLog && e.integridadeLog.integro)).length;
    document.getElementById('pl-kpis-banco').replaceChildren(
      this.kpi('Bancos', empresas.length),
      this.kpi('Tamanho total', kbTexto(Math.round(boas.reduce((t, e) => t + e.tamanhoKb, 0) * 10) / 10)),
      this.kpi('Registros', num(boas.reduce((t, e) => t + e.registros, 0))),
      this.kpi('Com problema', problemas, problemas > 0)
    );
    const alvo = document.getElementById('pl-bancos');
    alvo.replaceChildren();
    empresas.forEach((e) => {
      const b = el('div', 'bloco');
      const cab = el('div', 'bloco-cabecalho');
      const tit = el('div');
      tit.appendChild(el('h2', 'bloco-titulo', e.razaoSocial));
      cab.appendChild(tit);
      b.appendChild(cab);
      if (e.erro) {
        tit.appendChild(el('p', 'bloco-subtitulo', 'Não foi possível ler: ' + e.erro));
        alvo.appendChild(b);
        return;
      }
      const ok = e.integridadeBanco && e.integridadeLog && e.integridadeLog.integro;
      tit.appendChild(el('p', 'bloco-subtitulo', e.arquivo + ' · ' + kbTexto(e.tamanhoKb) + (e.walKb ? ' (+' + kbTexto(e.walKb) + ' de log)' : '') + ' · ' + num(e.registros) + ' registros'));
      const selo = el('span', 'status-tag ' + (ok ? 'status-ativo' : 'status-atencao'));
      selo.append(el('span', 'status-ponto'), document.createTextNode(ok ? 'Íntegro' : 'Verificar'));
      cab.appendChild(selo);
      const maior = Math.max(1, ...e.tabelas.map((x) => x.linhas));
      const tabela = el('table', 'tabela');
      const corpo = el('tbody');
      e.tabelas.forEach((x) => {
        const tr = el('tr');
        const tdB = el('td');
        const trilho = el('div');
        trilho.style.cssText = 'height:6px;border-radius:3px;background:var(--borda);overflow:hidden;min-width:80px';
        const barra = el('div');
        barra.style.cssText = 'height:100%;background:var(--azul);width:' + Math.max(2, Math.round((x.linhas / maior) * 100)) + '%';
        trilho.appendChild(barra);
        tdB.appendChild(trilho);
        const tdN = this.celula(num(x.linhas));
        tdN.style.textAlign = 'right';
        tr.append(this.celula(x.nome), tdB, tdN);
        corpo.appendChild(tr);
      });
      tabela.appendChild(corpo);
      const area = el('div', 'tabela-area');
      area.style.maxHeight = '260px';
      area.style.overflowY = 'auto';
      area.appendChild(tabela);
      const rodape = el('div', 'config-rodape-form');
      rodape.style.justifyContent = 'flex-start';
      rodape.append(
        this.botao('Baixar backup', () => { window.location.href = '/api/plataforma/empresas/' + e.empresaId + '/backup'; }, true),
        this.botao('Verificar agora', () => this.tentar(async () => { await this.carregarBanco(); return 'Bancos verificados.'; }))
      );
      b.append(area, rodape);
      alvo.appendChild(b);
    });
  }

  // ----- planos -----
  async carregarPlanos() {
    const dados = await this.chamar('/planos');
    this.planos = dados.planos;
    const aviso = document.getElementById('pl-cobranca-aviso');
    if (aviso) aviso.textContent = dados.cobrancaAtiva ? 'Cobrança ligada: limites e vencimento valem.' : 'Cobrança desligada: todas as empresas usam sem limites.';
    const alvo = document.getElementById('pl-lista-planos');
    if (!alvo) return;
    alvo.replaceChildren();
    this.planos.forEach((p) => {
      const tr = el('tr');
      tr.append(
        this.celula(p.nome),
        this.celula(p.preco_centavos ? dinheiro(p.preco_centavos) : 'sob consulta'),
        this.celula(limiteTexto(p.limite_usuarios) + ' usuários', limiteTexto(p.limite_colaboradores) + ' colab. · ' + limiteTexto(p.limite_veiculos) + ' veíc. · ' + limiteTexto(p.limite_alojamentos) + ' aloj.'),
        this.celula((p.ia ? 'IA' : 'sem IA') + ' · ' + (p.telegram ? 'Telegram' : 'sem Telegram'))
      );
      const td = el('td');
      const caixa = el('div', 'acoes-linha');
      caixa.appendChild(this.botao('Editar', () => this.editarPlano(p)));
      td.appendChild(caixa);
      tr.appendChild(td);
      alvo.appendChild(tr);
    });
  }

  async editarPlano(p) {
    let c;
    const dados = await this.janela(p ? 'Editar plano ' + p.nome : 'Novo plano', 'Salvar plano', (corpo) => {
      c = {
        nome: this.campo('Nome', p && p.nome),
        preco: this.campo('Preço por mês (R$)', p ? p.preco_centavos / 100 : 0, 'number'),
        us: this.campo('Limite de usuários', p && p.limite_usuarios, 'number', 'Vazio = sem limite.'),
        co: this.campo('Limite de colaboradores', p && p.limite_colaboradores, 'number'),
        ve: this.campo('Limite de veículos', p && p.limite_veiculos, 'number'),
        al: this.campo('Limite de alojamentos', p && p.limite_alojamentos, 'number'),
        ia: this.caixa('Assistente de IA', p ? p.ia : true),
        tg: this.caixa('Alertas por Telegram', p ? p.telegram : true)
      };
      ['nome', 'preco', 'us', 'co', 've', 'al'].forEach((k) => corpo.appendChild(c[k].g));
      corpo.append(c.ia.l, c.tg.l);
      return () => ({
        nome: c.nome.i.value, preco_centavos: Math.round(Number(c.preco.i.value || 0) * 100),
        limite_usuarios: c.us.i.value, limite_colaboradores: c.co.i.value, limite_veiculos: c.ve.i.value, limite_alojamentos: c.al.i.value,
        ia: c.ia.i.checked, telegram: c.tg.i.checked
      });
    });
    if (!dados) return;
    this.tentar(async () => {
      const r = await this.chamar(p ? '/planos/' + p.id : '/planos', { metodo: p ? 'PUT' : 'POST', corpo: dados });
      await this.carregarPlanos();
      return r.mensagem;
    });
  }

  // ----- e-mails liberados -----
  async carregarEmails() {
    const { emails } = await this.chamar('/emails-liberados');
    const t = document.getElementById('pl-lista-emails');
    t.replaceChildren();
    if (!emails.length) this.vazio(t, 4, 'Nenhum e-mail liberado ainda.');
    emails.forEach((e) => {
      const tr = el('tr');
      tr.append(this.celula(e.email), this.celula(e.observacao || ''), this.tag(e.usado_em ? 'Usado' : 'Aguardando cadastro', Boolean(e.usado_em)));
      const td = el('td');
      const caixa = el('div', 'acoes-linha');
      if (!e.usado_em) {
        caixa.appendChild(this.botao('Remover', () => this.tentar(async () => {
          const r = await this.chamar('/emails-liberados/' + e.id, { metodo: 'DELETE' });
          await this.carregarEmails();
          return r.mensagem;
        })));
      }
      td.appendChild(caixa);
      tr.appendChild(td);
      t.appendChild(tr);
    });
  }

  liberarEmail(ev) {
    ev.preventDefault();
    const email = document.getElementById('pl-email');
    const obs = document.getElementById('pl-obs');
    this.tentar(async () => {
      const r = await this.chamar('/emails-liberados', { metodo: 'POST', corpo: { email: email.value, observacao: obs.value } });
      email.value = '';
      obs.value = '';
      await this.carregarEmails();
      return r.mensagem;
    });
  }
}
