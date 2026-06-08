'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';

type Priority = 'low' | 'medium' | 'high';

type Todo = {
  id: string;
  text: string;
  priority: Priority;
  done: boolean;
  createdAt: number;
};

type Filter = 'all' | 'active' | 'done';

/* ─── Helpers ─── */

function loadTodos(): Todo[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('tc_todos');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTodos(todos: Todo[]) {
  try {
    localStorage.setItem('tc_todos', JSON.stringify(todos));
  } catch {}
}

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.round(hrs / 24);
  return `${days}d`;
}

function todayStr(): string {
  return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const PRIORITY_LABEL: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const PRIORITY_ORDER: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/* ─── Component ─── */

export default function Home() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [toasts, setToasts] = useState<string[]>([]);
  const [newId, setNewId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLInputElement>(null);

  // ── Load ──
  useEffect(() => {
    setTodos(loadTodos());
    setLoaded(true);
  }, []);

  // ── Persist ──
  useEffect(() => {
    if (loaded) saveTodos(todos);
  }, [todos, loaded]);

  // ── Edit focus ──
  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus();
      editRef.current.select();
    }
  }, [editingId]);

  // ── Keyboard shortcut ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // ── Toast ──
  const showToast = useCallback((msg: string) => {
    setToasts(prev => [...prev, msg]);
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;
    const id = setTimeout(() => setToasts(prev => prev.slice(1)), 1800);
    return () => clearTimeout(id);
  }, [toasts]);

  // ── Clear new-id animation ──
  useEffect(() => {
    if (!newId) return;
    const id = setTimeout(() => setNewId(null), 300);
    return () => clearTimeout(id);
  }, [newId]);

  // ── CRUD ──
  const addTodo = useCallback(() => {
    const text = input.trim();
    if (!text) return;
    const todo: Todo = {
      id: genId(),
      text,
      priority: 'medium',
      done: false,
      createdAt: Date.now(),
    };
    setTodos(prev => [todo, ...prev]);
    setNewId(todo.id);
    setInput('');
    showToast('Task added');
    inputRef.current?.focus();
  }, [input, showToast]);

  const handleKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') addTodo();
    },
    [addTodo]
  );

  const toggleTodo = useCallback((id: string) => {
    setTodos(prev => prev.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);

  const deleteTodo = useCallback(
    (id: string, text: string) => {
      setTodos(prev => prev.filter(t => t.id !== id));
      const truncated = text.length > 30 ? text.slice(0, 30) + '…' : text;
      showToast(`Deleted: ${truncated}`);
    },
    [showToast]
  );

  const startEdit = useCallback((id: string, text: string) => {
    setEditingId(id);
    setEditText(text);
  }, []);

  const saveEdit = useCallback(() => {
    const text = editText.trim();
    if (!text || !editingId) {
      setEditingId(null);
      return;
    }
    setTodos(prev => prev.map(t => (t.id === editingId ? { ...t, text } : t)));
    showToast('Task updated');
    setEditingId(null);
  }, [editText, editingId, showToast]);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setEditText('');
  }, []);

  const editKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') saveEdit();
      if (e.key === 'Escape') cancelEdit();
    },
    [saveEdit, cancelEdit]
  );

  const setPriority = useCallback((id: string, priority: Priority) => {
    setTodos(prev => prev.map(t => (t.id === id ? { ...t, priority } : t)));
    showToast(`Priority: ${PRIORITY_LABEL[priority]}`);
  }, [showToast]);

  const clearDone = useCallback(() => {
    const count = todos.filter(t => t.done).length;
    if (count === 0) return;
    setTodos(prev => prev.filter(t => !t.done));
    showToast(`Cleared ${count} completed task${count > 1 ? 's' : ''}`);
  }, [todos, showToast]);

  // ── Derived data ──
  const sortedTodos = useMemo(() => {
    return [...todos].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const pa = PRIORITY_ORDER[a.priority];
      const pb = PRIORITY_ORDER[b.priority];
      if (pa !== pb) return pa - pb;
      return b.createdAt - a.createdAt;
    });
  }, [todos]);

  const filteredTodos = useMemo(() => {
    return sortedTodos.filter(t => {
      if (filter === 'active') return !t.done;
      if (filter === 'done') return t.done;
      return true;
    });
  }, [sortedTodos, filter]);

  const doneCount = useMemo(() => todos.filter(t => t.done).length, [todos]);
  const activeCount = todos.length - doneCount;

  const countByFilter: Record<Filter, number> = {
    all: todos.length,
    active: activeCount,
    done: doneCount,
  };

  const filters: Filter[] = ['all', 'active', 'done'];

  return (
    <div className="app">
      {/* ── Header ── */}
      <header>
        <div className="brand">
          <h1>
            <span className="logo-crab">
              <span className="crab-icon">🦀</span>
              todocrab
            </span>
          </h1>
          <p className="subtitle">a tiny task list that works</p>
        </div>
        <div className="kbd-hint" title="Press / to focus input">
          <kbd>/</kbd> quick add
        </div>
      </header>

      {/* ── Stats ── */}
      <div className="stats-bar">
        <div className="stat-pill">
          <span className="dot total" />
          <span>{todos.length} task{todos.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="stat-pill">
          <span className="dot active" />
          <span>{activeCount} left</span>
        </div>
        <div className="stat-pill">
          <span className="dot done" />
          <span>{doneCount} done</span>
        </div>
      </div>

      {/* ── Add Form ── */}
      <div className="add-form">
        <div className="input-wrap">
          <span className="input-icon">⊕</span>
          <input
            ref={inputRef}
            type="text"
            placeholder={`Add a task… (e.g. "Design landing page")`}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
          />
        </div>
        <button className="add-btn" onClick={addTodo} title="Add task (Enter)">
          ↵
        </button>
      </div>

      {/* ── Filters ── */}
      <div className="filters">
        {filters.map(f => (
          <button
            key={f}
            className={filter === f ? 'active' : ''}
            onClick={() => setFilter(f)}
          >
            {f[0].toUpperCase() + f.slice(1)}
            <span className="count">{countByFilter[f]}</span>
          </button>
        ))}
      </div>

      {/* ── Clear done ── */}
      {doneCount > 0 && filter !== 'active' && (
        <div className="clear-done-wrap">
          <button className="clear-btn" onClick={clearDone}>
            ✕ Clear completed ({doneCount})
          </button>
        </div>
      )}

      {/* ── Todo List ── */}
      {loaded && filteredTodos.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            {filter === 'all' ? '📋' : filter === 'active' ? '🎯' : '✅'}
          </div>
          <h3>
            {filter === 'all'
              ? 'Nothing yet'
              : filter === 'active'
              ? 'All done!'
              : 'No completed tasks'}
          </h3>
          <p>
            {filter === 'all'
              ? 'Type above and press Enter to add your first task.'
              : filter === 'active'
              ? 'You completed everything. Take a breath, you earned it.'
              : 'Completed tasks will appear here.'}
          </p>
        </div>
      ) : (
        <ul className="todo-list">
          {filteredTodos.map(todo => (
            <li
              key={todo.id}
              className={`todo-item${todo.done ? ' checked' : ''}${newId === todo.id ? ' new-item' : ''}`}
            >
              {/* Checkbox */}
              <button
                className={`todo-check ${todo.done ? 'done' : ''}`}
                onClick={() => toggleTodo(todo.id)}
                title={todo.done ? 'Mark active' : 'Mark done'}
              >
                {todo.done ? '✓' : ''}
              </button>

              {/* Priority dot */}
              <span className={`priority-dot ${todo.priority}`} title={PRIORITY_LABEL[todo.priority]} />

              {/* Editing vs Display */}
              {editingId === todo.id ? (
                <input
                  ref={editRef}
                  className="todo-edit-input"
                  value={editText}
                  onChange={e => setEditText(e.target.value)}
                  onKeyDown={editKey}
                  onBlur={saveEdit}
                />
              ) : (
                <div className="todo-text-wrap" style={{ flex: 1 }}>
                  <span
                    className={`todo-text ${todo.done ? 'done' : ''}`}
                    onDoubleClick={() => !todo.done && startEdit(todo.id, todo.text)}
                  >
                    {todo.text}
                  </span>
                  <div className="todo-meta">
                    <span className="todo-tag">{PRIORITY_LABEL[todo.priority]}</span>
                    <span className="todo-date">{timeAgo(todo.createdAt)}</span>
                  </div>
                </div>
              )}

              {/* Actions (only when not editing) */}
              {editingId !== todo.id && (
                <div className="todo-actions">
                  <button
                    className="edit-btn"
                    onClick={() => startEdit(todo.id, todo.text)}
                    title="Edit task"
                  >
                    ✎
                  </button>
                  <button
                    className="delete-btn"
                    onClick={() => deleteTodo(todo.id, todo.text)}
                    title="Delete task"
                  >
                    ✕
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* ── Toasts ── */}
      {toasts.length > 0 && (
        <div className="toast-container">
          {toasts.slice(-3).map((msg, i) => (
            <div className="toast" key={i}>
              {msg}
            </div>
          ))}
        </div>
      )}

      {/* ── Footer ── */}
      <footer>
        <a href="https://github.com/masjames" target="_blank" rel="noreferrer">ADIT</a>
        <span className="separator">·</span>
        <a href="https://todocrab.vercel.app" target="_blank" rel="noreferrer">todocrab</a>
        <span className="separator">·</span>
        <span>{todayStr()}</span>
      </footer>
    </div>
  );
}