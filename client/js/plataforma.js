// Tela "Plataforma" (só perfil dev): visão geral, empresas, contas, bancos, planos e e-mails liberados.
const num = (n) => Number(n || 0).toLocaleString('pt-BR');
const dinheiro = (c) => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
const kbTexto = (kb) => (kb >= 1024 ? (kb / 1024).toFixed(1).replace('.', ',') + ' MB' : kb + ' KB');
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
    document.querySelectorAll('#pl-nav [data-aba]').forEach((b) =>
      b.addEventListener('click', () => this.abrirAba(b.dataset.aba))
    );
    document.getElementById('pl-busca-conta').addEventListener('input', () => this.desenharContas());
    document.getElementById('pl-filtro-perfil').addEventListener('change', () => this.desenharContas());
    document.getElementById('pl-novo-plano').addEventListener('click', () => this.editarPlano(null));
    document.getElementById('pl-form-email').addEventListener('submit', (ev) => this.liberarEmail(ev));
    window.addEventListener('hashchange', () => this.abrirAba(this.abaDoEndereco()), { signal: ctx.sinal });
    this.pronto = this.iniciar();
  }

  abaDoEndereco() {
    const aba = window.location.hash.slice(1);
    return document.querySelector('#pl-nav [data-aba="' + aba + '"]') ? aba : 'geral';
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
    document.querySelectorAll('#pl-nav [data-aba]').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome));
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
  async carregarResumo() {
    const r = await this.chamar('/resumo');
    document.getElementById('pl-kpis').replaceChildren(
      this.kpi('Empresas', r.empresas + ' (' + r.ativas + ' ativas)'),
      this.kpi('Contas ativas', num(r.usuarios)),
      this.kpi('Colaboradores', num(r.colaboradores)),
      this.kpi('Veículos', num(r.veiculos)),
      this.kpi('Alojamentos', num(r.alojamentos)),
      this.kpi('Bancos', kbTexto(r.bancoKb)),
      this.kpi(r.cobrancaAtiva ? 'Receita mensal' : 'Receita mensal (estimada)', dinheiro(r.receitaMensalCentavos)),
      this.kpi('Em atraso', r.comAtraso, r.comAtraso > 0),
      this.kpi('Sem plano', r.semPlano),
      this.kpi('E-mails aguardando', r.emailsAguardando)
    );
    const t = document.getElementById('pl-recentes');
    t.replaceChildren();
    if (!r.recentes.length) this.vazio(t, 3, 'Nenhuma empresa ainda.');
    r.recentes.forEach((e) => {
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
