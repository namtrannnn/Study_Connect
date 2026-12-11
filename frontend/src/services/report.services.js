import httpRequest from '../config/axios';

// [POST] /api/v1/report
export const createReport = async ({ target_type, target_id, reasonCategory, reason = '', includeRecentMessages = true }) => {
    const res = await httpRequest.post('/report', { target_type, target_id, reasonCategory, reason, includeRecentMessages });
    return res.data;
};
