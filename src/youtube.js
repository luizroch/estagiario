const { google } = require('googleapis');
const { getAuthClient } = require('./auth');

const API_KEY = process.env.YOUTUBE_API_KEY;

// Leitura: usa API key (mais econômico). Escrita: usa OAuth2.
function getYouTubeRead() {
    if (API_KEY) {
        return google.youtube({ version: 'v3', auth: API_KEY });
    }
    return google.youtube({ version: 'v3', auth: getAuthClient() });
}

function getYouTubeWrite() {
    return google.youtube({ version: 'v3', auth: getAuthClient() });
}

/**
 * Busca comentários de um vídeo específico
 */
async function getVideoComments(videoId, maxResults = 100) {
    const youtube = getYouTubeRead();
    const comments = [];
    let pageToken = null;

    try {
        do {
            const response = await youtube.commentThreads.list({
                part: 'snippet',
                videoId: videoId,
                maxResults: Math.min(maxResults - comments.length, 100),
                order: 'time',
                pageToken: pageToken
            });

            for (const item of response.data.items || []) {
                const snippet = item.snippet.topLevelComment.snippet;
                comments.push({
                    id: item.snippet.topLevelComment.id,
                    videoId: videoId,
                    author: snippet.authorDisplayName,
                    authorChannel: snippet.authorChannelUrl || '',
                    text: snippet.textDisplay,
                    likes: snippet.likeCount || 0,
                    publishedAt: snippet.publishedAt
                });
            }

            pageToken = response.data.nextPageToken;
        } while (pageToken && comments.length < maxResults);

        return comments;
    } catch (err) {
        console.error(`❌ Erro ao buscar comentários do vídeo ${videoId}:`, err.message);
        return [];
    }
}

/**
 * Busca os vídeos mais recentes do canal
 */
async function getRecentVideos(channelId, maxResults = 10) {
    const youtube = getYouTubeRead();

    try {
        const response = await youtube.search.list({
            part: 'snippet',
            channelId: channelId,
            maxResults: maxResults,
            order: 'date',
            type: 'video'
        });

        return (response.data.items || []).map(item => ({
            id: item.id.videoId,
            title: item.snippet.title,
            publishedAt: item.snippet.publishedAt
        }));
    } catch (err) {
        console.error('❌ Erro ao buscar vídeos do canal:', err.message);
        return [];
    }
}

/**
 * Busca comentários de todos os vídeos recentes do canal
 */
async function getChannelComments(channelId, maxVideos = 5, commentsPerVideo = 50) {
    const videos = await getRecentVideos(channelId, maxVideos);
    const allComments = [];

    for (const video of videos) {
        console.log(`📹 Buscando comentários: "${video.title}"`);
        const comments = await getVideoComments(video.id, commentsPerVideo);

        for (const comment of comments) {
            comment.videoTitle = video.title;
        }

        allComments.push(...comments);
        // Pequeno delay entre requisições
        await new Promise(r => setTimeout(r, 500));
    }

    console.log(`📊 Total: ${allComments.length} comentários de ${videos.length} vídeos`);
    return allComments;
}

/**
 * Responde a um comentário
 */
async function replyToComment(parentId, text) {
    const youtube = getYouTubeWrite();

    try {
        const response = await youtube.comments.insert({
            part: 'snippet',
            requestBody: {
                snippet: {
                    parentId: parentId,
                    textOriginal: text
                }
            }
        });

        console.log(`💬 Respondido: "${text.substring(0, 50)}..."`);
        return response.data;
    } catch (err) {
        console.error('❌ Erro ao responder comentário:', err.message);
        throw err;
    }
}

module.exports = {
    getVideoComments,
    getRecentVideos,
    getChannelComments,
    replyToComment
};
