const normalize = value => String(value ?? '').trim().toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ')

const NEW_CURRICULUM_CORE = new Set([
  'mathematics', 'basic mathematics', 'kiswahili', 'english', 'english language',
  'business study', 'business studies', 'business education', 'geography',
  'historia ya tanzania na maadili',
])

const OLD_CURRICULUM_CORE = new Set([
  'civics', 'kiswahili', 'english', 'english language', 'mathematics',
  'basic mathematics', 'history', 'biology', 'geography',
])

export function isElectiveSubjectForForm(subjectName, formName) {
  const formMatch = normalize(formName).match(/form\s*(\d+)/)
  if (!formMatch) return false
  const coreSubjects = Number(formMatch[1]) === 4 ? OLD_CURRICULUM_CORE : NEW_CURRICULUM_CORE
  return !coreSubjects.has(normalize(subjectName))
}

export function teacherHasElectiveSubject(teacher) {
  const subjects = String(teacher?.subject ?? '').split(/[,;|]/).map(x => x.trim()).filter(Boolean)
  const forms = Array.isArray(teacher?.forms) ? teacher.forms : []
  return subjects.some(subject => forms.some(form => isElectiveSubjectForForm(subject, form)))
}
