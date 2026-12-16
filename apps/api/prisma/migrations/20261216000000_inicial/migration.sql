-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "papel_sistema" AS ENUM ('USUARIO', 'ADMIN');

-- CreateEnum
CREATE TYPE "status_usuario" AS ENUM ('ATIVO', 'BLOQUEADO');

-- CreateEnum
CREATE TYPE "plano" AS ENUM ('FREE', 'NORTE_PLUS');

-- CreateEnum
CREATE TYPE "papel_espaco" AS ENUM ('TITULAR', 'SEGUNDO_TITULAR');

-- CreateEnum
CREATE TYPE "status_convite" AS ENUM ('PENDENTE', 'ACEITO', 'EXPIRADO');

-- CreateEnum
CREATE TYPE "tipo_instituicao" AS ENUM ('BANCO', 'CARTEIRA', 'CORRETORA');

-- CreateEnum
CREATE TYPE "status_conexao" AS ENUM ('ATIVA', 'REVOGADA', 'EXPIRADA');

-- CreateEnum
CREATE TYPE "tipo_conta" AS ENUM ('CORRENTE', 'POUPANCA', 'CARTAO', 'INVESTIMENTO');

-- CreateEnum
CREATE TYPE "tipo_transacao" AS ENUM ('ENTRADA', 'SAIDA');

-- CreateEnum
CREATE TYPE "status_fatura" AS ENUM ('ABERTA', 'FECHADA', 'PAGA');

-- CreateEnum
CREATE TYPE "tipo_alerta" AS ENUM ('FATURA', 'ENVELOPE', 'VENCIMENTO');

