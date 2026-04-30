// script.js

// ==================== App State ====================
let tasks = [];
let currentFilter = 'all';
let currentSort = 'default';
let searchQuery = '';  
let recognition = null;
let isRecording = false;
let dragSourceElement = null;

// ==================== DOM Elements ====================
const todoForm = document.getElementById('todo-form');
const taskInput = document.getElementById('task-input');
const todoList = document.getElementById('todo-list');
const emptyState = document.getElementById('empty-state');
const filterBtns = document.querySelectorAll('.filter-btn');
const clearCompletedBtn = document.getElementById('clear-completed-btn');
const itemsLeftSpan = document.getElementById('items-left');
const countAllSpan = document.getElementById('count-all');
const countActiveSpan = document.getElementById('count-active');
const countCompletedSpan = document.getElementById('count-completed');
const inputError = document.getElementById('input-error');
const voiceBtn = document.getElementById('voice-input-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const taskDueDateInput = document.getElementById('task-due-date');
const sortSelect = document.getElementById('sort-select');
const taskCategorySelect = document.getElementById('task-category');

// ==================== Utilities ====================
const saveTasks = () => {
    localStorage.setItem('modernTodoTasks', JSON.stringify(tasks));
};

function getTodayString() {
    const today = new Date();
    return today.toISOString().split('T')[0];
}

const loadTasks = () => {
    const stored = localStorage.getItem('modernTodoTasks');
    if (stored) {
        try {
            let loadedTasks = JSON.parse(stored);
            tasks = loadedTasks.map(task => ({
                dueDate: task.dueDate || null,
                category: task.category || 'personal',
                ...task
            }));
        } catch (e) {
            tasks = [];
            console.warn('Corrupted data, starting fresh');
        }
        } else {
        tasks = [];
        saveTasks();
    }
};

const sortTasks = (tasksArray) => {
    const sorted = [...tasksArray];
    switch (currentSort) {
        case 'dueDateAsc':
            return sorted.sort((a, b) => {
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return new Date(a.dueDate) - new Date(b.dueDate);
            });
        case 'dueDateDesc':
            return sorted.sort((a, b) => {
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return new Date(b.dueDate) - new Date(a.dueDate);
            });
        case 'alphabetical':
            return sorted.sort((a, b) => a.text.localeCompare(b.text));
        default:
            return sorted;
    }
};

const getFilteredTasks = () => {
    let filtered;
    switch (currentFilter) {
        case 'active':
            filtered = tasks.filter(task => !task.completed);
            break;
        case 'completed':
            filtered = tasks.filter(task => task.completed);
            break;
        default:
            filtered = tasks;
    }
    
    // Apply search query (case‑insensitive)
    if (searchQuery.trim() !== '') {
        const query = searchQuery.trim().toLowerCase();
        filtered = filtered.filter(task => task.text.toLowerCase().includes(query));
    }
    
    return sortTasks(filtered);
};

const updateStatsAndUI = () => {
    const total = tasks.length;
    const activeCount = tasks.filter(t => !t.completed).length;
    const completedCount = tasks.filter(t => t.completed).length;

    countAllSpan.textContent = total;
    countActiveSpan.textContent = activeCount;
    countCompletedSpan.textContent = completedCount;

    itemsLeftSpan.textContent = `${activeCount} task${activeCount !== 1 ? 's' : ''} remaining`;

    const filtered = getFilteredTasks();
    if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
        todoList.innerHTML = '';
    } else {
        emptyState.classList.add('hidden');
    }

    filterBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === currentFilter);
    });
};

const escapeHtml = (text) => {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
};

