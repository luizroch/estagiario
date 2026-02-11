const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');
const http = require('http');

const SCOPES = ['https://www.googleapis.com/auth/youtube.force-ssl'];
const TOKEN_PATH = path.join(__dirname, '..', 'data', 'tokens.json');
const CLIENT_SECRET_PATH = path.join(__dirname, '..', 'client_secret.json');

let oauth2Client = null;

async function authenticate() {
    if (!fs.existsSync(CLIENT_SECRET_PATH)) {
        console.error('❌ Arquivo client_secret.json não encontrado!');
        console.error('   Baixe em: https://console.cloud.google.com/apis/credentials');
        console.error(`   Salve em: ${CLIENT_SECRET_PATH}`);
        process.exit(1);
    }

    const content = fs.readFileSync(CLIENT_SECRET_PATH, 'utf-8');
    const credentials = JSON.parse(content);

    const { client_id, client_secret } = credentials.installed || credentials.web;

    oauth2Client = new google.auth.OAuth2(
        client_id,
        client_secret,
        'http://localhost:3001/oauth2callback'
    );

    // Tenta carregar token salvo
    if (fs.existsSync(TOKEN_PATH)) {
        const token = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf-8'));
        oauth2Client.setCredentials(token);

        // Verifica se o token expirou
        if (token.expiry_date && token.expiry_date < Date.now()) {
            console.log('🔄 Token expirado, renovando...');
            try {
                const { credentials: newToken } = await oauth2Client.refreshAccessToken();
                oauth2Client.setCredentials(newToken);
                saveToken(newToken);
                console.log('✅ Token renovado com sucesso');
            } catch (err) {
                console.log('⚠️ Não foi possível renovar. Reautenticando...');
                await getNewToken();
            }
        } else {
            console.log('✅ Autenticado com token salvo');
        }
    } else {
        await getNewToken();
    }

    return oauth2Client;
}

function getNewToken() {
    return new Promise((resolve, reject) => {
        const authUrl = oauth2Client.generateAuthUrl({
            access_type: 'offline',
            scope: SCOPES,
            prompt: 'consent'
        });

        console.log('\n🔐 Autorize o app acessando esta URL:\n');
        console.log(authUrl);
        console.log('\n⏳ Aguardando autorização...\n');

        // Abre URL no navegador
        import('open').then(openModule => {
            openModule.default(authUrl).catch(() => { });
        }).catch(() => { });

        // Servidor temporário para receber o callback
        const server = http.createServer(async (req, res) => {
            if (req.url.startsWith('/oauth2callback')) {
                const url = new URL(req.url, 'http://localhost:3001');
                const code = url.searchParams.get('code');

                if (code) {
                    try {
                        const { tokens } = await oauth2Client.getToken(code);
                        oauth2Client.setCredentials(tokens);
                        saveToken(tokens);
                        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                        res.end('<h1>✅ Autorizado! Pode fechar esta aba.</h1><script>window.close()</script>');
                        console.log('✅ Autenticado com sucesso!');
                        server.close();
                        resolve(oauth2Client);
                    } catch (err) {
                        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
                        res.end('<h1>❌ Erro na autorização</h1>');
                        server.close();
                        reject(err);
                    }
                }
            }
        });

        server.listen(3001, () => {
            console.log('📡 Servidor OAuth escutando em http://localhost:3001');
        });
    });
}

function saveToken(token) {
    const dir = path.dirname(TOKEN_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(token, null, 2));
}

function getAuthClient() {
    return oauth2Client;
}

module.exports = { authenticate, getAuthClient };
