// Janela "Ajustar foto de perfil": lê o arquivo, deixa arrastar e dar zoom dentro de um quadro e devolve um JPEG 256x256
// (data URL, poucos KB) ou null se a pessoa cancelar. O CSP do sistema só aceita data:, por isso FileReader (não blob:).
export async function recortarFoto(arquivo) {
  const url = await new Promise((ok, falha) => {
        const leitor = new FileReader();
        leitor.onload = () => ok(leitor.result);
        leitor.onerror = () => falha(new Error('Não foi possível ler essa imagem.'));
        leitor.readAsDataURL(arquivo);
      });
      const img = await new Promise((ok, falha) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => falha(new Error('Não foi possível ler essa imagem.'));
        i.src = url;
      });
      const T = 280;
      const estado = { z: 1, x: 0, y: 0 };
      const base = Math.max(T / img.width, T / img.height);
      const limitar = () => {
        const w = img.width * base * estado.z; const h = img.height * base * estado.z;
        estado.x = Math.min(0, Math.max(T - w, estado.x));
        estado.y = Math.min(0, Math.max(T - h, estado.y));
      };
      let canvas; let desenhar;
      const resultado = await window.janelas.criarDialogo('Ajustar foto de perfil', (corpo) => {
        const area = document.createElement('div');
        area.className = 'recorte-area';
        const quadro = document.createElement('div');
        quadro.className = 'recorte-quadro';
        canvas = document.createElement('canvas');
        canvas.width = canvas.height = T;
        const mascara = document.createElement('div');
        mascara.className = 'recorte-mascara';
        quadro.append(canvas, mascara);
        const zoom = document.createElement('label');
        zoom.className = 'recorte-zoom';
        const faixa = document.createElement('input');
        faixa.type = 'range'; faixa.min = '1'; faixa.max = '3'; faixa.step = '0.01'; faixa.value = '1';
        zoom.append('Zoom', faixa);
        const dica = document.createElement('p');
        dica.className = 'recorte-dica';
        dica.textContent = 'Arraste para enquadrar. JPG, PNG ou WebP.';
        area.append(quadro, zoom, dica);
        corpo.appendChild(area);
        const ctx = canvas.getContext('2d');
        desenhar = () => {
          limitar();
          ctx.clearRect(0, 0, T, T);
          ctx.drawImage(img, estado.x, estado.y, img.width * base * estado.z, img.height * base * estado.z);
        };
        estado.x = (T - img.width * base) / 2; estado.y = (T - img.height * base) / 2;
        desenhar();
        faixa.addEventListener('input', () => {
          const novo = Number(faixa.value);
          const cx = (T / 2 - estado.x) / estado.z; const cy = (T / 2 - estado.y) / estado.z;
          estado.z = novo; estado.x = T / 2 - cx * novo; estado.y = T / 2 - cy * novo;
          desenhar();
        });
        let arrasto = null;
        quadro.addEventListener('pointerdown', (e) => { arrasto = { px: e.clientX, py: e.clientY, x: estado.x, y: estado.y }; quadro.setPointerCapture(e.pointerId); });
        quadro.addEventListener('pointermove', (e) => { if (!arrasto) return; estado.x = arrasto.x + e.clientX - arrasto.px; estado.y = arrasto.y + e.clientY - arrasto.py; desenhar(); });
        quadro.addEventListener('pointerup', () => { arrasto = null; });
        return () => {
          const saida = document.createElement('canvas');
          saida.width = saida.height = 256;
          saida.getContext('2d').drawImage(canvas, 0, 0, T, T, 0, 0, 256, 256);
          return saida.toDataURL('image/jpeg', 0.85);
        };
      }, 'Salvar foto', 'Cancelar');
  return resultado || null;
}
