import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { db } from './lib'

export default function ImpactShareAccess() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [message, setMessage] = useState('جارٍ التحقق من رابط الدعوة…')
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    async function enter() {
      const token = params.get('token')
      if (!db || !token || !/^[a-f0-9]{64}$/i.test(token)) {
        if (alive) setError('رابط الدخول غير صالح أو غير مكتمل.')
        return
      }

      try {
        let { data: sessionData } = await db.auth.getSession()
        let session = sessionData?.session

        if (session?.user?.id) {
          const { data: alreadyAllowed } = await db.rpc('is_active_impact_member')
          if (alreadyAllowed === true) {
            if (alive) navigate('/impact', { replace: true })
            return
          }
        }

        if (!session?.user?.is_anonymous) {
          if (session) await db.auth.signOut()
          const { data, error: signInError } = await db.auth.signInAnonymously()
          if (signInError || !data?.session) throw new Error('تعذر إنشاء جلسة دخول مؤقتة. قد تحتاج خدمة الدخول بالرابط إلى التفعيل.')
          session = data.session
        }

        const { data: redeemed, error: redeemError } = await db.rpc('redeem_impact_share_token', { p_token: token })
        if (redeemError || redeemed !== true) throw new Error('انتهت صلاحية الرابط أو تم إيقافه. تواصلي مع فريق نهج للحصول على رابط جديد.')

        const { data: allowed, error: accessError } = await db.rpc('is_active_impact_member')
        if (accessError || allowed !== true) throw new Error('تم التحقق من الرابط، لكن تعذر تأكيد صلاحية الوصول.')

        if (alive) navigate('/impact', { replace: true })
      } catch (err) {
        if (alive) setError(err.message || 'تعذر فتح المنظومة. حاولي مرة أخرى.')
      }
    }
    enter()
    return () => { alive = false }
  }, [navigate, params])

  return (
    <main className="impact-page">
      <section className="impact-chat-card center">
        <span className="eyebrow">NAHJ · IMPACT & SUSTAINABILITY</span>
        <h1>الدخول إلى منظومة أثَر وبقاء</h1>
        {error ? <div className="impact-error" role="alert">{error}</div> : <p>{message}</p>}
        {error && <button className="btn" type="button" onClick={() => window.location.reload()}>إعادة المحاولة</button>}
      </section>
    </main>
  )
}
