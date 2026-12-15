import React, { useEffect, useMemo, useState } from 'react';
import {
    KeyRound,
    Plus,
    Save,
    RotateCcw,
    Trash2,
    ShieldCheck,
    Users,
    Check,
    Lock,
    X,
    Sparkles,
    AlertTriangle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAdminTheme, useAdminPermissions } from '../../../layout/Admin/index.jsx';
import {
    getAdminRoles,
    createAdminRole,
    updateAdminRole,
    deleteAdminRole,
} from '../../../services/adminServices';

function RolesAdmin() {
    const { isDark } = useAdminTheme();
    const { isSuperAdmin, hasPermission } = useAdminPermissions();
    const canManageRoles = isSuperAdmin || hasPermission('roles.manage');

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [roles, setRoles] = useState([]);
    const [matrix, setMatrix] = useState({ modules: [], columns: [], allPermissions: [] });
    const [selectedRoleId, setSelectedRoleId] = useState(null);

    // Editable draft for the currently selected role
    const [draftName, setDraftName] = useState('');
    const [draftDescription, setDraftDescription] = useState('');
    const [draftPermissions, setDraftPermissions] = useState([]);

    // Create Role Modal
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newRoleName, setNewRoleName] = useState('');
    const [newRoleDescription, setNewRoleDescription] = useState('');
    const [templateRoleId, setTemplateRoleId] = useState('');
    const [creating, setCreating] = useState(false);

    // Delete confirmation
    const [deleteConfirmRole, setDeleteConfirmRole] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const fetchRolesData = async (keepSelectedId = null) => {
        try {
            setLoading(true);
            const res = await getAdminRoles();
            if (res?.code === 200 && res?.data) {
                const fetchedRoles = res.data.roles || [];
                setRoles(fetchedRoles);
                setMatrix(res.data.matrix || { modules: [], columns: [], allPermissions: [] });

                const targetId = keepSelectedId || selectedRoleId;
                const found = fetchedRoles.find((r) => r._id === targetId) || fetchedRoles[0];
                if (found) {
                    selectRole(found);
                }
            } else {
                toast.error(res?.message || 'Không thể tải danh sách vai trò');
            }
        } catch (err) {
            toast.error('Lỗi kết nối khi tải ma trận phân quyền');
        } finally {
            setLoading(false);
        }
    };

    const selectRole = (role) => {
        if (!role) return;
        setSelectedRoleId(role._id);
        setDraftName(role.name || '');
        setDraftDescription(role.description || '');
        setDraftPermissions(Array.isArray(role.permissions) ? [...role.permissions] : []);
    };

    useEffect(() => {
        fetchRolesData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const selectedRole = useMemo(
        () => roles.find((r) => r._id === selectedRoleId) || null,
        [roles, selectedRoleId]
    );

    const isSuperRole = selectedRole?.slug === 'super_admin';
    const isReadOnly = !canManageRoles || isSuperRole;

    const isDirty = useMemo(() => {
        if (!selectedRole) return false;
        if (draftName.trim() !== (selectedRole.name || '').trim()) return true;
        if (draftDescription.trim() !== (selectedRole.description || '').trim()) return true;
        const orig = [...(selectedRole.permissions || [])].sort();
        const curr = [...draftPermissions].sort();
        if (orig.length !== curr.length) return true;
        return orig.some((p, idx) => p !== curr[idx]);
    }, [selectedRole, draftName, draftDescription, draftPermissions]);

    const togglePermission = (permKey) => {
        if (isReadOnly) return;
        setDraftPermissions((prev) =>
            prev.includes(permKey) ? prev.filter((p) => p !== permKey) : [...prev, permKey]
        );
    };

    const toggleModuleAll = (mod) => {
        if (isReadOnly) return;
        const modKeys = (mod.actions || []).map((a) => a.key);
        const allSelected = modKeys.length > 0 && modKeys.every((k) => draftPermissions.includes(k));
        if (allSelected) {
            setDraftPermissions((prev) => prev.filter((k) => !modKeys.includes(k)));
        } else {
            setDraftPermissions((prev) => Array.from(new Set([...prev, ...modKeys])));
        }
    };

    const handleResetDraft = () => {
        if (!selectedRole) return;
        selectRole(selectedRole);
    };

    const handleSaveRole = async () => {
        if (!selectedRole || isReadOnly) return;
        if (!draftName.trim()) {
            toast.warning('Tên vai trò không được để trống');
            return;
        }
        try {
            setSaving(true);
            const res = await updateAdminRole(selectedRole._id, {
                name: draftName.trim(),
                description: draftDescription.trim(),
                permissions: draftPermissions,
            });
            if (res?.code === 200) {
                toast.success('Đã cập nhật ma trận phân quyền thành công');
                await fetchRolesData(selectedRole._id);
            } else {
                toast.error(res?.message || 'Cập nhật vai trò thất bại');
            }
        } catch (err) {
            toast.error('Có lỗi xảy ra khi lưu vai trò');
        } finally {
            setSaving(false);
        }
    };

    const handleCreateRole = async (e) => {
        e.preventDefault();
        if (!newRoleName.trim()) {
            toast.warning('Vui lòng nhập tên vai trò');
            return;
        }
        const templateRole = roles.find((r) => r._id === templateRoleId);
        const initialPerms = templateRole ? [...(templateRole.permissions || [])] : ['dashboard.view'];

        try {
            setCreating(true);
            const res = await createAdminRole({
                name: newRoleName.trim(),
                description: newRoleDescription.trim(),
                permissions: initialPerms,
            });
            if (res?.code === 200 || res?.code === 201) {
                toast.success('Tạo vai trò mới thành công');
                setShowCreateModal(false);
                setNewRoleName('');
                setNewRoleDescription('');
                setTemplateRoleId('');
                await fetchRolesData(res?.data?._id);
            } else {
                toast.error(res?.message || 'Không thể tạo vai trò');
            }
        } catch (err) {
            toast.error('Lỗi khi tạo vai trò mới');
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteRole = async () => {
        if (!deleteConfirmRole) return;
        try {
            setDeleting(true);
            const res = await deleteAdminRole(deleteConfirmRole._id);
            if (res?.code === 200) {
                toast.success(`Đã xóa vai trò "${deleteConfirmRole.name}"`);
                setDeleteConfirmRole(null);
                await fetchRolesData(null);
            } else {
                toast.error(res?.message || 'Không thể xóa vai trò');
            }
        } catch (err) {
            toast.error('Lỗi khi xóa vai trò');
        } finally {
            setDeleting(false);
        }
    };

    const cardClass = isDark
        ? 'bg-[#0f172a]/90 border-slate-800 text-slate-100'
        : 'bg-white border-slate-200/90 text-slate-900 shadow-sm';

    return (
        <div className="space-y-6">
            {/* Top Header Summary */}
            <div className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${cardClass}`}>
                <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/20">
                        <KeyRound className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold tracking-tight">Ma trận Phân quyền RBAC</h3>
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400 border border-blue-200/70 dark:border-blue-500/25">
                                {roles.length} Vai trò
                            </span>
                        </div>
                        <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Cấu hình chi tiết từng quyền Xem, Kiểm duyệt, Quản lý và Xóa cho mỗi vai trò trong ban quản trị.
                        </p>
                    </div>
                </div>

                {canManageRoles && (
                    <button
                        type="button"
                        onClick={() => setShowCreateModal(true)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-xs font-semibold shadow-md shadow-blue-600/20 transition cursor-pointer shrink-0"
                    >
                        <Plus className="h-4 w-4" />
                        <span>Tạo vai trò mới</span>
                    </button>
                )}
            </div>

            {loading ? (
                <div className={`rounded-2xl border p-12 text-center ${cardClass}`}>
                    <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                    <p className={`mt-3 text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        Đang tải dữ liệu phân quyền...
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Column: Roles List */}
                    <div className="lg:col-span-4 space-y-3">
                        <p className={`text-[11px] font-bold uppercase tracking-wider px-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Danh sách Vai trò
                        </p>
                        {roles.map((role) => {
                            const active = role._id === selectedRoleId;
                            const isSuper = role.slug === 'super_admin';
                            return (
                                <button
                                    key={role._id}
                                    type="button"
                                    onClick={() => selectRole(role)}
                                    className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                                        active
                                            ? isDark
                                                ? 'bg-blue-600/15 border-blue-500/60 shadow-lg shadow-blue-500/10'
                                                : 'bg-blue-50/80 border-blue-500 shadow-sm'
                                            : isDark
                                                ? 'bg-[#0f172a]/70 border-slate-800 hover:border-slate-700 hover:bg-slate-800/40'
                                                : 'bg-white border-slate-200/90 hover:border-blue-300 hover:bg-slate-50/70'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <ShieldCheck
                                                className={`h-4 w-4 shrink-0 ${
                                                    isSuper
                                                        ? 'text-amber-500'
                                                        : active
                                                            ? 'text-blue-600 dark:text-blue-400'
                                                            : isDark
                                                                ? 'text-slate-400'
                                                                : 'text-slate-500'
                                                }`}
                                            />
                                            <span className={`text-sm font-bold truncate ${active ? 'text-blue-700 dark:text-blue-300' : ''}`}>
                                                {role.name}
                                            </span>
                                        </div>
                                        {role.isSystem ? (
                                            <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 shrink-0">
                                                Mặc định
                                            </span>
                                        ) : (
                                            <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 shrink-0">
                                                Tùy chỉnh
                                            </span>
                                        )}
                                    </div>

                                    <p className={`text-xs mt-1.5 line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                        {role.description || 'Không có mô tả'}
                                    </p>

                                    <div className={`mt-3 pt-2.5 border-t flex items-center justify-between text-[11px] font-medium ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'}`}>
                                        <span className="inline-flex items-center gap-1">
                                            <Users className="h-3.5 w-3.5 text-blue-500" />
                                            {role.userCount || 0} thành viên
                                        </span>
                                        <span>{(role.permissions || []).length} quyền</span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Right Column: Matrix Editor */}
                    <div className="lg:col-span-8">
                        {selectedRole ? (
                            <div className={`rounded-2xl border overflow-hidden ${cardClass}`}>
                                {/* Selected Role Header & Metadata */}
                                <div className={`p-5 border-b space-y-4 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-100 bg-slate-50/50'}`}>
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <h4 className="text-base font-bold">{selectedRole.name}</h4>
                                            <code className={`text-[11px] px-2 py-0.5 rounded-md ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-200/70 text-slate-700'}`}>
                                                {selectedRole.slug}
                                            </code>
                                        </div>

                                        <div className="flex items-center gap-2 flex-wrap">
                                            {!selectedRole.isSystem && canManageRoles && (
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteConfirmRole(selectedRole)}
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                    <span>Xóa vai trò</span>
                                                </button>
                                            )}

                                            {!isReadOnly && isDirty && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={handleResetDraft}
                                                        disabled={saving}
                                                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                                            isDark
                                                                ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <RotateCcw className="h-3.5 w-3.5" />
                                                        <span>Khôi phục</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleSaveRole}
                                                        disabled={saving}
                                                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-1.5 text-xs font-semibold shadow-sm shadow-blue-600/20 transition cursor-pointer"
                                                    >
                                                        <Save className="h-3.5 w-3.5" />
                                                        <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {isSuperRole && (
                                        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                                            <Lock className="h-4 w-4 shrink-0 text-amber-500" />
                                            <span>
                                                <strong>Super Admin</strong> là vai trò tối cao của hệ thống, luôn có toàn quyền và không thể chỉnh sửa hoặc xóa.
                                            </span>
                                        </div>
                                    )}

                                    {!canManageRoles && !isSuperRole && (
                                        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                                            <Lock className="h-4 w-4 shrink-0" />
                                            <span>Bạn đang ở chế độ chỉ xem (thiếu quyền <code>roles.manage</code>).</span>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                                Tên hiển thị
                                            </label>
                                            <input
                                                type="text"
                                                value={draftName}
                                                disabled={isReadOnly}
                                                onChange={(e) => setDraftName(e.target.value)}
                                                className={`w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none transition ${
                                                    isDark
                                                        ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500 disabled:opacity-60'
                                                        : 'bg-white border-slate-200 text-slate-900 focus:border-blue-500 disabled:bg-slate-100'
                                                }`}
                                            />
                                        </div>
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                                Mô tả vai trò
                                            </label>
                                            <input
                                                type="text"
                                                value={draftDescription}
                                                disabled={isReadOnly}
                                                onChange={(e) => setDraftDescription(e.target.value)}
                                                placeholder="Mô tả phạm vi phụ trách..."
                                                className={`w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none transition ${
                                                    isDark
                                                        ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500 disabled:opacity-60'
                                                        : 'bg-white border-slate-200 text-slate-900 focus:border-blue-500 disabled:bg-slate-100'
                                                }`}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Permission Matrix Table */}
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? 'border-slate-800 bg-slate-900/60 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                                                <th className="py-3 px-4 min-w-[190px]">Chức năng / Module</th>
                                                {(matrix.columns || []).map((col) => (
                                                    <th key={col.key} className="py-3 px-3 text-center min-w-[115px]">
                                                        {col.label}
                                                    </th>
                                                ))}
                                                <th className="py-3 px-3 text-center w-[90px]">Tất cả</th>
                                            </tr>
                                        </thead>
                                        <tbody className={`divide-y ${isDark ? 'divide-slate-800/80' : 'divide-slate-100'}`}>
                                            {(matrix.modules || []).map((mod) => {
                                                const modKeys = (mod.actions || []).map((a) => a.key);
                                                const allChecked =
                                                    modKeys.length > 0 &&
                                                    modKeys.every((k) => draftPermissions.includes(k));

                                                return (
                                                    <tr
                                                        key={mod.key}
                                                        className={`transition-colors ${isDark ? 'hover:bg-slate-800/30' : 'hover:bg-blue-50/30'}`}
                                                    >
                                                        <td className="py-3.5 px-4">
                                                            <p className="text-xs font-semibold">{mod.label}</p>
                                                            <p className={`text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                                                                {mod.actions.filter((a) => draftPermissions.includes(a.key)).length}/{modKeys.length} quyền
                                                            </p>
                                                        </td>

                                                        {(matrix.columns || []).map((col) => {
                                                            const cellActions = (mod.actions || []).filter(
                                                                (a) => a.column === col.key
                                                            );
                                                            if (cellActions.length === 0) {
                                                                return (
                                                                    <td key={col.key} className="py-3.5 px-3 text-center">
                                                                        <span className={`text-xs ${isDark ? 'text-slate-700' : 'text-slate-300'}`}>—</span>
                                                                    </td>
                                                                );
                                                            }

                                                            return (
                                                                <td key={col.key} className="py-3.5 px-3 text-center">
                                                                    <div className="flex flex-col items-center gap-1.5">
                                                                        {cellActions.map((act) => {
                                                                            const checked = draftPermissions.includes(act.key);
                                                                            return (
                                                                                <button
                                                                                    key={act.key}
                                                                                    type="button"
                                                                                    disabled={isReadOnly}
                                                                                    onClick={() => togglePermission(act.key)}
                                                                                    title={act.key}
                                                                                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium border transition ${
                                                                                        isReadOnly ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'
                                                                                    } ${
                                                                                        checked
                                                                                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                                                            : isDark
                                                                                                ? 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                                                                                                : 'bg-white border-slate-200 text-slate-600 hover:border-blue-400'
                                                                                    }`}
                                                                                >
                                                                                    <span
                                                                                        className={`flex h-3.5 w-3.5 items-center justify-center rounded ${
                                                                                            checked
                                                                                                ? 'bg-white/20 text-white'
                                                                                                : isDark
                                                                                                    ? 'bg-slate-800 border border-slate-600'
                                                                                                    : 'bg-slate-100 border border-slate-300'
                                                                                        }`}
                                                                                    >
                                                                                        {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                                                                    </span>
                                                                                    <span>{act.label}</span>
                                                                                </button>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </td>
                                                            );
                                                        })}

                                                        <td className="py-3.5 px-3 text-center">
                                                            <button
                                                                type="button"
                                                                disabled={isReadOnly}
                                                                onClick={() => toggleModuleAll(mod)}
                                                                className={`inline-flex h-6 w-6 items-center justify-center rounded-lg border transition ${
                                                                    isReadOnly ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                                                                } ${
                                                                    allChecked
                                                                        ? 'bg-emerald-500 border-emerald-500 text-white'
                                                                        : isDark
                                                                            ? 'bg-slate-900 border-slate-700 text-slate-500 hover:border-blue-500'
                                                                            : 'bg-white border-slate-200 text-slate-400 hover:border-blue-500'
                                                                }`}
                                                                title="Chọn / Bỏ chọn tất cả quyền của module này"
                                                            >
                                                                <Check className="h-3.5 w-3.5" />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ) : (
                            <div className={`rounded-2xl border p-10 text-center ${cardClass}`}>
                                <p className="text-sm font-medium">Chọn một vai trò để xem ma trận phân quyền.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Create Role Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
                    <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${cardClass}`}>
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-blue-600" />
                                <h3 className="text-base font-bold">Tạo vai trò quản trị mới</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(false)}
                                className={`rounded-lg p-1.5 ${isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateRole} className="space-y-4">
                            <div>
                                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                    Tên vai trò <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newRoleName}
                                    onChange={(e) => setNewRoleName(e.target.value)}
                                    placeholder="VD: Cộng tác viên Nội dung"
                                    className={`w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none ${
                                        isDark
                                            ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500'
                                            : 'bg-white border-slate-200 text-slate-900 focus:border-blue-500'
                                    }`}
                                />
                            </div>

                            <div>
                                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                    Mô tả
                                </label>
                                <textarea
                                    rows={2}
                                    value={newRoleDescription}
                                    onChange={(e) => setNewRoleDescription(e.target.value)}
                                    placeholder="Mô tả trách nhiệm của vai trò này..."
                                    className={`w-full rounded-xl border px-3.5 py-2 text-xs outline-none ${
                                        isDark
                                            ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500'
                                            : 'bg-white border-slate-200 text-slate-900 focus:border-blue-500'
                                    }`}
                                />
                            </div>

                            <div>
                                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                    Sao chép quyền từ mẫu (tùy chọn)
                                </label>
                                <select
                                    value={templateRoleId}
                                    onChange={(e) => setTemplateRoleId(e.target.value)}
                                    className={`w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none ${
                                        isDark
                                            ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500'
                                            : 'bg-white border-slate-200 text-slate-900 focus:border-blue-500'
                                    }`}
                                >
                                    <option value="">-- Chỉ mặc định Xem Tổng quan --</option>
                                    {roles.map((r) => (
                                        <option key={r._id} value={r._id}>
                                            {r.name} ({(r.permissions || []).length} quyền)
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className={`rounded-xl border px-4 py-2 text-xs font-semibold ${
                                        isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                                    }`}
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={creating}
                                    className="rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold shadow-sm"
                                >
                                    {creating ? 'Đang tạo...' : 'Tạo vai trò'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteConfirmRole && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
                    <div className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl ${cardClass}`}>
                        <div className="flex items-center gap-3 text-rose-500 mb-3">
                            <AlertTriangle className="h-5 w-5 shrink-0" />
                            <h3 className="text-base font-bold">Xác nhận xóa vai trò</h3>
                        </div>
                        <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                            Bạn có chắc chắn muốn xóa vai trò <strong>{deleteConfirmRole.name}</strong>?
                            {(deleteConfirmRole.userCount || 0) > 0 && (
                                <> Hiện có <strong>{deleteConfirmRole.userCount}</strong> thành viên đang gắn vai trò này.</>
                            )}
                        </p>
                        <div className="flex items-center justify-end gap-2 mt-5">
                            <button
                                type="button"
                                onClick={() => setDeleteConfirmRole(null)}
                                className={`rounded-xl border px-4 py-2 text-xs font-semibold ${
                                    isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleDeleteRole}
                                className="rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold"
                            >
                                {deleting ? 'Đang xóa...' : 'Xóa vai trò'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default RolesAdmin;
