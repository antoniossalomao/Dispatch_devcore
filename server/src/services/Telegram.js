const fs = require('fs');
const path = require('path');
const configuracao = require('./Configuracao');

// Envia alertas críticos para o bot do Telegram (ou apenas imprime no terminal quando está sem token).
// O token e o chat padrão podem vir da tela de Configurações (arquivo telegram.json ao lado do config.json)
// ou do .env; o que foi salvo na tela vale mais. O token nunca é devolvido ao navegador.
class Telegram {
  // Calculado na hora de usar: cada empresa guarda o telegram.json na própria pasta.
  get caminhoSegredos() {
    return (
      process.env.TELEGRAM_CAMINHO ||
      path.join(path.dirname(configuracao.caminhoConfig), 'telegram.json')
    );
  }

  lerSalvo() {
    try {
      const dados = JSON.parse(fs.readFileSync(this.caminhoSegredos, 'utf-8'));
      return {
        token: String(dados.token || '').trim(),
        chatId: String(dados.chatId || '').trim()
      };
    } catch (erro) {
      return { token: '', chatId: '' };
    }
  }

  token() {
    return this.lerSalvo().token || process.env.TELEGRAM_BOT_TOKEN || '';
  }

  chatPadrao() {
    return this.lerSalvo().chatId || process.env.TELEGRAM_CHAT_ID || '';
  }

  // De onde veio o token em uso: 'painel', 'env' ou '' (nenhum).
  origemToken() {
    if (this.lerSalvo().token) return 'painel';
    return process.env.TELEGRAM_BOT_TOKEN ? 'env' : '';
  }

  configurado() {
    return Boolean(this.token());
  }

  // Salva o que veio da tela. token === undefined mantém o atual; '' remove o salvo (volta ao .env).
  salvar(dados) {
    const atual = this.lerSalvo();
    const novo = {
      token: dados.token === undefined ? atual.token : String(dados.token).trim(),
      chatId: dados.chatId === undefined ? atual.chatId : String(dados.chatId).trim()
    };
    fs.mkdirSync(path.dirname(this.caminhoSegredos), { recursive: true });
    fs.writeFileSync(this.caminhoSegredos, JSON.stringify(novo, null, 2), { encoding: 'utf-8', mode: 0o600 });
  }

  async enviar(texto, chatId) {
    const destino = chatId || this.chatPadrao();

    // Se ainda não configurou token ou chat, simula no console para não bloquear o sistema.
    if (!this.configurado() || !destino) {
      console.log('\n--- SIMULAÇÃO DE ALERTA TELEGRAM ---');
      console.log(texto);
      console.log('------------------------------------\n');
      return {
        enviado: false,
        motivo: !this.configurado() ? 'sem token do bot' : 'sem chat id de destino'
      };
    }

    try {
      const resposta = await fetch('https://api.telegram.org/bot' + this.token() + '/sendMessage', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chat_id: destino,
          text: texto
        }),
        // Limite de 10s para não travar o servidor se a internet estiver lenta.
        signal: AbortSignal.timeout(10000)
      });

      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => ({}));
        return {
          enviado: false,
          motivo: 'Telegram recusou: ' + (dados.description || resposta.status)
        };
      }
      return { enviado: true };
    } catch (erro) {
      return {
        enviado: false,
        motivo: 'falha de rede ao falar com o Telegram'
      };
    }
  }
}

module.exports = new Telegram();
