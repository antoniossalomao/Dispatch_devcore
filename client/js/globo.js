// Globo em canvas compartilhado: usado no menu do sistema (js/mapa.js), na apresentação e no login.
// Globo em canvas: pontos de terra do mundo todo (assets/mundo-pontos.json) numa esfera projetada em 3D.
// Abertura: o globo gira mostrando os continentes e vai se aproximando do Brasil; depois as unidades acendem e o globo
// fica balançando de leve, com brilho percorrendo a terra, anéis de pulso e um radar. As unidades usam a cor de destaque.
class GloboMapa {
  // opcoes: { cor: [r,g,b] (fixa), tema: 'claro'|'escuro' (fixo), raioAlvo, duracao, dprMax, fps, pontosRetos }
  // sem opções segue o tema e a cor de destaque. dprMax/fps/pontosRetos deixam o desenho mais leve em globos grandes.
  constructor(canvas, reduzirMovimento, opcoes) {
    this.opcoes = opcoes || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reduzir = reduzirMovimento;
    this.terra = new Float32Array(0); // por ponto: sen(lon), cos(lon), sen(lat), cos(lat)  (sem trigonometria por quadro)
    this.malha = new Float32Array(0); // pontos fracos do "oceano", só para a rotação ser percebida
    this.unidades = [];
    this.tamanho = 0;
    this.inicio = null;
    this.tela = [];
    this.onda = new Float32Array(256).map((_, i) => 0.82 + 0.18 * Math.sin((i / 256) * Math.PI * 2));
    this.alvo = { lon: -53 * Math.PI / 180, lat: -14 * Math.PI / 180, raio: this.opcoes.raioAlvo || 0.68 };
    this.ini = { lon: 150 * Math.PI / 180, lat: 22 * Math.PI / 180, raio: 0.42 };
    this.duracao = this.opcoes.duracao || 4.2;
    this.visivel = true;
    if (typeof IntersectionObserver === 'function') {
      // fora da tela não desenha nada (antes continuava gastando processador mesmo rolado para longe)
      new IntersectionObserver((e) => (this.visivel = e.some((x) => x.isIntersecting))).observe(canvas);
    }
    this.criarMalha();
    this.observar();
    canvas.addEventListener('mousemove', (e) => this.dica(e));
    canvas.addEventListener('mouseleave', () => (canvas.title = ''));
    document.addEventListener('dispatch:aparencia', () => {
      if (this.reduzir) this.desenhar(this.duracao + 1);
    });
  }

  empacotar(lista) {
    const r = new Float32Array(lista.length * 4);
    lista.forEach(([lon, lat], i) => {
      r[i * 4] = Math.sin(lon);
      r[i * 4 + 1] = Math.cos(lon);
      r[i * 4 + 2] = Math.sin(lat);
      r[i * 4 + 3] = Math.cos(lat);
    });
    return r;
  }

  // assets/mundo-pontos.json: terra do planeta em linhas de latitude; cada linha tem n pontos igualmente
  // espaçados em longitude (n encolhe perto dos polos) e guarda só as sequências que caem em terra firme.
  carregarTerra(dados) {
    const passo = dados.p;
    const pontos = [];
    for (const [j, runs] of dados.l) {
      const lat = ((-90 + (j + 0.5) * passo) * Math.PI) / 180;
      const n = Math.max(1, Math.round((360 * Math.cos(lat)) / passo));
      for (let k = 0; k < runs.length; k += 2) {
        for (let i = runs[k]; i < runs[k] + runs[k + 1]; i++) {
          pontos.push([((-180 + ((i + 0.5) * 360) / n) * Math.PI) / 180, lat]);
        }
      }
    }
    this.terra = this.empacotar(pontos);
  }

  criarMalha() {
    const pontos = [];
    for (let lat = -76; lat <= 76; lat += 8) {
      const passo = Math.max(8, Math.round(8 / Math.cos((lat * Math.PI) / 180)));
      for (let lon = -180; lon < 180; lon += passo) pontos.push([(lon * Math.PI) / 180, (lat * Math.PI) / 180]);
    }
    this.malha = this.empacotar(pontos);
  }

