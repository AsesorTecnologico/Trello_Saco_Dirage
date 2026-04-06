// ==================== CONFIGURACIÓN DE API ====================
const API_URL = 'https://script.google.com/macros/s/AKfycbwYGlZQ67Z62RggO_W2WfHzfoOYj1HlJedWqkZy-FzTB4OqbsbTYGa7Mc20iDWAy_7anA/exec';

// ==================== DATOS GLOBALES ====================
let boards = [];
let teamMembers = [];
let currentUser = {
    name: 'Usuario',
    avatar: 'https://i.pravatar.cc/40?u=current',
    theme: 'light',
    notifications: true
};
let currentView = 'board';
let currentListId = null;
let currentCardId = null;
let selectedTags = [];
let calendar = null;
let charts = {};

// ==================== FUNCIONES DE API ====================
async function apiRequest(path, method = 'GET', data = null) {
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path, method, data })
        });
        
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const result = await response.json();
        if (!result.success) throw new Error(result.error || 'Error en la API');
        return result.data;
    } catch (error) {
        console.error('API Error:', error);
        showNotification('Error de conexión con la base de datos', 'error');
        throw error;
    }
}

// ==================== GUARDAR DATOS EN SHEETS ====================
async function guardarDatosEnSheet() {
    showLoading(true);
    try {
        // Guardar boards
        for (const board of boards) {
            await apiRequest('boards', 'POST', {
                id: board.id,
                title: board.title,
                order: board.order || 0
            });
            
            // Guardar cards de cada board
            for (const card of board.cards) {
                await apiRequest('cards', 'POST', {
                    id: card.id,
                    listId: board.id,
                    title: card.title,
                    description: card.description || '',
                    priority: card.priority,
                    assignee: card.assignee,
                    tags: card.tags || [],
                    comments: card.comments || 0,
                    attachments: card.attachments || 0,
                    startDate: card.startDate || '',
                    dueDate: card.dueDate || ''
                });
            }
        }
        
        // Guardar members
        for (const member of teamMembers) {
            await apiRequest('members', 'POST', member);
        }
        
        // Guardar settings
        await apiRequest('settings', 'POST', { key: 'userName', value: currentUser.name });
        await apiRequest('settings', 'POST', { key: 'theme', value: currentUser.theme });
        await apiRequest('settings', 'POST', { key: 'notifications', value: currentUser.notifications.toString() });
        
        console.log('✅ Datos guardados en Google Sheets');
        showNotification('Datos guardados correctamente', 'success');
    } catch (error) {
        console.error('Error guardando:', error);
        showNotification('Error al guardar datos', 'error');
    } finally {
        showLoading(false);
    }
}

// ==================== CARGAR DATOS ====================
async function loadData() {
    showLoading(true);
    try {
        const allData = await apiRequest('all', 'GET');
        
        // Procesar boards con sus cards
        const cardsByList = {};
        (allData.cards || []).forEach(card => {
            if (!cardsByList[card.listId]) cardsByList[card.listId] = [];
            cardsByList[card.listId].push(card);
        });
        
        boards = (allData.boards || []).map(board => ({
            ...board,
            cards: cardsByList[board.id] || []
        })).sort((a, b) => (a.order || 0) - (b.order || 0));
        
        teamMembers = allData.members || [];
        
        // Si no hay datos, usar datos de ejemplo
        if (boards.length === 0) {
            useFallbackData();
            await guardarDatosEnSheet();
        }
        
        // Cargar settings
        const settings = allData.settings || {};
        currentUser.name = settings.userName || 'Usuario';
        currentUser.theme = settings.theme || 'light';
        currentUser.notifications = settings.notifications === 'true';
        
        return true;
    } catch (error) {
        console.error('Error loading data:', error);
        showNotification('Error al cargar datos, usando datos locales', 'error');
        useFallbackData();
        return false;
    } finally {
        showLoading(false);
    }
}

