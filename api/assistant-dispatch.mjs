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

function buildFallbackMessage({ firstName, kind, topic, customInstruction }) {
  if (kind === 'feedback') {
    return `أهلاً يا ${firstName} 🌟 حابين نسمع رأيك الصادق وتقييمك لتجربتك معنا في أكاديمية EPT${topic ? ` بخصوص (${topic})` : ''}${customInstruction ? `\n${customInstruction}` : ''}\nإيه أكتر حاجة عجبتك وإيه اللي تحب نطوره؟`
  }
  return `أهلاً يا ${firstName} 👋 افتكرتك بخصوص سؤالك السابق عن ${topic || 'دورات أكاديمية EPT'}.${customInstruction ? ` ${customInstruction}` : ''} لو لسه عندك أي استفسار أو حابب تحجز مقعدك بديبوزيت 200 ج.م فقط، أنا موجود أساعدك فوراً!`
}

async function generateHumanMessage(apiKey, params) {
  if (!apiKey) return buildFallbackMessage(params)
  const prompt =
    params.kind === 'feedback'
      ? `اكتب رسالة قصيرة (2-3 سطور فقط) باللهجة المصرية الودودة والراقية للطالب اسمه "${params.firstName}" لطلب رأيه وتقييمه الصادق عن "${params.topic || 'تجربته في أكاديمية EPT'}".${params.customInstruction ? ` توجيه إضافي من الأدمن: ${params.customInstruction}` : ''} بدون أي علامات تنسيق أو مقدمات.`
      : `اكتب رسالة متابعة مبيعات قصيرة ولطيفة جداً (2-3 سطور فقط) باللهجة المصرية الودودة للطالب اسمه "${params.firstName}" كان سأل عن "${params.topic || 'إحدى دورات أكاديمية EPT'}" وبعدها سكت ولم يشترك. شجعه يرجع يسأل أو يحجز بديبوزيت لو مناسب بدون إلحاح مزعج.${params.customInstruction ? ` توجيه إضافي من الأدمن: ${params.customInstruction}` : ''} بدون أي علامات تنسيق أو مقدمات.`

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 300,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      },
    )
    if (!resp.ok) return buildFallbackMessage(params)
    const json = await resp.json()
    const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
    return txt || buildFallbackMessage(params)
  } catch {
    return buildFallbackMessage(params)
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
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  const followupIds = Array.isArray(body.followupIds) ? body.followupIds.filter(Boolean).slice(0, 50) : []

  const headers = {
    Authorization: `Bearer ${admin.token}`,
    apikey: supabaseAnonKey,
    'Content-Type': 'application/json',
  }

  const queryUrl =
    followupIds.length > 0
      ? `${supabaseUrl}/rest/v1/ai_followups?id=in.(${followupIds.map(encodeURIComponent).join(',')})&status=eq.scheduled&select=*,profiles!ai_followups_user_id_fkey(full_name)`
      : `${supabaseUrl}/rest/v1/ai_followups?status=eq.scheduled&scheduled_for=lte.${encodeURIComponent(new Date().toISOString())}&select=*,profiles!ai_followups_user_id_fkey(full_name)&order=scheduled_for.asc&limit=40`

  const dueResp = await fetch(queryUrl, { headers })
  const dueRows = dueResp.ok ? await dueResp.json() : []

  let dispatched = 0
  for (const row of dueRows) {
    const fullName = String(row?.profiles?.full_name || '').trim()
    const firstName = fullName.split(/\s+/)[0] || 'صديقنا'
    const sentMessage =
      String(row.sent_message || '').trim() ||
      (await generateHumanMessage(apiKey, {
        firstName,
        kind: row.kind,
        topic: String(row.topic || '').trim(),
        customInstruction: String(row.custom_instruction || '').trim(),
      }))

    const msgResp = await fetch(`${supabaseUrl}/rest/v1/support_messages`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({
        student_id: row.user_id,
        sender_id: admin.uid,
        sender_role: 'admin',
        body: sentMessage,
        is_read_by_admin: true,
        is_read_by_student: false,
      }),
    })

    if (msgResp.ok) {
      await fetch(`${supabaseUrl}/rest/v1/ai_followups?id=eq.${encodeURIComponent(row.id)}`, {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          status: 'sent',
          sent_message: sentMessage,
          sent_at: new Date().toISOString(),
        }),
      })
      dispatched += 1
    }
  }

  return res.status(200).json({ dispatched, geminiConfigured: Boolean(apiKey) })
}
