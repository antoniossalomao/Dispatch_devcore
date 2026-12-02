// Mapa do Brasil no menu lateral: um ponto dourado em cada cidade onde há alojamento ativo.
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
    this.cidades = {
      'marilia': [-22.21, -49.95], 'pompeia': [-22.11, -50.17], 'assis': [-22.66, -50.41], 'ourinhos': [-22.98, -49.87],
      'bauru': [-22.31, -49.06], 'garca': [-22.21, -49.65], 'tupa': [-21.93, -50.51], 'lins': [-21.67, -49.74],
      'presidente prudente': [-22.12, -51.39], 'aracatuba': [-21.21, -50.43], 'sao jose do rio preto': [-20.82, -49.38],
      'ribeirao preto': [-21.17, -47.81], 'campinas': [-22.91, -47.06], 'sorocaba': [-23.5, -47.46], 'botucatu': [-22.89, -48.45],
      'sao paulo': [-23.55, -46.63], 'santos': [-23.96, -46.33], 'londrina': [-23.31, -51.16], 'maringa': [-23.42, -51.94],
      'curitiba': [-25.43, -49.27], 'florianopolis': [-27.6, -48.55], 'porto alegre': [-30.03, -51.23],
      'rio de janeiro': [-22.91, -43.17], 'belo horizonte': [-19.92, -43.94], 'uberlandia': [-18.92, -48.28],
      'brasilia': [-15.79, -47.88], 'goiania': [-16.69, -49.26], 'campo grande': [-20.46, -54.62], 'cuiaba': [-15.6, -56.1],
      'salvador': [-12.97, -38.5], 'recife': [-8.05, -34.88], 'fortaleza': [-3.73, -38.52], 'vitoria': [-20.32, -40.34],
      'manaus': [-3.12, -60.02], 'belem': [-1.46, -48.5], 'porto velho': [-8.76, -63.9], 'palmas': [-10.18, -48.33],
      'sao luis': [-2.53, -44.3], 'teresina': [-5.09, -42.8], 'natal': [-5.79, -35.21], 'joao pessoa': [-7.12, -34.86],
      'maceio': [-9.67, -35.74], 'aracaju': [-10.91, -37.07], 'rio branco': [-9.97, -67.81], 'boa vista': [2.82, -60.67],
      'macapa': [0.03, -51.07], 'imperatriz': [-5.52, -47.48], 'foz do iguacu': [-25.52, -54.58], 'dourados': [-22.22, -54.81]
    };
    this.timer = null;
    this.carregar();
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
      this.quadro.replaceChildren();
      const vistas = new Set();
      lista.forEach((alojamento) => {
        const chave = this.normalizar(alojamento.cidade);
        const coord = this.cidades[chave];
        if (!coord || vistas.has(chave)) return;
        vistas.add(chave);
        const { esquerda, topo } = this.posicao(coord[0], coord[1]);
        if (esquerda < 0 || esquerda > 100 || topo < 0 || topo > 100) return;
        const ponto = document.createElement('i');
        ponto.className = 'mapa-ponto';
        ponto.style.left = esquerda.toFixed(1) + '%';
        ponto.style.top = topo.toFixed(1) + '%';
        // --entrada: cada ponto "acende" um depois do outro; --pulso: os anéis não pulsam todos juntos.
        ponto.style.setProperty('--entrada', (vistas.size * 0.09).toFixed(2) + 's');
        ponto.style.setProperty('--pulso', ((vistas.size * 0.7) % 2.8).toFixed(2) + 's');
        ponto.title = alojamento.nome + ' · ' + String(alojamento.cidade).split('/')[0].trim();
        this.quadro.appendChild(ponto);
      });
      const cidades = Array.from(new Set(lista.map((a) => String(a.cidade).split('/')[0].trim())));
      this.legenda.textContent = lista.length + (lista.length === 1 ? ' unidade em operação' : ' unidades em operação');
      this.legenda.title = cidades.join(', ');
      this.caixa.hidden = false;
    } catch (erro) {
      this.caixa.hidden = true;
    }
  }
}

new MapaOperacao();
