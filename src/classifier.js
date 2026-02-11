/**
 * Classificador de comentários do YouTube
 * Categorias: simple | request | complex
 */

// Palavras que indicam pedido de react
const REQUEST_KEYWORDS = [
    'react', 'reage', 'reaja', 'assiste', 'assista', 'assistam',
    'reagem', 'reacts', 'analisa', 'analise', 'análise',
    'faz um', 'faz react', 'faz video', 'faz vídeo',
    'traz', 'traga', 'bota', 'coloca', 'poe', 'põe',
    'próximo vídeo', 'proximo video', 'sugiro', 'sugestão', 'sugestao',
    'pedia', 'peço', 'pedido', 'por favor react', 'pfv react'
];

// Indicadores de comentário complexo
const COMPLEX_INDICATORS = [
    // Perguntas elaboradas
    'por que', 'porque', 'como você', 'como voce', 'o que acha',
    'qual sua opinião', 'qual sua opiniao', 'você acha', 'voce acha',
    // Críticas
    'não gostei', 'nao gostei', 'discordo', 'errado', 'incorreto',
    'decepcionou', 'decepcionante', 'ruim', 'péssimo', 'pessimo',
    // Assuntos delicados
    'polêmica', 'polemica', 'política', 'politica', 'religião', 'religiao',
    'preconceito', 'racismo', 'machismo', 'cancelar', 'cancelamento'
];

// Padrões de comentários simples (que podemos responder automaticamente)
const SIMPLE_PATTERNS = [
    /^[😀-🙏💀-💯🔥👏❤️🎉🤣😂💪🫡]+$/u, // Só emojis
    /^(kk+|haha+|rs+|ks+)$/i, // Risadas
];

/**
 * Classifica um comentário
 * @returns {{ category: 'simple'|'request'|'complex', requestContent: string|null }}
 */
function classifyComment(text) {
    const normalized = text.toLowerCase().trim();

    // Verifica se é complexo primeiro (prioridade)
    if (isComplex(normalized)) {
        return { category: 'complex', requestContent: null };
    }

    // Verifica se é um pedido
    const requestContent = extractRequest(normalized, text);
    if (requestContent) {
        return { category: 'request', requestContent };
    }

    // Se é curto (< 100 chars) ou padrão simples, é simples
    if (normalized.length < 100 || isSimplePattern(normalized)) {
        return { category: 'simple', requestContent: null };
    }

    // Comentário médio sem indicadores claros -> complexo (segurança)
    if (normalized.length > 200) {
        return { category: 'complex', requestContent: null };
    }

    return { category: 'simple', requestContent: null };
}

function isComplex(text) {
    let score = 0;
    for (const indicator of COMPLEX_INDICATORS) {
        if (text.includes(indicator)) score++;
    }
    // Muitas interrogações
    const questionMarks = (text.match(/\?/g) || []).length;
    if (questionMarks >= 2) score++;
    // Texto longo com interrogação
    if (text.length > 150 && questionMarks >= 1) score++;

    return score >= 2;
}

function extractRequest(normalized, original) {
    for (const keyword of REQUEST_KEYWORDS) {
        if (normalized.includes(keyword)) {
            // Tenta extrair o nome do conteúdo
            const contentName = extractContentName(original);
            return contentName || 'Pedido genérico';
        }
    }
    return null;
}

function extractContentName(text) {
    // Tenta pegar tudo que vem entre aspas
    const quotedMatch = text.match(/[""](.+?)[""]|"(.+?)"/);
    if (quotedMatch) return quotedMatch[1] || quotedMatch[2];

    // Tenta pegar nome após palavras-chave
    const patterns = [
        /(?:react|reage|assiste|analisa|traz|bota)\s+(?:a|o|ao|à|de|do|da)?\s*(.+?)(?:\s*[!.,?]|$)/i,
        /(?:faz\s+(?:um\s+)?(?:react|video|vídeo)\s+(?:de|do|da|sobre))\s+(.+?)(?:\s*[!.,?]|$)/i,
        /(?:sugestão|sugestao|sugiro|pedido)[\s:]+(.+?)(?:\s*[!.,?]|$)/i
    ];

    for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 1) {
            return match[1].trim().substring(0, 100);
        }
    }

    return null;
}

function isSimplePattern(text) {
    for (const pattern of SIMPLE_PATTERNS) {
        if (pattern.test(text)) return true;
    }
    return false;
}

module.exports = { classifyComment };
