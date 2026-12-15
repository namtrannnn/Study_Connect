import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {

    Search,
    Trash2,
    Loader2,
    ChevronLeft,
    ChevronRight,
    Eye,
    EyeOff,
    Clock,
    ArrowUpDown,
    MessageSquare,
    Heart,
    CornerDownRight,
    X,
    FileText,
    Calendar,
    ExternalLink,
    ImageIcon,
    Image as ImageIconSimple,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { getAdminComments, updateCommentStatus, deleteAdminComment, updatePostStatus, softDeleteAdminPost } from '../../../services/adminServices';
import { useAdminTheme, useAdminPermissions } from '../../../layout/Admin/index.jsx';
import useDebounce from '../../../hooks/useDebounce';
import ConfirmModal from '../../../components/ConfirmModal';
import AdminPostDetailModal from '../../../components/AdminPostDetailModal';
import AdminPagination from '../../../components/AdminPagination';
import AdminSelect from '../../../components/AdminSelect';



function CommentsAdmin() {
    const { isDark } = useAdminTheme();
    const { isSuperAdmin, hasPermission } = useAdminPermissions();
    const canHideComment = isSuperAdmin || hasPermission('comments.hide');
    const canDeleteComment = isSuperAdmin || hasPermission('comments.delete');
    const [loading, setLoading] = useState(true);
    const [comments, setComments] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, totalPages: 1, total: 0 });
    const [keyword, setKeyword] = useState('');
    const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'root' | 'reply'
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'hidden'
    const [timeRange, setTimeRange] = useState('all');
    const [sortBy, setSortBy] = useState('newest');
    const [actionLoadingId, setActionLoadingId] = useState('');
    const [selectedCommentDetail, setSelectedCommentDetail] = useState(null);
    const [selectedPostDetail, setSelectedPostDetail] = useState(null);
    const [modalImageIdx, setModalImageIdx] = useState(0);
    const [confirmModal, setConfirmModal] = useState({ isOpen: false });

    const debouncedKeyword = useDebounce(keyword.trim(), 400);

    const fetchComments = async (page = 1) => {
        try {
            setLoading(true);
            const res = await getAdminComments({
                keyword: debouncedKeyword,
                type: typeFilter,
                status: statusFilter,
                timeRange,
                sortBy,
                page,
                limit: 10,
            });
            if (res?.code === 200) {
                setComments(res.data.comments || []);
                setPagination(res.data.pagination || { page: 1, limit: 10, totalPages: 1, total: 0 });
            } else {
                toast.error(res?.message || 'Không thể tải danh sách bình luận');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Lỗi khi tải bình luận');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchComments(1);
    }, [debouncedKeyword, typeFilter, statusFilter, timeRange, sortBy]);

    // Smart display title for posts (handles text-less image-only posts)
    const getPostDisplayTitle = (post) => {
        if (!post) return 'Bài viết đã bị xóa';
        if (post.title && post.title.trim()) return post.title;
        if (post.content && post.content.trim()) return post.content;
        if (post.caption && post.caption.trim()) return post.caption;
        const imgList = post.images || post.media || [];
        if (imgList.length > 0) return `📷 [Bài viết ${imgList.length} hình ảnh]`;
        return 'Bài viết không có tiêu đề';
    };

    const handleToggleStatus = (comment) => {
        const isHiding = comment.status !== 'hidden';
        const newStatus = isHiding ? 'hidden' : 'active';

        setConfirmModal({
            isOpen: true,
            title: isHiding ? 'Ẩn bình luận' : 'Hiện bình luận',
            message: isHiding
                ? 'Ẩn bình luận này khỏi bài viết? Người dùng khác sẽ không xem được bình luận này.'
                : 'Hiện lại bình luận này trên bài viết?',
            confirmText: isHiding ? 'Ẩn ngay' : 'Hiện lại',
            type: isHiding ? 'warning' : 'info',
            onConfirm: async () => {
                try {
                    setActionLoadingId(comment._id);
                    setConfirmModal({ isOpen: false });
                    const res = await updateCommentStatus(comment._id, newStatus);
                    if (res?.code === 200) {
                        toast.success(res.message);
                        setComments((prev) => prev.map((c) => (c._id === comment._id ? { ...c, status: newStatus } : c)));
                        if (selectedCommentDetail?._id === comment._id) {
                            setSelectedCommentDetail((prev) => (prev ? { ...prev, status: newStatus } : null));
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

    const handleDelete = (comment) => {
        const userName = comment.user_id?.fullName || 'người dùng';
        setConfirmModal({
            isOpen: true,
            title: 'Xóa bình luận vi phạm',
            message: `Xóa bình luận này của "${userName}"? Thao tác này không thể hoàn tác.`,
            confirmText: 'Xóa bình luận',
            type: 'danger',
            onConfirm: async () => {
                try {
                    setActionLoadingId(comment._id);
                    setConfirmModal({ isOpen: false });
                    const res = await deleteAdminComment(comment._id);
                    if (res?.code === 200) {
                        toast.success('Đã xóa bình luận vi phạm');
                        setComments((prev) => prev.filter((c) => c._id !== comment._id));
                        if (selectedCommentDetail?._id === comment._id) {
                            setSelectedCommentDetail(null);
                        }
                    }
                } catch (err) {
                    toast.error(err?.response?.data?.message || 'Xóa bình luận thất bại');
                } finally {
                    setActionLoadingId('');
                }
            },
        });
    };

    const handleOpenPostDetail = (post) => {
        if (!post) return;
        setSelectedPostDetail(post);
        setModalImageIdx(0);
    };

    const handleTogglePostStatus = (post) => {
        const isHiding = post.status !== 'hidden';
        const newStatus = isHiding ? 'hidden' : 'active';

        setConfirmModal({
            isOpen: true,
            title: isHiding ? 'Ẩn bài viết' : 'Hiện bài viết',
            message: isHiding ? 'Bạn có chắc muốn ẨN bài viết này khỏi Feed?' : 'Hiện lại bài viết này trên Feed?',
            confirmText: isHiding ? 'Ẩn bài viết' : 'Hiện lại',
            type: isHiding ? 'warning' : 'info',
            onConfirm: async () => {
                try {
                    setConfirmModal({ isOpen: false });
                    const res = await updatePostStatus(post._id, newStatus);
                    if (res?.code === 200) {
                        toast.success(res.message);
                        setSelectedPostDetail((prev) => (prev ? { ...prev, status: newStatus } : null));
                    }
                } catch (err) {
                    toast.error(err?.response?.data?.message || 'Cập nhật bài viết thất bại');
                }
            },
        });
    };

    const handleDeletePost = (post) => {
        setConfirmModal({
            isOpen: true,
            title: 'Xóa vĩnh viễn bài viết',
            message: 'Xóa vĩnh viễn bài viết này khỏi hệ thống? Thao tác này không thể hoàn tác.',
            confirmText: 'Xóa bài viết',
            type: 'danger',
            onConfirm: async () => {
                try {
                    setConfirmModal({ isOpen: false });
                    const res = await softDeleteAdminPost(post._id);
                    if (res?.code === 200) {
                        toast.success('Đã xóa bài viết thành công');
                        setSelectedPostDetail(null);
                    }
                } catch (err) {
                    toast.error(err?.response?.data?.message || 'Không thể xóa bài viết');
                }
            },
        });
    };

    // Helper for rendering post author safely
    const getPostAuthor = (post) => {
        if (!post) return null;
        return post.user_id || post.author || null;
    };

    // Helper for post images list
    const getPostImages = (post) => {
        if (!post) return [];
        return post.images && post.images.length > 0 ? post.images : post.media || [];
    };

    return (
        <div className="space-y-6">
            {/* Toolbar & Filters */}
            <div
                className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-6 backdrop-blur-xl ${
                    isDark ? 'border-white/10 bg-[#0f172a]/80' : 'border-slate-200 bg-white shadow-sm'
                }`}
            >
                <div className="relative min-w-[280px] flex-1 max-w-md">
                    <Search className={`absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 ${isDark ? 'text-gray-400' : 'text-slate-400'}`} />
                    <input
                        type="text"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                        placeholder="Tìm kiếm nội dung bình luận..."
                        className={`h-11 w-full rounded-2xl border pl-11 pr-4 text-xs font-medium outline-none transition ${
                            isDark
                                ? 'border-white/10 bg-white/5 text-white focus:border-indigo-500 placeholder:text-gray-500'
                                : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-indigo-500 placeholder:text-slate-400'
                        }`}
                    />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {/* Category Filter */}
                    <div className={`flex items-center gap-1 rounded-2xl border p-1 text-xs ${isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-100'}`}>
                        {[
                            { id: 'all', label: 'Tất cả' },
                            { id: 'root', label: 'Bình luận chính' },
                            { id: 'reply', label: 'Phản hồi' },
                        ].map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setTypeFilter(item.id)}
                                className={`rounded-xl px-3 py-1.5 font-semibold transition ${
                                    typeFilter === item.id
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

                    {/* Status Filter */}
                    <div className={`flex items-center gap-1 rounded-2xl border p-1 text-xs ${isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-100'}`}>
                        {[
                            { id: 'all', label: 'Mọi trạng thái' },
                            { id: 'active', label: 'Hiển thị' },
                            { id: 'hidden', label: 'Đã ẩn' },
                        ].map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setStatusFilter(item.id)}
                                className={`rounded-xl px-2.5 py-1.5 font-semibold transition ${
                                    statusFilter === item.id
                                        ? 'bg-amber-600 text-white shadow-md'
                                        : isDark
                                        ? 'text-gray-400 hover:text-white'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    {/* Time Range Filter */}
                    <AdminSelect
                        value={timeRange}
                        onChange={(val) => setTimeRange(val)}
                        icon={Clock}
                        options={[
                            { value: 'all', label: 'Mọi lúc' },
                            { value: 'today', label: 'Hôm nay' },
                            { value: 'week', label: '7 ngày qua' },
                            { value: 'month', label: 'Tháng này' },
                        ]}
                    />

                    {/* Sort By Filter */}
                    <AdminSelect
                        value={sortBy}
                        onChange={(val) => setSortBy(val)}
                        icon={ArrowUpDown}
                        options={[
                            { value: 'newest', label: 'Mới nhất' },
                            { value: 'oldest', label: 'Cũ nhất' },
                            { value: 'popular', label: 'Hot nhất' },
                        ]}
                    />

                </div>
            </div>

            {/* Comments Table */}
            <div className={`overflow-hidden rounded-3xl border backdrop-blur-xl shadow-2xl ${isDark ? 'border-white/10 bg-[#0f172a]/80' : 'border-slate-200 bg-white'}`}>
                <div className="no-scrollbar overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className={`border-b uppercase tracking-wider font-bold ${isDark ? 'border-white/10 bg-white/[0.03] text-gray-400' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                            <tr>
                                <th className="px-6 py-4">Người bình luận</th>
                                <th className="px-6 py-4">Nội dung bình luận</th>
                                <th className="px-6 py-4">Thuộc Bài viết</th>
                                <th className="px-6 py-4">Thời gian</th>
                                <th className="px-6 py-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className={`divide-y ${isDark ? 'divide-white/5' : 'divide-slate-100'}`}>
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="py-12 text-center text-gray-400">
                                        <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-500" />
                                        <p className="mt-2 font-medium">Đang tải danh sách bình luận...</p>
                                    </td>
                                </tr>
                            ) : comments.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-12 text-center text-gray-400">
                                        Không tìm thấy bình luận nào phù hợp.
                                    </td>
                                </tr>
                            ) : (
                                comments.map((c) => {
                                    const isReply = Boolean(c.parentComment);
                                    const isHidden = c.status === 'hidden';
                                    const isProcessing = actionLoadingId === c._id;
                                    const postTitle = getPostDisplayTitle(c.post_id);

                                    return (
                                        <tr
                                            key={c._id}
                                            onClick={() => setSelectedCommentDetail(c)}
                                            className={`transition cursor-pointer ${isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-slate-50'}`}
                                        >
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3 min-w-[180px]">
                                                    <img
                                                        src={c.user_id?.avatar || 'https://via.placeholder.com/150'}
                                                        alt="Avatar"
                                                        className="h-9 w-9 shrink-0 rounded-2xl object-cover ring-1 ring-black/10"
                                                    />
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <h4 className={`truncate font-bold text-xs ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                                                {c.user_id?.fullName || 'Người dùng'}
                                                            </h4>
                                                            {isHidden && (
                                                                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[9px] font-bold text-amber-500 border border-amber-500/30">
                                                                    Ẩn
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className={`truncate text-[11px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                                                            @{c.user_id?.username || 'user'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-6 py-4 font-medium max-w-xs">
                                                {isReply && (
                                                    <div className="flex items-center gap-1 text-[10px] font-bold text-indigo-400 mb-0.5">
                                                        <CornerDownRight className="h-3 w-3" />
                                                        Phản hồi {c.replyToUser?.fullName ? `@${c.replyToUser.username}` : ''}
                                                    </div>
                                                )}
                                                <p className={`line-clamp-2 truncate ${isDark ? 'text-gray-200' : 'text-slate-800'}`}>
                                                    {c.content || 'Hình ảnh / Sticker'}
                                                </p>
                                                {c.moderation && (
                                                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                                        {c.moderation.isToxic ? (
                                                            <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-400 border border-rose-500/20" title={c.moderation.reason || 'Tiêu cực'}>
                                                                <ShieldAlert className="h-2.5 w-2.5" />
                                                                {c.moderation.label || 'TOXIC'} • {c.moderation.toxicScore || 85}đ
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400 border border-emerald-500/20">
                                                                <ShieldCheck className="h-2.5 w-2.5" />
                                                                CLEAN
                                                            </span>
                                                        )}
                                                        {c.moderation.reason && c.moderation.isToxic && (
                                                            <span className="text-[10px] text-gray-400 truncate max-w-[130px]" title={c.moderation.reason}>
                                                                {c.moderation.reason}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>

                                            <td className="px-6 py-4 max-w-xs" onClick={(e) => e.stopPropagation()}>
                                                {c.post_id ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenPostDetail(c.post_id)}
                                                        className="flex items-center gap-1 font-semibold text-indigo-400 hover:text-indigo-300 hover:underline text-left truncate max-w-xs"
                                                        title="Bấm để xem bài viết gốc"
                                                    >
                                                        <span className="truncate">{postTitle}</span>
                                                        <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                                                    </button>
                                                ) : (
                                                    <span className="text-gray-400 italic">Bài viết đã bị xóa</span>
                                                )}
                                            </td>

                                            <td className={`px-6 py-4 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                                                {new Date(c.createdAt).toLocaleString('vi-VN')}
                                            </td>

                                            <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {canHideComment && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleStatus(c)}
                                                            className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                                                                isHidden ? 'bg-amber-500/10 text-amber-500' : 'bg-slate-500/10 text-slate-400'
                                                            }`}
                                                            title={isHidden ? 'Hiện bình luận' : 'Ẩn bình luận'}
                                                        >
                                                            <EyeOff className="h-4 w-4" />
                                                        </button>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedCommentDetail(c)}
                                                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500 transition hover:bg-indigo-500/20"
                                                        title="Xem chi tiết"
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </button>

                                                    {canDeleteComment && (
                                                        <button
                                                            type="button"
                                                            disabled={isProcessing}
                                                            onClick={() => handleDelete(c)}
                                                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-500/10 text-red-500 transition hover:bg-red-500/20 disabled:opacity-50"
                                                            title="Xóa bình luận vi phạm"
                                                        >
                                                            {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                                        </button>
                                                    )}
                                                </div>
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
                    onPageChange={(p) => fetchComments(p)}
                />
            </div>

            {/* ================= COMMENT DETAIL MODAL ================= */}
            {selectedCommentDetail && createPortal(
                <div
                    onClick={() => setSelectedCommentDetail(null)}
                    className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`relative w-full max-w-xl max-h-[90vh] overflow-y-auto no-scrollbar rounded-3xl border p-6 shadow-2xl space-y-5 ${isDark ? 'border-white/10 bg-[#0f172a] text-white' : 'border-slate-200 bg-white text-slate-900'}`}
                    >
                        {/* Header */}
                        <div className={`flex items-center justify-between border-b pb-4 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                            <div className="flex items-center gap-3">
                                <img
                                    src={selectedCommentDetail.user_id?.avatar || 'https://via.placeholder.com/150'}
                                    alt="Avatar"
                                    className="h-11 w-11 rounded-2xl object-cover ring-2 ring-indigo-500/50 shadow-lg"
                                />
                                <div>
                                    <h4 className="font-bold text-sm">{selectedCommentDetail.user_id?.fullName}</h4>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>@{selectedCommentDetail.user_id?.username}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {selectedCommentDetail.status === 'hidden' && (
                                    <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-500 border border-amber-500/30">Đã ẩn</span>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setSelectedCommentDetail(null)}
                                    className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${isDark ? 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        </div>

                        {/* Parent comment indicator if it's a reply */}
                        {selectedCommentDetail.parentComment && (
                            <div className="rounded-2xl bg-indigo-500/10 border border-indigo-500/20 p-3.5 space-y-2 text-xs text-indigo-300">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 font-bold text-indigo-400">
                                        <CornerDownRight className="h-4 w-4 shrink-0" />
                                        <span>Đang phản hồi bình luận của:</span>
                                    </div>
                                    {selectedCommentDetail.parentComment?.user && (
                                        <div className="flex items-center gap-1.5 font-bold text-white text-[11px]">
                                            <img
                                                src={selectedCommentDetail.parentComment.user.avatar || 'https://via.placeholder.com/150'}
                                                alt=""
                                                className="h-5 w-5 rounded-full object-cover"
                                            />
                                            <span>{selectedCommentDetail.parentComment.user.fullName}</span>
                                            <span className="text-gray-400 font-normal">@{selectedCommentDetail.parentComment.user.username}</span>
                                        </div>
                                    )}
                                </div>
                                {selectedCommentDetail.parentComment?.content && (
                                    <p className="line-clamp-3 italic opacity-90 pl-4 border-l-2 border-indigo-400/40 ml-1 text-slate-200">
                                        "{selectedCommentDetail.parentComment.content}"
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Content */}
                        <div className="space-y-1">
                            <label className={`text-[11px] font-extrabold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                                Nội dung bình luận đang xem:
                            </label>
                            <div className={`rounded-2xl border p-4 text-xs font-medium leading-relaxed whitespace-pre-wrap ${isDark ? 'border-white/5 bg-white/[0.02] text-gray-200' : 'border-slate-100 bg-slate-50 text-slate-800'}`}>
                                {selectedCommentDetail.content}
                            </div>
                        </div>

                        {/* Moderation Details Card */}
                        {selectedCommentDetail.moderation && (
                            <div className={`rounded-2xl border p-4 space-y-3 ${
                                selectedCommentDetail.moderation.isToxic 
                                    ? (isDark ? 'border-rose-500/20 bg-rose-500/5' : 'border-rose-200 bg-rose-50/60')
                                    : (isDark ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-emerald-200 bg-emerald-50/60')
                            }`}>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        {selectedCommentDetail.moderation.isToxic ? (
                                            <ShieldAlert className="h-4 w-4 text-rose-500" />
                                        ) : (
                                            <ShieldCheck className="h-4 w-4 text-emerald-500" />
                                        )}
                                        <span className={`font-bold text-xs uppercase tracking-wider ${
                                            selectedCommentDetail.moderation.isToxic ? 'text-rose-500 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                                        }`}>
                                            {selectedCommentDetail.moderation.isToxic ? 'Đánh giá: Tiêu cực / Độc hại' : 'Đánh giá: An toàn / Hợp lệ'}
                                        </span>
                                    </div>
                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                                        selectedCommentDetail.moderation.isToxic
                                            ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                                            : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                    }`}>
                                        {selectedCommentDetail.moderation.label || 'CLEAN'}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-black/5 dark:border-white/5">
                                    <div>
                                        <span className="text-[10px] text-gray-400 block mb-0.5">Điểm vi phạm:</span>
                                        <div className="flex items-center gap-2">
                                            <span className="font-extrabold text-xs">{selectedCommentDetail.moderation.toxicScore || 0}/100</span>
                                            <div className="flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all ${
                                                        selectedCommentDetail.moderation.toxicScore >= 90
                                                            ? 'bg-rose-500'
                                                            : selectedCommentDetail.moderation.toxicScore >= 70
                                                            ? 'bg-amber-500'
                                                            : 'bg-emerald-500'
                                                    }`}
                                                    style={{ width: `${selectedCommentDetail.moderation.toxicScore || 0}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <span className="text-[10px] text-gray-400 block mb-0.5">Công nghệ kiểm tra:</span>
                                        <span className="font-bold text-xs text-indigo-400">
                                            {selectedCommentDetail.moderation.engine === 'visobert' ? 'ViSoBERT (AI Deep Learning)' : 'Local Regex Engine (0ms)'}
                                        </span>
                                    </div>
                                </div>

                                {/* XAI: Bóc tách phân tích chi tiết của AI */}
                                {selectedCommentDetail.moderation.details ? (
                                    <div className={`rounded-2xl border p-4 space-y-3.5 shadow-xl ${
                                        isDark ? 'border-white/10 bg-[#162032]' : 'border-slate-200 bg-slate-50'
                                    }`}>
                                        <div className={`flex items-center justify-between border-b pb-2.5 ${
                                            isDark ? 'border-white/10' : 'border-slate-200'
                                        }`}>
                                            <div className="flex items-center gap-2">
                                                <span className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse" />
                                                <span className={`text-xs font-black uppercase tracking-wider ${
                                                    isDark ? 'text-white' : 'text-slate-900'
                                                }`}>
                                                    Bóc tách quyết định kiểm duyệt
                                                </span>
                                            </div>
                                            {selectedCommentDetail.moderation.details.rawLabel && (() => {
                                                const rawLabel = selectedCommentDetail.moderation.details.rawLabel;
                                                const rawConf = selectedCommentDetail.moderation.details.rawConfidence;
                                                let labelName = rawLabel;
                                                if (rawLabel === 'NEG') labelName = 'Tiêu cực (NEG)';
                                                else if (rawLabel === 'POS') labelName = 'Tích cực (POS)';
                                                else if (rawLabel === 'NEU') labelName = 'Trung tính (NEU)';
                                                else if (rawLabel === 'REGEX_VIOLATION' || rawLabel === 'VIOLATION') labelName = 'Vi phạm tiêu chuẩn';
                                                else if (rawLabel === 'CLEAN') labelName = 'An toàn';

                                                const confText = rawConf > 0 ? `(${Math.round(rawConf * 100)}%)` : '(Dữ liệu cũ)';
                                                const isNegative = rawLabel === 'NEG' || rawLabel === 'REGEX_VIOLATION' || rawLabel === 'VIOLATION';
                                                const isPositive = rawLabel === 'POS';

                                                return (
                                                    <span className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold tracking-wide shadow-sm border ${
                                                        isNegative
                                                            ? (isDark ? 'bg-rose-500/25 text-rose-300 border-rose-500/40' : 'bg-rose-100 text-rose-800 border-rose-300')
                                                            : isPositive
                                                            ? (isDark ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/40' : 'bg-emerald-100 text-emerald-800 border-emerald-300')
                                                            : (isDark ? 'bg-sky-500/25 text-sky-300 border-sky-500/40' : 'bg-sky-100 text-sky-800 border-sky-300')
                                                    }`}>
                                                        Sắc thái gốc AI: {labelName} {confText}
                                                    </span>
                                                );
                                            })()}
                                        </div>

                                        {selectedCommentDetail.moderation.details.detectedBehavior && (
                                            <div className="flex items-center gap-2 text-xs">
                                                <span className={`font-semibold ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>Nhóm hành vi:</span>
                                                <span className={`font-extrabold text-xs px-2.5 py-1 rounded-lg border ${
                                                    isDark ? 'text-white bg-white/10 border-white/15' : 'text-slate-900 bg-slate-200/70 border-slate-300'
                                                }`}>
                                                    {selectedCommentDetail.moderation.details.detectedBehavior}
                                                </span>
                                            </div>
                                        )}

                                        {selectedCommentDetail.moderation.details.matchedKeywords && selectedCommentDetail.moderation.details.matchedKeywords.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                                <span className={`font-semibold ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>Cụm từ vi phạm:</span>
                                                {selectedCommentDetail.moderation.details.matchedKeywords.map((kw, idx) => (
                                                    <span key={idx} className={`rounded-lg px-2.5 py-1 font-black text-xs border shadow-sm ${
                                                        isDark ? 'bg-rose-500/30 text-rose-200 border-rose-500/50' : 'bg-rose-100 text-rose-800 border-rose-300'
                                                    }`}>
                                                        "{kw}"
                                                    </span>
                                                ))}
                                            </div>
                                        )}

                                        {selectedCommentDetail.moderation.details.explanation && (
                                            <div className={`rounded-xl border p-3.5 text-xs leading-relaxed font-semibold shadow-sm ${
                                                isDark ? 'bg-indigo-950/60 border-indigo-500/40 text-indigo-100' : 'bg-indigo-50/90 border-indigo-200 text-indigo-950'
                                            }`}>
                                                <span className={`font-black mr-1.5 ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>💡 Giải trình:</span>
                                                {selectedCommentDetail.moderation.details.explanation}
                                            </div>
                                        )}
                                    </div>
                                ) : selectedCommentDetail.moderation.reason ? (
                                    <div className={`text-xs pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                                        <span className={`text-[10px] block mb-0.5 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Lý do phát hiện:</span>
                                        <span className={`font-medium text-[11px] ${isDark ? 'text-gray-200' : 'text-slate-800'}`}>
                                            {selectedCommentDetail.moderation.reason}
                                        </span>
                                    </div>
                                ) : null}
                            </div>
                        )}

                        {/* Child Replies List if any */}
                        {selectedCommentDetail.replies && selectedCommentDetail.replies.length > 0 && (
                            <div className="space-y-2">
                                <label className={`text-[11px] font-extrabold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                                    Các câu trả lời bên dưới bình luận này ({selectedCommentDetail.replies.length}):
                                </label>
                                <div className="space-y-2 max-h-48 overflow-y-auto no-scrollbar pr-1">
                                    {selectedCommentDetail.replies.map((reply) => (
                                        <div key={reply._id} className={`rounded-xl p-3 border space-y-1.5 ${isDark ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50'}`}>
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <img src={reply.user?.avatar || 'https://via.placeholder.com/150'} alt="" className="h-6 w-6 rounded-full object-cover" />
                                                    <span className="font-bold text-xs">{reply.user?.fullName}</span>
                                                    <span className="text-[10px] text-gray-400">@{reply.user?.username}</span>
                                                    {reply.status === 'hidden' && (
                                                        <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[9px] font-bold text-amber-500 border border-amber-500/30">Đã ẩn</span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {canHideComment && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleStatus(reply)}
                                                            className={`text-[10px] font-bold px-2 py-0.5 rounded transition ${
                                                                reply.status === 'hidden' ? 'text-amber-500 bg-amber-500/10' : 'text-gray-400 hover:text-amber-400'
                                                            }`}
                                                        >
                                                            {reply.status === 'hidden' ? 'Hiện' : 'Ẩn'}
                                                        </button>
                                                    )}
                                                    {canDeleteComment && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(reply)}
                                                            className="text-[10px] font-bold text-rose-500 px-2 py-0.5 rounded hover:bg-rose-500/10 transition"
                                                        >
                                                            Xóa
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            <p className={`text-xs font-medium ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>{reply.content}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Belong to post - Interactive Button */}
                        {selectedCommentDetail.post_id && (
                            <div
                                onClick={() => handleOpenPostDetail(selectedCommentDetail.post_id)}
                                className={`group rounded-2xl border p-3.5 text-xs space-y-1 cursor-pointer transition ${
                                    isDark ? 'border-white/5 bg-white/[0.02] hover:bg-white/[0.06]' : 'border-slate-100 bg-slate-50 hover:bg-slate-100'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 font-bold text-indigo-400">
                                        <FileText className="h-4 w-4" />
                                        <span>Thuộc Bài viết:</span>
                                    </div>
                                    <span className="flex items-center gap-1 text-[11px] font-bold text-indigo-500 group-hover:underline">
                                        Xem chi tiết bài viết <ExternalLink className="h-3 w-3" />
                                    </span>
                                </div>
                                <p className={`font-semibold line-clamp-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    {getPostDisplayTitle(selectedCommentDetail.post_id)}
                                </p>
                            </div>
                        )}

                        {/* Stats */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className={`rounded-2xl border p-3 text-center ${isDark ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50'}`}>
                                <div className="flex items-center justify-center gap-1 text-rose-500 font-extrabold text-lg">
                                    <Heart className="h-4 w-4" /> {selectedCommentDetail.likesCount || 0}
                                </div>
                                <div className="text-[11px] font-medium text-gray-400 mt-0.5">Lượt thích</div>
                            </div>
                            <div className={`rounded-2xl border p-3 text-center ${isDark ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50'}`}>
                                <div className="flex items-center justify-center gap-1 text-blue-500 font-extrabold text-lg">
                                    <MessageSquare className="h-4 w-4" /> {selectedCommentDetail.repliesCount || 0}
                                </div>
                                <div className="text-[11px] font-medium text-gray-400 mt-0.5">Câu trả lời</div>
                            </div>
                        </div>

                        {/* Meta */}
                        <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                            <Calendar className="h-3.5 w-3.5" />
                            <span>Đăng vào: {new Date(selectedCommentDetail.createdAt).toLocaleString('vi-VN')}</span>
                            {selectedCommentDetail.isEdited && (
                                <span className="ml-2 text-amber-500 font-semibold">(Đã chỉnh sửa)</span>
                            )}
                        </div>

                        {/* Actions */}
                        {(canHideComment || canDeleteComment) && (
                            <div className={`flex items-center justify-end gap-2 border-t pt-4 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                                {canHideComment && (
                                    <button
                                        type="button"
                                        onClick={() => handleToggleStatus(selectedCommentDetail)}
                                        className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                                            selectedCommentDetail.status === 'hidden'
                                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                                                : 'border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
                                        }`}
                                    >
                                        <EyeOff className="h-4 w-4" />
                                        {selectedCommentDetail.status === 'hidden' ? 'Hiện bình luận' : 'Ẩn bình luận'}
                                    </button>
                                )}

                                {canDeleteComment && (
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(selectedCommentDetail)}
                                        className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-500 transition hover:bg-red-500/20"
                                    >
                                        <Trash2 className="h-4 w-4" /> Xóa bình luận
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            {/* REUSABLE POST DETAIL VIEWER MODAL */}
            <AdminPostDetailModal
                post={selectedPostDetail}
                onClose={() => setSelectedPostDetail(null)}
                onUpdatePost={(updatedPost) => {
                    setSelectedPostDetail(updatedPost);
                }}
            />



            {/* CONFIRMATION MODAL */}
            <ConfirmModal {...confirmModal} onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))} />
        </div>
    );
}

export default CommentsAdmin;
