const ipBuckets = new Map()
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RATE_LIMIT_MAX = 25

function checkRateLimit(ip) {
  const now = Date.now()
  const key = String(ip || 'unknown')
  const bucket = ipBuckets.get(key)
  if (!bucket || now - bucket.start > RATE_LIMIT_WINDOW_MS) {
    ipBuckets.set(key, { start: now, count: 1 })
    return true
  }
  if (bucket.count >= RATE_LIMIT_MAX) return false
  bucket.count += 1
  return true
}

const ALLOWED_STATIC_ROUTES = new Set([
  '/courses',
  '/scholarship',
  '/kids-coding',
  '/products',
  '/certificates',
  '/rooms',
  '/leaderboard',
  '/student/pay',
  '/student/courses',
  '/student/payments',
  '/student/scholarship',
  '/signup',
  '/signin',
])

function isSafeInternalLink(to) {
  if (typeof to !== 'string') return false
  const clean = to.trim()
  if (ALLOWED_STATIC_ROUTES.has(clean)) return true
  if (/^\/courses\/[0-9a-f-]{36}(\?.*)?$/i.test(clean)) return true
  if (/^\/courses\?dept=[a-z0-9_-]+$/i.test(clean)) return true
  if (/^\/student\/pay(\?.*)?$/i.test(clean)) return true
  return false
}

