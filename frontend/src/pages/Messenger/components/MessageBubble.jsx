import { useState } from 'react';
import { MoreHorizontal, Trash2, RotateCcw, UserRound, Pencil, Reply, Check, X } from 'lucide-react';
import { formatTime } from '../helpers';
import { revokeMessage, deleteMessageForMe, reactToMessage, editMessage } from '../../../services/chatServices';
import { toast } from 'react-toastify';

const QUICK_REACTIONS = ['❤️', '😆', '😮', '😢', '😡', '👍'];

function renderSystemContent(content) {
    const daIdx = content.indexOf(' đã ');
    if (daIdx <= 0) return content;
    const actorName = content.slice(0, daIdx);
    const rest = content.slice(daIdx);
    const bold = (t) => <strong key={t} className="font-semibold text-gray-700 dark:text-gray-200">{t}</strong>;

    const choIdx = rest.indexOf(' cho ');
    const themIdx = rest.indexOf(' thêm ');
    const xoaIdx = rest.indexOf(' xóa ');

    if (choIdx > 0) return <>{bold(actorName)}{rest.slice(0, choIdx + 5)}{bold(rest.slice(choIdx + 5))}</>;
    if (themIdx > 0) {
        const after = rest.slice(themIdx + 6);
        const vaoIdx = after.indexOf(' vào ');
        if (vaoIdx > 0) return <>{bold(actorName)}{rest.slice(0, themIdx + 6)}{bold(after.slice(0, vaoIdx))}{after.slice(vaoIdx)}</>;
    }
    if (xoaIdx > 0) {
        const after = rest.slice(xoaIdx + 5);
        const khoiIdx = after.indexOf(' khỏi ');
        if (khoiIdx > 0) return <>{bold(actorName)}{rest.slice(0, xoaIdx + 5)}{bold(after.slice(0, khoiIdx))}{after.slice(khoiIdx)}</>;
    }
    return <>{bold(actorName)}{rest}</>;
}

