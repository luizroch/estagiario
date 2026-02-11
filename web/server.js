const express = require('express');
const path = require('path');
const {
    getPendingResponses, getApprovedResponses, updateResponseStatus,
    updateCommentStatus, getAllRequests, getStats, getAllComments
} = require('../src/database');
const { enqueue } = require('../src/queue');

function startServer(port = 3000) {
    const app = express();

    app.use(express.json());
    app.use(express.static(path.join(__dirname, 'public')));

    // --- API Routes ---

    // Estatísticas
    app.get('/api/stats', (req, res) => {
        try {
            res.json(getStats());
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // Comentários pendentes de aprovação
    app.get('/api/pending', (req, res) => {
        try {
            res.json(getPendingResponses());
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // Todos os comentários
    app.get('/api/comments', (req, res) => {
        try {
            const limit = parseInt(req.query.limit) || 100;
            res.json(getAllComments(limit));
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // Pedidos de react
    app.get('/api/requests', (req, res) => {
        try {
            res.json(getAllRequests());
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // Aprovar resposta
    app.post('/api/approve/:id', (req, res) => {
        try {
            const { id } = req.params;
            const { text } = req.body;

            // Se veio texto editado, usa ele
            const pending = getPendingResponses();
            const response = pending.find(r => r.id === parseInt(id));

            if (!response) {
                return res.status(404).json({ error: 'Resposta não encontrada' });
            }

            const finalText = text || response.text;
            updateResponseStatus(parseInt(id), 'approved', finalText);

            // Coloca na fila de envio
            enqueue(parseInt(id), response.comment_id, finalText);

            res.json({ success: true, message: 'Resposta aprovada e adicionada à fila' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // Rejeitar resposta
    app.post('/api/reject/:id', (req, res) => {
        try {
            const { id } = req.params;
            updateResponseStatus(parseInt(id), 'rejected');
            updateCommentStatus(req.body.commentId, 'rejected');
            res.json({ success: true, message: 'Resposta rejeitada' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    // Editar e aprovar resposta
    app.post('/api/edit/:id', (req, res) => {
        try {
            const { id } = req.params;
            const { text } = req.body;

            if (!text) return res.status(400).json({ error: 'Texto é obrigatório' });

            const pending = getPendingResponses();
            const response = pending.find(r => r.id === parseInt(id));

            if (!response) {
                return res.status(404).json({ error: 'Resposta não encontrada' });
            }

            updateResponseStatus(parseInt(id), 'approved', text);
            enqueue(parseInt(id), response.comment_id, text);

            res.json({ success: true, message: 'Resposta editada e adicionada à fila' });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    app.listen(port, () => {
        console.log(`\n🌐 Dashboard: http://localhost:${port}`);
    });

    return app;
}

module.exports = { startServer };
