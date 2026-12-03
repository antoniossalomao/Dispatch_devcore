// Webhook do provedor de cobrança (Asaas). Só responde com a cobrança ligada e com o token certo.
const express = require('express');
const crypto = require('crypto');
const cobranca = require('../services/Cobranca');

const router = express.Router();

router.post('/webhook', (req, res) => {
  if (!cobranca.ativa()) return res.status(404).json({ erro: 'Cobrança desativada.' });
  const esperado = process.env.COBRANCA_WEBHOOK_TOKEN || '';
  const recebido = String(req.get('asaas-access-token') || '');
  const a = Buffer.from(esperado);
  const b = Buffer.from(recebido);
  if (!esperado || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ erro: 'Token inválido.' });
  }
  const resultado = cobranca.processarEvento(req.body);
  res.json({ ok: true, resultado: resultado });
});

module.exports = router;
