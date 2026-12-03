// Tela de relatórios: ocupação média, uso/ociosidade da frota, gargalos, consulta de condutor (multas) e perguntas à IA.
export default class TelaRelatorios {
  // ctx vem do js/app/App.js: ctx.sessao() diz quem está logado, ctx.sinal desliga os eventos
  // da janela quando a pessoa sai da tela e ctx.ir('tela') troca de tela sem recarregar.
  constructor(ctx) {
    this.ctx = ctx;
    this.nomeEmpresaMenu = document.getElementById('nome-empresa-menu');
    this.usuarioIniciais = document.getElementById('usuario-iniciais');
    this.perfilNome = document.getElementById('perfil-nome');
    this.perfilTipo = document.getElementById('perfil-tipo');
    this.botaoSair = document.getElementById('botao-sair');
    this.blocoMenuAdmin = document.getElementById('bloco-menu-admin');
    this.toast = document.getElementById('toast-rel');
    this.timerToast = null;
    this.campoDe = document.getElementById('rel-de');
    this.campoAte = document.getElementById('rel-ate');
    this.veiculosCarregados = false;

    this.configurarEventos();
    this.iniciar();

    // O App.js manda o relatório montado pela IA (ferramenta gerar_relatorio) depois de abrir esta tela.
    document.addEventListener('dispatch:relatorio-ia', (evento) => this.mostrarRelatorioIa(evento.detail), {
      signal: this.ctx.sinal
    });
  }

  // ===== relatório montado pela IA =====

  formatarDataCurta(texto) {
    const partes = String(texto || '').slice(0, 10).split('-');
    return partes.length === 3 ? partes[2] + '/' + partes[1] + '/' + partes[0] : String(texto || '');
  }

  criar(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  }

  tabelaRelatorio(colunas, linhas) {
    const tabela = this.criar('table', 'tabela rel-gerado-tabela');
    const cabeca = this.criar('tr');
    colunas.forEach((coluna) => cabeca.appendChild(this.criar('th', '', coluna)));
    tabela.appendChild(this.criar('thead')).appendChild(cabeca);
    const corpo = this.criar('tbody');
    linhas.forEach((linha) => {
      const tr = this.criar('tr');
      linha.forEach((valor) => tr.appendChild(this.criar('td', '', String(valor))));
      corpo.appendChild(tr);
    });
    tabela.appendChild(corpo);
    const area = this.criar('div', 'tabela-area');
    area.appendChild(tabela);
    return area;
  }

  textoDoRelatorio(dados) {
    const linhas = [
      'Relatório operacional — ' + (dados.empresa || ''),
      'Período: ' + this.formatarDataCurta(dados.periodo.de) + ' a ' + this.formatarDataCurta(dados.periodo.ate),
      '',
      dados.resumo || '',
      '',
      'Ocupação dos alojamentos'
    ];
    (dados.ocupacao || []).forEach((a) => linhas.push('- ' + a.nome + ': ' + a.ocupacao_media_pct + '% (' + a.ocupados_agora + '/' + a.leitos + ' leitos agora)'));
    linhas.push('', 'Uso da frota');
    (dados.frota || []).forEach((v) => linhas.push('- ' + v.placa + ' ' + v.modelo + ': ' + v.viagens + ' viagens, ' + v.km_rodados + ' km, ' + v.utilizacao_pct + '% de utilização'));
    linhas.push('', 'Gargalos');
    (dados.gargalos || []).forEach((g) => linhas.push('- ' + g.mensagem));
    return linhas.join('\n');
  }