const renderTasks = () => {
    const filteredTasks = getFilteredTasks();
    
    if (filteredTasks.length === 0) {
        todoList.innerHTML = '';
        return;
    }

    const categoryLabels = {
        'personal': '👤 Personal',
        'work': '💼 Work',
        'shopping': '🛒 Shopping',
        'health': '🏥 Health',
        'other': '📌 Other'
    };

    let html = '';
    filteredTasks.forEach(task => {
        const checkedAttr = task.completed ? 'checked' : '';
        const completedClass = task.completed ? 'completed-task' : '';
        const textClass = task.completed ? 'line-through' : '';
        
        let dueDateHtml = '';
        if (task.dueDate) {
            const dueDate = new Date(task.dueDate);
            const today = new Date();
            today.setHours(0,0,0,0);
            const dueDateOnly = new Date(dueDate);
            dueDateOnly.setHours(0,0,0,0);
            
            let dateStatusClass = '';
            let dateText = '';
            
            const diffTime = dueDateOnly - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            if (diffDays < 0) {
                dateStatusClass = 'overdue';
                dateText = 'Overdue';
            } else if (diffDays === 0) {
                dateStatusClass = 'due-soon';
                dateText = 'Today';
            } else if (diffDays <= 2) {
                dateStatusClass = 'due-soon';
                dateText = `${diffDays} days left`;
            }
            
            const formattedDate = dueDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
            
            dueDateHtml = `
                <div class="task-due-date ${dateStatusClass}">
                    <i class="far fa-calendar-alt"></i>
                    <span>${formattedDate}</span>
                    ${dateText ? `<span class="due-badge">${dateText}</span>` : ''}
                </div>
            `;
        }

        const categoryBadge = task.category 
            ? `<span class="task-category-badge">${categoryLabels[task.category] || task.category}</span>` 
            : '';

        html += `
            <li class="todo-item ${completedClass}" data-id="${task.id}" draggable="true">
                <label class="checkbox-container">
                    <input type="checkbox" class="task-checkbox" ${checkedAttr} data-id="${task.id}">
                    <span class="checkmark"></span>
                </label>
                <div class="task-content-wrapper">
                    <span class="task-text ${textClass}">${escapeHtml(task.text)}</span>
                    ${categoryBadge}
                    ${dueDateHtml}
                </div>
                <div class="task-actions">
                    <button class="icon-btn edit-btn" data-id="${task.id}" aria-label="Edit">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button class="icon-btn delete-btn" data-id="${task.id}" aria-label="Delete">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </li>
        `;
    });
    todoList.innerHTML = html;
    attachTaskEventListeners();
};

const enterEditMode = (taskId, taskElement) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const textSpan = taskElement.querySelector('.task-text');
    const actionsDiv = taskElement.querySelector('.task-actions');
    const currentText = task.text;

    textSpan.innerHTML = `<input type="text" class="edit-input" value="${escapeHtml(currentText)}" autofocus>`;
    const editInput = textSpan.querySelector('.edit-input');
    
    actionsDiv.innerHTML = `
        <button class="save-btn" data-id="${taskId}" aria-label="Save">
            <i class="fas fa-check"></i>
        </button>
        <button class="cancel-btn" data-id="${taskId}" aria-label="Cancel">
            <i class="fas fa-times"></i>
        </button>
    `;

    const saveBtn = actionsDiv.querySelector('.save-btn');
    saveBtn.addEventListener('click', () => {
        const newText = editInput.value.trim();
        if (newText === '') {
            alert('Task description cannot be empty.');
            return;
        }
        if (newText.length > 100) {
            alert('Task description must be under 100 characters.');
            return;
        }
        task.text = newText;
        saveTasks();
        renderTasks();
        updateStatsAndUI();
    });

    const cancelBtn = actionsDiv.querySelector('.cancel-btn');
    cancelBtn.addEventListener('click', () => {
        renderTasks();
        updateStatsAndUI();
    });

    editInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') saveBtn.click();
    });

    editInput.focus();
};

const deleteTask = (taskId) => {
    if (confirm('Delete this task?')) {
        tasks = tasks.filter(task => task.id !== taskId);
        saveTasks();
        renderTasks();
        updateStatsAndUI();
    }
};

const clearCompletedTasks = () => {
    const completedCount = tasks.filter(t => t.completed).length;
    if (completedCount === 0) {
        alert('No completed tasks to clear.');
        return;
    }
    if (confirm(`Clear ${completedCount} completed task(s)?`)) {
        tasks = tasks.filter(task => !task.completed);
        saveTasks();
        if (currentFilter === 'completed') {
            setCurrentFilter('all');
        } else {
            renderTasks();
        }
        updateStatsAndUI();
    }
};

// ==================== Theme Management ====================
const setTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('todoAppTheme', theme);
};

