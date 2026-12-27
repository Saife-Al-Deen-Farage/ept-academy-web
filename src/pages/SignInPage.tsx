import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { OAuthButtons } from '@/components/OAuthButtons'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { supabase } from '@/lib/supabase'
import { getErrorMessage } from '@/lib/utils'

function translateAuthError(msg: string): string {
  const lower = msg.toLowerCase()
  if (lower.includes('invalid login credentials')) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
  if (lower.includes('email not confirmed')) return 'يرجى تأكيد بريدك الإلكتروني أولاً عبر الرسالة المرسلة لك'
  if (lower.includes('rate limit')) return 'تم تجاوز الحد المؤقت لمحاولات الدخول، انتظر قليلاً ثم أعد المحاولة'
  return msg
}

export function SignInPage() {
  const { user, profile, signIn, signInWithOAuth } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [resetMsg, setResetMsg] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user && profile) {
      navigate(profile.role === 'admin' ? '/admin' : '/student/courses', { replace: true })
    }
  }, [user, profile, navigate])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setResetMsg('')
    setLoading(true)
    try {
      await signIn(email, password)
    } catch (err) {
      setError(translateAuthError(getErrorMessage(err, 'تعذر تسجيل الدخول')))
    } finally {
      setLoading(false)
    }
  }

  async function handleForgotPassword() {
    setError('')
    setResetMsg('')
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('اكتب بريدك الإلكتروني أولاً ثم اضغط "نسيت كلمة المرور؟"')
      return
    }
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/student/profile`,
      })
      if (resetErr) throw resetErr
      setResetMsg('تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.')
    } catch (err) {
      setError(translateAuthError(getErrorMessage(err, 'تعذر إرسال رابط استعادة كلمة المرور')))
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Card className="space-y-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <img
            src="/brand/ept-academy-logo.png"
            alt="EPT Academy"
            className="h-16 w-auto sm:h-20 object-contain"
          />
          <h1 className="text-xl font-bold text-navy-900">تسجيل الدخول</h1>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="البريد الإلكتروني"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
          />
          <div className="space-y-1">
            <Input
              label="كلمة المرور"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              dir="ltr"
            />
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-xs font-semibold text-navy-700 hover:underline"
            >
              نسيت كلمة المرور؟
            </button>
          </div>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          {resetMsg && <p className="text-sm text-emerald-700">{resetMsg}</p>}
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
            <Mail className="h-4 w-4" />
            دخول بالبريد الإلكتروني
          </Button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-navy-100" />
          <span className="mx-3 text-xs text-navy-400">أو الدخول السريع</span>
          <div className="flex-grow border-t border-navy-100" />
        </div>

        <OAuthButtons
          mode="signin"
          onSelect={(provider) => signInWithOAuth(provider).catch((e) => setError(getErrorMessage(e)))}
        />

        <p className="text-center text-sm text-navy-600">
          ليس لديك حساب؟{' '}
          <Link to="/signup" className="font-semibold text-navy-800 hover:underline">
            إنشاء حساب جديد
          </Link>
        </p>
      </Card>
    </div>
  )
}
