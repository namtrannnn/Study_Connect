import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    Search,
    Shield,
    ShieldCheck,
    Lock,
    Unlock,
    Trash2,
    Loader2,
    UserCheck,
    UserX,
    Eye,
    X,
    Mail,
    Calendar,
    FileText,
    Users as UsersIcon,
    Heart,
    MessageSquare,
    AlertTriangle,
    Copy,
    Check,
    Globe,
    Clock,
    CheckCircle2,
    KeyRound,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { getAdminUsers, getAdminUserDetail, updateUserStatus, updateUserRole, softDeleteAdminUser, getAdminRoles, assignAdminUserRole } from '../../../services/adminServices';
import { useAdminTheme, useAdminPermissions } from '../../../layout/Admin/index.jsx';
import useDebounce from '../../../hooks/useDebounce';
import ConfirmModal from '../../../components/ConfirmModal';
import AdminPagination from '../../../components/AdminPagination';

function UsersAdmin() {
    const { isDark } = useAdminTheme();
    const { isSuperAdmin: ctxSuperAdmin, hasPermission } = useAdminPermissions();
    const [loading, setLoading] = useState(true);
    const [users, setUsers] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, totalPages: 1, total: 0 });
    const [keyword, setKeyword] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [roleFilter, setRoleFilter] = useState('all');
    const [actionLoadingId, setActionLoadingId] = useState('');
    const [selectedUserDetail, setSelectedUserDetail] = useState(null);
    const [userDetailLoading, setUserDetailLoading] = useState(false);
    const [userDetailExtra, setUserDetailExtra] = useState({ stats: null, recentPosts: [] });
    const [currentUserIsSuperAdmin, setCurrentUserIsSuperAdmin] = useState(false);
    const [copiedId, setCopiedId] = useState(false);
    const [confirmModal, setConfirmModal] = useState({ isOpen: false });
    const [availableRoles, setAvailableRoles] = useState([]);
    const [assigningRole, setAssigningRole] = useState(false);

    const canManageUser = (u) => {
        if (!u) return false;
        if (u.isSuperAdmin) return false;
        if (u.role === 'admin' && !currentUserIsSuperAdmin) return false;
        return true;
    };

    const handleOpenUserDetail = async (userObj) => {
        setSelectedUserDetail(userObj);
        setUserDetailExtra({ stats: null, recentPosts: [] });
        setCopiedId(false);
        try {
            setUserDetailLoading(true);
            const res = await getAdminUserDetail(userObj._id);
            if (res?.code === 200 && res.data) {
                if (typeof res.data.currentUserIsSuperAdmin === 'boolean') {
                    setCurrentUserIsSuperAdmin(res.data.currentUserIsSuperAdmin);
                }
                if (res.data.user) {
                    setSelectedUserDetail((prev) => (prev ? { ...prev, ...res.data.user } : res.data.user));
                }
                setUserDetailExtra({
                    stats: res.data.stats || null,
                    recentPosts: res.data.recentPosts || [],
                });
            }
        } catch (err) {
            console.error('Lỗi tải chi tiết người dùng:', err);
        } finally {
            setUserDetailLoading(false);
        }
    };

    const handleCopyUserId = (id) => {
        navigator.clipboard?.writeText(id);
        setCopiedId(true);
        toast.success('Đã sao chép User ID');
        setTimeout(() => setCopiedId(false), 1800);
    };

    // Apply existing useDebounce hook
    const debouncedKeyword = useDebounce(keyword.trim(), 400);

    const fetchUsers = async (page = 1) => {
        try {
            setLoading(true);
            const res = await getAdminUsers({
                keyword: debouncedKeyword,
                status: statusFilter,
                role: roleFilter,
                page,
                limit: 10,
            });

            if (res?.code === 200) {
                setUsers(res.data.users || []);
                setCurrentUserIsSuperAdmin(Boolean(res.data.currentUserIsSuperAdmin));
                setPagination(res.data.pagination || { page: 1, limit: 10, totalPages: 1, total: 0 });
            } else {
                toast.error(res?.message || 'Không thể tải danh sách người dùng');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Lỗi khi tải dữ liệu người dùng');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers(1);
    }, [debouncedKeyword, statusFilter, roleFilter]);

    useEffect(() => {
        if (!ctxSuperAdmin && !hasPermission('roles.view')) return;
        let mounted = true;
        getAdminRoles()
            .then((res) => {
                if (mounted && res?.code === 200 && res?.data?.roles) {
                    setAvailableRoles(res.data.roles);
                }
            })
            .catch(() => {});
        return () => {
            mounted = false;
        };
    }, [ctxSuperAdmin, hasPermission]);

    const handleAssignRbacRole = async (user, nextRoleId) => {
        if (!user) return;
        try {
            setAssigningRole(true);
            const res = await assignAdminUserRole(user._id, nextRoleId || null);
            if (res?.code === 200) {
                const updatedRoleObj = res.data?.roleId || null;
                const updatedRoleField = res.data?.role || user.role;
                toast.success(res.message || 'Đã cập nhật vai trò RBAC');
                setUsers((prev) =>
                    prev.map((item) =>
                        item._id === user._id
                            ? { ...item, role: updatedRoleField, roleId: updatedRoleObj }
                            : item
                    )
                );
                setSelectedUserDetail((prev) =>
                    prev && prev._id === user._id
                        ? { ...prev, role: updatedRoleField, roleId: updatedRoleObj }
                        : prev
                );
            } else {
                toast.error(res?.message || 'Không thể gán vai trò');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Lỗi khi gán vai trò RBAC');
        } finally {
            setAssigningRole(false);
        }
    };

    const handleToggleStatus = (user) => {
        const isBlocking = user.status !== 'blocked';
        const newStatus = isBlocking ? 'blocked' : 'active';

        setConfirmModal({
            isOpen: true,
            title: isBlocking ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
            message: isBlocking
                ? `Bạn có chắc chắn muốn KHÓA tài khoản "${user.fullName}" (@${user.username})? Người dùng này sẽ không thể đăng nhập.`
                : `MỞ KHÓA tài khoản "${user.fullName}" (@${user.username})?`,
            confirmText: isBlocking ? 'Khóa ngay' : 'Mở khóa',
            type: isBlocking ? 'danger' : 'info',
            onConfirm: async () => {
                try {
                    setActionLoadingId(user._id);
                    setConfirmModal({ isOpen: false });
                    const res = await updateUserStatus(user._id, newStatus);
                    if (res?.code === 200) {
                        toast.success(res.message);
                        setUsers((prev) => prev.map((u) => (u._id === user._id ? { ...u, status: newStatus } : u)));
                        if (selectedUserDetail?._id === user._id) {
                            setSelectedUserDetail((prev) => (prev ? { ...prev, status: newStatus } : null));
                        }
                    }
                } catch (err) {
                    toast.error(err?.response?.data?.message || 'Thao tác thất bại');
                } finally {
                    setActionLoadingId('');
                }
            },
        });
    };

    const handleToggleRole = (user) => {
        const isPromoting = user.role !== 'admin';
        const newRole = isPromoting ? 'admin' : 'user';

        setConfirmModal({
            isOpen: true,
            title: isPromoting ? 'Cấp quyền Admin' : 'Hạ quyền xuống Member',
            message: isPromoting
                ? `Cấp quyền ADMIN cho tài khoản "${user.fullName}" (@${user.username})? người này sẽ có full quyền quản trị.`
                : `Hạ quyền xuống MEMBER cho tài khoản "${user.fullName}"?`,
            confirmText: isPromoting ? 'Cấp quyền Admin' : 'Hạ quyền',
            type: 'warning',
            onConfirm: async () => {
                try {
                    setActionLoadingId(user._id);
                    setConfirmModal({ isOpen: false });
                    const res = await updateUserRole(user._id, newRole);
                    if (res?.code === 200) {
                        toast.success(res.message);
                        setUsers((prev) => prev.map((u) => (u._id === user._id ? { ...u, role: newRole } : u)));
                        if (selectedUserDetail?._id === user._id) {
                            setSelectedUserDetail((prev) => (prev ? { ...prev, role: newRole } : null));
                        }
                    }
                } catch (err) {
                    toast.error(err?.response?.data?.message || 'Thao tác thất bại');
                } finally {
                    setActionLoadingId('');
                }
            },
        });
    };

    const handleDeleteUser = (user) => {
        setConfirmModal({
            isOpen: true,
            title: 'Xóa mềm tài khoản',
            message: `Xóa mềm tài khoản "${user.fullName}" (@${user.username}) khỏi hệ thống?`,
            confirmText: 'Xóa mềm',
            type: 'danger',
            onConfirm: async () => {
                try {
                    setActionLoadingId(user._id);
                    setConfirmModal({ isOpen: false });
                    const res = await softDeleteAdminUser(user._id);
                    if (res?.code === 200) {
                        toast.success(res.message);
                        setUsers((prev) => prev.filter((u) => u._id !== user._id));
                        if (selectedUserDetail?._id === user._id) {
                            setSelectedUserDetail(null);
                        }
                    }
                } catch (err) {
                    toast.error(err?.response?.data?.message || 'Không thể xóa tài khoản');
                } finally {
                    setActionLoadingId('');
                }
            },
        });
    };


    return (
        <div className="space-y-6">
            {/* Header Toolbar */}
            <div
                className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-6 backdrop-blur-xl ${
                    isDark ? 'border-white/10 bg-[#0f172a]/80' : 'border-slate-200 bg-white shadow-sm'
                }`}
            >
                {/* Search Bar with useDebounce */}
                <div className="relative min-w-[280px] flex-1 max-w-md">
                    <Search className={`absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${isDark ? 'text-gray-400' : 'text-slate-400'}`} />
                    <input
                        type="text"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                        placeholder="Tìm kiếm theo tên, username, email..."
                        className={`h-11 w-full rounded-2xl border pl-11 pr-4 text-xs font-medium outline-none transition ${
                            isDark
                                ? 'border-white/10 bg-white/5 text-white focus:border-indigo-500 placeholder:text-gray-500'
                                : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-indigo-500 placeholder:text-slate-400'
                        }`}
                    />
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-3">
                    <div className={`flex items-center gap-1 rounded-2xl border p-1 text-xs ${isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-100'}`}>
                        {[
                            { id: 'all', label: 'Tất cả trạng thái' },
                            { id: 'active', label: 'Hoạt động' },
                            { id: 'blocked', label: 'Bị khóa' },
                        ].map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setStatusFilter(item.id)}
                                className={`rounded-xl px-3 py-1.5 font-semibold transition ${
                                    statusFilter === item.id
                                        ? 'bg-indigo-600 text-white shadow-md'
                                        : isDark
                                        ? 'text-gray-400 hover:text-white'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    <div className={`flex items-center gap-1 rounded-2xl border p-1 text-xs ${isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-100'}`}>
                        {[
                            { id: 'all', label: 'Tất cả vai trò' },
                            { id: 'user', label: 'User' },
                            { id: 'admin', label: 'Admin' },
                        ].map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setRoleFilter(item.id)}
                                className={`rounded-xl px-3 py-1.5 font-semibold transition ${
                                    roleFilter === item.id
                                        ? 'bg-violet-600 text-white shadow-md'
                                        : isDark
                                        ? 'text-gray-400 hover:text-white'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Users Data Table */}
            <div className={`overflow-hidden rounded-3xl border backdrop-blur-xl shadow-2xl ${isDark ? 'border-white/10 bg-[#0f172a]/80' : 'border-slate-200 bg-white'}`}>
                <div className="no-scrollbar overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className={`border-b uppercase tracking-wider font-bold ${isDark ? 'border-white/10 bg-white/[0.03] text-gray-400' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                            <tr>
                                <th className="px-6 py-4">Người dùng</th>
                                <th className="px-6 py-4">Email</th>
                                <th className="px-6 py-4">Followers</th>
                                <th className="px-6 py-4">Bài viết</th>
                                <th className="px-6 py-4">Vai trò</th>
                                <th className="px-6 py-4">Trạng thái</th>
                                <th className="px-6 py-4">Ngày tham gia</th>
                                <th className="px-6 py-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className={`divide-y ${isDark ? 'divide-white/5' : 'divide-slate-100'}`}>
                            {loading ? (
                                <tr>
                                    <td colSpan="8" className="py-12 text-center text-gray-400">
                                        <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-500" />
                                        <p className="mt-2 font-medium">Đang tải danh sách người dùng...</p>
                                    </td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="py-12 text-center text-gray-400">
                                        Không tìm thấy người dùng nào phù hợp.
                                    </td>
                                </tr>
                            ) : (
                                users.map((u) => {
                                    const isBlocked = u.status === 'blocked';
                                    const isAdmin = u.role === 'admin';
                                    const isProcessing = actionLoadingId === u._id;

                                    return (
                                        <tr
                                            key={u._id}
                                            onClick={() => handleOpenUserDetail(u)}
                                            className={`cursor-pointer transition ${isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-slate-50'}`}
                                        >
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <img
                                                        src={u.avatar || 'https://via.placeholder.com/150'}
                                                        alt="Avatar"
                                                        className="h-10 w-10 shrink-0 rounded-2xl object-cover ring-1 ring-black/10"
                                                    />
                                                    <div className="min-w-0">
                                                        <h4 className={`truncate font-bold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>{u.fullName}</h4>
                                                        <p className={`truncate text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>@{u.username || 'user'}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className={`px-6 py-4 font-medium ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>{u.email}</td>

                                            <td className={`px-6 py-4 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                                                <span className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{u.followers?.length || 0}</span> followers
                                            </td>

                                            <td className={`px-6 py-4 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                                                <span className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{u.postCount || 0}</span> bài
                                            </td>

                                            <td className="px-6 py-4">
                                                <div className="flex flex-col items-start gap-1">
                                                    <span
                                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                                            u.isSuperAdmin
                                                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/40'
                                                                : isAdmin
                                                                ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                                                                : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                                                        }`}
                                                    >
                                                        <Shield className="h-3 w-3" />
                                                        {u.isSuperAdmin ? 'Super Admin' : isAdmin ? 'Admin' : 'Member'}
                                                    </span>
                                                    {u.roleId?.name && (
                                                        <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/25">
                                                            <KeyRound className="h-2.5 w-2.5" />
                                                            {u.roleId.name}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            <td className="px-6 py-4">
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                                        isBlocked
                                                            ? 'bg-rose-500/20 text-rose-500 border border-rose-500/30'
                                                            : 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/30'
                                                    }`}
                                                >
                                                    {isBlocked ? <UserX className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                                                    {isBlocked ? 'Đã bị khóa' : 'Hoạt động'}
                                                </span>
                                            </td>

                                            <td className={`px-6 py-4 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                                                {new Date(u.createdAt).toLocaleDateString('vi-VN')}
                                            </td>

                                            <td className="px-6 py-4 text-right">
                                                {isProcessing ? (
                                                    <Loader2 className="ml-auto h-5 w-5 animate-spin text-blue-500" />
                                                ) : (
                                                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleOpenUserDetail(u);
                                                            }}
                                                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500 transition hover:bg-blue-500/20"
                                                            title="Xem chi tiết"
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                        </button>

                                                        {canManageUser(u) && (
                                                            <>
                                                                {(ctxSuperAdmin || hasPermission('users.role')) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleToggleRole(u);
                                                                        }}
                                                                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500 transition hover:bg-amber-500/20"
                                                                        title={isAdmin ? 'Hạ quyền xuống User' : 'Nâng quyền Admin'}
                                                                    >
                                                                        <ShieldCheck className="h-4 w-4" />
                                                                    </button>
                                                                )}

                                                                {(ctxSuperAdmin || hasPermission('users.lock')) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleToggleStatus(u);
                                                                        }}
                                                                        className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                                                                            isBlocked
                                                                                ? 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                                                                                : 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                                                                        }`}
                                                                        title={isBlocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản (Ban)'}
                                                                    >
                                                                        {isBlocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                                                                    </button>
                                                                )}

                                                                {(ctxSuperAdmin || hasPermission('users.delete')) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleDeleteUser(u);
                                                                        }}
                                                                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-500/10 text-red-500 transition hover:bg-red-500/20"
                                                                        title="Xóa mềm"
                                                                    >
                                                                        <Trash2 className="h-4 w-4" />
                                                                    </button>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                <AdminPagination
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    total={pagination.total}
                    limit={pagination.limit}
                    onPageChange={(p) => fetchUsers(p)}
                />
            </div>

            {/* USER DETAIL MODAL (360° View) */}
            {selectedUserDetail && createPortal(
                <div
                    onClick={() => setSelectedUserDetail(null)}
                    className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`relative w-full max-w-2xl max-h-[90vh] overflow-y-auto no-scrollbar rounded-3xl border p-6 shadow-2xl space-y-5 ${isDark ? 'border-slate-800 bg-[#0b1120] text-white' : 'border-slate-200 bg-white text-slate-900'}`}
                    >
                        {/* Header & Close */}
                        <div className={`flex items-center justify-between border-b pb-4 ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                            <div className="flex items-center gap-2 font-bold text-sm text-blue-600 dark:text-blue-400">
                                <Shield className="h-4 w-4" /> Hồ sơ Chi tiết Người dùng
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedUserDetail(null)}
                                className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${isDark ? 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* User Profile Overview Card */}
                        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                            <div className="relative shrink-0 self-start">
                                <img
                                    src={selectedUserDetail.avatar || 'https://via.placeholder.com/150'}
                                    alt="Avatar"
                                    className="h-16 w-16 rounded-2xl object-cover ring-2 ring-blue-500/40 shadow-md"
                                />
                                <span
                                    title={selectedUserDetail.statusOnline === 'online' ? 'Đang trực tuyến' : 'Ngoại tuyến'}
                                    className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 ${isDark ? 'border-[#0b1120]' : 'border-white'} ${
                                        selectedUserDetail.statusOnline === 'online'
                                            ? 'bg-emerald-500'
                                            : selectedUserDetail.statusOnline === 'away'
                                            ? 'bg-amber-500'
                                            : 'bg-slate-400'
                                    }`}
                                />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-lg font-extrabold truncate">{selectedUserDetail.fullName}</h3>
                                    {selectedUserDetail.isVerified && (
                                        <span
                                            title="Tài khoản đã xác thực"
                                            className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 border border-blue-500/25"
                                        >
                                            <CheckCircle2 className="h-3 w-3" /> Đã xác thực
                                        </span>
                                    )}
                                </div>
                                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>@{selectedUserDetail.username || 'user'}</p>

                                {/* Tiểu sử (chỉ hiển thị nếu có) */}
                                {selectedUserDetail.bio && (
                                    <p className={`mt-2 text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                        {selectedUserDetail.bio}
                                    </p>
                                )}

                                {/* Status Badges */}
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                    <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                            selectedUserDetail.role === 'admin'
                                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                                                : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                                        }`}
                                    >
                                        <Shield className="h-3 w-3" />
                                        {selectedUserDetail.isSuperAdmin
                                            ? 'Super Admin'
                                            : selectedUserDetail.role === 'admin'
                                            ? 'Administrator'
                                            : 'Member'}
                                    </span>

                                    <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                            selectedUserDetail.status === 'blocked'
                                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                                                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                                        }`}
                                    >
                                        {selectedUserDetail.status === 'blocked' ? <UserX className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                                        {selectedUserDetail.status === 'blocked' ? 'Đã bị khóa' : 'Hoạt động'}
                                    </span>

                                    <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                                            isDark ? 'border-slate-700 bg-slate-800/70 text-slate-300' : 'border-slate-200 bg-slate-100 text-slate-600'
                                        }`}
                                    >
                                        {selectedUserDetail.isPrivate ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                                        {selectedUserDetail.isPrivate ? 'Riêng tư' : 'Công khai'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Detailed Metrics Grid (4 Cards) */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className={`rounded-2xl border p-3.5 ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-100 bg-slate-50/80'}`}>
                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                                    <span>Bài viết</span>
                                    <FileText className="h-3.5 w-3.5 text-blue-500" />
                                </div>
                                <div className="mt-1 text-xl font-black text-blue-600 dark:text-blue-400">
                                    {userDetailExtra.stats ? userDetailExtra.stats.postCount : (selectedUserDetail.postCount || 0)}
                                </div>
                                {userDetailExtra.stats && (
                                    <div className="mt-0.5 text-[10px] text-slate-400">
                                        {userDetailExtra.stats.activePosts} hiện • {userDetailExtra.stats.hiddenPosts} ẩn
                                    </div>
                                )}
                            </div>

                            <div className={`rounded-2xl border p-3.5 ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-100 bg-slate-50/80'}`}>
                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                                    <span>Kết nối</span>
                                    <UsersIcon className="h-3.5 w-3.5 text-sky-500" />
                                </div>
                                <div className="mt-1 text-xl font-black text-sky-600 dark:text-sky-400">
                                    {selectedUserDetail.followers?.length || 0}
                                </div>
                                <div className="mt-0.5 text-[10px] text-slate-400">
                                    Theo dõi {selectedUserDetail.following?.length || 0} người
                                </div>
                            </div>

                            <div className={`rounded-2xl border p-3.5 ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-100 bg-slate-50/80'}`}>
                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                                    <span>Tương tác</span>
                                    <Heart className="h-3.5 w-3.5 text-rose-500" />
                                </div>
                                <div className="mt-1 text-xl font-black text-rose-500">
                                    {userDetailLoading ? '...' : (userDetailExtra.stats?.likesReceived ?? 0)}
                                </div>
                                <div className="mt-0.5 text-[10px] text-slate-400">
                                    Tim nhận • {userDetailExtra.stats?.commentsWritten ?? 0} bình luận
                                </div>
                            </div>

                            <div className={`rounded-2xl border p-3.5 ${
                                (userDetailExtra.stats?.totalReports || 0) > 0
                                    ? isDark ? 'border-rose-500/30 bg-rose-500/10' : 'border-rose-200 bg-rose-50/70'
                                    : isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-100 bg-slate-50/80'
                            }`}>
                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                                    <span>Báo cáo</span>
                                    <AlertTriangle className={`h-3.5 w-3.5 ${(userDetailExtra.stats?.totalReports || 0) > 0 ? 'text-rose-500' : 'text-emerald-500'}`} />
                                </div>
                                <div className={`mt-1 text-xl font-black ${(userDetailExtra.stats?.totalReports || 0) > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                                    {userDetailLoading ? '...' : (userDetailExtra.stats?.totalReports ?? 0)}
                                </div>
                                <div className="mt-0.5 text-[10px] text-slate-400">
                                    {userDetailExtra.stats?.pendingReports > 0
                                        ? `${userDetailExtra.stats.pendingReports} đang chờ xử lý`
                                        : 'Không có vi phạm chờ'}
                                </div>
                            </div>
                        </div>

                        {/* Additional Information */}
                        <div className={`rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-100 bg-slate-50/80'}`}>
                            <div className="flex items-center gap-2 min-w-0">
                                <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                                <span className={`font-semibold shrink-0 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Email:</span>
                                <span className="font-bold text-blue-600 dark:text-blue-400 truncate">{selectedUserDetail.email}</span>
                            </div>

                            <div className="flex items-center gap-2 min-w-0">
                                <Shield className="h-4 w-4 shrink-0 text-slate-400" />
                                <span className={`font-semibold shrink-0 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>ID:</span>
                                <span className="font-mono text-[11px] truncate text-slate-500 dark:text-slate-400">{selectedUserDetail._id}</span>
                                <button
                                    type="button"
                                    onClick={() => handleCopyUserId(selectedUserDetail._id)}
                                    title="Sao chép ID"
                                    className="ml-auto shrink-0 rounded-lg p-1 text-slate-400 hover:bg-blue-500/10 hover:text-blue-500 transition"
                                >
                                    {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                                </button>
                            </div>

                            <div className="flex items-center gap-2">
                                <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                                <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Tham gia:</span>
                                <span>{new Date(selectedUserDetail.createdAt).toLocaleString('vi-VN')}</span>
                            </div>

                            <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                                <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Cập nhật:</span>
                                <span>{selectedUserDetail.updatedAt ? new Date(selectedUserDetail.updatedAt).toLocaleString('vi-VN') : '—'}</span>
                            </div>
                        </div>

                        {/* Recent Posts by this User */}
                        <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <h4 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                    Bài viết gần đây ({userDetailExtra.recentPosts.length})
                                </h4>
                            </div>

                            {userDetailLoading ? (
                                <div className="flex items-center justify-center py-6 text-xs text-slate-400 gap-2">
                                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" /> Đang tải hoạt động...
                                </div>
                            ) : userDetailExtra.recentPosts.length === 0 ? (
                                <div className={`rounded-2xl border p-4 text-center text-xs text-slate-400 ${isDark ? 'border-slate-800 bg-slate-900/30' : 'border-slate-100 bg-slate-50'}`}>
                                    Người dùng này chưa đăng bài viết nào.
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {userDetailExtra.recentPosts.map((post) => (
                                        <div
                                            key={post._id}
                                            className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs ${isDark ? 'border-slate-800/80 bg-slate-900/40' : 'border-slate-100 bg-slate-50/70'}`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className={`truncate font-medium ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                                    {post.content || 'Bài viết chứa hình ảnh / media'}
                                                </p>
                                                <div className="mt-1 flex items-center gap-3 text-[10px] text-slate-400">
                                                    <span>{new Date(post.createdAt).toLocaleString('vi-VN')}</span>
                                                    <span className="flex items-center gap-1 text-rose-500 font-semibold">
                                                        <Heart className="h-3 w-3" /> {post.likesCount || 0}
                                                    </span>
                                                    <span className="flex items-center gap-1 text-blue-500 font-semibold">
                                                        <MessageSquare className="h-3 w-3" /> {post.commentsCount || 0}
                                                    </span>
                                                </div>
                                            </div>
                                            <span
                                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                    post.status === 'active'
                                                        ? 'bg-emerald-500/15 text-emerald-500'
                                                        : 'bg-rose-500/15 text-rose-500'
                                                }`}
                                            >
                                                {post.status === 'active' ? 'Hiển thị' : 'Đang ẩn'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* RBAC Role Assignment */}
                        {(ctxSuperAdmin || hasPermission('users.role')) && availableRoles.length > 0 && canManageUser(selectedUserDetail) && (
                            <div className={`mb-4 rounded-xl border p-3.5 ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50/70'}`}>
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <label className={`flex items-center gap-1.5 text-xs font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                        <KeyRound className="h-3.5 w-3.5 text-blue-500" />
                                        Phân quyền Ma trận (RBAC Role)
                                    </label>
                                    {selectedUserDetail.roleId?.name && (
                                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400">
                                            Đang giữ: {selectedUserDetail.roleId.name}
                                        </span>
                                    )}
                                </div>
                                <select
                                    disabled={assigningRole}
                                    value={selectedUserDetail.roleId?._id || ''}
                                    onChange={(e) => handleAssignRbacRole(selectedUserDetail, e.target.value)}
                                    className={`w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none transition ${
                                        isDark
                                            ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-500 disabled:opacity-60'
                                            : 'bg-white border-slate-200 text-slate-900 focus:border-blue-500 disabled:bg-slate-100'
                                    }`}
                                >
                                    <option value="">-- Không gán vai trò RBAC --</option>
                                    {availableRoles
                                        .filter((r) => r.slug !== 'super_admin' || ctxSuperAdmin)
                                        .map((r) => (
                                            <option key={r._id} value={r._id}>
                                                {r.name} ({(r.permissions || []).length} quyền)
                                            </option>
                                        ))}
                                </select>
                            </div>
                        )}

                        {/* Quick Actions Footer */}
                        <div className={`flex flex-wrap items-center justify-end gap-2 border-t pt-4 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                            {!canManageUser(selectedUserDetail) ? (
                                <div className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${isDark ? 'border-amber-500/20 bg-amber-500/10 text-amber-300' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
                                    <Shield className="h-4 w-4 shrink-0" />
                                    <span>
                                        {selectedUserDetail.isSuperAdmin
                                            ? 'Tài khoản Super Admin được bảo vệ tuyệt đối.'
                                            : 'Chỉ Super Admin mới có quyền hạ quyền, khóa hoặc xóa tài khoản Admin khác.'}
                                    </span>
                                </div>
                            ) : !(ctxSuperAdmin || hasPermission('users.role') || hasPermission('users.lock') || hasPermission('users.delete')) ? (
                                <div className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${isDark ? 'border-slate-800 bg-slate-900/60 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                                    <Eye className="h-4 w-4 shrink-0" />
                                    <span>Bạn đang ở chế độ chỉ xem (chưa được cấp quyền khóa, đổi quyền hoặc xóa người dùng).</span>
                                </div>
                            ) : (
                                <>
                                    {(ctxSuperAdmin || hasPermission('users.role')) && (
                                        <button
                                            type="button"
                                            onClick={() => handleToggleRole(selectedUserDetail)}
                                            className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-500 transition hover:bg-amber-500/20"
                                        >
                                            <ShieldCheck className="h-4 w-4" />
                                            {selectedUserDetail.role === 'admin' ? 'Hạ xuống User' : 'Nâng Admin'}
                                        </button>
                                    )}

                                    {(ctxSuperAdmin || hasPermission('users.lock')) && (
                                        <button
                                            type="button"
                                            onClick={() => handleToggleStatus(selectedUserDetail)}
                                            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                                                selectedUserDetail.status === 'blocked'
                                                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                                                    : 'border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                                            }`}
                                        >
                                            {selectedUserDetail.status === 'blocked' ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                                            {selectedUserDetail.status === 'blocked' ? 'Mở khóa' : 'Khóa tài khoản'}
                                        </button>
                                    )}

                                    {(ctxSuperAdmin || hasPermission('users.delete')) && (
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteUser(selectedUserDetail)}
                                            className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-500 transition hover:bg-red-500/20"
                                        >
                                            <Trash2 className="h-4 w-4" /> Xóa mềm
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}


            {/* CONFIRMATION MODAL */}
            <ConfirmModal {...confirmModal} onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))} />
        </div>
    );
}


export default UsersAdmin;