function useFallbackData() {
    boards = [
        {
            id: 'list1',
            title: '📋 Por Hacer',
            order: 0,
            cards: [
                {
                    id: 'card1',
                    title: 'Diseñar interfaz de usuario',
                    description: 'Crear mockups y prototipos interactivos',
                    priority: 'alta',
                    assignee: { name: 'Ana García', avatar: 'https://i.pravatar.cc/32?u=1' },
                    tags: ['blue'],
                    comments: 3,
                    attachments: 2,
                    startDate: '2026-03-05',
                    dueDate: '2026-03-10'
                },
                {
                    id: 'card2',
                    title: 'Implementar autenticación',
                    description: 'Configurar JWT y login de usuarios',
                    priority: 'media',
                    assignee: { name: 'Carlos López', avatar: 'https://i.pravatar.cc/32?u=2' },
                    tags: ['green', 'purple'],
                    comments: 1,
                    attachments: 0,
                    startDate: '2026-03-08',
                    dueDate: '2026-03-15'
                }
            ]
        },
        {
            id: 'list2',
            title: '⚙️ En Progreso',
            order: 1,
            cards: [
                {
                    id: 'card3',
                    title: 'Desarrollar API REST',
                    description: 'Crear endpoints para el backend',
                    priority: 'alta',
                    assignee: { name: 'María Torres', avatar: 'https://i.pravatar.cc/32?u=3' },
                    tags: ['green'],
                    comments: 5,
                    attachments: 3,
                    startDate: '2026-03-01',
                    dueDate: '2026-03-07'
                }
            ]
        },
        {
            id: 'list3',
            title: '🔍 Revisión',
            order: 2,
            cards: []
        },
        {
            id: 'list4',
            title: '✅ Completado',
            order: 3,
            cards: [
                {
                    id: 'card4',
                    title: 'Configurar base de datos',
                    description: 'Instalar y configurar MongoDB',
                    priority: 'media',
                    assignee: { name: 'Ana García', avatar: 'https://i.pravatar.cc/32?u=1' },
                    tags: ['purple'],
                    comments: 2,
                    attachments: 1,
                    startDate: '2026-02-25',
                    dueDate: '2026-02-28'
                }
            ]
        }
    ];
    
    teamMembers = [
        { id: '1', name: 'Ana García', email: 'ana@ejemplo.com', avatar: 'https://i.pravatar.cc/32?u=1' },
        { id: '2', name: 'Carlos López', email: 'carlos@ejemplo.com', avatar: 'https://i.pravatar.cc/32?u=2' },
        { id: '3', name: 'María Torres', email: 'maria@ejemplo.com', avatar: 'https://i.pravatar.cc/32?u=3' }
    ];
}

function showLoading(show) {
    let loadingEl = document.getElementById('loadingOverlay');
    if (show) {
        if (!loadingEl) {
            loadingEl = document.createElement('div');
            loadingEl.id = 'loadingOverlay';
            loadingEl.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:9999';
            loadingEl.innerHTML = '<div style="width:50px;height:50px;border:4px solid rgba(255,255,255,0.3);border-top:4px solid #6c5ce7;border-radius:50%;animation:spin 1s linear infinite"></div><style>@keyframes spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}</style>';
            document.body.appendChild(loadingEl);
        }
        loadingEl.style.display = 'flex';
    } else if (loadingEl) {
        loadingEl.style.display = 'none';
    }
}

// ==================== INICIALIZACIÓN ====================
async function init() {
    await loadData();
    renderTeamSidebar();
    renderBoard();
    initCalendar();
    updateUserDisplay();
    applyTheme(currentUser.theme);
    setupEventListeners();
    updateNotificationBadge();
    if (currentView === 'reports') renderCharts();
}

