import { useEffect, useState, useMemo } from 'react';
import {
    TrendingUp,
    Heart,
    MessageSquare,
    Users,
    FileText,
    RefreshCw,
    Calendar,
    Flame,
    Award,
    Sparkles,
    Clock,
    Image as ImageIcon,
    BarChart2,
    CheckCircle2,
    Filter,
    Sun,
    Moon,
    Sunrise,
    Sunset,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { getAdminInteractionAnalytics } from '../../../services/adminServices';
import { useAdminTheme } from '../../../layout/Admin/index.jsx';

function AnalyticsAdmin() {
    const { isDark } = useAdminTheme();
    const [loading, setLoading] = useState(true);
    const [range, setRange] = useState('today'); // 'today' | '7d' | '30d' | '90d' | 'all' | 'custom'
    const [customStart, setCustomStart] = useState('');
    const [customEnd, setCustomEnd] = useState('');
    const [showCustomRange, setShowCustomRange] = useState(false);
    const [chartMetric, setChartMetric] = useState('interactions'); // 'interactions' | 'likes' | 'comments' | 'posts'
    const [data, setData] = useState({
        overview: {},
        timeline: [],
        hourlyDistribution: [],
        contentStats: {},
        topLikedPosts: [],
        topActiveUsers: [],
        topHashtags: [],
    });

    const fetchAnalytics = async (selectedRange = range, sDate = customStart, eDate = customEnd) => {
        try {
            setLoading(true);
            const params = { range: selectedRange };
            if (selectedRange === 'custom') {
                if (!sDate || !eDate) {
                    toast.warning('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc');
                    setLoading(false);
                    return;
                }
                params.startDate = sDate;
                params.endDate = eDate;
            }

            const res = await getAdminInteractionAnalytics(params);
            if (res?.code === 200) {
                setData(res.data || {});
            } else {
                toast.error(res?.message || 'Không thể tải số liệu phân tích');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Lỗi khi tải dữ liệu phân tích');
        } finally {
            setLoading(false);
        }
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => {
        fetchAnalytics(range);
    }, [range]);

    const handleApplyCustomDate = () => {
        if (!customStart || !customEnd) {
            toast.warning('Vui lòng chọn cả ngày bắt đầu và kết thúc');
            return;
        }
        if (new Date(customStart) > new Date(customEnd)) {
            toast.warning('Ngày bắt đầu không được lớn hơn ngày kết thúc');
            return;
        }
        setRange('custom');
        fetchAnalytics('custom', customStart, customEnd);
    };

    const overview = data?.overview || {};
    const timeline = useMemo(() => data?.timeline || [], [data?.timeline]);
    const hourly = useMemo(() => data?.hourlyDistribution || [], [data?.hourlyDistribution]);
    const content = data?.contentStats || {};
    const topPosts = data?.topLikedPosts || [];
    const topUsers = data?.topActiveUsers || [];
    const topTags = data?.topHashtags || [];

    // Max value for timeline chart scaling
    const maxTimelineValue = useMemo(() => {
        if (!timeline.length) return 1;
        const vals = timeline.map((item) => {
            if (chartMetric === 'likes') return item.likes || 0;
            if (chartMetric === 'comments') return item.comments || 0;
            if (chartMetric === 'posts') return item.posts || 0;
            if (chartMetric === 'users') return item.users || 0;
            return item.interactions || 0;
        });
        const highest = Math.max(...vals, 0);
        return highest > 0 ? highest : 1;
    }, [timeline, chartMetric]);

    // Check if timeline has any data at all
    const hasTimelineActivity = useMemo(() => {
        return timeline.some((item) => (item.interactions || 0) > 0 || (item.posts || 0) > 0 || (item.users || 0) > 0);
    }, [timeline]);

    // Hourly peak info & 4 Time blocks
    const { peakHourInfo, morningCount, afternoonCount, eveningCount, nightCount } = useMemo(() => {
        if (!hourly.length) {
            return {
                peakHourInfo: null,
                morningCount: 0,
                afternoonCount: 0,
                eveningCount: 0,
                nightCount: 0,
            };
        }

        let peak = hourly[0];
        let morning = 0;
        let afternoon = 0;
        let evening = 0;
        let night = 0;

        hourly.forEach((h, i) => {
            const count = h.count || 0;
            if (count > (peak.count || 0)) peak = h;

            if (i >= 6 && i < 12) morning += count;
            else if (i >= 12 && i < 18) afternoon += count;
            else if (i >= 18 && i < 22) evening += count;
            else night += count;
        });

        return {
            peakHourInfo: peak?.count > 0 ? peak : null,
            morningCount: morning,
            afternoonCount: afternoon,
            eveningCount: evening,
            nightCount: night,
        };
    }, [hourly]);

    // Max value for hourly bar chart
    const maxHourlyValue = useMemo(() => {
        if (!hourly.length) return 1;
        const highest = Math.max(...hourly.map((h) => h.count || 0), 0);
        return highest > 0 ? highest : 1;
    }, [hourly]);

    // Growth indicator helper
    const renderGrowthBadge = (growth) => {
        if (growth === null || growth === undefined) {
            return (
                <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                    Toàn thời gian
                </span>
            );
        }
        const val = typeof growth === 'number' ? growth : 0;
        const isPositive = val >= 0;
        return (
            <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${isPositive
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                    }`}
            >
                {isPositive ? `+${val}%` : `${val}%`}
                <span className="text-[9px] font-normal opacity-70 ml-0.5">kỳ trước</span>
            </span>
        );
    };

    return (
        <div className="space-y-6 pb-12">
            {/* 1. Header Filter Bar - Không còn bị trùng lặp tiêu đề */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 dark:border-slate-800/80 pb-4">
                <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Báo cáo tương tác thời gian thực
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">•</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                        {range === 'today'
                            ? 'Hôm nay'
                            : range === '7d'
                                ? '7 ngày qua'
                                : range === '30d'
                                    ? '30 ngày qua'
                                    : range === '90d'
                                        ? '90 ngày qua'
                                        : range === 'all'
                                            ? 'Tất cả thời gian'
                                            : 'Khoảng ngày tùy chọn'}
                    </span>
                </div>

                {/* Range Filters */}
                <div className="flex flex-wrap items-center gap-2">
                    <div
                        className={`inline-flex flex-wrap items-center rounded-xl border p-1 ${isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-200 bg-slate-100/80'
                            }`}
                    >
                        {[
                            { id: 'today', label: 'Hôm nay' },
                            { id: '7d', label: '7 ngày' },
                            { id: '30d', label: '30 ngày' },
                            { id: '90d', label: '90 ngày' },
                            { id: 'all', label: 'Tất cả' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                    setRange(tab.id);
                                    setShowCustomRange(false);
                                }}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${range === tab.id
                                    ? 'bg-blue-600 text-white shadow-xs'
                                    : isDark
                                        ? 'text-slate-400 hover:text-white'
                                        : 'text-slate-600 hover:text-slate-900'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => setShowCustomRange(!showCustomRange)}
                            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${range === 'custom' || showCustomRange
                                ? 'bg-blue-600 text-white shadow-xs'
                                : isDark
                                    ? 'text-slate-400 hover:text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            <Calendar className="h-3.5 w-3.5" />
                            <span>Tùy chọn</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => fetchAnalytics(range, customStart, customEnd)}
                        disabled={loading}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-2xs transition-all active:scale-95 disabled:opacity-50 ${isDark
                            ? 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-blue-500/50 hover:text-blue-400'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600'
                            }`}
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-blue-500' : ''}`} />
                        <span className="hidden sm:inline">Làm mới</span>
                    </button>
                </div>
            </div>

            {/* Custom Date Picker Drawer if open */}
            {showCustomRange && (
                <div
                    className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 transition-all ${isDark ? 'border-slate-800/90 bg-[#0c111c]' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <Filter className="h-4 w-4 text-blue-500" />
                        <span>Khoảng ngày cụ thể:</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="date"
                            value={customStart}
                            onChange={(e) => setCustomStart(e.target.value)}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-medium outline-hidden transition ${isDark
                                ? 'border-slate-700 bg-slate-900 text-slate-200 focus:border-blue-500'
                                : 'border-slate-200 bg-slate-50 text-slate-800 focus:border-blue-500'
                                }`}
                        />
                        <span className="text-xs text-slate-400">đến</span>
                        <input
                            type="date"
                            value={customEnd}
                            onChange={(e) => setCustomEnd(e.target.value)}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-medium outline-hidden transition ${isDark
                                ? 'border-slate-700 bg-slate-900 text-slate-200 focus:border-blue-500'
                                : 'border-slate-200 bg-slate-50 text-slate-800 focus:border-blue-500'
                                }`}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={handleApplyCustomDate}
                        className="rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition"
                    >
                        Áp dụng lọc
                    </button>
                </div>
            )}

            {/* 2. Key Engagement & Growth Metric Cards (6 Cards - 2 hàng cân đối) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* 1. Người dùng mới */}
                <div
                    className={`relative overflow-hidden rounded-2xl border p-5 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${isDark ? 'border-slate-800 bg-[#0c111c]/90' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Người Dùng Mới
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            <Users className="h-4.5 w-4.5" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <div className={`text-3xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {loading ? '...' : (overview.totalNewUsers || 0).toLocaleString('vi-VN')}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                Tổng hệ thống: <strong className="text-slate-700 dark:text-slate-200">{(overview.totalUsersAll || 0).toLocaleString('vi-VN')}</strong>
                            </span>
                            {renderGrowthBadge(overview.usersGrowth)}
                        </div>
                    </div>
                </div>

                {/* 2. Bài viết đăng tải */}
                <div
                    className={`relative overflow-hidden rounded-2xl border p-5 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${isDark ? 'border-slate-800 bg-[#0c111c]/90' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Bài Viết Đăng Tải
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <FileText className="h-4.5 w-4.5" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <div className={`text-3xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {loading ? '...' : (overview.totalPosts || 0).toLocaleString('vi-VN')}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                Tổng hệ thống: <strong className="text-slate-700 dark:text-slate-200">{(overview.totalPostsAll || 0).toLocaleString('vi-VN')}</strong>
                            </span>
                            {renderGrowthBadge(overview.postsGrowth)}
                        </div>
                    </div>
                </div>

                {/* 3. Phòng chat Messenger */}
                <div
                    className={`relative overflow-hidden rounded-2xl border p-5 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${isDark ? 'border-slate-800 bg-[#0c111c]/90' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Phòng Chat Messenger
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
                            <MessageSquare className="h-4.5 w-4.5" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <div className={`text-3xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {loading ? '...' : (overview.totalNewRooms || 0).toLocaleString('vi-VN')}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                Tổng hệ thống: <strong className="text-slate-700 dark:text-slate-200">{(overview.totalRoomsAll || 0).toLocaleString('vi-VN')}</strong>
                            </span>
                            {renderGrowthBadge(overview.roomsGrowth)}
                        </div>
                    </div>
                </div>

                {/* 4. Tổng Tương tác */}
                <div
                    className={`relative overflow-hidden rounded-2xl border p-5 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${isDark ? 'border-slate-800 bg-[#0c111c]/90' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Tổng Tương Tác
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Flame className="h-4.5 w-4.5" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <div className={`text-3xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {loading ? '...' : (overview.totalInteractions || 0).toLocaleString('vi-VN')}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                Trung bình <strong className="text-slate-700 dark:text-slate-200">{overview.avgInteractionsPerPost || 0}</strong> lượt / bài
                            </span>
                            {renderGrowthBadge(overview.interactionsGrowth)}
                        </div>
                    </div>
                </div>

                {/* 5. Lượt Thích */}
                <div
                    className={`relative overflow-hidden rounded-2xl border p-5 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${isDark ? 'border-slate-800 bg-[#0c111c]/90' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Lượt Thích (Likes)
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            <Heart className="h-4.5 w-4.5" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <div className={`text-3xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {loading ? '...' : (overview.totalLikes || 0).toLocaleString('vi-VN')}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                            <span className="text-xs text-slate-500 dark:text-slate-400">Thả tim & cảm xúc</span>
                            {renderGrowthBadge(overview.likesGrowth)}
                        </div>
                    </div>
                </div>

                {/* 6. Bình luận */}
                <div
                    className={`relative overflow-hidden rounded-2xl border p-5 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${isDark ? 'border-slate-800 bg-[#0c111c]/90' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Bình Luận (Comments)
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <Sparkles className="h-4.5 w-4.5" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <div className={`text-3xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {loading ? '...' : (overview.totalComments || 0).toLocaleString('vi-VN')}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                Trung bình <strong className="text-slate-700 dark:text-slate-200">{overview.avgCommentsPerPost || 0}</strong> bl / bài
                            </span>
                            {renderGrowthBadge(overview.commentsGrowth)}
                        </div>
                    </div>
                </div>
            </div>

            {/* 3. BIỂU ĐỒ DIỄN BIẾN & KHUNG GIỜ CAO ĐIỂM */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Timeline Visual Chart (2 Columns) */}
                <div
                    className={`lg:col-span-2 rounded-2xl border p-6 backdrop-blur-xl ${isDark ? 'border-slate-800/80 bg-[#0c111c]/90 shadow-lg shadow-black/20' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                <BarChart2 className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    Diễn biến Tương tác Theo Thời Gian
                                </h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500">
                                    Thống kê phân bổ tương tác và bài viết trong khoảng thời gian đã chọn
                                </p>
                            </div>
                        </div>

                        {/* Metric Selector Pills */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            {[
                                { id: 'interactions', label: 'Tương tác', color: 'bg-blue-600' },
                                { id: 'likes', label: 'Likes', color: 'bg-rose-500' },
                                { id: 'comments', label: 'Comments', color: 'bg-sky-500' },
                                { id: 'posts', label: 'Bài viết', color: 'bg-amber-500' },
                                { id: 'users', label: 'User mới', color: 'bg-emerald-600' },
                            ].map((btn) => (
                                <button
                                    key={btn.id}
                                    type="button"
                                    onClick={() => setChartMetric(btn.id)}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${chartMetric === btn.id
                                        ? `${btn.color} text-white shadow-xs`
                                        : isDark
                                            ? 'bg-slate-800/60 text-slate-400 hover:text-white'
                                            : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                                        }`}
                                >
                                    {btn.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Chart Container with Clean Gridlines */}
                    {loading ? (
                        <div className="h-52 animate-pulse rounded-xl bg-slate-200/20" />
                    ) : (
                        <div className="space-y-3">
                            <div className="relative h-48 w-full flex items-end pb-1 border-b border-slate-200 dark:border-slate-800">
                                {/* Horizontal Grid Lines */}
                                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20 dark:opacity-10">
                                    <div className="border-b border-dashed border-slate-400 w-full" />
                                    <div className="border-b border-dashed border-slate-400 w-full" />
                                    <div className="border-b border-dashed border-slate-400 w-full" />
                                    <div className="border-b border-dashed border-slate-400 w-full" />
                                </div>

                                {/* Bars or Empty State */}
                                {!hasTimelineActivity ? (
                                    <div className="flex h-full w-full flex-col items-center justify-center text-xs text-slate-400 z-10">
                                        <TrendingUp className="h-7 w-7 text-slate-300 dark:text-slate-600 mb-2 stroke-1" />
                                        <span>Chưa có tương tác nào phát sinh trong khoảng thời gian này</span>
                                    </div>
                                ) : (
                                    <div className="flex h-full w-full items-end gap-1.5 sm:gap-2 z-10 px-2">
                                        {timeline.map((point, idx) => {
                                            let currentVal = point.interactions || 0;
                                            let barColor = 'from-blue-600 to-sky-400';
                                            if (chartMetric === 'likes') {
                                                currentVal = point.likes || 0;
                                                barColor = 'from-rose-600 to-pink-400';
                                            } else if (chartMetric === 'comments') {
                                                currentVal = point.comments || 0;
                                                barColor = 'from-sky-600 to-teal-400';
                                            } else if (chartMetric === 'posts') {
                                                currentVal = point.posts || 0;
                                                barColor = 'from-amber-600 to-yellow-400';
                                            } else if (chartMetric === 'users') {
                                                currentVal = point.users || 0;
                                                barColor = 'from-emerald-600 to-teal-400';
                                            }

                                            // Khi val = 0 thì height = 0, không còn bị chấm dẹt xấu xí
                                            const heightPercent = currentVal > 0 ? Math.max(6, Math.round((currentVal / maxTimelineValue) * 100)) : 0;

                                            return (
                                                <div
                                                    key={idx}
                                                    className="group relative flex flex-1 flex-col items-center h-full justify-end"
                                                >
                                                    {/* Hover Tooltip */}
                                                    <div className="absolute -top-11 z-30 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white shadow-xl group-hover:block left-1/2 pointer-events-none">
                                                        {point.label}: {currentVal} ({point.likes || 0} Likes • {point.comments || 0} Cmt • {point.posts || 0} Bài • {point.users || 0} User)
                                                    </div>

                                                    {currentVal > 0 ? (
                                                        <div
                                                            style={{ height: `${heightPercent}%` }}
                                                            className={`w-full max-w-[28px] rounded-t-md bg-gradient-to-t ${barColor} transition-all duration-300 group-hover:scale-y-105 group-hover:brightness-110 shadow-xs`}
                                                        />
                                                    ) : (
                                                        <div className="h-0.5 w-full max-w-[16px] rounded-full bg-slate-200 dark:bg-slate-800" />
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* X-Axis Labels */}
                            <div className="flex justify-between text-[11px] font-medium text-slate-400 dark:text-slate-500 px-2">
                                <span>{timeline[0]?.label || ''}</span>
                                {timeline.length > 2 && <span>{timeline[Math.floor(timeline.length / 2)]?.label || ''}</span>}
                                <span>{timeline[timeline.length - 1]?.label || ''}</span>
                            </div>

                            {/* Bottom Legend */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
                                <div className="flex items-center gap-4">
                                    <span className="flex items-center gap-1.5">
                                        <span className="h-2 w-2 rounded-full bg-blue-500" /> Tương tác
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className="h-2 w-2 rounded-full bg-rose-500" /> Likes
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className="h-2 w-2 rounded-full bg-sky-500" /> Comments
                                    </span>
                                </div>
                                <div className="text-xs font-semibold">
                                    Đỉnh điểm: <span className="text-blue-600 dark:text-blue-400 font-bold">{hasTimelineActivity ? maxTimelineValue : 0}</span> lượt
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Khung Giờ Cao Điểm - Thiết kế dải 24h & 4 Khung thời gian trực quan (Bỏ bảng bingo calculator) */}
                <div
                    className={`rounded-2xl border p-6 backdrop-blur-xl ${isDark ? 'border-slate-800/80 bg-[#0c111c]/90 shadow-lg shadow-black/20' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                <Clock className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    Khung Giờ Cao Điểm
                                </h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500">Mật độ tương tác trong 24 giờ</p>
                            </div>
                        </div>
                    </div>

                    {/* Peak Hour Banner */}
                    <div
                        className={`mb-4 flex items-center justify-between rounded-xl border p-3 ${peakHourInfo
                            ? isDark
                                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                                : 'border-amber-200 bg-amber-50/80 text-amber-800'
                            : isDark
                                ? 'border-slate-800 bg-slate-900/40 text-slate-400'
                                : 'border-slate-100 bg-slate-50 text-slate-600'
                            }`}
                    >
                        <div className="flex items-center gap-2">
                            <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                            <span className="text-xs font-bold">
                                {peakHourInfo ? `Giờ vàng: ${peakHourInfo.hour} (${peakHourInfo.rawHour}h - ${peakHourInfo.rawHour + 1}h)` : 'Chưa xác định giờ vàng'}
                            </span>
                        </div>
                        <span className="text-xs font-black">
                            {peakHourInfo ? `${peakHourInfo.count} tương tác` : '0 tương tác'}
                        </span>
                    </div>

                    {/* 24-Hour Continuous Spectrum Bars */}
                    {loading ? (
                        <div className="h-20 animate-pulse rounded-xl bg-slate-200/20 mb-4" />
                    ) : (
                        <div className="mb-5 space-y-1.5">
                            <div className="flex h-16 items-end gap-1 px-1 border-b border-slate-200/80 dark:border-slate-800/80 pb-1">
                                {hourly.map((h, i) => {
                                    const count = h.count || 0;
                                    const percent = count > 0 ? Math.max(15, Math.round((count / maxHourlyValue) * 100)) : 4;
                                    const isPeak = peakHourInfo && peakHourInfo.rawHour === i;

                                    return (
                                        <div
                                            key={i}
                                            title={`${h.hour}: ${count} tương tác`}
                                            className="group relative flex flex-1 flex-col items-center h-full justify-end cursor-pointer"
                                        >
                                            <div
                                                style={{ height: `${percent}%` }}
                                                className={`w-full rounded-t-xs transition-all ${isPeak
                                                    ? 'bg-amber-500 shadow-xs'
                                                    : count > 0
                                                        ? 'bg-blue-600 group-hover:bg-blue-500'
                                                        : 'bg-slate-200 dark:bg-slate-800'
                                                    }`}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="flex justify-between text-[10px] text-slate-400 px-1 font-medium">
                                <span>0h</span>
                                <span>6h</span>
                                <span>12h</span>
                                <span>18h</span>
                                <span>23h</span>
                            </div>
                        </div>
                    )}

                    {/* 4 Ca Hoạt Động Trong Ngày (Clean Cards) */}
                    <div className="grid grid-cols-2 gap-2.5">
                        <div className={`rounded-xl border p-2.5 ${isDark ? 'border-slate-800/80 bg-slate-900/40' : 'border-slate-100 bg-slate-50/70'}`}>
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                <Sunrise className="h-3.5 w-3.5 text-amber-500" /> Sáng (6h-12h)
                            </div>
                            <div className="mt-1 text-sm font-black text-slate-800 dark:text-slate-100">
                                {morningCount} <span className="text-[10px] font-normal text-slate-400">lượt</span>
                            </div>
                        </div>

                        <div className={`rounded-xl border p-2.5 ${isDark ? 'border-slate-800/80 bg-slate-900/40' : 'border-slate-100 bg-slate-50/70'}`}>
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                <Sun className="h-3.5 w-3.5 text-orange-500" /> Chiều (12h-18h)
                            </div>
                            <div className="mt-1 text-sm font-black text-slate-800 dark:text-slate-100">
                                {afternoonCount} <span className="text-[10px] font-normal text-slate-400">lượt</span>
                            </div>
                        </div>

                        <div className={`rounded-xl border p-2.5 ${isDark ? 'border-slate-800/80 bg-slate-900/40' : 'border-slate-100 bg-slate-50/70'}`}>
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                <Sunset className="h-3.5 w-3.5 text-sky-500" /> Tối (18h-22h)
                            </div>
                            <div className="mt-1 text-sm font-black text-slate-800 dark:text-slate-100">
                                {eveningCount} <span className="text-[10px] font-normal text-slate-400">lượt</span>
                            </div>
                        </div>

                        <div className={`rounded-xl border p-2.5 ${isDark ? 'border-slate-800/80 bg-slate-900/40' : 'border-slate-100 bg-slate-50/70'}`}>
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                <Moon className="h-3.5 w-3.5 text-blue-400" /> Đêm (22h-6h)
                            </div>
                            <div className="mt-1 text-sm font-black text-slate-800 dark:text-slate-100">
                                {nightCount} <span className="text-[10px] font-normal text-slate-400">lượt</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 4. CONTENT BREAKDOWN & HASHTAGS ROW */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Content Quality & Media Type (1 Column) */}
                <div
                    className={`rounded-2xl border p-6 backdrop-blur-xl ${isDark ? 'border-slate-800/80 bg-[#0c111c]/90 shadow-lg shadow-black/20' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="mb-5 flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
                            <ImageIcon className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                Cơ Cấu Định Dạng Bài Viết
                            </h3>
                            <p className="text-xs text-slate-400 dark:text-slate-500">Phân loại nội dung trong kỳ</p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        {/* Media vs Text Ratio Bar */}
                        <div>
                            <div className="flex items-center justify-between text-xs font-semibold mb-2">
                                <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                                    <ImageIcon className="h-3.5 w-3.5" /> Có hình ảnh ({content.postsWithImage || 0})
                                </span>
                                <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                    <FileText className="h-3.5 w-3.5" /> Chỉ văn bản ({content.postsTextOnly || 0})
                                </span>
                            </div>
                            {(() => {
                                const total = (content.postsWithImage || 0) + (content.postsTextOnly || 0) || 1;
                                const imgPercent = Math.round(((content.postsWithImage || 0) / total) * 100);
                                return (
                                    <div className={`h-2.5 w-full rounded-full overflow-hidden flex ${isDark ? 'bg-white/5' : 'bg-slate-100'}`}>
                                        <div style={{ width: `${imgPercent}%` }} className="h-full bg-blue-600 transition-all duration-500" />
                                        <div style={{ width: `${100 - imgPercent}%` }} className="h-full bg-slate-300 dark:bg-slate-700 transition-all duration-500" />
                                    </div>
                                );
                            })()}
                        </div>

                        {/* Status Breakdown Pills */}
                        <div className="grid grid-cols-2 gap-2 pt-2">
                            <div
                                className={`rounded-xl border p-3 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-100 bg-slate-50'
                                    }`}
                            >
                                <div className="text-xs font-semibold text-slate-400">Đang hoạt động</div>
                                <div className="mt-1 text-lg font-black text-emerald-600 dark:text-emerald-400">
                                    {content.activePostsCount || 0}
                                </div>
                            </div>
                            <div
                                className={`rounded-xl border p-3 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-100 bg-slate-50'
                                    }`}
                            >
                                <div className="text-xs font-semibold text-slate-400">Đang ẩn / Xem xét</div>
                                <div className="mt-1 text-lg font-black text-rose-500">
                                    {content.hiddenPostsCount || 0}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between rounded-xl bg-blue-500/10 p-3 text-xs text-blue-600 dark:text-blue-400 font-semibold border border-blue-500/20">
                            <span className="flex items-center gap-1.5">
                                <CheckCircle2 className="h-4 w-4" /> Bình luận trung bình:
                            </span>
                            <span className="font-bold">{overview.avgCommentsPerPost || 0} bl / bài</span>
                        </div>
                    </div>
                </div>

                {/* Top Hashtags Analytics (2 Columns) */}
                <div
                    className={`lg:col-span-2 rounded-2xl border p-6 backdrop-blur-xl ${isDark ? 'border-slate-800/80 bg-[#0c111c]/90 shadow-lg shadow-black/20' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="mb-5 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                                <Flame className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    Chủ Đề & Hashtags Tạo Tương Tác Cao Nhất
                                </h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500">
                                    Các hashtag kích thích người dùng bàn luận và thả tim nhiều nhất
                                </p>
                            </div>
                        </div>
                    </div>

                    {loading ? (
                        <div className="h-44 animate-pulse rounded-xl bg-slate-200/20" />
                    ) : topTags.length === 0 ? (
                        <div className="flex h-44 items-center justify-center text-xs text-slate-400">
                            Chưa có dữ liệu hashtag trong khoảng thời gian này.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {topTags.map((tag, idx) => (
                                <div
                                    key={idx}
                                    className={`flex items-center justify-between rounded-xl border p-3.5 transition hover:border-blue-500/40 ${isDark ? 'border-slate-800/80 bg-slate-900/40' : 'border-slate-100 bg-slate-50/70'
                                        }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-600/15 text-[11px] font-extrabold text-blue-600 dark:text-blue-400">
                                            #{idx + 1}
                                        </span>
                                        <div className="min-w-0">
                                            <span className="truncate block text-xs font-bold text-blue-600 dark:text-blue-400">
                                                #{tag.tag}
                                            </span>
                                            <span className="text-[10px] text-slate-400">
                                                {tag.count || 0} bài viết chứa tag
                                            </span>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <span className="block text-xs font-extrabold text-slate-800 dark:text-slate-200">
                                            {tag.interactions || 0}
                                        </span>
                                        <span className="text-[9px] text-slate-400">tương tác</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* 5. TOP VIRAL POSTS & TOP INFLUENTIAL USERS */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Top Liked Posts */}
                <div
                    className={`rounded-2xl border p-6 backdrop-blur-xl ${isDark ? 'border-slate-800/80 bg-[#0c111c]/90 shadow-lg shadow-black/20' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="mb-5 flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800/60 pb-3.5">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                <Heart className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    Top Bài Viết Nhiều Tim & Viral Nhất
                                </h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500">Các bài đăng có sức hút cộng đồng lớn nhất</p>
                            </div>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className={`h-16 animate-pulse rounded-xl ${isDark ? 'bg-white/5' : 'bg-slate-100'}`} />
                            ))}
                        </div>
                    ) : topPosts.length === 0 ? (
                        <div className="py-12 text-center text-xs text-slate-400">Chưa có bài viết nào trong kỳ.</div>
                    ) : (
                        <div className="space-y-3">
                            {topPosts.map((post, idx) => (
                                <div
                                    key={post._id}
                                    className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${isDark
                                        ? 'border-white/5 bg-white/[0.02] hover:border-blue-500/30 hover:bg-white/[0.04]'
                                        : 'border-slate-100 bg-slate-50/70 hover:bg-slate-100/80 hover:border-slate-200'
                                        }`}
                                >
                                    <div className="flex items-start gap-3 min-w-0">
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-xs font-black text-rose-600 dark:text-rose-400">
                                            #{idx + 1}
                                        </span>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className={`truncate text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                                    {post.author?.fullName || post.user_id?.fullName || 'Người dùng'}
                                                </span>
                                                <span className="text-[10px] text-slate-400">
                                                    @{post.author?.username || post.user_id?.username || 'user'}
                                                </span>
                                            </div>
                                            <p className={`mt-1 line-clamp-2 text-xs font-medium leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                                {post.content || post.title || 'Bài viết chứa hình ảnh'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-rose-500/10 px-2.5 py-1 text-xs font-black text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                        <Heart className="h-3.5 w-3.5 fill-current" /> {post.likesCount || 0}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Top Active & Influential Users */}
                <div
                    className={`rounded-2xl border p-6 backdrop-blur-xl ${isDark ? 'border-slate-800/80 bg-[#0c111c]/90 shadow-lg shadow-black/20' : 'border-slate-200 bg-white shadow-xs'
                        }`}
                >
                    <div className="mb-5 flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800/60 pb-3.5">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                <Award className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    Top Thành Viên Tích Cực & Ảnh Hưởng
                                </h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500">Người dùng có lượt theo dõi và đóng góp cao nhất</p>
                            </div>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className={`h-16 animate-pulse rounded-xl ${isDark ? 'bg-white/5' : 'bg-slate-100'}`} />
                            ))}
                        </div>
                    ) : topUsers.length === 0 ? (
                        <div className="py-12 text-center text-xs text-slate-400">Chưa có dữ liệu thành viên.</div>
                    ) : (
                        <div className="space-y-3">
                            {topUsers.map((user, idx) => (
                                <div
                                    key={user._id}
                                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${isDark
                                        ? 'border-white/5 bg-white/[0.02] hover:border-blue-500/30 hover:bg-white/[0.04]'
                                        : 'border-slate-100 bg-slate-50/70 hover:bg-slate-100/80 hover:border-slate-200'
                                        }`}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-xs font-black text-blue-600 dark:text-blue-400">
                                            #{idx + 1}
                                        </span>
                                        <img
                                            src={user.avatar || 'https://via.placeholder.com/150'}
                                            alt="Avatar"
                                            className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-black/10"
                                        />
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <h4 className={`truncate text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                                    {user.fullName}
                                                </h4>
                                                {user.role === 'admin' && (
                                                    <span className="rounded-md bg-amber-500/15 px-1.5 py-0.2 text-[9px] font-bold text-amber-500 border border-amber-500/25">
                                                        Admin
                                                    </span>
                                                )}
                                            </div>
                                            <p className="truncate text-[10px] text-slate-400">
                                                @{user.username || 'user'} • {user.postsCount || 0} bài viết đã đăng
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 rounded-full bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                        <Users className="h-3.5 w-3.5" /> {Array.isArray(user.followers) ? user.followers.length : (user.followersCount || 0)} followers
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default AnalyticsAdmin;
