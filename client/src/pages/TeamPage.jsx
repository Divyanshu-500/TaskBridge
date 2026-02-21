import { useState, useEffect } from 'react';
import { usersAPI } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

export default function TeamPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    usersAPI.getAll({ limit: 100 })
      .then(({ data }) => setUsers(data.users || []))
      .catch(() => toast.error('Failed to load team'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Team</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {users.map(u => (
          <div key={u._id} className="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-base font-bold text-indigo-600 dark:text-indigo-400">
                {u.name?.[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 dark:text-white truncate">{u.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{u.email}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize shrink-0 ${
                u.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                u.role === 'manager' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
              }`}>{u.role}</span>
            </div>
            {u.managerId && (
              <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">Manager: {u.managerId?.name || '—'}</p>
            )}
            <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
              Joined {format(new Date(u.createdAt), 'MMM d, yyyy')}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
