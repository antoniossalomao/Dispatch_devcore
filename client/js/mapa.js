// Mapa do Brasil no menu lateral: um ponto dourado em cada cidade onde há alojamento ativo.
// As posições vêm da latitude/longitude das cidades abaixo (projeção equiretangular do mapa de pontos);
// cidade que não está na lista não ganha ponto, mas continua na contagem da legenda.
// Globo em canvas: pontos de terra do mundo todo (assets/mundo-pontos.json) numa esfera projetada em 3D.
// Abertura: o globo gira mostrando os continentes e vai se aproximando do Brasil; depois as unidades acendem e o globo fica
// balançando de leve, com brilho percorrendo a terra, anéis de pulso e uma varredura de radar.
class GloboMapa {
  constructor(canvas, reduzirMovimento) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reduzir = reduzirMovimento;
    this.terra = [];     // [lon, sen(lat), cos(lat)] de cada ponto de terra (em radianos)
    this.malha = [];     // pontos fracos do "oceano", só para a rotação ser percebida
    this.unidades = [];  // { lon, lat, sLat, cLat, nome, aparece, fase }
    this.tamanho = 0;
    this.inicio = null;
    this.tela = [];      // posição das unidades na tela (para o tooltip)
    // visão final (Brasil) e da abertura
    this.alvo = { lon: -53 * Math.PI / 180, lat: -14 * Math.PI / 180, raio: 0.8 };
    this.ini = { lon: 150 * Math.PI / 180, lat: 22 * Math.PI / 180, raio: 0.42 };
    this.duracao = 4.6;
    this.criarMalha();
    this.observar();
    canvas.addEventListener('mousemove', (e) => this.dica(e));
    canvas.addEventListener('mouseleave', () => (canvas.title = ''));
  }

  // assets/mundo-pontos.json: terra do planeta em linhas de latitude; cada linha tem n pontos igualmente
  // espaçados em longitude (n encolhe perto dos polos) e guarda só as sequências que caem em terra firme.
  carregarTerra(dados) {
    const passo = dados.p;
    this.terra = [];
    for (const [j, runs] of dados.l) {
      const lat = ((-90 + (j + 0.5) * passo) * Math.PI) / 180;
      const sLat = Math.sin(lat);
      const cLat = Math.cos(lat);
      const n = Math.max(1, Math.round((360 * cLat) / passo));
      for (let k = 0; k < runs.length; k += 2) {
        for (let i = runs[k]; i < runs[k] + runs[k + 1]; i++) {
          this.terra.push([(((-180 + ((i + 0.5) * 360) / n) * Math.PI) / 180), sLat, cLat]);
        }
      }
    }
  }

  criarMalha() {
    for (let lat = -76; lat <= 76; lat += 8) {
      const passo = Math.max(8, Math.round(8 / Math.cos((lat * Math.PI) / 180)));
      for (let lon = -180; lon < 180; lon += passo) {
        const la = (lat * Math.PI) / 180;
        this.malha.push([(lon * Math.PI) / 180, Math.sin(la), Math.cos(la)]);
      }
    }
  }

  definirUnidades(lista) {
    const antigas = new Map(this.unidades.map((u) => [u.chave, u]));
    this.unidades = lista.map((u, i) => {
      const velha = antigas.get(u.chave);
      return {
        chave: u.chave,
        nome: u.nome,
        lon: (u.lon * Math.PI) / 180,
        sLat: Math.sin((u.lat * Math.PI) / 180),
        cLat: Math.cos((u.lat * Math.PI) / 180),
        // quem já estava no mapa não "acende" de novo; as novas acendem em sequência
        entrada: velha ? velha.entrada : this.duracao - 0.4 + i * 0.1,
        fase: (i * 0.7) % 2.8
      };
    });
  }

  observar() {
    const ajustar = () => {
      const lado = Math.round(this.canvas.clientWidth);
      if (lado === 0 || lado === this.tamanho) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.tamanho = lado;
      this.dpr = dpr;
      this.varredura = null;
      this.canvas.width = lado * dpr;
      this.canvas.height = lado * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.reduzir) this.desenhar(this.duracao + 1);
    };
    if (typeof ResizeObserver === 'function') new ResizeObserver(ajustar).observe(this.canvas);
    ajustar();
  }

  iniciar() {
    this.inicio = performance.now();
    if (this.reduzir) {
      this.desenhar(this.duracao + 1);
      document.addEventListener('dispatch:aparencia', () => this.desenhar(this.duracao + 1));
      return;
    }
    const quadro = (agora) => {
      // o mapa some em janelas baixas (display:none): não gasta processador à toa
      if (this.canvas.offsetParent !== null && !document.hidden) {
        this.desenhar((agora - this.inicio) / 1000);
      }
      requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  }

  suave(x) {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  desenhar(t) {
    const L = this.tamanho;
    if (!L) return;
    const ctx = this.ctx;
    const claro = document.documentElement.getAttribute('data-tema') === 'claro';
    const cor = claro
      ? { terra: [91, 100, 112], terraA: 0.74, malha: [91, 100, 112], ponto: [182, 147, 70], corpo: 'rgba(0,0,0,0.035)', borda: 'rgba(0,0,0,0.12)' }
      : { terra: [163, 170, 180], terraA: 0.8, malha: [163, 170, 180], ponto: [227, 183, 101], corpo: 'rgba(255,255,255,0.03)', borda: 'rgba(255,255,255,0.13)' };

    // câmera: abertura (globo girando e se aproximando) e depois balanço leve em volta do Brasil
    // giro em duas fases: o mundo gira quase inteiro e só então o zoom fecha no Brasil
    const prog = Math.min(t / this.duracao, 1);
    const e = this.suave(prog);
    const zoom = this.suave(Math.max(0, (prog - 0.3) / 0.7));
    const idle = this.reduzir ? 0 : Math.max(0, t - this.duracao);
    const lon0 = this.ini.lon + (this.alvo.lon - this.ini.lon) * e + Math.sin(idle * 0.45) * 0.06;
    const lat0 = this.ini.lat + (this.alvo.lat - this.ini.lat) * e + Math.sin(idle * 0.3) * 0.025;
    const R = (this.ini.raio + (this.alvo.raio - this.ini.raio) * zoom) * L;
    const aparecer = Math.min(1, t / 0.5);
    const sLat0 = Math.sin(lat0);
    const cLat0 = Math.cos(lat0);
    const cx = L / 2;
    const cy = L / 2;

    ctx.clearRect(0, 0, L, L);
    ctx.globalAlpha = aparecer;

    // corpo da esfera
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = cor.corpo;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = cor.borda;
    ctx.stroke();

    const projetar = (lon, sLat, cLat) => {
      const dl = lon - lon0;
      const cosDl = Math.cos(dl);
      return {
        v: sLat0 * sLat + cLat0 * cLat * cosDl, // > 0: do lado de cá do globo
        x: cx + R * cLat * Math.sin(dl),
        y: cy - R * (cLat0 * sLat - sLat0 * cLat * cosDl)
      };
    };

    // malha do oceano
    ctx.fillStyle = 'rgb(' + cor.malha.join(',') + ')';
    for (const [lon, sLat, cLat] of this.malha) {
      const q = projetar(lon, sLat, cLat);
      if (q.v <= 0.02) continue;
      ctx.globalAlpha = aparecer * 0.16 * q.v;
      ctx.fillRect(q.x - 0.5, q.y - 0.5, 1, 1);
    }

    // terra: pontos agrupados em faixas de brilho (um desenho por faixa) e brilho que percorre o mundo
    const raioPonto = Math.max(0.5, R * 0.0045);
    const FAIXAS = 6;
    const lotes = [];
    for (let f = 0; f < FAIXAS; f++) lotes.push(new Path2D());
    const brilhoOnda = this.reduzir ? 0 : t * 1.5;
    for (const [lon, sLat, cLat] of this.terra) {
      const q = projetar(lon, sLat, cLat);
      if (q.v <= 0.02 || q.x < -4 || q.x > L + 4 || q.y < -4 || q.y > L + 4) continue;
      const onda = this.reduzir ? 1 : 0.82 + 0.18 * Math.sin(brilhoOnda + (q.x + q.y) * 0.045);
      const nivel = Math.min(FAIXAS - 1, Math.floor(Math.min(1, q.v * 2.2) * onda * FAIXAS));
      lotes[nivel].moveTo(q.x + raioPonto, q.y);
      lotes[nivel].arc(q.x, q.y, raioPonto, 0, Math.PI * 2);
    }
    ctx.fillStyle = 'rgb(' + cor.terra.join(',') + ')';
    for (let f = 0; f < FAIXAS; f++) {
      ctx.globalAlpha = aparecer * cor.terraA * ((f + 1) / FAIXAS);
      ctx.fill(lotes[f]);
    }

    // varredura de radar: feixe girando, com a borda esmaecendo (desenhado à parte e fundido com um gradiente radial)
    if (!this.reduzir && t > this.duracao && typeof ctx.createConicGradient === 'function') {
      const entra = Math.min(1, (t - this.duracao) / 1.5);
      if (!this.varredura) {
        this.varredura = document.createElement('canvas');
        this.varredura.width = this.canvas.width;
        this.varredura.height = this.canvas.height;
      }
      const o = this.varredura.getContext('2d');
      o.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      o.globalCompositeOperation = 'source-over';
      o.clearRect(0, 0, L, L);
      const rgbV = cor.ponto.join(',');
      const g = o.createConicGradient(t * 0.85, cx, cy);
      g.addColorStop(0, 'rgba(' + rgbV + ',0)');
      g.addColorStop(0.78, 'rgba(' + rgbV + ',0)');
      g.addColorStop(0.97, 'rgba(' + rgbV + ',0.2)');
      g.addColorStop(1, 'rgba(' + rgbV + ',0)');
      o.fillStyle = g;
      o.fillRect(0, 0, L, L);
      o.globalCompositeOperation = 'destination-in';
      const r = o.createRadialGradient(cx, cy, 0, cx, cy, L * 0.5);
      r.addColorStop(0, 'rgba(0,0,0,1)');
      r.addColorStop(0.6, 'rgba(0,0,0,0.8)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      o.fillStyle = r;
      o.fillRect(0, 0, L, L);
      ctx.globalAlpha = entra;
      ctx.drawImage(this.varredura, 0, 0, L, L);
      ctx.globalAlpha = 1;
    }

    // unidades: acendem em sequência e emitem dois anéis
    this.tela = [];
    const rgb = cor.ponto.join(',');
    for (const u of this.unidades) {
      const q = projetar(u.lon, u.sLat, u.cLat);
      if (q.v <= 0.05) continue;
      const k = Math.max(0, Math.min(1, (t - u.entrada) / 0.6));
      if (k === 0) continue;
      const pop = 1 + Math.sin(k * Math.PI) * 0.45; // estoura um pouco e assenta
      const r = 2.6 * k * pop;
      this.tela.push({ x: q.x, y: q.y, nome: u.nome });
      ctx.globalAlpha = 1;
      const brilho = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 3.2);
      brilho.addColorStop(0, 'rgba(' + rgb + ',0.5)');
      brilho.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = brilho;
      ctx.beginPath();
      ctx.arc(q.x, q.y, r * 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgb(' + rgb + ')';
      ctx.beginPath();
      ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (!this.reduzir && k === 1) {
        for (const deslocamento of [0, 1.4]) {
          const fase = (((t - u.entrada - u.fase - deslocamento) / 2.8) % 1 + 1) % 1;
          ctx.globalAlpha = 0.6 * (1 - fase);
          ctx.strokeStyle = 'rgb(' + rgb + ')';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(q.x, q.y, 2.6 + fase * 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // nome da unidade ao passar o mouse perto do ponto
  dica(evento) {
    const caixa = this.canvas.getBoundingClientRect();
    const x = ((evento.clientX - caixa.left) / caixa.width) * this.tamanho;
    const y = ((evento.clientY - caixa.top) / caixa.height) * this.tamanho;
    let achada = null;
    let menor = 8;
    for (const p of this.tela) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < menor) {
        menor = d;
        achada = p;
      }
    }
    this.canvas.title = achada ? achada.nome : '';
  }
}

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
    this.globo = null;
    this.iniciarGlobo();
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

  // Troca a imagem fixa por um globo em canvas (a imagem continua como plano B se o navegador não suportar).
  iniciarGlobo() {
    const canvas = document.createElement('canvas');
    if (!canvas.getContext || !canvas.getContext('2d')) return;
    canvas.className = 'mapa-globo';
    canvas.setAttribute('aria-hidden', 'true');
    this.quadro.appendChild(canvas);
    this.quadro.classList.add('mapa-quadro-globo');
    const reduzir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.globo = new GloboMapa(canvas, reduzir);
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
