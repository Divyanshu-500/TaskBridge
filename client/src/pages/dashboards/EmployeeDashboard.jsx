import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { tasksAPI, analyticsAPI } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { formatDistanceToNow, format, isPast } from 'date-fns';
import toast from 'react-hot-toast';
import SubmitTaskModal from '../../components/tasks/SubmitTaskModal';

const StatusBadge = ({ status }) => {
  const styles = {
    todo: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
    in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    in_review: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  };
  const labels = { todo: 'To Do', in_progress: 'In Progress', in_review: 'In Review', completed: 'Completed' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 text-gray-600'}`}>
      {labels[status] || status}
    </span>
  );
};

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submittingTask, setSubmittingTask] = useState(null);

  const fetchTasks = async () => {
    try {
      const [tasksRes, statsRes] = await Promise.all([
        tasksAPI.getAll({ limit: 20 }),
        analyticsAPI.getOverview(),
      ]);
      setTasks(tasksRes.data.tasks || []);
      setStats(statsRes.data);
    } catch {
      toast.error('Failed to load tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTasks(); }, []);

  useEffect(() => {
    if (!socket) return;
    const handler = (data) => {
      setTasks(prev => prev.map(t => t._id === data.task._id ? data.task : t));
    };
    socket.on('task:approved', handler);
    socket.on('task:changes_requested', handler);
    socket.on('task:submitted', handler);
    return () => {
      socket.off('task:approved', handler);
      socket.off('task:changes_requested', handler);
      socket.off('task:submitted', handler);
    };
  }, [socket]);

  const handleSubmit = async (task, { note, hoursLogged }) => {
    try {
      const { data } = await tasksAPI.submit(task._id, { note, hoursLogged });
      setTasks(prev => prev.map(t => t._id === task._id ? data.task : t));
      setSubmittingTask(null);
      toast.success('Task submitted for review!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit task');
    }
  };

  const startTask = async (task) => {
    try {
      const { data } = await tasksAPI.update(task._id, { status: 'in_progress' });
      setTasks(prev => prev.map(t => t._id === task._id ? { ...t, status: 'in_progress' } : t));
      toast.success('Task started!');
    } catch (err) {
      toast.error('Failed to start task');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;
  }

  const getCount = (status) => (stats?.tasksByStatus || []).find(t => t._id === status)?.count || 0;
  const activeTasks = tasks.filter(t => t.status !== 'completed');
  const inReviewTasks = tasks.filter(t => t.status === 'in_review');
  const revisionTasks = tasks.filter(t => t.status === 'in_progress' && t.revisionNote);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400">Welcome back, {user.name}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'To Do', value: getCount('todo'), color: 'text-gray-700 dark:text-gray-200', bg: 'bg-white dark:bg-gray-800' },
          { label: 'In Progress', value: getCount('in_progress'), color: 'text-blue-700', bg: 'bg-blue-50 dark:bg-blue-900/20' },
          { label: 'In Review', value: getCount('in_review'), color: 'text-yellow-700', bg: 'bg-yellow-50 dark:bg-yellow-900/20' },
          { label: 'Completed', value: getCount('completed'), color: 'text-emerald-700', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className={`${bg} rounded-2xl p-4 border border-gray-100 dark:border-gray-700`}>
            <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
            <p className={`text-2xl font-bold ${color} mt-0.5`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Awaiting Review Banner */}
      {inReviewTasks.length > 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">⏳</span>
            <div>
              <p className="font-semibold text-yellow-800 dark:text-yellow-200">
                {inReviewTasks.length} task{inReviewTasks.length > 1 ? 's' : ''} awaiting manager review
              </p>
              <p className="text-sm text-yellow-700 dark:text-yellow-300">Your manager will review and approve or request changes.</p>
            </div>
          </div>
        </div>
      )}

      {/* Revision Requested Banners */}
      {revisionTasks.map(task => (
        <div key={task._id} className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl">🔄</span>
            <div className="flex-1">
              <p className="font-semibold text-orange-800 dark:text-orange-200">Revision Requested: {task.title}</p>
              <p className="text-sm text-orange-700 dark:text-orange-300 mt-1 bg-orange-100 dark:bg-orange-900/30 rounded-lg px-3 py-2">
                "{task.revisionNote}"
              </p>
              <button
                onClick={() => setSubmittingTask(task)}
                className="mt-2 text-sm text-orange-700 dark:text-orange-300 underline hover:no-underline"
              >
                Submit after fixing →
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* Task List */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900 dark:text-white">My Tasks</h3>
          <Link to="/kanban" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline">Kanban view</Link>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          {tasks.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              <p className="text-4xl mb-2">🎯</p>
              <p>No tasks assigned yet.</p>
            </div>
          ) : tasks.map(task => (
            <div key={task._id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link to={`/tasks/${task._id}`} className="text-sm font-medium text-gray-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400">
                      {task.title}
                    </Link>
                    <StatusBadge status={task.status} />
                    {task.rating && <span className="text-xs text-yellow-600">{'⭐'.repeat(task.rating)}</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-gray-500 dark:text-gray-400">
                    <span>📁 {task.projectId?.name}</span>
                    {task.deadline && (
                      <span className={isPast(new Date(task.deadline)) && task.status !== 'completed' ? 'text-red-500 font-medium' : ''}>
                        📅 {format(new Date(task.deadline), 'MMM d')}
                      </span>
                    )}
                    {task.priority && <span className={`capitalize ${task.priority === 'critical' ? 'text-red-500' : task.priority === 'high' ? 'text-orange-500' : ''}`}>🏷️ {task.priority}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {task.status === 'todo' && (
                    <button
                      onClick={() => startTask(task)}
                      className="text-xs px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                    >
                      Start
                    </button>
                  )}
                  {task.status === 'in_progress' && (
                    <button
                      onClick={() => setSubmittingTask(task)}
                      className="text-xs px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
                    >
                      Submit for Review
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <SubmitTaskModal
        task={submittingTask}
        onSubmit={handleSubmit}
        onClose={() => setSubmittingTask(null)}
      />
    </div>
  );
}
