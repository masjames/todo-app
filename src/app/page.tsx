'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

type Todo = {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
};

type Filter = 'all' | 'active' | 'done';

function loadTodos(): Todo[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('todos');
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Todo[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTodos(todos: Todo[]) {
  try {
    localStorage.setItem('todos', JSON.stringify(todos));
  } catch {}
}

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export default function Home() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLInputElement>(null);

  // Load from localStorage on mount
  useEffect(() => {
    setTodos(loadTodos());
    setLoaded(true);
  }, []);

  // Persist to localStorage on change
  useEffect(() => {
    if (loaded) saveTodos(todos);
  }, [todos, loaded]);

  // Auto-focus edit input
  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus();
      editRef.current.select();
    }
  }, [editingId]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  const addTodo = useCallback(() => {
    const text = input.trim();
    if (!text) return;
    setTodos(prev => [
      { id: genId(), text, done: false, createdAt: Date.now() },
      ...prev,
    ]);
    setInput('');
    showToast('Task added');
    inputRef.current?.focus();
  }, [input, showToast]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') addTodo();
  };

  const toggleTodo = useCallback((id: string) => {
    setTodos(prev => prev.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);

  const deleteTodo = useCallback(
    (id: string, text: string) => {
      setTodos(prev => prev.filter(t => t.id !== id));
      const truncated = text.length > 28 ? text.slice(0, 28) + '…' : text;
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

  const editKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') saveEdit();
    if (e.key === 'Escape') cancelEdit();
  };

  const clearDone = useCallback(() => {
    setTodos(prev => prev.filter(t => !t.done));
    showToast('Cleared completed tasks');
  }, [showToast]);

  const filteredTodos = todos.filter(t => {
    if (filter === 'active') return !t.done;
    if (filter === 'done') return t.done;
    return true;
  });

  const doneCount = todos.filter(t => t.done).length;
  const activeCount = todos.length - doneCount;

  return (
    <div className="app">
      <header>
        <h1>
          todo<span>crab</span>
        </h1>
        <p>a tiny task list that works</p>
      </header>

      <div className="stats">
        <span>{todos.length} tasks</span>
        <span>{activeCount} left</span>
      </div>

      <div className="add-form">
        <input
          ref={inputRef}
          type="text"
          placeholder="What needs doing?"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
        />
        <button onClick={addTodo} title="Add task">
          +
        </button>
      </div>

      <div className="filters">
        {(['all', 'active', 'done'] as Filter[]).map(f => (
          <button
            key={f}
            className={filter === f ? 'active' : ''}
            onClick={() => setFilter(f)}
          >
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {doneCount > 0 && filter !== 'active' && (
        <div style={{ textAlign: 'right', marginBottom: '0.75rem' }}>
          <button
            onClick={clearDone}
            className="clear-btn"
          >
            Clear completed ({doneCount})
          </button>
        </div>
      )}

      {loaded && filteredTodos.length === 0 ? (
        <div className="empty-state">
          <div className="icon">
            {filter === 'all' ? '📋' : filter === 'active' ? '🎯' : '✅'}
          </div>
          <p>
            {filter === 'all'
              ? 'No tasks yet. Add one above!'
              : filter === 'active'
              ? 'No active tasks. You are free!'
              : 'No completed tasks yet.'}
          </p>
        </div>
      ) : (
        <ul className="todo-list">
          {filteredTodos.map(todo => (
            <li key={todo.id} className="todo-item">
              <button
                className={`todo-check ${todo.done ? 'done' : ''}`}
                onClick={() => toggleTodo(todo.id)}
                title={todo.done ? 'Mark active' : 'Mark done'}
              >
                {todo.done ? '✓' : ''}
              </button>

              {editingId === todo.id ? (
                <input
                  ref={editRef}
                  className="todo-text editing"
                  value={editText}
                  onChange={e => setEditText(e.target.value)}
                  onKeyDown={editKey}
                  onBlur={saveEdit}
                />
              ) : (
                <span
                  className={`todo-text ${todo.done ? 'done' : ''}`}
                  onDoubleClick={() => !todo.done && startEdit(todo.id, todo.text)}
                >
                  {todo.text}
                </span>
              )}

              {editingId !== todo.id && (
                <div className="todo-actions">
                  <button
                    className="edit-btn"
                    onClick={() => startEdit(todo.id, todo.text)}
                    title="Edit"
                  >
                    ✎
                  </button>
                  <button
                    className="delete-btn"
                    onClick={() => deleteTodo(todo.id, todo.text)}
                    title="Delete"
                  >
                    ✕
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {toast && <div className="toast">{toast}</div>}

      <footer>
        Made by{' '}
        <a href="https://github.com/masjames" target="_blank" rel="noreferrer">
          ADIT
        </a>{' '}
        · <a href="https://todocrab.vercel.app">todocrab</a>
      </footer>
    </div>
  );
}