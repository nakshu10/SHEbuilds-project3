const PAGE_SIZE = 8;
const state = { status: '', priority: '', search: '', sort: 'latest', page: 1, totalPages: 0, editingTask: null };
const elements = {
  list: document.querySelector('#taskList'),
  pagination: document.querySelector('#pagination'),
  modal: document.querySelector('#taskModal'),
  form: document.querySelector('#taskForm'),
  toast: document.querySelector('#toast'),
  connection: document.querySelector('#connectionStatus'),
};
let searchTimer;
let toastTimer;

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || 'Something went wrong. Please try again.');
  return payload;
}

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle('error', isError);
  elements.toast.classList.add('visible');
  toastTimer = setTimeout(() => elements.toast.classList.remove('visible'), 3200);
}

function setConnection(isConnected) {
  elements.connection.classList.toggle('connected', isConnected);
  elements.connection.classList.toggle('disconnected', !isConnected);
  elements.connection.innerHTML = `<i></i> ${isConnected ? 'Connected to your workspace' : 'Cannot reach the API'}`;
}

function getTaskQuery() {
  const params = new URLSearchParams({
    page: String(state.page),
    limit: String(PAGE_SIZE),
    sort: state.sort,
  });
  if (state.status) params.set('status', state.status);
  if (state.priority) params.set('priority', state.priority);
  if (state.search) params.set('search', state.search);
  return params;
}

function statusClass(status) {
  return status.toLowerCase().replace(/\s+/g, '-');
}

function formatDueDate(value) {
  if (!value) return { text: 'No due date', overdue: false };
  const dateOnly = String(value).slice(0, 10);
  const [year, month, day] = dateOnly.split('-').map(Number);
  const due = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return {
    text: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(due),
    overdue: due < today,
  };
}

function taskMarkup(task, index) {
  const due = formatDueDate(task.dueDate);
  const description = task.description
    ? `<p class="task-description">${escapeHtml(task.description)}</p>`
    : '';
  return `
    <article class="task-row ${task.status === 'Completed' ? 'is-completed' : ''}" style="animation-delay:${Math.min(index * 25, 150)}ms">
      <div class="task-main">
        <input class="task-check" type="checkbox" data-complete="${escapeHtml(task._id)}" aria-label="${task.status === 'Completed' ? 'Mark incomplete' : 'Mark completed'}: ${escapeHtml(task.title)}" ${task.status === 'Completed' ? 'checked' : ''}>
        <div class="task-copy"><h3 class="task-title" title="${escapeHtml(task.title)}">${escapeHtml(task.title)}</h3>${description}</div>
      </div>
      <span class="task-due ${due.overdue && task.status !== 'Completed' ? 'overdue' : ''}">${due.text}</span>
      <span class="status-pill status-${statusClass(task.status)}">${escapeHtml(task.status)}</span>
      <span class="priority-pill priority-${task.priority.toLowerCase()}">${escapeHtml(task.priority)}</span>
      <div class="task-actions">
        <button class="task-action" data-edit="${escapeHtml(task._id)}" type="button" aria-label="Edit ${escapeHtml(task.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l4.4-1 10.1-10.1a2.1 2.1 0 0 0-3-3L5.4 16 4 20Z"/></svg></button>
        <button class="task-action delete" data-delete="${escapeHtml(task._id)}" type="button" aria-label="Delete ${escapeHtml(task.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg></button>
      </div>
    </article>`;
}

function renderPagination() {
  const { page, totalPages } = state;
  if (totalPages <= 1) {
    elements.pagination.innerHTML = '';
    return;
  }
  const buttons = [];
  buttons.push(`<button class="page-button" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>`);
  for (let number = 1; number <= totalPages; number += 1) {
    buttons.push(`<button class="page-button ${number === page ? 'current' : ''}" data-page="${number}" aria-label="Page ${number}" ${number === page ? 'aria-current="page"' : ''}>${number}</button>`);
  }
  buttons.push(`<button class="page-button" data-page="${page + 1}" ${page === totalPages ? 'disabled' : ''} aria-label="Next page">›</button>`);
  elements.pagination.innerHTML = buttons.join('');
}

