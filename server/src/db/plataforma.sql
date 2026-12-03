-- Banco da PLATAFORMA (da DevCore): o que vale para todas as empresas juntas.
-- Os dados de cada empresa (colaboradores, alojamentos, frota...) ficam no banco próprio dela, em data/empresas/<id>/.

-- as empresas clientes
CREATE TABLE IF NOT EXISTS empresa (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    razao_social  TEXT NOT NULL,
    cnpj          TEXT,
    segmento      TEXT NOT NULL DEFAULT 'construtora', -- por enquanto só rótulo; no futuro muda os termos das telas
    email         TEXT,
    telefone      TEXT,
    caminho_banco TEXT NOT NULL, -- arquivo SQLite da empresa
    ativa         INTEGER NOT NULL DEFAULT 1,
    criada_em     TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_empresa_cnpj ON empresa (cnpj) WHERE cnpj IS NOT NULL;

-- e-mails que a DevCore liberou para criar uma empresa nova (o cadastro é aberto, mas só com e-mail liberado)
CREATE TABLE IF NOT EXISTS email_liberado (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT NOT NULL UNIQUE COLLATE NOCASE,
    observacao  TEXT,
    criado_por  TEXT,
    criado_em   TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    usado_em    TEXT,
    empresa_id  INTEGER REFERENCES empresa(id)
);

-- de qual empresa é cada login (e-mail ou login antigo). Assim o login sabe em qual banco conferir a senha
CREATE TABLE IF NOT EXISTS indice_usuario (
    identificador TEXT PRIMARY KEY, -- em minúsculas
    empresa_id    INTEGER NOT NULL REFERENCES empresa(id),
    usuario_id    INTEGER NOT NULL
);

-- links de uso único: confirmar o e-mail do cadastro da empresa e convidar usuários.
-- só o hash do token fica salvo; o token verdadeiro vai apenas no link
CREATE TABLE IF NOT EXISTS convite (
    token_hash  TEXT PRIMARY KEY,
    tipo        TEXT NOT NULL CHECK (tipo IN ('confirmar_empresa', 'usuario')),
    empresa_id  INTEGER REFERENCES empresa(id),
    email       TEXT NOT NULL,
    nome        TEXT,
    perfil      TEXT CHECK (perfil IN ('admin', 'operador')),
    dados_json  TEXT, -- cadastro da empresa que espera a confirmação do e-mail
    expira_em   INTEGER NOT NULL,
    usado_em    INTEGER,
    criado_em   TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX IF NOT EXISTS idx_convite_empresa ON convite (empresa_id, email);

-- a equipe da DevCore (perfil "dev"): não pertence a nenhuma empresa
CREATE TABLE IF NOT EXISTS usuario_dev (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nome        TEXT NOT NULL,
    login       TEXT NOT NULL UNIQUE COLLATE NOCASE,
    senha_hash  TEXT NOT NULL,
    ativo       INTEGER NOT NULL DEFAULT 1
);

-- logins ativos (assim quem está logado não cai se o servidor reiniciar)
CREATE TABLE IF NOT EXISTS sessao (
    sid         TEXT PRIMARY KEY,
    empresa_id  INTEGER,
    usuario_id  INTEGER,
    dados       TEXT NOT NULL,
    expira_em   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessao_usuario ON sessao (empresa_id, usuario_id);
CREATE INDEX IF NOT EXISTS idx_sessao_expira ON sessao (expira_em);


-- planos que a DevCore vende. Os limites só valem com a cobrança ligada (COBRANCA_ATIVA=true). NULL = sem limite
CREATE TABLE IF NOT EXISTS plano (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    nome                TEXT NOT NULL UNIQUE,
    preco_centavos      INTEGER NOT NULL DEFAULT 0, -- por mês
    limite_usuarios     INTEGER,
    limite_colaboradores INTEGER,
    limite_veiculos     INTEGER,
    limite_alojamentos  INTEGER,
    ia                  INTEGER NOT NULL DEFAULT 1, -- assistente de IA liberado
    telegram            INTEGER NOT NULL DEFAULT 1,
    ativo               INTEGER NOT NULL DEFAULT 1
);

-- cada pagamento recebido ou cobrado (alimentado pelo webhook do provedor de cobrança)
CREATE TABLE IF NOT EXISTS pagamento (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa_id   INTEGER NOT NULL REFERENCES empresa(id),
    externo_id   TEXT UNIQUE, -- id do pagamento no provedor
    evento       TEXT NOT NULL,
    valor_centavos INTEGER,
    recebido_em  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
