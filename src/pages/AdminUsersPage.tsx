import React, { useCallback, useEffect, useState } from 'react';
import { initialsOf } from '../components/HostPurposeFields';
import { Edit2, KeyRound, Plus, UserCheck, UserX, X } from 'lucide-react';
import {
  ApiError,
  createUser,
  listUsers,
  updateUser,
  type Role,
  type User,
} from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { useStaff } from '../components/StaffLayout';
import { useToast } from '../components/ToastContext';
import { useI18n } from '../i18n/I18nContext';

export function AdminUsersPage() {
  const { t } = useI18n();
  const { handleStaffError } = useStaff();
  const { showToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Add user modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newRole, setNewRole] = useState<Role>('operator');
  const [newPassword, setNewPassword] = useState('');
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Edit user modal
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<Role>('operator');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [resetPwd, setResetPwd] = useState('');
  const [resetSaving, setResetSaving] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listUsers();
      setUsers(res.items);
    } catch (err) {
      setError(handleStaffError(err));
    } finally {
      setLoading(false);
    }
  }, [handleStaffError]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    if (newPassword.length < 8) {
      setAddError(t.auth.passwordMinHint);
      return;
    }
    setAddSaving(true);
    try {
      const res = await createUser({
        name: newName,
        username: newUsername,
        role: newRole,
        password: newPassword,
      });
      setUsers((prev) => [...prev, res.user]);
      showToast(t.usersAdmin.userCreated, 'success');
      setAddOpen(false);
      setNewName('');
      setNewUsername('');
      setNewRole('operator');
      setNewPassword('');
    } catch (err) {
      setAddError(handleStaffError(err));
    } finally {
      setAddSaving(false);
    }
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditRole(u.role);
    setEditError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await updateUser(editingUser.id, {
        name: editName,
        role: editRole,
      });
      setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
      showToast(t.usersAdmin.userUpdated, 'success');
      setEditingUser(null);
    } catch (err) {
      setEditError(handleStaffError(err));
    } finally {
      setEditSaving(false);
    }
  };

  const handleToggleActive = async (u: User) => {
    setActionError(null);
    try {
      const res = await updateUser(u.id, { active: !u.active });
      setUsers((prev) => prev.map((item) => (item.id === res.user.id ? res.user : item)));
      showToast(t.usersAdmin.userUpdated, 'success');
    } catch (err) {
      if (err instanceof ApiError && err.error === 'last_admin') {
        setActionError(err.message);
      } else {
        setActionError(handleStaffError(err));
      }
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);
    if (resetPwd.length < 8) {
      setResetError(t.auth.passwordMinHint);
      return;
    }
    setResetSaving(true);
    try {
      await updateUser(resetTarget.id, { password: resetPwd });
      showToast(t.usersAdmin.passwordResetSuccess, 'success');
      setResetTarget(null);
      setResetPwd('');
    } catch (err) {
      setResetError(handleStaffError(err));
    } finally {
      setResetSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[1.625rem] font-bold tracking-tight text-stone-900">{t.usersAdmin.title}</h1>
          <p className="mt-1 text-[0.9375rem] text-stone-600">{t.usersAdmin.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setAddError(null);
            setAddOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-brand hover:bg-brand-hover px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap self-start sm:self-center min-h-[42px]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.usersAdmin.addUser}</span>
        </button>
      </div>

      {actionError && (
        <ErrorBanner message={actionError} onRetry={() => setActionError(null)} />
      )}

      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <LoadingState rows={4} />
        </div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : users.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-500">
          {t.usersAdmin.empty}
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                  <th className="px-4 py-3">{t.usersAdmin.colName}</th>
                  <th className="px-4 py-3">{t.usersAdmin.colUsername}</th>
                  <th className="px-4 py-3">{t.usersAdmin.colRole}</th>
                  <th className="px-4 py-3">{t.usersAdmin.colStatus}</th>
                  <th className="px-4 py-3 text-right">{t.usersAdmin.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2.5 font-semibold text-stone-900">
                        <span
                          aria-hidden="true"
                          className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${
                            u.role === 'admin'
                              ? 'bg-gradient-to-br from-[#FDE68A] to-[#FB923C] text-[#7C2D12]'
                              : 'bg-gradient-to-br from-[#BBF7D0] to-[#99F6E4] text-[#065F46]'
                          }`}
                        >
                          {initialsOf(u.name)}
                        </span>
                        {u.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {u.username}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.role === 'admin' ? 'bg-[#FFEDD5] text-[#9A3412]' : 'bg-[#E0F2FE] text-[#075985]'
                        }`}
                      >
                        {t.roles[u.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.active ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#F3F4F6] text-[#4B5563]'
                        }`}
                      >
                        {u.active ? t.usersAdmin.active : t.usersAdmin.inactive}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          aria-label={`${t.common.edit} ${u.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.common.edit}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(u);
                            setResetPwd('');
                            setResetError(null);
                          }}
                          aria-label={`${t.usersAdmin.resetPassword} ${u.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.usersAdmin.resetPassword}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(u)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            u.active
                              ? 'border-red-200 text-red-700 hover:bg-red-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {u.active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.usersAdmin.deactivate}</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.usersAdmin.activate}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {addOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="add-user-title" className="text-lg font-bold text-stone-900">
                {t.usersAdmin.newUserTitle}
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label={t.common.close}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {addError && <ErrorBanner message={addError} />}

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label htmlFor="add-u-name" className="block text-sm font-medium text-stone-700 mb-1">
                  {t.usersAdmin.colName}
                </label>
                <input
                  id="add-u-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
                />
              </div>
              <div>
                <label htmlFor="add-u-username" className="block text-sm font-medium text-stone-700 mb-1">
                  {t.usersAdmin.colUsername}
                </label>
                <input
                  id="add-u-username"
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
                />
              </div>
              <div>
                <label htmlFor="add-u-role" className="block text-sm font-medium text-stone-700 mb-1">
                  {t.usersAdmin.roleLabel}
                </label>
                <select
                  id="add-u-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
                >
                  <option value="operator">{t.roles.operator}</option>
                  <option value="admin">{t.roles.admin}</option>
                </select>
              </div>
              <div>
                <label htmlFor="add-u-pwd" className="block text-sm font-medium text-stone-700 mb-1">
                  {t.auth.passwordLabel}
                </label>
                <input
                  id="add-u-pwd"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
                />
                <p className="mt-1 text-xs text-stone-500">{t.auth.passwordMinHint}</p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={addSaving}
                  className="rounded-xl bg-brand hover:bg-brand-hover px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {addSaving ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="edit-user-title" className="text-lg font-bold text-stone-900">
                {t.usersAdmin.editUserTitle}
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label={t.common.close}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editError && <ErrorBanner message={editError} />}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label htmlFor="edit-u-name" className="block text-sm font-medium text-stone-700 mb-1">
                  {t.usersAdmin.colName}
                </label>
                <input
                  id="edit-u-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
                />
              </div>
              <div>
                <label htmlFor="edit-u-role" className="block text-sm font-medium text-stone-700 mb-1">
                  {t.usersAdmin.roleLabel}
                </label>
                <select
                  id="edit-u-role"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as Role)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
                >
                  <option value="operator">{t.roles.operator}</option>
                  <option value="admin">{t.roles.admin}</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="rounded-xl bg-brand hover:bg-brand-hover px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {editSaving ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pwd-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="reset-pwd-title" className="text-lg font-bold text-stone-900">
                {t.usersAdmin.resetPasswordTitle}: {resetTarget.name}
              </h2>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                aria-label={t.common.close}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {resetError && <ErrorBanner message={resetError} />}

            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <label htmlFor="reset-u-pwd" className="block text-sm font-medium text-stone-700 mb-1">
                  {t.usersAdmin.passwordLabel}
                </label>
                <input
                  id="reset-u-pwd"
                  type="password"
                  required
                  minLength={8}
                  value={resetPwd}
                  onChange={(e) => setResetPwd(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:border-brand"
                />
                <p className="mt-1 text-xs text-stone-500">{t.auth.passwordMinHint}</p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={resetSaving}
                  className="rounded-xl bg-brand hover:bg-brand-hover px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {resetSaving ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