function renderEmptyState() {
  const isFiltering = Boolean(state.status || state.priority || state.search);
  elements.list.innerHTML = `
    <div class="empty-state">
      <div class="empty-illustration">${isFiltering ? '⌕' : '✳'}</div>
      <strong>${isFiltering ? 'Nothing matches just yet' : 'A fresh page, full of possibility'}</strong>
      <span>${isFiltering ? 'Try another search or clear a filter.' : 'Add your first task and start small.'}</span>
      ${isFiltering ? '<button data-clear-filters type="button">Clear filters</button>' : '<button data-new-task type="button">Add your first task</button>'}
    </div>`;
}

async function loadStats() {
  const { data } = await api('/api/tasks/stats');
  document.querySelector('#totalCount').textContent = data.total;
  document.querySelector('#pendingCount').textContent = data.pending;
  document.querySelector('#progressCount').textContent = data.inProgress;
  document.querySelector('#completedCount').textContent = data.completed;
  document.querySelector('#navTaskCount').textContent = data.total;
}

async function loadTasks() {
  elements.list.innerHTML = '<div class="loading-state"><span class="loader"></span><span>Getting your task space ready...</span></div>';
  try {
    const { data, pagination } = await api(`/api/tasks?${getTaskQuery()}`);
    if (pagination.totalPages > 0 && state.page > pagination.totalPages) {
      state.page = pagination.totalPages;
      return loadTasks();
    }
    state.totalPages = pagination.totalPages;
    document.querySelector('#resultCount').textContent = pagination.total;
    elements.list.innerHTML = data.length ? data.map(taskMarkup).join('') : '';
    if (!data.length) renderEmptyState();
    renderPagination();
    setConnection(true);
  } catch (error) {
    elements.list.innerHTML = `<div class="empty-state"><div class="empty-illustration">!</div><strong>We couldn’t load your tasks</strong><span>${escapeHtml(error.message)}</span><button data-retry type="button">Try again</button></div>`;
    setConnection(false);
  }
}

async function refreshDashboard() {
  await Promise.all([loadTasks(), loadStats().catch((error) => showToast(error.message, true))]);
}

function openModal(task = null) {
  state.editingTask = task;
  elements.form.reset();
  document.querySelector('#formError').textContent = '';
  document.querySelector('#modalTitle').textContent = task ? 'A little update' : 'A new little win';
  document.querySelector('#submitLabel').textContent = task ? 'Save changes' : 'Add to my list';
  document.querySelector('#statusField').hidden = !task;
  if (task) {
    document.querySelector('#taskTitle').value = task.title;
    document.querySelector('#taskDescription').value = task.description || '';
    document.querySelector('#taskPriority').value = task.priority;
    document.querySelector('#taskStatus').value = task.status;
    document.querySelector('#taskDueDate').value = task.dueDate ? String(task.dueDate).slice(0, 10) : '';
  }
  elements.modal.hidden = false;
  document.body.style.overflow = 'hidden';
  document.querySelector('#taskTitle').focus();
}

function closeModal() {
  elements.modal.hidden = true;
  document.body.style.overflow = '';
  state.editingTask = null;
}

async function fetchTask(id) {
  const { data } = await api(`/api/tasks/${encodeURIComponent(id)}`);
  return data;
}

function setStatusFilter(status) {
  state.status = status;
  state.page = 1;
  document.querySelectorAll('.filter-chip').forEach((button) => {
    button.classList.toggle('selected', button.dataset.status === status);
  });
  document.querySelectorAll('[data-status-nav]').forEach((button) => {
    button.classList.toggle('active', button.dataset.statusNav === status);
  });
  document.querySelector('#allTasksNav').classList.toggle('active', !status);
  const label = status || 'All tasks';
  document.querySelector('#breadcrumbCurrent').textContent = label;
  document.querySelector('#listTitle').textContent = status ? `${status} tasks` : 'Your tasks';
  loadTasks();
}

document.querySelector('#todayLabel').textContent = new Intl.DateTimeFormat(undefined, {
  weekday: 'short', month: 'short', day: 'numeric',
}).format(new Date());

