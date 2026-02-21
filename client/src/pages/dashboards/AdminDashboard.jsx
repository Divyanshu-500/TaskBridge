import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { analyticsAPI, usersAPI, projectsAPI, tasksAPI } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const StatCard = ({ label, value, icon, color, link }) => (
  <Link to={link || '#'} className={`block bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 hover:shadow-md transition-shadow`}>
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</p>
        <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
      </div>
      <div className={`text-4xl opacity-80`}>{icon}</div>
    </div>
  </Link>
);

export default function AdminDashboard() {
  const { user, organization } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentProjects, setRecentProjects] = useState([]);
  const [recentUsers, setRecentUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      analyticsAPI.getOverview(),
      projectsAPI.getAll({ limit: 5 }),
      usersAPI.getAll({ limit: 5 }),
    ])
      .then(([statsRes, projectsRes, usersRes]) => {
        setStats(statsRes.data);
        setRecentProjects(projectsRes.data.projects || []);
        setRecentUsers(usersRes.data.users || []);
      })
      .catch(() => toast.error('Failed to load dashboard data'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const tasksByStatus = stats?.tasksByStatus || [];
  const getCount = (status) => tasksByStatus.find(t => t._id === status)?.count || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400">Welcome back, {user.name} · {organization?.name}</p>
        </div>
        <div className="flex gap-3">
          <Link to="/users" className="px-4 py-2 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
            + Add User
          </Link>
          <Link to="/projects" className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">
            + New Project
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Users" value={stats?.additionalStats?.totalUsers || 0} icon="👥" color="text-indigo-600" link="/users" />
        <StatCard label="Active Projects" value={stats?.additionalStats?.activeProjects || 0} icon="📁" color="text-emerald-600" link="/projects" />
        <StatCard label="Total Tasks" value={stats?.totalTasks || 0} icon="✅" color="text-blue-600" link="/kanban" />
        <StatCard label="Completed This Month" value={stats?.completedThisMonth || 0} icon="🏆" color="text-purple-600" link="/analytics" />
      </div>

      {/* Task Status Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'To Do', status: 'todo', color: 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300' },
          { label: 'In Progress', status: 'in_progress', color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' },
          { label: 'In Review', status: 'in_review', color: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300' },
          { label: 'Completed', status: 'completed', color: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300' },
        ].map(({ label, status, color }) => (
          <div key={status} className={`rounded-xl px-4 py-3 ${color}`}>
            <p className="text-xs font-medium opacity-75">{label}</p>
            <p className="text-2xl font-bold">{getCount(status)}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Projects */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 dark:text-white">Recent Projects</h3>
            <Link to="/projects" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {recentProjects.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400 text-sm text-center py-4">No projects yet. <Link to="/projects" className="text-indigo-600 underline">Create one</Link></p>
            ) : recentProjects.map(p => (
              <Link key={p._id} to={`/projects/${p._id}`} className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{p.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{p.assignedManagerId?.name || 'Unassigned'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-16 bg-gray-200 dark:bg-gray-600 rounded-full h-1.5">
                    <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${p.progress || 0}%` }}></div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    p.status === 'active' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' :
                    p.status === 'completed' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                  }`}>{p.status}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent Team Members */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 dark:text-white">Team Members</h3>
            <Link to="/users" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline">Manage</Link>
          </div>
          <div className="space-y-3">
            {recentUsers.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400 text-sm text-center py-4">No team members yet.</p>
            ) : recentUsers.map(u => (
              <div key={u._id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700">
                <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-sm font-medium text-indigo-600 dark:text-indigo-400 shrink-0">
                  {u.name?.[0]?.toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{u.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{u.email}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                  u.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                  u.role === 'manager' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                }`}>{u.role}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { to: '/analytics', label: 'View Analytics', icon: '📊' },
          { to: '/audit', label: 'Audit Log', icon: '🔍' },
          { to: '/organization', label: 'Organization Settings', icon: '⚙️' },
          { to: '/kanban', label: 'Kanban Board', icon: '📋' },
        ].map(({ to, label, icon }) => (
          <Link key={to} to={to} className="flex items-center gap-3 p-4 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800 transition-all">
            <span className="text-xl">{icon}</span>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
