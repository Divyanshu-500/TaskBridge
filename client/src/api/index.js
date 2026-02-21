import axios from 'axios';

const api = axios.create({
  // baseURL: '/api',
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/verify')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  // verifyEmail: (token) => api.post(`/auth/verify-email/${token}`),
  verifyEmail: (token, email) =>
  api.post(`/auth/verify-email?token=${token}&email=${email}`),
  resendVerification: (email) => api.post('/auth/resend-verification', { email }),
  login: (data) => api.post('/auth/login', data),
  changePassword: (data) => api.post('/auth/change-password', data),
  getMe: () => api.get('/auth/me'),
  updatePreferences: (data) => api.put('/auth/preferences', data),
};

// Users
export const usersAPI = {
  getAll: (params) => api.get('/users', { params }),
  getOne: (id) => api.get(`/users/${id}`),
  createManager: (data) => api.post('/users/managers', data),
  createEmployee: (data) => api.post('/users/employees', data),
  updateUser: (id, data) => api.put(`/users/${id}`, data),
};

// Projects
export const projectsAPI = {
  getAll: (params) => api.get('/projects', { params }),
  getOne: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
};

// Tasks
export const tasksAPI = {
  getAll: (params) => api.get('/tasks', { params }),
  getOne: (id) => api.get(`/tasks/${id}`),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  updateStatus: (id, data) => api.patch(`/tasks/${id}/status`, data),
  delete: (id) => api.delete(`/tasks/${id}`),
  submit: (id, data) => api.post(`/tasks/${id}/submit`, data),
  approve: (id) => api.post(`/tasks/${id}/approve`),
  requestChanges: (id, data) => api.post(`/tasks/${id}/request-changes`, data),
  rate: (id, data) => api.post(`/tasks/${id}/rate`, data),
  addComment: (id, data) => api.post(`/tasks/${id}/comments`, data),
  getPendingApprovals: () => api.get('/tasks/pending-approvals'),
  uploadAttachment: (taskId, formData) => api.post(`/uploads/task/${taskId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
};

// Notifications
export const notificationsAPI = {
  getAll: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  delete: (id) => api.delete(`/notifications/${id}`),
};

// Analytics
export const analyticsAPI = {
  getOverview: () => api.get('/analytics/overview'),
  getTasksOverTime: (params) => api.get('/analytics/tasks-over-time', { params }),
  getEmployeePerformance: () => api.get('/analytics/employee-performance'),
  getProjectStats: () => api.get('/analytics/project-stats'),
  downloadPdf: () => api.get('/analytics/report/pdf', { responseType: 'blob' }),
};

// Audit
export const auditAPI = {
  getLogs: (params) => api.get('/audit', { params }),
};

// Organization
export const organizationAPI = {
  get: () => api.get('/organization'),
  update: (data) => api.put('/organization', data),
};

// Search
export const searchAPI = {
  global: (q, limit = 20) => api.get('/search', { params: { q, limit } }),
};
