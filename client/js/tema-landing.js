// Aplica o tema salvo da landing antes de pintar a página (evita piscar)
try { if (localStorage.getItem('dispatch-landing-tema') === 'claro') document.documentElement.dataset.tema = 'claro'; } catch (_) {}
