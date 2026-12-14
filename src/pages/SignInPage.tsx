import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { getErrorMessage } from '@/lib/utils'

export function SignInPage() {
  const { signIn, signInWithOAuth } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signIn(email, password)
      navigate('/student/courses')
    } catch (err) {
      setError(getErrorMessage(err, 'تعذر تسجيل الدخول'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Card className="space-y-5">
        <h1 className="text-xl font-bold text-navy-900">تسجيل الدخول</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="البريد الإلكتروني"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
          />
          <Input
            label="كلمة المرور"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            dir="ltr"
          />
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
            دخول
          </Button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-navy-100" />
          <span className="mx-3 text-xs text-navy-400">أو الدخول السريع</span>
          <div className="flex-grow border-t border-navy-100" />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => signInWithOAuth('google').catch((e) => setError(getErrorMessage(e)))}
          >
            الدخول عبر Gmail
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => signInWithOAuth('facebook').catch((e) => setError(getErrorMessage(e)))}
          >
            الدخول عبر Facebook
          </Button>
        </div>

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