document.querySelector('#addTaskButton').addEventListener('click', () => openModal());
document.querySelector('#closeModalButton').addEventListener('click', closeModal);
document.querySelector('#cancelModalButton').addEventListener('click', closeModal);
elements.modal.addEventListener('click', (event) => {
  if (event.target === elements.modal) closeModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !elements.modal.hidden) closeModal();
  if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    document.querySelector('#searchInput').focus();
  }
});

document.querySelector('#allTasksNav').addEventListener('click', () => setStatusFilter(''));
document.querySelectorAll('[data-status-nav]').forEach((button) => {
  button.addEventListener('click', () => setStatusFilter(button.dataset.statusNav));
});
document.querySelectorAll('.filter-chip').forEach((button) => {
  button.addEventListener('click', () => setStatusFilter(button.dataset.status));
});

document.querySelector('#searchInput').addEventListener('input', (event) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = event.target.value.trim();
    state.page = 1;
    loadTasks();
  }, 250);
});
document.querySelector('#priorityFilter').addEventListener('change', (event) => {
  state.priority = event.target.value;
  state.page = 1;
  loadTasks();
});
document.querySelector('#sortSelect').addEventListener('change', (event) => {
  state.sort = event.target.value;
  state.page = 1;
  loadTasks();
});
elements.pagination.addEventListener('click', (event) => {
  const button = event.target.closest('[data-page]');
  if (!button || button.disabled) return;
  state.page = Number(button.dataset.page);
  loadTasks();
});

elements.list.addEventListener('click', async (event) => {
  if (event.target.closest('[data-new-task]')) return openModal();
  if (event.target.closest('[data-retry]')) return refreshDashboard();
  if (event.target.closest('[data-clear-filters]')) {
    document.querySelector('#searchInput').value = '';
    document.querySelector('#priorityFilter').value = '';
    state.search = '';
    state.priority = '';
    setStatusFilter('');
    return;
  }
  const editButton = event.target.closest('[data-edit]');
  if (editButton) {
    try { openModal(await fetchTask(editButton.dataset.edit)); } catch (error) { showToast(error.message, true); }
    return;
  }
  const deleteButton = event.target.closest('[data-delete]');
  if (deleteButton) {
    if (!window.confirm('Delete this task? This can’t be undone.')) return;
    try {
      const result = await api(`/api/tasks/${encodeURIComponent(deleteButton.dataset.delete)}`, { method: 'DELETE' });
      showToast(result.message);
      await refreshDashboard();
    } catch (error) { showToast(error.message, true); }
  }
});

elements.list.addEventListener('change', async (event) => {
  const checkbox = event.target.closest('[data-complete]');
  if (!checkbox) return;
  checkbox.disabled = true;
  try {
    const status = checkbox.checked ? 'Completed' : 'Pending';
    await api(`/api/tasks/${encodeURIComponent(checkbox.dataset.complete)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast(checkbox.checked ? 'Nicely done — task completed!' : 'Task moved back to pending.');
    await refreshDashboard();
  } catch (error) {
    checkbox.checked = !checkbox.checked;
    checkbox.disabled = false;
    showToast(error.message, true);
  }
});

elements.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = document.querySelector('#taskTitle').value.trim();
  if (!title) {
    document.querySelector('#formError').textContent = 'Please give your task a name.';
    return;
  }
  const body = {
    title,
    description: document.querySelector('#taskDescription').value.trim(),
    priority: document.querySelector('#taskPriority').value,
    dueDate: document.querySelector('#taskDueDate').value || null,
  };
  if (state.editingTask) body.status = document.querySelector('#taskStatus').value;
  const submitButton = elements.form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  document.querySelector('#formError').textContent = '';
  try {
    const editing = Boolean(state.editingTask);
    const path = editing ? `/api/tasks/${encodeURIComponent(state.editingTask._id)}` : '/api/tasks';
    const result = await api(path, {
      method: editing ? 'PATCH' : 'POST',
      body: JSON.stringify(body),
    });
    closeModal();
    showToast(result.message);
    state.page = 1;
    await refreshDashboard();
  } catch (error) {
    document.querySelector('#formError').textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelector('#menuButton').addEventListener('click', () => {
  document.querySelector('.sidebar').classList.toggle('open');
});
document.querySelectorAll('.nav-link').forEach((button) => {
  button.addEventListener('click', () => document.querySelector('.sidebar').classList.remove('open'));
});

refreshDashboard();
