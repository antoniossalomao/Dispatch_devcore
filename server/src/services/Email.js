// Envia e-mails (confirmação de cadastro e convites) por SMTP.
// Configuração no .env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM (e SMTP_SECURE=1 para a porta 465).
// Sem SMTP_HOST o servidor não envia nada: quem chama recebe { enviado: false } e usa o link copiável.
const nodemailer = require('nodemailer');

class Email {
  configurado() {
    return Boolean((process.env.SMTP_HOST || '').trim());
  }

  criarTransporte() {
    if (!this.transporte) {
      const porta = Number(process.env.SMTP_PORT) || 587;
      this.transporte = nodemailer.createTransport({
        host: process.env.SMTP_HOST.trim(),
        port: porta,
        secure: process.env.SMTP_SECURE === '1' || porta === 465,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
          : undefined
      });
    }
    return this.transporte;
  }

  escapar(texto) {
    return String(texto).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }

  // Modelo simples e igual para todos os e-mails do sistema.
  montar({ titulo, paragrafos, botao, link }) {
    const corpo = paragrafos.map((p) => '<p style="margin:0 0 14px;line-height:1.5">' + this.escapar(p) + '</p>').join('');
    const html =
      '<div style="font-family:Arial,Helvetica,sans-serif;color:#16191d;max-width:520px;margin:0 auto;padding:24px">' +
      '<h2 style="margin:0 0 18px;font-size:20px">' + this.escapar(titulo) + '</h2>' + corpo +
      '<p style="margin:22px 0"><a href="' + this.escapar(link) + '" style="background:#2f6fde;color:#fff;text-decoration:none;' +
      'padding:12px 20px;border-radius:8px;display:inline-block;font-weight:bold">' + this.escapar(botao) + '</a></p>' +
      '<p style="margin:0 0 6px;font-size:13px;color:#5b6470">Se o botão não funcionar, copie este endereço no navegador:</p>' +
      '<p style="margin:0;font-size:13px;word-break:break-all;color:#5b6470">' + this.escapar(link) + '</p>' +
      '<p style="margin:24px 0 0;font-size:12px;color:#98a1ad">Dispatch · DevCore</p></div>';
    const texto = titulo + '\n\n' + paragrafos.join('\n\n') + '\n\n' + botao + ': ' + link + '\n';
    return { html: html, text: texto };
  }

  // Devolve { enviado: true } ou { enviado: false, motivo } e nunca lança erro: se o e-mail falhar o fluxo continua.
  async enviar({ para, assunto, titulo, paragrafos, botao, link }) {
    if (!this.configurado()) return { enviado: false, motivo: 'smtp-nao-configurado' };
    try {
      const conteudo = this.montar({ titulo, paragrafos, botao, link });
      await this.criarTransporte().sendMail({
        from: process.env.SMTP_FROM || 'Dispatch <no-reply@devcore.local>',
        to: para,
        subject: assunto,
        html: conteudo.html,
        text: conteudo.text
      });
      return { enviado: true };
    } catch (erro) {
      console.error('Falha ao enviar e-mail:', erro.message);
      return { enviado: false, motivo: 'falha-no-envio' };
    }
  }
}

module.exports = new Email();
