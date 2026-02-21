import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { tasksAPI, analyticsAPI } from '../api';
import { formatDistanceToNow, format } from 'date-fns';
import toast from 'react-hot-toast';

const statusColors = { todo: 'bg-gray-100 text-gray-600', in_progress: 'bg-blue-100 text-blue-700', in_review: 'bg-yellow-100 text-yellow-700', completed: 'bg-green-100 text-green-700', cancelled: 'bg-red-100 text-red-700' };

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [myTasks, setMyTasks] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvalTask, setApprovalTask] = useState(null);
  const [changesTask, setChangesTask] = useState(null);
  const [changesReason, setChangesReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [overviewRes, tasksRes] = await Promise.all([analyticsAPI.getOverview(), tasksAPI.getAll({ limit: 10 })]);
      setOverview(overviewRes.data);
      setMyTasks(tasksRes.data.tasks);
      if (user.role !== 'employee') {
        const approvalRes = await tasksAPI.getPendingApprovals();
        setPendingApprovals(approvalRes.data.tasks);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [user.role]);

  const handleApprove = async () => {
    setProcessing(true);
    try {
      await tasksAPI.approve(approvalTask._id);
      toast.success('Task approved!');
      setPendingApprovals(prev => prev.filter(t => t._id !== approvalTask._id));
      setApprovalTask(null);
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to approve'); }
    finally { setProcessing(false); }
  };

  const handleRequestChanges = async () => {
    if (!changesReason.trim()) { toast.error('Please provide a reason'); return; }
    setProcessing(true);
    try {
      await tasksAPI.requestChanges(changesTask._id, { reason: changesReason });
      toast.success('Changes requested.');
      setPendingApprovals(prev => prev.filter(t => t._id !== changesTask._id));
      setChangesTask(null);
      setChangesReason('');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setProcessing(false); }
  };

  const statusMap = {};
  overview?.tasksByStatus?.forEach(s => { statusMap[s._id] = s.count; });

  if (loading) return <div className="p-6 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full" /></div>;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome back, {user.name.split(' ')[0]}! 👋</h1>
        <p className="text-gray-500 text-sm mt-1">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Tasks', value: overview?.totalTasks || 0, icon: '📋', c: 'indigo' },
          { label: 'Completed', value: statusMap['completed'] || 0, icon: '✅', c: 'green' },
          { label: 'In Progress', value: statusMap['in_progress'] || 0, icon: '🔄', c: 'blue' },
          { label: 'In Review', value: statusMap['in_review'] || 0, icon: '🔍', c: 'yellow' },
        ].map(s => (
          <div key={s.label} className="card p-4">
            <div className="flex justify-between mb-2"><span className="text-2xl">{s.icon}</span><span className="text-2xl font-bold">{s.value}</span></div>
            <p className="text-sm text-gray-500">{s.label}</p>
          </div>
        ))}
      </div>

      {(user.role === 'manager' || user.role === 'admin') && pendingApprovals.length > 0 && (
        <div className="card">
          <div className="p-5 border-b dark:border-gray-700 flex items-center gap-3">
            <h2 className="font-semibold">🔍 Pending Approvals</h2>
            <span className="badge bg-yellow-100 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-300">{pendingApprovals.length}</span>
          </div>
          <div className="divide-y dark:divide-gray-700">
            {pendingApprovals.map(task => (
              <div key={task._id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <button onClick={() => navigate(`/tasks/${task._id}`)} className="font-medium hover:text-indigo-600 text-left">{task.title}</button>
                  <div className="flex flex-wrap gap-3 mt-1 text-sm text-gray-500">
                    <span>👤 {task.assignedTo?.name}</span>
                    <span>📁 {task.projectId?.name}</span>
                    <span>🕐 {formatDistanceToNow(new Date(task.updatedAt), { addSuffix: true })}</span>
                    {task.latestSubmission?.hoursLogged > 0 && <span>⏱ {task.latestSubmission.hoursLogged}h</span>}
                  </div>
                  {task.latestSubmission?.note && <p className="text-sm text-gray-400 mt-1 italic">"{task.latestSubmission.note}"</p>}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setApprovalTask(task)} className="text-sm px-3 py-1.5 rounded-lg bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 font-medium">Approve</button>
                  <button onClick={() => setChangesTask(task)} className="btn-secondary text-sm px-3 py-1.5">Request Changes</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {user.role === 'employee' && (() => {
        const revisionTasks = myTasks.filter(t => t.status === 'in_progress' && t.revisionNote);
        const reviewTasks = myTasks.filter(t => t.status === 'in_review');
        return <>
          {revisionTasks.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl p-4">
              <h3 className="font-semibold text-amber-800 dark:text-amber-300 mb-3">🔄 Revision Requested</h3>
              {revisionTasks.map(task => (
                <div key={task._id} className="mt-2 p-3 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
                  <button onClick={() => navigate(`/tasks/${task._id}`)} className="font-medium text-amber-800 dark:text-amber-300 hover:underline">{task.title}</button>
                  <p className="text-sm text-amber-700 dark:text-amber-400 mt-1 bg-amber-50 dark:bg-amber-900/50 p-2 rounded border-l-4 border-amber-400">{task.revisionNote}</p>
                </div>
              ))}
            </div>
          )}
          {reviewTasks.length > 0 && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-xl p-4">
              <h3 className="font-semibold text-blue-800 dark:text-blue-300">⏳ Awaiting Manager Review</h3>
              {reviewTasks.map(task => (
                <div key={task._id} className="flex items-center justify-between mt-2">
                  <button onClick={() => navigate(`/tasks/${task._id}`)} className="text-sm text-blue-700 dark:text-blue-400 hover:underline font-medium">{task.title}</button>
                  <span className="text-xs text-blue-500">{formatDistanceToNow(new Date(task.updatedAt), { addSuffix: true })}</span>
                </div>
              ))}
            </div>
          )}
        </>;
      })()}

      <div className="card">
        <div className="p-5 border-b dark:border-gray-700 flex justify-between items-center">
          <h2 className="font-semibold">Recent Tasks</h2>
          <Link to="/kanban" className="text-sm text-indigo-600 hover:underline">Kanban →</Link>
        </div>
        <div className="divide-y dark:divide-gray-700">
          {myTasks.length === 0 ? (
            <div className="p-8 text-center text-gray-500"><div className="text-4xl mb-2">📭</div>No tasks yet</div>
          ) : myTasks.slice(0, 8).map(task => (
            <button key={task._id} onClick={() => navigate(`/tasks/${task._id}`)} className="w-full px-5 py-3 text-left flex items-center gap-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{task.title}</p>
                <p className="text-xs text-gray-500">{task.projectId?.name}</p>
              </div>
              <span className={`badge text-xs ${statusColors[task.status] || ''}`}>{task.status.replace('_', ' ')}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Approval confirmation modal */}
      {approvalTask && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold mb-2">Confirm Approval</h3>
            <p className="text-gray-500 mb-4">Are you sure you want to approve <strong>"{approvalTask.title}"</strong>?</p>
            <div className="flex gap-3">
              <button onClick={() => setApprovalTask(null)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={handleApprove} disabled={processing} className="flex-1 btn-primary bg-green-600 hover:bg-green-700">{processing ? 'Approving...' : 'Approve'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Request changes modal */}
      {changesTask && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card p-6 max-w-md w-full">
            <h3 className="text-lg font-semibold mb-2">Request Changes</h3>
            <p className="text-gray-500 mb-3">Provide a reason for requesting changes to <strong>"{changesTask.title}"</strong>:</p>
            <textarea value={changesReason} onChange={e => setChangesReason(e.target.value)} className="input mb-4 h-28 resize-none" placeholder="Describe what needs to be changed..." />
            <div className="flex gap-3">
              <button onClick={() => { setChangesTask(null); setChangesReason(''); }} className="btn-secondary flex-1">Cancel</button>
              <button onClick={handleRequestChanges} disabled={processing || !changesReason.trim()} className="flex-1 btn-primary">{processing ? 'Sending...' : 'Request Changes'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