  // Zoom numa cidade (ponto = {lat, lon} em graus) com os pontos das unidades escondidos; null volta à visão normal.
  focar(ponto) {
    if (ponto) this.foco = { chave: ponto.chave, lon: (ponto.lon * Math.PI) / 180, lat: (ponto.lat * Math.PI) / 180 };
    this.focoAlvo = ponto ? 1 : 0;
    if (this.reduzir) {
      this.f = this.focoAlvo;
      if (this.inicio !== null) this.desenhar(this.duracao + 1);
    }
  }

  definirUnidades(lista) {
    const antigas = new Map(this.unidades.map((u) => [u.chave, u]));
    this.unidades = lista.map((u, i) => {
      const velha = antigas.get(u.chave);
      const lon = (u.lon * Math.PI) / 180;
      const lat = (u.lat * Math.PI) / 180;
      return {
        chave: u.chave,
        nome: u.nome,
        sLon: Math.sin(lon),
        cLon: Math.cos(lon),
        sLat: Math.sin(lat),
        cLat: Math.cos(lat),
        // quem já estava no mapa não "acende" de novo; as novas acendem em sequência
        entrada: velha ? velha.entrada : this.duracao - 0.5 + i * 0.07,
        fase: (i * 0.7) % 2.8
      };
    });
  }

