export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // Verify caller is an authenticated admin/instructor/staff user via Supabase JWT
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  const authHeader = req.headers.authorization || req.headers.Authorization || ''
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    return res.status(401).json({ error: 'غير مصرح — يرجى تسجيل الدخول بحساب الإدارة أو المدربين.' })
  }
  if (supabaseUrl && supabaseAnonKey) {
    try {
      const userResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey },
      })
      if (!userResp.ok) {
        return res.status(401).json({ error: 'انتهت جلسة الدخول — يرجى تحديث الصفحة وإعادة المحاولة.' })
      }
      const userJson = await userResp.json()
      const uid = userJson?.id
      const profResp = await fetch(
        `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(uid)}&select=role,permissions`,
        { headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey } },
      )
      const profRows = profResp.ok ? await profResp.json() : []
      const prof = Array.isArray(profRows) ? profRows[0] : null
      const roleOk = prof?.role === 'admin' || prof?.role === 'instructor'
      const permOk = Boolean(prof?.permissions?.exams?.create || prof?.permissions?.exams?.edit)
      if (!roleOk && !permOk) {
        return res.status(403).json({ error: 'هذه الأداة متاحة فقط للإدارة والمدربين.' })
      }
    } catch {
      return res.status(401).json({ error: 'تعذر التحقق من الصلاحيات.' })
    }
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return res.status(400).json({
      code: 'MISSING_API_KEY',
      error: 'مفتاح GEMINI_API_KEY غير مضاف بعد في إعدادات Vercel (Environment Variables). أضفه مجاناً من Google AI Studio لتفعيل التوليد المباشر.',
    })
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {})
    const topic = String(body.topic || '').trim()
    const keywords = String(body.keywords || '').trim()
    const gradeYear = String(body.gradeYear || '').trim()
    const introInfo = String(body.introInfo || '').trim()
    const difficulty = String(body.difficulty || 'متنوع').trim()
    const language = String(body.language || 'العربية').trim()
    const count = Math.min(40, Math.max(1, Number(body.count) || 10))
    const avoidQuestions = Array.isArray(body.avoidQuestions)
      ? body.avoidQuestions.slice(-30).map((q) => String(q).trim()).filter(Boolean)
      : []

    if (!topic) {
      return res.status(400).json({ error: 'يرجى كتابة عنوان الدرس أو الموضوع الأساسي أولاً.' })
    }

    const prompt = [
      `أنت خبير تربوي ومصمم اختبارات MCQ محترف.`,
      `قم بتوليد ${count} سؤال اختيار من متعدد (MCQ) بدقة عالية وبدون تكرار.`,
      `- عنوان الدرس / الموضوع: ${topic}`,
      keywords ? `- الكلمات المفتاحية المطلوبة: ${keywords}` : '',
      gradeYear ? `- السنة / المرحلة الدراسية: ${gradeYear}` : '',
      introInfo ? `- معلومات افتتاحية وسياق الدرس: ${introInfo}` : '',
      `- مستوى الصعوبة: ${difficulty}`,
      `- لغة الأسئلة والاختيارات: ${language}`,
      avoidQuestions.length > 0
        ? `- تجنب تكرار أو إعادة صياغة هذه الأسئلة الموجودة مسبقاً:\n${avoidQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`
        : '',
      `الشروط:`,
      `1. كل سؤال يجب أن يحتوي على 4 اختيارات منطقية ومموهة بذكاء، وإجابة واحدة صحيحة فقط.`,
      `2. أرجع النتيجة بصيغة JSON مطابقة تماماً لهذا الشكل فقط:`,
      `{"questions":[{"question_ar":"نص السؤال","options":["خيار 1","خيار 2","خيار 3","خيار 4"],"correct_index":0}]}`,
      `حيث correct_index هو رقم الإجابة الصحيحة من 0 إلى 3.`,
    ]
      .filter(Boolean)
      .join('\n')

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json',
          },
        }),
      },
    )

    const payload = await response.json()
    if (!response.ok) {
      const msg = payload?.error?.message || 'فشل الاتصال بخدمة Gemini API'
      return res.status(response.status).json({ error: msg })
    }

    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    let parsed
    try {
      parsed = JSON.parse(rawText)
    } catch {
      const match = rawText.match(/\{[\s\S]*\}/)
      parsed = match ? JSON.parse(match[0]) : null
    }

    const rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : []
    const questions = rawList
      .map((item) => {
        const qText = String(item?.question_ar || item?.question || '').trim()
        const opts = Array.isArray(item?.options)
          ? item.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
          : []
        const cIdx = Number(item?.correct_index)
        if (!qText || opts.length < 2) return null
        return {
          question_ar: qText,
          options: opts,
          correct_index: Number.isInteger(cIdx) && cIdx >= 0 && cIdx < opts.length ? cIdx : 0,
        }
      })
      .filter(Boolean)

    return res.status(200).json({ questions })
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء توليد الأسئلة',
    })
  }
}