const getPreferredTheme = () => {
    const savedTheme = localStorage.getItem('todoAppTheme');
    if (savedTheme) return savedTheme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const applyTheme = () => {
    setTheme(getPreferredTheme());
};

const toggleTheme = () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    setTheme(currentTheme === 'dark' ? 'light' : 'dark');
};

// ==================== Drag and Drop ====================
const handleDragStart = (e) => {
    const taskElement = e.target.closest('.todo-item');
    if (!taskElement || taskElement.querySelector('.edit-input')) {
        e.preventDefault();
        return;
    }
    dragSourceElement = taskElement;
    taskElement.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskElement.dataset.id);
    const dragIcon = document.createElement('div');
    dragIcon.style.display = 'none';
    document.body.appendChild(dragIcon);
    e.dataTransfer.setDragImage(dragIcon, 0, 0);
    setTimeout(() => document.body.removeChild(dragIcon), 0);
};

const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const targetElement = e.target.closest('.todo-item');
    if (!targetElement || targetElement === dragSourceElement) return;
    document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    const rect = targetElement.getBoundingClientRect();
    const mouseY = e.clientY;
    if (mouseY < rect.top + rect.height / 2) {
        targetElement.classList.add('drag-over');
    } else {
        const nextElement = targetElement.nextElementSibling;
        if (nextElement) nextElement.classList.add('drag-over');
        else targetElement.classList.add('drag-over');
    }
};

const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    const targetElement = e.target.closest('.todo-item');
    if (!targetElement || !dragSourceElement || targetElement === dragSourceElement) {
        if (dragSourceElement) dragSourceElement.classList.remove('dragging');
        dragSourceElement = null;
        return;
    }
    const sourceId = Number(dragSourceElement.dataset.id);
    const targetId = Number(targetElement.dataset.id);
    const sourceTask = tasks.find(t => t.id === sourceId);
    const targetTask = tasks.find(t => t.id === targetId);
    if (!sourceTask || !targetTask) return;
    const sourceIndex = tasks.indexOf(sourceTask);
    let targetIndex = tasks.indexOf(targetTask);
    const rect = targetElement.getBoundingClientRect();
    if (e.clientY > rect.top + rect.height / 2) targetIndex++;
    if (sourceIndex < targetIndex) targetIndex--;
    tasks.splice(sourceIndex, 1);
    tasks.splice(targetIndex, 0, sourceTask);
    saveTasks();
    renderTasks();
    updateStatsAndUI();
    dragSourceElement.classList.remove('dragging');
    dragSourceElement = null;
};

const handleDragEnd = (e) => {
    if (dragSourceElement) dragSourceElement.classList.remove('dragging');
    document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    dragSourceElement = null;
};

// ==================== Event Handlers ====================
const handleCheckboxChange = (e) => {
    const taskId = Number(e.target.dataset.id);
    const task = tasks.find(t => t.id === taskId);
    if (task) {
        task.completed = e.target.checked;
        saveTasks();
        renderTasks();
        updateStatsAndUI();
    }
};

const handleDeleteClick = (e) => {
    const taskId = Number(e.currentTarget.dataset.id);
    deleteTask(taskId);
};

const handleEditClick = (e) => {
    const taskId = Number(e.currentTarget.dataset.id);
    const taskElement = e.currentTarget.closest('.todo-item');
    if (taskElement) enterEditMode(taskId, taskElement);
};

const attachTaskEventListeners = () => {
    document.querySelectorAll('.task-checkbox').forEach(cb => {
        cb.removeEventListener('change', handleCheckboxChange);
        cb.addEventListener('change', handleCheckboxChange);
    });
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.removeEventListener('click', handleDeleteClick);
        btn.addEventListener('click', handleDeleteClick);
    });
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.removeEventListener('click', handleEditClick);
        btn.addEventListener('click', handleEditClick);
    });
    document.querySelectorAll('.todo-item').forEach(item => {
        item.removeEventListener('dragstart', handleDragStart);
        item.removeEventListener('dragover', handleDragOver);
        item.removeEventListener('drop', handleDrop);
        item.removeEventListener('dragend', handleDragEnd);
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', handleDragOver);
        item.addEventListener('drop', handleDrop);
        item.addEventListener('dragend', handleDragEnd);
    });
};

