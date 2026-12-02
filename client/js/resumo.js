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

    // Cards novos do redesign: resumo em texto, gráfico de tendência e distribuição da frota.
    this.resumoIaTexto = document.getElementById('resumo-ia-texto');
    this.botaoResumoIa = document.getElementById('botao-resumo-ia-painel');
    this.graficoOcupacao = document.getElementById('grafico-ocupacao');
    this.graficoOcupacaoPico = document.getElementById('grafico-ocupacao-pico');
    this.graficoFrota = document.getElementById('grafico-frota');
    this.graficoFrotaTotal = document.getElementById('grafico-frota-total');
    if (this.botaoResumoIa) {
      this.botaoResumoIa.addEventListener('click', () => this.gerarSinteseIa());
    }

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
      // ponto dourado de "unidade ativa" (mesmo do mapa) antes do nome
      const ponto = document.createElement('i');
      ponto.className = 'ponto-unidade';
      ponto.setAttribute('aria-hidden', 'true');
      nome.prepend(ponto);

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

  desenharResumoIa(dados) {
    if (!this.resumoIaTexto) return;
    const pctFrota = this.porcentagem(dados.veiculosEmUso, dados.totalVeiculos);
    const pctLeitos = this.porcentagem(dados.leitosOcupados, dados.totalLeitos);
    const qtdAlertas = (dados.alertas || []).length;

    const partes = [
      'Frota com ' + pctFrota + '% em uso (' + dados.veiculosDisponiveis + ' disponíveis' +
        (dados.veiculosManutencao > 0 ? ', ' + dados.veiculosManutencao + ' em oficina' : '') + ').',
      'Alojamentos operando a ' + pctLeitos + '% da capacidade (' + dados.vagasDisponiveis + ' leitos livres).'
    ];
    if (qtdAlertas > 0) {
      partes.push(qtdAlertas + (qtdAlertas === 1 ? ' alerta aberto exige conferência.' : ' alertas abertos exigem conferência.'));
    } else {
      partes.push('Nenhuma pendência crítica aberta no momento.');
    }
    this.resumoIaTexto.textContent = partes.join(' ');
  }

  async gerarSinteseIa() {
    if (!this.botaoResumoIa || !this.resumoIaTexto) return;
    this.botaoResumoIa.disabled = true;
    const textoOriginal = this.botaoResumoIa.textContent;
    this.botaoResumoIa.textContent = 'Analisando...';

    const hoje = new Date();
    const inicio = new Date(hoje.getTime() - 30 * 86400000);
    const fmt = (d) => d.toISOString().slice(0, 10);

    const resposta = await chamarApi('/api/ia/resumo', {
      metodo: 'POST',
      corpo: { de: fmt(inicio), ate: fmt(hoje) }
    });

    this.botaoResumoIa.disabled = false;
    this.botaoResumoIa.textContent = textoOriginal;

    if (resposta.ok && resposta.dados && resposta.dados.resposta) {
      this.resumoIaTexto.textContent = resposta.dados.resposta;
    } else {
      this.mostrarAviso((resposta.dados && resposta.dados.erro) || 'IA indisponível no momento.');
    }
  }

  // Linha suave que nunca passa dos pontos (interpolação monotônica), para a curva não "inventar" picos.
  caminhoSuave(pts) {
    const n = pts.length;
    const dx = [];
    const m = [];
    for (let i = 0; i < n - 1; i++) {
      dx.push(pts[i + 1].x - pts[i].x);
      m.push((pts[i + 1].y - pts[i].y) / dx[i]);
    }
    const t = [m[0]];
    for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
    t.push(m[n - 2]);
    for (let i = 0; i < n - 1; i++) {
      if (m[i] === 0) {
        t[i] = 0;
        t[i + 1] = 0;
      } else {
        const a = t[i] / m[i];
        const b = t[i + 1] / m[i];
        const soma = a * a + b * b;
        if (soma > 9) {
          const k = 3 / Math.sqrt(soma);
          t[i] = k * a * m[i];
          t[i + 1] = k * b * m[i];
        }
      }
    }
    let d = 'M' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
    for (let i = 0; i < n - 1; i++) {
      d +=
        ' C' + (pts[i].x + dx[i] / 3).toFixed(1) + ' ' + (pts[i].y + (t[i] * dx[i]) / 3).toFixed(1) +
        ' ' + (pts[i + 1].x - dx[i] / 3).toFixed(1) + ' ' + (pts[i + 1].y - (t[i + 1] * dx[i]) / 3).toFixed(1) +
        ' ' + pts[i + 1].x.toFixed(1) + ' ' + pts[i + 1].y.toFixed(1);
    }
    return d;
  }

  desenharGraficoOcupacao(serie) {
    if (!this.graficoOcupacao) return;
    const pontos = Array.isArray(serie) ? serie : [];
    if (pontos.length < 2) {
      this.graficoOcupacao.innerHTML = '<p class="texto-vazio">Ainda não há histórico suficiente para o gráfico.</p>';
      if (this.graficoOcupacaoPico) this.graficoOcupacaoPico.textContent = '—';
      return;
    }
    this.serieOcupacao = pontos;
    const pico = Math.max(...pontos.map((p) => p.pct), 0);
    if (this.graficoOcupacaoPico) this.graficoOcupacaoPico.textContent = 'Pico ' + pico + '%';

    // Redesenha com a largura real do cartão (o texto do eixo não pode esticar com o desenho).
    if (!this.observadorGrafico && typeof ResizeObserver === 'function') {
      this.observadorGrafico = new ResizeObserver(() => this.renderizarGraficoOcupacao());
      this.observadorGrafico.observe(this.graficoOcupacao);
      this.ctx.sinal.addEventListener('abort', () => this.observadorGrafico.disconnect());
    }
    this.renderizarGraficoOcupacao();
  }

  renderizarGraficoOcupacao() {
    const pontos = this.serieOcupacao;
    const area = this.graficoOcupacao;
    if (!pontos || pontos.length < 2 || !area) return;
    const w = Math.max(280, Math.round(area.clientWidth - 40));
    const h = 168;
    const padL = 36;
    const padR = 12;
    const padT = 14;
    const padB = 26;
    const pico = Math.max(...pontos.map((p) => p.pct), 0);
    const topo = Math.min(100, Math.max(20, Math.ceil((pico + 5) / 20) * 20));
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const coords = pontos.map((p, i) => ({
      x: padL + (i / (pontos.length - 1)) * plotW,
      y: padT + plotH - (p.pct / topo) * plotH,
      p: p
    }));

    const grade = [0, 0.5, 1]
      .map((f) => {
        const y = (padT + plotH * (1 - f)).toFixed(1);
        return (
          '<line x1="' + padL + '" y1="' + y + '" x2="' + (w - padR) + '" y2="' + y + '" class="graf-grade"/>' +
          '<text x="' + (padL - 8) + '" y="' + (Number(y) + 3.5) + '" text-anchor="end" class="graf-eixo">' + Math.round(topo * f) + '%</text>'
        );
      })
      .join('');
    // Datas no eixo: a cada 3 dias, sempre incluindo o último.
    const rotulos = coords
      .map((c, i) =>
        (pontos.length - 1 - i) % 3 === 0
          ? '<text x="' + c.x.toFixed(1) + '" y="' + (h - 6) + '" text-anchor="' + (i === 0 ? 'start' : i === pontos.length - 1 ? 'end' : 'middle') + '" class="graf-eixo">' + c.p.dia + '</text>'
          : ''
      )
      .join('');

    const linha = this.caminhoSuave(coords);
    const base = padT + plotH;
    const areaPath = linha + ' L' + coords[coords.length - 1].x.toFixed(1) + ' ' + base + ' L' + coords[0].x.toFixed(1) + ' ' + base + ' Z';
    const ultimo = coords[coords.length - 1];
    const rotuloUltimo = ultimo.p.pct + '%';

    area.innerHTML =
      '<svg class="graf-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Ocupação dos alojamentos nos últimos 14 dias; hoje ' + rotuloUltimo + '">' +
      '<defs><linearGradient id="graf-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity="0.14"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>' +
      grade + rotulos +
      '<path d="' + areaPath + '" fill="url(#graf-area)"/>' +
      '<path d="' + linha + '" fill="none" stroke="currentColor" stroke-opacity="0.75" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<line class="graf-guia" x1="0" y1="' + padT + '" x2="0" y2="' + base + '" visibility="hidden"/>' +
      '<circle class="graf-ponto-hover" r="3.5" visibility="hidden"/>' +
      '<circle class="graf-destaque" cx="' + ultimo.x.toFixed(1) + '" cy="' + ultimo.y.toFixed(1) + '" r="4"/>' +
      '<text class="graf-valor" x="' + (ultimo.x - 10).toFixed(1) + '" y="' + (ultimo.y - 10).toFixed(1) + '" text-anchor="end">' + rotuloUltimo + '</text>' +
      '</svg><div class="graf-dica" role="status" hidden></div>';

    // Dica ao passar o mouse (ou o dedo): dia, percentual e leitos ocupados.
    const svg = area.querySelector('svg');
    const dica = area.querySelector('.graf-dica');
    const guia = svg.querySelector('.graf-guia');
    const bolinha = svg.querySelector('.graf-ponto-hover');
    const mostrar = (evento) => {
      const caixa = svg.getBoundingClientRect();
      const x = evento.clientX - caixa.left;
      let melhor = 0;
      coords.forEach((c, i) => {
        if (Math.abs(c.x - x) < Math.abs(coords[melhor].x - x)) melhor = i;
      });
      const c = coords[melhor];
      guia.setAttribute('x1', c.x.toFixed(1));
      guia.setAttribute('x2', c.x.toFixed(1));
      bolinha.setAttribute('cx', c.x.toFixed(1));
      bolinha.setAttribute('cy', c.y.toFixed(1));
      guia.setAttribute('visibility', 'visible');
      bolinha.setAttribute('visibility', 'visible');
      dica.textContent = c.p.dia + ' · ' + c.p.pct + '% (' + c.p.ocupados + ' de ' + c.p.total + ' leitos)';
      dica.hidden = false;
      const larg = dica.offsetWidth;
      const deslocX = caixa.left - area.getBoundingClientRect().left;
      const deslocY = caixa.top - area.getBoundingClientRect().top;
      dica.style.left = deslocX + Math.min(Math.max(c.x - larg / 2, 0), w - larg) + 'px';
      dica.style.top = deslocY + Math.max(c.y - 42, 0) + 'px';
    };
    const esconder = () => {
      guia.setAttribute('visibility', 'hidden');
      bolinha.setAttribute('visibility', 'hidden');
      dica.hidden = true;
    };
    svg.addEventListener('pointermove', mostrar);
    svg.addEventListener('pointerdown', mostrar);
    svg.addEventListener('pointerleave', esconder);
  }

  // Frota: uma barra só dividida em fatias (parte de um todo) e, embaixo, a lista com número e percentual alinhados.
  desenharGraficoFrota(dados) {
    if (!this.graficoFrota) return;
    const total = Math.max(dados.totalVeiculos || 0, 1);
    if (this.graficoFrotaTotal) {
      this.graficoFrotaTotal.textContent = (dados.totalVeiculos || 0) + ' veículos ativos';
    }
    const fatias = [
      { rotulo: 'Disponíveis', valor: dados.veiculosDisponiveis || 0, classe: 'frota-disp' },
      { rotulo: 'Em uso', valor: dados.veiculosEmUso || 0, classe: 'frota-uso' },
      { rotulo: 'Em manutenção', valor: dados.veiculosManutencao || 0, classe: 'frota-manut' }
    ];

    this.graficoFrota.replaceChildren();
    const barra = document.createElement('div');
    barra.className = 'frota-barra';
    barra.setAttribute('role', 'img');
    barra.setAttribute('aria-label', fatias.map((f) => f.valor + ' ' + f.rotulo.toLowerCase()).join(', '));
    fatias
      .filter((f) => f.valor > 0)
      .forEach((f) => {
        const seg = document.createElement('span');
        seg.className = 'frota-seg ' + f.classe;
        seg.style.flexGrow = String(f.valor);
        barra.appendChild(seg);
      });
    const lista = document.createElement('ul');
    lista.className = 'frota-lista';
    fatias.forEach((f) => {
      const item = document.createElement('li');
      const ponto = document.createElement('i');
      ponto.className = 'frota-ponto ' + f.classe;
      ponto.setAttribute('aria-hidden', 'true');
      const rotulo = document.createElement('span');
      rotulo.className = 'frota-rotulo';
      rotulo.textContent = f.rotulo;
      const valor = document.createElement('strong');
      valor.className = 'frota-valor';
      valor.textContent = String(f.valor);
      const pct = document.createElement('span');
      pct.className = 'frota-pct';
      pct.textContent = this.porcentagem(f.valor, total) + '%';
      item.append(ponto, rotulo, valor, pct);
      lista.appendChild(item);
    });
    this.graficoFrota.append(barra, lista);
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
      this.desenharResumoIa(dados);
      this.desenharGraficoOcupacao(dados.serieOcupacao);
      this.desenharGraficoFrota(dados);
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
