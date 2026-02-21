import { useState, useEffect } from 'react';
import { analyticsAPI } from '../api';
import { useAuth } from '../contexts/AuthContext';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import toast from 'react-hot-toast';

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [tasksOverTime, setTasksOverTime] = useState([]);
  const [performance, setPerformance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    Promise.all([
      analyticsAPI.getOverview(),
      analyticsAPI.getTasksOverTime(),
      user.role !== 'employee' ? analyticsAPI.getEmployeePerformance() : Promise.resolve({ data: { performance: [] } }),
    ])
      .then(([overviewRes, timeRes, perfRes]) => {
        setOverview(overviewRes.data);
        setTasksOverTime(timeRes.data.data || []);
        setPerformance(perfRes.data.performance || []);
      })
      .catch(() => toast.error('Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const { data } = await analyticsAPI.downloadPdf();
      const blob = new Blob([data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'taskbridge-report.pdf';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Report downloaded!');
    } catch {
      toast.error('Failed to generate report');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div></div>;

  const statusData = (overview?.tasksByStatus || []).map(d => ({
    name: d._id?.replace('_', ' ') || 'unknown',
    value: d.count,
  }));

  const priorityData = (overview?.tasksByPriority || []).map(d => ({
    name: d._id || 'unknown',
    value: d.count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics</h1>
          <p className="text-gray-500 dark:text-gray-400">Performance insights for your workspace</p>
        </div>
        {user.role !== 'employee' && (
          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {downloadingPdf ? '⏳ Generating...' : '📄 Download PDF Report'}
          </button>
        )}
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Tasks', value: overview?.totalTasks || 0, icon: '📋', color: 'text-indigo-600' },
          { label: 'Completed This Month', value: overview?.completedThisMonth || 0, icon: '✅', color: 'text-emerald-600' },
          { label: 'Avg Rating', value: overview?.avgRating?.avg ? `${overview.avgRating.avg.toFixed(1)}/5` : 'N/A', icon: '⭐', color: 'text-yellow-600' },
          { label: 'Rated Tasks', value: overview?.avgRating?.count || 0, icon: '🏆', color: 'text-purple-600' },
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Task Status Pie */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Tasks by Status</h3>
          {statusData.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">No data available</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Priority Bar */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Tasks by Priority</h3>
          {priorityData.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">No data available</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={priorityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#6366f1" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Tasks over time */}
        {tasksOverTime.length > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 lg:col-span-2">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Tasks Completed Over Time</h3>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={tasksOverTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="completed" stroke="#22c55e" strokeWidth={2} dot={false} name="Completed" />
                <Line type="monotone" dataKey="created" stroke="#6366f1" strokeWidth={2} dot={false} name="Created" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Employee Performance */}
        {performance.length > 0 && user.role !== 'employee' && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 lg:col-span-2">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Employee Performance</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700">
                    <th className="text-left py-2 px-4 text-xs text-gray-500 dark:text-gray-400 font-medium uppercase">Employee</th>
                    <th className="text-left py-2 px-4 text-xs text-gray-500 dark:text-gray-400 font-medium uppercase">Total</th>
                    <th className="text-left py-2 px-4 text-xs text-gray-500 dark:text-gray-400 font-medium uppercase">Completed</th>
                    <th className="text-left py-2 px-4 text-xs text-gray-500 dark:text-gray-400 font-medium uppercase">Avg Rating</th>
                    <th className="text-left py-2 px-4 text-xs text-gray-500 dark:text-gray-400 font-medium uppercase">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {performance.map(p => (
                    <tr key={p._id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                      <td className="py-2 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-xs font-bold text-indigo-600">
                            {p.name?.[0]?.toUpperCase()}
                          </div>
                          <span className="text-gray-900 dark:text-white font-medium">{p.name}</span>
                        </div>
                      </td>
                      <td className="py-2 px-4 text-gray-600 dark:text-gray-400">{p.totalTasks || 0}</td>
                      <td className="py-2 px-4">
                        <span className="text-emerald-600 font-medium">{p.completedTasks || 0}</span>
                        <span className="text-gray-400 text-xs ml-1">({p.totalTasks ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0}%)</span>
                      </td>
                      <td className="py-2 px-4">
                        {p.avgRating ? (
                          <span className="text-yellow-600 font-medium">{'⭐'.repeat(Math.round(p.avgRating))} {p.avgRating.toFixed(1)}</span>
                        ) : <span className="text-gray-400">—</span>}
                      </td>
                      <td className="py-2 px-4 text-gray-600 dark:text-gray-400">{p.totalHours || 0}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
