// ===== STATE =====
let currentTab = 'pending';
const REFRESH_INTERVAL = 10000; // 10s

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
    setupTabs();
    loadAll();
    setInterval(loadAll, REFRESH_INTERVAL);
});

// ===== TABS =====
function setupTabs() {
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            currentTab = tab.dataset.tab;
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(`tab-${currentTab}`).classList.add('active');
        });
    });
}

// ===== LOAD DATA =====
async function loadAll() {
    await Promise.all([loadStats(), loadPending(), loadRequests(), loadHistory()]);
}

async function loadStats() {
    try {
        const res = await fetch('/api/stats');
        const data = await res.json();
        document.getElementById('stat-total').textContent = data.totalComments;
        document.getElementById('stat-responded').textContent = data.responded;
        document.getElementById('stat-pending').textContent = data.pendingApproval;
        document.getElementById('stat-requests').textContent = data.totalRequests;
        document.getElementById('stat-today').textContent = data.respondedToday;
        document.getElementById('pending-badge').textContent = data.pendingApproval;
    } catch (err) {
        console.error('Erro ao carregar stats:', err);
    }
}

async function loadPending() {
    try {
        const res = await fetch('/api/pending');
        const data = await res.json();
        renderPending(data);
    } catch (err) {
        console.error('Erro ao carregar pendentes:', err);
    }
}

async function loadRequests() {
    try {
        const res = await fetch('/api/requests');
        const data = await res.json();
        renderRequests(data);
    } catch (err) {
        console.error('Erro ao carregar pedidos:', err);
    }
}

async function loadHistory() {
    try {
        const res = await fetch('/api/comments');
        const data = await res.json();
        renderHistory(data);
    } catch (err) {
        console.error('Erro ao carregar histórico:', err);
    }
}

// ===== RENDER PENDING =====
function renderPending(items) {
    const container = document.getElementById('pending-list');

    if (items.length === 0) {
        container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">✅</span>
        <p>Nenhum comentário pendente de aprovação</p>
      </div>`;
        return;
    }

    container.innerHTML = items.map(item => `
    <div class="card" data-id="${item.id}">
      <div class="card-header">
        <div>
          <div class="card-author">${escapeHtml(item.author || 'Desconhecido')}</div>
          <div class="card-video">📹 ${escapeHtml(item.video_title || '')}</div>
        </div>
        <span class="card-badge badge-${item.category || 'complex'}">${item.category || 'complexo'}</span>
      </div>
      <div class="card-comment">${escapeHtml(item.comment_text || '')}</div>
      <div class="card-response">
        <label>Resposta:</label>
        <textarea id="response-${item.id}" placeholder="Digite a resposta...">${escapeHtml(item.text || '')}</textarea>
      </div>
      <div class="card-actions">
        <button class="btn btn-approve" onclick="approveResponse(${item.id}, '${item.comment_id}')">
          ✅ Aprovar e Enviar
        </button>
        <button class="btn btn-reject" onclick="rejectResponse(${item.id}, '${item.comment_id}')">
          ❌ Rejeitar
        </button>
      </div>
    </div>
  `).join('');
}

// ===== RENDER REQUESTS =====
function renderRequests(items) {
    const container = document.getElementById('requests-list');

    if (items.length === 0) {
        container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📝</span>
        <p>Nenhum pedido de react ainda</p>
      </div>`;
        return;
    }

    container.innerHTML = items.map(item => {
        const icon = getTypeIcon(item.content_type);
        return `
      <div class="card request-card">
        <div class="request-icon">${icon}</div>
        <div class="request-info">
          <div class="request-name">${escapeHtml(item.content_name)}</div>
          <div class="request-meta">
            Pedido por <strong>${escapeHtml(item.author || '?')}</strong>
            ${item.video_title ? `em "${escapeHtml(item.video_title)}"` : ''}
          </div>
        </div>
        <span class="request-type">${escapeHtml(item.content_type || 'desconhecido')}</span>
      </div>`;
    }).join('');
}

// ===== RENDER HISTORY =====
function renderHistory(items) {
    const container = document.getElementById('history-list');

    if (items.length === 0) {
        container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📋</span>
        <p>Histórico vazio</p>
      </div>`;
        return;
    }

    container.innerHTML = items.map(item => {
        const statusIcon = item.status === 'responded' ? '✅' :
            item.status === 'rejected' ? '❌' :
                item.status === 'new' ? '🆕' : '⏳';
        return `
      <div class="card history-card">
        <div class="history-status">${statusIcon}</div>
        <div class="history-info">
          <div class="history-text">${escapeHtml(item.text)}</div>
          <div class="history-meta">
            <strong>${escapeHtml(item.author)}</strong> •
            <span class="card-badge badge-${item.category}">${item.category}</span> •
            ${item.video_title ? escapeHtml(item.video_title) : ''}
          </div>
        </div>
      </div>`;
    }).join('');
}

// ===== ACTIONS =====
async function approveResponse(id, commentId) {
    const textarea = document.getElementById(`response-${id}`);
    const text = textarea ? textarea.value.trim() : '';

    if (!text) {
        showToast('❌ A resposta não pode ser vazia');
        return;
    }

    try {
        const res = await fetch(`/api/approve/${id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
        });
        const data = await res.json();

        if (data.success) {
            showToast('✅ Resposta aprovada e adicionada à fila!');
            loadAll();
        } else {
            showToast('❌ Erro: ' + (data.error || 'desconhecido'));
        }
    } catch (err) {
        showToast('❌ Erro de conexão');
    }
}

async function rejectResponse(id, commentId) {
    try {
        const res = await fetch(`/api/reject/${id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ commentId })
        });
        const data = await res.json();

        if (data.success) {
            showToast('🗑️ Resposta rejeitada');
            loadAll();
        }
    } catch (err) {
        showToast('❌ Erro de conexão');
    }
}

// ===== HELPERS =====
function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function getTypeIcon(type) {
    const icons = {
        'anime': '🎌',
        'série': '📺',
        'filme': '🎬',
        'música': '🎵',
        'desconhecido': '❓'
    };
    return icons[type] || '❓';
}

function showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => toast.remove(), 3000);
}
