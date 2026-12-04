// Página de apresentação do DevCore (a primeira página do site).
// Cuida da rolagem suave, das animações que aparecem conforme a pessoa desce a página,
// da lista de telas do Dispatch, da janela de detalhes e do menu no celular.
// Se a pessoa marcou "reduzir movimento" no computador, as animações ficam desligadas.
class TelaApresentacao {
  constructor() {
    this.reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.mouseFino = window.matchMedia('(pointer: fine)').matches && !this.reduzirMovimento;

    // telas do Dispatch mostradas na seção "Dispatch"
    this.telas = [
      {
        nome: 'Visão geral',
        categoria: 'Resumo operacional',
        imagem: 'assets/apresentacao/tela-resumo.jpg',
        descricao:
          'Veículos em uso, vagas livres e as últimas movimentações do dia, com a ocupação de cada alojamento ao lado.'
      },
      {
        nome: 'Colaboradores',
        categoria: 'Pessoas e habilitações',
        imagem: 'assets/apresentacao/tela-colaboradores.jpg',
        descricao:
          'Equipe, CNH com prazo de vencimento e onde cada pessoa está alocada, com histórico de cada colaborador.'
      },
      {
        nome: 'Frota',
        categoria: 'Saídas, voltas e manutenções',
        imagem: 'assets/apresentacao/tela-frota.jpg',
        descricao:
          'Quem está com cada veículo, quilometragem e documentos. Licenciamento vencido bloqueia a saída.'
      },
      {
        nome: 'Relatórios',
        categoria: 'Ocupação e uso da frota',
        imagem: 'assets/apresentacao/tela-relatorios.jpg',
        descricao:
          'Ocupação média por alojamento, uso da frota, gargalos e quem estava dirigindo em cada período.'
      }
    ];

    // planos mostrados na seção "Planos" (a chave é o data-plano de cada linha no HTML)
    this.planos = {
      basico: {
        nome: 'Básico',
        preco: 'R$ 149 / mês (previsto)',
        categoria: 'O primeiro passo',
        descricao: 'Um ponto de partida para organizar os principais registros de uma operação enxuta.',
        recursos: [
          'Até 5 usuários e 50 colaboradores',
          'Até 15 veículos e 5 alojamentos',
          'Alojamentos, quartos, leitos e estadias',
          'Frota, movimentações e resumo operacional'
        ]
      },
      profissional: {
        nome: 'Profissional',
        preco: 'R$ 349 / mês (previsto)',
        categoria: 'Mais profundidade',
        descricao: 'Amplia a análise e a rastreabilidade da operação, com assistente de IA e alertas.',
        recursos: [
          'Até 15 usuários e 200 colaboradores',
          'Até 50 veículos e 20 alojamentos',
          'Assistente IA e alertas no Telegram',
          'Relatórios (pessoas, movimentações, frota), exportação CSV e auditoria com hashes encadeados'
        ]
      },
      ilimitado: {
        nome: 'Ilimitado',
        preco: 'R$ 1.100 / mês (previsto)',
        categoria: 'Sem teto',
        descricao: 'Para operações grandes: todos os recursos, sem limite de cadastros.',
        recursos: [
          'Usuários, colaboradores, veículos e alojamentos sem limite',
          'Tudo do Profissional',
          'Assistente IA e Telegram incluídos'
        ]
      },
      personalizado: {
        nome: 'Personalizado',
        preco: 'Sob consulta, após o levantamento',
        categoria: 'Seu contexto no centro',
        descricao:
          'Um convite para mapear necessidades e avaliar possibilidades. Limites, preço, novos recursos e integrações são combinados e dependem de análise de viabilidade.',
        recursos: [
          'Levantamento de necessidades',
          'Limites e preço combinados',
          'Análise de integrações',
          'Planejamento de implantação'
        ]
      }
    };

    // elementos da página
    this.hero = document.getElementById('topo');
    this.textoHero = document.getElementById('t1');
    this.setaHero = document.getElementById('t3');
    this.fundoHero = document.getElementById('hero-fundo');
    this.cabecalho = document.getElementById('cabecalho');
    this.barraProgresso = document.getElementById('progresso');
    this.janela = document.getElementById('janela');
    this.janelaImagem = document.getElementById('janela-pic');
    this.janelaFicha = document.getElementById('janela-ficha');
    this.botaoAnterior = document.getElementById('janela-ant');
    this.botaoProximo = document.getElementById('janela-prox');
    this.textoPosicao = document.getElementById('janela-pos');
    this.botaoMenu = document.getElementById('menu');
    this.gaveta = document.getElementById('gaveta');
    this.cursor = document.getElementById('cursor');
    this.linksMenu = Array.from(document.querySelectorAll('nav a.l'));
    this.secoesMenu = this.linksMenu.map((link) => document.querySelector(link.getAttribute('href')));

    // controle da janela de detalhes: lista de "abrir" e qual item está aberto
    this.listaJanela = [];
    this.indiceJanela = 0;
    this.indiceAnterior = 0;

    // controle da rolagem
    this.ultimoY = 0;
    this.ultimoTopo = null;
    this.pendentes = [];
    this.lenis = null;

    // posição do cursor (a atual vai "correndo atrás" do mouse para o movimento ficar suave)
    this.cursorX = -200;
    this.cursorY = -200;
    this.mouseX = -200;
    this.mouseY = -200;

    document.getElementById('ano').textContent = new Date().getFullYear();

    this.montarTelas();
    this.configurarPlanos();
    this.configurarJanela();
    this.configurarEquipe();
    this.pausarHeroFora();
    this.configurarPecas();
    this.configurarMenuCelular();
    this.prepararAnimacoes();
    this.configurarRolagemSuave();
    this.configurarCursor();
    this.configurarEfeitos();
    this.iniciarLaco();
  }

