import { useState, useEffect } from 'react';
import { auditAPI } from '../api';
import { format, formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const ACTION_ICONS = {
  user_created: '👤',
  user_updated: '✏️',
  user_deactivated: '🚫',
  user_activated: '✅',
  project_created: '📁',
  project_updated: '✏️',
  project_deleted: '🗑️',
  task_created: '📝',
  task_updated: '✏️',
  task_deleted: '🗑️',
  task_submitted: '📤',
  task_approved: '✅',
  task_changes_requested: '🔄',
  task_status_changed: '🔀',
  task_rated: '⭐',
  comment_added: '💬',
  file_uploaded: '📎',
  org_branding_updated: '🎨',
  password_changed: '🔑',
  user_login: '🔐',
};

const ACTION_COLORS = {
  task_submitted: 'bg-blue-100 text-blue-700',
  task_approved: 'bg-emerald-100 text-emerald-700',
  task_changes_requested: 'bg-orange-100 text-orange-700',
  task_deleted: 'bg-red-100 text-red-700',
  project_deleted: 'bg-red-100 text-red-700',
  user_deactivated: 'bg-red-100 text-red-700',
  user_login: 'bg-gray-100 text-gray-700',
};

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ action: '', actorRole: '' });
  const LIMIT = 20;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const { data } = await auditAPI.getLogs({
        page,
        limit: LIMIT,
        ...(filter.action && { action: filter.action }),
        ...(filter.actorRole && { actorRole: filter.actorRole }),
      });
      setLogs(data.logs || []);
      setTotal(data.total || 0);
    } catch {
      toast.error('Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(); }, [page, filter]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Audit Log</h1>
        <p className="text-gray-500 dark:text-gray-400">Track all actions taken in your organization</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          value={filter.action}
          onChange={e => { setFilter(f => ({ ...f, action: e.target.value })); setPage(1); }}
          className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
        >
          <option value="">All Actions</option>
          {Object.keys(ACTION_ICONS).map(a => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
        </select>
        <select
          value={filter.actorRole}
          onChange={e => { setFilter(f => ({ ...f, actorRole: e.target.value })); setPage(1); }}
          className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
        >
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="employee">Employee</option>
        </select>
        <span className="flex items-center text-sm text-gray-500 dark:text-gray-400">{total} total entries</span>
      </div>

      {/* Log table */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-gray-500 dark:text-gray-400">
            <p className="text-4xl mb-2">📋</p>
            <p>No audit logs found.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {logs.map(log => (
              <div key={log._id} className="flex items-start gap-4 p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                <div className="text-xl shrink-0 mt-0.5">{ACTION_ICONS[log.action] || '📌'}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ACTION_COLORS[log.action] || 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'}`}>
                      {log.action?.replace(/_/g, ' ')}
                    </span>
                    {log.targetName && (
                      <span className="text-sm text-gray-900 dark:text-white font-medium truncate">{log.targetName}</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">
                    <span className="font-medium text-gray-800 dark:text-gray-200">{log.actorName}</span>
                    <span className="ml-1 text-xs text-gray-400 dark:text-gray-500 capitalize">({log.actorRole})</span>
                  </p>
                  {log.details && Object.keys(log.details).length > 0 && (
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                      {JSON.stringify(log.details, null, 0).substring(0, 120)}
                    </p>
                  )}
                </div>
                <div className="text-xs text-gray-400 dark:text-gray-500 shrink-0 text-right">
                  <p>{formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}</p>
                  <p className="mt-0.5">{format(new Date(log.createdAt), 'MMM d, HH:mm')}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">Page {page} of {totalPages}</p>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium disabled:opacity-50 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">Previous</button>
            <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium disabled:opacity-50 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