// ==================== EVENT LISTENERS ====================
function setupEventListeners() {
    document.querySelectorAll('.main-nav li').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            switchView(item.dataset.view);
        });
    });
    
    document.getElementById('searchTasks').addEventListener('input', (e) => {
        if (currentView === 'board') filterBoardTasks(e.target.value.toLowerCase());
    });
    
    document.getElementById('addListBtn').addEventListener('click', async () => {
        const title = prompt('Nombre de la nueva lista:');
        if (title) await addNewList(title);
    });
    
    document.getElementById('addTaskFromCalendar').addEventListener('click', () => {
        const today = new Date().toISOString().split('T')[0];
        openAddCardModal(null, today);
    });
    
    document.getElementById('inviteMemberBtn').addEventListener('click', openInviteModal);
    document.getElementById('openInviteModal').addEventListener('click', openInviteModal);
    
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById('taskModal').classList.remove('active');
            document.getElementById('inviteModal').classList.remove('active');
        });
    });
    
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) e.target.classList.remove('active');
    });
    
    document.getElementById('taskForm').addEventListener('submit', handleTaskSubmit);
    document.getElementById('inviteForm').addEventListener('submit', handleInviteSubmit);
    
    document.querySelectorAll('.tag-option').forEach(tag => {
        tag.addEventListener('click', () => {
            const color = tag.dataset.color;
            if (selectedTags.includes(color)) {
                selectedTags = selectedTags.filter(t => t !== color);
                tag.classList.remove('selected');
            } else {
                selectedTags.push(color);
                tag.classList.add('selected');
            }
        });
    });
    
    document.getElementById('saveUsername').addEventListener('click', async () => {
        const newName = document.getElementById('settingsUsername').value.trim();
        if (newName) {
            currentUser.name = newName;
            updateUserDisplay();
            await guardarDatosEnSheet();
            showNotification('Nombre actualizado', 'success');
        }
    });
    
    document.querySelectorAll('.theme-option').forEach(btn => {
        btn.addEventListener('click', async () => {
            const theme = btn.dataset.theme;
            currentUser.theme = theme;
            applyTheme(theme);
            await guardarDatosEnSheet();
        });
    });
    
    document.getElementById('themeToggle').addEventListener('click', async () => {
        const newTheme = currentUser.theme === 'light' ? 'dark' : 'light';
        currentUser.theme = newTheme;
        applyTheme(newTheme);
        await guardarDatosEnSheet();
    });
    
    document.getElementById('notificationsEnabled').addEventListener('change', async (e) => {
        currentUser.notifications = e.target.checked;
        await guardarDatosEnSheet();
        updateNotificationBadge();
    });
    
    document.getElementById('resetData').addEventListener('click', () => {
        if (confirm('¿Estás seguro? Se perderán todos los datos actuales.')) {
            localStorage.clear();
            location.reload();
        }
    });
    
    document.getElementById('notificationBtn').addEventListener('click', () => {
        showNotification('No tienes notificaciones nuevas', 'info');
    });
}

// ==================== NAVEGACIÓN ====================
function switchView(view) {
    document.querySelectorAll('.main-nav li').forEach(li => li.classList.remove('active'));
    document.querySelector(`.main-nav li[data-view="${view}"]`).classList.add('active');
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(view + '-view').classList.add('active');
    currentView = view;
    
    const titles = { board: '📋 Tablero', calendar: '📅 Calendario', reports: '📊 Reportes', team: '👥 Equipo', settings: '⚙️ Configuración' };
    document.getElementById('view-title').innerHTML = `${titles[view]} <span class="badge">Proyecto Alpha</span>`;
    
    if (view === 'calendar' && calendar) calendar.refetchEvents();
    else if (view === 'reports') renderCharts();
    else if (view === 'team') renderMembersGrid();
    else if (view === 'settings') {
        document.getElementById('settingsUsername').value = currentUser.name;
        document.getElementById('notificationsEnabled').checked = currentUser.notifications;
    }
}

function applyTheme(theme) {
    document.body.classList.toggle('dark-theme', theme === 'dark');
    document.getElementById('themeToggle').innerHTML = theme === 'dark' ? '<i class="fas fa-sun"></i> Modo claro' : '<i class="fas fa-moon"></i> Modo oscuro';
}

function updateUserDisplay() {
    document.getElementById('userName').textContent = currentUser.name;
    document.getElementById('userAvatar').src = currentUser.avatar;
}

function renderTeamSidebar() {
    const container = document.getElementById('teamMembersList');
    container.innerHTML = '';
    teamMembers.forEach(member => {
        const div = document.createElement('div');
        div.className = 'member';
        div.innerHTML = `<img src="${member.avatar}" alt="${member.name}"><span>${member.name}</span>`;
        div.addEventListener('click', () => filterByMember(member));
        container.appendChild(div);
    });
}

function filterByMember(member) {
    if (currentView === 'board') {
        document.getElementById('searchTasks').value = `@${member.name}`;
        filterBoardTasks(`@${member.name}`);
    } else {
        switchView('board');
        setTimeout(() => {
            document.getElementById('searchTasks').value = `@${member.name}`;
            filterBoardTasks(`@${member.name}`);
        }, 100);
    }
}

