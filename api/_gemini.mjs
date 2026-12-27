const MODELS_CACHE_TTL_MS = 30 * 60 * 1000
const FALLBACK_MODELS = [
  'gemini-flash-latest',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
  'gemini-pro-latest',
]

const modelsCache = new Map()

function modelKeySuffix(apiKey) {
  const s = String(apiKey || '')
  return s.length > 8 ? s.slice(-8) : s
}

function scoreModel(name) {
  const n = String(name || '').toLowerCase()
  // Prefer stable rolling aliases and newest flash models with higher quotas
  if (n === 'gemini-flash-latest') return 1000
  if (n === 'gemini-flash-lite-latest') return 920
  if (/^gemini-3(\.\d+)?-flash/.test(n)) return n.includes('lite') ? 940 : 980
  if (/^gemini-2\.5-flash/.test(n)) return n.includes('lite') ? 870 : 950
  if (/^gemini-\d+(\.\d+)?-flash/.test(n)) {
    const verMatch = n.match(/^gemini-(\d+(?:\.\d+)?)/)
    const ver = verMatch ? Number(verMatch[1]) : 0
    return 700 + Math.round(ver * 30) + (n.includes('lite') ? -10 : 10)
  }
  if (n === 'gemini-pro-latest') return 650
  if (/^gemini-3(\.\d+)?-pro/.test(n)) return 640
  if (/^gemini-2\.5-pro/.test(n)) return 620
  if (/^gemini-\d+(\.\d+)?-pro/.test(n)) return 550
  return 400
}

export async function getAvailableGeminiModels(apiKey) {
  const cacheKey = modelKeySuffix(apiKey)
  const cached = modelsCache.get(cacheKey)
  if (cached && Date.now() - cached.at < MODELS_CACHE_TTL_MS && cached.models.length > 0) {
    return cached.models
  }

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`,
    )
    if (!resp.ok) {
      return FALLBACK_MODELS
    }
    const data = await resp.json().catch(() => ({}))
    const rawModels = Array.isArray(data?.models) ? data.models : []
    const excludedRe = /embedding|imagen|veo|tts|audio|live|robotics|computer-use|aqa|bisection|learnlm|vision|gemma|nano/i

    const discovered = rawModels
      .filter((m) => {
        const methods = Array.isArray(m?.supportedGenerationMethods) ? m.supportedGenerationMethods : []
        const fullName = String(m?.name || '')
        if (!methods.includes('generateContent')) return false
        if (!/^models\/gemini-/i.test(fullName)) return false
        if (excludedRe.test(fullName)) return false
        return true
      })
      .map((m) => String(m.name).replace(/^models\//i, '').trim())
      .filter(Boolean)

    // Deduplicate and rank best chat models first
    const unique = Array.from(new Set(discovered)).sort((a, b) => scoreModel(b) - scoreModel(a))
    const finalList = unique.length > 0 ? unique : FALLBACK_MODELS

    modelsCache.set(cacheKey, { at: Date.now(), models: finalList })
    return finalList
  } catch {
    return FALLBACK_MODELS
  }
}

export function extractCandidateText(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts
  if (!Array.isArray(parts) || parts.length === 0) return ''
  const nonThought = parts
    .filter((p) => p && typeof p.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim()
  if (nonThought) return nonThought
  return parts
    .filter((p) => p && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim()
}

export function parseJsonFromText(rawText) {
  const clean = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  if (!clean) return null
  try {
    return JSON.parse(clean)
  } catch {
    const match = clean.match(/\{[\s\S]*\}/)
    if (!match) return null
    try {
      return JSON.parse(match[0])
    } catch {
      return null
    }
  }
}

export async function generateGeminiContent({
  apiKey,
  systemInstruction,
  contents,
  jsonMode = false,
  temperature = 0.75,
  maxOutputTokens = 2048,
}) {
  if (!apiKey) {
    return { text: '', modelUsed: null, error: 'MISSING_API_KEY' }
  }

  const models = (await getAvailableGeminiModels(apiKey)).slice(0, 6)
  const errors = []

  for (const model of models) {
    try {
      const generationConfig = {
        temperature,
        maxOutputTokens,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      }
      const reqBody = {
        ...(systemInstruction
          ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
          : {}),
        contents,
        generationConfig,
      }

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reqBody),
        },
      )

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}))
        const errMsg = String(errBody?.error?.message || '').replace(/\s+/g, ' ').slice(0, 90)
        errors.push(`${model}:${resp.status}(${errMsg})`)
        // Invalid API key / permission error won't improve by trying another model
        if (resp.status === 401 || resp.status === 403) {
          break
        }
        continue
      }

      const payload = await resp.json().catch(() => null)
      const text = extractCandidateText(payload)
      if (!text) {
        const finishReason = payload?.candidates?.[0]?.finishReason || 'EMPTY'
        errors.push(`${model}:EMPTY(${finishReason})`)
        continue
      }

      return { text, modelUsed: model, error: null }
    } catch (e) {
      errors.push(`${model}:FETCH(${String(e?.message || e).slice(0, 50)})`)
    }
  }

  return {
    text: '',
    modelUsed: null,
    error: errors.length > 0 ? errors.slice(0, 3).join(' | ') : 'GEMINI_ALL_MODELS_FAILED',
  }
}
