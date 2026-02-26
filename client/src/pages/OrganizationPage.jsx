import { useState, useEffect } from 'react';
import { organizationAPI } from '../api';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function OrganizationPage() {
  const { organization, updateOrganization } = useAuth();
  const [form, setForm] = useState({
    name: '',
    branding: { primaryColor: '#6366f1', secondaryColor: '#8b5cf6', logoUrl: '' },
    settings: { taskRatingEnabled: true, deadlineReminderDays: 1, allowEmployeeSelfAssign: false },
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (organization) {
      setForm({
        name: organization.name || '',
        branding: {
          primaryColor: organization.branding?.primaryColor || '#6366f1',
          secondaryColor: organization.branding?.secondaryColor || '#8b5cf6',
          logoUrl: organization.branding?.logoUrl || '',
        },
        settings: {
          taskRatingEnabled: organization.settings?.taskRatingEnabled ?? true,
          deadlineReminderDays: organization.settings?.deadlineReminderDays || 1,
          allowEmployeeSelfAssign: organization.settings?.allowEmployeeSelfAssign || false,
        },
      });
    }
  }, [organization]);

  // const handleSave = async (e) => {
  //   e.preventDefault();
  //   setSaving(true);
  //   try {
  //     const { data } = await organizationAPI.update({
  //       name: form.name,
  //       branding: form.branding,
  //       settings: form.settings,
  //     });
  //     if (data.success) {
  //       updateOrganization(data.organization);
  //       // Apply new branding
  //       const root = document.documentElement;
  //       root.style.setProperty('--color-primary', form.branding.primaryColor);
  //       root.style.setProperty('--color-secondary', form.branding.secondaryColor);
  //       toast.success('Organization settings saved!');
  //     }
  //   } catch (err) {
  //     toast.error(err.response?.data?.message || 'Failed to save settings');
  //   } finally {
  //     setSaving(false);
  //   }
  // };
  const handleSave = async (e) => {
  e.preventDefault();
  setSaving(true);

  try {
    const { data } = await organizationAPI.update({
      name: form.name,
      branding: form.branding,
      settings: form.settings,
    });

    updateOrganization(data.organization || data);

    const root = document.documentElement;
    root.style.setProperty('--color-primary', form.branding.primaryColor);
    root.style.setProperty('--color-secondary', form.branding.secondaryColor);

    toast.success("Organization settings saved!");

  } catch (err) {
    toast.error(err.response?.data?.message || "Failed to save settings");
  } finally {
    setSaving(false);
  }
};

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Organization Settings</h1>
        <p className="text-gray-500 dark:text-gray-400">Customize your workspace</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* General */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">General</h3>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Organization Name</label>
            <input
              type="text" required
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            />
          </div>
        </div>

        {/* Branding */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">🎨 Branding</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Primary Color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={form.branding.primaryColor}
                  onChange={e => setForm(f => ({ ...f, branding: { ...f.branding, primaryColor: e.target.value } }))}
                  className="w-12 h-10 rounded-lg cursor-pointer border border-gray-300 dark:border-gray-600"
                />
                <input
                  type="text"
                  value={form.branding.primaryColor}
                  onChange={e => setForm(f => ({ ...f, branding: { ...f.branding, primaryColor: e.target.value } }))}
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                  placeholder="#6366f1"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Secondary Color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={form.branding.secondaryColor}
                  onChange={e => setForm(f => ({ ...f, branding: { ...f.branding, secondaryColor: e.target.value } }))}
                  className="w-12 h-10 rounded-lg cursor-pointer border border-gray-300 dark:border-gray-600"
                />
                <input
                  type="text"
                  value={form.branding.secondaryColor}
                  onChange={e => setForm(f => ({ ...f, branding: { ...f.branding, secondaryColor: e.target.value } }))}
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                  placeholder="#8b5cf6"
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Logo URL</label>
              <input
                type="url"
                value={form.branding.logoUrl}
                onChange={e => setForm(f => ({ ...f, branding: { ...f.branding, logoUrl: e.target.value } }))}
                className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="https://..."
              />
            </div>
          </div>
          {/* Color preview */}
          <div className="mt-4 p-4 rounded-xl border border-gray-200 dark:border-gray-600">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Preview:</p>
            <button style={{ backgroundColor: form.branding.primaryColor }} className="px-4 py-2 text-white rounded-lg text-sm font-medium mr-2">
              Primary Button
            </button>
            <button style={{ backgroundColor: form.branding.secondaryColor }} className="px-4 py-2 text-white rounded-lg text-sm font-medium">
              Secondary Button
            </button>
          </div>
        </div>

        {/* Settings */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">⚙️ Workspace Settings</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Task Rating</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Allow managers to rate completed tasks</p>
              </div>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, settings: { ...f.settings, taskRatingEnabled: !f.settings.taskRatingEnabled } }))}
                className={`relative w-11 h-6 rounded-full transition-colors ${form.settings.taskRatingEnabled ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.settings.taskRatingEnabled ? 'translate-x-5' : ''}`}></span>
              </button>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Employee Self-Assign</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Allow employees to self-assign tasks</p>
              </div>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, settings: { ...f.settings, allowEmployeeSelfAssign: !f.settings.allowEmployeeSelfAssign } }))}
                className={`relative w-11 h-6 rounded-full transition-colors ${form.settings.allowEmployeeSelfAssign ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.settings.allowEmployeeSelfAssign ? 'translate-x-5' : ''}`}></span>
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Deadline Reminder Days</label>
              <input
                type="number" min="1" max="7"
                value={form.settings.deadlineReminderDays}
                onChange={e => setForm(f => ({ ...f, settings: { ...f.settings, deadlineReminderDays: parseInt(e.target.value) || 1 } }))}
                className="w-32 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
              />
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Days before deadline to send reminder emails</p>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}
