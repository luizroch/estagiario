require('dotenv').config();

const { authenticate } = require('./auth');
const { initDatabase, saveComment, saveRequest, saveResponse, isCommentProcessed } = require('./database');
const { getChannelComments } = require('./youtube');
const { classifyComment } = require('./classifier');
const { generateResponse } = require('./responder');
const { enqueue } = require('./queue');
const { startServer } = require('../web/server');

const CHANNEL_ID = process.env.CHANNEL_ID;
const POLL_INTERVAL = (parseInt(process.env.POLL_INTERVAL) || 2) * 60 * 1000;

async function processNewComments() {
    if (!CHANNEL_ID) {
        console.error('❌ CHANNEL_ID não definido no .env');
        return;
    }

    console.log('\n🔍 Buscando novos comentários...');
    const comments = await getChannelComments(CHANNEL_ID);

    let newCount = 0;
    let autoCount = 0;
    let pendingCount = 0;
    let requestCount = 0;

    for (const comment of comments) {
        // Pula comentários já processados
        if (isCommentProcessed(comment.id)) continue;

        newCount++;

        // Classifica o comentário
        const { category, requestContent } = classifyComment(comment.text);
        comment.category = category;

        // Salva no banco
        saveComment(comment);

        // Salva pedido se houver
        if (category === 'request' && requestContent) {
            saveRequest(comment.id, requestContent, detectContentType(requestContent));
            requestCount++;
        }

        // Gera resposta
        const responseText = generateResponse(category, requestContent);

        if (responseText && (category === 'simple' || category === 'request')) {
            // Respostas simples e pedidos: resposta automática na fila
            saveResponse(comment.id, responseText, 'approved');
            // Pega o ID da resposta salva
            const db = require('./database').getDb();
            const result = db.exec(`SELECT last_insert_rowid() as id`);
            const responseId = result[0].values[0][0];
            enqueue(responseId, comment.id, responseText);
            autoCount++;
        } else {
            // Complexos: aguarda aprovação
            saveResponse(comment.id, '⏳ Aguardando resposta manual', 'pending');
            pendingCount++;
        }
    }

    if (newCount > 0) {
        console.log(`\n📊 Resumo:`);
        console.log(`   Novos: ${newCount}`);
        console.log(`   Auto-respondidos: ${autoCount}`);
        console.log(`   Pendentes aprovação: ${pendingCount}`);
        console.log(`   Pedidos de react: ${requestCount}`);
    } else {
        console.log('✅ Nenhum comentário novo');
    }
}

function detectContentType(name) {
    const lower = name.toLowerCase();
    const animeKeywords = ['anime', 'ep', 'episódio', 'episodio', 'temporada', 'season', 'mangá', 'manga', 'one piece', 'naruto', 'dragon ball', 'jujutsu', 'demon slayer', 'attack on titan', 'shingeki'];
    const seriesKeywords = ['série', 'serie', 'season', 'netflix', 'hbo', 'disney', 'temporada'];
    const movieKeywords = ['filme', 'movie', 'trailer'];
    const musicKeywords = ['música', 'musica', 'clip', 'clipe', 'mv', 'album'];

    if (animeKeywords.some(k => lower.includes(k))) return 'anime';
    if (seriesKeywords.some(k => lower.includes(k))) return 'série';
    if (movieKeywords.some(k => lower.includes(k))) return 'filme';
    if (musicKeywords.some(k => lower.includes(k))) return 'música';
    return 'desconhecido';
}

async function main() {
    console.log('🤖 Estagiário Bot - YouTube Comment Responder');
    console.log('='.repeat(50));

    // Inicializa banco de dados
    await initDatabase();

    // Autentica com YouTube
    await authenticate();

    // Inicia dashboard web
    const port = parseInt(process.env.PORT) || 3000;
    startServer(port);

    // Primeira busca
    await processNewComments();

    // Polling periódico
    console.log(`\n⏰ Próxima busca em ${POLL_INTERVAL / 60000} minutos`);
    setInterval(async () => {
        await processNewComments();
        console.log(`⏰ Próxima busca em ${POLL_INTERVAL / 60000} minutos`);
    }, POLL_INTERVAL);
}

main().catch(err => {
    console.error('💥 Erro fatal:', err);
    process.exit(1);
});
