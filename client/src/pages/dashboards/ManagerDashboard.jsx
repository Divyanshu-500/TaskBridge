import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { tasksAPI, analyticsAPI, projectsAPI } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import ApproveConfirmDialog from '../../components/tasks/ApproveConfirmDialog';
import RequestChangesModal from '../../components/tasks/RequestChangesModal';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [pendingTasks, setPendingTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvingTask, setApprovingTask] = useState(null);
  const [rejectingTask, setRejectingTask] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [pendingRes, statsRes, projectsRes] = await Promise.all([
        tasksAPI.getPendingApprovals(),
        analyticsAPI.getOverview(),
        projectsAPI.getAll({ limit: 5 }),
      ]);
      setPendingTasks(pendingRes.data.tasks || []);
      setStats(statsRes.data);
      setProjects(projectsRes.data.projects || []);
    } catch {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Real-time: refresh pending when task submitted
  useEffect(() => {
    if (!socket) return;
    const handler = () => fetchData();
    socket.on('task:submitted', handler);
    return () => socket.off('task:submitted', handler);
  }, [socket, fetchData]);

  const handleApprove = async (task) => {
    try {
      await tasksAPI.approve(task._id);
      toast.success('Task approved!');
      setPendingTasks(prev => prev.filter(t => t._id !== task._id));
      setApprovingTask(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve task');
    }
  };

  const handleRequestChanges = async (task, reason) => {
    try {
      await tasksAPI.requestChanges(task._id, { reason });
      toast.success('Revision requested');
      setPendingTasks(prev => prev.filter(t => t._id !== task._id));
      setRejectingTask(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to request changes');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;
  }

  const getCount = (status) => (stats?.tasksByStatus || []).find(t => t._id === status)?.count || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Manager Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400">Welcome back, {user.name}</p>
        </div>
        <Link to="/projects" className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">
          View Projects
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'My Projects', value: projects.length, icon: '📁', color: 'text-indigo-600' },
          { label: 'In Progress', value: getCount('in_progress'), icon: '⚡', color: 'text-blue-600' },
          { label: 'Pending Review', value: pendingTasks.length, icon: '⏳', color: 'text-yellow-600' },
          { label: 'Completed', value: getCount('completed'), icon: '✅', color: 'text-emerald-600' },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-2xl">{icon}</span>
              <span className={`text-2xl font-bold ${color}`}>{value}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Pending Approvals */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-gray-900 dark:text-white">Pending Approvals</h3>
            {pendingTasks.length > 0 && (
              <span className="bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300 text-xs font-bold px-2 py-0.5 rounded-full">
                {pendingTasks.length}
              </span>
            )}
          </div>
        </div>
        {pendingTasks.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-4xl mb-2">🎉</p>
            <p className="text-gray-500 dark:text-gray-400">No pending approvals. All caught up!</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {pendingTasks.map(task => (
              <div key={task._id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <Link to={`/tasks/${task._id}`} className="font-medium text-gray-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 text-sm">
                      {task.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-gray-500 dark:text-gray-400">
                      <span>👤 {task.assignedTo?.name}</span>
                      <span>📁 {task.projectId?.name}</span>
                      <span>⏱️ {task.hoursLogged || 0}h logged</span>
                      <span>🕐 {task.latestSubmission?.submittedAt ? formatDistanceToNow(new Date(task.latestSubmission.submittedAt), { addSuffix: true }) : 'recently'}</span>
                    </div>
                    {task.latestSubmission?.note && (
                      <p className="mt-2 text-xs text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg px-3 py-2 italic">
                        "{task.latestSubmission.note}"
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setRejectingTask(task)}
                      className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors font-medium"
                    >
                      Request Changes
                    </button>
                    <button
                      onClick={() => setApprovingTask(task)}
                      className="px-3 py-1.5 text-xs bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium"
                    >
                      Approve
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* My Projects */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900 dark:text-white">My Projects</h3>
          <Link to="/projects" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline">View all</Link>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          {projects.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400 text-sm">No projects assigned yet.</div>
          ) : projects.map(p => (
            <Link key={p._id} to={`/projects/${p._id}`} className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{p.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{p.description || 'No description'}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-20 bg-gray-200 dark:bg-gray-600 rounded-full h-1.5">
                  <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${p.progress || 0}%` }}></div>
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-400">{p.progress || 0}%</span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Approve Confirm Dialog */}
      <ApproveConfirmDialog
        task={approvingTask}
        onConfirm={() => handleApprove(approvingTask)}
        onCancel={() => setApprovingTask(null)}
      />

      {/* Request Changes Modal */}
      <RequestChangesModal
        task={rejectingTask}
        onSubmit={(reason) => handleRequestChanges(rejectingTask, reason)}
        onClose={() => setRejectingTask(null)}
      />
    </div>
  );
}