function MessageBubble({
    message,
    isMe,
    sender,
    isGroup,
    myStyle,
    otherStyle,
    alwaysShowTime = false,
    onRevoked,
    onDeletedForMe,
    onReacted,
    onEdited,
    onReply,
}) {
    const [showMenu, setShowMenu] = useState(false);
    const [loading, setLoading] = useState('');
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState(message.content || '');

    const hasImages = message.images?.length > 0;
    const hasText = Boolean(message.content);
    const imageCount = message.images?.length || 0;

    const handleRevoke = async () => {
        setShowMenu(false);
        try {
            setLoading('revoke');
            await revokeMessage(message._id);
            onRevoked?.(message._id);
        } catch {
            toast.error('Thu hồi thất bại');
        } finally {
            setLoading('');
        }
    };

    const handleDeleteForMe = async () => {
        setShowMenu(false);
        try {
            setLoading('delete');
            await deleteMessageForMe(message._id);
            onDeletedForMe?.(message._id);
        } catch {
            toast.error('Xóa thất bại');
        } finally {
            setLoading('');
        }
    };

    const handleReact = async (emoji) => {
        try {
            const res = await reactToMessage(message._id, emoji);
            onReacted?.(message._id, res?.data?.reactions);
        } catch {
            toast.error('Không thể thả cảm xúc');
        }
    };

    const handleSaveEdit = async () => {
        const trimmed = editText.trim();
        if (!trimmed) {
            toast.warning('Nội dung tin nhắn không được để trống');
            return;
        }
        if (trimmed === (message.content || '').trim()) {
            setIsEditing(false);
            return;
        }
        try {
            setLoading('edit');
            const res = await editMessage(message._id, trimmed);
            if (res?.code === 200) {
                onEdited?.(message._id, res.data?.content || trimmed, res.data?.editedAt || new Date().toISOString());
                setIsEditing(false);
            } else {
                toast.error(res?.message || 'Chỉnh sửa thất bại');
            }
        } catch {
            toast.error('Chỉnh sửa tin nhắn thất bại');
        } finally {
            setLoading('');
        }
    };

    const MenuButton = () => (
        <div className="relative self-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            <button
                type="button"
                onClick={() => setShowMenu((p) => !p)}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 text-gray-400 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/20"
            >
                <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
            {showMenu && (
                <div
                    className={`absolute bottom-8 z-50 w-40 overflow-hidden rounded-2xl border border-gray-200 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-[#1e2028] ${isMe ? 'right-0' : 'left-0'}`}
                    onMouseLeave={() => setShowMenu(false)}
                >
                    <button
                        type="button"
                        onClick={() => {
                            setShowMenu(false);
                            onReply?.(message, sender);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
                    >
                        <Reply className="h-3.5 w-3.5" /> Trả lời
                    </button>
                    {isMe && hasText && (
                        <button
                            type="button"
                            onClick={() => {
                                setShowMenu(false);
                                setEditText(message.content || '');
                                setIsEditing(true);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                        >
                            <Pencil className="h-3.5 w-3.5" /> Chỉnh sửa
                        </button>
                    )}
                    {isMe && (
                        <button
                            type="button"
                            onClick={handleRevoke}
                            disabled={loading === 'revoke'}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10"
                        >
                            <RotateCcw className="h-3.5 w-3.5" /> Thu hồi
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleDeleteForMe}
                        disabled={loading === 'delete'}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                    >
                        <Trash2 className="h-3.5 w-3.5" /> Xóa phía tôi
                    </button>
                </div>
            )}
        </div>
    );

    if (message.type === 'system') {
        return (
            <div className="msg-system flex justify-center py-1">
                <div className="rounded-full bg-white/80 px-4 py-1.5 text-xs text-gray-500 shadow-sm backdrop-blur-sm dark:bg-white/10 dark:text-gray-300">
                    {renderSystemContent(message.content || '')}
                </div>
            </div>
        );
    }

    if (message.revoked) {
        return (
            <div className={`${isMe ? 'msg-me' : 'msg-other'} flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                {!isMe && (
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                        {sender?.avatar
                            ? <img src={sender.avatar} alt={sender.fullName} className="h-full w-full object-cover" />
                            : <div className="flex h-full w-full items-center justify-center text-primary"><UserRound className="h-4 w-4" /></div>}
                    </div>
                )}
                <div className={`rounded-3xl border px-4 py-2.5 text-sm italic opacity-60 ${isMe ? 'rounded-br-md border-primary/20 bg-primary/5 text-primary' : 'rounded-bl-md border-blue-100 bg-white text-gray-500 dark:border-white/10 dark:bg-[#181b22]'}`}>
                    Tin nhắn đã được thu hồi
                </div>
            </div>
        );
    }

    return (
        <div className={`${isMe ? 'msg-me' : 'msg-other'} group flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
            <div className={`flex w-full items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                {/* Avatar người khác */}
                {!isMe && (
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10 ring-2 ring-white dark:ring-[#181b22]">
                        {sender?.avatar
                            ? <img src={sender.avatar} alt={sender.fullName} className="h-full w-full object-cover" />
                            : <div className="flex h-full w-full items-center justify-center text-primary"><UserRound className="h-4 w-4" /></div>}
                    </div>
                )}

                {/* Menu bên trái bubble (tin của mình) */}
                {isMe && <MenuButton />}

                {/* Bubble content */}
                <div className={`flex max-w-[68%] flex-col gap-1 ${isMe ? 'items-end' : 'items-start'}`}>
                {!isMe && isGroup && (
                    <div className="px-1 text-xs font-semibold text-primary/80">{sender?.fullName || 'Người dùng'}</div>
                )}

                {message.reply_to && (
                    <div className={`max-w-full rounded-2xl border-l-4 px-3 py-2 text-xs ${isMe ? 'border-white/60 bg-primary/20 text-white/80' : 'border-primary/40 bg-blue-50/80 text-gray-600 dark:bg-white/5 dark:text-gray-300'}`}>
                        <div className="mb-0.5 font-semibold">{message.reply_to.user_id?.fullName || 'Tin nhắn'}</div>
                        <div className="line-clamp-1 opacity-80">
                            {message.reply_to.revoked ? 'Tin nhắn đã được thu hồi' : message.reply_to.content || 'Hình ảnh'}
                        </div>
                    </div>
                )}

                {message.metadata?.storyMedia && (
                    <div className={`mb-1.5 overflow-hidden rounded-2xl border p-1 border-white/20 shadow-md ${isMe ? 'bg-primary/20' : 'bg-blue-50/80 dark:bg-white/5'}`}>
                        <div className="relative aspect-[9/16] w-32 overflow-hidden rounded-xl bg-black">
                            {message.metadata.storyType === 'video' ? (
                                <video
                                    src={message.metadata.storyMedia}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <img
                                    src={message.metadata.storyMedia}
                                    alt="Story preview"
                                    className="h-full w-full object-cover"
                                />
                            )}
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-left">
                                <span className="rounded-md bg-pink-500/80 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white shadow">
                                    Story
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                {hasImages && (
                    <div className={`overflow-hidden rounded-2xl ${imageCount === 1 ? 'max-w-[220px]' : 'grid grid-cols-2 gap-1 max-w-[260px]'}`}>
                        {message.images.map((img, i) => (
                            <img
                                key={img.public_id || img.url || i}
                                src={img.url}
                                alt="message"
                                onLoad={(e) => e.target.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
                                className={`msg-image cursor-pointer rounded-xl object-cover ${imageCount === 1 ? 'h-auto max-h-64 w-full' : 'h-28 w-full'}`}
                            />
                        ))}
                    </div>
                )}

                {(hasText || isEditing) && (
                    <div
                        className={`relative rounded-[20px] px-3.5 py-2 text-sm leading-snug shadow-sm ${isMe ? 'rounded-br-sm bg-primary text-white' : 'rounded-bl-sm border border-blue-100 bg-white text-gray-900 dark:border-white/10 dark:bg-[#181b22] dark:text-white'}`}
                        style={isMe ? myStyle : otherStyle}
                    >
                        {isEditing ? (
                            <div className="min-w-[180px] space-y-2">
                                <textarea
                                    value={editText}
                                    onChange={(e) => setEditText(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSaveEdit();
                                        } else if (e.key === 'Escape') {
                                            setIsEditing(false);
                                        }
                                    }}
                                    rows={2}
                                    autoFocus
                                    className="w-full resize-none rounded-xl bg-black/15 px-2.5 py-1.5 text-sm text-inherit outline-none placeholder:text-white/60 dark:bg-white/10"
                                />
                                <div className="flex items-center justify-end gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setIsEditing(false)}
                                        className="flex h-6 items-center gap-1 rounded-lg bg-black/15 px-2 text-[11px] font-semibold hover:bg-black/25"
                                    >
                                        <X className="h-3 w-3" /> Hủy
                                    </button>
                                    <button
                                        type="button"
                                        disabled={loading === 'edit'}
                                        onClick={handleSaveEdit}
                                        className="flex h-6 items-center gap-1 rounded-lg bg-white/25 px-2 text-[11px] font-semibold hover:bg-white/35 disabled:opacity-50"
                                    >
                                        <Check className="h-3 w-3" /> Lưu
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="whitespace-pre-wrap break-words">{message.content}</div>
                        )}
                        {message.reactions?.length > 0 && (
                            <div className={`-mb-1 mt-1.5 flex flex-wrap gap-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                                {message.reactions.slice(0, 5).map((r, i) => (
                                    <span key={`${r.user_id}-${r.emoji}-${i}`} className="reaction-pop inline-flex items-center rounded-full bg-white/20 px-1.5 py-0.5 text-xs backdrop-blur-sm dark:bg-black/20">
                                        {r.emoji}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                </div>

                {/* Menu bên phải bubble (tin của người khác) */}
                {!isMe && <MenuButton />}
            </div>

            {/* Timestamp & Quick reaction bar bên dưới hàng Avatar + Bubble */}
            <div className={`mt-1 flex flex-col gap-0.5 ${isMe ? 'items-end' : 'items-start pl-10'}`}>
                <div className={`flex items-center gap-1.5 px-1 transition-opacity duration-150 ${alwaysShowTime || message.edited ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                    <span className="text-[11px] text-gray-400">{formatTime(message.createdAt)}</span>
                    {message.edited && (
                        <span className="text-[10px] italic text-gray-400/80">(đã chỉnh sửa)</span>
                    )}
                </div>

                {/* Quick reaction bar — hiện khi hover */}
                <div className={`opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                    {QUICK_REACTIONS.map((emoji) => (
                        <button
                            key={emoji}
                            type="button"
                            onClick={() => handleReact(emoji)}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-base transition hover:scale-125 hover:bg-gray-100 dark:hover:bg-white/10"
                        >
                            {emoji}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default MessageBubble;
