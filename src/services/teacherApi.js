import { supabase } from '../lib/supabase.js'
async function callTeacherFunction(payload, token) {
  if (!supabase) throw new Error('Supabase haijaunganishwa. Weka mipangilio kwenye .env.local.')
  const { data, error } = await supabase.functions.invoke('teacher-api', { body: payload, headers: token ? { 'x-teacher-session': token } : {} })
  if (error) {
    // Supabase FunctionsHttpError carries the Edge Function Response in context.
    // Read its JSON message so teachers see the actual reason (e.g. incomplete roster).
    let detailMessage = ''
    const context = error.context
    if (context && typeof context.clone === 'function') {
      try {
        const response = context.clone()
        const contentType = response.headers?.get?.('content-type') || ''
        if (contentType.includes('application/json')) {
          const details = await response.json()
          detailMessage = String(details?.error || details?.message || details?.hint || '')
        } else {
          detailMessage = (await response.text()).trim().slice(0, 300)
        }
      } catch {
        // Fall back to the Supabase error if the response body cannot be read.
      }
    }
    throw new Error(detailMessage || error.message || 'Ombi halikufanikiwa. Jaribu tena.')
  }
  if (data?.error) throw new Error(data.error)
  return data
}
export const teacherApi = {
  login: (pin) => callTeacherFunction({ action: 'login', pin }),
  logout: (token) => callTeacherFunction({ action: 'logout' }, token),
  dashboard: (token) => callTeacherFunction({ action: 'dashboard' }, token),
  subjectRoster: (token) => callTeacherFunction({ action: 'subject_roster' }, token),
  addSubjectStudent: (token, subjectId, studentId) => callTeacherFunction({ action: 'add_subject_student', subjectId, studentId }, token),
  removeSubjectStudent: (token, subjectId, studentId) => callTeacherFunction({ action: 'remove_subject_student', subjectId, studentId }, token),
  listSubjectApprovals: (token) => callTeacherFunction({ action: 'list_subject_approvals' }, token),
  reviewStudentSubject: (token, enrollmentId, status, note = '') => callTeacherFunction({ action: 'review_student_subject', enrollmentId, status, note }, token),
  saveMark: (token, entry) => callTeacherFunction({ action: 'save_mark', entry }, token),
  saveMarksBulk: (token, requestSubjectId, entries, silent = false) => callTeacherFunction({ action: 'save_marks_bulk', requestSubjectId, entries, silent }, token),
  clearMark: (token, requestSubjectId, studentId) => callTeacherFunction({ action: 'clear_mark', requestSubjectId, studentId }, token),
  performance: (token) => callTeacherFunction({ action: 'teacher_performance' }, token),
  completeSubject: (token, requestSubjectId) => callTeacherFunction({ action: 'complete_subject', requestSubjectId }, token),
  readNotification: (token, notificationId, source) => callTeacherFunction({ action: 'read_notification', notificationId, source }, token),
  deleteReadNotification: (token, notificationId, source) => callTeacherFunction({ action: 'delete_read_notification', notificationId, source }, token),
  deleteAllReadNotifications: (token) => callTeacherFunction({ action: 'delete_all_read_notifications' }, token),
  updateProfile: (token, updates, imageBase64 = null) => callTeacherFunction({ action: 'update_profile', fullName: updates.full_name, bio: updates.bio, ...(imageBase64 ? { imageBase64 } : {}) }, token),
  changePin: (token, currentPin, newPin) => callTeacherFunction({ action: 'change_pin', currentPin, newPin }, token),
  teachingPreferences: (token) => callTeacherFunction({ action: 'teaching_preferences' }, token),
  saveTeachingPreferences: (token, subjectIds, formIds) => callTeacherFunction({ action: 'save_teaching_preferences', subjectIds, formIds }, token),
  academicHub: (token) => callTeacherFunction({ action: 'academic_hub' }, token),
  createAcademicGroup: (token, subjectId, title, description) => callTeacherFunction({ action: 'create_academic_group', subjectId, title, description }, token),
  addAcademicGroupMember: (token, groupId, profileId) => callTeacherFunction({ action: 'add_academic_group_member', groupId, profileId }, token),
  createAcademicResource: (token, groupId, title, url, resourceType, description) => callTeacherFunction({ action: 'create_academic_resource', groupId, title, url, resourceType, description }, token),
  createLessonPlan: (token, payload) => callTeacherFunction({ action: 'create_lesson_plan', ...payload }, token),
  createAcademicAssessment: (token, payload) => callTeacherFunction({ action: 'create_academic_assessment', ...payload }, token),
  createAcademicNotice: (token, payload) => callTeacherFunction({ action: 'create_academic_notice', ...payload }, token),
  chatPeople: (token) => callTeacherFunction({ action: 'chat_people' }, token),
  chatList: (token, includeHidden = false) => callTeacherFunction({ action: 'chat_list', includeHidden }, token),
  hideChat: (token, conversationId) => callTeacherFunction({ action: 'hide_chat', conversationId }, token),
  restoreChat: (token, conversationId) => callTeacherFunction({ action: 'restore_chat', conversationId }, token),
  createDirectChat: (token, profileId) => callTeacherFunction({ action: 'create_direct_chat', profileId }, token),
  createChatGroup: (token, title, description, memberIds) => callTeacherFunction({ action: 'create_chat_group', title, description, memberIds }, token),
  chatMessages: (token, conversationId, limit = 50) => callTeacherFunction({ action: 'chat_messages', conversationId, limit }, token),
  sendChatMessage: (token, conversationId, message, replyToId = null) => callTeacherFunction({ action: 'send_chat_message', conversationId, message, replyToId }, token),
  markChatRead: (token, conversationId) => callTeacherFunction({ action: 'mark_chat_read', conversationId }, token),
  editChatMessage: (token, messageId, message) => callTeacherFunction({ action: 'edit_chat_message', messageId, message }, token),
  deleteChatMessage: (token, messageId) => callTeacherFunction({ action: 'delete_chat_message', messageId }, token),
  reactChatMessage: (token, messageId, emoji) => callTeacherFunction({ action: 'react_chat_message', messageId, emoji }, token),
  pinChatMessage: (token, messageId, pin = true) => callTeacherFunction({ action: 'pin_chat_message', messageId, pin }, token),
  searchChatMessages: (token, conversationId, query) => callTeacherFunction({ action: 'search_chat_messages', conversationId, query }, token),
  forwardChatMessage: (token, messageId, targetConversationId) => callTeacherFunction({ action: 'forward_chat_message', messageId, targetConversationId }, token),
  pushConfig: (token) => callTeacherFunction({ action: 'push_config' }, token),
  pushSubscribe: (token, subscription) => callTeacherFunction({ action: 'push_subscribe', subscription, userAgent: navigator.userAgent }, token),
  pushUnsubscribe: (token, endpoint) => callTeacherFunction({ action: 'push_unsubscribe', endpoint }, token),
  pushTest: (token) => callTeacherFunction({ action: 'push_test' }, token),
  uploadChatAttachment: (token, conversationId, filename, mimeType, base64, caption = '') => callTeacherFunction({ action: 'upload_chat_attachment', conversationId, filename, mimeType, base64, caption }, token),
}
