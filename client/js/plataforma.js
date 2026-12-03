// Painel da DevCore: e-mails liberados, empresas, convite de admin, banco e backup de cada empresa.
(function () {
  const $ = (id) => document.getElementById(id);
  const corpo = $('conteudo');
  const mensagem = $('pl-mensagem');

  function avisar(texto, erro) {
    mensagem.textContent = texto;
    mensagem.classList.toggle('erro', Boolean(erro));
    mensagem.hidden = false;
  }

  function celula(texto, pequeno) {
    const td = document.createElement('td');
    td.textContent = texto || '';
    if (pequeno) {
      const s = document.createElement('small');
      s.textContent = pequeno;
      td.appendChild(s);
    }
    return td;
  }

  function botao(texto, aoClicar) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pl-botao';
    b.textContent = texto;
    b.addEventListener('click', aoClicar);
    return b;
  }

  async function chamar(caminho, opcoes) {
    const r = await chamarApi('/api/plataforma' + caminho, opcoes);
    if (!r.ok) throw new Error(r.dados.erro || 'Não foi possível concluir.');
    return r.dados;
  }

  async function carregarEmails() {
    const { emails } = await chamar('/emails-liberados');
    const corpoTabela = $('pl-emails');
    corpoTabela.replaceChildren();
    if (!emails.length) {
      const tr = document.createElement('tr');
      tr.appendChild(celula('Nenhum e-mail liberado ainda.'));
      tr.firstChild.colSpan = 4;
      corpoTabela.appendChild(tr);
    }
    emails.forEach((e) => {
      const tr = document.createElement('tr');
      tr.appendChild(celula(e.email));
      tr.appendChild(celula(e.observacao || ''));
      tr.appendChild(celula(e.usado_em ? 'Usado' : 'Aguardando cadastro', e.empresa || ''));
      const acoes = document.createElement('td');
      acoes.className = 'pl-linha-acoes';
      if (!e.usado_em) {
        acoes.appendChild(
          botao('Remover', async () => {
            try {
              avisar((await chamar('/emails-liberados/' + e.id, { metodo: 'DELETE' })).mensagem);
              carregarEmails();
            } catch (erro) {
              avisar(erro.message, true);
            }
          })
        );
      }
      tr.appendChild(acoes);
      corpoTabela.appendChild(tr);
    });
  }

  function dialogo(titulo, montar) {
    $('pl-dialogo-titulo').textContent = titulo;
    const alvo = $('pl-dialogo-corpo');
    alvo.replaceChildren();
    montar(alvo);
    $('pl-dialogo').showModal();
  }

  function convidarAdmin(empresa) {
    dialogo('Convidar administrador de ' + empresa.razaoSocial, (alvo) => {
      const nome = Object.assign(document.createElement('input'), { placeholder: 'Nome' });
      const mail = Object.assign(document.createElement('input'), { placeholder: 'E-mail' });
      alvo.append(nome, mail, botao('Enviar convite', async () => {
        try {
          const r = await chamar('/empresas/' + empresa.id + '/admin', { metodo: 'POST', corpo: { nome: nome.value, email: mail.value } });
          $('pl-dialogo').close();
          avisar(r.mensagem + (r.link ? ' ' + r.link : ''));
        } catch (erro) {
          avisar(erro.message, true);
          $('pl-dialogo').close();
        }
      }));
    });
  }

  async function verBanco(empresa) {
    try {
      const { banco } = await chamar('/empresas/' + empresa.id + '/banco');
      dialogo('Banco de ' + empresa.razaoSocial, (alvo) => {
        const lista = document.createElement('dl');
        const linhas = [
          ['Arquivo', banco.arquivo],
          ['Tamanho', banco.tamanhoKb + ' KB'],
          ['Tabelas', banco.totalTabelas],
          ['Usuários', banco.contagens.usuarios],
          ['Colaboradores', banco.contagens.colaboradores],
          ['Alojamentos', banco.contagens.alojamentos],
          ['Veículos', banco.contagens.veiculos],
          ['Registros de auditoria', banco.contagens.logs],
          ['Integridade do log', banco.integridade && banco.integridade.integro ? 'Íntegro' : 'Verificar']
        ];
        linhas.forEach(([k, v]) => {
          const dt = document.createElement('dt');
          dt.textContent = k;
          const dd = document.createElement('dd');
          dd.textContent = String(v);
          lista.append(dt, dd);
        });
        alvo.appendChild(lista);
      });
    } catch (erro) {
      avisar(erro.message, true);
    }
  }

  const num = (n) => Number(n || 0).toLocaleString('pt-BR');
  const kbTexto = (kb) => (kb >= 1024 ? (kb / 1024).toFixed(1).replace('.', ',') + ' MB' : kb + ' KB');

  function el(tag, classe, texto) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  function cartao(rotulo, valor, sub, alerta) {
    const c = el('div', 'pl-cartao' + (alerta ? ' alerta' : ''));
    c.append(el('span', '', rotulo), el('strong', '', String(valor)));
    if (sub) c.appendChild(el('small', '', sub));
    return c;
  }

  function abrirAba(nome) {
    document.querySelectorAll('#pl-abas button').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome));
    document.querySelectorAll('.pl-painel').forEach((p) => { p.hidden = p.dataset.painel !== nome; });
    try { history.replaceState(null, '', '#' + nome); } catch (_) {}
    if (nome === 'contas') carregarContas().catch((e) => avisar(e.message, true));
    if (nome === 'banco') carregarBanco().catch((e) => avisar(e.message, true));
    if (nome === 'geral') carregarResumo().catch((e) => avisar(e.message, true));
  }

  async function carregarResumo() {
    const r = await chamar('/resumo');
    const c = $('pl-cartoes');
    c.replaceChildren(
      cartao('Empresas', r.empresas, r.ativas + ' ativas'),
      cartao('Contas ativas', num(r.usuarios)),
      cartao('Colaboradores', num(r.colaboradores)),
      cartao('Veículos', num(r.veiculos), num(r.alojamentos) + ' alojamentos'),
      cartao('Bancos', kbTexto(r.bancoKb), 'soma de todas as empresas'),
      cartao('Receita mensal', 'R$ ' + (r.receitaMensalCentavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }), r.cobrancaAtiva ? 'cobrança ligada' : 'cobrança desligada (estimativa)'),
      cartao('Em atraso', r.comAtraso, '', r.comAtraso > 0),
      cartao('Sem plano', r.semPlano, 'empresas sem limites'),
      cartao('E-mails aguardando', r.emailsAguardando, 'liberados e ainda não usados')
    );
    const t = $('pl-recentes');
    t.replaceChildren();
    if (!r.recentes.length) t.appendChild(el('tr')).appendChild(celula('Nenhuma empresa ainda.'));
    r.recentes.forEach((e) => {
      const tr = el('tr');
      tr.append(celula(e.razaoSocial), celula(e.criadaEm || ''));
      t.appendChild(tr);
    });
  }

  let contas = [];
  async function carregarContas() {
    const d = await chamar('/contas');
    contas = d.contas;
    desenharContas();
    const t = $('pl-devs');
    t.replaceChildren();
    d.devs.forEach((x) => {
      const tr = el('tr');
      tr.append(celula(x.nome, x.login), celula(x.ativo ? 'Ativo' : 'Inativo'));
      t.appendChild(tr);
    });
  }

  function desenharContas() {
    const q = $('pl-busca-conta').value.trim().toLowerCase();
    const perfil = $('pl-filtro-perfil').value;
    const t = $('pl-contas');
    t.replaceChildren();
    const lista = contas.filter((c) => (!perfil || c.perfil === perfil) &&
      (!q || [c.nome, c.email, c.login, c.empresa].some((v) => String(v || '').toLowerCase().includes(q))));
    if (!lista.length) {
      const tr = el('tr');
      const td = celula('Nenhuma conta encontrada.');
      td.colSpan = 5;
      tr.appendChild(td);
      t.appendChild(tr);
    }
    lista.forEach((c) => {
      const tr = el('tr');
      tr.append(celula(c.nome, c.email || c.login), celula(c.empresa, c.empresaAtiva ? '' : 'empresa desativada'), celula(c.perfil === 'admin' ? 'Admin' : 'Operador'), celula(c.ativo ? 'Ativa' : 'Desativada'));
      const acoes = el('td', 'pl-linha-acoes');
      acoes.appendChild(botao(c.ativo ? 'Desativar' : 'Reativar', async () => {
        if (c.ativo && !window.confirm('Desativar a conta de ' + c.nome + '?')) return;
        try {
          avisar((await chamar('/empresas/' + c.empresaId + '/contas/' + c.id + '/ativo', { metodo: 'PUT', corpo: { ativo: !c.ativo } })).mensagem);
          carregarContas();
        } catch (erro) {
          avisar(erro.message, true);
        }
      }));
      tr.appendChild(acoes);
      t.appendChild(tr);
    });
  }

  async function carregarBanco() {
    const { empresas: lista } = await chamar('/banco');
    const boas = lista.filter((e) => !e.erro);
    const totalKb = boas.reduce((t, e) => t + e.tamanhoKb, 0);
    const problemas = boas.filter((e) => !e.integridadeBanco || !(e.integridadeLog && e.integridadeLog.integro)).length;
    $('pl-banco-cartoes').replaceChildren(
      cartao('Bancos', lista.length, 'um por empresa'),
      cartao('Tamanho total', kbTexto(Math.round(totalKb * 10) / 10)),
      cartao('Registros', num(boas.reduce((t, e) => t + e.registros, 0))),
      cartao('Com problema', problemas, problemas ? 'verificar integridade' : 'tudo íntegro', problemas > 0)
    );
    const alvo = $('pl-banco-lista');
    alvo.replaceChildren();
    lista.forEach((e) => {
      const b = el('div', 'pl-bloco');
      const cab = el('header');
      cab.appendChild(el('h3', '', e.razaoSocial));
      if (e.erro) {
        b.append(cab, el('p', '', 'Não foi possível ler: ' + e.erro));
        alvo.appendChild(b);
        return;
      }
      const okLog = e.integridadeLog && e.integridadeLog.integro;
      const selo = el('span', 'pl-selo ' + (e.integridadeBanco && okLog ? 'ok' : ''), e.integridadeBanco && okLog ? 'íntegro' : 'verificar');
      cab.appendChild(selo);
      const info = el('p', '', e.arquivo + ' · ' + kbTexto(e.tamanhoKb) + (e.walKb ? ' (+' + kbTexto(e.walKb) + ' de log)' : '') + ' · ' + num(e.registros) + ' registros');
      info.style.margin = '0';
      info.style.color = 'var(--texto-fraco)';
      const maior = Math.max(1, ...e.tabelas.map((x) => x.linhas));
      const tab = el('table');
      const corpoTab = el('tbody');
      e.tabelas.forEach((x) => {
        const tr = el('tr');
        const barra = el('div', 'pl-barra');
        const i = el('i');
        i.style.width = Math.max(2, Math.round((x.linhas / maior) * 100)) + '%';
        barra.appendChild(i);
        const tdBarra = el('td');
        tdBarra.style.width = '40%';
        tdBarra.appendChild(barra);
        const tdN = celula(num(x.linhas));
        tdN.style.textAlign = 'right';
        tr.append(celula(x.nome), tdBarra, tdN);
        corpoTab.appendChild(tr);
      });
      tab.appendChild(corpoTab);
      const caixaTab = el('div', 'pl-tabela');
      caixaTab.appendChild(tab);
      const acoes = el('div', 'pl-acoes');
      acoes.style.justifyContent = 'flex-start';
      acoes.append(
        botao('Baixar backup', () => { window.location.href = '/api/plataforma/empresas/' + e.empresaId + '/backup'; }),
        botao('Verificar agora', () => carregarBanco().then(() => avisar('Bancos verificados.')).catch((x) => avisar(x.message, true)))
      );
      b.append(cab, info, caixaTab, acoes);
      alvo.appendChild(b);
    });
  }

  document.querySelectorAll('#pl-abas button').forEach((b) => b.addEventListener('click', () => abrirAba(b.dataset.aba)));
  $('pl-busca-conta').addEventListener('input', desenharContas);
  $('pl-filtro-perfil').addEventListener('change', desenharContas);

  let planos = [];

  const dinheiro = (c) => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
  const limiteTexto = (v) => (v === null || v === undefined ? '∞' : String(v));

  function campo(rotulo, valor, tipo) {
    const l = document.createElement('label');
    l.textContent = rotulo;
    const i = document.createElement('input');
    i.type = tipo || 'text';
    i.value = valor === null || valor === undefined ? '' : valor;
    return { l, i };
  }

  function caixa(rotulo, marcado) {
    const l = document.createElement('label');
    l.className = 'pl-linha-check';
    const i = document.createElement('input');
    i.type = 'checkbox';
    i.checked = Boolean(marcado);
    l.append(i, document.createTextNode(rotulo));
    return { l, i };
  }

  async function carregarPlanos() {
    const dados = await chamar('/planos');
    planos = dados.planos;
    const selo = $('pl-cobranca');
    selo.textContent = dados.cobrancaAtiva ? 'cobrança ligada' : 'cobrança desligada (uso sem limites)';
    selo.classList.toggle('ligada', dados.cobrancaAtiva);
    const alvo = $('pl-planos');
    alvo.replaceChildren();
    planos.forEach((p) => {
      const tr = document.createElement('tr');
      tr.appendChild(celula(p.nome));
      tr.appendChild(celula(p.preco_centavos ? dinheiro(p.preco_centavos) : 'sob consulta'));
      tr.appendChild(celula(limiteTexto(p.limite_usuarios) + ' usuários', limiteTexto(p.limite_colaboradores) + ' colab. · ' + limiteTexto(p.limite_veiculos) + ' veíc. · ' + limiteTexto(p.limite_alojamentos) + ' aloj.'));
      tr.appendChild(celula((p.ia ? 'IA' : 'sem IA') + ' · ' + (p.telegram ? 'Telegram' : 'sem Telegram')));
      const acoes = document.createElement('td');
      acoes.className = 'pl-linha-acoes';
      acoes.appendChild(botao('Editar', () => editarPlano(p)));
      tr.appendChild(acoes);
      alvo.appendChild(tr);
    });
  }

  function editarPlano(p) {
    dialogo(p ? 'Editar plano ' + p.nome : 'Novo plano', (alvo) => {
      const nome = campo('Nome', p && p.nome);
      const preco = campo('Preço por mês (R$)', p ? p.preco_centavos / 100 : 0, 'number');
      const us = campo('Limite de usuários (vazio = sem limite)', p && p.limite_usuarios, 'number');
      const co = campo('Limite de colaboradores', p && p.limite_colaboradores, 'number');
      const ve = campo('Limite de veículos', p && p.limite_veiculos, 'number');
      const al = campo('Limite de alojamentos', p && p.limite_alojamentos, 'number');
      const ia = caixa('Assistente de IA', p ? p.ia : true);
      const tg = caixa('Alertas por Telegram', p ? p.telegram : true);
      [nome, preco, us, co, ve, al].forEach((c) => alvo.append(c.l, c.i));
      alvo.append(ia.l, tg.l, botao('Salvar plano', async () => {
        try {
          const r = await chamar(p ? '/planos/' + p.id : '/planos', {
            metodo: p ? 'PUT' : 'POST',
            corpo: {
              nome: nome.i.value, preco_centavos: Math.round(Number(preco.i.value || 0) * 100),
              limite_usuarios: us.i.value, limite_colaboradores: co.i.value, limite_veiculos: ve.i.value, limite_alojamentos: al.i.value,
              ia: ia.i.checked, telegram: tg.i.checked
            }
          });
          $('pl-dialogo').close();
          avisar(r.mensagem);
          await carregarPlanos();
          carregarEmpresas();
        } catch (erro) {
          avisar(erro.message, true);
          $('pl-dialogo').close();
        }
      }));
    });
  }

  function planoDaEmpresa(e, plano) {
    dialogo('Plano de ' + e.razaoSocial, (alvo) => {
      const l = document.createElement('label');
      l.textContent = 'Plano';
      const sel = document.createElement('select');
      const vazio = Object.assign(document.createElement('option'), { value: '', textContent: 'Sem plano (sem limites)' });
      sel.appendChild(vazio);
      planos.forEach((p) => sel.appendChild(Object.assign(document.createElement('option'), { value: p.id, textContent: p.nome })));
      sel.value = e.planoId || '';
      const venc = campo('Vencimento (AAAA-MM-DD, vazio = sem vencimento)', e.vencimento, 'date');
      const lim = e.limites || {};
      const us = campo('Limite de usuários só desta empresa (vazio = usa o do plano)', lim.usuarios, 'number');
      const co = campo('Limite de colaboradores só desta empresa', lim.colaboradores, 'number');
      const ve = campo('Limite de veículos só desta empresa', lim.veiculos, 'number');
      const al = campo('Limite de alojamentos só desta empresa', lim.alojamentos, 'number');
      alvo.append(l, sel, venc.l, venc.i);
      [us, co, ve, al].forEach((c) => alvo.append(c.l, c.i));
      alvo.append(botao('Salvar', async () => {
        const limites = {};
        [['usuarios', us], ['colaboradores', co], ['veiculos', ve], ['alojamentos', al]].forEach(([k, c]) => {
          if (c.i.value !== '') limites[k] = c.i.value;
        });
        try {
          const r = await chamar('/empresas/' + e.id + '/plano', { metodo: 'PUT', corpo: { planoId: sel.value, vencimento: venc.i.value, limites: limites } });
          $('pl-dialogo').close();
          avisar(r.mensagem);
          carregarEmpresas();
        } catch (erro) {
          avisar(erro.message, true);
          $('pl-dialogo').close();
        }
      }));
    });
  }

  $('pl-novo-plano').addEventListener('click', () => editarPlano(null));

  async function carregarEmpresas() {
    const { empresas } = await chamar('/empresas');
    const alvo = $('pl-empresas');
    alvo.replaceChildren();
    empresas.forEach((e) => {
      const tr = document.createElement('tr');
      tr.appendChild(celula(e.razaoSocial, (e.cnpj || '') + (e.segmento ? ' · ' + e.segmento : '')));
      const plano = planos.find((p) => p.id === e.planoId);
      tr.appendChild(celula(plano ? plano.nome : 'Sem plano', (e.vencimento ? 'vence ' + e.vencimento : 'sem vencimento') + (e.situacao && e.situacao.estado !== 'em_dia' ? ' · ' + e.situacao.estado : '')));
      tr.appendChild(celula(e.contagens.usuarios + ' usuários', e.contagens.colaboradores + ' colaboradores · ' + e.contagens.alojamentos + ' alojamentos · ' + e.contagens.veiculos + ' veículos'));
      tr.appendChild(celula(e.tamanhoKb + ' KB'));
      tr.appendChild(celula(e.ativa ? 'Ativa' : 'Desativada', e.criadaEm || ''));
      const acoes = document.createElement('td');
      acoes.className = 'pl-linha-acoes';
      acoes.append(
        botao('Abrir sistema', async () => {
          try {
            const r = await chamar('/empresas/' + e.id + '/entrar', { metodo: 'POST' });
            window.location.href = r.destino;
          } catch (erro) {
            avisar(erro.message, true);
          }
        }),
        botao('Plano', () => planoDaEmpresa(e, plano)),
        botao('Convidar admin', () => convidarAdmin(e)),
        botao('Banco', () => abrirAba('banco')),
        botao('Backup', () => { window.location.href = '/api/plataforma/empresas/' + e.id + '/backup'; }),
        botao(e.ativa ? 'Desativar' : 'Reativar', async () => {
          if (e.ativa && !window.confirm('Desativar ' + e.razaoSocial + '? Quem está logado será desconectado.')) return;
          try {
            avisar((await chamar('/empresas/' + e.id + '/ativa', { metodo: 'PUT', corpo: { ativa: !e.ativa } })).mensagem);
            carregarEmpresas();
          } catch (erro) {
            avisar(erro.message, true);
          }
        })
      );
      tr.appendChild(acoes);
      alvo.appendChild(tr);
    });
  }

  $('pl-form-email').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const r = await chamar('/emails-liberados', { metodo: 'POST', corpo: { email: $('pl-email').value, observacao: $('pl-obs').value } });
      avisar(r.mensagem);
      $('pl-email').value = '';
      $('pl-obs').value = '';
      carregarEmails();
    } catch (erro) {
      avisar(erro.message, true);
    }
  });

  $('pl-sair').addEventListener('click', async () => {
    await chamarApi('/api/auth/sair', { metodo: 'POST' });
    window.location.href = '/login';
  });

  (async function iniciar() {
    const eu = await chamarApi('/api/auth/eu').catch(() => null);
    if (!eu || !eu.ok || !eu.dados.usuario || eu.dados.usuario.perfil !== 'dev') {
      window.location.href = '/login';
      return;
    }
    $('pl-usuario').textContent = eu.dados.usuario.nome || eu.dados.usuario.login;
    corpo.hidden = false;
    try {
      await carregarPlanos();
      await Promise.all([carregarEmails(), carregarEmpresas()]);
      const aba = (location.hash || '').slice(1);
      abrirAba(document.querySelector('#pl-abas [data-aba="' + aba + '"]') ? aba : 'geral');
    } catch (erro) {
      avisar(erro.message, true);
    }
  })();
})();
