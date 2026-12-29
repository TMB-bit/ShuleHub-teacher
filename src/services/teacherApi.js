import { supabase } from '../lib/supabase.js'

const SESSION_KEY = 'mwiseco_teacher_session'
const unsupported = (feature) => {
  throw new Error(`Kipengele cha ${feature} bado hakijahamishwa kwenye schema mpya ya ShuleHub. Hakijatumwa kwenye backend ya zamani.`)
}

function currentTeacher() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}')
    return parsed?.data?.teacher || null
  } catch {
    return null
  }
}

function ensureClient() {
  if (!supabase) throw new Error('Supabase haijaunganishwa. Weka mipangilio kwenye .env.local.')
}

function raise(result) {
  if (result?.error) throw new Error(result.error.message || 'Ombi halikufanikiwa.')
  return result?.data ?? null
}

async function callEdge(name, body, token) {
  ensureClient()
  const headers = token ? { 'x-staff-token': token } : {}
  const { data, error } = await supabase.functions.invoke(name, { body, headers })
  if (error) {
    let message = error.message || 'Ombi halikufanikiwa.'
    try {
      const response = error.context?.clone?.()
      const details = response ? await response.json() : null
      message = details?.error || details?.message || message
    } catch {}
    throw new Error(message)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

function teacherFromStaff(staff) {
  if (!staff?.teacher_id) throw new Error('Akaunti hii haijaunganishwa na rekodi ya mwalimu kwenye shule.')
  return {
    id: staff.teacher_id,
    staff_id: staff.id,
    login_number: String(staff.login_number ?? ''),
    username: staff.username || String(staff.login_number ?? ''),
    full_name: staff.display_name || 'Mwalimu',
    email: staff.email || '',
    role: 'teacher',
    school_id: staff.school_id,
    branch_id: staff.branch_id,
    school: staff.school || {},
    branch: staff.branch || {},
    school_name: staff.school?.name || 'Shule',
    branch_name: staff.branch?.name || 'Tawi',
    subject: '',
    forms: [],
  }
}

async function loadAssignments(teacherId) {
  const assignments = raise(await supabase.from('teacher_subjects')
    .select('id,subject_id,class_id,subjects(id,name,code),classes(id,name,level)')
    .eq('teacher_id', teacherId)) || []
  return assignments
}

async function loadRequests(teacherId) {
  const roster = raise(await supabase.from('result_request_students')
    .select('request_subject_id,student_id,student_number_snapshot,student_name_snapshot,teacher_id')
    .eq('teacher_id', teacherId)) || []
  const subjectIds = [...new Set(roster.map(row => row.request_subject_id).filter(Boolean))]
  if (!subjectIds.length) return []
  const [subjectsResult, marksResult] = await Promise.all([
    supabase.from('result_request_subjects')
      .select('id,request_id,subject_id,max_marks,status,subjects(name),result_requests(id,title,exam_type,exam_date,due_at,max_marks,class_id,academic_year_id,classes(name,level),academic_years(name))')
      .in('id', subjectIds),
    supabase.from('exam_results')
      .select('result_request_subject_id,student_id,marks,grade,remarks')
      .in('result_request_subject_id', subjectIds),
  ])
  const subjects = raise(subjectsResult) || []
  const marks = raise(marksResult) || []
  return subjects.map(item => {
    const assigned = roster.filter(row => row.request_subject_id === item.id)
    const itemMarks = marks.filter(row => row.result_request_subject_id === item.id)
    const markByStudent = new Map(itemMarks.map(row => [row.student_id, row]))
    const students = assigned.map(row => {
      const saved = markByStudent.get(row.student_id)
      return {
        student_id: row.student_id,
        student_number: row.student_number_snapshot || '',
        student_name: row.student_name_snapshot || 'Mwanafunzi',
        mark: saved?.marks ?? null,
        is_abs: saved?.remarks === 'ABS',
        grade: saved?.grade ?? null,
      }
    })
    const request = item.result_requests || {}
    const entered = students.filter(student => student.mark !== null && student.mark !== undefined).length
    const done = ['submitted', 'reviewed', 'approved'].includes(item.status)
    return {
      id: item.id,
      subject_name: item.subjects?.name || 'Somo',
      subject_students_total: assigned.length,
      request: {
        ...request,
        form: request.classes?.name || request.class_id || '—',
        year: request.academic_years?.name || '',
        max_marks: item.max_marks || request.max_marks || 100,
      },
      students,
      progress: {
        status: done ? 'completed' : item.status,
        students_total: assigned.length,
        students_entered: entered,
      },
    }
  })
}

async function loadNotifications() {
  const result = await supabase.from('staff_notifications')
    .select('id,notification_type,title,message,entity_type,entity_id,read_at,created_at')
    .order('created_at', { ascending: false }).limit(40)
  return raise(result) || []
}

async function staffSession(token, action = 'session') {
  const data = await callEdge('staff-auth', { action, portal_role: 'teacher' }, token)
  return { ...data, teacher: teacherFromStaff(data.staff) }
}

async function communication(action, payload, token) {
  return callEdge('staff-communication', { action, ...payload }, token)
}

export const teacherApi = {
  login: async (loginNumber, password) => {
    const data = await callEdge('staff-auth', {
      action: 'login',
      login_number: String(loginNumber).trim(),
      password,
      portal_role: 'teacher',
    })
    const teacher = teacherFromStaff(data.staff)
    return { token: data.token, expires_at: data.expires_at, teacher }
  },
  session: (token) => staffSession(token),
  logout: (token) => callEdge('staff-auth', { action: 'logout' }, token),
  dashboard: async (token) => {
    const teacher = currentTeacher()
    if (!teacher?.id) throw new Error('Taarifa ya mwalimu haipo kwenye session. Ingia tena.')
    const [requests, notifications, assignments] = await Promise.all([
      loadRequests(teacher.id),
      loadNotifications(),
      loadAssignments(teacher.id),
    ])
    const subjectNames = [...new Set(assignments.map(row => row.subjects?.name).filter(Boolean))]
    const forms = [...new Set(assignments.map(row => row.classes?.name).filter(Boolean))]
    const schoolActive = teacher.school?.status === 'active'
    const trialValid = teacher.school?.status === 'trial' &&
      (!teacher.school?.trial_ends_at || new Date(teacher.school.trial_ends_at).getTime() > Date.now())
    return {
      teacher: { ...teacher, subject: subjectNames.join(', '), forms },
      requests,
      notifications,
      subscription_active: schoolActive || trialValid,
    }
  },
  subjectRoster: async (token) => {
    const teacher = currentTeacher()
    if (!teacher?.id) throw new Error('Taarifa ya mwalimu haipo kwenye session.')
    const assignments = await loadAssignments(teacher.id)
    const classIds = [...new Set(assignments.map(row => row.class_id).filter(Boolean))]
    if (!classIds.length) return { subjects: [], available_students: [], forms: [] }
    const enrollments = raise(await supabase.from('student_enrollments')
      .select('student_id,class_id,status').in('class_id', classIds).eq('status', 'active')) || []
    const studentIds = [...new Set(enrollments.map(row => row.student_id).filter(Boolean))]
    const students = studentIds.length
      ? (raise(await supabase.from('students').select('id,student_number,first_name,middle_name,last_name,gender').in('id', studentIds)) || [])
      : []
    const fullName = row => [row.first_name, row.middle_name, row.last_name].filter(Boolean).join(' ')
    const forms = [...new Set(assignments.map(row => row.classes?.name).filter(Boolean))]
    const subjects = [...new Map(assignments.map(row => [row.subject_id, {
      id: row.subject_id,
      name: row.subjects?.name || 'Somo',
      code: row.subjects?.code || '',
      students: students.filter(student => enrollments.some(enrollment =>
        enrollment.student_id === student.id && enrollment.class_id === row.class_id
      )).map(student => ({
        id: student.id,
        student_id: student.id,
        student_number: student.student_number,
        full_name: fullName(student),
        form: row.classes?.name || '',
        gender: student.gender,
      })),
    }])).values()]
    return { subjects, available_students: students.map(student => ({ id: student.id, full_name: fullName(student), student_number: student.student_number })), forms }
  },
  addSubjectStudent: () => unsupported('kuongeza mwanafunzi kwenye somo; usajili unasimamiwa na Secretary'),
  removeSubjectStudent: () => unsupported('kuondoa mwanafunzi kwenye somo; usajili unasimamiwa na Secretary'),
  listSubjectApprovals: () => unsupported('uhakiki wa uchaguzi wa masomo'),
  reviewStudentSubject: () => unsupported('uhakiki wa uchaguzi wa masomo'),
  saveMark: (token, entry) => teacherApi.saveMarksBulk(token, entry.requestSubjectId, [{
    student_id: entry.studentId,
    marks: entry.isAbs ? 0 : Number(entry.marks),
    remarks: entry.isAbs ? 'ABS' : entry.remarks || null,
  }]),
  saveMarksBulk: (token, requestSubjectId, entries) => callEdge('result-workflow', {
    action: 'submit_marks',
    request_subject_id: requestSubjectId,
    entries: entries.map(entry => ({
      student_id: entry.student_id || entry.studentId,
      marks: entry.isAbs ? 0 : Number(entry.marks),
      remarks: entry.isAbs ? 'ABS' : entry.remarks || null,
    })),
  }, token),
  clearMark: (token, requestSubjectId, studentId) => callEdge('result-workflow', {
    action: 'clear_mark',
    request_subject_id: requestSubjectId,
    student_id: studentId,
  }, token),
  performance: async (token) => {
    const data = await teacherApi.dashboard(token)
    const total = data.requests.reduce((sum, item) => sum + Number(item.progress?.students_total || 0), 0)
    const entered = data.requests.reduce((sum, item) => sum + Number(item.progress?.students_entered || 0), 0)
    return { requests: data.requests, students_total: total, students_entered: entered }
  },
  completeSubject: (token, requestSubjectId) => callEdge('result-workflow', {
    action: 'complete_subject',
    request_subject_id: requestSubjectId,
  }, token),
  readNotification: async (token, notificationId) => {
    const result = await supabase.from('staff_notifications')
      .update({ read_at: new Date().toISOString() }).eq('id', notificationId)
    raise(result)
    return { success: true }
  },
  deleteReadNotification: async (token, notificationId) => {
    const result = await supabase.from('staff_notifications').delete().eq('id', notificationId)
    raise(result)
    return { success: true }
  },
  deleteAllReadNotifications: async () => {
    const result = await supabase.from('staff_notifications').delete().not('read_at', 'is', null)
    raise(result)
    return { success: true }
  },
  updateProfile: async (token, updates) => {
    const teacher = currentTeacher()
    if (!teacher?.id) throw new Error('Taarifa ya mwalimu haipo kwenye session.')
    const displayName = String(updates.full_name || '').trim().replace(/\s+/g, ' ')
    if (displayName.length < 2 || displayName.length > 120) {
      throw new Error('Jina kamili liwe na herufi 2 hadi 120.')
    }
    const result = await callEdge('staff-auth', {
      action: 'update_profile',
      portal_role: 'teacher',
      display_name: displayName,
    }, token)
    const nextTeacher = { ...teacher, full_name: result?.staff?.display_name || displayName }
    try {
      const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}')
      if (saved?.data?.teacher) {
        localStorage.setItem(SESSION_KEY, JSON.stringify({
          ...saved,
          data: { ...saved.data, teacher: { ...saved.data.teacher, full_name: nextTeacher.full_name } },
        }))
      }
    } catch {
      throw new Error('Jina limehifadhiwa lakini session ya kifaa haikusasishwa. Ingia tena.')
    }
    return { teacher: nextTeacher }
  },
  changePassword: (token, currentPassword, newPassword) => callEdge('staff-auth', {
    action: 'change_password',
    portal_role: 'teacher',
    current_password: currentPassword,
    new_password: newPassword,
  }, token),
  teachingPreferences: async () => {
    const roster = await teacherApi.subjectRoster()
    return {
      subjects: roster.subjects.map(item => ({ id: item.id, name: item.name, code: item.code || '' })),
      forms: roster.forms.map(name => ({ id: name, name })),
    }
  },
  academicHub: async () => {
    const roster = await teacherApi.subjectRoster()
    return { subjects: roster.subjects, groups: [], resources: [], lessonPlans: [], assessments: [], notices: [] }
  },
  createAcademicGroup: () => unsupported('makundi ya Academic Hub; hayapo kwenye schema ya sasa'),
  addAcademicGroupMember: () => unsupported('uongezaji wa wanachama wa Academic Hub; haupo kwenye schema ya sasa'),
  createAcademicResource: () => unsupported('nyenzo za Academic Hub; hazipo kwenye schema ya sasa'),
  createLessonPlan: () => unsupported('maandalio ya masomo; hayapo kwenye schema ya sasa'),
  createAcademicAssessment: () => unsupported('mitihani ya Academic Hub; haipo kwenye schema ya sasa'),
  createAcademicNotice: () => unsupported('matangazo ya Academic Hub; hayapo kwenye schema ya sasa'),
  chatPeople: async (token) => communication('list_people', {}, token),
  chatList: async (token, includeHidden = false) => {
    const result = await communication('list_conversations', { includeHidden }, token)
    const teacher = currentTeacher()
    const conversations = (result.conversations || []).map(item => {
      const other = (item.members || []).find(member => member.staff_id !== teacher?.staff_id)
      const otherAccount = other?.staff_accounts || {}
      return {
        ...item,
        display_title: item.title || otherAccount.display_name || 'Mazungumzo',
        other_person: otherAccount,
        last_message: item.last_message,
      }
    })
    return { conversations }
  },
  hideChat: () => unsupported('kuficha mazungumzo'),
  restoreChat: () => unsupported('kurejesha mazungumzo yaliyofichwa'),
  createDirectChat: (token, profileId) => communication('create_conversation', {
    participant_staff_ids: [profileId],
    conversation_type: 'direct',
  }, token),
  createChatGroup: (token, title, description, memberIds) => communication('create_conversation', {
    participant_staff_ids: memberIds,
    conversation_type: 'group',
    title: title || description || 'Kundi la walimu',
  }, token),
  chatMessages: (token, conversationId, limit = 50) => communication('list_messages', { conversation_id: conversationId, limit }, token),
  sendChatMessage: (token, conversationId, message) => communication('send_message', { conversation_id: conversationId, body: message }, token),
  markChatRead: (token, conversationId) => communication('mark_read', { conversation_id: conversationId }, token),
  editChatMessage: () => unsupported('kuhariri ujumbe'),
  deleteChatMessage: () => unsupported('kufuta ujumbe'),
  reactChatMessage: () => unsupported('reaksheni za ujumbe'),
  pinChatMessage: () => unsupported('kubandika ujumbe'),
  searchChatMessages: () => unsupported('kutafuta ujumbe'),
  forwardChatMessage: () => unsupported('kusambaza ujumbe'),
  pushConfig: () => unsupported('Push Notifications'),
  pushSubscribe: () => unsupported('usajili wa Push Notifications'),
  pushUnsubscribe: () => unsupported('kuondoa usajili wa Push Notifications'),
  pushTest: () => unsupported('jaribio la Push Notifications'),
  uploadChatAttachment: () => unsupported('kutuma viambatisho kwenye chat'),
}
