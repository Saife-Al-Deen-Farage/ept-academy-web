import type { ExamQuestion } from '@/types/db'

export interface ParsedMcqQuestion {
  question_ar: string
  options: string[]
  correct_index: number
}

export interface ParseMcqResult {
  questions: ParsedMcqQuestion[]
  errors: string[]
}

export const SAMPLE_MCQ_IMPORT_TEXT = `1. ما هي لغة البرمجة المستخدمة في تطوير واجهات الويب التفاعلية؟
A) HTML فقط
B) JavaScript
C) CSS فقط
D) SQL
الإجابة: B

2. أي من التالي يُستخدم لتنسيق صفحات الويب؟
أ) Python
ب) CSS
ج) C++
د) MongoDB
الإجابة: ب`

const LETTER_TO_INDEX: Record<string, number> = {
  a: 0,
  b: 1,
  c: 2,
  d: 3,
  e: 4,
  f: 5,
  'أ': 0,
  'ا': 0,
  'ب': 1,
  'ج': 2,
  'د': 3,
  'ه': 4,
  'هـ': 4,
  'و': 5,
}

const INDEX_TO_LETTER = ['A', 'B', 'C', 'D', 'E', 'F']

function resolveAnswerToken(token: string, options: string[]): number | null {
  const clean = token.trim().replace(/[()[\].:]/g, '')
  if (!clean) return null

  const lower = clean.toLowerCase()
  if (lower in LETTER_TO_INDEX) {
    const idx = LETTER_TO_INDEX[lower]
    return idx < options.length ? idx : null
  }

  const num = Number(clean)
  if (Number.isInteger(num) && num >= 1 && num <= options.length) {
    return num - 1
  }

  const textMatch = options.findIndex(
    (opt) => opt.trim().toLowerCase() === token.trim().toLowerCase(),
  )
  return textMatch >= 0 ? textMatch : null
}

function tryParseJson(raw: string): ParseMcqResult | null {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) return null
  try {
    const parsed = JSON.parse(trimmed)
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : null
    if (!arr) return null

    const questions: ParsedMcqQuestion[] = []
    const errors: string[] = []

    arr.forEach((item: Record<string, unknown>, idx: number) => {
      const qText = String(item.question_ar ?? item.question ?? item.q ?? '').trim()
      const rawOpts = Array.isArray(item.options)
        ? item.options
        : Array.isArray(item.choices)
          ? item.choices
          : []
      const options = rawOpts.map((o) => String(o).trim()).filter(Boolean)

      let correctIndex: number | null = null
      if (typeof item.correct_index === 'number') {
        correctIndex = item.correct_index
      } else if (item.answer !== undefined) {
        correctIndex = resolveAnswerToken(String(item.answer), options)
      } else if (item.correct !== undefined) {
        correctIndex = resolveAnswerToken(String(item.correct), options)
      }

      if (!qText || options.length < 2 || correctIndex === null || correctIndex < 0 || correctIndex >= options.length) {
        errors.push(`سؤال JSON رقم ${idx + 1}: تأكد من وجود نص السؤال واختيارين على الأقل وإجابة صحيحة.`)
        return
      }
      questions.push({ question_ar: qText, options, correct_index: correctIndex })
    })

    return { questions, errors }
  } catch {
    return null
  }
}

