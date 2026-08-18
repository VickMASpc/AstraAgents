# AstraAgents 🚀 (Guia em Português)

O **AstraAgents** é um bot para WhatsApp focado em múltiplos agentes e personas de IA personalizadas, conversas isoladas por persona, memória inteligente com privacidade, pesquisas na web e análise estática de repositórios e códigos.

Ele roda localmente usando **Node.js**, **SQLite**, **Baileys** (conexão com WhatsApp) e a **Google AI API** (Gemini / Gemma).

---

## 📌 Principais Funcionalidades

- **Personas Ilimitadas:** Crie personas com instruções, tom de voz e comportamentos próprios.
- **Criação Manual ou via IA:** Defina os parâmetros manualmente ou peça para a IA criar o rascunho de uma persona para você.
- **Múltiplos Chats por Persona:** Crie diferentes conversas e tópicos com cada agente.
- **Memória & Privacidade:** Gerenciamento seguro de memória com hashes anônimos, sem expor números ou dados sensíveis.
- **Pesquisa na Web:** Pesquisas normais e aprofundadas (*Deep Research*) com fontes salvas.
- **Análise Estática de Código:** Analisa repositórios públicos do GitHub ou trechos de código colados (sem executar código não confiável).
- **Banco Local Leve:** Armazenamento em SQLite simples e rápido.

---

## ⚙️ Pré-requisitos

1. **Node.js** (versão 20 ou superior) e **npm** (versão 10 ou superior)
2. **Chave de API do Google AI** ([Google AI Studio](https://aistudio.google.com/))
3. **Conta no WhatsApp** para autenticação (via QR Code ou Código de Pareamento)

---

## ⚡ Início Rápido (Passo a Passo)

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente
Copie o arquivo de exemplo para `.env`:
- **No Windows (PowerShell / CMD):**
  ```bash
  copy .env.example .env
  ```
- **No Linux / macOS:**
  ```bash
  cp .env.example .env
  ```

Abra o arquivo `.env` e insira sua chave da Google AI em `GOOGLE_AI_API_KEY`.

### 3. Criar as tabelas do banco de dados
```bash
npm run db:migrate
```

### 4. Iniciar o bot
```bash
npm run dev
```

---

## 📲 Conectando ao WhatsApp

### Opção 1: Login por QR Code (Padrão)
1. No seu arquivo `.env`, certifique-se de que está configurado:
   ```env
   WHATSAPP_PRINT_QR=true
   ```
2. Execute `npm run dev`.
3. Abra o WhatsApp no celular > **Aparelhos conectados** > **Conectar um aparelho** e escaneie o QR Code no terminal.

### Opção 2: Login por Código de Pareamento
1. No arquivo `.env`, configure seu número de telefone completo (com código do país e DDD):
   ```env
   WHATSAPP_PAIRING_NUMBER=5511999999999
   ```
2. Execute `npm run dev`.
3. No WhatsApp: **Aparelhos conectados** > **Conectar com número de telefone** e digite o código exibido no terminal.

---

## 🤖 Primeiros Comandos

Envie os comandos diretamente pelo WhatsApp para o número conectado (ou em grupos onde o bot estiver):

### 1. Criar sua primeira persona

- **Manualmente:**
  ```text
  !persona create name="Analista de Pesquisa" description="Encontra dados e resume informações." instruction="Seja direto, cuidadoso com afirmações e sempre mencione as fontes." tone="direto"
  ```

- **Com ajuda da IA:**
  ```text
  !persona create ai um especialista sênior em arquitetura TypeScript que revisa código e planeja refatorações
  ```
  *(O bot responderá com um rascunho e um token. Para aprovar, envie: `!confirm <token>`)*

---

### 2. Conversar com a Persona

- **Conversar diretamente:**
  ```text
  !talk analista-de-pesquisa Explique como funciona a arquitetura do projeto
  ```

- **Ou criar uma conversa com tópico dedicado:**
  ```text
  !chat new analista-de-pesquisa Revisao de Codigo
  !reply Vamos começar analisando as rotas da API
  ```

---

## 🐳 Executando com Docker

Se preferir rodar via Docker:

1. Validar a configuração do Compose:
   ```bash
   docker compose config
   ```
2. Construir e iniciar os containers:
   ```bash
   docker compose up --build
   ```

---

## 🛡️ Segurança e Privacidade

- **Anonimização:** Números de telefone e identificadores (JIDs) são criptografados com hash antes de serem salvos no banco.
- **Logs Seguros:** Chaves de API, segredos e dados sensíveis são ocultados dos logs do sistema.
- **Execução Segura:** Análise de repositórios do GitHub e códigos é estritamente estática (nenhum código externo é executado no seu servidor).

---

## 📚 Mais Documentação (em inglês)

- [Comandos Detalhados](./docs/commands.md)
- [Opções de Configuração](./docs/configuration.md)
- [Privacidade e Memória](./docs/privacy-memory.md)
- [Modelos Google AI](./docs/google-ai-models.md)
- [Backup e Restauração](./docs/backup-restore.md)
- [Guia de Deploy](./docs/deployment.md)