  mostrarRelatorioIa(dados) {
    const caixa = document.getElementById('rel-gerado');
    if (!caixa || !dados || !dados.periodo) return;
    caixa.replaceChildren();

    const topo = this.criar('div', 'rel-gerado-topo');
    const titulos = this.criar('div');
    const titulo = this.criar('h2', 'bloco-titulo', 'Relatório operacional');
    titulo.id = 'rel-gerado-titulo';
    titulos.appendChild(titulo);
    titulos.appendChild(
      this.criar(
        'p',
        'bloco-subtitulo',
        (dados.empresa ? dados.empresa + ' · ' : '') +
          this.formatarDataCurta(dados.periodo.de) + ' a ' + this.formatarDataCurta(dados.periodo.ate) +
          ' · gerado pela IA em ' + this.formatarDataCurta(dados.geradoEm) + ' ' + String(dados.geradoEm || '').slice(11, 16)
      )
    );
    const botoes = this.criar('div', 'rel-gerado-botoes');
    const imprimir = this.criar('button', 'btn-secundario', 'Imprimir');
    imprimir.type = 'button';
    imprimir.addEventListener('click', () => {
      document.body.classList.add('imprimindo-relatorio');
      window.print();
      setTimeout(() => document.body.classList.remove('imprimindo-relatorio'), 500);
    });
    const copiar = this.criar('button', 'btn-secundario', 'Copiar texto');
    copiar.type = 'button';
    copiar.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.textoDoRelatorio(dados));
        copiar.textContent = 'Copiado';
      } catch (erro) {
        copiar.textContent = 'Não foi possível copiar';
      }
      setTimeout(() => (copiar.textContent = 'Copiar texto'), 1800);
    });
    const fechar = this.criar('button', 'btn-fantasma', 'Fechar');
    fechar.type = 'button';
    fechar.addEventListener('click', () => {
      caixa.hidden = true;
      caixa.replaceChildren();
    });
    [imprimir, copiar, fechar].forEach((botao) => botoes.appendChild(botao));
    topo.appendChild(titulos);
    topo.appendChild(botoes);
    caixa.appendChild(topo);

    const corpo = this.criar('div', 'rel-gerado-corpo');

    if (dados.resumo) {
      const resumo = this.criar('section', 'rel-gerado-secao');
      resumo.appendChild(this.criar('h3', 'rel-gerado-subtitulo', 'Resumo da IA'));
      resumo.appendChild(this.criar('p', 'rel-gerado-resumo', dados.resumo));
      resumo.appendChild(this.criar('p', 'campo-dica', 'Texto escrito pela IA a partir dos números abaixo. Confira os dados antes de compartilhar.'));
      corpo.appendChild(resumo);
    }

    const ocupacao = dados.ocupacao || [];
    const frota = dados.frota || [];
    const gargalos = dados.gargalos || [];
    const mov = dados.movimentacoes || { total: 0, por_tipo: {} };
    // Os totais vêm calculados do servidor (os mesmos números que a IA recebeu), para texto e indicadores não divergirem.
    const totais = (dados.indicadores && dados.indicadores.totais) || {};
    const mediaOcup =
      totais.ocupacao_media_periodo_pct !== undefined
        ? totais.ocupacao_media_periodo_pct
        : ocupacao.length
          ? Math.round((ocupacao.reduce((soma, a) => soma + a.ocupacao_media_pct, 0) / ocupacao.length) * 10) / 10
          : 0;
    const kmTotal = frota.reduce((soma, v) => soma + v.km_rodados, 0);
    const viagens = frota.reduce((soma, v) => soma + v.viagens, 0);

    const indicadores = this.criar('div', 'rel-gerado-kpis');
    [
      ['Ocupação média', mediaOcup + '%'],
      ['Viagens no período', viagens],
      ['Km rodados', kmTotal.toLocaleString('pt-BR')],
      ['Movimentações', mov.total],
      ['Pontos de atenção', gargalos.length]
    ].forEach(([rotulo, valor]) => {
      const cartao = this.criar('div', 'rel-gerado-kpi');
      cartao.appendChild(this.criar('span', 'kpi-rotulo', rotulo));
      cartao.appendChild(this.criar('strong', 'kpi-numero', String(valor)));
      indicadores.appendChild(cartao);
    });
    corpo.appendChild(indicadores);

    if (ocupacao.length) {
      const secao = this.criar('section', 'rel-gerado-secao');
      secao.appendChild(this.criar('h3', 'rel-gerado-subtitulo', 'Ocupação dos alojamentos'));
      secao.appendChild(
        this.tabelaRelatorio(
          ['Alojamento', 'Cidade', 'Leitos', 'Ocupados agora', 'Ocupação média', 'Entradas'],
          ocupacao.map((a) => [a.nome, a.cidade, a.leitos, a.ocupados_agora, a.ocupacao_media_pct + '%', a.entradas_no_periodo])
        )
      );
      corpo.appendChild(secao);
    }

    if (frota.length) {
      const secao = this.criar('section', 'rel-gerado-secao');
      secao.appendChild(this.criar('h3', 'rel-gerado-subtitulo', 'Uso da frota'));
      secao.appendChild(
        this.tabelaRelatorio(
          ['Veículo', 'Viagens', 'Km rodados', 'Utilização', 'Ociosidade', 'Dias sem uso'],
          frota.map((v) => [v.placa + ' · ' + v.modelo, v.viagens, v.km_rodados.toLocaleString('pt-BR'), v.utilizacao_pct + '%', v.ociosidade_pct + '%', v.dias_sem_uso])
        )
      );
      corpo.appendChild(secao);
    }

    if (gargalos.length) {
      const secao = this.criar('section', 'rel-gerado-secao');
      secao.appendChild(this.criar('h3', 'rel-gerado-subtitulo', 'Pontos de atenção'));
      const lista = this.criar('ul', 'rel-gerado-lista');
      gargalos.forEach((g) => lista.appendChild(this.criar('li', '', g.mensagem)));
      secao.appendChild(lista);
      corpo.appendChild(secao);
    }

    const tipos = Object.keys(mov.por_tipo || {});
    if (tipos.length) {
      const secao = this.criar('section', 'rel-gerado-secao');
      secao.appendChild(this.criar('h3', 'rel-gerado-subtitulo', 'Movimentações por tipo'));
      secao.appendChild(
        this.tabelaRelatorio(['Tipo', 'Quantidade'], tipos.map((tipo) => [tipo, mov.por_tipo[tipo]]))
      );
      corpo.appendChild(secao);
    }

    caixa.appendChild(corpo);
    caixa.hidden = false;
    caixa.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  configurarEventos() {
    document.querySelectorAll('[data-fechar]').forEach((botao) => {
      botao.addEventListener('click', () => {
        this.fecharModal(botao.dataset.fechar);
      });
    });

    document.getElementById('rel-exportar').addEventListener('click', () => this.exportarCsv());
    document.querySelectorAll('.rel-aba').forEach((botao) => {
      botao.addEventListener('click', () => {
        this.mostrarAba(botao.dataset.aba);
      });
    });

    ['rel-pessoas-situacao', 'rel-pessoas-obra'].forEach((id) =>
      document.getElementById(id).addEventListener('change', () => this.carregarPessoas())
    );
    ['rel-pessoas-busca', 'rel-mov-busca'].forEach((id) =>
      document.getElementById(id).addEventListener('input', () => {
        clearTimeout(this.timerBusca);
        this.timerBusca = setTimeout(() => (id === 'rel-mov-busca' ? this.carregarMovimentacoes() : this.carregarPessoas()), 250);
      })
    );
    document.getElementById('rel-mov-tipo').addEventListener('change', () => this.carregarMovimentacoes());
    this.campoDe.addEventListener('change', this.carregarTudo.bind(this));
    this.campoAte.addEventListener('change', this.carregarTudo.bind(this));

    document
      .getElementById('form-dirigindo')
      .addEventListener('submit', this.consultarCondutor.bind(this));
  }

  async consultarCondutor(evento) {
    evento.preventDefault();
    const caixa = document.getElementById('dir-resultado');
    // Só a última consulta vale: se duas saírem juntas, a resposta mais antiga não pode sobrescrever a nova.
    const pedido = (this.pedidoCondutor = (this.pedidoCondutor || 0) + 1);
    const resposta = await chamarApi(
      '/api/relatorios/quem-dirigia?veiculo_id=' +
        document.getElementById('dir-veiculo').value +
        '&quando=' +
        encodeURIComponent(document.getElementById('dir-quando').value)
    );
    if (pedido !== this.pedidoCondutor || this.ctx.sinal.aborted) return;

    caixa.hidden = false;
    if (!resposta.ok) {
      caixa.className = 'resultado-caixa resultado-erro';
      caixa.textContent = resposta.dados.erro || 'Erro na consulta.';
      return;
    }

    const dados = resposta.dados;
    if (dados.encontrado) {
      caixa.className = 'resultado-caixa resultado-ok';
      caixa.innerHTML =
        '<strong>' +
        this.esc(dados.motorista) +
        '</strong> (matrícula ' +
        this.esc(dados.matricula) +
        ') dirigia o ' +
        this.esc(dados.veiculo.modelo) +
        ' ' +
        this.esc(dados.veiculo.placa) +
        '.<br>' +
        'Destino: ' +
        this.esc(dados.destino) +
        '<br>Saída: ' +
        this.formatarData(dados.saida) +
        (dados.retorno ? ' · Volta: ' + this.formatarData(dados.retorno) : ' · ainda em trânsito') +
        (dados.passageiros.length
          ? '<br>Passageiros: ' + this.esc(dados.passageiros.join(', '))
          : '');
    } else {
      // Quando houver diferença no hodômetro sem saída registrada no período, destaca como alerta vermelho.
      caixa.className = 'resultado-caixa ' + (dados.uso_sem_registro ? 'resultado-erro' : '');
      caixa.textContent = dados.aviso;
    }
  }

  esc(texto) {
    return String(texto === null || texto === undefined ? '' : texto)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  pegarIniciais(nome) {
    const texto = (nome || '').trim();
    if (texto === '') return '--';
    const partes = texto.split(' ');
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  mostrarToast(texto, tipo) {
    this.toast.textContent = texto;
    this.toast.className = tipo === 'erro' ? 'toast toast-erro' : 'toast';
    this.toast.hidden = false;
    if (this.timerToast) clearTimeout(this.timerToast);
    this.timerToast = setTimeout(() => {
      this.toast.hidden = true;
    }, 3200);
  }

  abrirModal(id) {
    document.getElementById(id).hidden = false;
  }

  fecharModal(id) {
    document.getElementById(id).hidden = true;
  }

  formatarData(texto) {
    return texto ? texto.slice(0, 16) : '';
  }

  paraInputData(data) {
    return (
      data.getFullYear() +
      '-' +
      (data.getMonth() + 1 < 10 ? '0' : '') +
      (data.getMonth() + 1) +
      '-' +
      (data.getDate() < 10 ? '0' : '') +
      data.getDate()
    );
  }

  consulta() {
    return (
      '?de=' +
      encodeURIComponent(this.campoDe.value) +
      '&ate=' +
      encodeURIComponent(this.campoAte.value)
    );
  }

  mostrarAba(nome) {
    document.querySelectorAll('.rel-aba').forEach((botao) => {
      botao.classList.toggle('ativa', botao.dataset.aba === nome);
    });
    document.querySelectorAll('.rel-secao').forEach((secao) => {
      secao.hidden = secao.id !== 'aba-' + nome;
    });
    if (nome === 'dirigindo') this.carregarVeiculosSelect();
    this.abaAtual = nome;
    const exp = document.getElementById('rel-exportar');
    if (exp) exp.hidden = ['frota', 'pessoas', 'movimentacoes'].indexOf(nome) === -1;
  }

  // Exporta a tabela da aba atual (o que está na tela, com os filtros aplicados) em CSV para planilha.
  exportarCsv() {
    const tabela = document.querySelector('#aba-' + this.abaAtual + ' table');
    if (!tabela) return;
    const celula = (valor) => {
      const bruto = String(valor || '').replace(/\s+/g, ' ').trim();
      const seguro = /^[=+\-@]/.test(bruto) ? "'" + bruto : bruto;
      return /[;"\r\n]/.test(seguro) ? '"' + seguro.replace(/"/g, '""') + '"' : seguro;
    };
    const linhas = Array.from(tabela.querySelectorAll('tr'))
      .filter((tr) => !tr.classList.contains('linha-esqueleto') && !tr.querySelector('.texto-vazio'))
      .map((tr) => Array.from(tr.children).map((td) => celula(Array.from(td.childNodes).map((n) => n.textContent.trim()).filter(Boolean).join(' · '))).join(';'));
    if (linhas.length < 2) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    link.download = 'relatorio-' + this.abaAtual + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  barra(classeExtra) {
    return (
      '<div class="aloj-barra"><div class="aloj-barra-preench' +
      (classeExtra || '') +
      '"></div></div>'
    );
  }

  // Percentual no formato brasileiro e com uma casa só quando ela existe: "29,4" e "13", nunca "29.4".
  formatarPct(valor) {
    const numero = Number(valor) || 0;
    return numero.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  }

  aplicarLarguraBarra(container, pct) {
    const limitado = Math.max(0, Math.min(100, Number(pct) || 0));
    const preench = container.querySelector('.aloj-barra-preench');
    if (preench) preench.style.width = limitado + '%';
  }

  async carregarOcupacao() {
    const resposta = await chamarApi('/api/relatorios/ocupacao' + this.consulta());
    const caixa = document.getElementById('rel-ocupacao');

    if (!resposta.ok) {
      caixa.innerHTML =
        '<p class="texto-vazio">' + this.esc(resposta.dados.erro || 'Erro ao carregar.') + '</p>';
      return;
    }

    if (resposta.dados.alojamentos.length === 0) {
      caixa.innerHTML = '<p class="texto-vazio">Nenhum alojamento ativo.</p>';
      return;
    }

    caixa.innerHTML = '';
    resposta.dados.alojamentos.forEach((alojamento) => {
      const linha = document.createElement('div');
      linha.className = 'rel-linha';
      linha.innerHTML =
        '<div class="rel-linha-topo"><strong>' +
        this.esc(alojamento.nome) +
        '</strong><span>' +
        this.esc(alojamento.cidade) +
        '</span></div>' +
        this.barra() +
        '<div class="aloj-numeros"><span><strong>' +
        this.formatarPct(alojamento.ocupacao_media_pct) +
        '%</strong> de ocupação média no período</span>' +
        '<span>' +
        alojamento.ocupados_agora +
        '/' +
        alojamento.leitos +
        ' leitos agora · ' +
        alojamento.entradas_no_periodo +
        ' entradas</span></div>';
      this.aplicarLarguraBarra(linha, alojamento.ocupacao_media_pct);
      caixa.appendChild(linha);
    });
  }

  async carregarFrota() {
    const resposta = await chamarApi('/api/relatorios/frota' + this.consulta());
    const corpo = document.getElementById('rel-frota');
    corpo.innerHTML = '';

    if (!resposta.ok) {
      corpo.innerHTML =
        '<tr><td colspan="6" class="texto-vazio">' +
        this.esc(resposta.dados.erro || 'Erro ao carregar.') +
        '</td></tr>';
      return;
    }

    if (resposta.dados.veiculos.length === 0) {
      corpo.innerHTML = '<tr><td colspan="6" class="texto-vazio">Nenhum veículo ativo.</td></tr>';
      return;
    }

    resposta.dados.veiculos.forEach((veiculo) => {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td><div class="veic-celula"><span class="veic-modelo">' +
        this.esc(veiculo.modelo) +
        '</span><span class="veic-placa"><span class="placa">' +
        this.esc(veiculo.placa) +
        '</span></span></div></td>' +
        '<td class="num">' +
        veiculo.viagens +
        '</td><td class="num">' +
        veiculo.km_rodados.toLocaleString('pt-BR') +
        ' km</td><td class="num">' +
        // toLocaleString usa vírgula decimal, igual às porcentagens da mesma tabela
        Number(veiculo.horas_em_uso).toLocaleString('pt-BR') +
        ' h</td>' +
        '<td class="celula-barra">' +
        this.barra() +
        '<span class="rel-pct">' +
        this.formatarPct(veiculo.utilizacao_pct) +
        '% em uso · ' +
        this.formatarPct(veiculo.ociosidade_pct) +
        '% ocioso</span></td>' +
        '<td class="num">' +
        (veiculo.dias_sem_uso === null ? '—' : veiculo.dias_sem_uso + ' dias') +
        '</td>';
      this.aplicarLarguraBarra(tr, veiculo.utilizacao_pct);
      corpo.appendChild(tr);
    });
  }

  async carregarGargalos() {
    const resposta = await chamarApi('/api/relatorios/gargalos' + this.consulta());
    const caixa = document.getElementById('rel-gargalos');
    caixa.innerHTML = '';

    if (!resposta.ok) {
      caixa.innerHTML =
        '<p class="texto-vazio">' + this.esc(resposta.dados.erro || 'Erro ao carregar.') + '</p>';
      return;
    }

    if (resposta.dados.gargalos.length === 0) {
      caixa.innerHTML = '<p class="texto-vazio">Nenhum gargalo identificado no período.</p>';
      return;
    }

    resposta.dados.gargalos.forEach((gargalo) => {
      const item = document.createElement('div');
      item.className =
        'alerta-item ' + (gargalo.severidade === 'critico' ? 'alerta-problema' : 'alerta-atencao');
      item.innerHTML = '<p class="alerta-detalhe">' + this.esc(gargalo.mensagem) + '</p>';
      caixa.appendChild(item);
    });
  }

  carregarTudo() {
    if (!this.campoDe.value || !this.campoAte.value || this.campoDe.value > this.campoAte.value) {
      this.mostrarToast(
        'Informe um período válido (a data inicial não pode ser depois da final).',
        'erro'
      );
      return;
    }
    this.carregarOcupacao();
    this.carregarFrota();
    this.carregarGargalos();
    this.carregarPessoas();
    this.carregarMovimentacoes();
  }

  // ----- Pessoas: quem está onde e quem usa o quê -----
  async carregarPessoas() {
    const corpo = document.getElementById('rel-pessoas');
    const q =
      '?busca=' + encodeURIComponent(document.getElementById('rel-pessoas-busca').value) +
      '&situacao=' + encodeURIComponent(document.getElementById('rel-pessoas-situacao').value) +
      '&obra=' + encodeURIComponent(document.getElementById('rel-pessoas-obra').value);
    const pedido = (this.pedidoPessoas = (this.pedidoPessoas || 0) + 1);
    const resposta = await chamarApi('/api/relatorios/pessoas' + q);
    if (pedido !== this.pedidoPessoas || this.ctx.sinal.aborted) return;
    corpo.innerHTML = '';
    if (!resposta.ok) {
      corpo.innerHTML = '<tr><td colspan="5" class="texto-vazio">' + this.esc(resposta.dados.erro || 'Erro ao carregar.') + '</td></tr>';
      return;
    }
    const d = resposta.dados;
    document.getElementById('rel-pessoas-resumo').textContent =
      d.resumo.total + ' colaboradores ativos · ' + d.resumo.alojados + ' alojados · ' + d.resumo.sem_alojamento + ' sem alojamento · ' + d.resumo.em_viagem + ' em viagem agora';
    const seletor = document.getElementById('rel-pessoas-obra');
    if (seletor.options.length <= 1) {
      d.obras.forEach((obra) => {
        const o = document.createElement('option');
        o.value = obra;
        o.textContent = obra;
        seletor.appendChild(o);
      });
    }
    if (d.pessoas.length === 0) {
      corpo.innerHTML = '<tr><td colspan="5" class="texto-vazio">Nenhum colaborador encontrado para os filtros.</td></tr>';
      return;
    }
    d.pessoas.forEach((p) => {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td><strong>' + this.esc(p.nome) + '</strong><br><span class="campo-dica">' + this.esc(p.matricula) + ' · ' + this.esc(p.cargo) + '</span></td>' +
        '<td>' + this.esc(p.obra) + '</td>' +
        '<td>' + (p.alojamento
          ? this.esc(p.alojamento) + '<br><span class="campo-dica">Quarto ' + this.esc(p.quarto) + ' · Leito ' + this.esc(p.leito) + ' · desde ' + this.formatarDataCurta(p.alojado_desde) + '</span>'
          : '<span class="rel-sem-alojamento">Sem alojamento</span>') + '</td>' +
        '<td>' + (p.veiculo
          ? this.esc(p.veiculo) + '<br><span class="campo-dica">' + this.esc(p.papel_no_veiculo) + ' → ' + this.esc(p.destino) + ' · saiu ' + this.formatarData(p.saida) + '</span>'
          : '<span class="rel-sem-alojamento">—</span>') + '</td>' +
        '<td>' + (p.ultimo_deslocamento ? this.formatarData(p.ultimo_deslocamento) : '<span class="rel-sem-alojamento">Nunca dirigiu</span>') + '</td>';
      corpo.appendChild(tr);
    });
  }

  // ----- Movimentações: eventos do período e padrão (hora do dia, dia da semana) -----
  barras(alvo, valores, rotulos, picoIndice) {
    const maximo = Math.max(1, ...valores);
    alvo.innerHTML = '';
    valores.forEach((v, i) => {
      const l = document.createElement('div');
      l.className = 'rel-hbarra' + (i === picoIndice && v > 0 ? ' pico' : '');
      l.innerHTML = '<span class="rel-hrot">' + rotulos[i] + '</span><span class="rel-htrilho"><span class="rel-hcol" style="width:' + Math.round((v / maximo) * 100) + '%"></span></span><b>' + v + '</b>';
      alvo.appendChild(l);
    });
  }

  async carregarMovimentacoes() {
    const corpo = document.getElementById('rel-mov');
    const q =
      this.consulta() +
      '&busca=' + encodeURIComponent(document.getElementById('rel-mov-busca').value) +
      '&tipo=' + encodeURIComponent(document.getElementById('rel-mov-tipo').value);
    const pedido = (this.pedidoMov = (this.pedidoMov || 0) + 1);
    const resposta = await chamarApi('/api/relatorios/movimentacoes' + q);
    if (pedido !== this.pedidoMov || this.ctx.sinal.aborted) return;
    corpo.innerHTML = '';
    if (!resposta.ok) {
      corpo.innerHTML = '<tr><td colspan="4" class="texto-vazio">' + this.esc(resposta.dados.erro || 'Erro ao carregar.') + '</td></tr>';
      return;
    }
    const d = resposta.dados;
    const pad = d.padrao;
    document.getElementById('rel-mov-resumo').textContent =
      d.total + ' movimentações' +
      (pad.pico_hora !== null ? ' · pico às ' + String(pad.pico_hora).padStart(2, '0') + 'h, mais movimento na ' + pad.pico_dia_semana : '') +
      (d.total > d.eventos.length ? ' · mostrando as ' + d.eventos.length + ' mais recentes' : '');
    const kpis = document.getElementById('rel-mov-kpis');
    kpis.innerHTML = '';
    Object.keys(d.por_tipo).forEach((tipo) => {
      const c = document.createElement('div');
      c.className = 'rel-gerado-kpi';
      c.innerHTML = '<span class="kpi-rotulo">' + this.esc(tipo) + 's</span><strong class="kpi-numero">' + d.por_tipo[tipo] + '</strong>';
      kpis.appendChild(c);
    });
    const nomes = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    this.barras(document.getElementById('rel-mov-semana'), pad.por_semana, nomes, pad.por_semana.indexOf(Math.max(...pad.por_semana)));
    if (d.eventos.length === 0) {
      corpo.innerHTML = '<tr><td colspan="4" class="texto-vazio">Nenhuma movimentação no período.</td></tr>';
      return;
    }
    d.eventos.forEach((e) => {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td class="celula-horario">' + this.formatarData(e.quando) + '</td><td>' + this.esc(e.tipo) + '</td><td>' + this.esc(e.colaborador) + '</td><td>' + this.esc(e.recurso) + '</td>';
      corpo.appendChild(tr);
    });
  }

  async carregarVeiculosSelect() {
    if (this.veiculosCarregados) return;
    const resposta = await chamarApi('/api/frota?status=todos');
    if (!resposta.ok) return;

    const select = document.getElementById('dir-veiculo');
    select.innerHTML = '';
    resposta.dados.veiculos.forEach((veiculo) => {
      const opcao = document.createElement('option');
      opcao.value = veiculo.id;
      opcao.textContent = veiculo.modelo + ' · ' + veiculo.placa;
      select.appendChild(opcao);
    });
    this.veiculosCarregados = true;
  }

  async perguntarIa(url, corpo) {
    const caixa = document.getElementById('ia-resultado');
    caixa.hidden = false;
    caixa.className = 'resultado-caixa';
    caixa.textContent = 'Pensando…';
    corpo.de = this.campoDe.value;
    corpo.ate = this.campoAte.value;

    const resposta = await chamarApi(url, {
      metodo: 'POST',
      corpo: corpo
    });
    if (!resposta.ok) {
      caixa.className = 'resultado-caixa resultado-erro';
      caixa.textContent = resposta.dados.erro || 'Erro ao consultar a IA.';
      return;
    }
    caixa.className = 'resultado-caixa resultado-ok';
    caixa.textContent = resposta.dados.resposta;
  }

  aoIniciar() {
    // Define os últimos 30 dias como intervalo inicial e aceita abrir direto uma aba pelo #hash da URL.
    const hoje = new Date();
    const inicio = new Date(hoje.getTime() - 30 * 86400000);
    this.campoAte.value = this.paraInputData(hoje);
    this.campoDe.value = this.paraInputData(inicio);
    if (window.filtroPeriodo) window.filtroPeriodo.rotular();

    const aba = window.location.hash.replace('#', '');
    if (aba === 'ia') {
      this.ctx.ir('assistente');
      return;
    }
    if (['ocupacao', 'frota', 'pessoas', 'movimentacoes', 'gargalos', 'dirigindo'].indexOf(aba) !== -1) {
      this.mostrarAba(aba);
    }
    this.carregarTudo();
  }

  async iniciar() {
    const sessao = await this.ctx.sessao();
    if (!sessao.ok) {
      window.location.href = 'login';
      return;
    }

    const usuario = sessao.dados.usuario;
    this.perfilNome.textContent = usuario.nome;
    this.perfilTipo.textContent = usuario.perfil;
    this.usuarioIniciais.textContent = this.pegarIniciais(usuario.nome);
    if (usuario.perfil === 'admin') this.blocoMenuAdmin.hidden = false;
    if (sessao.dados.nomeEmpresa) {
      this.nomeEmpresaMenu.textContent = sessao.dados.nomeEmpresa;
    }
    this.aoIniciar();
  }
}
