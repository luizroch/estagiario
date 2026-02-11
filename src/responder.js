/**
 * Gerador de respostas humanizadas - Estagiário Bot
 * Gera respostas variadas para parecer natural
 */

const SIMPLE_RESPONSES = [
    'Valeu demais! 🔥',
    'Tmj! Fico feliz que curtiu 😄',
    'Aaaa obrigado! 💪',
    'Que bom que gostou! 🙌',
    'Valeu pelo apoio! ❤️',
    'Muito obrigado mesmo! 😁',
    'Isso aí! Valeu por assistir 🎬',
    'Boa!! Obrigado pelo comentário 💜',
    'Tamo junto! 🤝',
    'Que bom que tá curtindo o canal! 🔥',
    'Valeuuu!! Muito bom ter vocês aqui 😊',
    'Obrigado pelo carinho! 💙',
    'Show de bola! Valeu! 🎉',
    'Eee! Obrigado! Bora! 🚀',
    'Demais! Valeu por estar aqui 😎',
    'Opa! Muito obrigado! 🙏',
    'Mandou bem! Valeu pelo comment ✌️',
    'Aí sim! Obrigado! 👊',
    'Caramba, obrigado mesmo! 💛',
    'Top! Valeu por comentar 🌟'
];

const REQUEST_RESPONSES = [
    'Eai! Anotei o pedido aqui 📝 vou passar pro chefe! Valeu pela sugestão 🙌',
    'Opa! Já anotei! Vou deixar avisado pra trazer esse conteúdo 📋🔥',
    'Show! Tá na lista de pedidos! Valeu pela sugestão 😄📝',
    'Boa sugestão! Acabei de anotar aqui, vou repassar 👀📝',
    'Eai! Já coloquei na lista! O chefe vai ver com certeza 🙏📋',
    'Uhu! Anotado! Vou fazer de tudo pra trazer esse conteúdo 📝✨',
    'Opa! Tá anotadíssimo! Valeu pela ideia 🔥📋',
    'Boa! Acabei de anotar aqui na listinha! Valeu 😁📝',
    'Show de bola! Já passei pra lista de pedidos! 📋🎬',
    'Ei! Sua sugestão já tá anotada! Obrigado pela ideia 💜📝'
];

const SIGNATURES = [
    '— Estagiário 🎬',
    '— O Estagiário ✌️',
    '— Estagiário do canal 📋',
    '— Seu estagiário favorito 😄',
    '— Estagiário aqui! 🙋',
    '— O estag 🎬',
    '— Estagiário 🙌'
];

let lastSimpleIndex = -1;
let lastRequestIndex = -1;
let lastSignatureIndex = -1;

function pickRandom(arr, lastIndex) {
    let index;
    do {
        index = Math.floor(Math.random() * arr.length);
    } while (index === lastIndex && arr.length > 1);
    return { value: arr[index], index };
}

function generateSimpleResponse() {
    const resp = pickRandom(SIMPLE_RESPONSES, lastSimpleIndex);
    lastSimpleIndex = resp.index;

    const sig = pickRandom(SIGNATURES, lastSignatureIndex);
    lastSignatureIndex = sig.index;

    return `${resp.value}\n\n${sig.value}`;
}

function generateRequestResponse(contentName) {
    const resp = pickRandom(REQUEST_RESPONSES, lastRequestIndex);
    lastRequestIndex = resp.index;

    const sig = pickRandom(SIGNATURES, lastSignatureIndex);
    lastSignatureIndex = sig.index;

    let text = resp.value;

    // Se temos o nome do conteúdo, personaliza
    if (contentName && contentName !== 'Pedido genérico') {
        const personalizations = [
            `\n"${contentName}" — anotado! ✅`,
            `\nSobre "${contentName}", já tá na lista! ✅`,
            `\n${contentName} tá na lista! ✅`
        ];
        const pers = pickRandom(personalizations, -1);
        text += pers.value;
    }

    return `${text}\n\n${sig.value}`;
}

function generateResponse(category, contentName) {
    switch (category) {
        case 'simple':
            return generateSimpleResponse();
        case 'request':
            return generateRequestResponse(contentName);
        default:
            return null; // Complexos não têm resposta automática
    }
}

module.exports = { generateResponse, generateSimpleResponse, generateRequestResponse };
