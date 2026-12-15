import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    Heart,
    MessageCircle,
    Send,
    Bookmark,
    MoreHorizontal,
    Edit,
    Trash2,
    ExternalLink,
    Github,
    Flag,
    EyeOff,
    Link as LinkIcon,
    Pin,
    HelpCircle,
    BookOpen,
    GraduationCap,
    Handshake,
    Trophy,
    CheckCircle2,
    Users,
    Clock,
    ShieldAlert,
    ShieldCheck,
    Scale,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Avatar, AvatarFallback, AvatarImage } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import * as PostServices from '../../services/posts.services';import { joinPostCommentRoom, leavePostCommentRoom } from '../../sockets/postComment.socket';

import PostDetailModal from './PostDetailModal';
import LikesModal from './LikesModal';
import ShareModal from './ShareModal';
import Modal from './Modal';
import ReportModal from './ReportModal';

/* eslint-disable no-unused-vars */
const postTypeLabels = {
    normal: 'Bài viết',
    project: 'Dự án',
    question: 'Câu hỏi',
    knowledge: 'Kiến thức',
    learning: 'Học tập',
    collaboration: 'Tìm cộng sự',
    achievement: 'Thành tựu',
};

const categoryLabels = {
    technology: 'Công nghệ',
    finance_banking: 'Tài chính',
    marketing: 'Marketing',
    design: 'Thiết kế',
    business: 'Kinh doanh',
    language: 'Ngôn ngữ',
    education: 'Giáo dục',
    science: 'Khoa học',
    startup: 'Startup',
    art: 'Nghệ thuật',
    music: 'Âm nhạc',
    health: 'Sức khỏe',
    other: 'Khác',
};
/* eslint-enable no-unused-vars */

function formatTime(value, fallback) {
    if (!value) return fallback || '';

    try {
        const date = new Date(value);
        const now = new Date();
        const diffMs = now - date;
        const diffMinutes = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMinutes / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffMinutes < 1) return 'Vừa xong';
        if (diffMinutes < 60) return `${diffMinutes} phút trước`;
        if (diffHours < 24) return `${diffHours} giờ trước`;
        if (diffDays < 7) return `${diffDays} ngày trước`;

        return date.toLocaleDateString('vi-VN');
    } catch {
        return fallback || '';
    }
}

