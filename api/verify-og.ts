function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export default async function handler(req: any, res: any) {
  const code = String(req.query?.code || '').trim().toUpperCase()
  const supabaseUrl = process.env.VITE_SUPABASE_URL || ''
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || ''

  let title = 'أكاديمية EPT | شهادة معتمدة'
  let description = 'شهادة تدريبية معتمدة وموثقة برمز QR Code من أكاديمية EPT — الإنجليزية والتكنولوجيا.'
  let ogImage = 'https://www.eptacademy.site/cert-templates/5-ept-tech-official.jpg'
  const pageUrl = code
    ? `https://www.eptacademy.site/verify/${encodeURIComponent(code)}`
    : 'https://www.eptacademy.site/certificates'

  if (code && supabaseUrl && anonKey) {
    try {
      const headers = {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      }
      const certRes = await fetch(
        `${supabaseUrl}/rest/v1/certificates?cert_code=eq.${encodeURIComponent(code)}&select=title_ar,holder_name,cert_code,template_snapshot,template_id&limit=1`,
        { headers },
      )
      if (certRes.ok) {
        const rows = (await certRes.json()) as Array<{
          title_ar?: string
          holder_name?: string
          cert_code?: string
          template_id?: string | null
          template_snapshot?: { bg_image_path?: string | null } | null
        }>
        const cert = rows[0]
        if (cert) {
          title = `${cert.title_ar || 'شهادة معتمدة'} — ${cert.holder_name || ''} | أكاديمية EPT`
          description = `شهادة معتمدة برمز تحقق ${cert.cert_code || code} — اضغط لعرض الشهادة والتحقق منها.`
          let bgPath = cert.template_snapshot?.bg_image_path || null
          if (!bgPath && cert.template_id) {
            const tplRes = await fetch(
              `${supabaseUrl}/rest/v1/certificate_templates?id=eq.${encodeURIComponent(cert.template_id)}&select=bg_image_path&limit=1`,
              { headers },
            )
            if (tplRes.ok) {
              const tpls = (await tplRes.json()) as Array<{ bg_image_path?: string | null }>
              bgPath = tpls[0]?.bg_image_path || null
            }
          }
          if (bgPath) {
            ogImage = /^https?:\/\//.test(bgPath)
              ? bgPath
              : `${supabaseUrl}/storage/v1/object/public/public-media/${bgPath}`
          }
        }
      }
    } catch {
      // fall back to default OG tags
    }
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300')
  res.status(200).send(`<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${esc(pageUrl)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${esc(ogImage)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(ogImage)}" />
  </head>
  <body>
    <p>${esc(title)}</p>
  </body>
</html>`)
}