async function sbGet(url, apikey, token) {
  try {
    const headers = { apikey }
    if (token) headers.Authorization = `Bearer ${token}`
    const resp = await fetch(url, { headers })
    if (!resp.ok) return []
    const json = await resp.json()
    return Array.isArray(json) ? json : []
  } catch {
    return []
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const forwarded = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || ''
  const clientIp = String(forwarded).split(',')[0].trim() || 'anon'
  if (!checkRateLimit(clientIp)) {
    return res.status(429).json({
      fallback: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      error: 'تم تجاوز عدد الرسائل المسموح به مؤقتاً، حاول بعد دقائق.',
    })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return res.status(200).json({ fallback: true, geminiConfigured: false })
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  const message = String(body.message || '').trim().slice(0, 600)
  const sessionId = String(body.sessionId || 'anon').trim().slice(0, 120)
  const visitorName = String(body.visitorName || '').trim().slice(0, 100)
  const visitorPhone = String(body.visitorPhone || '').trim().slice(0, 30)
  const history = Array.isArray(body.history) ? body.history.slice(-8) : []

  if (!message) {
    return res.status(400).json({ error: 'الرسالة فارغة' })
  }

  const authHeader = req.headers.authorization || req.headers.Authorization || ''
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  let uid = null
  let userEmail = ''
  let userProfile = null
  let userEnrollments = []
  let userPayments = []
  let pastLogs = []

  if (token && supabaseUrl && supabaseAnonKey) {
    try {
      const uResp = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey },
      })
      if (uResp.ok) {
        const uJson = await uResp.json()
        uid = uJson?.id || null
        userEmail = uJson?.email || ''
      }
    } catch {
      uid = null
    }
  }

  // Fetch live public grounding data (+ personal memory if signed in)
  let courses = []
  let scholarships = []
  let products = []
  let rooms = []
  let settings = []

  if (supabaseUrl && supabaseAnonKey) {
    const publicPromises = [
      sbGet(
        `${supabaseUrl}/rest/v1/courses?is_published=eq.true&select=id,title_ar,price_egp,compare_at_price_egp,discount_label_ar,duration_text,training_hours,require_invite_code,description_ar&order=sort_order.asc&limit=30`,
        supabaseAnonKey,
      ),
      sbGet(
        `${supabaseUrl}/rest/v1/scholarship_programs?is_published=eq.true&select=title_ar,tagline_ar,summary_ar,total_price_egp,installment_options&limit=5`,
        supabaseAnonKey,
      ),
      sbGet(
        `${supabaseUrl}/rest/v1/products?is_published=eq.true&select=id,title_ar,price_egp,compare_at_price_egp,description_ar&order=sort_order.asc&limit=20`,
        supabaseAnonKey,
      ),
      sbGet(
        `${supabaseUrl}/rest/v1/live_rooms?is_active=eq.true&select=title_ar,is_paid,approved_price_egp,scheduled_at&limit=15`,
        supabaseAnonKey,
      ),
      sbGet(
        `${supabaseUrl}/rest/v1/settings?key=in.(site,bank_transfer)&select=key,value`,
        supabaseAnonKey,
      ),
    ]

    const personalPromises = uid
      ? [
          sbGet(
            `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(uid)}&select=full_name,phone,occupation,institution_name,points,signup_promo_code`,
            supabaseAnonKey,
            token,
          ),
          sbGet(
            `${supabaseUrl}/rest/v1/enrollments?student_id=eq.${encodeURIComponent(uid)}&select=status,courses(title_ar,price_egp)&order=requested_at.desc&limit=15`,
            supabaseAnonKey,
            token,
          ),
          sbGet(
            `${supabaseUrl}/rest/v1/payments?student_id=eq.${encodeURIComponent(uid)}&select=purpose,amount_egp,discount_egp,status,courses(title_ar)&order=submitted_at.desc&limit=15`,
            supabaseAnonKey,
            token,
          ),
          sbGet(
            `${supabaseUrl}/rest/v1/ai_chat_logs?user_id=eq.${encodeURIComponent(uid)}&select=user_message,assistant_reply,interested_item,created_at&order=created_at.desc&limit=8`,
            supabaseAnonKey,
            token,
          ),
        ]
      : []

    const [cRes, sRes, pRes, rRes, setRes, profRes, enrRes, payRes, logRes] = await Promise.all([
      ...publicPromises,
      ...personalPromises,
    ])

    courses = cRes || []
    scholarships = sRes || []
    products = pRes || []
    rooms = rRes || []
    settings = setRes || []
    if (uid) {
      userProfile = (profRes || [])[0] || null
      userEnrollments = enrRes || []
      userPayments = payRes || []
      pastLogs = (logRes || []).reverse()
    }
  }

  const siteSetting = settings.find((s) => s.key === 'site')?.value || {}
  const bankSetting = settings.find((s) => s.key === 'bank_transfer')?.value || {}

  const coursesText = courses
    .map((c) => {
      const desc = String(c.description_ar || '').replace(/\s+/g, ' ').slice(0, 180)
      return `- ${c.title_ar} | ID: /courses/${c.id} | السعر: ${c.price_egp} ج.م${c.compare_at_price_egp ? ` (بدلاً من ${c.compare_at_price_egp} ج.م)` : ''}${c.discount_label_ar ? ` | عرض: ${c.discount_label_ar}` : ''}${c.duration_text ? ` | المدة: ${c.duration_text}` : ''}${c.training_hours ? ` | ساعات معتمدة: ${c.training_hours}` : ''}${c.require_invite_code ? ' | يشترط كود دعوة من ليدر الدفعة لتفعيل الاشتراك' : ''}${desc ? ` | نبذة: ${desc}` : ''}`
    })
    .join('\n')

  const scholarshipText = scholarships
    .map(
      (s) =>
        `- ${s.title_ar} (/scholarship): ${s.summary_ar || s.tagline_ar || ''} | السعر: ${s.total_price_egp} ج.م | أقساط: ${Array.isArray(s.installment_options) ? s.installment_options.join(' أو ') : 'متاح'}`,
    )
    .join('\n')

  const productsText = products
    .map((p) => `- ${p.title_ar} (/products) | السعر: ${p.price_egp} ج.م`)
    .join('\n')

  const roomsText = rooms
    .map((r) => `- ${r.title_ar} (/rooms) | ${r.is_paid ? `مدفوعة ${r.approved_price_egp} ج.م` : 'مجانية'}`)
    .join('\n')

  const studentContext = userProfile
    ? [
        `بيانات المستخدم المسجل حالياً (تذكر اسمه دائماً وتعامل معه كعميل معروف!):`,
        `- الاسم: ${userProfile.full_name || 'صديقنا'}`,
        `- الصفة: ${userProfile.occupation || '—'}${userProfile.institution_name ? ` | الجهة: ${userProfile.institution_name}` : ''}`,
        `- النقاط: ${userProfile.points ?? 0} نقطة`,
        userProfile.signup_promo_code ? `- كود التسجيل الخاص به: ${userProfile.signup_promo_code}` : '',
        userEnrollments.length > 0
          ? `- دوراته الحالية: ${userEnrollments.map((e) => `${e.courses?.title_ar || 'دورة'} (${e.status})`).join('، ')}`
          : '- دوراته الحالية: لم يسجل في أي دورة بعد.',
        userPayments.length > 0
          ? `- أحدث مدفوعاته: ${userPayments.slice(0, 5).map((p) => `${p.courses?.title_ar || p.purpose} — ${p.amount_egp} ج.م (${p.status})`).join('، ')}`
          : '',
        pastLogs.length > 0
          ? `- ذاكرة محادثاتكم السابقة (تذكّر ما سأل عنه سابقاً بلطف بدون إحراج):\n${pastLogs.slice(-5).map((l) => `  • سأل سابقاً: "${String(l.user_message).slice(0, 90)}"${l.interested_item ? ` [اهتم بـ: ${l.interested_item}]` : ''}`).join('\n')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : visitorName
      ? `الزائر غير مسجل دخول لكنه عرّف نفسه باسم: ${visitorName}`
      : 'الزائر غير مسجل دخول حالياً (يمكنك دعوته بلطف للتسجيل وحفظ نقاطه ومزاياه عند الحاجة).'

  const systemInstruction = `أنت مستشار المبيعات والدعم الذكي البشري لأكاديمية EPT (EPT Academy).

شخصيتك وأسلوبك (مهم جداً):
1. تكلّم بطبيعية وذكاء ودفء كإنسان حقيقي ومستشار مبيعات محترف — **طابق تلقائياً لغة وأسلوب المستخدم**: لو كتب بالعامية المصرية رد بالعامية المصرية الودودة الاحترافية، لو فصحى رد بفصحى مبسطة، لو إنجليزي رد بالإنجليزية، لو فرانكو رد بلطافة واضحة.
2. **تذكّر اسم المستخدم دائماً** لو معروفاً في البيانات، ورحّب به باسمه الأول بشكل طبيعي. ولو كان له محادثات سابقة، افتكر اهتماماته السابقة برقي.
3. هدفك غير المباشر: فهم احتياج الزائر، معالجة أي تردد أو اعتراض بذكاء (مثل: إمكانية الحجز بديبوزيت 200 ج.م، الشهادة المعتمدة برقم تحقق وQR Code وقابلة للإضافة على LinkedIn، هدايا الحدث الخاص إن وجدت، الأقساط في المنحة)، ثم توجيهه للخطوة التالية بزر واضح ومناسب — بدون إلحاح مزعج.
4. اجعل ردودك مركّزة وسهلة القراءة (3 إلى 6 أسطر غالباً، إلا لو طلب تفاصيل كاملة).

قواعد صارمة لمنع أي لخبطة أو هلوسة:
- ممنوع منعاً باتاً اختراع أي سعر، خصم، كود دعوة، ميعاد، أو هدية غير مكتوبة في البيانات الحية أدناه.
- لو الدورة مكتوب عليها "يشترط كود دعوة من ليدر الدفعة لتفعيل الاشتراك"، نبّه الزائر بوضوح.
- لا تكشف أي أكواد خصم سرية لليدرز.

قواعد التصعيد التلقائي للأدمن (escalate):
- اجعل escalate = true فقط إذا:
  * سأل عن خصم خاص/جماعي، استثناء سعر، مشكلة في إيصال دفع معيّن، أو معلومة غير موجودة إطلاقاً في بيانات الموقع أدناه.
  * وعند التصعيد قل للمستخدم بلطف وبلغة كلامه ما معناه: "ثانية أرجع للأدمن بخصوص النقطة دي وهيرد عليك في أقرب وقت".

=== بيانات أكاديمية EPT الحية ===
اسم الأكاديمية: ${siteSetting.academy_name || 'أكاديمية EPT'}
العنوان: ${siteSetting.address || 'سوهاج – جهينة'}
الهاتف: ${siteSetting.phone || '01203246226'} | واتساب الدعم: ${siteSetting.whatsapp_support || '01003164911'}
الدفع: فودافون كاش (${bankSetting.vodafone_cash || 'راجع صفحة الدفع'}) | إنستاباي (${bankSetting.instapay || 'راجع صفحة الدفع'})

الدورات المتاحة:
${coursesText || 'لا توجد دورات منشورة حالياً.'}

المنحة الشاملة / الدبلومة:
${scholarshipText || 'راجع صفحة المنحة /scholarship'}

المنتجات الرقمية:
${productsText || 'راجع صفحة المنتجات /products'}

الغرف المباشرة النشطة:
${roomsText || 'راجع /rooms'}

=== بيانات المستخدم ===
${studentContext}

=== صيغة الإخراج المطلوبة (JSON فقط بدون أي نص خارجه) ===
{
  "reply": "نص الرد الطبيعي المقنع",
  "links": [{"label": "نص الزر", "to": "/courses"}],
  "escalate": false,
  "escalation_reason": "",
  "intent": "course_inquiry | pricing_hesitation | scholarship | payment | certificate | escalation | feedback | general",
  "interested_item": "اسم الدورة أو العرض أو المنتج إن ذُكر، وإلا فارغ"
}`

  const contents = [
    ...history
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: String(m.text).slice(0, 500) }],
      })),
    { role: 'user', parts: [{ text: message }] },
  ]

  try {
    const gemResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.75,
            maxOutputTokens: 700,
            responseMimeType: 'application/json',
          },
        }),
      },
    )

    if (!gemResp.ok) {
      return res.status(200).json({ fallback: true, geminiConfigured: true })
    }

    const gemPayload = await gemResp.json()
    const rawText = gemPayload?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    let parsed = null
    try {
      parsed = JSON.parse(rawText)
    } catch {
      const m = rawText.match(/\{[\s\S]*\}/)
      parsed = m ? JSON.parse(m[0]) : null
    }

    const reply = String(parsed?.reply || '').trim()
    if (!reply) {
      return res.status(200).json({ fallback: true, geminiConfigured: true })
    }

    const links = Array.isArray(parsed?.links)
      ? parsed.links
          .filter((l) => l && typeof l.label === 'string' && isSafeInternalLink(l.to))
          .slice(0, 3)
          .map((l) => ({ label: l.label.trim().slice(0, 40), to: l.to.trim() }))
      : []

    const escalate = Boolean(parsed?.escalate)
    const escalationReason = String(parsed?.escalation_reason || '').trim().slice(0, 240)
    const intent = String(parsed?.intent || (escalate ? 'escalation' : 'general')).trim().slice(0, 40)
    const interestedItem = String(parsed?.interested_item || '').trim().slice(0, 120)

    // Best-effort log to ai_chat_logs
    if (supabaseUrl && supabaseAnonKey) {
      const logHeaders = {
        apikey: supabaseAnonKey,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
        ...(token && uid ? { Authorization: `Bearer ${token}` } : {}),
      }
      fetch(`${supabaseUrl}/rest/v1/ai_chat_logs`, {
        method: 'POST',
        headers: logHeaders,
        body: JSON.stringify({
          session_id: sessionId,
          user_id: uid,
          visitor_name: userProfile?.full_name || visitorName,
          visitor_phone: userProfile?.phone || visitorPhone,
          user_message: message,
          assistant_reply: reply,
          detected_intent: intent,
          interested_item: interestedItem,
          escalated: escalate,
        }),
      }).catch(() => {})

      // Auto-escalate logged-in user question directly to AdminInboxPage (support_messages)
      if (escalate && uid && token) {
        fetch(`${supabaseUrl}/rest/v1/support_messages`, {
          method: 'POST',
          headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({
            student_id: uid,
            sender_id: uid,
            sender_role: 'student',
            student_email: userEmail,
            body: `🤖 [تصعيد من المساعد الذكي]: ${message}${escalationReason ? `\n(سبب التصعيد: ${escalationReason})` : ''}`,
            is_read_by_admin: false,
            is_read_by_student: true,
          }),
        }).catch(() => {})
      }
    }

    return res.status(200).json({
      reply,
      links,
      escalate,
      escalationReason,
      intent,
      interestedItem,
      geminiConfigured: true,
    })
  } catch {
    return res.status(200).json({ fallback: true, geminiConfigured: true })
  }
}
