import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { projectsAPI, tasksAPI, usersAPI } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { format, isPast } from 'date-fns';
import toast from 'react-hot-toast';

const StatusBadge = ({ status }) => {
  const s = {
    todo: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
    in_progress: 'bg-blue-100 text-blue-700',
    in_review: 'bg-yellow-100 text-yellow-700',
    completed: 'bg-emerald-100 text-emerald-700',
  };
  const labels = { todo: 'To Do', in_progress: 'In Progress', in_review: 'In Review', completed: 'Completed' };
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s[status]}`}>{labels[status] || status}</span>;
};

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [creating, setCreating] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '', description: '', assignedTo: '', priority: 'medium', deadline: '', estimatedHours: ''
  });

  useEffect(() => {
    Promise.all([
      projectsAPI.getOne(id),
      tasksAPI.getAll({ projectId: id, limit: 100 }),
    ])
      .then(([projRes, tasksRes]) => {
        setProject(projRes.data.project);
        setTasks(tasksRes.data.tasks || []);
      })
      .catch(() => {
        toast.error('Failed to load project');
        navigate('/projects');
      })
      .finally(() => setLoading(false));

    if (user.role !== 'employee') {
      usersAPI.getAll({ role: 'employee', limit: 100 })
        .then(({ data }) => setEmployees(data.users || []))
        .catch(() => {});
    }
  }, [id]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { data } = await tasksAPI.create({
        projectId: id,
        title: taskForm.title,
        description: taskForm.description,
        assignedTo: taskForm.assignedTo,
        priority: taskForm.priority,
        deadline: taskForm.deadline || undefined,
        estimatedHours: parseFloat(taskForm.estimatedHours) || 0,
      });
      setTasks(prev => [data.task, ...prev]);
      setShowCreateTask(false);
      setTaskForm({ title: '', description: '', assignedTo: '', priority: 'medium', deadline: '', estimatedHours: '' });
      toast.success('Task created!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;
  if (!project) return null;

  const statusCounts = tasks.reduce((acc, t) => { acc[t.status] = (acc[t.status] || 0) + 1; return acc; }, {});

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 mb-3">
          <Link to="/projects" className="hover:text-indigo-600 dark:hover:text-indigo-400">Projects</Link>
          <span>/</span>
          <span className="text-gray-900 dark:text-white">{project.name}</span>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{project.name}</h1>
            {project.description && <p className="text-gray-500 dark:text-gray-400 mt-1">{project.description}</p>}
            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm">
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                project.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                project.status === 'completed' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
              }`}>{project.status}</span>
              <span className="text-gray-500 dark:text-gray-400">Manager: {project.assignedManagerId?.name}</span>
              {project.deadline && (
                <span className={`text-gray-500 dark:text-gray-400 ${isPast(new Date(project.deadline)) && project.status !== 'completed' ? 'text-red-500' : ''}`}>
                  Deadline: {format(new Date(project.deadline), 'MMM d, yyyy')}
                </span>
              )}
            </div>
          </div>
          {(user.role === 'manager' || user.role === 'admin') && (
            <button
              onClick={() => setShowCreateTask(true)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors shrink-0"
            >
              + Create Task
            </button>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
            <span>Progress</span>
            <span>{project.progress || 0}%</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div className="bg-indigo-600 h-2 rounded-full transition-all" style={{ width: `${project.progress || 0}%` }}></div>
          </div>
        </div>
      </div>

      {/* Status summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {['todo', 'in_progress', 'in_review', 'completed'].map(s => (
          <div key={s} className="bg-white dark:bg-gray-800 rounded-xl p-3 border border-gray-100 dark:border-gray-700 text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">{s.replace('_', ' ')}</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{statusCounts[s] || 0}</p>
          </div>
        ))}
      </div>

      {/* Create Task Modal */}
      {showCreateTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white">Create Task</h3>
              <button onClick={() => setShowCreateTask(false)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
            </div>
            <form onSubmit={handleCreateTask} className="p-6 space-y-4">
              <input
                type="text" required
                value={taskForm.title}
                onChange={e => setTaskForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Task title *"
                className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              <textarea
                rows={3}
                value={taskForm.description}
                onChange={e => setTaskForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Description (optional)"
                className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Assign to *</label>
                  <select
                    required
                    value={taskForm.assignedTo}
                    onChange={e => setTaskForm(f => ({ ...f, assignedTo: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                  >
                    <option value="">Select employee</option>
                    {employees.map(e => <option key={e._id} value={e._id}>{e.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={e => setTaskForm(f => ({ ...f, priority: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                  >
                    {['low', 'medium', 'high', 'critical'].map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Deadline</label>
                  <input type="date"
                    value={taskForm.deadline}
                    onChange={e => setTaskForm(f => ({ ...f, deadline: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Estimated Hours</label>
                  <input type="number" min="0" step="0.5"
                    value={taskForm.estimatedHours}
                    onChange={e => setTaskForm(f => ({ ...f, estimatedHours: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateTask(false)} className="flex-1 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 font-medium">Cancel</button>
                <button type="submit" disabled={creating} className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-60 font-medium">{creating ? 'Creating...' : 'Create Task'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tasks List */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white">Tasks ({tasks.length})</h3>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          {tasks.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              <p className="text-3xl mb-2">📝</p>
              <p>No tasks yet. {(user.role === 'manager' || user.role === 'admin') && <button onClick={() => setShowCreateTask(true)} className="text-indigo-600 underline">Create the first task</button>}</p>
            </div>
          ) : tasks.map(task => (
            <Link key={task._id} to={`/tasks/${task._id}`} className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{task.title}</span>
                  <StatusBadge status={task.status} />
                  {task.priority === 'critical' && <span className="text-xs text-red-600 font-medium">🔥 Critical</span>}
                  {task.priority === 'high' && <span className="text-xs text-orange-600 font-medium">⚡ High</span>}
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs text-gray-500 dark:text-gray-400">
                  <span>{task.assignedTo?.name}</span>
                  {task.deadline && <span className={isPast(new Date(task.deadline)) && task.status !== 'completed' ? 'text-red-500' : ''}>📅 {format(new Date(task.deadline), 'MMM d')}</span>}
                  {task.rating && <span className="text-yellow-500">{'⭐'.repeat(task.rating)}</span>}
                </div>
              </div>
              <div className="text-gray-400 dark:text-gray-500 ml-4">→</div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
