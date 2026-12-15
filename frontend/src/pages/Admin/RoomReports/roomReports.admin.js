import { useEffect, useState } from 'react';
import {
    ShieldAlert,
    MessageSquareWarning,
    Users,
    MessageSquare,
    Lock,
    Unlock,
    CheckCircle2,
    XCircle,
    Loader2,
    Bot,
    Sparkles,
    Search,
    RefreshCw,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
    getAdminRoomReports,
    resolveAdminRoomReport,
    getAdminGroupRooms,
    updateAdminRoomStatus,
    analyzeReportWithAI,
} from '../../../services/adminServices';
import { useAdminTheme, useAdminPermissions } from '../../../layout/Admin/index.jsx';
import useDebounce from '../../../hooks/useDebounce';
import AdminPagination from '../../../components/AdminPagination';

const REASON_LABELS = {
    spam: 'Spam / Lừa đảo',
    violence: 'Bạo lực / Đe dọa',
    harassment: 'Quấy rối / Bắt nạt',
    hate_speech: 'Ngôn từ thù ghét',
    misinformation: 'Thông tin sai lệch',
    sexual_content: 'Nội dung nhạy cảm 18+',
    other: 'Lý do khác',
};

function RoomReportsAdmin() {
    const { isDark } = useAdminTheme();
    const { isSuperAdmin, hasPermission } = useAdminPermissions();
    const canManageRoomReports = isSuperAdmin || hasPermission('room_reports.manage');
    const [activeTab, setActiveTab] = useState('reports'); // 'reports' | 'rooms'

    // Tab 1: Room Reports State
    const [reportsLoading, setReportsLoading] = useState(true);
    const [reports, setReports] = useState([]);
    const [pendingCount, setPendingCount] = useState(0);
    const [reportStatus, setReportStatus] = useState('all');
    const [reportPage, setReportPage] = useState({ page: 1, limit: 10, totalPages: 1, total: 0 });
    const [analyzingId, setAnalyzingId] = useState('');
    const [resolvingId, setResolvingId] = useState('');

    // Tab 2: Group Rooms State
    const [roomsLoading, setRoomsLoading] = useState(true);
    const [rooms, setRooms] = useState([]);
    const [roomKeyword, setRoomKeyword] = useState('');
    const [roomStatus, setRoomStatus] = useState('all');
    const [roomPage, setRoomPage] = useState({ page: 1, limit: 10, totalPages: 1, total: 0 });
    const [togglingRoomId, setTogglingRoomId] = useState('');

    const debouncedRoomKeyword = useDebounce(roomKeyword.trim(), 400);

    const fetchRoomReports = async (page = 1) => {
        try {
            setReportsLoading(true);
            const res = await getAdminRoomReports({ status: reportStatus, page, limit: 10 });
            if (res?.code === 200) {
                setReports(res.data.reports || []);
                setPendingCount(res.data.pendingCount || 0);
                setReportPage(res.data.pagination || { page: 1, limit: 10, totalPages: 1, total: 0 });
            } else {
                toast.error(res?.message || 'Không thể tải báo cáo nhóm chat');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Lỗi khi tải báo cáo nhóm chat');
        } finally {
            setReportsLoading(false);
        }
    };

    const fetchGroupRooms = async (page = 1) => {
        try {
            setRoomsLoading(true);
            const res = await getAdminGroupRooms({
                keyword: debouncedRoomKeyword,
                status: roomStatus,
                page,
                limit: 10,
            });
            if (res?.code === 200) {
                setRooms(res.data.rooms || []);
                setRoomPage(res.data.pagination || { page: 1, limit: 10, totalPages: 1, total: 0 });
            } else {
                toast.error(res?.message || 'Không thể tải danh sách nhóm chat');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Lỗi khi tải danh sách nhóm chat');
        } finally {
            setRoomsLoading(false);
        }
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => {
        fetchRoomReports(1);
    }, [reportStatus]);

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (activeTab === 'rooms') {
            fetchGroupRooms(1);
        }
    }, [activeTab, debouncedRoomKeyword, roomStatus]);

    const handleAnalyzeAI = async (reportId) => {
        try {
            setAnalyzingId(reportId);
            const res = await analyzeReportWithAI(reportId);
            if (res?.code === 200) {
                toast.success('Đã phân tích bằng chứng nhóm chat bằng Gemini AI!');
                setReports((prev) =>
                    prev.map((r) => (r._id === reportId ? { ...r, aiAnalysis: res.data } : r))
                );
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Không thể phân tích bằng AI');
        } finally {
            setAnalyzingId('');
        }
    };

    const handleResolveReport = async (reportId, action) => {
        try {
            setResolvingId(reportId);
            const res = await resolveAdminRoomReport(reportId, action);
            if (res?.code === 200) {
                toast.success(res.message || 'Đã xử lý báo cáo nhóm chat');
                fetchRoomReports(reportPage.page);
                if (activeTab === 'rooms') fetchGroupRooms(roomPage.page);
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Xử lý báo cáo thất bại');
        } finally {
            setResolvingId('');
        }
    };

    const handleToggleRoomStatus = async (room) => {
        const nextStatus = room.status === 'blocked' ? 'active' : 'blocked';
        try {
            setTogglingRoomId(room._id);
            const res = await updateAdminRoomStatus(room._id, nextStatus);
            if (res?.code === 200) {
                toast.success(res.message);
                setRooms((prev) =>
                    prev.map((item) => (item._id === room._id ? { ...item, status: nextStatus } : item))
                );
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Cập nhật trạng thái nhóm thất bại');
        } finally {
            setTogglingRoomId('');
        }
    };

    return (
        <div className="space-y-6">
            {/* Top Tabs & Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800/80 pb-4">
                <div
                    className={`inline-flex items-center gap-1 rounded-2xl border p-1 text-xs ${
                        isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-200 bg-slate-100/80'
                    }`}
                >
                    <button
                        type="button"
                        onClick={() => setActiveTab('reports')}
                        className={`flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition ${
                            activeTab === 'reports'
                                ? 'bg-blue-600 text-white shadow-sm'
                                : isDark
                                ? 'text-slate-400 hover:text-white'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <ShieldAlert className="h-4 w-4" />
                        <span>Báo cáo Nhóm chat</span>
                        {pendingCount > 0 && (
                            <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                    activeTab === 'reports'
                                        ? 'bg-white/20 text-white'
                                        : 'bg-rose-500 text-white'
                                }`}
                            >
                                {pendingCount}
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('rooms')}
                        className={`flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition ${
                            activeTab === 'rooms'
                                ? 'bg-blue-600 text-white shadow-sm'
                                : isDark
                                ? 'text-slate-400 hover:text-white'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Users className="h-4 w-4" />
                        <span>Danh sách Nhóm chat</span>
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => (activeTab === 'reports' ? fetchRoomReports(reportPage.page) : fetchGroupRooms(roomPage.page))}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        isDark
                            ? 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-blue-500/50 hover:text-blue-400'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600'
                    }`}
                >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Làm mới</span>
                </button>
            </div>

            {/* TAB 1: BÁO CÁO NHÓM CHAT */}
            {activeTab === 'reports' ? (
                <div className="space-y-5">
                    {/* Status Filter */}
                    <div
                        className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 backdrop-blur-xl ${
                            isDark ? 'border-white/10 bg-[#0f172a]/80' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                    >
                        <div className="flex items-center gap-2.5 text-xs">
                            <MessageSquareWarning className="h-5 w-5 text-amber-500" />
                            <div>
                                <p className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    Xử lý báo cáo nhóm trò chuyện
                                </p>
                                <p className="text-[11px] text-slate-400">
                                    Chỉ hiển thị thông tin nhóm và đoạn tin nhắn bằng chứng do người báo cáo đính kèm
                                </p>
                            </div>
                        </div>

                        <div
                            className={`flex items-center gap-1 rounded-2xl border p-1 text-xs ${
                                isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-100'
                            }`}
                        >
                            {[
                                { id: 'all', label: 'Tất cả' },
                                { id: 'pending', label: 'Chờ xử lý' },
                                { id: 'resolved', label: 'Đã xử lý' },
                                { id: 'dismissed', label: 'Đã bỏ qua' },
                            ].map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setReportStatus(item.id)}
                                    className={`rounded-xl px-3 py-1.5 font-semibold transition ${
                                        reportStatus === item.id
                                            ? 'bg-blue-600 text-white shadow-sm'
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

                    {reportsLoading ? (
                        <div className="flex h-64 flex-col items-center justify-center text-sm text-gray-400">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                            <p className="mt-2 font-medium">Đang tải danh sách báo cáo nhóm chat...</p>
                        </div>
                    ) : reports.length === 0 ? (
                        <div
                            className={`flex h-64 flex-col items-center justify-center rounded-3xl border p-8 text-center backdrop-blur-xl ${
                                isDark ? 'border-white/10 bg-[#0f172a]/80' : 'border-slate-200 bg-white shadow-xs'
                            }`}
                        >
                            <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-2" />
                            <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                Chưa có báo cáo nhóm chat nào
                            </h3>
                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                                Các nhóm chat hiện đang hoạt động ổn định và không có vi phạm.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {reports.map((report) => {
                                const room = report.roomDetails;
                                const ai = report.aiAnalysis || {};
                                const isAnalyzing = analyzingId === report._id;
                                const isResolving = resolvingId === report._id;
                                const evidence = Array.isArray(report.evidenceMessages) ? report.evidenceMessages : [];

                                return (
                                    <div
                                        key={report._id}
                                        className={`rounded-3xl border p-6 backdrop-blur-xl shadow-sm space-y-4 ${
                                            isDark ? 'border-white/10 bg-[#0f172a]/90' : 'border-slate-200 bg-white'
                                        }`}
                                    >
                                        {/* Report Header */}
                                        <div
                                            className={`flex flex-wrap items-center justify-between gap-3 border-b pb-4 ${
                                                isDark ? 'border-white/10' : 'border-slate-100'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <img
                                                    src={report.reporter_id?.avatar || 'https://via.placeholder.com/150'}
                                                    alt="Reporter"
                                                    className="h-10 w-10 rounded-2xl object-cover ring-1 ring-black/10"
                                                />
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className={`font-bold text-xs ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                                            {report.reporter_id?.fullName || 'Người dùng'}
                                                        </h4>
                                                        <span className="text-[11px] text-slate-400">
                                                            đã báo cáo nhóm chat
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-rose-500 font-semibold mt-0.5">
                                                        Lý do: "{REASON_LABELS[report.reasonCategory] || report.reasonCategory}"
                                                        {report.reason && (
                                                            <span className="text-slate-400 font-normal"> — {report.reason}</span>
                                                        )}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`rounded-full px-3 py-1 text-[11px] font-bold border ${
                                                        report.status === 'resolved'
                                                            ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                                                            : report.status === 'dismissed'
                                                            ? 'bg-slate-500/15 text-slate-400 border-slate-500/30'
                                                            : 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                                                    }`}
                                                >
                                                    {report.status === 'resolved'
                                                        ? 'Đã xử lý'
                                                        : report.status === 'dismissed'
                                                        ? 'Đã bỏ qua'
                                                        : 'Chờ xử lý'}
                                                </span>
                                                <span className="text-[11px] text-slate-400">
                                                    {new Date(report.createdAt).toLocaleString('vi-VN')}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Target Group Info */}
                                        <div
                                            className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 ${
                                                isDark ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50/80'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <img
                                                    src={room?.avatar || 'https://via.placeholder.com/150'}
                                                    alt="Group"
                                                    className="h-12 w-12 rounded-2xl object-cover ring-1 ring-black/10"
                                                />
                                                <div className="min-w-0">
                                                    <h5 className={`truncate text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                                        {room?.title || 'Nhóm chat (đã xóa)'}
                                                    </h5>
                                                    <p className="text-xs text-slate-400">
                                                        {room?.memberCount || 0} thành viên
                                                        {room?.createdBy?.fullName ? ` • Trưởng nhóm: ${room.createdBy.fullName}` : ''}
                                                    </p>
                                                </div>
                                            </div>

                                            {room && (
                                                <span
                                                    className={`rounded-full px-3 py-1 text-[11px] font-bold border ${
                                                        room.status === 'blocked'
                                                            ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                                                            : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                                                    }`}
                                                >
                                                    {room.status === 'blocked' ? 'Nhóm đang bị khóa' : 'Nhóm đang hoạt động'}
                                                </span>
                                            )}
                                        </div>

                                        {/* Evidence Messages Snippet */}
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                                                <MessageSquare className="h-3.5 w-3.5 text-blue-500" />
                                                <span>Đoạn tin nhắn bằng chứng đính kèm ({evidence.length} tin)</span>
                                            </div>

                                            {evidence.length === 0 ? (
                                                <div
                                                    className={`rounded-2xl border p-3.5 text-xs italic text-slate-400 ${
                                                        isDark ? 'border-white/5 bg-white/[0.02]' : 'border-slate-100 bg-slate-50'
                                                    }`}
                                                >
                                                    Người báo cáo không đính kèm tin nhắn hoặc nhóm chưa có tin nhắn gần đây.
                                                </div>
                                            ) : (
                                                <div
                                                    className={`max-h-56 overflow-y-auto rounded-2xl border p-3.5 space-y-2 no-scrollbar ${
                                                        isDark ? 'border-white/5 bg-[#090d16]' : 'border-slate-200/80 bg-slate-50/60'
                                                    }`}
                                                >
                                                    {evidence.map((msg, idx) => (
                                                        <div key={idx} className="flex items-start justify-between gap-3 text-xs">
                                                            <div className="min-w-0 flex-1">
                                                                <span className="font-bold text-blue-600 dark:text-blue-400">
                                                                    {msg.senderName || 'Thành viên'}:{' '}
                                                                </span>
                                                                <span className={isDark ? 'text-slate-200' : 'text-slate-700'}>
                                                                    {msg.content || (msg.images?.length ? `[Đã gửi ${msg.images.length} hình ảnh]` : '[Tin nhắn hệ thống]')}
                                                                </span>
                                                            </div>
                                                            {msg.createdAt && (
                                                                <span className="shrink-0 text-[10px] text-slate-400">
                                                                    {new Date(msg.createdAt).toLocaleTimeString('vi-VN', {
                                                                        hour: '2-digit',
                                                                        minute: '2-digit',
                                                                    })}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* AI Analysis Result */}
                                        {ai.analyzedAt && (
                                            <div
                                                className={`rounded-2xl border p-3.5 text-xs space-y-1 ${
                                                    ai.toxicScore >= 65
                                                        ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                                                        : 'border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-300'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between font-bold">
                                                    <span className="flex items-center gap-1.5">
                                                        <Bot className="h-4 w-4" /> Đánh giá từ Gemini AI
                                                    </span>
                                                    <span>Mức độ vi phạm: {ai.toxicScore ?? 0}%</span>
                                                </div>
                                                <p className="text-[11px] opacity-90">{ai.summary}</p>
                                            </div>
                                        )}

                                        {/* Action Footer */}
                                        <div
                                            className={`flex flex-wrap items-center justify-end gap-2 border-t pt-4 ${
                                                isDark ? 'border-white/10' : 'border-slate-100'
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                disabled={isAnalyzing}
                                                onClick={() => handleAnalyzeAI(report._id)}
                                                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2 text-xs font-bold text-blue-600 dark:text-blue-400 transition hover:bg-blue-500/20 disabled:opacity-50"
                                            >
                                                {isAnalyzing ? (
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                ) : (
                                                    <Sparkles className="h-3.5 w-3.5" />
                                                )}
                                                Phân tích AI
                                            </button>

                                            {canManageRoomReports && (room && room.status !== 'blocked' ? (
                                                <button
                                                    type="button"
                                                    disabled={isResolving}
                                                    onClick={() => handleResolveReport(report._id, 'block_room')}
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-500 transition hover:bg-rose-500/20 disabled:opacity-50"
                                                >
                                                    <Lock className="h-3.5 w-3.5" /> Khóa nhóm vi phạm
                                                </button>
                                            ) : (
                                                room && (
                                                    <button
                                                        type="button"
                                                        disabled={isResolving}
                                                        onClick={() => handleResolveReport(report._id, 'unblock_room')}
                                                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-500 transition hover:bg-emerald-500/20 disabled:opacity-50"
                                                    >
                                                        <Unlock className="h-3.5 w-3.5" /> Mở khóa nhóm
                                                    </button>
                                                )
                                            ))}

                                            {canManageRoomReports && report.status === 'pending' && (
                                                <button
                                                    type="button"
                                                    disabled={isResolving}
                                                    onClick={() => handleResolveReport(report._id, 'dismiss')}
                                                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition disabled:opacity-50 ${
                                                        isDark
                                                            ? 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                                                            : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    <XCircle className="h-3.5 w-3.5" /> Bỏ qua báo cáo
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <AdminPagination
                        page={reportPage.page}
                        totalPages={reportPage.totalPages}
                        total={reportPage.total}
                        limit={reportPage.limit}
                        onPageChange={(p) => fetchRoomReports(p)}
                    />
                </div>
            ) : (
                /* TAB 2: DANH SÁCH NHÓM CHAT (Metadata Only) */
                <div className="space-y-5">
                    <div
                        className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 backdrop-blur-xl ${
                            isDark ? 'border-white/10 bg-[#0f172a]/80' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                    >
                        <div className="relative min-w-[260px] flex-1 max-w-md">
                            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={roomKeyword}
                                onChange={(e) => setRoomKeyword(e.target.value)}
                                placeholder="Tìm kiếm theo tên nhóm chat..."
                                className={`h-10 w-full rounded-2xl border pl-11 pr-4 text-xs font-medium outline-none transition ${
                                    isDark
                                        ? 'border-white/10 bg-white/5 text-white focus:border-blue-500'
                                        : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-blue-500'
                                }`}
                            />
                        </div>

                        <div
                            className={`flex items-center gap-1 rounded-2xl border p-1 text-xs ${
                                isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-100'
                            }`}
                        >
                            {[
                                { id: 'all', label: 'Tất cả' },
                                { id: 'active', label: 'Hoạt động' },
                                { id: 'blocked', label: 'Đã khóa' },
                            ].map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setRoomStatus(item.id)}
                                    className={`rounded-xl px-3 py-1.5 font-semibold transition ${
                                        roomStatus === item.id
                                            ? 'bg-blue-600 text-white shadow-sm'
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

                    <div
                        className={`overflow-hidden rounded-3xl border backdrop-blur-xl ${
                            isDark ? 'border-white/10 bg-[#0f172a]/80' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                    >
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead
                                    className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                                        isDark ? 'border-white/10 bg-white/[0.02] text-slate-400' : 'border-slate-100 bg-slate-50 text-slate-500'
                                    }`}
                                >
                                    <tr>
                                        <th className="px-6 py-4">Nhóm chat</th>
                                        <th className="px-6 py-4">Người tạo</th>
                                        <th className="px-6 py-4">Thành viên</th>
                                        <th className="px-6 py-4">Tin nhắn</th>
                                        <th className="px-6 py-4">Báo cáo chờ</th>
                                        <th className="px-6 py-4">Trạng thái</th>
                                        <th className="px-6 py-4 text-right">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody className={`divide-y ${isDark ? 'divide-white/5' : 'divide-slate-100'}`}>
                                    {roomsLoading ? (
                                        <tr>
                                            <td colSpan={7} className="py-12 text-center">
                                                <Loader2 className="mx-auto h-7 w-7 animate-spin text-blue-500" />
                                            </td>
                                        </tr>
                                    ) : rooms.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="py-12 text-center text-slate-400">
                                                Không tìm thấy nhóm chat nào.
                                            </td>
                                        </tr>
                                    ) : (
                                        rooms.map((room) => {
                                            const isBlocked = room.status === 'blocked';
                                            const isToggling = togglingRoomId === room._id;
                                            return (
                                                <tr
                                                    key={room._id}
                                                    className={`transition ${
                                                        isDark ? 'hover:bg-white/[0.02]' : 'hover:bg-slate-50/80'
                                                    }`}
                                                >
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <img
                                                                src={room.avatar || 'https://via.placeholder.com/150'}
                                                                alt="Group"
                                                                className="h-9 w-9 rounded-xl object-cover ring-1 ring-black/10"
                                                            />
                                                            <div>
                                                                <p className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                                                    {room.title || 'Nhóm chat'}
                                                                </p>
                                                                <p className="text-[10px] text-slate-400">
                                                                    Tạo ngày {new Date(room.createdAt).toLocaleDateString('vi-VN')}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 font-medium">
                                                        {room.createdBy?.fullName || 'Người dùng'}
                                                    </td>
                                                    <td className="px-6 py-4 font-bold">{room.memberCount || 0}</td>
                                                    <td className="px-6 py-4 font-bold">{room.messageCount || 0}</td>
                                                    <td className="px-6 py-4">
                                                        <span
                                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                                                room.pendingReportCount > 0
                                                                    ? 'bg-rose-500/15 text-rose-500'
                                                                    : 'bg-slate-500/10 text-slate-400'
                                                            }`}
                                                        >
                                                            {room.pendingReportCount || 0}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span
                                                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border ${
                                                                isBlocked
                                                                    ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                                                                    : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                                                            }`}
                                                        >
                                                            {isBlocked ? 'Đã khóa' : 'Hoạt động'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        {canManageRoomReports ? (
                                                            <button
                                                                type="button"
                                                                disabled={isToggling}
                                                                onClick={() => handleToggleRoomStatus(room)}
                                                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                                                                    isBlocked
                                                                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                                                                        : 'border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                                                                }`}
                                                            >
                                                                {isToggling ? (
                                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                ) : isBlocked ? (
                                                                    <Unlock className="h-3.5 w-3.5" />
                                                                ) : (
                                                                    <Lock className="h-3.5 w-3.5" />
                                                                )}
                                                                {isBlocked ? 'Mở khóa' : 'Khóa nhóm'}
                                                            </button>
                                                        ) : (
                                                            <span className={`text-[11px] font-medium ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                                                                Chỉ xem
                                                            </span>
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
                            page={roomPage.page}
                            totalPages={roomPage.totalPages}
                            total={roomPage.total}
                            limit={roomPage.limit}
                            onPageChange={(p) => fetchGroupRooms(p)}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

export default RoomReportsAdmin;