// ==================== Add New Task ====================
const addNewTask = (taskText) => {
    const trimmedText = taskText.trim();
    if (trimmedText === '') {
        inputError.textContent = 'Please enter a valid task.';
        taskInput.focus();
        return false;
    }
    if (trimmedText.length > 100) {
        inputError.textContent = 'Task description cannot exceed 100 characters.';
        taskInput.focus();
        return false;
    }
    inputError.textContent = '';
    const dueDate = taskDueDateInput.value;
    const category = taskCategorySelect.value;
    const newTask = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        text: trimmedText,
        completed: false,
        dueDate: dueDate || null,
        category: category
    };
    tasks.push(newTask);
    saveTasks();
    taskInput.value = '';
    taskDueDateInput.value = '';
    taskCategorySelect.value = 'personal';
    taskInput.focus();
    renderTasks();
    updateStatsAndUI();
    if (currentFilter === 'completed') setCurrentFilter('all');
    return true;
};

const setCurrentFilter = (filter) => {
    currentFilter = filter;
    renderTasks();
    updateStatsAndUI();
};

// ==================== Voice Recognition ====================
const initSpeechRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        if (voiceBtn) {
            voiceBtn.disabled = true;
            voiceBtn.title = 'Speech recognition not supported';
            voiceBtn.style.opacity = '0.5';
        }
        return;
    }
    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;
    recognition.onstart = () => {
        isRecording = true;
        voiceBtn.classList.add('recording');
        voiceBtn.innerHTML = '<i class="fas fa-stop"></i>';
        inputError.textContent = '';
        taskInput.placeholder = 'Listening... speak now';
    };
    recognition.onerror = (event) => {
        let msg = 'Speech recognition error.';
        if (event.error === 'not-allowed') msg = 'Microphone access denied.';
        else if (event.error === 'no-speech') msg = 'No speech detected.';
        inputError.textContent = msg;
        stopRecording();
    };
    recognition.onend = () => stopRecording();
    recognition.onresult = (event) => {
        taskInput.value = event.results[0][0].transcript;
        taskInput.focus();
    };
};

const stopRecording = () => {
    isRecording = false;
    if (voiceBtn) {
        voiceBtn.classList.remove('recording');
        voiceBtn.innerHTML = '<i class="fas fa-microphone"></i>';
    }
    taskInput.placeholder = 'Enter a new task or use voice input...';
};

const toggleVoiceRecognition = () => {
    if (!recognition) initSpeechRecognition();
    if (!recognition) {
        alert('Speech recognition is not supported.');
        return;
    }
    if (isRecording) recognition.stop();
    else {
        try { recognition.start(); } catch (e) {}
    }
};

// ==================== Initialize Event Listeners ====================
const initEventListeners = () => {
    todoForm.addEventListener('submit', (e) => {
        e.preventDefault();
        addNewTask(taskInput.value);
    });

    if (sortSelect) {
        sortSelect.addEventListener('change', (e) => {
            currentSort = e.target.value;
            renderTasks();
        });
    }

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => setCurrentFilter(btn.dataset.filter));
    });

    taskInput.addEventListener('focus', () => inputError.textContent = '');
    clearCompletedBtn.addEventListener('click', clearCompletedTasks);
    
    todoList.addEventListener('dragover', (e) => e.preventDefault());
    todoList.addEventListener('drop', (e) => e.preventDefault());

    if (voiceBtn) voiceBtn.addEventListener('click', toggleVoiceRecognition);
    initSpeechRecognition();

    if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggleTheme);
    
    const darkModeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    darkModeMediaQuery.addEventListener('change', (e) => {
        if (!localStorage.getItem('todoAppTheme')) setTheme(e.matches ? 'dark' : 'light');
    });

   const searchInput = document.getElementById('search-input');
if (searchInput) {
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderTasks();
        updateStatsAndUI();
    });
} 
};

// ==================== App Initialization ====================
const initApp = () => {
    applyTheme();
    loadTasks();
    renderTasks();
    updateStatsAndUI();
    initEventListeners();
};

document.addEventListener('DOMContentLoaded', initApp);