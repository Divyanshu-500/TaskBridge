import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { tasksAPI } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { format, formatDistanceToNow, isPast } from 'date-fns';
import toast from 'react-hot-toast';
import SubmitTaskModal from '../components/tasks/SubmitTaskModal';
import ApproveConfirmDialog from '../components/tasks/ApproveConfirmDialog';
import RequestChangesModal from '../components/tasks/RequestChangesModal';

const StatusBadge = ({ status }) => {
  const s = {
    todo: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
    in_progress: 'bg-blue-100 text-blue-700',
    in_review: 'bg-yellow-100 text-yellow-700',
    completed: 'bg-emerald-100 text-emerald-700',
  };
  const labels = { todo: 'To Do', in_progress: 'In Progress', in_review: 'In Review', completed: 'Completed' };
  return <span className={`px-3 py-1 rounded-full text-sm font-medium ${s[status]}`}>{labels[status] || status}</span>;
};

export default function TaskDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [addingComment, setAddingComment] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submittingTask, setSubmittingTask] = useState(null);
  const [approvingTask, setApprovingTask] = useState(null);
  const [rejectingTask, setRejectingTask] = useState(null);
  const [rating, setRating] = useState(0);
  const [ratingNote, setRatingNote] = useState('');
  const [showRatingForm, setShowRatingForm] = useState(false);
  const fileInputRef = useRef();

  useEffect(() => {
    tasksAPI.getOne(id)
      .then(({ data }) => { setTask(data.task); setRating(data.task.rating || 0); })
      .catch(() => toast.error('Task not found'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('join_task', id);
    const handleUpdate = ({ task: t }) => { if (t && (t._id === id || t._id?.toString() === id)) setTask(t); };
    const handleComment = ({ taskId, comment: c }) => {
      if (taskId === id || taskId?.toString() === id) setTask(prev => prev ? { ...prev, comments: [...(prev.comments || []), c] } : prev);
    };
    socket.on('task:updated', handleUpdate);
    socket.on('task:submitted', handleUpdate);
    socket.on('task:approved', handleUpdate);
    socket.on('task:changes_requested', handleUpdate);
    socket.on('task:comment_added', handleComment);
    return () => {
      socket.emit('leave_task', id);
      ['task:updated','task:submitted','task:approved','task:changes_requested'].forEach(e => socket.off(e, handleUpdate));
      socket.off('task:comment_added', handleComment);
    };
  }, [socket, id]);

  const handleSubmit = async (task, data) => {
    const res = await tasksAPI.submit(task._id, data);
    setTask(res.data.task);
    setSubmittingTask(null);
    toast.success('Task submitted for review!');
  };

  const handleApprove = async () => {
    try {
      const { data } = await tasksAPI.approve(task._id);
      setTask(data.task);
      setApprovingTask(null);
      toast.success('Task approved!');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to approve'); }
  };

  const handleRequestChanges = async (reason) => {
    try {
      const { data } = await tasksAPI.requestChanges(task._id, { reason });
      setTask(data.task);
      setRejectingTask(null);
      toast.success('Changes requested');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setAddingComment(true);
    try {
      const { data } = await tasksAPI.addComment(task._id, { text: comment.trim() });
      setTask(prev => ({ ...prev, comments: [...(prev.comments || []), data.comment] }));
      setComment('');
    } catch { toast.error('Failed to add comment'); }
    finally { setAddingComment(false); }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`/api/uploads/task/${task._id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: formData,
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setTask(prev => ({ ...prev, attachments: [...(prev.attachments || []), data.attachment] }));
      toast.success('File uploaded!');
    } catch (err) { toast.error(err.message || 'Upload failed'); }
    finally { setUploading(false); e.target.value = ''; }
  };

  const handleRate = async () => {
    if (!rating) return;
    try {
      const { data } = await tasksAPI.rate(task._id, { rating, ratingNote });
      setTask(data.task);
      setShowRatingForm(false);
      toast.success('Task rated!');
    } catch { toast.error('Failed to rate task'); }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;
  if (!task) return <div className="text-center py-20 text-gray-500">Task not found</div>;

  const isEmployee = user.role === 'employee';
  const isManagerOrAdmin = user.role === 'manager' || user.role === 'admin';
  const isMyTask = task.assignedTo?._id === user._id || task.assignedTo?._id?.toString() === user._id;
  const canSubmit = isEmployee && isMyTask && task.status === 'in_progress';
  const canApprove = isManagerOrAdmin && task.status === 'in_review';
  const canRate = isManagerOrAdmin && task.status === 'completed' && !task.rating;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 flex-wrap">
        <Link to="/projects" className="hover:text-indigo-600">Projects</Link>
        <span>/</span>
        <Link to={`/projects/${task.projectId?._id}`} className="hover:text-indigo-600">{task.projectId?.name}</Link>
        <span>/</span>
        <span className="text-gray-900 dark:text-white truncate max-w-xs">{task.title}</span>
      </div>

      {/* Status Banners */}
      {task.status === 'in_review' && isEmployee && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl p-4 flex items-center gap-3">
          <span className="text-2xl">⏳</span>
          <div>
            <p className="font-semibold text-yellow-800 dark:text-yellow-200">Awaiting Manager Review</p>
            <p className="text-sm text-yellow-700 dark:text-yellow-300">Your manager will review and respond soon.</p>
          </div>
        </div>
      )}
      {task.status === 'in_progress' && task.revisionNote && isEmployee && (
        <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl">🔄</span>
            <div>
              <p className="font-semibold text-orange-800 dark:text-orange-200">Revision Requested</p>
              <p className="mt-1 text-sm text-orange-700 dark:text-orange-300 bg-orange-100 dark:bg-orange-900/40 rounded-lg px-3 py-2">"{task.revisionNote}"</p>
            </div>
          </div>
        </div>
      )}
      {task.status === 'completed' && task.rating && (
        <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 flex items-center gap-3">
          <span className="text-2xl">⭐</span>
          <div>
            <p className="font-semibold text-emerald-800 dark:text-emerald-200">Task Rated: {rating}/5 stars {'⭐'.repeat(task.rating)}</p>
            {task.ratingNote && <p className="text-sm text-emerald-700 dark:text-emerald-300">"{task.ratingNote}"</p>}
          </div>
        </div>
      )}

      {/* Main info */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white flex-1">{task.title}</h1>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <StatusBadge status={task.status} />
          </div>
        </div>
        {task.description && <p className="text-gray-600 dark:text-gray-300 mt-3 leading-relaxed whitespace-pre-wrap">{task.description}</p>}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-5 pt-5 border-t border-gray-100 dark:border-gray-700 text-sm">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Assigned To</p>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-xs font-bold text-indigo-600">
                {task.assignedTo?.name?.[0]?.toUpperCase()}
              </div>
              <span className="text-gray-900 dark:text-white font-medium">{task.assignedTo?.name}</span>
            </div>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Priority</p>
            <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${
              task.priority === 'critical' ? 'bg-red-100 text-red-700' :
              task.priority === 'high' ? 'bg-orange-100 text-orange-700' :
              task.priority === 'medium' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
            }`}>{task.priority}</span>
          </div>
          {task.deadline && (
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Deadline</p>
              <p className={`font-medium ${isPast(new Date(task.deadline)) && task.status !== 'completed' ? 'text-red-600' : 'text-gray-900 dark:text-white'}`}>
                {format(new Date(task.deadline), 'MMM d, yyyy')}
              </p>
            </div>
          )}
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Hours Logged</p>
            <p className="text-gray-900 dark:text-white font-medium">{task.hoursLogged || 0}h {task.estimatedHours ? `/ ${task.estimatedHours}h estimated` : ''}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Created</p>
            <p className="text-gray-900 dark:text-white font-medium">{format(new Date(task.createdAt), 'MMM d, yyyy')}</p>
          </div>
          {task.approvedBy && (
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Approved By</p>
              <p className="text-gray-900 dark:text-white font-medium">{task.approvedBy?.name}</p>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-3 mt-5 pt-5 border-t border-gray-100 dark:border-gray-700">
          {canSubmit && (
            <button onClick={() => setSubmittingTask(task)} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors">
              Submit for Review
            </button>
          )}
          {canApprove && (
            <>
              <button onClick={() => setApprovingTask(task)} className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 transition-colors">
                ✅ Approve
              </button>
              <button onClick={() => setRejectingTask(task)} className="px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-medium hover:bg-orange-600 transition-colors">
                🔄 Request Changes
              </button>
            </>
          )}
          {canRate && (
            <button onClick={() => setShowRatingForm(!showRatingForm)} className="px-4 py-2 border border-yellow-300 text-yellow-700 dark:border-yellow-700 dark:text-yellow-300 rounded-xl text-sm font-medium hover:bg-yellow-50 dark:hover:bg-yellow-900/20 transition-colors">
              ⭐ Rate Task
            </button>
          )}
        </div>

        {/* Rating form */}
        {showRatingForm && (
          <div className="mt-4 p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Rate this task:</p>
            <div className="flex gap-1 mb-3">
              {[1,2,3,4,5].map(s => (
                <button key={s} onClick={() => setRating(s)} className={`text-2xl transition-transform ${s <= rating ? 'scale-110' : 'opacity-40'}`}>⭐</button>
              ))}
            </div>
            <input
              type="text" value={ratingNote} onChange={e => setRatingNote(e.target.value)}
              placeholder="Optional note..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm mb-2"
            />
            <button onClick={handleRate} disabled={!rating} className="px-4 py-2 bg-yellow-500 text-white rounded-lg text-sm font-medium hover:bg-yellow-600 disabled:opacity-50 transition-colors">
              Submit Rating
            </button>
          </div>
        )}
      </div>

      {/* Attachments */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-white">Attachments ({(task.attachments || []).length})</h3>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
          >
            {uploading ? 'Uploading...' : '+ Upload File'}
          </button>
          <input ref={fileInputRef} type="file" onChange={handleFileUpload} className="hidden" />
        </div>
        {(task.attachments || []).length === 0 ? (
          <p className="text-gray-400 dark:text-gray-500 text-sm">No attachments yet.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {task.attachments.map((att) => (
              <a key={att._id} href={att.url} target="_blank" rel="noreferrer"
                className="flex items-center gap-2 p-3 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                {att.mimeType?.startsWith('image/') ? (
                  <img src={att.url} alt={att.originalName} className="w-10 h-10 object-cover rounded" />
                ) : (
                  <div className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded flex items-center justify-center text-xl">
                    {att.mimeType?.includes('pdf') ? '📄' : att.mimeType?.includes('video') ? '🎬' : '📎'}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-900 dark:text-white truncate">{att.originalName}</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">{att.size ? `${(att.size/1024).toFixed(1)} KB` : ''}</p>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Comments */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Comments ({(task.comments || []).length})</h3>
        <div className="space-y-4 mb-4">
          {(task.comments || []).map((c) => (
            <div key={c._id} className="flex gap-3">
              <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                {c.author?.name?.[0]?.toUpperCase() || '?'}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{c.author?.name}</span>
                  <span className="text-xs text-gray-400 dark:text-gray-500">{formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}</span>
                </div>
                <p className="text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 rounded-xl px-3 py-2">{c.text}</p>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddComment} className="flex gap-3">
          <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-xs font-bold text-indigo-600 shrink-0">
            {user.name?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 flex gap-2">
            <input
              type="text"
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500"
            />
            <button type="submit" disabled={!comment.trim() || addingComment} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors">
              {addingComment ? '...' : 'Send'}
            </button>
          </div>
        </form>
      </div>

      <SubmitTaskModal task={submittingTask} onSubmit={handleSubmit} onClose={() => setSubmittingTask(null)} />
      <ApproveConfirmDialog task={approvingTask} onConfirm={handleApprove} onCancel={() => setApprovingTask(null)} />
      <RequestChangesModal task={rejectingTask} onSubmit={handleRequestChanges} onClose={() => setRejectingTask(null)} />
    </div>
  );
}
