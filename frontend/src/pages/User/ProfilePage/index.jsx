import { useEffect, useMemo, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { toast } from 'react-toastify';
import InfiniteScroll from 'react-infinite-scroll-component';
import {
    UserCheck,
    UserPlus,
    MessageSquare,
    Lock,
    Edit3,
    Calendar,
    Clock,
    X,
    Check,
    CheckCircle2,
    FileText,
    Video,
    Bookmark,
    Heart,
    Grid3x3,
    Film,
    ArrowLeft,
    Archive,
    Plus,
    Sparkles,
    ShieldAlert,
    ShieldCheck,
    Settings,
    LogOut,
    Sun,
    Moon,
    KeyRound,
    MoreHorizontal,
    Trash2,
} from 'lucide-react';
import { LOGOUT } from '../../../redux/userSlice';
import { TOGGLE_THEME } from '../../../redux/themeSlice';

import EditProfileModal from './EditProfileModal';
import ChangePasswordModal from './ChangePasswordModal';
import StoryArchiveModal from './StoryArchiveModal';
import CreateHighlightModal from './CreateHighlightModal';
import FollowListModal from './FollowListModal';
import StoryViewerModal from '../../../components/StoryViewerModal';
import Post from '../../Dashboard/Post';
import UnfollowConfirmModal from '../../../components/UnfollowConfirmModal';
import { LoadingProfile } from '../../../components/Loading';
import * as ProfileServices from '../../../services/ProfileServices';
import * as FriendServices from '../../../services/friend.services';
import * as PostServices from '../../../services/posts.services';
import { getOrCreateFriendRoom } from '../../../services/chatServices';
import { getUserHighlights, getUserActiveStories, deleteHighlight } from '../../../services/story.services';
import httpRequest from '../../../config/axios';

/* ────────────────────────── Main Component ────────────────────────── */
export default function ProfilePage() {
    const { userId, username } = useParams();
    const profileIdentifier = username || userId;
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const currentUser = useSelector((state) => state.user?.infoUser);
    const theme = useSelector((state) => state.theme?.theme);
    const [showSettingsMenu, setShowSettingsMenu] = useState(false);
    const settingsRef = useRef(null);

    const [profileData, setProfileData] = useState(null);

    // Posts & Tabs States
    const [activeTab, setActiveTab] = useState('posts'); // 'posts' | 'videos' | 'saved' | 'liked'
    const [posts, setPosts] = useState([]);

    // Saved posts state
    const [savedPosts, setSavedPosts] = useState([]);
    const [savedCursor, setSavedCursor] = useState(null);
    const [hasMoreSaved, setHasMoreSaved] = useState(false);

    // Collections state
    const [collections, setCollections] = useState([]);
    const [activeCollection, setActiveCollection] = useState(null);
    const [collectionPosts, setCollectionPosts] = useState([]);
    const [collectionLoading, setCollectionLoading] = useState(false);
    const [showCreateCollection, setShowCreateCollection] = useState(false);
    const [newCollectionName, setNewCollectionName] = useState('');
    const [creatingCollection, setCreatingCollection] = useState(false);
    const [showAddToCollectionModal, setShowAddToCollectionModal] = useState(false);
    const [totalSavedCount, setTotalSavedCount] = useState(0);
    const [collectionMenuOpenId, setCollectionMenuOpenId] = useState(null);
    const [editingCollectionId, setEditingCollectionId] = useState(null);
    const [editingCollectionName, setEditingCollectionName] = useState('');
    const [confirmDeleteCollectionId, setConfirmDeleteCollectionId] = useState(null);

    // Liked posts state
    const [likedPosts, setLikedPosts] = useState([]);
    const [likedCursor, setLikedCursor] = useState(null);
    const [hasMoreLiked, setHasMoreLiked] = useState(false);

    const [nextCursor, setNextCursor] = useState(null);
    const [hasMorePosts, setHasMorePosts] = useState(false);

    const [loading, setLoading] = useState(true);
    const [postLoading, setPostLoading] = useState(false);
    const [savedLoading, setSavedLoading] = useState(false);
    const [likedLoading, setLikedLoading] = useState(false);
    const [moderationPosts, setModerationPosts] = useState([]);
    const [moderationLoading, setModerationLoading] = useState(false);
    const [moderationCount, setModerationCount] = useState(0);
    const [moderationCursor, setModerationCursor] = useState(null);
    const [hasMoreModeration, setHasMoreModeration] = useState(false);

    // Modals & Action States
    const [error, setError] = useState('');
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [friendLoading, setFriendLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showUnfollowModal, setShowUnfollowModal] = useState(false);
    const [relationStatus, setRelationStatus] = useState('none');
    const [showFollowModal, setShowFollowModal] = useState(false);
    const [followModalTab, setFollowModalTab] = useState('followers');

    // Story Highlights & Archive States
    const [highlights, setHighlights] = useState([]);
    const [loadingHighlights, setLoadingHighlights] = useState(false);
    const [showArchiveModal, setShowArchiveModal] = useState(false);
    const [showCreateHighlightModal, setShowCreateHighlightModal] = useState(false);
    const [selectedArchiveStories, setSelectedArchiveStories] = useState([]);
    const [activeHighlight, setActiveHighlight] = useState(null);
    const [confirmDeleteHighlight, setConfirmDeleteHighlight] = useState(null);
    const [deletingHighlight, setDeletingHighlight] = useState(false);

    // Active 24h Stories State
    const [activeStories, setActiveStories] = useState([]);
    const [showActiveStoriesModal, setShowActiveStoriesModal] = useState(false);
    const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);

    const [formData, setFormData] = useState({
        fullName: '',
        username: '',
        bio: '',
        isPrivate: false,
        avatar: '',
        avatarFile: null,
    });

    const user = profileData?.user;
    const stats = profileData?.stats;
    const relation = profileData?.relation;
    const currentProfileUserId = user?._id;
    const isOwnProfile =
        !profileIdentifier ||
        (currentUser &&
            (currentUser._id === currentProfileUserId ||
                currentUser.username === profileIdentifier ||
                currentUser.id === currentProfileUserId));

    /* ── Load Profile ── */
    useEffect(() => {
        loadProfile();
    }, [profileIdentifier]); // eslint-disable-line

    useEffect(() => {
        if (currentProfileUserId) {
            loadUserPosts({ reset: true, targetUserId: currentProfileUserId });
            if (isOwnProfile) {
                // Reset state trước khi load lại
                setSavedPosts([]);
                setSavedCursor(null);
                setHasMoreSaved(false);
                setLikedPosts([]);
                setLikedCursor(null);
                setHasMoreLiked(false);
                loadSavedPosts({ reset: true });
                loadLikedPosts({ reset: true });
                loadModerationPosts({ reset: true });
                loadCollections();
            }
            loadHighlights();
            loadActiveStories();
        }
    }, [currentProfileUserId]); // eslint-disable-line

    const loadActiveStories = async () => {
        if (!currentProfileUserId) return;
        try {
            const res = await getUserActiveStories(isOwnProfile ? null : currentProfileUserId);
            if (res?.code === 200) {
                setActiveStories(res.data || []);
            }
        } catch (err) {
            console.error('Lỗi khi tải active stories:', err);
        }
    };

    const loadHighlights = async () => {
        if (!currentProfileUserId) return;
        try {
            setLoadingHighlights(true);
            const res = await getUserHighlights(currentProfileUserId);
            if (res?.code === 200) {
                setHighlights(res.data || []);
            }
        } catch (err) {
            console.error('Lỗi khi tải tin nổi bật:', err);
        } finally {
            setLoadingHighlights(false);
        }
    };

    const handleCreateHighlightFromArchive = (selectedStories) => {
        setSelectedArchiveStories(selectedStories);
        setShowArchiveModal(false);
        setShowCreateHighlightModal(true);
    };

    const handleHighlightCreated = (newHighlight) => {
        setHighlights((prev) => [newHighlight, ...prev]);
        setShowCreateHighlightModal(false);
    };

    const handleHighlightDeleted = (deletedId) => {
        setHighlights((prev) => prev.filter((h) => h._id !== deletedId));
        setActiveHighlight(null);
    };

    const handleConfirmDeleteHighlight = async () => {
        if (!confirmDeleteHighlight) return;
        try {
            setDeletingHighlight(true);
            const res = await deleteHighlight(confirmDeleteHighlight._id);
            if (res?.code === 200) {
                toast.success('Đã xóa tin nổi bật');
                handleHighlightDeleted(confirmDeleteHighlight._id);
                setConfirmDeleteHighlight(null);
            } else {
                toast.error(res?.message || 'Không thể xóa tin nổi bật');
            }
        } catch (err) {
            toast.error('Có lỗi xảy ra khi xóa tin nổi bật');
        } finally {
            setDeletingHighlight(false);
        }
    };

    useEffect(() => {
        if (relation?.relationStatus) {
            setRelationStatus(relation.relationStatus);
        }
    }, [relation]);

    const loadProfile = async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError('');
            const res = profileIdentifier
                ? await ProfileServices.getProfileByUserId(profileIdentifier)
                : await ProfileServices.getMyProfile();
            setProfileData(res.data);
        } catch (err) {
            setError(err?.response?.data?.message || 'Không thể tải trang cá nhân');
        } finally {
            if (!silent) setLoading(false);
        }
    };

    // Load Posts with Pagination
    const loadUserPosts = async ({ reset = false, targetUserId = currentProfileUserId } = {}) => {
        if (!targetUserId) return;
        try {
            setPostLoading(true);
            const cursor = reset ? null : nextCursor;
            const res = await ProfileServices.getUserPostFeed({
                userId: targetUserId,
                limit: 10,
                cursor,
            });

            const newPosts = res?.data || [];
            setPosts((prev) => (reset ? newPosts : [...prev, ...newPosts]));
            setNextCursor(res?.nextCursor || null);
            setHasMorePosts(Boolean(res?.hasMore));
            if (typeof res?.moderationCount === 'number') {
                setModerationCount(res.moderationCount);
            }
        } catch (err) {
            console.log('Load profile posts error:', err);
        } finally {
            setPostLoading(false);
        }
    };

    // Load Moderation Posts for Owner
    const loadModerationPosts = async ({ reset = false } = {}) => {
        if (!currentProfileUserId) return;
        try {
            setModerationLoading(true);
            const cursor = reset ? null : moderationCursor;
            const res = await ProfileServices.getUserPostFeed({
                userId: currentProfileUserId,
                limit: 10,
                cursor,
                moderationOnly: true,
            });

            const newPosts = res?.data || [];
            setModerationPosts((prev) => (reset ? newPosts : [...prev, ...newPosts]));
            setModerationCursor(res?.nextCursor || null);
            setHasMoreModeration(Boolean(res?.hasMore));
            if (typeof res?.moderationCount === 'number') {
                setModerationCount(res.moderationCount);
            }
        } catch (err) {
            console.log('Load moderation posts error:', err);
        } finally {
            setModerationLoading(false);
        }
    };

    // Load Saved Posts with pagination
    const loadSavedPosts = async ({ reset = false } = {}) => {
        try {
            setSavedLoading(true);
            const cursor = reset ? null : savedCursor;
            const res = await PostServices.getAllSavedPosts({ cursor, limit: 10 });
            if (res?.success) {
                const newPosts = (res.data?.posts || []).filter(Boolean);
                setSavedPosts((prev) => (reset ? newPosts : [...prev, ...newPosts]));
                setSavedCursor(res.nextCursor || null);
                setHasMoreSaved(Boolean(res.hasMore));
                if (reset) setTotalSavedCount(res.total || newPosts.length);
            }
        } catch (err) {
            console.log('Load saved posts error:', err);
        } finally {
            setSavedLoading(false);
        }
    };

    // Load Collections
    const loadCollections = async () => {
        try {
            const res = await PostServices.getMyCollections();
            if (res?.success) {
                setCollections(res.data || []);
            }
        } catch (err) {
            console.log('Load collections error:', err);
        }
    };

    // Load posts inside a specific collection
    const loadCollectionPosts = async (collectionId) => {
        try {
            setCollectionLoading(true);
            const res = await PostServices.getPostsByCollection(collectionId);
            if (res?.success) {
                setCollectionPosts(res.data?.posts || []);
            }
        } catch (err) {
            console.log('Load collection posts error:', err);
        } finally {
            setCollectionLoading(false);
        }
    };

    // Create new collection
    const handleCreateCollection = async () => {
        if (!newCollectionName.trim()) return;
        try {
            setCreatingCollection(true);
            const res = await PostServices.createCollection(newCollectionName.trim());
            if (res?.success) {
                setCollections((prev) => [res.data, ...prev]);
                setNewCollectionName('');
                setShowCreateCollection(false);
                toast.success('Đã tạo bộ sưu tập mới');
            }
        } catch (err) {
            toast.error('Tạo bộ sưu tập thất bại');
        } finally {
            setCreatingCollection(false);
        }
    };

    // Delete collection
    const handleDeleteCollection = async (collectionId) => {
        try {
            const res = await PostServices.deleteCollection(collectionId);
            if (res?.success) {
                setCollections((prev) => prev.filter((c) => c._id !== collectionId));
                if (activeCollection === collectionId) {
                    setActiveCollection(null);
                    setCollectionPosts([]);
                }
                toast.success('Đã xóa bộ sưu tập');
            }
        } catch (err) {
            toast.error('Xóa bộ sưu tập thất bại');
        }
    };

    // Rename collection
    const handleRenameCollection = async (collectionId) => {
        if (!editingCollectionName.trim()) return;
        try {
            const res = await PostServices.renameCollection(collectionId, editingCollectionName.trim());
            if (res?.success) {
                setCollections(prev => prev.map(c =>
                    c._id === collectionId ? { ...c, name: editingCollectionName.trim() } : c
                ));
                setEditingCollectionId(null);
                setEditingCollectionName('');
                toast.success('Đã đổi tên bộ sưu tập');
            }
        } catch (err) {
            toast.error('Đổi tên thất bại');
        }
    };

    // Add post to collection
    const handleAddPostToCollection = async (postId) => {
        try {
            const res = await PostServices.addPostToCollection(postId, activeCollection);
            if (res?.success) {
                // Tìm ảnh từ bài vừa thêm để cập nhật thumbnail ngay lập tức
                const addedPost = savedPosts.find(p => (p._id || p.id) === postId);
                const thumb = addedPost?.media?.find(m => m.type === 'image')?.url || addedPost?.media?.[0]?.url;
                if (thumb) {
                    setCollections(prev => prev.map(c =>
                        c._id === activeCollection && (!c.previewImages || c.previewImages.length === 0)
                            ? { ...c, previewImages: [thumb] }
                            : c
                    ));
                }
                loadCollectionPosts(activeCollection);
                loadCollections();
                toast.success('Đã thêm bài vào bộ sưu tập');
            } else {
                toast.error(res?.message || 'Thêm thất bại');
            }
        } catch (err) {
            toast.error('Thêm bài thất bại');
        }
    };

    // Remove post from collection
    const handleRemoveFromCollection = async (postId) => {
        try {
            const res = await PostServices.removePostFromCollection(postId, activeCollection);
            if (res?.success) {
                setCollectionPosts((prev) => prev.filter((p) => (p._id || p.id) !== postId));
                loadCollections(); // reload để cập nhật thumbnail
                toast.success('Đã xóa bài khỏi bộ sưu tập');
            } else {
                toast.error(res?.message || 'Xóa thất bại');
            }
        } catch (err) {
            toast.error('Xóa bài thất bại');
        }
    };

    // Load Liked Posts with pagination
    const loadLikedPosts = async ({ reset = false } = {}) => {
        try {
            setLikedLoading(true);
            const cursor = reset ? null : likedCursor;
            const res = await PostServices.getLikedPosts({ cursor, limit: 10 });
            if (res?.success) {
                const newPosts = (res.data?.posts || []).filter(Boolean);
                setLikedPosts((prev) => (reset ? newPosts : [...prev, ...newPosts]));
                setLikedCursor(res.nextCursor || null);
                setHasMoreLiked(Boolean(res.hasMore));
            }
        } catch (err) {
            console.log('Load liked posts error:', err);
        } finally {
            setLikedLoading(false);
        }
    };

    // Filter Video Posts
    const videoPosts = useMemo(() => {
        return posts.filter((postItem) => {
            if (!postItem?.media || !Array.isArray(postItem.media)) return false;
            return postItem.media.some((m) => m?.type === 'video' || (typeof m === 'string' && m.includes('.mp4')));
        });
    }, [posts]);

    /* ── Follow Action Handlers ── */
    const handleFollowClick = () => {
        if (
            relationStatus === 'following' ||
            relationStatus === 'mutual' ||
            relationStatus === 'friend'
        ) {
            setShowUnfollowModal(true);
            return;
        }
        executeFollowAction();
    };

    const executeFollowAction = async () => {
        if (!user?._id || friendLoading) return;
        try {
            setFriendLoading(true);
            let res;
            if (relationStatus === 'none' || relationStatus === 'follower') {
                res = await FriendServices.sendFriendRequest(user._id);
                toast.success(res?.message || 'Đã theo dõi');
            } else if (relationStatus === 'pending_sent') {
                res = await FriendServices.cancelFriendRequest(user._id);
                toast.info('Đã hủy yêu cầu theo dõi');
            } else if (relationStatus === 'pending_received') {
                res = await FriendServices.acceptFriendRequest(user._id);
                toast.success('Đã chấp nhận yêu cầu theo dõi');
            } else if (
                relationStatus === 'following' ||
                relationStatus === 'mutual' ||
                relationStatus === 'friend'
            ) {
                res = await FriendServices.cancelFriendRequest(user._id);
                toast.info('Đã bỏ theo dõi');
            }
            if (res?.data?.relationStatus) setRelationStatus(res.data.relationStatus);
            setShowUnfollowModal(false);
            await loadProfile({ silent: true });
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Lỗi thao tác theo dõi');
        } finally {
            setFriendLoading(false);
        }
    };

    const handleRefuseRequest = async () => {
        if (!user?._id || friendLoading) return;
        try {
            setFriendLoading(true);
            await FriendServices.refuseFriendRequest(user._id);
            toast.info('Đã từ chối yêu cầu theo dõi');
            setRelationStatus('none');
            await loadProfile();
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Không thể thực hiện');
        } finally {
            setFriendLoading(false);
        }
    };

    /* ── Other Actions ── */
    const handleMessageUser = async () => {
        if (!user?._id) return;
        try {
            const res = await getOrCreateFriendRoom(user._id);
            const roomId = res?._id || res?.roomId;
            if (roomId) {
                navigate(`/messenger?roomId=${roomId}`);
            } else {
                navigate('/messenger');
            }
        } catch (err) {
            console.error('Error opening chat room:', err);
            navigate('/messenger');
        }
    };

    const handleOpenEdit = () => {
        if (!user) return;
        setFormData({
            fullName: user.fullName || '',
            username: user.username || '',
            bio: user.bio || '',
            isPrivate: !!user.isPrivate,
            avatar: user.avatar || '',
            avatarFile: null,
        });
        setIsEditOpen(true);
    };

    const handleSaveProfile = async () => {
        try {
            setSaving(true);
            const payload = new FormData();
            payload.append('fullName', formData.fullName);
            payload.append('username', formData.username);
            payload.append('bio', formData.bio || '');
            payload.append('isPrivate', String(formData.isPrivate));
            if (formData.avatarFile) payload.append('avatar', formData.avatarFile);

            const res = await ProfileServices.updateProfile(payload);
            if (res?.code === 200 || res?.status === 200) {
                toast.success('Cập nhật hồ sơ thành công 🎉');
                setIsEditOpen(false);
                await loadProfile();
            } else {
                toast.error(res?.message || 'Cập nhật thất bại');
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Lỗi cập nhật hồ sơ');
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePost = (deletedPostId) => {
        setPosts((prev) => prev.filter((p) => (p._id || p.id) !== deletedPostId));
        setSavedPosts((prev) => prev.filter((p) => (p._id || p.id) !== deletedPostId));
        setLikedPosts((prev) => prev.filter((p) => (p._id || p.id) !== deletedPostId));
    };

    const handleGoFollowers = () => {
        setFollowModalTab('followers');
        setShowFollowModal(true);
    };

    const handleGoFollowing = () => {
        setFollowModalTab('following');
        setShowFollowModal(true);
    };

    /* ── Render States ── */
    if (loading) return <LoadingProfile />;

    if (error || !user) {
        return (
            <div className="flex flex-col items-center justify-center py-24 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-red-50 text-red-500 dark:bg-red-500/10">
                    <X className="h-8 w-8" />
                </div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                    Không tìm thấy người dùng
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                    {error || 'Người dùng này không tồn tại hoặc đã bị xóa.'}
                </p>
                <button
                    type="button"
                    onClick={() => navigate('/trang-chu')}
                    className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                    Quay về Trang chủ
                </button>
            </div>
        );
    }

    const canViewContent =
        isOwnProfile ||
        !user.isPrivate ||
        relation?.canViewPosts ||
        relationStatus === 'following' ||
        relationStatus === 'mutual';

    const joinedDate = user.createdAt
        ? new Date(user.createdAt).toLocaleDateString('vi-VN', {
            month: 'long',
            year: 'numeric',
        })
        : null;

    /* ────────────────────────────── JSX ────────────────────────────── */
    return (
        <>
        <div className="py-2 sm:py-6">
            <div className="mx-auto w-full max-w-4xl xl:max-w-5xl space-y-4">
                {/* Back Button Header (Threads style for other profiles) */}
                {!isOwnProfile && (
                    <div className="flex items-center gap-3 px-1 pb-1">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-700 transition hover:bg-gray-200/70 dark:text-gray-200 dark:hover:bg-white/10"
                            aria-label="Quay lại"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </button>
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                            @{user.username || user.fullName}
                        </h2>
                    </div>
                )}

                {/* ─── Profile Header Card (Threads style: Avatar LEFT, Info RIGHT) ─── */}
                <div className="relative bg-white p-4 sm:p-6 dark:bg-[#18181b]">
                    {/* Settings Button - own profile only */}
                    {isOwnProfile && (
                        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10" ref={settingsRef}>
                            <button
                                type="button"
                                onClick={() => setShowSettingsMenu((v) => !v)}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 active:scale-90 dark:hover:bg-white/10 dark:hover:text-gray-200"
                                aria-label="Cài đặt"
                                title="Cài đặt"
                            >
                                <Settings className="h-5 w-5" />
                            </button>

                            {showSettingsMenu && (
                                <>
                                    {/* Overlay to close */}
                                    <div
                                        className="fixed inset-0 z-20"
                                        onClick={() => setShowSettingsMenu(false)}
                                    />
                                    {/* Dropdown */}
                                    <div className="absolute right-0 top-11 z-30 w-52 origin-top-right animate-in fade-in slide-in-from-top-1 rounded-xl border border-gray-200/80 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#232326]">
                                        {/* Theme Toggle Button */}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const newTheme = theme === 'dark' ? null : 'dark';
                                                dispatch(TOGGLE_THEME(newTheme));
                                            }}
                                            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
                                        >
                                            <div className="flex items-center gap-2.5">
                                                {theme === 'dark' ? (
                                                    <Sun className="h-4.5 w-4.5 text-amber-500" />
                                                ) : (
                                                    <Moon className="h-4.5 w-4.5 text-indigo-500" />
                                                )}
                                                <span>{theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}</span>
                                            </div>
                                            <div
                                                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                                                    theme === 'dark' ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'
                                                }`}
                                            >
                                                <span
                                                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                                        theme === 'dark' ? 'translate-x-4' : 'translate-x-0'
                                                    }`}
                                                />
                                            </div>
                                        </button>

                                        {/* Change Password Button */}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowSettingsMenu(false);
                                                setShowChangePasswordModal(true);
                                            }}
                                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10"
                                        >
                                            <KeyRound className="h-4.5 w-4.5 text-indigo-500" />
                                            <span>Đổi mật khẩu</span>
                                        </button>

                                        <div className="my-1 border-t border-gray-100 dark:border-white/10" />

                                        {/* Logout Button */}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (window.confirm('Bạn có chắc muốn đăng xuất?')) {
                                                    dispatch(LOGOUT());
                                                    navigate('/dang-nhap');
                                                }
                                                setShowSettingsMenu(false);
                                            }}
                                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-500 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                                        >
                                            <LogOut className="h-4.5 w-4.5" />
                                            Đăng xuất
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {/* Header Row: Avatar on LEFT, Info on RIGHT (TikTok / Threads style) */}
                    <div className="flex items-start gap-4 sm:gap-6">
                        {/* Avatar on LEFT with Active 24h Story Ring */}
                        <div
                            onClick={() => {
                                if (activeStories.length > 0) {
                                    setShowActiveStoriesModal(true);
                                }
                            }}
                            className={`relative shrink-0 transition-all duration-300 ${activeStories.length > 0
                                ? 'p-[3px] rounded-full bg-gradient-to-tr from-pink-500 via-purple-500 to-amber-400 cursor-pointer hover:scale-105 shadow-md shadow-pink-500/20'
                                : ''
                                }`}
                            title={activeStories.length > 0 ? `Xem tin mới 24h của ${user.fullName}` : ''}
                        >
                            <img
                                src={
                                    user.avatar ||
                                    'https://res.cloudinary.com/dn2u3dcrh/image/upload/v1778744158/users/user_somhbs.png'
                                }
                                alt={user.fullName}
                                className="h-20 w-20 rounded-full border-2 border-white object-cover shadow-sm dark:border-[#18181b] sm:h-28 sm:w-28"
                            />
                            {user.isVerified && (
                                <CheckCircle2 className="absolute bottom-1 right-1 h-6 w-6 text-blue-500 fill-white dark:fill-[#18181b]" />
                            )}
                        </div>

                        {/* Info on RIGHT */}
                        <div className="min-w-0 flex-1 pt-0.5">
                            {/* Hàng 1: Tên hiển thị & Username */}
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                <h1 className="text-xl font-extrabold leading-tight text-gray-900 dark:text-white sm:text-2xl">
                                    {user.fullName}
                                </h1>
                                <span className="font-semibold text-gray-400 dark:text-gray-500 select-none">|</span>
                                <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                                    @{user.username || 'username'}
                                </span>
                            </div>

                            {/* Hàng 2: Đang theo dõi & Người theo dõi (đưa lên ngay dưới tên) */}
                            <div className="mt-2.5 flex items-center gap-5 text-sm sm:text-[15px]">
                                <button
                                    type="button"
                                    onClick={handleGoFollowing}
                                    className="group flex items-center gap-1.5 transition hover:opacity-80"
                                >
                                    <span className="font-extrabold text-gray-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                                        {stats?.followingCount ?? user.followingCount ?? 0}
                                    </span>
                                    <span className="font-medium text-gray-500 dark:text-gray-400">
                                        đang theo dõi
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleGoFollowers}
                                    className="group flex items-center gap-1.5 transition hover:opacity-80"
                                >
                                    <span className="font-extrabold text-gray-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                                        {stats?.followersCount ?? user.followersCount ?? 0}
                                    </span>
                                    <span className="font-medium text-gray-500 dark:text-gray-400">
                                        người theo dõi
                                    </span>
                                </button>
                            </div>

                            {/* Hàng 3: Các nút hành động (Chỉnh sửa hồ sơ, Kho lưu trữ) */}
                            <div className="mt-3.5 flex flex-wrap items-center gap-2 sm:gap-2.5">
                                {isOwnProfile ? (
                                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                                        <button
                                            type="button"
                                            onClick={handleOpenEdit}
                                            className="inline-flex h-9 sm:h-10 px-4 sm:px-5 items-center justify-center gap-2 rounded-xl border border-gray-200/90 bg-gray-50 text-xs sm:text-sm font-bold text-gray-900 transition hover:bg-gray-100 active:scale-95 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                                        >
                                            <Edit3 className="h-4 w-4" />
                                            Chỉnh sửa hồ sơ
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setShowArchiveModal(true)}
                                            className="inline-flex h-9 sm:h-10 px-3.5 sm:px-4 items-center justify-center gap-2 rounded-xl border border-gray-200/90 bg-gray-50 text-xs sm:text-sm font-bold text-gray-900 transition hover:bg-gray-100 active:scale-95 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                                            title="Kho lưu trữ Story"
                                        >
                                            <Archive className="h-4 w-4 text-indigo-500" />
                                            <span>Kho lưu trữ</span>
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                                        {relationStatus === 'pending_received' ? (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled={friendLoading}
                                                    onClick={handleFollowClick}
                                                    className="inline-flex h-9 sm:h-10 px-4 sm:px-5 items-center justify-center gap-2 rounded-xl bg-blue-600 text-xs sm:text-sm font-bold text-white transition hover:bg-blue-700 active:scale-95 disabled:opacity-60"
                                                >
                                                    <Check className="h-4 w-4" />
                                                    Chấp nhận
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={friendLoading}
                                                    onClick={handleRefuseRequest}
                                                    className="inline-flex h-9 sm:h-10 px-4 sm:px-5 items-center justify-center gap-2 rounded-xl border border-gray-200 text-xs sm:text-sm font-bold text-gray-700 transition hover:bg-red-50 hover:text-red-600 active:scale-95 dark:border-white/15 dark:text-gray-200"
                                                >
                                                    <X className="h-4 w-4" />
                                                    Từ chối
                                                </button>
                                            </>
                                        ) : relationStatus === 'pending_sent' ? (
                                            <button
                                                type="button"
                                                disabled={friendLoading}
                                                onClick={handleFollowClick}
                                                className="inline-flex h-9 sm:h-10 px-4 sm:px-5 items-center justify-center gap-2 rounded-xl border border-gray-200 text-xs sm:text-sm font-bold text-gray-700 transition hover:bg-gray-50 active:scale-95 dark:border-white/15 dark:text-gray-300"
                                            >
                                                <Clock className="h-4 w-4" />
                                                Đã gửi yêu cầu
                                            </button>
                                        ) : relationStatus === 'following' ||
                                            relationStatus === 'mutual' ||
                                            relationStatus === 'friend' ? (
                                            <button
                                                type="button"
                                                disabled={friendLoading}
                                                onClick={handleFollowClick}
                                                className="inline-flex h-9 sm:h-10 px-4 sm:px-5 items-center justify-center gap-2 rounded-xl border border-gray-200 text-xs sm:text-sm font-bold text-gray-700 transition hover:bg-red-50 hover:text-red-600 active:scale-95 dark:border-white/15 dark:text-gray-200"
                                            >
                                                <UserCheck className="h-4 w-4" />
                                                Đang theo dõi
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                disabled={friendLoading}
                                                onClick={handleFollowClick}
                                                className="inline-flex h-9 sm:h-10 px-4 sm:px-5 items-center justify-center gap-2 rounded-xl bg-blue-600 text-xs sm:text-sm font-bold text-white transition hover:bg-blue-700 active:scale-95 disabled:opacity-60"
                                            >
                                                <UserPlus className="h-4 w-4" />
                                                Theo dõi
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={handleMessageUser}
                                            className="inline-flex h-9 sm:h-10 px-4 sm:px-5 items-center justify-center gap-2 rounded-xl border border-gray-200/90 bg-gray-50 text-xs sm:text-sm font-bold text-gray-900 transition hover:bg-gray-100 active:scale-95 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                                        >
                                            <MessageSquare className="h-4 w-4" />
                                            Nhắn tin
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Bio / Tiểu sử (nếu có) */}
                            {user.bio && (
                                <p className="mt-3 text-sm text-gray-800 dark:text-gray-200 whitespace-pre-line font-medium leading-relaxed max-w-2xl">
                                    {user.bio}
                                </p>
                            )}

                            {/* Hàng 4: Ngày tham gia & Riêng tư */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400 dark:text-gray-500">
                                {user.isPrivate && (
                                    <span className="inline-flex items-center gap-1 font-medium text-amber-500">
                                        <Lock className="h-3 w-3" />
                                        Riêng tư
                                    </span>
                                )}
                                {joinedDate && (
                                    <span className="inline-flex items-center gap-1">
                                        <Calendar className="h-3 w-3" />
                                        Tham gia {joinedDate}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ─── Story Highlights Horizontal Bar ─── */}
                    {(highlights.length > 0 || isOwnProfile) && (
                        <div className="mt-3 border-t border-gray-100  dark:border-white/10">
                            <div className="flex items-center gap-4 overflow-x-auto pb-2 pt-2.5 px-2 scrollbar-none">
                                {/* Create New Highlight button (for own profile) */}
                                {isOwnProfile && (
                                    <button
                                        type="button"
                                        onClick={() => setShowArchiveModal(true)}
                                        className="group flex flex-col items-center gap-1.5 shrink-0 py-0.5"
                                    >
                                        <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-gray-300 bg-gray-50 transition group-hover:border-indigo-500 group-hover:bg-indigo-50/50 dark:border-white/20 dark:bg-white/5 dark:group-hover:border-indigo-400">
                                            <Plus className="h-6 w-6 text-gray-500 group-hover:text-indigo-600 dark:text-gray-400 dark:group-hover:text-indigo-400" />
                                        </div>
                                        <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                                            Mới
                                        </span>
                                    </button>
                                )}

                                {/* List of Highlights */}
                                {highlights.map((item) => {
                                    const isEmpty = !item.stories || item.stories.length === 0;
                                    return (
                                    <div key={item._id} className="group relative flex flex-col items-center gap-1.5 shrink-0 py-0.5 overflow-visible">
                                        {isOwnProfile && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setConfirmDeleteHighlight(item);
                                                }}
                                                title={`Xóa tin nổi bật "${item.title}"`}
                                                className={`absolute -top-0.5 -right-0.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white shadow-md ring-2 ring-white dark:ring-[#18181b] transition hover:bg-rose-600 ${
                                                    isEmpty ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                                }`}
                                            >
                                                <X className="h-3 w-3 stroke-[2.5]" />
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (isEmpty) {
                                                    if (isOwnProfile) {
                                                        setConfirmDeleteHighlight(item);
                                                    } else {
                                                        toast.info(`Tin nổi bật "${item.title}" hiện không có story nào.`, { autoClose: 4000 });
                                                    }
                                                    return;
                                                }
                                                setActiveHighlight(item);
                                            }}
                                            className={`flex flex-col items-center gap-1.5 ${isEmpty ? 'opacity-60' : ''}`}
                                        >
                                            <div className={`relative p-[3px] rounded-full transition-transform duration-200 group-hover:scale-105 shrink-0 ${isEmpty ? 'bg-gray-400' : 'bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600'}`}>
                                                <img
                                                    src={
                                                        item.coverImage ||
                                                        item.stories?.[0]?.mediaUrl ||
                                                        item.stories?.[0]?.media?.url ||
                                                        'https://res.cloudinary.com/dn2u3dcrh/image/upload/v1778744158/users/user_somhbs.png'
                                                    }
                                                    alt={item.title}
                                                    className="h-16 w-16 rounded-full border-2 border-white object-cover dark:border-[#18181b] shrink-0"
                                                />
                                                {isEmpty && (
                                                    <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
                                                        <span className="text-white text-lg">⚠️</span>
                                                    </div>
                                                )}
                                            </div>
                                            <span className="max-w-[70px] truncate text-[11px] font-semibold text-gray-800 dark:text-gray-200">
                                                {item.title}
                                            </span>
                                        </button>
                                    </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}



                    {/* Navigation Tabs Bar */}
                    <div className="flex items-center overflow-x-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-t border-gray-200/80 dark:border-white/10">
                        <button
                            type="button"
                            onClick={() => setActiveTab('posts')}
                            className={`flex shrink-0 sm:flex-1 items-center justify-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition ${activeTab === 'posts'
                                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                                : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                                }`}
                        >
                            <FileText className="h-4 w-4" />
                            Bài viết
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('videos')}
                            className={`flex shrink-0 sm:flex-1 items-center justify-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition ${activeTab === 'videos'
                                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                                : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                                }`}
                        >
                            <Video className="h-4 w-4" />
                            Video
                        </button>

                        {isOwnProfile && (
                            <button
                                type="button"
                                onClick={() => setActiveTab('saved')}
                                className={`flex shrink-0 sm:flex-1 items-center justify-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition ${activeTab === 'saved'
                                    ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                                    : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                                    }`}
                            >
                                <Bookmark className="h-4 w-4" />
                                Đã lưu
                            </button>
                        )}
                        {isOwnProfile && (
                            <button
                                type="button"
                                onClick={() => setActiveTab('liked')}
                                className={`flex shrink-0 sm:flex-1 items-center justify-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition ${activeTab === 'liked'
                                    ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                                    : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                                    }`}
                            >
                                <Heart className="h-4 w-4" />
                                Đã thích
                            </button>
                        )}

                        {isOwnProfile && moderationCount > 0 && (
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveTab('moderation');
                                    loadModerationPosts({ reset: true });
                                }}
                                className={`relative flex shrink-0 sm:flex-1 items-center justify-center gap-1.5 px-3 sm:px-4 border-b-2 py-3 sm:py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition ${activeTab === 'moderation'
                                    ? 'border-amber-500 text-amber-600 dark:border-amber-400 dark:text-amber-400'
                                    : 'border-transparent text-amber-600/80 hover:text-amber-600 dark:text-amber-400/80 dark:hover:text-amber-400'
                                    }`}
                                title="Bài viết vi phạm & chờ kiểm duyệt"
                            >
                                <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0" />
                                <span className="text-xs font-bold">Vi phạm</span>
                                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white">
                                    {moderationCount > 99 ? '99+' : moderationCount}
                                </span>
                            </button>
                        )}
                    </div>
                </div>

                {/* ─── Tab Content Section with InfiniteScroll ─── */}
                {!canViewContent ? (
                    <div className="rounded-[28px] border border-gray-200/80 bg-white p-12 text-center shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-50 text-amber-500 dark:bg-amber-500/10">
                            <Lock className="h-8 w-8" />
                        </div>
                        <h3 className="text-base font-bold text-gray-900 dark:text-white">
                            Tài khoản này là riêng tư
                        </h3>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            Theo dõi tài khoản này để xem bài viết của họ.
                        </p>
                    </div>
                ) : activeTab === 'posts' ? (
                    postLoading && posts.length === 0 ? (
                        <div className="rounded-[28px] border border-gray-200/80 bg-white p-12 text-center text-sm font-medium text-gray-400 dark:border-white/10 dark:bg-[#18181b]">
                            Đang tải bài viết...
                        </div>
                    ) : posts.length === 0 ? (
                        <EmptyState
                            icon={<Grid3x3 className="h-7 w-7" />}
                            title="Chưa có bài viết nào"
                            description={
                                isOwnProfile
                                    ? 'Hãy chia sẻ suy nghĩ hoặc bài học đầu tiên của bạn!'
                                    : 'Người dùng này chưa đăng bài viết nào.'
                            }
                        />
                    ) : (
                        <InfiniteScroll
                            dataLength={posts.length}
                            next={() => loadUserPosts({ reset: false })}
                            hasMore={hasMorePosts}
                            loader={
                                <div className="py-4 text-center text-xs font-semibold text-gray-400">
                                    Đang tải thêm bài viết...
                                </div>
                            }
                            scrollableTarget="profile-scroll-container"
                        >
                            <div className="space-y-4">
                                {posts.map((postItem) => (
                                    <Post
                                        key={postItem._id || postItem.id}
                                        post={postItem}
                                        currentUser={currentUser}
                                        onDelete={handleDeletePost}
                                        onPinChange={() => loadUserPosts({ reset: true })}
                                    />
                                ))}
                            </div>
                        </InfiniteScroll>
                    )
                ) : activeTab === 'videos' ? (
                    videoPosts.length === 0 ? (
                        <EmptyState
                            icon={<Film className="h-7 w-7" />}
                            title="Chưa có video nào"
                            description="Tất cả các bài viết chứa nội dung video sẽ xuất hiện tại tab này."
                        />
                    ) : (
                        <div className="space-y-4">
                            {videoPosts.map((postItem) => (
                                <Post
                                    key={postItem._id || postItem.id}
                                    post={postItem}
                                    currentUser={currentUser}
                                    onDelete={handleDeletePost}
                                />
                            ))}
                        </div>
                    )
                ) : activeTab === 'saved' ? (
                    /* Saved Tab */
                    <div className="space-y-4">
                        {/* Header: Tiêu đề + Nút thêm bộ sưu tập */}
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-gray-900 dark:text-white">Bộ sưu tập</h3>
                            <button
                                onClick={() => setShowCreateCollection(true)}
                                className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-900/50 transition"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Thêm bộ sưu tập
                            </button>
                        </div>

                        {/* Modal tạo bộ sưu tập mới */}
                        {showCreateCollection && (
                            <div className="rounded-2xl border border-gray-200/80 bg-white p-4 dark:border-white/10 dark:bg-[#18181b]">
                                <p className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">Tên bộ sưu tập</p>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={newCollectionName}
                                        onChange={(e) => setNewCollectionName(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && handleCreateCollection()}
                                        placeholder="Ví dụ: Du lịch, Công thức..."
                                        className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400 dark:border-white/10 dark:bg-[#232323] dark:text-white"
                                        autoFocus
                                    />
                                    <button
                                        onClick={handleCreateCollection}
                                        disabled={creatingCollection || !newCollectionName.trim()}
                                        className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
                                    >
                                        {creatingCollection ? 'Đang tạo...' : 'Tạo'}
                                    </button>
                                    <button
                                        onClick={() => { setShowCreateCollection(false); setNewCollectionName(''); }}
                                        className="rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-500 hover:bg-gray-50 dark:border-white/10 dark:hover:bg-white/5 transition"
                                    >
                                        Hủy
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Xem tất cả bài viết đã lưu */}
                        {activeCollection === 'all' ? (
                            <div className="space-y-4">
                                <button
                                    onClick={() => setActiveCollection(null)}
                                    className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Quay lại bộ sưu tập
                                </button>
                                <h4 className="text-sm font-bold text-gray-900 dark:text-white">Tất cả bài viết đã lưu</h4>
                                {savedLoading && savedPosts.length === 0 ? (
                                    <div className="p-10 text-center text-sm text-gray-400">Đang tải...</div>
                                ) : savedPosts.length === 0 ? (
                                    <EmptyState
                                        icon={<Bookmark className="h-7 w-7" />}
                                        title="Chưa lưu bài viết nào"
                                        description="Những bài viết bạn lưu lại sẽ hiển thị ở đây."
                                    />
                                ) : (
                                    <InfiniteScroll
                                        dataLength={savedPosts.length}
                                        next={() => loadSavedPosts({ reset: false })}
                                        hasMore={hasMoreSaved}
                                        loader={<div className="py-4 text-center text-xs font-semibold text-gray-400">Đang tải thêm...</div>}
                                        scrollableTarget="profile-scroll-container"
                                    >
                                        <div className="space-y-4">
                                            {savedPosts.map((postItem) => (
                                                <Post
                                                    key={postItem._id || postItem.id}
                                                    post={postItem}
                                                    currentUser={currentUser}
                                                    onDelete={handleDeletePost}
                                                />
                                            ))}
                                        </div>
                                    </InfiniteScroll>
                                )}
                            </div>

                        ) : activeCollection ? (
                            /* Xem bộ sưu tập cụ thể */
                            <div className="space-y-4">
                                <button
                                    onClick={() => { setActiveCollection(null); setCollectionPosts([]); }}
                                    className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Quay lại bộ sưu tập
                                </button>
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                                        {collections.find((c) => c._id === activeCollection)?.name}
                                    </h4>
                                    <button
                                        onClick={() => setShowAddToCollectionModal(true)}
                                        className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 transition"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Thêm bài viết
                                    </button>
                                </div>

                                {/* Modal chọn bài từ All posts */}
                                {showAddToCollectionModal && (
                                    <div className="rounded-2xl border border-gray-200/80 bg-white p-4 dark:border-white/10 dark:bg-[#18181b]">
                                        <div className="mb-3 flex items-center justify-between">
                                            <p className="text-sm font-bold text-gray-900 dark:text-white">Chọn bài từ Tất cả bài viết đã lưu</p>
                                            <button onClick={() => setShowAddToCollectionModal(false)} className="text-gray-400 hover:text-gray-600">
                                                <X className="h-4 w-4" />
                                            </button>
                                        </div>
                                        {savedPosts.length === 0 ? (
                                            <p className="text-center text-xs text-gray-400 py-4">Chưa có bài viết nào được lưu</p>
                                        ) : (
                                            <div className="max-h-72 overflow-y-auto space-y-2">
                                                {savedPosts
                                                    .filter((p) => !collectionPosts.find((cp) => cp._id === p._id))
                                                    .map((postItem) => {
                                                        const firstImage = postItem.media?.find(m => m.type === 'image')?.url || postItem.media?.[0]?.url;
                                                        return (
                                                            <div
                                                                key={postItem._id}
                                                                className="flex items-center justify-between rounded-xl border border-gray-100 p-3 dark:border-white/5"
                                                            >
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    {/* Ảnh bài viết hoặc avatar tác giả */}
                                                                    {firstImage ? (
                                                                        <img
                                                                            src={firstImage}
                                                                            alt=""
                                                                            className="h-10 w-10 rounded-lg object-cover flex-shrink-0"
                                                                        />
                                                                    ) : (
                                                                        <div className="h-10 w-10 rounded-lg bg-gray-100 dark:bg-gray-800 flex-shrink-0 flex items-center justify-center">
                                                                            <Bookmark className="h-4 w-4 text-gray-400" />
                                                                        </div>
                                                                    )}
                                                                    <p className="text-xs text-gray-700 dark:text-gray-300 truncate max-w-[180px]">
                                                                        {postItem.caption || '[Bài viết không có nội dung]'}
                                                                    </p>
                                                                </div>
                                                                <button
                                                                    onClick={() => handleAddPostToCollection(postItem._id)}
                                                                    className="ml-2 flex-shrink-0 rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 transition"
                                                                >
                                                                    Thêm
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                {savedPosts.filter((p) => !collectionPosts.find((cp) => cp._id === p._id)).length === 0 && (
                                                    <p className="text-center text-xs text-gray-400 py-4">Tất cả bài viết đã lưu đều đã có trong bộ sưu tập này</p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {collectionLoading ? (
                                    <div className="rounded-2xl border border-gray-200/80 bg-white p-10 text-center text-sm text-gray-400 dark:border-white/10 dark:bg-[#18181b]">
                                        Đang tải...
                                    </div>
                                ) : collectionPosts.length === 0 ? (
                                    <EmptyState
                                        icon={<Bookmark className="h-7 w-7" />}
                                        title="Bộ sưu tập chưa có bài viết"
                                        description='Nhấn "Thêm bài viết" để thêm bài từ danh sách đã lưu.'
                                    />
                                ) : (
                                    <div className="space-y-4">
                                        {collectionPosts.map((postItem) => (
                                            <Post
                                                key={postItem._id || postItem.id}
                                                post={postItem}
                                                currentUser={currentUser}
                                                onDelete={handleDeletePost}
                                                hideSaveButton={true}
                                                onRemoveFromCollection={handleRemoveFromCollection}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                        ) : (
                            /* Màn hình chính: Danh sách bộ sưu tập */
                            <div className="space-y-3">
                                {/* Card: Tất cả bài viết */}
                                <div
                                    onClick={() => setActiveCollection('all')}
                                    className="flex cursor-pointer items-center justify-between rounded-2xl border border-gray-200/80 bg-white p-4 hover:bg-gray-50 dark:border-white/10 dark:bg-[#18181b] dark:hover:bg-white/5 transition"
                                >
                                    <div className="flex items-center gap-3">
                                        {(() => {
                                            const thumb = savedPosts.find(p => p.media?.length > 0)?.media?.find(m => m.type === 'image')?.url
                                                || savedPosts.find(p => p.media?.length > 0)?.media?.[0]?.url;
                                            return thumb ? (
                                                <img src={thumb} alt="" className="h-12 w-12 rounded-xl object-cover flex-shrink-0" />
                                            ) : (
                                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-900/30">
                                                    <Bookmark className="h-5 w-5 text-blue-500" />
                                                </div>
                                            );
                                        })()}
                                        <div>
                                            <p className="text-sm font-bold text-gray-900 dark:text-white">Tất cả bài viết</p>
                                            <p className="text-xs text-gray-500">{totalSavedCount} bài viết đã lưu</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Các bộ sưu tập người dùng tạo */}
                                {collections.length === 0 ? (
                                    <p className="text-center text-xs text-gray-400 py-4">Chưa có bộ sưu tập nào. Nhấn "Thêm bộ sưu tập" để tạo mới.</p>
                                ) : (
                                    collections.map((col) => {
                                        // Tìm ảnh thumbnail từ collectionPosts hoặc từ savedPosts nếu đang load
                                        const colThumb = col.previewImages?.[0] || null;
                                        return (
                                            <div
                                                key={col._id}
                                                className="flex cursor-pointer items-center justify-between rounded-2xl border border-gray-200/80 bg-white p-4 hover:bg-gray-50 dark:border-white/10 dark:bg-[#18181b] dark:hover:bg-white/5 transition"
                                                onClick={() => {
                                                    if (editingCollectionId === col._id || collectionMenuOpenId === col._id) return;
                                                    setActiveCollection(col._id);
                                                    loadCollectionPosts(col._id);
                                                }}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    {colThumb ? (
                                                        <img src={colThumb} alt="" className="h-12 w-12 rounded-xl object-cover flex-shrink-0" />
                                                    ) : (
                                                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-900/30 flex-shrink-0">
                                                            <Grid3x3 className="h-5 w-5 text-purple-500" />
                                                        </div>
                                                    )}
                                                    {/* Inline edit tên */}
                                                    {editingCollectionId === col._id ? (
                                                        <div className="flex items-center gap-2 flex-1" onClick={e => e.stopPropagation()}>
                                                            <input
                                                                type="text"
                                                                value={editingCollectionName}
                                                                onChange={e => setEditingCollectionName(e.target.value)}
                                                                onKeyDown={e => { if (e.key === 'Enter') handleRenameCollection(col._id); if (e.key === 'Escape') { setEditingCollectionId(null); } }}
                                                                className="flex-1 rounded-xl border border-blue-400 px-3 py-1.5 text-sm outline-none dark:bg-[#232323] dark:text-white"
                                                                autoFocus
                                                            />
                                                            <button onClick={() => handleRenameCollection(col._id)} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition">Lưu</button>
                                                            <button onClick={() => setEditingCollectionId(null)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-50 dark:border-white/10 transition">Hủy</button>
                                                        </div>
                                                    ) : (
                                                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{col.name}</p>
                                                    )}
                                                </div>

                                                {/* Nút ... dropdown */}
                                                {editingCollectionId !== col._id && (
                                                    <div className="relative flex-shrink-0 ml-2" onClick={e => e.stopPropagation()}>
                                                        <button
                                                            onClick={() => setCollectionMenuOpenId(collectionMenuOpenId === col._id ? null : col._id)}
                                                            className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10 transition"
                                                        >
                                                            <MoreHorizontal className="h-4 w-4" />
                                                        </button>
                                                        {collectionMenuOpenId === col._id && (
                                                            <div className="absolute right-0 top-8 z-50 w-44 rounded-xl border border-gray-100 bg-white shadow-lg dark:border-white/10 dark:bg-[#232323]">
                                                                <button
                                                                    onClick={() => { setEditingCollectionId(col._id); setEditingCollectionName(col.name); setCollectionMenuOpenId(null); }}
                                                                    className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-white/5 transition"
                                                                >
                                                                    <Edit3 className="h-4 w-4" />
                                                                    Đổi tên
                                                                </button>
                                                                <button
                                                                    onClick={() => { setConfirmDeleteCollectionId(col._id); setCollectionMenuOpenId(null); }}
                                                                    className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition"
                                                                >
                                                                    <X className="h-4 w-4" />
                                                                    Xóa bộ sưu tập
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                ) : activeTab === 'liked' ? (
                    /* Liked Tab */
                    likedLoading && likedPosts.length === 0 ? (
                        <div className="rounded-[28px] border border-gray-200/80 bg-white p-12 text-center text-sm font-medium text-gray-400 dark:border-white/10 dark:bg-[#18181b]">
                            Đang tải bài viết đã thích...
                        </div>
                    ) : likedPosts.length === 0 ? (
                        <EmptyState
                            icon={<Heart className="h-7 w-7" />}
                            title="Chưa thích bài viết nào"
                            description="Những bài viết bạn đã thích sẽ hiển thị ở đây."
                        />
                    ) : (
                        <InfiniteScroll
                            dataLength={likedPosts.length}
                            next={() => loadLikedPosts({ reset: false })}
                            hasMore={hasMoreLiked}
                            loader={
                                <div className="py-4 text-center text-xs font-semibold text-gray-400">
                                    Đang tải thêm...
                                </div>
                            }
                            scrollableTarget="profile-scroll-container"
                        >
                            <div className="space-y-4">
                                {likedPosts.map((postItem) => (
                                    <Post
                                        key={postItem._id || postItem.id}
                                        post={postItem}
                                        currentUser={currentUser}
                                        onDelete={handleDeletePost}
                                    />
                                ))}
                            </div>
                        </InfiniteScroll>
                    )
                ) : activeTab === 'moderation' ? (
                    <>
                        {/* Status Guide / Notice Card */}
                        <div className="rounded-[28px] border border-amber-200/80 bg-gradient-to-r from-amber-50 via-white to-yellow-50 p-5 shadow-sm dark:border-amber-500/20 dark:from-amber-950/30 dark:via-[#18181b] dark:to-yellow-950/20">
                            <div className="flex items-start gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
                                    <ShieldAlert className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                                        Bài viết chờ kiểm duyệt & vi phạm
                                    </h4>
                                    <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                                        Bài viết đánh dấu <span className="font-semibold text-amber-600 dark:text-amber-400">vàng</span> đang được hệ thống kiểm tra, bài viết đánh dấu <span className="font-semibold text-red-600 dark:text-red-400">đỏ</span> đã bị ẩn do vi phạm tiêu chuẩn cộng đồng.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {moderationLoading && moderationPosts.length === 0 ? (
                            <div className="rounded-[28px] border border-gray-200/80 bg-white p-12 text-center text-sm font-medium text-gray-400 dark:border-white/10 dark:bg-[#18181b]">
                                Đang tải bài viết kiểm duyệt...
                            </div>
                        ) : moderationPosts.length === 0 ? (
                            <div className="rounded-[28px] border border-gray-200/80 bg-white p-12 text-center shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
                                    <ShieldCheck className="h-7 w-7" />
                                </div>
                                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                                    Tất cả bài viết đều an toàn!
                                </h3>
                                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                    Không có bài viết nào đang chờ kiểm duyệt hoặc vi phạm.
                                </p>
                            </div>
                        ) : (
                            <InfiniteScroll
                                dataLength={moderationPosts.length}
                                next={() => loadModerationPosts({ reset: false })}
                                hasMore={hasMoreModeration}
                                loader={
                                    <div className="py-4 text-center text-xs font-semibold text-gray-400">
                                        Đang tải thêm...
                                    </div>
                                }
                                scrollableTarget="profile-scroll-container"
                            >
                                <div className="space-y-4">
                                    {moderationPosts.map((postItem) => (
                                        <Post
                                            key={postItem._id || postItem.id}
                                            post={postItem}
                                            currentUser={currentUser}
                                            onDelete={(deletedId) => {
                                                handleDeletePost(deletedId);
                                                setModerationPosts((prev) => prev.filter((p) => (p._id || p.id) !== deletedId));
                                                setModerationCount((prev) => Math.max(0, prev - 1));
                                            }}
                                        />
                                    ))}
                                </div>
                            </InfiniteScroll>
                        )}
                    </>
                ) : null}
            </div>

            {/* Edit Profile Modal */}
            <EditProfileModal
                isOpen={isEditOpen}
                onClose={() => setIsEditOpen(false)}
                formData={formData}
                onChange={(field, val) => setFormData((prev) => ({ ...prev, [field]: val }))}
                onSave={handleSaveProfile}
                saving={saving}
            />

            {/* Change Password Modal */}
            <ChangePasswordModal
                isOpen={showChangePasswordModal}
                onClose={() => setShowChangePasswordModal(false)}
            />

            {/* Unfollow Confirmation Modal */}
            <UnfollowConfirmModal
                open={showUnfollowModal}
                user={user}
                onClose={() => setShowUnfollowModal(false)}
                onConfirm={executeFollowAction}
                loading={friendLoading}
            />

            {/* Story Archive Modal */}
            <StoryArchiveModal
                isOpen={showArchiveModal}
                onClose={() => setShowArchiveModal(false)}
                onCreateHighlight={handleCreateHighlightFromArchive}
                currentUser={currentUser}
            />

            {/* Create Highlight Modal */}
            <CreateHighlightModal
                isOpen={showCreateHighlightModal}
                onClose={() => setShowCreateHighlightModal(false)}
                selectedStoryIds={selectedArchiveStories}
                onCreated={handleHighlightCreated}
            />

            {/* Story Highlight Viewer Modal */}
            <StoryViewerModal
                isOpen={!!activeHighlight}
                onClose={() => setActiveHighlight(null)}
                mode="highlight"
                highlight={activeHighlight}
                currentUser={currentUser}
                onHighlightDeleted={handleHighlightDeleted}
            />

            {/* Active 24h Story Viewer Modal */}
            <StoryViewerModal
                isOpen={showActiveStoriesModal}
                onClose={() => setShowActiveStoriesModal(false)}
                mode="active"
                stories={activeStories}
                currentUser={currentUser}
                onDeleteSuccess={(deletedId) => {
                    setActiveStories((prev) => prev.filter((s) => s._id !== deletedId));
                    if (typeof loadActiveStories === 'function') loadActiveStories();
                }}
            />

            {/* Followers / Following List Modal */}
            <FollowListModal
                open={showFollowModal}
                onClose={() => setShowFollowModal(false)}
                userId={user?._id}
                username={user?.username}
                fullName={user?.fullName}
                initialTab={followModalTab}
                currentUser={currentUser}
                onFollowChange={() => {
                    loadProfile();
                }}
            />
        </div>

        {/* Confirm xóa tin nổi bật */}
        {confirmDeleteHighlight && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => !deletingHighlight && setConfirmDeleteHighlight(null)}>
                <div className="w-full max-w-sm rounded-3xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#18181b]" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-3 mb-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-900/20">
                            <Trash2 className="h-5 w-5 text-red-500" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Xóa tin nổi bật</h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                Bạn có chắc chắn muốn xóa tin nổi bật <strong>"{confirmDeleteHighlight.title}"</strong>? Các story gốc trong kho lưu trữ sẽ không bị xóa.
                            </p>
                        </div>
                    </div>
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            disabled={deletingHighlight}
                            onClick={() => setConfirmDeleteHighlight(null)}
                            className="rounded-2xl px-4 py-2 text-xs font-bold bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/15 transition disabled:opacity-50"
                        >
                            Hủy
                        </button>
                        <button
                            type="button"
                            disabled={deletingHighlight}
                            onClick={handleConfirmDeleteHighlight}
                            className="rounded-2xl px-4 py-2 text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition disabled:opacity-50"
                        >
                            {deletingHighlight ? 'Đang xóa...' : 'Xóa'}
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Confirm xóa bộ sưu tập */}
        {confirmDeleteCollectionId && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setConfirmDeleteCollectionId(null)}>
                <div className="w-full max-w-sm rounded-3xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#18181b]" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-3 mb-4">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-900/20">
                            <X className="h-5 w-5 text-red-500" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Xóa bộ sưu tập</h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                Bài viết trong bộ sưu tập sẽ không bị xóa, chỉ bộ sưu tập bị xóa.
                            </p>
                        </div>
                    </div>
                    <div className="flex justify-end gap-2">
                        <button
                            onClick={() => setConfirmDeleteCollectionId(null)}
                            className="rounded-2xl px-4 py-2 text-xs font-bold bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/15 transition"
                        >
                            Hủy
                        </button>
                        <button
                            onClick={() => { handleDeleteCollection(confirmDeleteCollectionId); setConfirmDeleteCollectionId(null); }}
                            className="rounded-2xl px-4 py-2 text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition"
                        >
                            Xóa
                        </button>
                    </div>
                </div>
            </div>
        )}
    </>
    );
}

function EmptyState({ icon, title, description }) {
    return (
        <div className="rounded-[28px] border border-gray-200/80 bg-white p-12 text-center shadow-sm dark:border-white/10 dark:bg-[#18181b]">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-3xl bg-blue-50 text-blue-600 dark:bg-white/10 dark:text-blue-300">
                {icon}
            </div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">{title}</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>
        </div>
    );
}
