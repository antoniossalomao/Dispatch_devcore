// Faz a ponte com a API da Groq para responder perguntas do resumo e melhorar o texto dos alertas.
class InteligenciaArtificial {
  constructor() {
    this.modelo = process.env.GROQ_MODELO || 'openai/gpt-oss-20b';
    this.urlGroq = 'https://api.groq.com/openai/v1/chat/completions';
  }

  configurada() {
    return Boolean(process.env.GROQ_API_KEY);
  }

  // Devolve só o texto da resposta (usado pelas perguntas simples, resumo e alertas).
  async perguntar(mensagens, opcoes) {
    const mensagem = await this.completar(mensagens, opcoes);
    return String(mensagem.content || '').trim();
  }

  // Devolve a mensagem inteira do modelo: texto e, quando o modelo pede, as chamadas de ferramentas (tool_calls).
  async completar(mensagens, opcoes) {
    try {
      return await this.chamar(mensagens, opcoes);
    } catch (erro) {
      // Se a Groq pediu só alguns segundos de espera, espera e tenta de novo uma vez.
      if (erro.esperaMs && erro.esperaMs <= 9000) {
        await new Promise((resolver) => setTimeout(resolver, erro.esperaMs));
        return this.chamar(mensagens, opcoes);
      }
      // Falha passageira de rede/servidor da Groq: uma segunda tentativa resolve a maioria (chave inválida não adianta repetir).
      if (!erro.chaveInvalida && !erro.esperaMs) {
        await new Promise((resolver) => setTimeout(resolver, 800));
        return this.chamar(mensagens, opcoes);
      }
      throw erro;
    }
  }

  async chamar(mensagens, opcoes) {
    if (!this.configurada()) {
      throw new Error('IA desligada: defina GROQ_API_KEY no server/.env para usar este recurso.');
    }
    const config = opcoes || {};
    let resposta;
    try {
      resposta = await fetch(this.urlGroq, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + process.env.GROQ_API_KEY
        },
        body: JSON.stringify({
          model: this.modelo,
          messages: mensagens,
          temperature: config.temperatura === undefined ? 0.2 : config.temperatura,
          max_tokens: config.maxTokens || 1500,
          // Os modelos gpt-oss "pensam" antes de responder e isso gasta tokens; no esforço baixo respondem bem e gastam bem menos.
          ...(String(this.modelo).startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
          ...(config.ferramentas && config.ferramentas.length
            ? { tools: config.ferramentas, tool_choice: 'auto' }
            : {})
        }),
        // Cancela a chamada se passar de 10 segundos para o sistema não ficar travado esperando resposta externa.
        signal: AbortSignal.timeout(10000)
      });
    } catch (erro) {
      throw new Error(
        erro && (erro.name === 'TimeoutError' || erro.name === 'AbortError')
          ? 'Não foi possível falar com a Groq (falha de rede — tempo esgotado).'
          : 'Não foi possível falar com a Groq (falha de rede).'
      );
    }

    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      const erro = new Error(
        'A Groq recusou o pedido: ' + ((dados.error && dados.error.message) || resposta.status)
      );
      // 401 = a chave do .env está errada ou foi apagada lá na Groq; o controlador avisa isso na tela.
      erro.chaveInvalida = resposta.status === 401;
      // 429 = limite de uso por minuto da Groq; guarda quanto tempo ela pediu para esperar ("try again in 5.9s").
      if (resposta.status === 429) {
        const espera = /try again in ([\d.]+)(ms|s)/i.exec((dados.error && dados.error.message) || '');
        erro.esperaMs = espera
          ? Math.ceil(Number(espera[1]) * (espera[2].toLowerCase() === 'ms' ? 1 : 1000)) + 300
          : 6000;
      }
      throw erro;
    }

    return (dados.choices && dados.choices[0] && dados.choices[0].message) || { content: '' };
  }

  // Tenta deixar o alerta mais curto e legível antes de mandar no Telegram; se falhar, manda o texto original.
  async redigirAlerta(texto) {
    if (!this.configurada()) return texto;
    try {
      const textoMelhorado = await this.perguntar(
        [
          {
            role: 'system',
            content:
              'Reescreva o alerta abaixo em português do Brasil, em no máximo 2 frases curtas, direto ao ponto, sem inventar dados e sem emojis. Mantenha placas, números e datas exatamente como estão.'
          },
          {
            role: 'user',
            content: texto
          }
        ],
        {
          maxTokens: 600,
          temperatura: 0.1
        }
      );
      return textoMelhorado || texto;
    } catch (erro) {
      return texto;
    }
  }
}

module.exports = new InteligenciaArtificial();
