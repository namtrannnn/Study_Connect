import httpRequest from '../config/axios';

// 1. Overview Stats
export const getAdminStats = async () => {
    const res = await httpRequest.get('/admin/stats');
    return res.data;
};

// 2. Users Management
export const getAdminUsers = async (params = {}) => {
    const res = await httpRequest.get('/admin/users', { params });
    return res.data;
};

export const getAdminUserDetail = async (userId) => {
    const res = await httpRequest.get(`/admin/users/${userId}`);
    return res.data;
};

export const updateUserStatus = async (userId, status) => {
    const res = await httpRequest.patch(`/admin/users/${userId}/status`, { status });
    return res.data;
};

export const updateUserRole = async (userId, role) => {
    const res = await httpRequest.patch(`/admin/users/${userId}/role`, { role });
    return res.data;
};

export const softDeleteAdminUser = async (userId) => {
    const res = await httpRequest.delete(`/admin/users/${userId}`);
    return res.data;
};
export const deleteAdminUser = softDeleteAdminUser;

// 3. Posts Management
export const getAdminPosts = async (params = {}) => {
    const res = await httpRequest.get('/admin/posts', { params });
    return res.data;
};

export const updatePostStatus = async (postId, status) => {
    const res = await httpRequest.patch(`/admin/posts/${postId}/status`, { status });
    return res.data;
};

export const softDeleteAdminPost = async (postId) => {
    const res = await httpRequest.delete(`/admin/posts/${postId}`);
    return res.data;
};
export const getAdminPostComments = async (postId, params = {}) => {
    const res = await httpRequest.get(`/admin/posts/${postId}/comments`, { params });
    return res.data;
};

export const getAdminPostLikes = async (postId, params = {}) => {
    const res = await httpRequest.get(`/admin/posts/${postId}/likes`, { params });
    return res.data;
};

// 4. Comments Management

export const getAdminComments = async (params = {}) => {
    const res = await httpRequest.get('/admin/comments', { params });
    return res.data;
};

export const updateCommentStatus = async (commentId, status) => {
    const res = await httpRequest.patch(`/admin/comments/${commentId}/status`, { status });
    return res.data;
};

export const deleteAdminComment = async (commentId) => {
    const res = await httpRequest.delete(`/admin/comments/${commentId}`);
    return res.data;
};


// 5. Reports & AI Moderation
export const getAdminReports = async (params = {}) => {
    const res = await httpRequest.get('/admin/reports', { params });
    return res.data;
};

export const analyzeReportWithAI = async (reportId) => {
    const res = await httpRequest.post(`/admin/reports/${reportId}/analyze-ai`);
    return res.data;
};

export const resolveReport = async (reportId, action) => {
    const res = await httpRequest.patch(`/admin/reports/${reportId}/resolve`, { action });
    return res.data;
};

// 6. Group Chat Management & Room Reports
export const getAdminRoomReports = async (params = {}) => {
    const res = await httpRequest.get('/admin/room-reports', { params });
    return res.data;
};

export const resolveAdminRoomReport = async (reportId, action) => {
    const res = await httpRequest.patch(`/admin/room-reports/${reportId}/resolve`, { action });
    return res.data;
};

export const getAdminGroupRooms = async (params = {}) => {
    const res = await httpRequest.get('/admin/rooms', { params });
    return res.data;
};

export const updateAdminRoomStatus = async (roomId, status) => {
    const res = await httpRequest.patch(`/admin/rooms/${roomId}/status`, { status });
    return res.data;
};

// 7. Hashtags & Blacklist
export const getAdminHashtags = async (params = {}) => {
    const res = await httpRequest.get('/admin/hashtags', { params });
    return res.data;
};

export const getHashtagPosts = async (tag, params = {}) => {
    const res = await httpRequest.get(`/admin/hashtags/${tag}/posts`, { params });
    return res.data;
};

export const addBlacklistHashtag = async (tag, reason = '') => {
    const res = await httpRequest.post('/admin/hashtags/blacklist', { tag, reason });
    return res.data;
};

export const deleteBlacklistHashtag = async (id) => {
    const res = await httpRequest.delete(`/admin/hashtags/blacklist/${id}`);
    return res.data;
};


// 8. Interaction Analytics
export const getAdminInteractionAnalytics = async (params = {}) => {
    const res = await httpRequest.get('/admin/analytics/interactions', { params });
    return res.data;
};

// 10. System Activity Logs
export const getAdminActivityLogs = async (params = {}) => {
    const res = await httpRequest.get('/admin/activity-logs', { params });
    return res.data;
};

// 12. RBAC Roles & Permission Matrix
export const getMyAdminPermissions = async () => {
    const res = await httpRequest.get('/admin/my-permissions');
    return res.data;
};

export const getAdminRoles = async () => {
    const res = await httpRequest.get('/admin/roles');
    return res.data;
};

export const createAdminRole = async (payload) => {
    const res = await httpRequest.post('/admin/roles', payload);
    return res.data;
};

export const updateAdminRole = async (roleId, payload) => {
    const res = await httpRequest.patch(`/admin/roles/${roleId}`, payload);
    return res.data;
};

export const deleteAdminRole = async (roleId) => {
    const res = await httpRequest.delete(`/admin/roles/${roleId}`);
    return res.data;
};

export const assignAdminUserRole = async (userId, roleId) => {
    const res = await httpRequest.patch(`/admin/users/${userId}/assign-role`, { roleId });
    return res.data;
};
export const getAdminModerationPending = async (params = {}) => {
    const res = await httpRequest.get('/admin/moderation/pending', { params });
    return res.data;
};

export const approveModerationPost = async (postId) => {
    const res = await httpRequest.patch(`/admin/moderation/approve/${postId}`);
    return res.data;
};

export const rejectModerationPost = async (postId, reason = '') => {
    const res = await httpRequest.patch(`/admin/moderation/reject/${postId}`, { reason });
    return res.data;
};

export const resolveAppeal = async (postId, { action, note = '' }) => {
    const res = await httpRequest.patch(`/admin/moderation/resolve-appeal/${postId}`, { action, note });
    return res.data;
};


