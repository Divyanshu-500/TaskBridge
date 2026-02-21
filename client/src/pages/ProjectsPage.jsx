import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectsAPI, usersAPI } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const statusColors = { planning: 'bg-gray-100 text-gray-600', active: 'bg-green-100 text-green-700', on_hold: 'bg-yellow-100 text-yellow-700', completed: 'bg-blue-100 text-blue-700', cancelled: 'bg-red-100 text-red-700' };
const priorityColors = { low: 'bg-gray-100 text-gray-600', medium: 'bg-blue-100 text-blue-600', high: 'bg-orange-100 text-orange-600', critical: 'bg-red-100 text-red-600' };

export default function ProjectsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', assignedManagerId: '', deadline: '', priority: 'medium' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      projectsAPI.getAll(),
      user.role === 'admin' ? usersAPI.getAll({ role: 'manager' }) : Promise.resolve({ data: { users: [] } })
    ]).then(([projRes, manRes]) => {
      setProjects(projRes.data.projects);
      setManagers(manRes.data.users);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleCreate = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await projectsAPI.create(form);
      setProjects(prev => [data.project, ...prev]);
      setShowCreate(false);
      setForm({ name: '', description: '', assignedManagerId: '', deadline: '', priority: 'medium' });
      toast.success('Project created!');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to create project'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="p-6 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full" /></div>;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Projects</h1>
        {user.role === 'admin' && <button onClick={() => setShowCreate(true)} className="btn-primary">+ New Project</button>}
      </div>

      {projects.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-5xl mb-3">📁</div>
          <h3 className="text-lg font-semibold mb-1">No projects yet</h3>
          <p className="text-gray-500">Projects will appear here once created by an admin.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map(project => (
            <button key={project._id} onClick={() => navigate(`/projects/${project._id}`)} className="card p-5 text-left hover:shadow-md transition-all hover:-translate-y-0.5">
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="font-semibold truncate">{project.name}</h3>
                <span className={`badge text-xs flex-shrink-0 ${statusColors[project.status]}`}>{project.status.replace('_', ' ')}</span>
              </div>
              {project.description && <p className="text-sm text-gray-500 line-clamp-2 mb-3">{project.description}</p>}
              <div className="mt-auto">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-gray-500">Progress</span>
                  <span className="text-xs font-medium">{project.progress || 0}%</span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
                  <div className="bg-indigo-600 h-1.5 rounded-full transition-all" style={{ width: `${project.progress || 0}%` }} />
                </div>
                <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
                  <span>👤 {project.assignedManagerId?.name}</span>
                  {project.deadline && <span>📅 {format(new Date(project.deadline), 'MMM d, yyyy')}</span>}
                </div>
                <span className={`badge text-xs mt-2 ${priorityColors[project.priority]}`}>{project.priority}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-5">Create New Project</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div><label className="block text-sm font-medium mb-1.5">Project Name *</label><input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="input" placeholder="e.g. Website Redesign" /></div>
              <div><label className="block text-sm font-medium mb-1.5">Description</label><textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="input h-20 resize-none" placeholder="What is this project about?" /></div>
              <div><label className="block text-sm font-medium mb-1.5">Assign Manager *</label>
                <select required value={form.assignedManagerId} onChange={e => setForm({...form, assignedManagerId: e.target.value})} className="input">
                  <option value="">Select a manager</option>
                  {managers.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium mb-1.5">Priority</label>
                  <select value={form.priority} onChange={e => setForm({...form, priority: e.target.value})} className="input">
                    {['low','medium','high','critical'].map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div><label className="block text-sm font-medium mb-1.5">Deadline</label><input type="date" value={form.deadline} onChange={e => setForm({...form, deadline: e.target.value})} className="input" /></div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Creating...' : 'Create Project'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
