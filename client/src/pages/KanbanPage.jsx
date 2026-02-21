import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { tasksAPI, projectsAPI } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import toast from 'react-hot-toast';

const COLUMNS = [
  { id: 'todo', label: 'To Do', color: 'bg-gray-400', bg: 'bg-gray-50 dark:bg-gray-800/50' },
  { id: 'in_progress', label: 'In Progress', color: 'bg-blue-400', bg: 'bg-blue-50/50 dark:bg-blue-900/10' },
  { id: 'in_review', label: 'In Review', color: 'bg-yellow-400', bg: 'bg-yellow-50/50 dark:bg-yellow-900/10' },
  { id: 'completed', label: 'Completed', color: 'bg-green-400', bg: 'bg-green-50/50 dark:bg-green-900/10' },
];

const priorityColors = { low: 'bg-gray-100 text-gray-600', medium: 'bg-blue-100 text-blue-600', high: 'bg-orange-100 text-orange-600', critical: 'bg-red-100 text-red-600' };

const EMPLOYEE_TRANSITIONS = { todo: ['in_progress'], in_progress: [], in_review: [], completed: [] };
const MANAGER_TRANSITIONS = { todo: ['in_progress', 'cancelled'], in_progress: ['todo', 'in_review', 'cancelled'], in_review: ['in_progress', 'completed'], completed: ['in_review'], cancelled: ['todo'] };