  // Atalho para criar um elemento com classe e texto (o texto entra por textContent, então não vira HTML).
  criar(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto) elemento.textContent = texto;
    return elemento;
  }

  /* ===== seção Dispatch: uma linha por tela ===== */

  montarTelas() {
    const lista = document.getElementById('lista-telas');
    if (!lista) return;
    const funcoesAbrir = [];

    this.telas.forEach((tela, posicao) => {
      const artigo = this.criar('article', 'proj');

      const moldura = this.criar('button', 'frame');
      moldura.type = 'button';
      moldura.setAttribute('aria-label', 'Ver ' + tela.nome);
      const imagem = this.criar('img');
      imagem.src = tela.imagem;
      imagem.alt = 'Tela ' + tela.nome + ' do Dispatch';
      imagem.loading = 'lazy';
      moldura.appendChild(imagem);

      const info = this.criar('div', 'info');
      const link = this.criar('button', 'link', 'Ver a tela ');
      link.type = 'button';
      link.insertAdjacentHTML(
        'beforeend',
        '<svg viewBox="0 0 18 10" aria-hidden="true"><path d="M0 5h17M12 1l5 4-5 4"/></svg>'
      );
      info.append(
        this.criar('span', 'idx', '0' + (posicao + 1)),
        this.criar('h3', '', tela.nome),
        this.criar('span', 'cat', tela.categoria),
        this.criar('p', '', tela.descricao),
        link
      );

      artigo.append(moldura, info);
      lista.appendChild(artigo);

      funcoesAbrir.push(() => this.mostrarTela(tela));
      moldura.addEventListener('click', () => this.irPara(funcoesAbrir, posicao));
      link.addEventListener('click', () => this.irPara(funcoesAbrir, posicao));
    });
  }

  mostrarTela(tela) {
    this.janelaImagem.className = 'pic';
    const imagem = this.criar('img');
    imagem.src = tela.imagem;
    imagem.alt = 'Tela ' + tela.nome + ' do Dispatch';
    this.janelaImagem.replaceChildren(imagem);
    this.preencherJanela(tela.categoria, tela.nome, tela.descricao, [
      ['Módulo', tela.nome],
      ['Imagem', 'Tela real, dados fictícios']
    ]);
  }

  /* ===== seção Planos: cada linha abre a janela com os recursos ===== */

  configurarPlanos() {
    const cartoes = Array.from(document.querySelectorAll('.plano'));
    const funcoesAbrir = cartoes.map((cartao) => () => this.mostrarPlano(this.planos[cartao.dataset.plano]));
    cartoes.forEach((cartao, posicao) => {
      cartao.querySelector('button').addEventListener('click', () => this.irPara(funcoesAbrir, posicao));
    });
  }

  // Equipe: um grupo de rostos redondos. O da frente é o integrante atual; os outros ficam desfocados atrás.
  /* ===== peças do sistema: cartões de catálogo com interfaces vivas ===== */

  configurarPecas() {
    // o CSP do servidor não aceita atributo style no HTML: as cores e larguras vêm de data-* e entram por aqui
    document.querySelectorAll('[data-c]').forEach((el) => el.style.setProperty('--c', el.dataset.c));
    document.querySelectorAll('[data-p]').forEach((el) => el.style.setProperty('--p', el.dataset.p));
    document.querySelectorAll('.pc-unidade').forEach((unidade, i) => unidade.style.setProperty('--n', i));
    this.configurarGloboPeca();
    this.configurarCorPeca();
    this.configurarFiltroPeca();
    this.configurarIaPeca();
  }

  // Chama a função quando o elemento aparece na tela (uma vez só).
  quandoVisivel(elemento, funcao, limiar) {
    if (!('IntersectionObserver' in window)) {
      funcao();
      return;
    }
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          observador.disconnect();
          funcao();
        }
      },
      { threshold: limiar || 0.3 }
    );
    observador.observe(elemento);
  }

  // Globo com as 31 unidades (js/globo.js): abre girando o mundo e fecha no Brasil quando o cartão aparece.
  configurarGloboPeca() {
    const canvas = document.getElementById('globo-pecas');
    if (!canvas || typeof GloboMapa === 'undefined') return;
    const globo = new GloboMapa(canvas, this.reduzirMovimento, { cor: [127, 167, 255], tema: 'escuro', raioAlvo: 1, duracao: 5, dprMax: 1, fps: 30, pontosRetos: true });
    const cidades = [
      'Marília', 'Pompéia', 'Assis', 'Ourinhos', 'Manaus', 'Belém', 'Porto Velho', 'Palmas', 'Fortaleza', 'Recife', 'Salvador',
      'Cuiabá', 'Goiânia', 'Belo Horizonte', 'Porto Alegre', 'Teresina', 'São Luís', 'Natal', 'João Pessoa', 'Maceió', 'Aracaju',
      'Rio Branco', 'Boa Vista', 'Macapá', 'Campo Grande', 'Brasília', 'Vitória', 'Rio de Janeiro', 'Florianópolis', 'Curitiba', 'Uberlândia'
    ];
    const chave = (nome) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    globo.definirUnidades(
      cidades
        .filter((nome) => GloboMapa.CIDADES[chave(nome)])
        .map((nome) => ({ chave: chave(nome), nome: 'Alojamento ' + nome, lat: GloboMapa.CIDADES[chave(nome)][0], lon: GloboMapa.CIDADES[chave(nome)][1] }))
    );
    fetch('assets/mundo-pontos.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((dados) => {
        if (dados) globo.carregarTerra(dados);
        this.quandoVisivel(canvas, () => globo.iniciar(), 0.35);
      })
      .catch(() => {});
  }

  configurarCorPeca() {
    const cartao = document.getElementById('peca-cor');
    if (!cartao) return;
    const caixa = cartao.querySelector('.pc-cor');
    const bolas = Array.from(cartao.querySelectorAll('.pc-cor-bolas button'));
    bolas.forEach((bola) => {
      bola.addEventListener('click', () => {
        caixa.style.setProperty('--pc', getComputedStyle(bola).getPropertyValue('--c').trim());
        bolas.forEach((b) => b.setAttribute('aria-checked', b === bola ? 'true' : 'false'));
        cartao.dataset.manual = '1';
      });
    });
    // sozinho, passa pelas cores até alguém mexer
    if (this.reduzirMovimento) return;
    let indice = 0;
    setInterval(() => {
      if (cartao.dataset.manual || document.hidden || !cartao.classList.contains('in')) return;
      indice = (indice + 1) % bolas.length;
      caixa.style.setProperty('--pc', getComputedStyle(bolas[indice]).getPropertyValue('--c').trim());
      bolas.forEach((b, i) => b.setAttribute('aria-checked', i === indice ? 'true' : 'false'));
    }, 2600);
  }

  // Recorte de "Movimentações recentes": as abas filtram as linhas de verdade.
  configurarFiltroPeca() {
    const cartao = document.getElementById('peca-mov');
    if (!cartao) return;
    const seg = cartao.querySelector('.pc-seg');
    const pilula = cartao.querySelector('.pc-pilula');
    const abas = Array.from(seg.querySelectorAll('button'));
    const corpo = document.getElementById('pc-mov-corpo');
    // [colaborador, cargo, tipo, recurso, categoria, status, classe do status]
    const linhas = [
      ['Reinaldo Sampaio', 'Motorista', 'Retirada', 'Hilux CD · NAM-2E10', 'frota', 'Em uso', 'uso'],
      ['Sérgio Antunes', 'Mestre de Obras', 'Entrada', 'República Centro · Q1-03', 'alojamento', 'Ativo', 'ativo'],
      ['Cleber Magalhães', 'Motorista', 'Devolução', 'Ranger · QTL-5H92', 'frota', 'Concluído', 'fim'],
      ['Gustavo Melo', 'Estagiário de Engenharia', 'Entrada', 'Alojamento Belém · Q2-01', 'alojamento', 'Ativo', 'ativo'],
      ['Paulo Henrique Lima', 'Encarregado de Obra', 'Retirada', 'Toro Freedom · GKD-6H13', 'frota', 'Em uso', 'uso']
    ];
    const filtros = [null, 'frota', 'alojamento'];
    let atual = 0;

    const desenhar = (i) => {
      corpo.replaceChildren();
      linhas
        .filter((l) => !filtros[i] || l[4] === filtros[i])
        .slice(0, 4)
        .forEach((l, n) => {
          const tr = this.criar('tr');
          tr.style.setProperty('--n', n);
          const nome = this.criar('td', '', l[0]);
          nome.appendChild(this.criar('small', '', l[1]));
          const status = this.criar('td');
          status.appendChild(this.criar('span', 'pc-status ' + l[6], l[5]));
          tr.append(nome, this.criar('td', '', l[2]), this.criar('td', '', l[3]), status);
          corpo.appendChild(tr);
        });
    };
    // As abas têm quantidades diferentes de linhas (4, 3 e 2): o cartão reserva a altura da aba mais cheia para não ficar crescendo e encolhendo.
    const caixa = cartao.querySelector('.pc-mov');
    const medir = () => {
      caixa.style.minHeight = '';
      desenhar(0);
      caixa.style.minHeight = caixa.offsetHeight + 'px';
      desenhar(atual);
    };
    const mostrar = (i) => {
      atual = i;
      abas.forEach((aba, n) => aba.setAttribute('aria-selected', n === i ? 'true' : 'false'));
      pilula.style.setProperty('--x', abas[i].offsetLeft - 3 + 'px');
      pilula.style.setProperty('--w', abas[i].offsetWidth + 'px');
      desenhar(i);
    };
    abas.forEach((aba, i) => {
      aba.addEventListener('click', () => {
        cartao.dataset.manual = '1';
        mostrar(i);
      });
    });
    mostrar(0);
    medir();
    window.addEventListener('resize', () => { medir(); mostrar(atual); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { medir(); mostrar(atual); });
    if (this.reduzirMovimento) return;
    setInterval(() => {
      if (cartao.dataset.manual || document.hidden || !cartao.classList.contains('in')) return;
      mostrar((atual + 1) % abas.length);
    }, 3200);
  }

  // Mini chat: uma pergunta é digitada, a resposta aparece e a conversa recomeça com outra.
  configurarIaPeca() {
    const cartao = document.getElementById('peca-ia');
    if (!cartao) return;
    const conversa = cartao.querySelector('.pc-ia-conversa');
    const campo = document.getElementById('pc-ia-digitando');
    const cenas = [
      ['Qual veículo ficou mais ocioso?', 'A S10 IRS-8P12, de Porto Alegre: 19 dias sem nenhuma saída.'],
      ['Quais alojamentos estão lotados?', 'Ourinhos está sem vagas. Pompéia ainda tem 4 leitos livres.'],
      ['Resuma o período', 'Ocupação média de 72%, 3 carros na oficina e nenhum alerta crítico aberto.']
    ];
    const bolha = (classe, texto) => {
      const b = this.criar('div', 'pc-ia-msg ' + classe, texto);
      conversa.appendChild(b);
    };
    if (this.reduzirMovimento) {
      bolha('eu', cenas[0][0]);
      bolha('ia', cenas[0][1]);
      return;
    }
    const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
    let visivel = false;
    new IntersectionObserver((e) => (visivel = e.some((x) => x.isIntersecting)), { threshold: 0.3 }).observe(cartao);

    const rodar = async () => {
      let i = 0;
      for (;;) {
        while (!visivel || document.hidden) await esperar(400);
        const [pergunta, resposta] = cenas[i % cenas.length];
        for (let c = 1; c <= pergunta.length; c++) {
          campo.textContent = pergunta.slice(0, c);
          await esperar(42);
        }
        await esperar(450);
        campo.textContent = '';
        bolha('eu', pergunta);
        await esperar(700);
        bolha('ia', resposta);
        await esperar(3800);
        conversa.replaceChildren();
        await esperar(500);
        i++;
      }
    };
    rodar();
  }

  configurarEquipe() {
    const rostos = Array.from(document.querySelectorAll('.rosto'));
    const nome = document.getElementById('rosto-nome');
    const posicao = document.getElementById('rosto-pos');
    const cargo = document.getElementById('rosto-cargo');
    if (!rostos.length) return;
    let atual = 0;
    const mostrar = (indice) => {
      atual = (indice + rostos.length) % rostos.length;
      rostos.forEach((rosto, i) => {
        const distancia = (i - atual + rostos.length) % rostos.length;
        rosto.dataset.p = distancia < 3 ? String(distancia) : 'fora';
        rosto.tabIndex = distancia === 0 ? 0 : -1;
        rosto.setAttribute('aria-current', distancia === 0 ? 'true' : 'false');
      });
      nome.textContent = rostos[atual].dataset.nome;
      cargo.textContent = rostos[atual].dataset.cargo || '';
      cargo.hidden = !cargo.textContent;
      posicao.textContent = 'Integrante ' + (atual + 1) + ' de ' + rostos.length;
    };
    document.getElementById('rosto-prox').addEventListener('click', () => mostrar(atual + 1));
    document.getElementById('rosto-ant').addEventListener('click', () => mostrar(atual - 1));
    rostos.forEach((rosto, i) => rosto.addEventListener('click', () => { if (i !== atual) mostrar(i); }));
    mostrar(0);
  }

  mostrarPlano(plano) {
    this.janelaImagem.className = 'pic off';
    this.janelaImagem.replaceChildren();
    const ficha = [['Preço', plano.preco]].concat(plano.recursos.map((recurso) => ['Inclui', recurso]));
    this.preencherJanela(
      plano.categoria,
      plano.nome,
      plano.descricao + ' Proposta conceitual, ainda sem contratação ou condição comercial definida.',
      ficha
    );
  }

  /* ===== janela de detalhes (usada pelas telas e pelos planos) ===== */

  configurarJanela() {
    this.botaoAnterior.addEventListener('click', () => this.irPara(this.listaJanela, this.indiceJanela - 1));
    this.botaoProximo.addEventListener('click', () => this.irPara(this.listaJanela, this.indiceJanela + 1));
    this.janela.addEventListener('keydown', (evento) => {
      if (evento.key === 'ArrowLeft') this.irPara(this.listaJanela, this.indiceJanela - 1);
      if (evento.key === 'ArrowRight') this.irPara(this.listaJanela, this.indiceJanela + 1);
    });
    document.getElementById('janela-fechar').addEventListener('click', () => this.janela.close());
    // clicar no fundo escuro fora da janela também fecha
    this.janela.addEventListener('click', (evento) => {
      if (evento.target === this.janela) this.janela.close();
    });
    // enquanto a janela está aberta a rolagem da página fica parada
    this.janela.addEventListener('close', () => {
      if (this.lenis) this.lenis.start();
    });
  }

  preencherJanela(categoria, nome, descricao, linhasFicha) {
    document.getElementById('janela-cat').textContent = categoria;
    document.getElementById('janela-nome').textContent = nome;
    document.getElementById('janela-desc').textContent = descricao;
    this.janelaFicha.replaceChildren();
    linhasFicha.forEach((linha) => {
      const div = this.criar('div');
      div.append(this.criar('span', '', linha[0]), this.criar('span', '', linha[1]));
      this.janelaFicha.appendChild(div);
    });
    this.abrirJanela();
  }

  abrirJanela() {
    this.janela.scrollTop = 0;
    if (this.janela.open) return;
    if (this.lenis) this.lenis.stop();
    this.janela.showModal();
  }

  // Abre o item "indice" da lista e atualiza os botões Anterior/Próximo.
  irPara(lista, indice) {
    if (indice < 0 || indice >= lista.length) return;
    const jaEstavaAberta = this.janela.open;
    this.listaJanela = lista;
    this.indiceJanela = indice;
    lista[indice]();

    // trocando de item com a janela aberta, o conteúdo desliza para o lado do botão clicado
    if (jaEstavaAberta && !this.reduzirMovimento) {
      const deslocamento = indice > this.indiceAnterior ? 24 : -24;
      this.janela.querySelector('.jn').animate(
        [
          { opacity: 0, transform: 'translateX(' + deslocamento + 'px)' },
          { opacity: 1, transform: 'none' }
        ],
        { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' }
      );
    }
    this.indiceAnterior = indice;
    this.botaoAnterior.disabled = indice <= 0;
    this.botaoProximo.disabled = indice >= lista.length - 1;
    this.textoPosicao.textContent = indice + 1 + ' de ' + lista.length;
  }

  /* ===== menu do celular ===== */

  configurarMenuCelular() {
    this.botaoMenu.addEventListener('click', () => this.abrirMenu(this.gaveta.hidden));
    this.gaveta.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => this.abrirMenu(false));
    });
    window.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape') this.abrirMenu(false);
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) this.abrirMenu(false);
      this.ultimoTopo = null;
    });
  }

  abrirMenu(aberto) {
    this.gaveta.hidden = !aberto;
    this.cabecalho.classList.toggle('aberto', aberto);
    this.botaoMenu.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    this.botaoMenu.textContent = aberto ? 'Fechar' : 'Menu';
  }

  /* ===== animações de entrada ===== */

  // Marca os elementos que vão animar. Cada classe tem a animação dela no CSS:
  // rv = sobe e aparece, wipe = imagem abre como cortina, split = título sobe palavra por palavra.
  prepararAnimacoes() {
    document.documentElement.classList.add('js');
    if (this.reduzirMovimento) return;

    const blocos =
      '.manifesto p, .num, .pecas-rotulo, .pecas-link, .peca, .cabeca .lede, .processo-cabeca .lede, .proj .info > *:not(h3), .plano, .nota, .faixa .label, .sobre p, .pilares > div, .processo div, .time-texto > *, .faq details, .contato .dentro > *:not(h2)';
    const titulos =
      '.manifesto h2, .pecas h2, .cabeca h2, .processo-cabeca h2, .proj .info h3, .faixa q, .sobre h2, .contato h2';
    const imagens = '.proj .frame, .sobre-arte, .manifesto .f';

    document.querySelectorAll(blocos).forEach((el) => el.classList.add('rv'));
    document.querySelectorAll(imagens).forEach((el) => el.classList.add('wipe'));
    document.querySelectorAll(titulos).forEach((el) => this.separarPalavras(el));

    // irmãos aparecem um pouco depois do outro (efeito cascata)
    document.querySelectorAll('.rv').forEach((el) => {
      const irmaos = Array.from(el.parentElement.children).filter((c) => c.classList.contains('rv'));
      let atraso = Math.min(irmaos.indexOf(el), 6) * 0.08;
      if (el.closest('.cabeca, .processo-cabeca')) atraso += 0.25;
      el.style.setProperty('--d', atraso.toFixed(2) + 's');
    });

    this.pendentes = Array.from(document.querySelectorAll('.rv, .wipe, .split'));
    // por segurança: se algo der errado, depois de 15 segundos tudo aparece de qualquer jeito
    setTimeout(() => this.revelarTudo(), 15000);
  }

  // Coloca cada palavra do título dentro de dois spans: o de fora esconde, o de dentro sobe.
  separarPalavras(titulo) {
    let contador = 0;
    const percorrer = (no) => {
      Array.from(no.childNodes).forEach((filho) => {
        if (filho.nodeType === Node.TEXT_NODE) {
          const pedacos = document.createDocumentFragment();
          filho.textContent.split(/(\s+)/).forEach((parte) => {
            if (parte === '') return;
            if (parte.trim() === '') {
              pedacos.appendChild(document.createTextNode(parte));
              return;
            }
            const fora = this.criar('span', 'sw');
            const dentro = this.criar('span', '', parte);
            dentro.style.setProperty('--i', contador);
            contador++;
            fora.appendChild(dentro);
            pedacos.appendChild(fora);
          });
          no.replaceChild(pedacos, filho);
        } else if (filho.nodeType === Node.ELEMENT_NODE) {
          percorrer(filho);
        }
      });
    };
    percorrer(titulo);
    titulo.classList.add('split');
  }

  // Mostra o que entrou na tela. Os números da faixa contam de 0 até o valor.
  revelarVisiveis() {
    const alturaTela = window.innerHeight;
    this.pendentes = this.pendentes.filter((el) => {
      const caixa = el.getBoundingClientRect();
      const visivel = caixa.top < alturaTela * 0.88 && caixa.bottom > 0;
      if (!visivel) return true;
      el.classList.add('in');
      if (el.classList.contains('num')) this.contarNumero(el.querySelector('b'));
      return false;
    });
  }

  revelarTudo() {
    this.pendentes.forEach((el) => el.classList.add('in'));
    this.pendentes = [];
  }

  contarNumero(campo) {
    const textoFinal = campo.textContent.trim();
    if (!/^\d+$/.test(textoFinal)) return;
    const valorFinal = parseInt(textoFinal, 10);
    const inicio = performance.now();
    const duracao = 1600;

    const passo = (agora) => {
      const progresso = Math.min(1, (agora - inicio) / duracao);
      // começa rápido e desacelera no final
      const suavizado = 1 - Math.pow(1 - progresso, 3);
      campo.textContent = Math.round(valorFinal * suavizado);
      if (progresso < 1) requestAnimationFrame(passo);
      else campo.textContent = textoFinal;
    };
    requestAnimationFrame(passo);
  }

  /* ===== rolagem ===== */

  // Lenis deixa a rolagem do mouse suave. O arquivo fica em js/vendor porque o site só aceita scripts do próprio domínio.
  configurarRolagemSuave() {
    if (this.reduzirMovimento || !window.Lenis) return;
    try {
      this.lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true });
    } catch (erro) {
      this.lenis = null;
      return;
    }

    // links do menu (#dispatch, #planos...) descem até a seção com a mesma suavidade
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (evento) => {
        const destino = link.getAttribute('href');
        const alvo = destino === '#topo' ? 0 : document.querySelector(destino);
        if (alvo === null) return;
        evento.preventDefault();
        this.lenis.start();
        this.lenis.scrollTo(alvo, { offset: destino === '#topo' ? 0 : -72, duration: 1.6 });
      });
    });
  }

  // O cabeçalho some quando a pessoa desce a página e volta quando ela sobe.
  esconderCabecalho(y) {
    const menuAberto = this.cabecalho.classList.contains('aberto');
    const passouDoHero = y > window.innerHeight * 0.7;
    if (!menuAberto && passouDoHero && y > this.ultimoY + 6) {
      this.cabecalho.classList.add('esconde');
    } else if (y < this.ultimoY - 6 || menuAberto || !passouDoHero) {
      this.cabecalho.classList.remove('esconde');
    }
    this.ultimoY = y;
  }

  // Imagens marcadas com data-velocidade andam um pouco mais devagar (ou mais rápido) que a página.
  aplicarParallax() {
    const alturaTela = window.innerHeight;
    document.querySelectorAll('[data-velocidade]').forEach((camada) => {
      const caixa = camada.parentElement.getBoundingClientRect();
      if (caixa.bottom < -300 || caixa.top > alturaTela + 300) return;
      const distanciaDoCentro = caixa.top + caixa.height / 2 - alturaTela / 2;
      const deslocamento = distanciaDoCentro * parseFloat(camada.dataset.velocidade) * -1;
      camada.style.transform = 'translateY(' + deslocamento.toFixed(1) + 'px)';
    });
    document.querySelectorAll('.frame img, .sobre-arte img, .manifesto .f img').forEach((imagem) => {
      const caixa = imagem.parentElement.getBoundingClientRect();
      if (caixa.bottom < 0 || caixa.top > alturaTela) return;
      const posicao = (caixa.top + caixa.height / 2 - alturaTela / 2) / alturaTela;
      imagem.style.transform = 'translateY(' + (posicao * -6).toFixed(2) + '%)';
    });
  }

  // Profundidade: camadas do hero seguem a rolagem e o mouse; blocos das seções andam em velocidades diferentes.
  // Usa a propriedade `translate` (não mexe no `transform` dos efeitos de hover).
  aplicarProfundidade(y) {
    if (this.fundoHero) this.fundoHero.style.setProperty('--sy', Math.min(y, window.innerHeight).toFixed(1));
    if (!this.camadasProf) {
      this.camadasProf = [];
      [['.dc-marca', 0.07]].forEach(([seletor, fator]) => {
        document.querySelectorAll(seletor).forEach((el) => this.camadasProf.push([el, fator]));
      });
    }
    const alturaTela = window.innerHeight;
    this.camadasProf.forEach(([el, fator]) => {
      const caixa = el.getBoundingClientRect();
      if (caixa.bottom < -200 || caixa.top > alturaTela + 200) return;
      const dist = caixa.top + caixa.height / 2 - alturaTela / 2;
      const desloc = Math.max(-36, Math.min(36, dist * fator * -1));
      const valor = '0 ' + desloc.toFixed(1) + 'px';
      if (el.style.translate !== valor) el.style.translate = valor;
    });
  }

  // Pausa as animações do fundo do hero quando ele sai da tela
  pausarHeroFora() {
    if (!this.fundoHero || !('IntersectionObserver' in window)) return;
    new IntersectionObserver((entradas) => {
      this.heroFora = !entradas[0].isIntersecting;
      this.fundoHero.classList.toggle('fora', this.heroFora);
    }).observe(this.hero);
  }

  // Mouse: o fundo do hero se desloca de leve em camadas (suavizado a cada quadro)
  moverCamadasHero() {
    if (!this.fundoHero || this.reduzirMovimento || !this.mouseFino) return;
    const mexeu = this.mouseX >= 0 && this.mouseY >= 0; // antes do 1º movimento o mouse vale -200
    const alvoX = mexeu ? Math.max(-1, Math.min(1, (this.mouseX / window.innerWidth - 0.5) * 2)) : 0;
    const alvoY = mexeu ? Math.max(-1, Math.min(1, (this.mouseY / window.innerHeight - 0.5) * 2)) : 0;
    if (this.heroFora) return; // hero fora da tela: não mexe em nada
    const novoX = (this.mx || 0) + (alvoX - (this.mx || 0)) * 0.06;
    const novoY = (this.my || 0) + (alvoY - (this.my || 0)) * 0.06;
    // só escreve quando mudou o bastante (evita recalcular estilos a cada quadro à toa)
    if (Math.abs(novoX - (this.mx || 0)) < 0.002 && Math.abs(novoY - (this.my || 0)) < 0.002) return;
    this.mx = novoX;
    this.my = novoY;
    this.fundoHero.style.setProperty('--mx', this.mx.toFixed(3));
    this.fundoHero.style.setProperty('--my', this.my.toFixed(3));
  }

  // Roda sempre que a página rola: barra de progresso, cabeçalho, menu ativo, animações e parallax.
  aoRolar() {
    const y = Math.max(0, -this.hero.getBoundingClientRect().top);
    const maximo = document.documentElement.scrollHeight - window.innerHeight;
    const progresso = maximo > 0 ? Math.min(1, y / maximo) : 0;
    this.barraProgresso.style.transform = 'scaleX(' + progresso.toFixed(4) + ')';
    this.cabecalho.classList.toggle('solido', y > this.hero.offsetHeight - 120);

    // marca no menu a seção que está na tela
    const linha = y + window.innerHeight * 0.4;
    let atual = -1;
    this.secoesMenu.forEach((secao, i) => {
      if (secao && secao.offsetTop <= linha) atual = i;
    });
    this.linksMenu.forEach((link, i) => link.classList.toggle('on', i === atual));

    this.revelarVisiveis();
    this.esconderCabecalho(y);
    if (this.reduzirMovimento) return;

    // na abertura, o texto sobe e some enquanto o fundo desce mais devagar
    const quantoSaiuDoHero = Math.min(1, y / window.innerHeight);
    if (quantoSaiuDoHero < 1) {
      this.fundoHero.style.transform = 'translateY(' + (y * 0.12).toFixed(1) + 'px)';
      if (this.setaHero) this.setaHero.style.opacity = (1 - Math.min(1, quantoSaiuDoHero * 3)).toFixed(3);
    }
    this.aplicarParallax();
    this.aplicarProfundidade(y);
    // a janela do produto "se levanta" (inclinação 6° -> 0°) conforme a página rola
    if (this.produtoHero) {
      const inclina = Math.max(0, 6 * (1 - y / (window.innerHeight * 0.75)));
      this.produtoHero.style.setProperty('--tilt', inclina.toFixed(2) + 'deg');
    }
  }

  /* ===== efeitos: brilho que segue o mouse nos cartões e números do produto que contam ===== */

  configurarEfeitos() {
    this.produtoHero = document.querySelector('.hero-produto');
    if (this.reduzirMovimento) return;
    if (this.mouseFino) {
      document.addEventListener(
        'pointermove',
        (evento) => {
          const cartao = evento.target.closest && evento.target.closest('.frente, .peca, .plano, .sobre .pilares > div');
          if (!cartao) return;
          const caixa = cartao.getBoundingClientRect();
          cartao.style.setProperty('--mx', (evento.clientX - caixa.left).toFixed(0) + 'px');
          cartao.style.setProperty('--my', (evento.clientY - caixa.top).toFixed(0) + 'px');
        },
        { passive: true }
      );
    }
    // os indicadores da prévia do produto contam de 0 até o valor quando a página abre
    setTimeout(() => {
      document.querySelectorAll('.hp-kpis b').forEach((b) => this.contarNumero(b));
    }, 900);
  }

  /* ===== cursor sobre as telas ===== */

  configurarCursor() {
    if (!this.mouseFino) return;
    window.addEventListener(
      'pointermove',
      (evento) => {
        this.mouseX = evento.clientX;
        this.mouseY = evento.clientY;
        const sobreTela = evento.target.closest && evento.target.closest('.frame');
        this.cursor.classList.toggle('on', Boolean(sobreTela));
      },
      { passive: true }
    );
    document.addEventListener('pointerleave', () => this.cursor.classList.remove('on'));
  }

  moverCursor() {
    // a cada quadro o cursor anda 18% da distância até o mouse, por isso ele "flutua"
    this.cursorX += (this.mouseX - this.cursorX) * 0.18;
    this.cursorY += (this.mouseY - this.cursorY) * 0.18;
    this.cursor.style.transform =
      'translate(' + this.cursorX.toFixed(1) + 'px, ' + this.cursorY.toFixed(1) + 'px)';
  }

  /* ===== laço de animação: roda a cada quadro da tela ===== */

  iniciarLaco() {
    const quadro = (tempo) => {
      if (this.lenis) this.lenis.raf(tempo);
      // só recalcula a página quando ela realmente rolou
      const topo = this.hero.getBoundingClientRect().top;
      if (topo !== this.ultimoTopo) {
        this.ultimoTopo = topo;
        this.aoRolar();
      }
      if (this.mouseFino) this.moverCursor();
      this.moverCamadasHero();
      requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  }
}

new TelaApresentacao();