-- CreateTable
CREATE TABLE "usuario" (
    "id" UUID NOT NULL,
    "nome" VARCHAR NOT NULL,
    "email" VARCHAR NOT NULL,
    "senha_hash" VARCHAR NOT NULL,
    "papel_sistema" "papel_sistema" NOT NULL DEFAULT 'USUARIO',
    "status" "status_usuario" NOT NULL DEFAULT 'ATIVO',
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "espaco" (
    "id" UUID NOT NULL,
    "nome" VARCHAR NOT NULL,
    "plano" "plano" NOT NULL DEFAULT 'FREE',
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "espaco_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membro_espaco" (
    "espaco_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "papel" "papel_espaco" NOT NULL,

    CONSTRAINT "membro_espaco_pkey" PRIMARY KEY ("espaco_id","usuario_id")
);

-- CreateTable
CREATE TABLE "convite" (
    "id" UUID NOT NULL,
    "espaco_id" UUID NOT NULL,
    "email" VARCHAR NOT NULL,
    "token" VARCHAR NOT NULL,
    "status" "status_convite" NOT NULL DEFAULT 'PENDENTE',
    "expira_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "convite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instituicao" (
    "id" UUID NOT NULL,
    "nome" VARCHAR NOT NULL,
    "tipo" "tipo_instituicao" NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "instituicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conexao" (
    "id" UUID NOT NULL,
    "espaco_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "instituicao_id" UUID NOT NULL,
    "escopos" VARCHAR NOT NULL,
    "status" "status_conexao" NOT NULL DEFAULT 'ATIVA',
    "consentido_em" TIMESTAMP(3) NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "ultima_sinc_em" TIMESTAMP(3),

    CONSTRAINT "conexao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conta" (
    "id" UUID NOT NULL,
    "conexao_id" UUID NOT NULL,
    "tipo" "tipo_conta" NOT NULL,
    "apelido" VARCHAR NOT NULL,
    "saldo" DECIMAL(14,2) NOT NULL,
    "limite" DECIMAL(14,2),
    "dia_fechamento" INTEGER,
    "dia_vencimento" INTEGER,

    CONSTRAINT "conta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fatura" (
    "id" UUID NOT NULL,
    "conta_id" UUID NOT NULL,
    "fechamento" DATE NOT NULL,
    "vencimento" DATE NOT NULL,
    "valor_parcial" DECIMAL(14,2) NOT NULL,
    "status" "status_fatura" NOT NULL DEFAULT 'ABERTA',

    CONSTRAINT "fatura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categoria" (
    "id" UUID NOT NULL,
    "nome" VARCHAR NOT NULL,

    CONSTRAINT "categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transacao" (
    "id" UUID NOT NULL,
    "conta_id" UUID NOT NULL,
    "categoria_id" UUID,
    "fatura_id" UUID,
    "data" DATE NOT NULL,
    "descricao" VARCHAR NOT NULL,
    "valor" DECIMAL(14,2) NOT NULL,
    "tipo" "tipo_transacao" NOT NULL,
    "parcela_atual" INTEGER,
    "parcelas_total" INTEGER,
    "categoria_manual" BOOLEAN NOT NULL DEFAULT false,
    "compra_id" UUID,
    "id_externo" VARCHAR NOT NULL,

    CONSTRAINT "transacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regra_categorizacao" (
    "id" UUID NOT NULL,
    "categoria_id" UUID NOT NULL,
    "padrao_descricao" VARCHAR NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "regra_categorizacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recorrencia" (
    "id" UUID NOT NULL,
    "espaco_id" UUID NOT NULL,
    "conta_id" UUID NOT NULL,
    "descricao" VARCHAR NOT NULL,
    "valor_estimado" DECIMAL(14,2) NOT NULL,
    "dia_previsto" INTEGER NOT NULL,

    CONSTRAINT "recorrencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "envelope" (
    "id" UUID NOT NULL,
    "espaco_id" UUID NOT NULL,
    "categoria_id" UUID NOT NULL,
    "mes" CHAR(7) NOT NULL,
    "limite" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "envelope_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerta" (
    "id" UUID NOT NULL,
    "espaco_id" UUID NOT NULL,
    "tipo" "tipo_alerta" NOT NULL,
    "chave" VARCHAR NOT NULL,
    "mensagem" VARCHAR NOT NULL,
    "lido" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alerta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registro_auditoria" (
    "id" UUID NOT NULL,
    "usuario_id" UUID,
    "espaco_id" UUID,
    "acao" VARCHAR NOT NULL,
    "detalhe" VARCHAR,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registro_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "membro_espaco_usuario_id_key" ON "membro_espaco"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "convite_token_key" ON "convite"("token");

-- CreateIndex
CREATE UNIQUE INDEX "categoria_nome_key" ON "categoria"("nome");

-- CreateIndex
CREATE INDEX "transacao_conta_id_data_idx" ON "transacao"("conta_id", "data");

-- CreateIndex
CREATE UNIQUE INDEX "transacao_conta_id_id_externo_key" ON "transacao"("conta_id", "id_externo");

-- CreateIndex
CREATE UNIQUE INDEX "envelope_espaco_id_categoria_id_mes_key" ON "envelope"("espaco_id", "categoria_id", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "alerta_espaco_id_chave_key" ON "alerta"("espaco_id", "chave");

-- AddForeignKey
ALTER TABLE "membro_espaco" ADD CONSTRAINT "membro_espaco_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_espaco" ADD CONSTRAINT "membro_espaco_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convite" ADD CONSTRAINT "convite_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conexao" ADD CONSTRAINT "conexao_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conexao" ADD CONSTRAINT "conexao_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conexao" ADD CONSTRAINT "conexao_instituicao_id_fkey" FOREIGN KEY ("instituicao_id") REFERENCES "instituicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conta" ADD CONSTRAINT "conta_conexao_id_fkey" FOREIGN KEY ("conexao_id") REFERENCES "conexao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fatura" ADD CONSTRAINT "fatura_conta_id_fkey" FOREIGN KEY ("conta_id") REFERENCES "conta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transacao" ADD CONSTRAINT "transacao_conta_id_fkey" FOREIGN KEY ("conta_id") REFERENCES "conta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transacao" ADD CONSTRAINT "transacao_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transacao" ADD CONSTRAINT "transacao_fatura_id_fkey" FOREIGN KEY ("fatura_id") REFERENCES "fatura"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regra_categorizacao" ADD CONSTRAINT "regra_categorizacao_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recorrencia" ADD CONSTRAINT "recorrencia_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recorrencia" ADD CONSTRAINT "recorrencia_conta_id_fkey" FOREIGN KEY ("conta_id") REFERENCES "conta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "envelope" ADD CONSTRAINT "envelope_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "envelope" ADD CONSTRAINT "envelope_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerta" ADD CONSTRAINT "alerta_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_auditoria" ADD CONSTRAINT "registro_auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_auditoria" ADD CONSTRAINT "registro_auditoria_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
