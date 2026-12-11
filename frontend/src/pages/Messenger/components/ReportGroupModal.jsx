import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
    X,
    ShieldAlert,
    AlertTriangle,
    Check,
    MessageSquareWarning,
    Send,
    Loader2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Avatar from './Avatar';
import { createReport } from '../../../services/report.services';
import { getRoomId } from '../helpers';

const REPORT_REASONS = [
    {
        id: 'spam',
        label: 'Spam hoặc lừa đảo',
        desc: 'Gửi tin nhắn rác, link độc hại, mạo danh hoặc lừa đảo chiếm đoạt',
    },
    {
        id: 'harassment',
        label: 'Quấy rối hoặc bắt nạt',
        desc: 'Công kích, đe dọa hoặc làm phiền thành viên khác',
    },
    {
        id: 'hate_speech',
        label: 'Ngôn từ thù ghét',
        desc: 'Phân biệt đối xử, xúc phạm nhân phẩm, tôn giáo, vùng miền',
    },
    {
        id: 'sexual_content',
        label: 'Nội dung nhạy cảm 18+',
        desc: 'Chia sẻ hình ảnh, video hoặc văn bản đồi trụy',
    },
    {
        id: 'violence',
        label: 'Bạo lực hoặc nguy hiểm',
        desc: 'Cổ xúy bạo lực, tự làm hại bản thân hoặc hành vi trái pháp luật',
    },
    {
        id: 'misinformation',
        label: 'Thông tin sai sự thật',
        desc: 'Lan truyền tin giả gây hoang mang trong cộng đồng học tập',
    },
    {
        id: 'other',
        label: 'Lý do khác',
        desc: 'Vấn đề vi phạm tiêu chuẩn cộng đồng khác',
    },
];

function ReportGroupModal({ room, onClose, onSubmitted }) {
    const [selectedReason, setSelectedReason] = useState('spam');
    const [details, setDetails] = useState('');
    const [includeRecentMessages, setIncludeRecentMessages] = useState(true);
    const [leaveAfterReport, setLeaveAfterReport] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (selectedReason === 'other' && !details.trim()) {
            toast.warning('Vui lòng nhập mô tả chi tiết khi chọn Lý do khác');
            return;
        }

        try {
            setSubmitting(true);
            const roomId = getRoomId(room);
            const res = await createReport({
                target_type: 'room',
                target_id: roomId,
                reasonCategory: selectedReason,
                reason: details.trim(),
                includeRecentMessages,
            });
            toast.success(res?.message || 'Đã gửi báo cáo nhóm chat tới đội ngũ kiểm duyệt!');
            if (onSubmitted) {
                await onSubmitted({
                    reasonCategory: selectedReason,
                    reason: details.trim(),
                    includeRecentMessages,
                    leaveAfterReport,
                });
            }
            onClose();
        } catch (err) {
            const msg = err?.response?.data?.message || 'Không thể gửi báo cáo';
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    return createPortal(
        <div
            onClick={onClose}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm animate-fade-in"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="relative flex w-full max-w-lg max-h-[90vh] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#14171f] dark:text-white"
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-white/10">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                            <ShieldAlert className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-[15px] font-bold tracking-tight">Báo cáo nhóm chat</h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Giúp giữ gìn môi trường StudyConnect an toàn
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 no-scrollbar">
                    {/* Group Target Preview */}
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                        <Avatar
                            src={room?.avatar}
                            name={room?.title || 'Nhóm chat'}
                            size={44}
                        />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold">{room?.title || 'Nhóm chat'}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {room?.members?.length || 0} thành viên • Nhóm trò chuyện
                            </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            Đối tượng báo cáo
                        </span>
                    </div>

                    {/* Reason Selection */}
                    <div className="space-y-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Chọn lý do báo cáo
                        </label>
                        <div className="grid grid-cols-1 gap-2">
                            {REPORT_REASONS.map((item) => {
                                const isSelected = selectedReason === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setSelectedReason(item.id)}
                                        className={`flex items-start justify-between gap-3 rounded-2xl border p-3 text-left transition ${
                                            isSelected
                                                ? 'border-blue-500 bg-blue-50/70 dark:border-blue-500/60 dark:bg-blue-500/10'
                                                : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.02] dark:hover:bg-white/[0.05]'
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p
                                                className={`text-xs font-bold ${
                                                    isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-800 dark:text-slate-200'
                                                }`}
                                            >
                                                {item.label}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                                {item.desc}
                                            </p>
                                        </div>
                                        <div
                                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                                                isSelected
                                                    ? 'border-blue-600 bg-blue-600 text-white'
                                                    : 'border-slate-300 dark:border-slate-600'
                                            }`}
                                        >
                                            {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Additional Details */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Mô tả thêm {selectedReason === 'other' ? '(Bắt buộc)' : '(Không bắt buộc)'}
                            </label>
                            <span className="text-[11px] text-slate-400">{details.length}/500</span>
                        </div>
                        <textarea
                            rows={3}
                            maxLength={500}
                            value={details}
                            onChange={(e) => setDetails(e.target.value)}
                            placeholder="Mô tả cụ thể hành vi vi phạm trong nhóm để Admin dễ dàng xác minh..."
                            className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-blue-500"
                        />
                    </div>

                    {/* Evidence & Privacy Options */}
                    <div className="space-y-2.5 rounded-2xl border border-blue-200/70 bg-blue-50/50 p-3.5 dark:border-blue-500/20 dark:bg-blue-500/5">
                        <label className="flex cursor-pointer items-start gap-2.5">
                            <input
                                type="checkbox"
                                checked={includeRecentMessages}
                                onChange={(e) => setIncludeRecentMessages(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <div className="text-xs">
                                <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                    <MessageSquareWarning className="h-3.5 w-3.5 text-blue-500" />
                                    Đính kèm 10 tin nhắn gần nhất làm bằng chứng
                                </span>
                                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                    Hệ thống chỉ trích xuất đoạn hội thoại gần nhất gửi cho quản trị viên xử lý báo cáo, không làm lộ toàn bộ lịch sử chat.
                                </p>
                            </div>
                        </label>

                        <label className="flex cursor-pointer items-center gap-2.5 pt-1 border-t border-blue-200/50 dark:border-blue-500/15">
                            <input
                                type="checkbox"
                                checked={leaveAfterReport}
                                onChange={(e) => setLeaveAfterReport(e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Tự động rời khỏi nhóm sau khi gửi báo cáo
                            </span>
                        </label>
                    </div>

                    {/* Notice */}
                    <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500 mt-0.5" />
                        <span>
                            Thành viên khác trong nhóm sẽ <strong>không biết</strong> bạn là người đã gửi báo cáo này.
                        </span>
                    </div>

                    {/* Footer Buttons */}
                    <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-white/10">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 disabled:opacity-50"
                        >
                            {submitting ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang gửi...
                                </>
                            ) : (
                                <>
                                    <Send className="h-3.5 w-3.5" /> Gửi báo cáo
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}

export default ReportGroupModal;
