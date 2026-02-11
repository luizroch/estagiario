# 🤖 Estagiário Bot - YouTube Comment Responder

Bot que responde automaticamente os comentários do YouTube de forma humanizada, atuando como "estagiário" do canal.

## Funcionalidades

- ✅ Resposta automática para comentários simples (elogios, emojis)
- 📝 Identifica e anota pedidos de react (anime/série/filme)
- ⏳ Envia comentários complexos para aprovação manual
- 🎯 Dashboard web local para gerenciar respostas
- ⏰ Delay de 5-15s entre respostas (parecer humano)
- 💾 Armazenamento 100% local (SQLite)

## Setup

### 1. Google Cloud

1. Acesse [console.cloud.google.com](https://console.cloud.google.com/)
2. Crie um projeto → Ative **YouTube Data API v3**
3. Crie credenciais **OAuth 2.0** (tipo Desktop)
4. Baixe o JSON e salve como `client_secret.json` na raiz do projeto

### 2. Configurar

```bash
cp .env.example .env
# Edite o .env com seu CHANNEL_ID
```

### 3. Instalar e Rodar

```bash
npm install
npm start
```

Na primeira execução, abrirá o navegador para autorização OAuth.

### 4. Dashboard

Acesse: **http://localhost:3000**

## Classificação de Comentários

| Tipo | Exemplo | Ação |
|------|---------|------|
| Simples | "Ótimo vídeo! 🔥" | Resposta automática |
| Pedido | "React One Piece ep 1100" | Anota + responde |
| Complexo | Perguntas detalhadas, críticas | Aguarda aprovação |
