import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchAPI } from '../../api';
import { useDebounce } from '../../hooks/useDebounce';

const statusColors = {
  todo: 'text-gray-500',
  in_progress: 'text-blue-500',
  in_review: 'text-yellow-500',
  completed: 'text-green-500',
  cancelled: 'text-red-500',
};

export default function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const debouncedQuery = useDebounce(query, 300);

  useEffect(() => {
    if (debouncedQuery.length < 2) { setResults(null); return; }
    setLoading(true);
    searchAPI.global(debouncedQuery)
      .then(({ data }) => { setResults(data); setOpen(true); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [debouncedQuery]);

  useEffect(() => {
    const handler = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = (type, id) => {
    const paths = { task: `/tasks/${id}`, project: `/projects/${id}`, user: `/team` };
    navigate(paths[type] || '/');
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results && setOpen(true)}
          placeholder="Search tasks, projects, users..."
          className="input pl-9 pr-4 text-sm"
        />
        {loading && <span className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin">⟳</span>}
      </div>

      {open && results && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 z-50 max-h-96 overflow-y-auto">
          {results.total === 0 ? (
            <div className="p-4 text-sm text-gray-500 text-center">No results found for "{query}"</div>
          ) : (
            <>
              {results.tasks.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b dark:border-gray-700">Tasks</div>
                  {results.tasks.map((task) => (
                    <button key={task._id} onClick={() => handleSelect('task', task._id)} className="w-full px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 text-left flex items-center gap-3">
                      <span className="text-lg">✅</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <p className="text-xs text-gray-500">{task.projectId?.name}</p>
                      </div>
                      <span className={`text-xs ${statusColors[task.status]}`}>{task.status.replace('_', ' ')}</span>
                    </button>
                  ))}
                </div>
              )}
              {results.projects.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b dark:border-gray-700">Projects</div>
                  {results.projects.map((project) => (
                    <button key={project._id} onClick={() => handleSelect('project', project._id)} className="w-full px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 text-left flex items-center gap-3">
                      <span className="text-lg">📁</span>
                      <p className="text-sm font-medium">{project.name}</p>
                    </button>
                  ))}
                </div>
              )}
              {results.users.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b dark:border-gray-700">Users</div>
                  {results.users.map((user) => (
                    <button key={user._id} onClick={() => handleSelect('user', user._id)} className="w-full px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 text-left flex items-center gap-3">
                      <div className="w-7 h-7 bg-indigo-100 rounded-full flex items-center justify-center text-xs font-bold text-indigo-600">{user.name.charAt(0)}</div>
                      <div>
                        <p className="text-sm font-medium">{user.name}</p>
                        <p className="text-xs text-gray-500 capitalize">{user.role}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