export function parseBulkMcqQuestions(raw: string): ParseMcqResult {
  const trimmed = raw.trim()
  if (!trimmed) return { questions: [], errors: [] }

  const jsonResult = tryParseJson(trimmed)
  if (jsonResult) return jsonResult

  // Split by blank lines; if single block has multiple numbered questions, split on question headers
  let blocks = trimmed
    .split(/\r?\n\s*\r?\n+/)
    .map((b) => b.trim())
    .filter(Boolean)

  if (blocks.length === 1) {
    const lines = trimmed.split(/\r?\n/)
    const splitBlocks: string[][] = []
    let current: string[] = []
    const isNewQuestionLine = (line: string) =>
      /^(?:س\s*\d+|Q\s*\d+|\d+\s*[.):-])\s+\S+/i.test(line.trim())

    for (const line of lines) {
      if (isNewQuestionLine(line) && current.length >= 3) {
        splitBlocks.push(current)
        current = [line]
      } else if (line.trim()) {
        current.push(line)
      }
    }
    if (current.length) splitBlocks.push(current)
    if (splitBlocks.length > 1) {
      blocks = splitBlocks.map((b) => b.join('\n'))
    }
  }

  const questions: ParsedMcqQuestion[] = []
  const errors: string[] = []

  const optionRegex = /^(?:[*✓✅]\s*)?(?:([A-Fa-fأابجدهـو]|\d{1,2})\s*[).:\-]|[-•*])\s+(.+)$/
  const answerRegex = /^(?:الإجابة\s*(?:الصحيحة)?|الاجابة\s*(?:الصحيحة)?|اجابة|إجابة|صح|الحل|answer|correct(?:\s+answer)?|ans)\s*[:：\-]?\s*(.+)$/i
  const inlineCorrectRegex = /(?:^\*\s*|\s*(?:\*|✓|✅|\(صح\)|\(صحيحة\)|\(correct\)))$/i

  blocks.forEach((block, blockIdx) => {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)

    if (lines.length < 3) {
      errors.push(`السؤال رقم ${blockIdx + 1}: عدد السطور غير كافٍ (يجب كتابة السؤال والاختيارات).`)
      return
    }

    const questionLines: string[] = []
    const options: string[] = []
    let explicitAnswerToken: string | null = null
    let inlineCorrectIdx: number | null = null

    for (const line of lines) {
      const ansMatch = line.match(answerRegex)
      if (ansMatch) {
        explicitAnswerToken = ansMatch[1].trim()
        continue
      }

      const optMatch = line.match(optionRegex)
      if (optMatch && (questionLines.length > 0 || options.length > 0)) {
        let optText = optMatch[2].trim()
        const hadMarker = line.startsWith('*') || line.startsWith('✓') || line.startsWith('✅') || inlineCorrectRegex.test(optText)
        optText = optText.replace(inlineCorrectRegex, '').trim()
        if (hadMarker && inlineCorrectIdx === null) {
          inlineCorrectIdx = options.length
        }
        if (optText) options.push(optText)
        continue
      }

      if (options.length === 0) {
        const cleanedQ = line.replace(/^(?:س\s*\d+|Q\s*\d+|\d+)\s*[).:\-]\s*/i, '').trim()
        questionLines.push(cleanedQ)
      } else {
        // Continuation of last option or stray line
        options[options.length - 1] = `${options[options.length - 1]} ${line}`.trim()
      }
    }

    const question_ar = questionLines.join(' ').trim()
    if (!question_ar) {
      errors.push(`السؤال رقم ${blockIdx + 1}: نص السؤال فارغ.`)
      return
    }
    if (options.length < 2) {
      errors.push(`السؤال رقم ${blockIdx + 1} ("${question_ar.slice(0, 30)}..."): يجب وجود اختيارين على الأقل.`)
      return
    }

    let correct_index = explicitAnswerToken ? resolveAnswerToken(explicitAnswerToken, options) : inlineCorrectIdx
    if (correct_index === null || correct_index < 0 || correct_index >= options.length) {
      errors.push(`السؤال رقم ${blockIdx + 1} ("${question_ar.slice(0, 30)}..."): لم يتم تحديد الإجابة الصحيحة بشكل واضح (مثال: الإجابة: B).`)
      return
    }

    questions.push({ question_ar, options, correct_index })
  })

  return { questions, errors }
}

export function formatQuestionsForExport(questions: ExamQuestion[]): string {
  return questions
    .map((q, idx) => {
      const opts = (q.options ?? [])
        .map((opt, oIdx) => `${INDEX_TO_LETTER[oIdx] ?? oIdx + 1}) ${opt}`)
        .join('\n')
      const ansLetter = INDEX_TO_LETTER[q.correct_index] ?? String(q.correct_index + 1)
      return `${idx + 1}. ${q.question_ar}\n${opts}\nالإجابة: ${ansLetter}`
    })
    .join('\n\n')
}
