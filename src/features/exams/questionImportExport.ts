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

export const AI_MCQ_PROMPT = `أنشئ لي [عدد الأسئلة، مثلاً: 20] سؤال اختيار من متعدد (MCQ) في موضوع: [اكتب اسم الموضوع أو المنهج هنا].
التزم بهذا التنسيق بالضبط بدون أي مقدمات أو شروحات أو علامات تنسيق إضافية:

1. نص السؤال الأول هنا؟
A) الاختيار الأول
B) الاختيار الثاني
C) الاختيار الثالث
D) الاختيار الرابع
الإجابة: B

2. نص السؤال الثاني هنا؟
A) الاختيار الأول
B) الاختيار الثاني
C) الاختيار الثالث
D) الاختيار الرابع
الإجابة: A

شروط مهمة:
- اكتب رقم السؤال متبوعاً بنقطة (1. ثم مسافة).
- اكتب 4 اختيارات بحروف A) B) C) D) كل اختيار في سطر منفصل.
- اكتب سطر الإجابة الصحيحة أسفل كل سؤال مباشرة بصيغة: الإجابة: الحرف الصحيح فقط (مثل: الإجابة: B).
- اترك سطراً فارغاً واحداً بين كل سؤال والآخر.`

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

function stripMarkdown(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/`/g, '')
    .trim()
}

function resolveAnswerToken(token: string, options: string[]): number | null {
  const clean = stripMarkdown(token).replace(/[()[\].:]/g, '').trim()
  if (!clean) return null

  const lower = clean.toLowerCase()
  if (lower in LETTER_TO_INDEX) {
    const idx = LETTER_TO_INDEX[lower]
    return idx < options.length ? idx : null
  }

  // Handle tokens like "B) JavaScript" or "ب - CSS"
  const leadingLetter = lower.match(/^([a-fأابجدهـو])[\s).:\-]+/)
  if (leadingLetter && leadingLetter[1] in LETTER_TO_INDEX) {
    const idx = LETTER_TO_INDEX[leadingLetter[1]]
    return idx < options.length ? idx : null
  }

  const num = Number(clean)
  if (Number.isInteger(num) && num >= 1 && num <= options.length) {
    return num - 1
  }

  const textMatch = options.findIndex(
    (opt) => opt.trim().toLowerCase() === stripMarkdown(token).toLowerCase(),
  )
  return textMatch >= 0 ? textMatch : null
}

function tryParseJson(raw: string): ParseMcqResult | null {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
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

function extractAnswerKeySection(raw: string): { body: string; answerKey: Map<number, string> } {
  const keyHeaderRegex =
    /(?:^|\r?\n)\s*(?:#{1,6}\s*|\*{0,2})(?:الإجابات(?:\s+النموذجية|\s+الصحيحة)?|الاجابات(?:\s+النموذجية|\s+الصحيحة)?|مفتاح\s+الإجاب(?:ة|ات)|answer\s*key|answers|solutions)\s*[:：\-]?\*{0,2}\s*(?:\r?\n|$)/i
  const match = raw.match(keyHeaderRegex)
  if (!match || match.index === undefined) {
    return { body: raw, answerKey: new Map() }
  }

  const body = raw.slice(0, match.index).trim()
  const tail = raw.slice(match.index + match[0].length)
  const answerKey = new Map<number, string>()

  const entryRegex = /^(?:س\s*|Q\s*)?(\d+)\s*[).:\-]\s*(.+)$/i
  for (const rawLine of tail.split(/\r?\n/)) {
    const line = stripMarkdown(rawLine).replace(/^[-•*]\s*/, '').trim()
    const m = line.match(entryRegex)
    if (m) {
      answerKey.set(Number(m[1]), m[2].trim())
    }
  }

  return { body, answerKey }
}

export function parseBulkMcqQuestions(raw: string): ParseMcqResult {
  const cleanedRaw = raw
    .trim()
    .replace(/^```(?:[a-z]+)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  if (!cleanedRaw) return { questions: [], errors: [] }

  const jsonResult = tryParseJson(cleanedRaw)
  if (jsonResult) return jsonResult

  const { body, answerKey } = extractAnswerKeySection(cleanedRaw)

  // Split into question blocks using question headers when possible, or blank lines
  const linesAll = body.split(/\r?\n/).map(stripMarkdown)
  const isNewQuestionLine = (line: string) =>
    /^(?:س\s*\d+|Q\s*\d+|\d+\s*[.):-])\s+\S+/i.test(line.trim())

  const numberedBlocks: string[][] = []
  let current: string[] = []
  let sawFirstQuestion = false

  for (const line of linesAll) {
    if (!line) {
      if (current.length >= 3) {
        numberedBlocks.push(current)
        current = []
      }
      continue
    }
    if (isNewQuestionLine(line)) {
      if (current.length >= 3) {
        numberedBlocks.push(current)
      }
      current = [line]
      sawFirstQuestion = true
    } else if (sawFirstQuestion) {
      current.push(line)
    }
  }
  if (current.length >= 3) numberedBlocks.push(current)

  const blocks =
    numberedBlocks.length > 0
      ? numberedBlocks.map((b) => b.join('\n'))
      : body
          .split(/\r?\n\s*\r?\n+/)
          .map((b) => b.trim())
          .filter(Boolean)

  const questions: ParsedMcqQuestion[] = []
  const errors: string[] = []

  const optionRegex = /^(?:[*✓✅]\s*)?(?:[-•]\s*)?(?:([A-Fa-fأابجدهـو]|\d{1,2})\s*[).:\-]|[-•*])\s+(.+)$/
  const answerRegex =
    /^(?:الإجابة\s*(?:الصحيحة)?|الاجابة\s*(?:الصحيحة)?|اجابة|إجابة|صح|الحل|answer|correct(?:\s+answer)?|ans)\s*[:：\-]?\s*(.+)$/i
  const inlineCorrectRegex = /(?:^\*\s*|\s*(?:\*|✓|✅|\(صح\)|\(صحيحة\)|\(correct\)))$/i

  blocks.forEach((block, blockIdx) => {
    const lines = block
      .split(/\r?\n/)
      .map(stripMarkdown)
      .filter(Boolean)

    if (lines.length < 3) {
      errors.push(`السؤال رقم ${blockIdx + 1}: عدد السطور غير كافٍ (يجب كتابة السؤال والاختيارات).`)
      return
    }

    const questionLines: string[] = []
    const options: string[] = []
    let explicitAnswerToken: string | null = null
    let inlineCorrectIdx: number | null = null
    let questionNumber: number = blockIdx + 1

    const firstNumMatch = lines[0].match(/^(?:س\s*|Q\s*)?(\d+)\s*[).:\-]\s*/i)
    if (firstNumMatch) {
      questionNumber = Number(firstNumMatch[1])
    }

    for (const line of lines) {
      const ansMatch = line.match(answerRegex)
      if (ansMatch) {
        explicitAnswerToken = ansMatch[1].trim()
        continue
      }

      const optMatch = line.match(optionRegex)
      if (optMatch && (questionLines.length > 0 || options.length > 0)) {
        let optText = optMatch[2].trim()
        const hadMarker =
          line.startsWith('*') ||
          line.startsWith('✓') ||
          line.startsWith('✅') ||
          inlineCorrectRegex.test(optText)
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

    const keyFallback = answerKey.get(questionNumber) ?? answerKey.get(blockIdx + 1) ?? null
    const tokenToResolve = explicitAnswerToken ?? keyFallback
    let correct_index = tokenToResolve ? resolveAnswerToken(tokenToResolve, options) : inlineCorrectIdx
    if (correct_index === null || correct_index < 0 || correct_index >= options.length) {
      errors.push(
        `السؤال رقم ${blockIdx + 1} ("${question_ar.slice(0, 30)}..."): لم يتم تحديد الإجابة الصحيحة (تقدر تحددها يدوياً أو تكتب الإجابة: B).`,
      )
      // Fallback to 0 only if not error? Better flag error so admin fixes it!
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