// ==================== TABLERO ====================
function renderBoard() {
    const boardEl = document.getElementById('kanbanBoard');
    boardEl.innerHTML = '';
    boards.sort((a, b) => a.order - b.order).forEach(list => boardEl.appendChild(createListElement(list)));
}

function createListElement(list) {
    const listDiv = document.createElement('div');
    listDiv.className = 'kanban-list';
    listDiv.dataset.listId = list.id;
    listDiv.innerHTML = `
        <div class="list-header">
            <div><h3>${list.title}</h3><span class="task-count">${list.cards.length}</span></div>
            <div class="list-actions">
                <button onclick="editList('${list.id}')"><i class="fas fa-edit"></i></button>
                <button onclick="deleteList('${list.id}')"><i class="fas fa-trash"></i></button>
            </div>
        </div>
        <div class="cards-container" id="container-${list.id}"></div>
        <button class="add-card" onclick="openAddCardModal('${list.id}')"><i class="fas fa-plus"></i> Añadir tarjeta</button>
    `;
    const cardsContainer = listDiv.querySelector('.cards-container');
    list.cards.forEach(card => cardsContainer.appendChild(createCardElement(card, list.id)));
    setupDragAndDrop(cardsContainer);
    return listDiv;
}

function createCardElement(card, listId) {
    const cardDiv = document.createElement('div');
    cardDiv.className = 'task-card';
    cardDiv.draggable = true;
    cardDiv.dataset.cardId = card.id;
    cardDiv.dataset.listId = listId;
    
    const priorityText = { alta: 'Alta', media: 'Media', baja: 'Baja' };
    const tagsName = { blue: 'Diseño', green: 'Desarrollo', orange: 'Testing', purple: 'Documentación' };
    const dueDate = card.dueDate ? new Date(card.dueDate).toLocaleDateString() : 'Sin fecha';
    
    cardDiv.innerHTML = `
        <div class="task-header">
            <span class="priority-badge ${card.priority}">${priorityText[card.priority]}</span>
            <div class="task-actions">
                <button onclick="editCard('${card.id}', '${listId}')"><i class="fas fa-edit"></i></button>
                <button onclick="deleteCard('${card.id}', '${listId}')"><i class="fas fa-trash"></i></button>
            </div>
        </div>
        <h4>${card.title}</h4>
        <p class="task-description">${card.description || ''}</p>
        <div class="task-tags">${card.tags.map(tag => `<span class="tag ${tag}">${tagsName[tag]}</span>`).join('')}</div>
        <div class="task-footer">
            <div class="task-assignee"><img src="${card.assignee.avatar}" alt="${card.assignee.name}"><span>${card.assignee.name}</span></div>
            <div class="task-meta"><span><i class="far fa-calendar"></i> ${dueDate}</span><span><i class="far fa-comment"></i> ${card.comments || 0}</span><span><i class="far fa-paperclip"></i> ${card.attachments || 0}</span></div>
        </div>
    `;
    cardDiv.addEventListener('dragstart', handleDragStart);
    cardDiv.addEventListener('dragend', handleDragEnd);
    return cardDiv;
}

function setupDragAndDrop(container) {
    container.addEventListener('dragover', handleDragOver);
    container.addEventListener('dragleave', handleDragLeave);
    container.addEventListener('drop', handleDrop);
}

function handleDragStart(e) {
    e.dataTransfer.setData('text/plain', JSON.stringify({
        cardId: e.target.closest('.task-card').dataset.cardId,
        sourceListId: e.target.closest('.task-card').dataset.listId
    }));
    e.target.closest('.task-card').classList.add('dragging');
}

function handleDragEnd(e) { e.target.closest('.task-card').classList.remove('dragging'); }
function handleDragOver(e) { e.preventDefault(); e.currentTarget.classList.add('drag-over'); }
function handleDragLeave(e) { e.currentTarget.classList.remove('drag-over'); }

async function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');
    const data = JSON.parse(e.dataTransfer.getData('text/plain'));
    const targetListId = e.currentTarget.id.replace('container-', '');
    if (data.sourceListId !== targetListId) await moveCard(data.cardId, data.sourceListId, targetListId);
}