// eslint-disable-next-line no-unused-vars
function ProjectShowcase({ project }) {
    if (!project) return null;

    const progress = Math.min(Number(project.progress) || 0, 100);

    return (
        <div className="mt-4 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-cyan-50 dark:border-blue-500/20 dark:from-blue-950/40 dark:via-[#1f2937] dark:to-cyan-950/30">
            <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="inline-flex items-center rounded-full bg-blue-600/10 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300">
                            Project Showcase
                        </div>

                        <h3 className="mt-3 text-lg font-bold text-gray-900 dark:text-white">
                            {project.projectName || 'Dự án chưa đặt tên'}
                        </h3>

                        {project.summary && (
                            <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-gray-300">{project.summary}</p>
                        )}
                    </div>

                    <div className="shrink-0 rounded-2xl bg-white/80 px-3 py-2 text-center shadow-sm dark:bg-white/10">
                        <div className="text-lg font-bold text-blue-600 dark:text-blue-300">{progress}%</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400">tiến độ</div>
                    </div>
                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
                        style={{ width: `${progress}%` }}
                    />
                </div>

                {project.tools?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                        {project.tools.map((tool, index) => (
                            <span
                                key={`${tool}-${index}`}
                                className="rounded-full bg-white px-3 py-1 text-xs font-medium text-gray-700 shadow-sm ring-1 ring-gray-200 dark:bg-white/10 dark:text-gray-200 dark:ring-white/10"
                            >
                                {tool}
                            </span>
                        ))}
                    </div>
                )}

                {project.links?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                        {project.links.map((link, index) => {
                            const isGithub = link.type === 'github';

                            return (
                                <a
                                    key={`${link.url}-${index}`}
                                    href={link.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-2 rounded-xl bg-gray-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-gray-700 dark:bg-white dark:text-gray-900"
                                >
                                    {isGithub ? <Github size={14} /> : <ExternalLink size={14} />}
                                    {link.title || link.type || 'Link'}
                                </a>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
// eslint-disable-next-line no-unused-vars
function QuestionShowcase({ question }) {
    if (!question) return null;

    return (
        <div className="mt-4 overflow-hidden rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:border-amber-500/20 dark:from-amber-950/30 dark:via-[#1f2937] dark:to-orange-950/20">
            <div className="p-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <HelpCircle size={14} />
                    Cần hỗ trợ
                </div>

                <h3 className="mt-3 text-lg font-bold text-gray-900 dark:text-white">
                    {question.title || 'Câu hỏi chưa có tiêu đề'}
                </h3>

                {question.detail && (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600 dark:text-gray-300">
                        {question.detail}
                    </p>
                )}

                <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm ring-1 ring-gray-200 dark:bg-white/10 dark:text-gray-200 dark:ring-white/10">
                    {question.isResolved ? (
                        <>
                            <CheckCircle2 size={14} className="text-emerald-500" />
                            Đã giải quyết
                        </>
                    ) : (
                        <>
                            <HelpCircle size={14} className="text-amber-500" />
                            Đang chờ câu trả lời
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

// eslint-disable-next-line no-unused-vars
function LearningShowcase({ learning }) {
    if (!learning) return null;

    return (
        <div className="mt-4 overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:border-emerald-500/20 dark:from-emerald-950/30 dark:via-[#1f2937] dark:to-teal-950/20">
            <div className="p-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <GraduationCap size={14} />
                    Learning Progress
                </div>

                <h3 className="mt-3 text-lg font-bold text-gray-900 dark:text-white">
                    {learning.title || 'Hành trình học tập'}
                </h3>

                {learning.goal && (
                    <div className="mt-3 rounded-2xl bg-white/80 p-3 text-sm shadow-sm ring-1 ring-gray-200 dark:bg-white/10 dark:ring-white/10">
                        <div className="text-xs font-semibold uppercase text-emerald-600 dark:text-emerald-300">
                            Mục tiêu
                        </div>
                        <div className="mt-1 text-gray-700 dark:text-gray-200">{learning.goal}</div>
                    </div>
                )}

                {learning.progressText && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-600 dark:text-gray-300">
                        {learning.progressText}
                    </p>
                )}

                {learning.resources?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                        {learning.resources.map((resource, index) => (
                            <a
                                key={`${resource.url}-${index}`}
                                href={resource.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-xl bg-gray-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-gray-700 dark:bg-white dark:text-gray-900"
                            >
                                <BookOpen size={14} />
                                {resource.title || 'Tài liệu'}
                            </a>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// eslint-disable-next-line no-unused-vars
function CollaborationShowcase({ collaboration }) {
    if (!collaboration) return null;

    return (
        <div className="mt-4 overflow-hidden rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50 dark:border-violet-500/20 dark:from-violet-950/30 dark:via-[#1f2937] dark:to-fuchsia-950/20">
            <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="inline-flex items-center gap-2 rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300">
                            <Handshake size={14} />
                            Tìm cộng sự
                        </div>

                        <h3 className="mt-3 text-lg font-bold text-gray-900 dark:text-white">
                            {collaboration.title || 'Lời mời cộng tác'}
                        </h3>
                    </div>

                    <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                            collaboration.isOpen
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-300'
                        }`}
                    >
                        {collaboration.isOpen ? 'Đang mở' : 'Đã đóng'}
                    </span>
                </div>

                {collaboration.description && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-600 dark:text-gray-300">
                        {collaboration.description}
                    </p>
                )}

                {collaboration.neededRoles?.length > 0 && (
                    <div className="mt-4">
                        <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase text-violet-600 dark:text-violet-300">
                            <Users size={14} />
                            Vai trò cần tìm
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {collaboration.neededRoles.map((role, index) => (
                                <span
                                    key={`${role}-${index}`}
                                    className="rounded-full bg-white px-3 py-1 text-xs font-medium text-gray-700 shadow-sm ring-1 ring-gray-200 dark:bg-white/10 dark:text-gray-200 dark:ring-white/10"
                                >
                                    {role}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// eslint-disable-next-line no-unused-vars
function KnowledgeShowcase({ content }) {
    return (
        <div className="mt-4 rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-blue-50 p-4 dark:border-sky-500/20 dark:from-sky-950/30 dark:via-[#1f2937] dark:to-blue-950/20">
            <div className="inline-flex items-center gap-2 rounded-full bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
                <BookOpen size={14} />
                Knowledge Note
            </div>

            <p className="mt-3 text-sm leading-6 text-gray-600 dark:text-gray-300">
                Bài viết chia sẻ kiến thức, kinh nghiệm hoặc ghi chú học tập.
            </p>
        </div>
    );
}

// eslint-disable-next-line no-unused-vars
function AchievementShowcase() {
    return (
        <div className="mt-4 rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-50 via-white to-pink-50 p-4 dark:border-purple-500/20 dark:from-purple-950/30 dark:via-[#1f2937] dark:to-pink-950/20">
            <div className="inline-flex items-center gap-2 rounded-full bg-purple-500/10 px-3 py-1 text-xs font-semibold text-purple-700 dark:text-purple-300">
                <Trophy size={14} />
                Achievement
            </div>

            <p className="mt-3 text-sm leading-6 text-gray-600 dark:text-gray-300">
                Một cột mốc mới đã được hoàn thành. Hãy lưu lại thành tựu này trong hành trình của bạn.
            </p>
        </div>
    );
}
function HorizontalDragScroll({ children, className = '' }) {
    const scrollRef = useRef(null);
    const isDown = useRef(false);
    const isDragging = useRef(false);
    const startX = useRef(0);
    const scrollLeft = useRef(0);
    const velocity = useRef(0);
    const lastX = useRef(0);
    const rafId = useRef(null);

    const applyMomentum = () => {
        if (!scrollRef.current || Math.abs(velocity.current) < 0.5) {
            velocity.current = 0;
            return;
        }
        scrollRef.current.scrollLeft -= velocity.current;
        velocity.current *= 0.88; // friction deceleration
        rafId.current = requestAnimationFrame(applyMomentum);
    };

    const onMouseDown = (e) => {
        if (rafId.current) cancelAnimationFrame(rafId.current);
        isDown.current = true;
        isDragging.current = false;
        startX.current = e.pageX - scrollRef.current.offsetLeft;
        scrollLeft.current = scrollRef.current.scrollLeft;
        lastX.current = e.pageX;
        velocity.current = 0;
    };

    const onMouseLeave = () => {
        if (isDown.current) {
            isDown.current = false;
            rafId.current = requestAnimationFrame(applyMomentum);
        }
    };

    const onMouseUp = () => {
        isDown.current = false;
        rafId.current = requestAnimationFrame(applyMomentum);
    };

    const onMouseMove = (e) => {
        if (!isDown.current) return;
        const x = e.pageX - scrollRef.current.offsetLeft;
        const walk = (x - startX.current) * 2;
        if (Math.abs(walk) > 4) {
            isDragging.current = true;
        }
        scrollRef.current.scrollLeft = scrollLeft.current - walk;
        velocity.current = (e.pageX - lastX.current) * 2;
        lastX.current = e.pageX;
    };

    const onClickCapture = (e) => {
        if (isDragging.current) {
            e.stopPropagation();
            e.preventDefault();
        }
    };

    return (
        <div
            ref={scrollRef}
            onMouseDown={onMouseDown}
            onMouseLeave={onMouseLeave}
            onMouseUp={onMouseUp}
            onMouseMove={onMouseMove}
            onClickCapture={onClickCapture}
            className={`no-scrollbar flex flex-row flex-nowrap items-center gap-2 overflow-x-auto select-none cursor-grab active:cursor-grabbing ${className}`}
            style={{ scrollBehavior: 'auto' }}
        >
            {children}
        </div>
    );
}

function MediaSlideItem({ media, index, total, onOpenDetail }) {
    const [aspectRatio, setAspectRatio] = useState(null);
    const mediaUrl = media?.url || media;
    const mediaType = media?.type || 'image';

    const itemStyle = useMemo(() => {
        if (!aspectRatio) return { width: 'clamp(160px, 45vw, 260px)' };
        // Baseline track height: ~250px on desktop, ~210px on mobile
        const computedWidth = Math.round(250 * aspectRatio);
        // Clamp between 150px (narrow portrait) and 370px (wide landscape)
        const clampedWidth = Math.max(150, Math.min(370, computedWidth));
        return { width: `${clampedWidth}px` };
    }, [aspectRatio]);

    return (
        <div
            style={itemStyle}
            className="relative h-[210px] sm:h-[250px] shrink-0 overflow-hidden rounded-2xl border border-gray-200/80 bg-black/5 dark:border-white/10 dark:bg-white/5 shadow-sm transition-[width] duration-300 ease-out"
        >
            <button
                type="button"
                onClick={onOpenDetail}
                className="group/item relative h-full w-full focus:outline-none"
            >
                {mediaType === 'video' ? (
                    <video src={mediaUrl} controls className="h-full w-full object-cover" />
                ) : (
                    <img
                        src={mediaUrl}
                        alt={`Post media ${index + 1}`}
                        draggable={false}
                        onLoad={(e) => {
                            const { naturalWidth, naturalHeight } = e.target;
                            if (naturalWidth && naturalHeight) {
                                setAspectRatio(naturalWidth / naturalHeight);
                            }
                        }}
                        className="h-full w-full object-cover [image-rendering:-webkit-optimize-contrast] select-none pointer-events-none"
                    />
                )}
            </button>

            <div className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
                {index + 1}/{total}
            </div>
        </div>
    );
}

function SingleMediaItem({ media, onOpenDetail }) {
    const mediaUrl = media?.url || media;
    const mediaType = media?.type || 'image';

    return (
        <div className="mt-1 inline-block max-w-full overflow-hidden rounded-2xl border border-gray-200/80 bg-black/5 dark:border-white/10 dark:bg-white/5">
            <button
                type="button"
                onClick={onOpenDetail}
                className="group relative block max-w-full overflow-hidden focus:outline-none"
            >
                {mediaType === 'video' ? (
                    <video
                        src={mediaUrl}
                        controls
                        className="max-h-[440px] max-w-full w-auto h-auto rounded-2xl object-contain block"
                    />
                ) : (
                    <img
                        src={mediaUrl}
                        alt="Post media"
                        draggable={false}
                        className="max-h-[440px] max-w-full w-auto h-auto rounded-2xl object-contain block [image-rendering:-webkit-optimize-contrast] select-none"
                    />
                )}
            </button>
        </div>
    );
}

function PostMediaGallery({ mediaItems, onOpenDetail }) {
    if (!mediaItems || mediaItems.length === 0) return null;

    // 1 image: Threads style - compact max-height, auto-constrained portrait width, rounded-2xl
    if (mediaItems.length === 1) {
        return <SingleMediaItem media={mediaItems[0]} onOpenDetail={() => onOpenDetail(0)} />;
    }

    // 2 images: 50-50 side-by-side grid
    if (mediaItems.length === 2) {
        return (
            <div className="mt-1 grid h-[210px] sm:h-[250px] grid-cols-2 gap-2 overflow-hidden rounded-2xl border border-gray-200/80 dark:border-white/10">
                {mediaItems.map((media, index) => {
                    const mediaUrl = media?.url || media;
                    const mediaType = media?.type || 'image';

                    return (
                        <button
                            key={media?.public_id || mediaUrl || index}
                            type="button"
                            onClick={() => onOpenDetail(index)}
                            className="group relative h-full w-full overflow-hidden bg-black/5 focus:outline-none dark:bg-white/5"
                        >
                            {mediaType === 'video' ? (
                                <video src={mediaUrl} controls className="h-full w-full object-cover" />
                            ) : (
                                <img
                                    src={mediaUrl}
                                    alt={`Post media ${index + 1}`}
                                    draggable={false}
                                    className="h-full w-full object-cover [image-rendering:-webkit-optimize-contrast] select-none"
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        );
    }

    // 3+ images: Threads style horizontal drag scroll track (flex flex-row flex-nowrap overflow-x-auto)
    return (
        <div className="group/gallery relative mt-1 overflow-hidden rounded-2xl">
            <HorizontalDragScroll className="w-full rounded-2xl py-0.5">
                {mediaItems.map((media, index) => (
                    <MediaSlideItem
                        key={media?.public_id || media?.url || media || index}
                        media={media}
                        index={index}
                        total={mediaItems.length}
                        onOpenDetail={() => onOpenDetail(index)}
                    />
                ))}
            </HorizontalDragScroll>
        </div>
    );
}

export default function Post({
    post,
    currentUser,
    onLike,
    onComment,
    onEdit,
    onDelete,
    onSave,
    onPinChange,
    hideSaveButton = false,
    onRemoveFromCollection,
}) {
    const [isLiked, setIsLiked] = useState(!!post?.isLiked);
    const [isSaved, setIsSaved] = useState(!!post?.isSaved);
    const [localLikesCount, setLocalLikesCount] = useState(post?.likesCount ?? post?.likes ?? 0);
    const [openLikes, setOpenLikes] = useState(false);
    const [openDetail, setOpenDetail] = useState(false);
    const [initialMediaIndex, setInitialMediaIndex] = useState(0);
    const [openShare, setOpenShare] = useState(false);
    const [openEdit, setOpenEdit] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingPost, setDeletingPost] = useState(false);
    const [isPinned, setIsPinned] = useState(!!post?.isPinned);

    useEffect(() => {
        setIsPinned(!!post?.isPinned);
    }, [post?.isPinned]);
    const [privacy, setPrivacy] = useState(post?.visibility || post?.privacy || 'public');
    const [commentsEnabled, setCommentsEnabled] = useState(post?.allowComments ?? post?.commentsEnabled ?? true);
    const [filterToxicComments, setFilterToxicComments] = useState(!!post?.filterToxicComments);

    useEffect(() => {
        setFilterToxicComments(!!post?.filterToxicComments);
    }, [post?.filterToxicComments]);
    const [appealStatus, setAppealStatus] = useState(post?.appealStatus || (post?.isAppealed ? 'pending' : 'none'));
    const [showAppealModal, setShowAppealModal] = useState(false);
    const [appealReason, setAppealReason] = useState('');
    const [appealLoading, setAppealLoading] = useState(false);
    const postId = post?._id || post?.id;

    const handleToggleFilterToxicComments = async () => {
        try {
            const res = await PostServices.toggleFilterComments(postId);
            if (res.code === 200) {
                setFilterToxicComments(res.data.filterToxicComments);
                toast.success(res.message);
            } else {
                toast.error(res.message || 'Không thể thay đổi cài đặt lọc');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Có lỗi xảy ra khi đổi cài đặt lọc');
        }
    };

    const handleSubmitAppeal = async (e) => {
        e?.preventDefault();
        if (!appealReason.trim()) {
            toast.warning('Vui lòng nhập lý do khiếu nại');
            return;
        }
        const currentPostId = post?._id || post?.id;
        if (!currentPostId) return;

        setAppealLoading(true);
        try {
            const res = await PostServices.submitAppeal(currentPostId, appealReason.trim());
            if (res.code === 200) {
                toast.success(res.message || 'Đã gửi đơn khiếu nại thành công! Ban quản trị sẽ sớm xem xét.');
                setAppealStatus('pending');
                setShowAppealModal(false);
                setAppealReason('');
            } else {
                toast.error(res.message || 'Gửi khiếu nại thất bại');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || err.message || 'Gửi khiếu nại thất bại');
        } finally {
            setAppealLoading(false);
        }
    };

    const authorName = post?.author?.fullName || post?.author?.name || 'Người dùng';
    const authorAvatar = post?.author?.avatar;
    const authorUsername = post?.author?.username;

    const rawContent = post?.caption || post?.content || '';
    const content = rawContent.replace(/seed_social_flutter/g, '').trim();

    const mediaItems = useMemo(() => {
        if (Array.isArray(post?.media) && post.media.length > 0) {
            return post.media;
        }

        if (post?.firstMedia) {
            return [post.firstMedia];
        }

        if (post?.image) {
            return [{ url: post.image, type: 'image' }];
        }

        return [];
    }, [post]);

    const createdTime = formatTime(post?.createdAt, post?.timestamp);

    const likeCount = localLikesCount;
    const commentCount = post?.commentsCount ?? post?.comments?.length ?? 0;
    const shareCount = post?.sharesCount ?? post?.shares ?? 0;

    const authorId = post?.author?.id || post?.author?._id || post?.author?.userId;
    const currentId = currentUser?.id || currentUser?._id || currentUser?.userId;
    const isOwner = authorId && currentId
        ? String(authorId) === String(currentId)
        : post?.author?.name === currentUser?.fullName;

    // eslint-disable-next-line no-unused-vars
    const postType = post?.postType || 'normal';
    // eslint-disable-next-line no-unused-vars
    const category = post?.category || 'other';

    const handleLike = async () => {
        const postId = post?._id || post?.id;

        if (!postId) {
            toast.error('Không tìm thấy ID bài viết');
            return;
        }

        const prevLiked = isLiked;
        const prevCount = localLikesCount;
        const nextLiked = !prevLiked;

        try {
            // cập nhật trước cho mượt
            setIsLiked(nextLiked);
            setLocalLikesCount((prev) => {
                if (nextLiked) return prev + 1;
                return Math.max(prev - 1, 0);
            });

            const res = await PostServices.toggleLikePost(postId);

            if (res.code === 200) {
                setIsLiked(res.data.isLiked);

                // Nếu BE có trả likesCount thì lấy chuẩn từ BE
                if (typeof res.data.likesCount === 'number') {
                    setLocalLikesCount(res.data.likesCount);
                } else {
                    // BE hiện tại chưa trả likesCount thì tự sync lại
                    setLocalLikesCount(() => {
                        if (res.data.isLiked) {
                            return prevLiked ? prevCount : prevCount + 1;
                        }

                        return prevLiked ? Math.max(prevCount - 1, 0) : prevCount;
                    });
                }

                onLike?.(res.data);
            } else {
                setIsLiked(prevLiked);
                setLocalLikesCount(prevCount);
                toast.error(res.message || 'Không thể cập nhật lượt thích');
            }
        } catch (error) {
            setIsLiked(prevLiked);
            setLocalLikesCount(prevCount);
            toast.error(error?.response?.data?.message || 'Không thể cập nhật lượt thích');
        }
    };

    const handleComment = () => {
        setInitialMediaIndex(0);
        setOpenDetail(true);
    };

    const handleOpenDetail = (index = 0) => {
        setInitialMediaIndex(typeof index === 'number' ? index : 0);
        setOpenDetail(true);
    };

    const handleTogglePin = async () => {
        const next = !isPinned;
        try {
            if (next) {
                const res = await PostServices.pinPost(postId);
                if (res?.code === 200 || res?.status === 200) {
                    setIsPinned(true);
                    toast.success('Đã ghim bài viết lên đầu trang 📌');
                    onPinChange?.();
                } else {
                    toast.error(res?.message || 'Không thể ghim bài viết');
                }
            } else {
                const res = await PostServices.unpinPost(postId);
                if (res?.code === 200 || res?.status === 200) {
                    setIsPinned(false);
                    toast.success('Đã bỏ ghim bài viết');
                    onPinChange?.();
                } else {
                    toast.error(res?.message || 'Không thể bỏ ghim');
                }
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Không thể thực hiện thao tác này');
        }
    };
    const handleDeletePost = async () => {
        try {
            setDeletingPost(true);
            const res = await PostServices.deletePost(postId);
            if (res.code === 200) {
                toast.success('Đã xóa bài viết');
                setShowDeleteConfirm(false);
                onDelete?.(postId);
            } else {
                toast.error(res.message || 'Không thể xóa bài viết');
            }
        } catch (error) {
            toast.error(error?.response?.data?.message || 'Không thể xóa bài viết');
        } finally {
            setDeletingPost(false);
        }
    };

    const handleSavePost = async () => {
        const prevSaved = isSaved;
        setIsSaved(!prevSaved);
        try {
            await PostServices.toggleSavePost(postId);
            const next = !prevSaved;
            toast(next ? 'Đã lưu bài viết' : 'Đã bỏ lưu bài viết');
            onSave?.(next);
        } catch {
            setIsSaved(prevSaved);
            toast.error('Không thể thực hiện thao tác này');
        }
    };

    const handleCopyLink = async () => {
        try {
            const postId = post?._id || post?.id;
            const url = `${window.location.origin}/posts/${postId}`;
            await navigator.clipboard.writeText(url);
            toast('Đã sao chép liên kết');
        } catch {
            toast('Không thể sao chép liên kết');
        }
    };

    const handleHidePost = () => toast('Đã ẩn bài viết khỏi bảng tin');
    const [showReportModal, setShowReportModal] = useState(false);
    const handleReport = () => setShowReportModal(true);

    const displayedLikeCount = likeCount;
    function renderContentWithRealMentions(text = '', mentions = []) {
        if (!text) return null;

        const mentionMap = new Map();

        mentions.forEach((user) => {
            if (user?.username) {
                mentionMap.set(`@${user.username}`, user);
            }
        });

        const parts = text.split(/(@[a-zA-Z0-9._-]+)/g);

        return parts.map((part, index) => {
            const mentionedUser = mentionMap.get(part);

            if (mentionedUser) {
                return (
                    <span
                        key={`${part}-${index}`}
                        className="cursor-pointer font-semibold text-blue-600 hover:underline dark:text-blue-400"
                        onClick={() => {
                            // sau này điều hướng qua profile
                            // navigate(`/profile/${mentionedUser._id}`)
                        }}
                    >
                        {part}
                    </span>
                );
            }

            return <span key={`${part}-${index}`}>{part}</span>;
        });
    }

    useEffect(() => {
        if (!openDetail || !postId) return;

        joinPostCommentRoom(postId);

        return () => {
            leavePostCommentRoom(postId);
        };
    }, [openDetail, postId]);

    const navigate = useNavigate();
    const handleGoAuthorProfile = (e) => {
        e.stopPropagation();
        const target = authorUsername || authorId;
        if (target) navigate(`/profile/${target}`);
    };

    // Moderation status detection (owner-only)
    // Active posts are approved & public - NEVER show pending or violation banner on active posts!
    const postStatus = post?.status;
    const postModerationStatus = post?.moderationStatus;
    const postViolationReason = post?.violationReason;
    const isPending =
        isOwner &&
        postStatus !== 'active' &&
        (postStatus === 'pending_admin' ||
            postStatus === 'processing' ||
            postModerationStatus === 'review' ||
            postModerationStatus === 'pending');
    const isRejected =
        isOwner &&
        postStatus !== 'active' &&
        (postStatus === 'hidden' || postModerationStatus === 'rejected');

    return (
        <article className={`group relative border-b border-gray-200/80 px-4 py-3.5 sm:px-5 sm:py-4 transition-opacity last:border-b-0 dark:border-white/10 ${isRejected ? 'opacity-75' : ''}`}>
            {/* ─── Author-only Moderation Status Banner ─── */}
            {isPending && (
                <div className="mb-3 flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 px-4 py-2.5 dark:border-amber-500/30 dark:from-amber-950/40 dark:to-yellow-950/30">
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75"></span>
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500"></span>
                    </span>
                    <div className="min-w-0 flex-1">
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-300">⏳ Đang chờ kiểm duyệt</span>
                        <p className="mt-0.5 text-[11px] leading-tight text-amber-600/80 dark:text-amber-400/70">Bài viết của bạn đang được hệ thống kiểm tra. Chỉ bạn mới nhìn thấy bài viết này.</p>
                    </div>
                </div>
            )}
            {isRejected && (
                <div className="mb-3 rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 to-rose-50 px-4 py-3 dark:border-red-500/30 dark:from-red-950/40 dark:to-rose-950/30">
                    <div className="flex items-center gap-2.5">
                        <ShieldAlert className="h-4 w-4 shrink-0 text-red-500 dark:text-red-400" />
                        <div className="min-w-0 flex-1">
                            <span className="text-xs font-bold text-red-700 dark:text-red-300">🚫 Bài viết vi phạm tiêu chuẩn cộng đồng</span>
                            <p className="mt-0.5 text-[11px] leading-tight text-red-600/80 dark:text-red-400/70">Bài viết này đã bị ẩn khỏi Bảng tin. Chỉ bạn mới nhìn thấy.</p>
                        </div>
                    </div>
                    {postViolationReason && (
                        <div className="mt-2 rounded-xl bg-red-100/60 px-3 py-2 dark:bg-red-900/30">
                            <p className="text-[11px] font-medium text-red-700 dark:text-red-300">
                                <span className="font-bold">Lý do:</span> {postViolationReason}
                            </p>
                        </div>
                    )}

                    {/* Kháng cáo / Khiếu nại status */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-red-200/60 pt-2.5 dark:border-red-500/20">
                        {appealStatus === 'pending' ? (
                            <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100/90 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                                <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75"></span>
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500"></span>
                                </span>
                                <span>Đang chờ Quản trị viên xét duyệt khiếu nại</span>
                            </div>
                        ) : appealStatus === 'rejected' ? (
                            <div className="text-xs font-semibold text-red-600 dark:text-red-400">
                                ❌ Khiếu nại bị từ chối {post?.appealResolutionNote ? `: ${post.appealResolutionNote}` : ''}
                            </div>
                        ) : (
                            <>
                                <span className="text-[11px] text-red-600/80 dark:text-red-400/70">
                                    Bạn cho rằng quyết định này chưa chính xác?
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setShowAppealModal(true)}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-red-600 shadow-sm ring-1 ring-red-200 transition hover:bg-red-50 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30 dark:hover:bg-red-900/40"
                                >
                                    <Scale className="h-3.5 w-3.5" />
                                    Khiếu nại bài viết
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}
            <div>
                <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                        <div className="w-[52px] flex shrink-0 items-center justify-center">
                            <Avatar
                                onClick={handleGoAuthorProfile}
                                className="h-10 w-10 cursor-pointer ring-2 ring-white shadow-md dark:ring-white/10 transition hover:opacity-85"
                            >
                                <AvatarImage src={authorAvatar} />
                                <AvatarFallback>{authorName.charAt(0)}</AvatarFallback>
                            </Avatar>
                        </div>

                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    onClick={handleGoAuthorProfile}
                                    className="max-w-[180px] cursor-pointer truncate text-sm font-bold text-gray-900 hover:underline dark:text-white"
                                >
                                    {authorName}
                                </span>

                                {post?.author?.isVerified && (
                                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] text-white">
                                        ✓
                                    </span>
                                )}

                                {isPinned && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-600 border border-amber-200/80 shadow-xs dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20">
                                        <Pin size={11} className="fill-amber-500/30 text-amber-600 dark:text-amber-400" />
                                        Đã ghim
                                    </span>
                                )}
                            </div>

                            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                                {authorUsername && (
                                    <span
                                        onClick={handleGoAuthorProfile}
                                        className="cursor-pointer hover:underline"
                                    >
                                        @{authorUsername}
                                    </span>
                                )}
                                {authorUsername && <span>•</span>}
                                <span>{createdTime}</span>
                            </div>
                        </div>
                    </div>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="rounded-full">
                                <MoreHorizontal className="h-5 w-5" />
                            </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end" className="z-[9999] w-56">
                            {isOwner ? (
                                <>
                                    <DropdownMenuItem
                                        onClick={() => setOpenEdit(true)}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-blue-50 hover:text-blue-700 dark:text-gray-200 dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
                                    >
                                        <Edit className="h-4 w-4" />
                                        Chỉnh sửa bài viết
                                    </DropdownMenuItem>

                                    <DropdownMenuItem
                                        onClick={handleToggleFilterToxicComments}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
                                    >
                                        <ShieldCheck className={`h-4 w-4 ${filterToxicComments ? 'text-emerald-500' : 'text-gray-400'}`} />
                                        {filterToxicComments ? 'Tắt lọc bình luận tiêu cực' : 'Bật lọc bình luận tiêu cực'}
                                    </DropdownMenuItem>

                                    <DropdownMenuItem
                                        onClick={handleTogglePin}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
                                    >
                                        <Pin className="h-4 w-4" />
                                        {isPinned ? 'Bỏ ghim bài viết' : 'Ghim bài viết'}
                                    </DropdownMenuItem>

                                    <DropdownMenuItem
                                        onClick={handleCopyLink}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
                                    >
                                        <LinkIcon className="h-4 w-4" />
                                        Sao chép liên kết
                                    </DropdownMenuItem>

                                    <div className="my-1 h-px bg-gray-100 dark:bg-white/10" />

                                    <DropdownMenuItem
                                        onClick={() => setShowDeleteConfirm(true)}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                        Xóa bài viết
                                    </DropdownMenuItem>
                                </>
                            ) : (
                                <>
                                    {!hideSaveButton && (
                                        <DropdownMenuItem
                                            onClick={handleSavePost}
                                            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
                                        >
                                            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current text-primary' : ''}`} />
                                            {isSaved ? 'Bỏ lưu bài viết' : 'Lưu bài viết'}
                                        </DropdownMenuItem>
                                    )}

                                    <DropdownMenuItem
                                        onClick={handleCopyLink}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
                                    >
                                        <LinkIcon className="h-4 w-4" />
                                        Sao chép liên kết
                                    </DropdownMenuItem>

                                    <DropdownMenuItem
                                        onClick={handleHidePost}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
                                    >
                                        <EyeOff className="h-4 w-4" />
                                        Ẩn bài viết
                                    </DropdownMenuItem>

                                    <div className="my-1 h-px bg-gray-100 dark:bg-white/10" />

                                    <DropdownMenuItem
                                        onSelect={(e) => {
                                            e.preventDefault();
                                            handleReport();
                                        }}
                                        className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
                                    >
                                        <Flag className="h-4 w-4" />
                                        Báo cáo
                                    </DropdownMenuItem>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>


                {content && (
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm sm:text-[15px] leading-relaxed text-gray-900 dark:text-gray-100">
                        {renderContentWithRealMentions(content, post?.mentions || [])}
                    </p>
                )}

                {mediaItems.length > 0 && (
                    <PostMediaGallery mediaItems={mediaItems} onOpenDetail={handleOpenDetail} />
                )}

                <div className="mt-1 flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <div
                            className={`inline-flex items-center overflow-hidden rounded-full text-xs sm:text-sm font-semibold transition ${
                                isLiked
                                    ? 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300'
                                    : 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200'
                            }`}
                        >
                            <button
                                type="button"
                                onClick={handleLike}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 transition ${
                                    isLiked
                                        ? 'hover:bg-red-100 dark:hover:bg-red-500/20'
                                        : 'hover:bg-gray-200 dark:hover:bg-white/15'
                                }`}
                            >
                                <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    if (displayedLikeCount > 0) {
                                        setOpenLikes(true);
                                    }
                                }}
                                disabled={displayedLikeCount <= 0}
                                className={`px-2.5 py-1.5 transition ${
                                    isLiked
                                        ? 'hover:bg-red-100 dark:hover:bg-red-500/20'
                                        : 'hover:bg-gray-200 dark:hover:bg-white/15'
                                } ${displayedLikeCount <= 0 ? 'cursor-default opacity-60' : 'cursor-pointer'}`}
                                title="Xem danh sách người thích"
                            >
                                {displayedLikeCount}
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleComment}
                            className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-gray-700 transition hover:bg-gray-200 dark:bg-white/10 dark:text-gray-200 dark:hover:bg-white/15"
                        >
                            <MessageCircle className="h-4 w-4" />
                            {commentCount}
                        </button>

                        {/* Nút chia sẻ - Chức năng đang hoàn thiện */}
                        <button
                            type="button"
                            onClick={() => {
                                // setOpenShare(true);
                                toast.info('Chức năng đang hoàn thiện');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-gray-700 transition hover:bg-gray-200 dark:bg-white/10 dark:text-gray-200 dark:hover:bg-white/15"
                            title="Chia sẻ (Chức năng đang hoàn thiện)"
                        >
                            <Send className="h-4 w-4" />
                            {shareCount}
                        </button>
                    </div>

                    {hideSaveButton ? (
                        /* Khi ở trong bộ sưu tập: hiển thị nút xóa khỏi bộ sưu tập */
                        onRemoveFromCollection && (
                            <button
                                type="button"
                                onClick={() => onRemoveFromCollection(post?._id || post?.id)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-red-50 px-3 text-xs font-semibold text-red-500 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30 transition"
                                aria-label="Remove from collection"
                            >
                                <Bookmark className="h-3.5 w-3.5 fill-current" />
                                Xóa khỏi bộ sưu tập
                            </button>
                        )
                    ) : (
                        <button
                            type="button"
                            onClick={handleSavePost}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                                isSaved
                                    ? 'bg-blue-50 text-primary dark:bg-primary/20 dark:text-blue-300'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-200 dark:hover:bg-white/15'
                            }`}
                            aria-label="Save"
                        >
                            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                    )}
                </div>
            </div>

            <PostDetailModal
                open={openDetail}
                onClose={() => setOpenDetail(false)}
                post={{ ...post, filterToxicComments }}
                currentUser={currentUser}
                initialMediaIndex={initialMediaIndex}
                onSubmitComment={(text) => {
                    onComment?.(text);
                }}
            />

            <LikesModal open={openLikes} onClose={() => setOpenLikes(false)} postId={post?._id || post?.id} />
            {/* <ShareModal open={openShare} onClose={() => setOpenShare(false)} post={post} currentUser={currentUser} /> */}

            {/* Report Modal */}
            {showReportModal && (
                <ReportModal
                    targetType="post"
                    targetId={post?._id || post?.id}
                    onClose={() => setShowReportModal(false)}
                />
            )}

            {/* Edit Modal — dùng chung Modal.jsx với mode="edit" */}
            {openEdit && (
                <Modal
                    mode="edit"
                    post={post}
                    setOpenModal={setOpenEdit}
                    user={currentUser}
                    onUpdated={(updatedPost) => {
                        if (updatedPost) {
                            setPrivacy(updatedPost.visibility || privacy);
                            setCommentsEnabled(updatedPost.allowComments ?? commentsEnabled);
                        }
                        onEdit?.(updatedPost);
                    }}
                />
            )}

            {/* Delete Confirm Dialog */}
            {showDeleteConfirm &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-sm"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget && !deletingPost) setShowDeleteConfirm(false);
                        }}
                    >
                        <div className="w-full max-w-sm overflow-hidden rounded-[28px] border border-white/20 bg-white shadow-2xl dark:border-white/10 dark:bg-[#17191f]">
                            <div className="p-6 text-center">
                                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/15">
                                    <Trash2 size={24} className="text-red-600 dark:text-red-400" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Xóa bài viết?</h3>
                                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                                    Bài viết sẽ bị xóa vĩnh viễn và không thể khôi phục.
                                </p>
                            </div>
                            <div className="flex gap-3 border-t border-gray-100 px-6 py-4 dark:border-white/10">
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteConfirm(false)}
                                    disabled={deletingPost}
                                    className="flex-1 rounded-2xl border border-gray-200 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:text-gray-200"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDeletePost}
                                    disabled={deletingPost}
                                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                                >
                                    {deletingPost && (
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                    )}
                                    {deletingPost ? 'Đang xóa...' : 'Xóa'}
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body,
                )}

            {/* Appeal Modal Dialog */}
            {showAppealModal &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-sm"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget && !appealLoading) setShowAppealModal(false);
                        }}
                    >
                        <div className="w-full max-w-md overflow-hidden rounded-[28px] border border-white/20 bg-white shadow-2xl dark:border-white/10 dark:bg-[#17191f]">
                            <div className="p-6">
                                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                                    <Scale size={24} />
                                </div>
                                <h3 className="text-center text-lg font-bold text-gray-900 dark:text-white">
                                    Khiếu nại bài viết
                                </h3>
                                <p className="mt-1 text-center text-xs text-gray-500 dark:text-gray-400">
                                    Giải thích lý do bạn cho rằng bài viết này không vi phạm tiêu chuẩn cộng đồng để Quản trị viên xem xét lại.
                                </p>

                                <div className="mt-4">
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                                        Lý do khiếu nại <span className="text-red-500">*</span>
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={appealReason}
                                        onChange={(e) => setAppealReason(e.target.value)}
                                        placeholder="Ví dụ: Bài viết của tôi chỉ chia sẻ kinh nghiệm học tập, từ ngữ sử dụng là thuật ngữ chuyên ngành chứ không mang tính tiêu cực..."
                                        className="w-full rounded-2xl border border-gray-200 bg-gray-50/50 p-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:bg-white dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-blue-500"
                                    />
                                </div>
                            </div>
                            <div className="flex gap-3 border-t border-gray-100 px-6 py-4 dark:border-white/10">
                                <button
                                    type="button"
                                    onClick={() => setShowAppealModal(false)}
                                    disabled={appealLoading}
                                    className="flex-1 rounded-2xl border border-gray-200 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-white/10 dark:text-gray-200"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSubmitAppeal}
                                    disabled={appealLoading || !appealReason.trim()}
                                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                                >
                                    {appealLoading && (
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                    )}
                                    {appealLoading ? 'Đang gửi...' : 'Gửi khiếu nại'}
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body,
                )}
        </article>
    );
}