export default function KanbanPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [filterProject, setFilterProject] = useState('');
  const [loading, setLoading] = useState(true);
  const [dragging, setDragging] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const [submitModal, setSubmitModal] = useState(null);
  const [submitNote, setSubmitNote] = useState('');
  const [submitHours, setSubmitHours] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterProject) params.projectId = filterProject;
      const [tasksRes, projectsRes] = await Promise.all([tasksAPI.getAll(params), projectsAPI.getAll()]);
      setTasks(tasksRes.data.tasks);
      setProjects(projectsRes.data.projects);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchTasks(); }, [filterProject]);

  useEffect(() => {
    if (!socket) return;
    const handler = (updated) => {
      setTasks(prev => prev.map(t => t._id === updated._id ? updated : t));
    };
    socket.on('task:updated', handler);
    socket.on('task:submitted', handler);
    socket.on('task:approved', handler);
    socket.on('task:changes_requested', handler);
    return () => { socket.off('task:updated', handler); socket.off('task:submitted', handler); socket.off('task:approved', handler); socket.off('task:changes_requested', handler); };
  }, [socket]);

  const canDrop = (taskStatus, targetCol) => {
    if (user.role === 'admin' || user.role === 'manager') {
      const transitions = MANAGER_TRANSITIONS[taskStatus] || [];
      return transitions.includes(targetCol);
    }
    if (user.role === 'employee') {
      if (targetCol === 'in_review') return false; // must use submit button
      const transitions = EMPLOYEE_TRANSITIONS[taskStatus] || [];
      return transitions.includes(targetCol);
    }
    return false;
  };

  const handleDragStart = (e, task) => {
    setDragging(task);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = async (e, colId) => {
    e.preventDefault();
    if (!dragging || dragging.status === colId) { setDragging(null); setDragOver(null); return; }
    if (!canDrop(dragging.status, colId)) {
      toast.error(`Cannot move from ${dragging.status.replace('_',' ')} to ${colId.replace('_',' ')}`);
      setDragging(null); setDragOver(null); return;
    }
    const prevStatus = dragging.status;
    setTasks(prev => prev.map(t => t._id === dragging._id ? { ...t, status: colId } : t));
    try {
      await tasksAPI.updateStatus(dragging._id, { status: colId });
      toast.success(`Moved to ${colId.replace('_',' ')}`);
    } catch (err) {
      setTasks(prev => prev.map(t => t._id === dragging._id ? { ...t, status: prevStatus } : t));
      toast.error(err.response?.data?.error || 'Move failed');
    }
    setDragging(null); setDragOver(null);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const { data } = await tasksAPI.submit(submitModal._id, { note: submitNote, hoursLogged: parseFloat(submitHours) || 0 });
      setTasks(prev => prev.map(t => t._id === data.task._id ? data.task : t));
      toast.success('Task submitted for review!');
      setSubmitModal(null); setSubmitNote(''); setSubmitHours('');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to submit'); }
    finally { setSubmitting(false); }
  };

  const grouped = COLUMNS.reduce((acc, col) => { acc[col.id] = tasks.filter(t => t.status === col.id); return acc; }, {});

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold">Kanban Board</h1>
        <select value={filterProject} onChange={e => setFilterProject(e.target.value)} className="input w-48 text-sm">
          <option value="">All Projects</option>
          {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center"><div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full" /></div>
      ) : (
        <div className="flex gap-4 overflow-x-auto flex-1 pb-4">
          {COLUMNS.map(col => (
            <div
              key={col.id}
              className={`flex-shrink-0 w-72 flex flex-col rounded-xl ${col.bg} ${dragOver === col.id ? 'ring-2 ring-indigo-400' : ''}`}
              onDragOver={e => { e.preventDefault(); setDragOver(col.id); }}
              onDragLeave={() => setDragOver(null)}
              onDrop={e => handleDrop(e, col.id)}
            >
              <div className="p-3 flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${col.color}`} />
                <h3 className="font-semibold text-sm">{col.label}</h3>
                <span className="ml-auto badge bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300 text-xs">{grouped[col.id]?.length || 0}</span>
              </div>
              <div className="flex-1 p-2 space-y-2 overflow-y-auto max-h-[calc(100vh-220px)]">
                {(grouped[col.id] || []).map(task => (
                  <div
                    key={task._id}
                    draggable
                    onDragStart={e => handleDragStart(e, task)}
                    className={`bg-white dark:bg-gray-800 rounded-lg p-3 shadow-sm border border-gray-200 dark:border-gray-700 cursor-grab hover:shadow-md transition-shadow ${dragging?._id === task._id ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <button onClick={() => navigate(`/tasks/${task._id}`)} className="font-medium text-sm text-left hover:text-indigo-600 dark:hover:text-indigo-400 line-clamp-2">
                        {task.title}
                      </button>
                      <span className={`badge text-xs flex-shrink-0 ${priorityColors[task.priority]}`}>{task.priority}</span>
                    </div>
                    <p className="text-xs text-gray-500 mb-2">{task.projectId?.name}</p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <div className="w-5 h-5 bg-indigo-100 dark:bg-indigo-900 rounded-full flex items-center justify-center text-xs font-bold text-indigo-600">
                          {task.assignedTo?.name?.charAt(0)}
                        </div>
                        <span className="text-xs text-gray-500">{task.assignedTo?.name?.split(' ')[0]}</span>
                      </div>
                      {user.role === 'employee' && task.assignedTo?._id === user._id && task.status === 'in_progress' && (
                        <button onClick={() => { setSubmitModal(task); setSubmitNote(''); setSubmitHours(''); }} className="text-xs bg-indigo-600 text-white px-2 py-1 rounded-md hover:bg-indigo-700">
                          Submit
                        </button>
                      )}
                    </div>
                    {task.revisionNote && task.status === 'in_progress' && (
                      <div className="mt-2 text-xs bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 p-1.5 rounded border-l-2 border-amber-400 truncate">{task.revisionNote}</div>
                    )}
                  </div>
                ))}
                {(grouped[col.id] || []).length === 0 && (
                  <div className="text-center py-8 text-gray-400 text-sm">No tasks</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Submit modal */}
      {submitModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold mb-1">Submit for Review</h3>
            <p className="text-gray-500 text-sm mb-4">"{submitModal.title}"</p>
            <div className="space-y-3 mb-5">
              <div>
                <label className="block text-sm font-medium mb-1.5">Hours Logged</label>
                <input type="number" min="0" step="0.5" value={submitHours} onChange={e => setSubmitHours(e.target.value)} className="input" placeholder="0" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Submission Note <span className="text-gray-400 font-normal">(optional)</span></label>
                <textarea value={submitNote} onChange={e => setSubmitNote(e.target.value)} className="input h-24 resize-none" placeholder="Describe what you completed..." />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setSubmitModal(null)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={handleSubmit} disabled={submitting} className="btn-primary flex-1">{submitting ? 'Submitting...' : 'Submit for Review'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
