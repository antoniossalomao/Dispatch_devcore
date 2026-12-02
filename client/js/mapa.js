// Mapa do Brasil no menu lateral: um ponto dourado em cada cidade onde há alojamento ativo.
// As posições vêm da latitude/longitude das cidades abaixo (projeção equiretangular do mapa de pontos);
// cidade que não está na lista não ganha ponto, mas continua na contagem da legenda.
// Globo em canvas: pontos de terra do mundo todo (assets/mundo-pontos.json) numa esfera projetada em 3D.
// Abertura: o globo gira mostrando os continentes e vai se aproximando do Brasil; depois as unidades acendem e o globo
// fica balançando de leve, com brilho percorrendo a terra, anéis de pulso e um radar. As unidades usam a cor de destaque.
class GloboMapa {
  constructor(canvas, reduzirMovimento) {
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
    this.alvo = { lon: -53 * Math.PI / 180, lat: -14 * Math.PI / 180, raio: 0.68 };
    this.ini = { lon: 150 * Math.PI / 180, lat: 22 * Math.PI / 180, raio: 0.42 };
    this.duracao = 4.2;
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
      const lado = Math.round(this.canvas.clientWidth);
      if (lado === 0 || lado === this.tamanho) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.tamanho = lado;
      this.dpr = dpr;
      this.canvas.width = lado * dpr;
      this.canvas.height = lado * dpr;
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
      const quadro = (agora) => {
        // o mapa some em janelas baixas (display:none): não gasta processador à toa
        if (this.canvas.offsetParent !== null && !document.hidden) this.desenhar((agora - this.inicio) / 1000);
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

  desenhar(t) {
    const L = this.tamanho;
    if (!L) return;
    const ctx = this.ctx;
    const claro = document.documentElement.getAttribute('data-tema') === 'claro';
    const rgbU = this.corUnidade(claro).join(',');
    const cor = claro
      ? { terra: 'rgb(91,100,112)', terraA: 0.74, malha: 'rgb(91,100,112)', corpo: 'rgba(0,0,0,0.035)', borda: 'rgba(0,0,0,0.12)' }
      : { terra: 'rgb(163,170,180)', terraA: 0.8, malha: 'rgb(163,170,180)', corpo: 'rgba(255,255,255,0.03)', borda: 'rgba(255,255,255,0.13)' };

    // câmera: o mundo gira e só então o zoom fecha no Brasil; depois, balanço leve em volta dele
    const prog = Math.min(t / this.duracao, 1);
    const e = this.suave(prog);
    const zoom = this.suave(Math.max(0, (prog - 0.3) / 0.7));
    const idle = this.reduzir ? 0 : Math.max(0, t - this.duracao);
    const lon0 = this.ini.lon + (this.alvo.lon - this.ini.lon) * e + Math.sin(idle * 0.45) * 0.06;
    const lat0 = this.ini.lat + (this.alvo.lat - this.ini.lat) * e + Math.sin(idle * 0.3) * 0.025;
    const R = (this.ini.raio + (this.alvo.raio - this.ini.raio) * zoom) * L;
    const aparecer = Math.min(1, t / 0.6);
    const sLat0 = Math.sin(lat0);
    const cLat0 = Math.cos(lat0);
    const sL0 = Math.sin(lon0);
    const cL0 = Math.cos(lon0);
    const cx = L / 2;
    const cy = L / 2;

    ctx.clearRect(0, 0, L, L);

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
    const arco = rPonto >= 0.7;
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
      if (x < -3 || x > L + 3) continue;
      const y = cy - R * (cLat0 * sLat - sLat0 * cLat * cosDl);
      if (y < -3 || y > L + 3) continue;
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

    // radar: escopo com anéis e um feixe girando (entra suave depois da abertura)
    if (!this.reduzir && t > this.duracao) {
      const entra = Math.min(1, (t - this.duracao) / 1.2);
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
        ctx.fillRect(0, 0, L, L);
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
    for (const u of this.unidades) {
      const cosDl = u.cLon * cL0 + u.sLon * sL0;
      const v = sLat0 * u.sLat + cLat0 * u.cLat * cosDl;
      if (v <= 0.05) continue;
      const k = Math.max(0, Math.min(1, (t - u.entrada) / 0.5));
      if (k === 0) continue;
      const x = cx + R * u.cLat * (u.sLon * cL0 - u.cLon * sL0);
      const y = cy - R * (cLat0 * u.sLat - sLat0 * u.cLat * cosDl);
      const r = 2.3 * k * (1 + Math.sin(k * Math.PI) * 0.45); // estoura um pouco e assenta
      this.tela.push({ x: x, y: y, nome: u.nome });
      ctx.fillStyle = 'rgb(' + rgbU + ')';
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (!this.reduzir && k === 1) {
        ctx.strokeStyle = 'rgb(' + rgbU + ')';
        ctx.lineWidth = 1;
        for (const desloc of [0, 1.4]) {
          const ciclo = (((t - u.entrada - u.fase - desloc) / 2.8) % 1 + 1) % 1;
          ctx.globalAlpha = 0.6 * (1 - ciclo);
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
