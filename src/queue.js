/**
 * Fila de respostas com delay entre envios
 * Delay aleatório entre 5-15 segundos para parecer humano
 */

const { replyToComment } = require('./youtube');
const { updateResponseStatus, updateCommentStatus, saveDatabase } = require('./database');

const MIN_DELAY = 5000;   // 5 segundos
const MAX_DELAY = 15000;  // 15 segundos

let queue = [];
let processing = false;

function getRandomDelay() {
    return Math.floor(Math.random() * (MAX_DELAY - MIN_DELAY + 1)) + MIN_DELAY;
}

/**
 * Adiciona uma resposta à fila
 */
function enqueue(responseId, commentId, text) {
    queue.push({ responseId, commentId, text });
    console.log(`📋 Fila: +1 resposta (total: ${queue.length})`);

    if (!processing) {
        processQueue();
    }
}

/**
 * Processa a fila com delay entre respostas
 */
async function processQueue() {
    if (processing || queue.length === 0) return;
    processing = true;

    while (queue.length > 0) {
        const item = queue.shift();
        const delay = getRandomDelay();

        console.log(`⏳ Enviando resposta em ${(delay / 1000).toFixed(1)}s...`);
        await new Promise(resolve => setTimeout(resolve, delay));

        try {
            await replyToComment(item.commentId, item.text);

            // Atualiza status no banco
            updateResponseStatus(item.responseId, 'sent');
            updateCommentStatus(item.commentId, 'responded', item.text);

            console.log(`✅ Resposta enviada para comentário ${item.commentId.substring(0, 15)}...`);
        } catch (err) {
            console.error(`❌ Erro ao enviar resposta: ${err.message}`);
            updateResponseStatus(item.responseId, 'error');
        }
    }

    processing = false;
}

function getQueueSize() {
    return queue.length;
}

function isProcessing() {
    return processing;
}

module.exports = { enqueue, getQueueSize, isProcessing, processQueue };
