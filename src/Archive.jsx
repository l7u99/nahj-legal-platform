
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, ready } from './lib'

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

export default function Archive() {
  const [rows, setRows] = useState([])
  const [selectedSet, setSelectedSet] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    if (!ready) {
      setLoading(false)
      setErrorMessage('المنصة قيد التجهيز.')
      return
    }

    async function loadArchive() {
      const { data, error } = await db
        .from('archived_question_answers')
        .select('*')
        .order('set_created_at', { ascending: false })
        .order('question_position', { ascending: true })

      if (error) {
        console.error('Archive error:', error)
        setErrorMessage('تعذر تحميل أرشيف الأسئلة.')
        setLoading(false)
        return
      }

      setRows(data || [])
      setLoading(false)
    }

    loadArchive()
  }, [])

  const sets = useMemo(() => {
    const grouped = new Map()

    rows.forEach(row => {
      if (!grouped.has(row.set_id)) {
        grouped.set(row.set_id, {
          id: row.set_id,
          title: row.set_title,
          description: row.set_description,
          created_at: row.set_created_at,
          questions: [],
          participation_count: row.set_participation_count || 0,
          average_score: row.set_average_score
        })
      }

      grouped.get(row.set_id).questions.push(row)
    })

    return Array.from(grouped.values())
  }, [rows])

  const numberedSets = sets.map((set, index) => ({ ...set, issueNumber: sets.length - index }))
  const normalizedSearch = searchTerm.trim().toLowerCase()
  const filteredSets = numberedSets.filter(set =>
    !normalizedSearch ||
    (set.title || '').toLowerCase().includes(normalizedSearch) ||
    String(set.issueNumber).includes(normalizedSearch) ||
    `العدد ${set.issueNumber}`.includes(normalizedSearch)
  )
  const activeSet = sets.find(set => set.id === selectedSet)

  return (
    <div className="site">
      <header>
        <Link to="/" className="brand">
          <img
            src={`${import.meta.env.BASE_URL}nahj-logo.png`}
            alt="شعار نهج القانوني"
            style={{
              width: 76,
              height: 76,
              objectFit: 'contain',
              borderRadius: 12
            }}
          />
          <span>
            نهج القانوني
            <small>المعرفة القانونية تبدأ بسؤال</small>
          </span>
        </Link>

        <nav>
          <Link to="/">الرئيسية</Link>
          <Link to="/admin">دخول المسؤولين</Link>
        </nav>
      </header>

      <main className="narrow">
        <section className="hero">
          <small>NAHJ LEGAL · ARCHIVE</small>
          <h1>أرشيف الأسئلة الأسبوعية</h1>
          <p>
            عُد إلى الأسئلة السابقة، واطّلع على الإجابات الصحيحة
            وتفسيراتها ومصادرها النظامية.
          </p>
        </section>

        {loading ? (
          <section className="card">جارٍ تحميل الأرشيف…</section>
        ) : errorMessage ? (
          <section className="card">
            <div className="note">{errorMessage}</div>
          </section>
        ) : activeSet ? (
          <>
            <section className="card">
              <button
                className="btn secondary"
                onClick={() => setSelectedSet(null)}
              >
                ← العودة إلى الأرشيف
              </button>

              <h2>{activeSet.title}</h2>
              {activeSet.description && <p>{activeSet.description}</p>}
              <small className="muted">
                {formatDate(activeSet.created_at)}
              </small>
            </section>

            {activeSet.questions.map((question, index) => (
              <article className="card review" key={question.question_id}>
                <small className="gold">السؤال {index + 1}</small>
                <h3>{question.question_body}</h3>

                <div className="note">
                  <strong>الإجابة الصحيحة</strong>
                  <p>{question.correct_answer}</p>
                </div>

                {question.explanation && (
                  <>
                    <h4>تفسير الإجابة</h4>
                    <p>{question.explanation}</p>
                  </>
                )}

                {(question.law_name || question.article_number) && (
                  <p>
                    <strong>المرجع النظامي: </strong>
                    {question.law_name || ''}
                    {question.article_number
                      ? ` — ${question.article_number}`
                      : ''}
                  </p>
                )}

                {question.source_url && (
                  <a
                    href={question.source_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    الاطلاع على المصدر الرسمي ←
                  </a>
                )}
              </article>
            ))}
          </>
        ) : sets.length ? (
          <section className="card">
            <h2>الأعداد السابقة</h2>
            <input
              type="search"
              value={searchTerm}
              onChange={event => setSearchTerm(event.target.value)}
              placeholder="ابحث برقم العدد أو عنوانه…"
              aria-label="البحث في أرشيف الأسئلة"
              style={{ width: '100%', boxSizing: 'border-box', margin: '12px 0 16px' }}
            />

            {filteredSets.length ? filteredSets.map((set) => (
              <button
                type="button"
                className="leader"
                key={set.id}
                onClick={() => setSelectedSet(set.id)}
                style={{
                  width: '100%',
                  border: 0,
                  textAlign: 'right',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12
                }}
              >
                <span>
                  <strong>العدد {set.issueNumber} · {set.title}</strong>
                  <small className="muted" style={{ display: 'block' }}>
                    {formatDate(set.created_at)} · {set.questions.length} أسئلة · {Number(set.participation_count).toLocaleString('ar-SA')} مشاركة{set.average_score !== null && set.average_score !== undefined ? ` · متوسط النتائج ${Number(set.average_score).toLocaleString('ar-SA')}٪` : ''}
                  </small>
                </span>
                <span className="gold">عرض ←</span>
              </button>
            )) : <div className="note">لا توجد أعداد مطابقة لبحثك.</div>}
          </section>
        ) : (
          <section className="card center">
            <h2>لا توجد أسئلة مؤرشفة حتى الآن</h2>
            <p>ستظهر هنا الأسئلة السابقة بعد أرشفتها.</p>
            <Link className="btn" to="/">العودة للرئيسية</Link>
          </section>
        )}
      </main>

      <footer>© 2026 نهج القانوني · دقيقة قانونية</footer>
    </div>
  )
}