async function moveCard(cardId, sourceListId, targetListId) {
    const sourceList = boards.find(l => l.id === sourceListId);
    const targetList = boards.find(l => l.id === targetListId);
    const cardIndex = sourceList.cards.findIndex(c => c.id === cardId);
    const [card] = sourceList.cards.splice(cardIndex, 1);
    targetList.cards.push(card);
    renderBoard();
    await guardarDatosEnSheet();
    if (calendar) calendar.refetchEvents();
    if (currentView === 'reports') renderCharts();
    showNotification('Tarea movida', 'success');
}

function filterBoardTasks(term) {
    document.querySelectorAll('.task-card').forEach(card => {
        const title = card.querySelector('h4').textContent.toLowerCase();
        const desc = card.querySelector('.task-description').textContent.toLowerCase();
        const assignee = card.querySelector('.task-assignee span').textContent.toLowerCase();
        const matches = title.includes(term) || desc.includes(term) || (term.startsWith('@') && assignee.includes(term.substring(1)));
        card.style.display = matches ? 'block' : 'none';
    });
}

// ==================== LISTAS ====================
async function addNewList(title) {
    const newList = { id: 'list_' + Date.now(), title: title, order: boards.length, cards: [] };
    boards.push(newList);
    renderBoard();
    await guardarDatosEnSheet();
    showNotification('Lista creada', 'success');
}

window.editList = async (listId) => {
    const list = boards.find(l => l.id === listId);
    const newTitle = prompt('Editar nombre', list.title);
    if (newTitle) {
        list.title = newTitle;
        renderBoard();
        await guardarDatosEnSheet();
        showNotification('Lista actualizada', 'success');
    }
};

window.deleteList = async (listId) => {
    if (boards.length <= 1) { showNotification('No puedes eliminar la última lista', 'error'); return; }
    if (confirm('¿Eliminar lista? Las tarjetas se perderán.')) {
        boards = boards.filter(l => l.id !== listId);
        renderBoard();
        await guardarDatosEnSheet();
        if (calendar) calendar.refetchEvents();
        if (currentView === 'reports') renderCharts();
        showNotification('Lista eliminada', 'info');
    }
};

// ==================== TAREAS ====================
function openAddCardModal(listId, defaultDate = null) {
    currentListId = listId;
    currentCardId = null;
    document.getElementById('modalTitle').textContent = 'Crear nueva tarea';
    document.getElementById('taskId').value = '';
    document.getElementById('taskTitle').value = '';
    document.getElementById('taskDescription').value = '';
    document.getElementById('taskStartDate').value = defaultDate || '';
    document.getElementById('taskDueDate').value = defaultDate || '';
    document.getElementById('taskPriority').value = 'media';
    
    const assigneeSelect = document.getElementById('taskAssignee');
    assigneeSelect.innerHTML = '';
    teamMembers.forEach(m => {
        const option = document.createElement('option');
        option.value = m.id;
        option.textContent = m.name;
        assigneeSelect.appendChild(option);
    });
    
    selectedTags = [];
    document.querySelectorAll('.tag-option').forEach(t => t.classList.remove('selected'));
    document.getElementById('taskModal').classList.add('active');
}

window.editCard = (cardId, listId) => {
    const list = boards.find(l => l.id === listId);
    const card = list.cards.find(c => c.id === cardId);
    if (!card) return;
    
    currentListId = listId;
    currentCardId = cardId;
    document.getElementById('modalTitle').textContent = 'Editar tarea';
    document.getElementById('taskId').value = card.id;
    document.getElementById('taskTitle').value = card.title;
    document.getElementById('taskDescription').value = card.description || '';
    document.getElementById('taskStartDate').value = card.startDate || '';
    document.getElementById('taskDueDate').value = card.dueDate || '';
    document.getElementById('taskPriority').value = card.priority;
    
    const assigneeSelect = document.getElementById('taskAssignee');
    assigneeSelect.innerHTML = '';
    teamMembers.forEach(m => {
        const option = document.createElement('option');
        option.value = m.id;
        option.textContent = m.name;
        if (card.assignee && card.assignee.name === m.name) option.selected = true;
        assigneeSelect.appendChild(option);
    });
    
    selectedTags = [...card.tags];
    document.querySelectorAll('.tag-option').forEach(t => {
        if (selectedTags.includes(t.dataset.color)) t.classList.add('selected');
        else t.classList.remove('selected');
    });
    
    document.getElementById('taskModal').classList.add('active');
};

