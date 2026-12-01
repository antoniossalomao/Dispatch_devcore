// Tela inicial do sistema: confere se a pessoa está logada, carrega os números do dia e lista as últimas movimentações.
export default class TelaResumo {
  // ctx vem do js/app/App.js: ctx.sessao() diz quem está logado, ctx.sinal desliga os eventos
  // da janela quando a pessoa sai da tela e ctx.ir('tela') troca de tela sem recarregar.
  constructor(ctx) {
    this.ctx = ctx;
    this.numVeiculosUso = document.getElementById('num-veiculos-uso');
    this.subVeiculosUso = document.getElementById('sub-veiculos-uso');
    this.detalheVeiculosUso = document.getElementById('detalhe-veiculos-uso');
    this.numVeiculosDisp = document.getElementById('num-veiculos-disp');
    this.numAlojamentos = document.getElementById('num-alojamentos');
    this.subAlojamentos = document.getElementById('sub-alojamentos');
    this.detalheAlojamentos = document.getElementById('detalhe-alojamentos');
    this.numVagas = document.getElementById('num-vagas');
    this.listaMov = document.getElementById('lista-movimentacoes');
    this.listaAloj = document.getElementById('lista-alojamentos');
    this.usuarioIniciais = document.getElementById('usuario-iniciais');
    this.perfilNome = document.getElementById('perfil-nome');
    this.perfilTipo = document.getElementById('perfil-tipo');
    this.botaoSair = document.getElementById('botao-sair');
    this.blocoMenuAdmin = document.getElementById('bloco-menu-admin');
    this.nomeEmpresaMenu = document.getElementById('nome-empresa-menu');
    this.campoBusca = document.getElementById('campo-busca');
    this.avisoTela = document.getElementById('aviso-tela');
    this.dataHoje = document.getElementById('data-hoje');
    this.abasFiltro = document.querySelectorAll('.aba-item');
    this.principal = document.getElementById('conteudo');
    this.falha = document.getElementById('resumo-falha');
    this.contagem = document.getElementById('resumo-contagem');
    this.ocupacao = document.getElementById('resumo-ocupacao');
    this.detalheVeiculosDisp = document.getElementById('detalhe-veiculos-disp');
    this.botaoTentar = document.getElementById('resumo-tentar');
    this.botaoTentar.addEventListener('click', () => this.carregarPainel());

    this.movimentacoesAtuais = [];
    this.filtroCategoria = 'todos';

    this.dataHoje.textContent = new Date().toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'short'
    });
    this.linksEmBreve = document.querySelectorAll('.menu-em-breve');

    this.configurarEventos();
    this.pronto = this.carregarPainel();
  }

  configurarEventos() {
    this.abasFiltro.forEach((aba) => {
      aba.addEventListener('click', () => {
        this.abasFiltro.forEach((outra) => {
          outra.classList.remove('ativa');
        });
        aba.classList.add('ativa');
        this.filtroCategoria = aba.dataset.filtro;
        this.aplicarFiltros();
      });
    });

    this.campoBusca.addEventListener('input', this.aplicarFiltros.bind(this));

    this.linksEmBreve.forEach((link) => {
      link.addEventListener('click', (evento) => {
        evento.preventDefault();
        this.mostrarAviso('Módulo "' + link.dataset.tela + '" em construção.');
      });
    });

  }

  mostrarAviso(texto) {
    this.avisoTela.textContent = texto;
    this.avisoTela.hidden = false;
    setTimeout(() => {
      this.avisoTela.hidden = true;
    }, 2800);
  }

  pegarIniciais(nome) {
    const partes = nome.trim().split(' ');
    if (partes.length === 1) {
      return partes[0].slice(0, 2).toUpperCase();
    }
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  classeStatus(status) {
    if (status === 'Ativo') {
      return 'status-tag status-ativo';
    }
    if (status === 'Em uso') {
      return 'status-tag status-uso';
    }
    return 'status-tag status-concluido';
  }

  porcentagem(parte, total) {
    if (!total || total <= 0) {
      return 0;
    }
    return Math.round((parte / total) * 100);
  }

  aplicarFiltros() {
    const termo = this.campoBusca.value.trim().toLowerCase();
    const filtradas = this.movimentacoesAtuais.filter((item) => {
      if (this.filtroCategoria !== 'todos' && item.categoria !== this.filtroCategoria) {
        return false;
      }
      if (termo === '') {
        return true;
      }
      return (
        item.colaborador.toLowerCase().indexOf(termo) !== -1 ||
        item.tipo.toLowerCase().indexOf(termo) !== -1 ||
        item.recurso.toLowerCase().indexOf(termo) !== -1 ||
        item.status.toLowerCase().indexOf(termo) !== -1
      );
    });
    this.desenharTabela(filtradas);
    this.contagem.textContent = filtradas.length + (filtradas.length === 1 ? ' movimentação' : ' movimentações') + ' de ' + this.movimentacoesAtuais.length + ' recentes';
  }

  desenharTabela(lista) {
    this.listaMov.innerHTML = '';
    if (lista.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.className = 'texto-vazio';
      td.textContent = this.movimentacoesAtuais.length
        ? 'Nenhuma movimentação neste filtro. Limpe a busca ou selecione Todas'
        : 'Nenhuma movimentação registrada. Registre uma saída na Frota ou uma estadia em Alojamentos';
      tr.appendChild(td);
      this.listaMov.appendChild(tr);
      return;
    }

    lista.forEach((item) => {
      const tr = document.createElement('tr');

      const tdPessoa = document.createElement('td');
      const spanNome = document.createElement('span');
      spanNome.className = 'pessoa-nome';
      spanNome.textContent = item.colaborador;
      tdPessoa.appendChild(spanNome);

      if (item.cargo) {
        const spanCargo = document.createElement('span');
        spanCargo.className = 'pessoa-cargo';
        spanCargo.textContent = item.cargo;
        tdPessoa.appendChild(spanCargo);
      }

      const tdTipo = document.createElement('td');
      tdTipo.textContent = item.tipo;

      const tdRecurso = document.createElement('td');
      tdRecurso.textContent = item.recurso;

      const tdHorario = document.createElement('td');
      tdHorario.className = 'celula-horario';
      tdHorario.textContent = item.horario;

      const tdStatus = document.createElement('td');
      const tag = document.createElement('span');
      tag.className = this.classeStatus(item.status);
      const ponto = document.createElement('span');
      ponto.className = 'status-ponto';
      tag.appendChild(ponto);
      tag.appendChild(document.createTextNode(item.status));
      tdStatus.appendChild(tag);

      tr.appendChild(tdPessoa);
      tr.appendChild(tdTipo);
      tr.appendChild(tdRecurso);
      tr.appendChild(tdHorario);
      tr.appendChild(tdStatus);
      this.listaMov.appendChild(tr);
    });
  }

  desenharAlojamentos(lista) {
    this.listaAloj.innerHTML = '';
    if (!lista || lista.length === 0) {
      const paragrafo = document.createElement('p');
      paragrafo.className = 'texto-vazio';
      paragrafo.textContent = 'Nenhum alojamento cadastrado ainda.';
      this.listaAloj.appendChild(paragrafo);
      return;
    }

    lista.forEach((alojamento) => {
      const porcentagem = this.porcentagem(alojamento.ocupados, alojamento.total);
      const caixa = document.createElement('div');
      caixa.className = 'unidade-resumo';

      const topo = document.createElement('div');
      topo.className = 'unidade-topo';

      const nome = document.createElement('span');
      nome.className = 'unidade-nome';
      nome.textContent = alojamento.nome;

      if (alojamento.cidade) {
        const cidade = document.createElement('span');
        cidade.className = 'unidade-cidade';
        cidade.textContent = alojamento.cidade;
        nome.appendChild(cidade);
      }

      const numeros = document.createElement('span');
      numeros.className = 'unidade-numeros';
      numeros.textContent = alojamento.ocupados + '/' + alojamento.total + ' leitos';

      topo.appendChild(nome);
      topo.appendChild(numeros);

      const fundoBarra = document.createElement('div');
      fundoBarra.className = 'barra-fundo';
      fundoBarra.setAttribute('role', 'progressbar');
      fundoBarra.setAttribute('aria-label', 'Ocupação de ' + alojamento.nome);
      fundoBarra.setAttribute('aria-valuemin', '0');
      fundoBarra.setAttribute('aria-valuemax', String(Math.max(1, alojamento.total)));
      fundoBarra.setAttribute('aria-valuenow', String(alojamento.ocupados));
      fundoBarra.setAttribute('aria-valuetext', alojamento.ocupados + ' de ' + alojamento.total + ' leitos ocupados');

      const preenchimento = document.createElement('div');
      preenchimento.className =
        'barra-preenchimento ' + (porcentagem >= 80 ? 'barra-azul' : 'barra-verde');
      preenchimento.style.width = porcentagem + '%';
      fundoBarra.appendChild(preenchimento);

      caixa.appendChild(topo);
      caixa.appendChild(fundoBarra);
      const disponibilidade = document.createElement('p');
      disponibilidade.className = 'unidade-disponibilidade';
      const vagas = Math.max(0, alojamento.total - alojamento.ocupados);
      disponibilidade.textContent = vagas === 0 ? 'Sem vagas disponíveis' : vagas + (vagas === 1 ? ' leito disponível' : ' leitos disponíveis');
      if (vagas === 0) disponibilidade.classList.add('unidade-lotada');
      caixa.appendChild(disponibilidade);
      this.listaAloj.appendChild(caixa);
    });
  }

  async carregarPainel() {
    if (this.carregando) return;
    this.carregando = true;
    this.principal.setAttribute('aria-busy', 'true');
    this.falha.hidden = true;
    this.botaoTentar.disabled = true;
    try {
      // Confere primeiro se existe sessão aberta; sem login, volta para a tela inicial.
      const sessao = await this.ctx.sessao();
      if (this.ctx.sinal.aborted) return;
      if (!sessao.ok) {
        window.location.href = 'login';
        return;
      }

      const usuario = sessao.dados.usuario;
      this.perfilNome.textContent = usuario.nome;
      this.perfilTipo.textContent = usuario.perfil;
      this.usuarioIniciais.textContent = this.pegarIniciais(usuario.nome);
      if (usuario.perfil === 'admin') {
        this.blocoMenuAdmin.hidden = false;
      }

      const resposta = await chamarApi('/api/resumo', { sinal: this.ctx.sinal });
      if (this.ctx.sinal.aborted) return;
      if (!resposta.ok) {
        throw new Error('Resumo indisponível');
      }

      const dados = resposta.dados;
      if (dados.nomeEmpresa) {
        this.nomeEmpresaMenu.textContent = dados.nomeEmpresa;
      }

      const pctOcupacao = this.porcentagem(dados.leitosOcupados, dados.totalLeitos);
      this.numVeiculosUso.textContent = dados.veiculosEmUso;
      this.subVeiculosUso.textContent = 'de ' + dados.totalVeiculos + ' na frota';
      this.detalheVeiculosUso.textContent =
        dados.veiculosManutencao > 0
          ? dados.veiculosManutencao + ' em manutenção no momento'
          : 'Nenhum veículo na oficina';

      this.numVeiculosDisp.textContent = dados.veiculosDisponiveis;
      this.detalheVeiculosDisp.textContent =
        'Documentação e CNH validadas na saída';

      this.numAlojamentos.textContent = dados.totalAlojamentos;
      this.subAlojamentos.textContent = dados.totalLeitos + ' leitos no total';
      this.detalheAlojamentos.textContent =
        dados.leitosOcupados + ' leitos ocupados hoje (' + pctOcupacao + '%)';

      this.numVagas.textContent = dados.vagasDisponiveis;
      this.ocupacao.textContent = dados.leitosOcupados + ' de ' + dados.totalLeitos + ' leitos ocupados (' + pctOcupacao + '%)';
      this.movimentacoesAtuais = dados.movimentacoes || [];
      this.aplicarFiltros();
      this.desenharAlojamentos(dados.alojamentos);
    } catch (erro) {
      if (this.ctx.sinal.aborted) return;
      this.falha.hidden = false;
      this.contagem.textContent = 'Dados indisponíveis';
      this.listaMov.innerHTML = '<tr><td colspan="5" class="texto-vazio">Os registros não foram carregados</td></tr>';
      this.listaAloj.textContent = 'Os alojamentos não foram carregados';
      this.ocupacao.textContent = 'Dados indisponíveis';
      // Na falha, o esqueleto de carregamento dá lugar a um traço (nunca a um número inventado).
      [this.numVeiculosUso, this.numVeiculosDisp, this.numAlojamentos, this.numVagas].forEach((campo) => { campo.textContent = '—'; });
      [this.subVeiculosUso, this.detalheVeiculosUso, this.detalheVeiculosDisp, this.subAlojamentos, this.detalheAlojamentos].forEach((campo) => { campo.textContent = 'Dados indisponíveis'; });
    } finally {
      this.carregando = false;
      if (!this.ctx.sinal.aborted) {
        this.principal.setAttribute('aria-busy', 'false');
        this.botaoTentar.disabled = false;
      }
    }
  }
}
