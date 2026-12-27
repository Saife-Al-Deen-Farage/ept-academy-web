async function verifyAdmin(req, supabaseUrl, supabaseAnonKey) {
  const authHeader = req.headers.authorization || req.headers.Authorization || ''
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token || !supabaseUrl || !supabaseAnonKey) return null
  try {
    const userResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey },
    })
    if (!userResp.ok) return null
    const userJson = await userResp.json()
    const uid = userJson?.id
    if (!uid) return null
    const profResp = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(uid)}&select=role`,
      { headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey } },
    )
    const rows = profResp.ok ? await profResp.json() : []
    if (rows?.[0]?.role !== 'admin') return null
    return { uid, token }
  } catch {
    return null
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  const admin = await verifyAdmin(req, supabaseUrl, supabaseAnonKey)
  if (!admin) {
    return res.status(403).json({ error: 'هذه الأداة متاحة للأدمن فقط.' })
  }

  const apiKey = process.env.GEMINI_API_KEY
  const geminiConfigured = Boolean(apiKey)
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})

  if (body.action === 'status') {
    if (!geminiConfigured) {
      return res.status(200).json({ geminiConfigured: false, geminiWorking: false, diagnosticError: 'MISSING_API_KEY' })
    }
    try {
      const testResp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'ok' }] }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 10,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
        },
      )
      if (!testResp.ok) {
        const errJson = await testResp.json().catch(() => ({}))
        return res.status(200).json({
          geminiConfigured: true,
          geminiWorking: false,
          diagnosticError: `HTTP ${testResp.status}: ${String(errJson?.error?.message || '').slice(0, 120)}`,
        })
      }
      return res.status(200).json({ geminiConfigured: true, geminiWorking: true })
    } catch (e) {
      return res.status(200).json({
        geminiConfigured: true,
        geminiWorking: false,
        diagnosticError: String(e?.message || e).slice(0, 120),
      })
    }
  }

  const range = body.range === '24h' || body.range === '30d' ? body.range : '7d'
  const hours = range === '24h' ? 24 : range === '30d' ? 24 * 30 : 24 * 7
  const sinceIso = new Date(Date.now() - hours * 3600 * 1000).toISOString()

  const headers = { Authorization: `Bearer ${admin.token}`, apikey: supabaseAnonKey }
  const [logsResp, fbResp] = await Promise.all([
    fetch(
      `${supabaseUrl}/rest/v1/ai_chat_logs?created_at=gte.${encodeURIComponent(sinceIso)}&select=visitor_name,user_message,detected_intent,interested_item,escalated,escalation_resolved,created_at&order=created_at.desc&limit=150`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/ai_followups?status=eq.replied&replied_at=gte.${encodeURIComponent(sinceIso)}&select=topic,student_feedback,replied_at&order=replied_at.desc&limit=50`,
      { headers },
    ),
  ])

  const logs = logsResp.ok ? await logsResp.json() : []
  const feedbacks = fbResp.ok ? await fbResp.json() : []

  if (!Array.isArray(logs) || (logs.length === 0 && feedbacks.length === 0)) {
    return res.status(200).json({
      geminiConfigured,
      stats: { totalChats: 0, escalations: 0, feedbackCount: 0 },
      digest: 'لا توجد محادثات أو فيدباك مسجلة خلال هذه الفترة بعد.',
    })
  }

  const escalationsCount = logs.filter((l) => l.escalated && !l.escalation_resolved).length
  const itemCounts = {}
  for (const l of logs) {
    const it = String(l.interested_item || '').trim()
    if (it) itemCounts[it] = (itemCounts[it] || 0) + 1
  }
  const topItems = Object.entries(itemCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  if (!geminiConfigured) {
    const fallbackLines = [
      `📊 إحصائيات سريعة (مفتاح GEMINI_API_KEY غير مضاف بعد للتلخيص الذكي):`,
      `• إجمالي الرسائل: ${logs.length}`,
      `• أسئلة مصعّدة بانتظار الرد: ${escalationsCount}`,
      `• ردود فيدباك الطلاب: ${feedbacks.length}`,
      topItems.length > 0 ? `• أكثر المواضيع طلباً: ${topItems.map(([k, v]) => `${k} (${v})`).join('، ')}` : '',
    ].filter(Boolean)
    return res.status(200).json({
      geminiConfigured: false,
      stats: { totalChats: logs.length, escalations: escalationsCount, feedbackCount: feedbacks.length },
      digest: fallbackLines.join('\n'),
    })
  }

  const transcript = logs
    .map(
      (l, i) =>
        `${i + 1}. [${l.visitor_name || 'زائر'}]${l.escalated ? ' [مصعّد]' : ''}${l.interested_item ? ` (${l.interested_item})` : ''}: ${String(l.user_message).slice(0, 200)}`,
    )
    .join('\n')

  const feedbackText = feedbacks
    .map((f, i) => `${i + 1}. ${f.topic ? `[${f.topic}] ` : ''}${String(f.student_feedback).slice(0, 250)}`)
    .join('\n')

  const prompt = `أنت محلل مبيعات وخدمة عملاء لأكاديمية EPT.
حلّل رسائل الزوار وفيدباك الطلاب خلال آخر (${range === '24h' ? '24 ساعة' : range === '30d' ? '30 يوماً' : '7 أيام'}) واكتب تقريراً تنفيذياً مختصراً ومرتباً بالعربية للأدمن يشمل:
1. أبرز 5 أسئلة تكررت من الزوار.
2. أكثر الدورات والعروض التي عليها اهتمام.
3. أبرز أسباب تردد الزوار والاعتراضات.
4. ملخص آراء وفيدباك الطلاب (إن وجد).
5. الأسئلة المصعّدة التي تحتاج تدخل الأدمن.
6. 3 توصيات عملية سريعة لزيادة المبيعات والتحويل بناءً على كلام الناس الحقيقي.

رسائل الزوار (${logs.length}):
${transcript}

فيدباك الطلاب (${feedbacks.length}):
${feedbackText || 'لا يوجد فيدباك في هذه الفترة.'}`

  try {
    const gemResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 1200,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      },
    )
    const gemPayload = await gemResp.json()
    const digest = gemPayload?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'تعذر توليد الملخص حالياً.'
    return res.status(200).json({
      geminiConfigured: true,
      stats: { totalChats: logs.length, escalations: escalationsCount, feedbackCount: feedbacks.length },
      digest,
    })
  } catch {
    return res.status(500).json({ error: 'تعذر الاتصال بخدمة Gemini لتوليد الملخص.' })
  }
}
