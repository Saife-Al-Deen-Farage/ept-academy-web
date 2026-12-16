import { useEffect, useState } from 'react'
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function InstallAppButton({
  variant = 'gold',
  size = 'sm',
  label = 'تحميل التطبيق',
  className = '',
}: {
  variant?: 'primary' | 'gold' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  label?: string
  className?: string
}) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setInstalled(true)
    }
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    const onAppInstalled = () => {
      setInstalled(true)
      setDeferredPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  async function handleClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      if (choice.outcome === 'accepted') {
        setInstalled(true)
      }
      setDeferredPrompt(null)
      return
    }
    setHelpOpen(true)
  }

  if (installed) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
        <CheckCircle2 className="h-4 w-4" />
        التطبيق مثبّت
      </span>
    )
  }

  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={handleClick} className={className}>
        <Download className="h-4 w-4" />
        <span>{label}</span>
      </Button>

      {helpOpen && (
        <div
          onClick={() => setHelpOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl border border-gold-200 bg-white p-6 text-right shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-navy-900 text-gold-400">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-navy-950">تثبيت تطبيق أكاديمية EPT</h3>
                  <p className="text-xs text-navy-500">يعمل على Android و iPhone والكمبيوتر بدون مساحة تخزين كبيرة</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-lg p-1 text-navy-400 hover:bg-navy-50 hover:text-navy-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-navy-800">
              <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3.5 space-y-1">
                <p className="font-bold text-navy-950">📱 على هواتف Android (Chrome):</p>
                <p>اضغط على قائمة المتصفح (⋮) بالأعلى ثم اختر <strong>"تثبيت التطبيق"</strong> أو <strong>"الإضافة إلى الشاشة الرئيسية"</strong>.</p>
              </div>
              <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3.5 space-y-1">
                <p className="font-bold text-navy-950 flex items-center gap-1.5">
                  🍎 على هواتف iPhone / iPad (Safari):
                </p>
                <p className="flex flex-wrap items-center gap-1">
                  اضغط على زر المشاركة <Share className="inline h-3.5 w-3.5 text-navy-700" /> أسفل الشاشة ثم اختر{' '}
                  <strong>"إضافة إلى الشاشة الرئيسية" (Add to Home Screen)</strong>.
                </p>
              </div>
              <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3.5 space-y-1">
                <p className="font-bold text-navy-950">💻 على الكمبيوتر (Chrome / Edge):</p>
                <p>اضغط على أيقونة التثبيت في شريط العنوان بالأعلى لتشغيل الأكاديمية كتطبيق مستقل.</p>
              </div>
            </div>

            <Button type="button" variant="gold" className="w-full" onClick={() => setHelpOpen(false)}>
              حسناً، فهمت
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