window.deleteCard = async (cardId, listId) => {
    if (confirm('¿Eliminar tarea?')) {
        const list = boards.find(l => l.id === listId);
        list.cards = list.cards.filter(c => c.id !== cardId);
        renderBoard();
        await guardarDatosEnSheet();
        if (calendar) calendar.refetchEvents();
        if (currentView === 'reports') renderCharts();
        showNotification('Tarea eliminada', 'info');
    }
};

async function handleTaskSubmit(e) {
    e.preventDefault();
    const taskId = document.getElementById('taskId').value;
    const title = document.getElementById('taskTitle').value.trim();
    if (!title) return;
    
    const assigneeId = document.getElementById('taskAssignee').value;
    const assignee = teamMembers.find(m => m.id === assigneeId) || teamMembers[0];
    
    const cardData = {
        id: taskId || 'card_' + Date.now(),
        title: title,
        description: document.getElementById('taskDescription').value,
        priority: document.getElementById('taskPriority').value,
        assignee: { name: assignee.name, avatar: assignee.avatar },
        tags: selectedTags,
        comments: 0,
        attachments: 0,
        startDate: document.getElementById('taskStartDate').value,
        dueDate: document.getElementById('taskDueDate').value
    };
    
    if (taskId) {
        const list = boards.find(l => l.id === currentListId);
        const index = list.cards.findIndex(c => c.id === taskId);
        if (index !== -1) {
            cardData.comments = list.cards[index].comments;
            cardData.attachments = list.cards[index].attachments;
            list.cards[index] = cardData;
        }
    } else {
        const targetList = boards.find(l => l.id === currentListId);
        if (targetList) targetList.cards.push(cardData);
        else {
            const defaultList = boards.find(l => l.title.includes('Por Hacer'));
            if (defaultList) defaultList.cards.push(cardData);
        }
    }
    
    renderBoard();
    await guardarDatosEnSheet();
    if (calendar) calendar.refetchEvents();
    if (currentView === 'reports') renderCharts();
    document.getElementById('taskModal').classList.remove('active');
    showNotification(taskId ? 'Tarea actualizada' : 'Tarea creada', 'success');
}

// ==================== CALENDARIO ====================
function initCalendar() {
    const calendarEl = document.getElementById('calendar');
    calendar = new FullCalendar.Calendar(calendarEl, {
        initialView: 'dayGridMonth',
        headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' },
        locale: 'es',
        events: getCalendarEvents,
        editable: true,
        eventDrop: handleEventDrop,
        eventClick: handleEventClick,
        dateClick: handleDateClick
    });
    calendar.render();
}

function getCalendarEvents(fetchInfo, successCallback) {
    const events = [];
    boards.forEach(list => {
        list.cards.forEach(card => {
            if (card.dueDate) {
                events.push({
                    id: card.id,
                    title: card.title,
                    start: card.dueDate,
                    allDay: true,
                    backgroundColor: getPriorityColor(card.priority),
                    borderColor: getPriorityColor(card.priority)
                });
            }
        });
    });
    successCallback(events);
}

function getPriorityColor(priority) {
    switch(priority) {
        case 'alta': return '#d63031';
        case 'media': return '#fdcb6e';
        case 'baja': return '#00b894';
        default: return '#6c5ce7';
    }
}

async function handleEventDrop(info) {
    const cardId = info.event.id;
    const newDate = info.event.startStr;
    boards.forEach(list => {
        const card = list.cards.find(c => c.id === cardId);
        if (card) card.dueDate = newDate;
    });
    renderBoard();
    await guardarDatosEnSheet();
    showNotification('Fecha actualizada', 'success');
}

function handleEventClick(info) {
    const cardId = info.event.id;
    boards.forEach(list => {
        const card = list.cards.find(c => c.id === cardId);
        if (card) editCard(cardId, list.id);
    });
}

function handleDateClick(info) {
    if (currentView === 'calendar') openAddCardModal(null, info.dateStr);
}