  observar() {
    const ajustar = () => {
      const largura = Math.round(this.canvas.clientWidth);
      const altura = Math.round(this.canvas.clientHeight);
      if (largura === 0 || altura === 0 || (largura === this.largura && altura === this.altura)) return;
      const dpr = Math.min(window.devicePixelRatio || 1, this.opcoes.dprMax || 2);
      this.largura = largura;
      this.altura = altura;
      this.tamanho = Math.min(largura, altura); // o raio do globo é proporcional ao menor lado
      this.dpr = dpr;
      this.canvas.width = largura * dpr;
      this.canvas.height = altura * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.reduzir) this.desenhar(this.duracao + 1);
    };
    if (typeof ResizeObserver === 'function') new ResizeObserver(ajustar).observe(this.canvas);
    ajustar();
  }

  iniciar() {
    if (this.reduzir) {
      this.inicio = performance.now();
      this.desenhar(this.duracao + 1);
      return;
    }
    // a abertura só começa com a página parada de carregar (gráficos e tabelas): assim ela não engasga
    const comecar = () => {
      this.inicio = performance.now();
      let pular = false;
      let ultimo = 0;
      const intervaloMin = this.opcoes.fps ? 1000 / this.opcoes.fps - 3 : 0;
      const quadro = (agora) => {
        const t = (agora - this.inicio) / 1000;
        // depois da abertura o movimento é lento: 30 quadros por segundo bastam e gastam metade do processador
        pular = t > this.duracao + 1 ? !pular : false;
        const cedo = intervaloMin && agora - ultimo < intervaloMin;
        // o mapa some em janelas baixas (display:none) ou fora da tela: não gasta processador à toa
        if (!pular && !cedo && this.visivel && this.canvas.offsetParent !== null && !document.hidden) {
          ultimo = agora;
          this.desenhar(t);
        }
        requestAnimationFrame(quadro);
      };
      requestAnimationFrame(quadro);
    };
    this.inicio = 0; // marca "já agendado"
    const quandoPronta = () => setTimeout(() => requestAnimationFrame(comecar), 450);
    if (document.readyState === 'complete') quandoPronta();
    else window.addEventListener('load', quandoPronta, { once: true });
  }

  suave(x) {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  // cor das unidades = cor de destaque do sistema (azul por padrão), mais clara no tema escuro
  corUnidade(claro) {
    if (this.opcoes.cor) return this.opcoes.cor;
    const hex = (document.documentElement.style.getPropertyValue('--destaque') || '#2f6fde').trim();
    if (hex === this.hexCache && claro === this.claroCache) return this.rgbCache;
    const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x2f6fde;
    let rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    if (!claro) rgb = rgb.map((c) => Math.round(c + (255 - c) * 0.3));
    this.hexCache = hex;
    this.claroCache = claro;
    this.rgbCache = rgb;
    return rgb;
  }

  // Desenha o mundo (contorno do globo, malha do oceano e terra) numa área de d.W x d.H.
  pintarMundo(ctx, d) {
    const { W, H, L, cx, cy, R, sLat0, cLat0, sL0, cL0, cor, aparecer, t } = d;
    // contorno do globo: só enquanto ele aparece quase inteiro (depois o zoom o leva para fora do quadro)
    const inteiro = Math.max(0, Math.min(1, (0.75 * L - R) / (0.25 * L)));
    if (inteiro > 0) {
      ctx.globalAlpha = aparecer * inteiro;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = cor.corpo;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = cor.borda;
      ctx.stroke();
    }

    // malha do oceano (1 px)
    ctx.fillStyle = cor.malha;
    const M = this.malha;
    for (let i = 0; i < M.length; i += 4) {
      const cosDl = M[i + 1] * cL0 + M[i] * sL0;
      const v = sLat0 * M[i + 2] + cLat0 * M[i + 3] * cosDl;
      if (v <= 0.02) continue;
      ctx.globalAlpha = aparecer * 0.16 * v;
      ctx.fillRect(cx + R * M[i + 3] * (M[i] * cL0 - M[i + 1] * sL0) - 0.5, cy - R * (cLat0 * M[i + 2] - sLat0 * M[i + 3] * cosDl) - 0.5, 1, 1);
    }

    // terra: um desenho por faixa de brilho (6 no total). Muito afastado, usa metade dos pontos.
    const T = this.terra;
    const passo = R < 0.55 * L ? 8 : 4;
    const rPonto = Math.max(0.5, R * 0.0045);
    const arco = !this.opcoes.pontosRetos && rPonto >= 0.7;
    const FAIXAS = 6;
    const lotes = [];
    for (let f = 0; f < FAIXAS; f++) lotes.push(new Path2D());
    const fase = this.reduzir ? 0 : t * 61;
    for (let i = 0; i < T.length; i += passo) {
      const sl = T[i];
      const cl = T[i + 1];
      const sLat = T[i + 2];
      const cLat = T[i + 3];
      const cosDl = cl * cL0 + sl * sL0;
      const v = sLat0 * sLat + cLat0 * cLat * cosDl;
      if (v <= 0.02) continue;
      const x = cx + R * cLat * (sl * cL0 - cl * sL0);
      if (x < -3 || x > W + 3) continue;
      const y = cy - R * (cLat0 * sLat - sLat0 * cLat * cosDl);
      if (y < -3 || y > H + 3) continue;
      const brilho = this.reduzir ? 1 : this.onda[(((x + y) * 1.83 + fase) | 0) & 255];
      const nivel = Math.min(FAIXAS - 1, ((Math.min(1, v * 2.2) * brilho * FAIXAS) | 0));
      if (arco) {
        lotes[nivel].moveTo(x + rPonto, y);
        lotes[nivel].arc(x, y, rPonto, 0, Math.PI * 2);
      } else {
        lotes[nivel].rect(x - rPonto, y - rPonto, rPonto * 2, rPonto * 2);
      }
    }
    ctx.fillStyle = cor.terra;
    for (let f = 0; f < FAIXAS; f++) {
      ctx.globalAlpha = aparecer * cor.terraA * ((f + 1) / FAIXAS);
      ctx.fill(lotes[f]);
    }
  }

  // Camada em cache do mundo na visão final (Brasil), com uma margem para o balanço poder deslocá-la sem mostrar borda.
  montarBase(claro, cor, chave, margem) {
    const W = this.largura;
    const H = this.altura;
    const L = this.tamanho;
    const canvas = document.createElement('canvas');
    canvas.width = (W + 2 * margem) * this.dpr;
    canvas.height = (H + 2 * margem) * this.dpr;
    const bctx = canvas.getContext('2d');
    bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.pintarMundo(bctx, {
      W: W + 2 * margem, H: H + 2 * margem, L: L, cx: W / 2 + margem, cy: H / 2 + margem,
      R: this.alvo.raio * L, sLat0: Math.sin(this.alvo.lat), cLat0: Math.cos(this.alvo.lat),
      sL0: Math.sin(this.alvo.lon), cL0: Math.cos(this.alvo.lon), cor: cor, aparecer: 1, t: this.duracao
    });
    this.base = canvas;
    this.chaveBase = chave;
  }

  desenhar(t) {
    const L = this.tamanho;
    if (!L) return;
    const W = this.largura;
    const H = this.altura;
    const ctx = this.ctx;
    const claro = this.opcoes.tema ? this.opcoes.tema === 'claro' : document.documentElement.getAttribute('data-tema') === 'claro';
    const rgbU = this.corUnidade(claro).join(',');
    const cor = claro
      ? { terra: 'rgb(91,100,112)', terraA: 0.74, malha: 'rgb(91,100,112)', corpo: 'rgba(0,0,0,0.035)', borda: 'rgba(0,0,0,0.12)' }
      : { terra: 'rgb(163,170,180)', terraA: 0.8, malha: 'rgb(163,170,180)', corpo: 'rgba(255,255,255,0.03)', borda: 'rgba(255,255,255,0.13)' };

    // câmera: o mundo gira e só então o zoom fecha no Brasil; depois, balanço leve em volta dele
    const prog = Math.min(t / this.duracao, 1);
    const e = this.suave(prog);
    const zoom = this.suave(Math.max(0, (prog - 0.3) / 0.7));
    const idle = this.reduzir ? 0 : Math.max(0, t - this.duracao);
    // foco numa cidade: a câmera anda até ela e aproxima (s vai de 0 a 1 com suavização)
    const dt = this.ultT === undefined ? 0 : Math.max(0, Math.min(0.1, t - this.ultT));
    this.ultT = t;
    const alvoF = this.focoAlvo || 0;
    this.f = this.f || 0;
    this.f += Math.sign(alvoF - this.f) * Math.min(Math.abs(alvoF - this.f), dt / 1.1);
    const s = this.suave(this.f);
    const fl = this.foco || this.alvo;
    const lon0 = this.ini.lon + (this.alvo.lon - this.ini.lon) * e + Math.sin(idle * 0.45) * 0.06 * (1 - s);
    const lat0 = this.ini.lat + (this.alvo.lat - this.ini.lat) * e + Math.sin(idle * 0.3) * 0.025 * (1 - s);
    const lonC = lon0 + (fl.lon - lon0) * s;
    const latC = lat0 + (fl.lat - lat0) * s;
    const R0 = (this.ini.raio + (this.alvo.raio - this.ini.raio) * zoom) * L;
    const R = R0 + (L * 1.7 - R0) * s;
    const aparecer = Math.min(1, t / 0.6);
    const sLat0 = Math.sin(latC);
    const cLat0 = Math.cos(latC);
    const sL0 = Math.sin(lonC);
    const cL0 = Math.cos(lonC);
    const cx = W / 2;
    const cy = H / 2;

    ctx.clearRect(0, 0, W, H);

    // O mundo (contorno, oceano e terra) tem milhares de pontos. Depois da abertura ele quase não se move, então é
    // desenhado uma vez numa camada em cache e só deslocado (o balanço); o que muda de verdade (unidades, pulsos, radar)
    // continua sendo desenhado a cada quadro. Na abertura, o mundo é desenhado ponto a ponto.
    if (!this.reduzir && t > this.duracao + 0.1 && this.opcoes.cache !== false && s === 0) {
      const margem = 28;
      const chaveBase = W + 'x' + H + (claro ? 'c' : 'e') + this.dpr;
      if (!this.base || this.chaveBase !== chaveBase) this.montarBase(claro, cor, chaveBase, margem);
      // deslocamento equivalente ao balanço de lon0/lat0 (ângulos pequenos)
      const dx = -R * Math.cos(this.alvo.lat) * (lon0 - this.alvo.lon);
      const dy = R * 0.97 * (lat0 - this.alvo.lat);
      ctx.globalAlpha = 1;
      ctx.drawImage(this.base, -margem + dx, -margem + dy, W + 2 * margem, H + 2 * margem);
    } else {
      this.pintarMundo(ctx, { W: W, H: H, L: L, cx: cx, cy: cy, R: R, sLat0: sLat0, cLat0: cLat0, sL0: sL0, cL0: cL0, cor: cor, aparecer: aparecer, t: t });
    }

    // radar: escopo com anéis e um feixe girando (entra suave depois da abertura)
    if (!this.reduzir && t > this.duracao && s < 0.98) {
      const entra = Math.min(1, (t - this.duracao) / 1.2) * (1 - s);
      const raio = L * 0.42;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, raio, 0, Math.PI * 2);
      ctx.clip();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgb(' + rgbU + ')';
      for (const f of [0.34, 0.67, 1]) {
        ctx.globalAlpha = entra * (f === 1 ? 0.28 : 0.12);
        ctx.beginPath();
        ctx.arc(cx, cy, raio * f, 0, Math.PI * 2);
        ctx.stroke();
      }
      const ang = t * 0.9;
      if (typeof ctx.createConicGradient === 'function') {
        const g = ctx.createConicGradient(ang - 0.75, cx, cy);
        g.addColorStop(0, 'rgba(' + rgbU + ',0)');
        g.addColorStop(0.119, 'rgba(' + rgbU + ',0.22)'); // 0.75 rad de rastro, mais forte junto ao feixe
        g.addColorStop(0.1195, 'rgba(' + rgbU + ',0)');
        g.addColorStop(1, 'rgba(' + rgbU + ',0)');
        ctx.globalAlpha = entra;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.globalAlpha = entra * 0.55;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * raio, cy + Math.sin(ang) * raio);
      ctx.stroke();
      ctx.restore();
    }

    // unidades: acendem em sequência e emitem dois anéis
    this.tela = [];
    const uaGeral = 1 - Math.min(1, s * 3); // os outros pontos somem logo no começo do zoom
    for (const u of this.unidades) {
      // no zoom, só o ponto do alojamento selecionado continua aceso
      const ehFoco = this.focoAlvo === 1 && this.foco && u.chave === this.foco.chave;
      const ua = ehFoco ? 1 : uaGeral;
      const cosDl = u.cLon * cL0 + u.sLon * sL0;
      const v = sLat0 * u.sLat + cLat0 * u.cLat * cosDl;
      if (v <= 0.05) continue;
      const k = Math.max(0, Math.min(1, (t - u.entrada) / 0.5));
      if (k === 0 || ua <= 0.02) continue;
      const x = cx + R * u.cLat * (u.sLon * cL0 - u.cLon * sL0);
      const y = cy - R * (cLat0 * u.sLat - sLat0 * u.cLat * cosDl);
      const r = 2.3 * k * (1 + Math.sin(k * Math.PI) * 0.45) * (ehFoco ? 1 + s * 0.9 : 1); // estoura um pouco e assenta
      if (ua > 0.5) this.tela.push({ x: x, y: y, nome: u.nome });
      ctx.fillStyle = 'rgb(' + rgbU + ')';
      ctx.globalAlpha = 0.2 * ua;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = ua;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (!this.reduzir && k === 1) {
        ctx.strokeStyle = 'rgb(' + rgbU + ')';
        ctx.lineWidth = 1;
        for (const desloc of [0, 1.4]) {
          const ciclo = (((t - u.entrada - u.fase - desloc) / 2.8) % 1 + 1) % 1;
          ctx.globalAlpha = 0.6 * (1 - ciclo) * ua;
          ctx.beginPath();
          ctx.arc(x, y, 2.3 + ciclo * 9, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // nome da unidade ao passar o mouse perto do ponto
  dica(evento) {
    const caixa = this.canvas.getBoundingClientRect();
    const x = ((evento.clientX - caixa.left) / caixa.width) * this.largura;
    const y = ((evento.clientY - caixa.top) / caixa.height) * this.altura;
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

// latitude/longitude das cidades (projeção do mapa); cidade fora da lista não ganha ponto
GloboMapa.CIDADES = {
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
