import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { notificationsAPI } from '../../api';
import toast from 'react-hot-toast';
import GlobalSearch from '../common/GlobalSearch';
import NotificationBell from '../notifications/NotificationBell';

const navItems = {
  admin: [
    { to: '/dashboard', label: 'Dashboard', icon: '🏠' },
    { to: '/projects', label: 'Projects', icon: '📁' },
    { to: '/kanban', label: 'Kanban', icon: '📋' },
    { to: '/team', label: 'Team', icon: '👥' },
    { to: '/analytics', label: 'Analytics', icon: '📊' },
    { to: '/users', label: 'Users', icon: '👤' },
    { to: '/audit', label: 'Audit Log', icon: '🔍' },
    { to: '/organization', label: 'Organization', icon: '🏢' },
    { to: '/settings', label: 'Settings', icon: '⚙️' },
  ],
  manager: [
    { to: '/dashboard', label: 'Dashboard', icon: '🏠' },
    { to: '/projects', label: 'Projects', icon: '📁' },
    { to: '/kanban', label: 'Kanban', icon: '📋' },
    { to: '/team', label: 'My Team', icon: '👥' },
    { to: '/analytics', label: 'Analytics', icon: '📊' },
    { to: '/settings', label: 'Settings', icon: '⚙️' },
  ],
  employee: [
    { to: '/dashboard', label: 'Dashboard', icon: '🏠' },
    { to: '/projects', label: 'Projects', icon: '📁' },
    { to: '/kanban', label: 'My Kanban', icon: '📋' },
    { to: '/analytics', label: 'Analytics', icon: '📊' },
    { to: '/settings', label: 'Settings', icon: '⚙️' },
  ],
};

export default function AppLayout() {
  const { user, organization, logout, updateOrganization } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    notificationsAPI.getAll({ limit: 1 }).then(({ data }) => {
      setUnreadCount(data.unreadCount || 0);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;

    const handleNotification = (notification) => {
      setUnreadCount((prev) => prev + 1);
      toast(
        <div className="flex items-start gap-2">
          <span className="text-lg">🔔</span>
          <div>
            <p className="font-medium text-sm">{notification.title}</p>
            <p className="text-xs text-gray-500">{notification.message}</p>
          </div>
        </div>,
        { duration: 5000 }
      );
    };

    const handleOrgUpdate = (data) => {
      if (data.branding) updateOrganization({ branding: data.branding });
    };

    socket.on('notification:new', handleNotification);
    socket.on('organization:updated', handleOrgUpdate);

    return () => {
      socket.off('notification:new', handleNotification);
      socket.off('organization:updated', handleOrgUpdate);
    };
  }, [socket, updateOrganization]);

  const items = navItems[user?.role] || navItems.employee;

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed lg:relative w-64 h-full bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 z-30 transform transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} flex flex-col`}>
        {/* Logo */}
        <div className="p-5 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🌉</span>
            <div>
              <h1 className="font-bold text-indigo-600 dark:text-indigo-400 text-lg leading-none">TaskBridge</h1>
              <p className="text-xs text-gray-500 truncate max-w-[140px]">{organization?.name}</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`
              }
            >
              <span>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User section */}
        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-indigo-100 dark:bg-indigo-900 rounded-full flex items-center justify-center font-semibold text-indigo-600 dark:text-indigo-400 text-sm">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
            </div>
          </div>
          <button onClick={logout} className="w-full text-left text-sm text-red-600 dark:text-red-400 hover:text-red-700 px-2 py-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center gap-4">
          <button className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700" onClick={() => setSidebarOpen(true)}>
            <span className="text-xl">☰</span>
          </button>

          <div className="flex-1 max-w-lg">
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <NotificationBell unreadCount={unreadCount} setUnreadCount={setUnreadCount} />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
