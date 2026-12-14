import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { OAuthButtons } from '@/components/OAuthButtons'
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
