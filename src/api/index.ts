import { USE_MOCK } from './config';
import * as clientApi from './client';
import * as mockApi from './mock';

export * from './types';
export { USE_MOCK } from './config';

const active = USE_MOCK ? mockApi : clientApi;

export const getSite = active.getSite;
export const autoCheckin = active.autoCheckin;
export const checkin = active.checkin;
export const updateMyVisit = active.updateMyVisit;
export const lookupVisitor = active.lookupVisitor;
export const forget = active.forget;
export const getPublicInvitation = active.getPublicInvitation;
export const getInvitationCardPngUrl = active.getInvitationCardPngUrl;
export const getInvitationCardPdfUrl = active.getInvitationCardPdfUrl;

export const login = active.login;
export const logout = active.logout;
export const getMe = active.getMe;
export const changePassword = active.changePassword;

export const scanInvitation = active.scanInvitation;
export const listTodayVisits = active.listTodayVisits;
export const searchVisitors = active.searchVisitors;
export const createWalkinVisit = active.createWalkinVisit;

export const getDashboard = active.getDashboard;
export const listVisits = active.listVisits;
export const getVisitsExportUrl = active.getVisitsExportUrl;
export const updateVisit = active.updateVisit;
export const deleteVisit = active.deleteVisit;
export const listInvitations = active.listInvitations;
export const createInvitation = active.createInvitation;
export const resendInvitation = active.resendInvitation;
export const cancelInvitation = active.cancelInvitation;
export const getAdminInvitationCardPdfUrl = active.getAdminInvitationCardPdfUrl;
export const downloadSelectedCardsPdf = active.downloadSelectedCardsPdf;
export const listUsers = active.listUsers;
export const createUser = active.createUser;
export const updateUser = active.updateUser;
export const getSettings = active.getSettings;
export const updateSettings = active.updateSettings;
export const uploadLogo = active.uploadLogo;
export const removeLogo = active.removeLogo;
export const sendTestEmail = active.sendTestEmail;
export const getPosterPdfUrl = active.getPosterPdfUrl;
