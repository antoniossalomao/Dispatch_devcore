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

  async function carregarEmpresas() {
    const { empresas } = await chamar('/empresas');
    const alvo = $('pl-empresas');
    alvo.replaceChildren();
    empresas.forEach((e) => {
      const tr = document.createElement('tr');
      tr.appendChild(celula(e.razaoSocial, (e.cnpj || '') + (e.segmento ? ' · ' + e.segmento : '')));
      tr.appendChild(celula(e.contagens.usuarios + ' usuários', e.contagens.colaboradores + ' colaboradores · ' + e.contagens.alojamentos + ' alojamentos · ' + e.contagens.veiculos + ' veículos'));
      tr.appendChild(celula(e.tamanhoKb + ' KB'));
      tr.appendChild(celula(e.ativa ? 'Ativa' : 'Desativada', e.criadaEm || ''));
      const acoes = document.createElement('td');
      acoes.className = 'pl-linha-acoes';
      acoes.append(
        botao('Convidar admin', () => convidarAdmin(e)),
        botao('Banco', () => verBanco(e)),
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
      await Promise.all([carregarEmails(), carregarEmpresas()]);
    } catch (erro) {
      avisar(erro.message, true);
    }
  })();
})();
