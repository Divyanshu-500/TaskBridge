export default function ApproveConfirmDialog({ task, onConfirm, onCancel }) {
  if (!task) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="text-center mb-5">
          <div className="text-4xl mb-3">✅</div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">Approve Task?</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
            You're about to approve <span className="font-medium text-gray-700 dark:text-gray-200">"{task.title}"</span>. 
            This will mark it as completed and notify the employee.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors font-medium"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors font-medium"
          >
            Approve
          </button>
        </div>
      </div>
    </div>
  );
}
