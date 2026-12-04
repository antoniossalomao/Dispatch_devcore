// Mapa do menu lateral: um ponto (na cor de destaque) em cada cidade onde há alojamento ativo. O globo em si está em js/globo.js.
// As posições vêm da latitude/longitude das cidades abaixo (projeção equiretangular do mapa de pontos);
// cidade que não está na lista não ganha ponto, mas continua na contagem da legenda.
class MapaOperacao {
  constructor() {
    // Nome da empresa ao lado do logo: se não couber, o nome completo aparece ao passar o mouse.
    const empresa = document.getElementById('nome-empresa-menu');
    if (empresa) {
      const marcar = () => (empresa.title = empresa.textContent.trim());
      new MutationObserver(marcar).observe(empresa, { childList: true, characterData: true, subtree: true });
      marcar();
    }

    this.caixa = document.getElementById('mapa-operacao');
    this.quadro = document.getElementById('mapa-quadro');
    this.legenda = document.getElementById('mapa-legenda');
    if (!this.caixa || !this.quadro) return;

    // Recorte do mapa (mesmos números do viewBox de assets/mapa-brasil-*.svg).
    this.recorte = { x: 343, y: 241, largura: 150, altura: 150 };
    this.cidades = GloboMapa.CIDADES;
    this.timer = null;
    this.globo = null;
    this.iniciarGlobo();
    this.carregar();
    // Alojamento aberto na tela de Alojamentos: o globo dá zoom na cidade e some com os pontos.
    document.addEventListener('dispatch:alojamento-foco', (evento) => {
      if (!this.globo) return;
      const cidade = evento.detail && evento.detail.cidade;
      const coord = cidade ? this.cidades[this.normalizar(cidade)] : null;
      this.globo.focar(coord ? { chave: this.normalizar(cidade), lat: coord[0], lon: coord[1] } : null);
    });
    // Depois de qualquer gravação (novo alojamento, mudança de status...), atualiza os pontos.
    document.addEventListener('dispatch:requisicao-fim', (evento) => {
      if (evento.detail && evento.detail.metodo !== 'GET') {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.carregar(), 900);
      }
    });
  }

  normalizar(texto) {
    return String(texto || '')
      .split(/[\/\-,]/)[0]
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();
  }

  posicao(lat, lon) {
    const x = ((lon + 180) * 1200) / 360 - 1;
    const y = ((80.4 - lat) * 1200) / 360;
    const { x: x0, y: y0, largura, altura } = this.recorte;
    return { esquerda: ((x - x0) / largura) * 100, topo: ((y - y0) / altura) * 100 };
  }

  // Troca a imagem fixa por um globo em canvas (a imagem continua como plano B se o navegador não suportar).
  iniciarGlobo() {
    const canvas = document.createElement('canvas');
    if (!canvas.getContext || !canvas.getContext('2d')) return;
    canvas.className = 'mapa-globo';
    canvas.setAttribute('aria-hidden', 'true');
    this.quadro.appendChild(canvas);
    this.quadro.classList.add('mapa-quadro-globo');
    const reduzir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // o menu lateral é escuro nos dois temas: o globo usa sempre a paleta escura
    this.globo = new GloboMapa(canvas, reduzir, { tema: 'escuro' });
    // a terra do mundo todo vem de assets/mundo-pontos.json (gerado a partir do Natural Earth)
    this.terraPronta = fetch('assets/mundo-pontos.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((dados) => dados && this.globo.carregarTerra(dados))
      .catch(() => {});
  }

  async carregar() {
    try {
      const resposta = await chamarApi('/api/alojamentos');
      if (!resposta.ok) {
        this.caixa.hidden = true;
        return;
      }
      const lista = (resposta.dados.alojamentos || []).filter((a) => a.ativo === 1);
      if (lista.length === 0) {
        this.caixa.hidden = true;
        return;
      }
      const vistas = new Set();
      const unidades = [];
      lista.forEach((alojamento) => {
        const chave = this.normalizar(alojamento.cidade);
        const coord = this.cidades[chave];
        if (!coord || vistas.has(chave)) return;
        vistas.add(chave);
        unidades.push({
          chave: chave,
          nome: alojamento.nome + ' · ' + String(alojamento.cidade).split('/')[0].trim(),
          lat: coord[0],
          lon: coord[1]
        });
      });
      const cidades = Array.from(new Set(lista.map((a) => String(a.cidade).split('/')[0].trim())));
      this.legenda.textContent = lista.length + (lista.length === 1 ? ' unidade em operação' : ' unidades em operação');
      this.legenda.title = cidades.join(', ');
      this.caixa.hidden = false;

      if (this.globo) {
        await this.terraPronta;
        this.globo.definirUnidades(unidades);
        // a abertura só começa uma vez, quando o mapa aparece pela primeira vez
        if (this.globo.inicio === null) this.globo.iniciar();
      }
    } catch (erro) {
      this.caixa.hidden = true;
    }
  }
}

new MapaOperacao();