// ==================== REPORTES ====================
function renderCharts() {
    Object.values(charts).forEach(chart => chart.destroy());
    charts = {};
    
    const statusCount = {};
    boards.forEach(list => { statusCount[list.title] = list.cards.length; });
    
    const priorityCount = { alta: 0, media: 0, baja: 0 };
    const assigneeCount = {};
    boards.forEach(list => {
        list.cards.forEach(card => {
            priorityCount[card.priority] = (priorityCount[card.priority] || 0) + 1;
            assigneeCount[card.assignee.name] = (assigneeCount[card.assignee.name] || 0) + 1;
        });
    });
    
    charts.status = new Chart(document.getElementById('chartStatus'), {
        type: 'bar',
        data: { labels: Object.keys(statusCount), datasets: [{ label: 'Tareas', data: Object.values(statusCount), backgroundColor: '#6c5ce7', borderRadius: 8 }] },
        options: { responsive: true, plugins: { legend: { display: false } } }
    });
    
    charts.priority = new Chart(document.getElementById('chartPriority'), {
        type: 'doughnut',
        data: { labels: ['Alta', 'Media', 'Baja'], datasets: [{ data: [priorityCount.alta, priorityCount.media, priorityCount.baja], backgroundColor: ['#d63031', '#fdcb6e', '#00b894'], borderWidth: 0 }] },
        options: { responsive: true, cutout: '70%' }
    });
    
    charts.assignee = new Chart(document.getElementById('chartAssignee'), {
        type: 'pie',
        data: { labels: Object.keys(assigneeCount), datasets: [{ data: Object.values(assigneeCount), backgroundColor: ['#3498db', '#2ecc71', '#e67e22', '#9b59b6', '#1abc9c'], borderWidth: 0 }] },
        options: { responsive: true }
    });
}

// ==================== EQUIPO ====================
function renderMembersGrid() {
    const grid = document.getElementById('membersGrid');
    grid.innerHTML = '';
    teamMembers.forEach(member => {
        const card = document.createElement('div');
        card.className = 'member-card';
        card.innerHTML = `<img src="${member.avatar}" alt="${member.name}"><h4>${member.name}</h4><p>${member.email}</p><button class="btn-remove" data-id="${member.id}">Eliminar</button>`;
        card.querySelector('.btn-remove').addEventListener('click', () => removeMember(member.id));
        grid.appendChild(card);
    });
}

function openInviteModal() { document.getElementById('inviteModal').classList.add('active'); }

async function handleInviteSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('inviteEmail').value;
    const name = document.getElementById('inviteName').value;
    const newMember = { id: 'm_' + Date.now(), name: name, email: email, avatar: `https://i.pravatar.cc/32?u=${Date.now()}` };
    teamMembers.push(newMember);
    await guardarDatosEnSheet();
    renderTeamSidebar();
    renderMembersGrid();
    document.getElementById('inviteModal').classList.remove('active');
    document.getElementById('inviteForm').reset();
    showNotification(`${name} ha sido invitado`, 'success');
}

async function removeMember(memberId) {
    if (confirm('¿Eliminar miembro del equipo?')) {
        teamMembers = teamMembers.filter(m => m.id !== memberId);
        await guardarDatosEnSheet();
        renderTeamSidebar();
        renderMembersGrid();
        showNotification('Miembro eliminado', 'info');
    }
}

// ==================== NOTIFICACIONES ====================
function updateNotificationBadge() {
    const badge = document.querySelector('.btn-notification .badge');
    badge.textContent = currentUser.notifications ? Math.floor(Math.random() * 5) : '0';
}

function showNotification(message, type = 'info') {
    if (!currentUser.notifications && type !== 'error') return;
    const notif = document.createElement('div');
    notif.className = `notification notification-${type}`;
    notif.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i><span>${message}</span>`;
    document.body.appendChild(notif);
    setTimeout(() => notif.remove(), 3000);
}

// ==================== PRUEBA DE CONEXIÓN ====================
async function testConnection() {
    try {
        console.log('🔄 Probando conexión a:', API_URL);
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: 'all', method: 'GET' })
        });
        console.log('📡 Status:', response.status);
        const text = await response.text();
        console.log('📦 Respuesta:', text);
        const data = JSON.parse(text);
        if (data.success) {
            console.log('✅ Conexión exitosa!');
            showNotification('Conexión exitosa con Google Sheets', 'success');
        } else {
            console.error('❌ Error en respuesta:', data.error);
            showNotification('Error en la respuesta del servidor', 'error');
        }
        return data;
    } catch (error) {
        console.error('❌ Error detallado:', error);
        showNotification('No se pudo conectar al servidor', 'error');
    }
}

// ==================== INICIO ====================
init();