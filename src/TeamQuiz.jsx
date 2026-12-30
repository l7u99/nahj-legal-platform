import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, ready } from './lib'

function Message({ children }) {
  return <div className="team-message">{children}</div>
}

function Leaderboard({ rows }) {
  return (
    <section className="team-panel">
      <div className="team-section-head">
        <span>NAHJ · TOP THREE</span>
        <h2>مراتب الصدارة</h2>
        <p>أكثر ثلاثة أعضاء جمعوا النقاط في أسئلة نهج.</p>
      </div>
      {rows.length ? (
        <div className="team-podium">
          {rows.map((row, index) => (
            <article className={'team-podium-card place-' + (index + 1)} key={row.participant_name}>
              <span className="team-place">{['الأول', 'الثاني', 'الثالث'][index]}</span>
              <span className="team-medal">{['♛', '◆', '✦'][index]}</span>
              <strong>{row.participant_name}</strong>
              <b>{row.score} نقطة</b>
              <small>{row.total_questions * 5} نقطة كحد أقصى</small>
            </article>
          ))}
        </div>
      ) : <Message>لم تُسجّل مشاركات بعد. كوني أول من يدخل لوحة الشرف!</Message>}
    </section>
  )
}

export function TeamQuiz() {
  const [questions, setQuestions] = useState([])
  const [name, setName] = useState('')
  const [answers, setAnswers] = useState({})
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState('loading')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!ready) { setPhase('error'); setError('المنصة غير متصلة حاليًا.'); return }
    async function load() {
      const { data, error: questionError } = await db.from('team_quiz_questions').select('id,prompt,options,position')
        .eq('is_active', true).order('position', { ascending: true })
      if (questionError) { setError('تعذر تحميل الأسئلة.'); setPhase('error'); return }
      setQuestions(data || [])
      setPhase(data?.length ? 'landing' : 'empty')
    }
    load()
  }, [])

  async function submit() {
    if (saving) return
    if (Object.keys(answers).length !== questions.length) {
      setError('أجيبي عن جميع الأسئلة قبل اعتماد المشاركة.')
      return
    }
    setSaving(true)
    setError('')
    const { data, error: submitError } = await db.functions.invoke('team-quiz-submit', {
      body: {
        name,
        answers: questions.map(question => ({
          question_id: question.id,
          option_index: Number(answers[question.id])
        }))
      }
    })
    if (submitError || !data?.result) {
      setError(data?.error || submitError?.message || 'تعذر اعتماد المشاركة.')
      setSaving(false)
      return
    }
    setResult(data.result)
    setPhase('result')
    setSaving(false)
  }

  return (
    <main className="team-quiz-page">
      <section className="team-hero">
        <span className="team-kicker">NAHJ LEGAL · TEAM EXPERIENCE</span>
        <div className="team-emblem">ن</div>
        <h1>فريق العمل</h1>
        <p>كل ما تعرفه عن نهج… يقرّبك أكثر من فريقك.</p>
        <div className="team-hero-meta"><span>5 نقاط لكل إجابة صحيحة</span><span>مشاركة فردية</span><span>ترتيب سري لدى الإدارة</span></div>
      </section>

      <div className="team-tabs">
        <span className="active">تحدّي فريق العمل</span>
        <Link to="/admin/team">دخول الإدارة ↗</Link>
        <Link to="/competitions">العودة إلى بوابة المسابقات ↗</Link>
      </div>

      {phase === 'loading' && <Message>جارٍ تحميل أسئلة الفريق…</Message>}
      {phase === 'error' && <Message>{error}</Message>}
      {phase === 'empty' && <section className="team-panel team-intro"><span className="team-label">قريبًا</span><h2>تحدّي فريق العمل</h2><p>مساحة خاصة بأعضاء نهج لاختبار معرفتهم بالفريق ومبادراته وإنجازاته.</p><Message>لم تُضف أسئلة التحدّي بعد. ترقّبي انطلاقه قريبًا.</Message></section>}

      {phase === 'landing' && <section className="team-panel team-intro team-challenge-card"><span className="team-label">01 · التحدّي الداخلي</span><h2>تحدّي فريق العمل</h2><p>اختبر معرفتك بنهج، وأجب عن أسئلة تكشف مدى معرفتك بالفريق وأقسامه ومبادراته وإنجازاته.</p><div className="team-rules"><b>آلية التحدّي</b><span>• لكل إجابة صحيحة 5 نقاط.</span><span>• المشاركة فردية، ومحاولة واحدة لكل اسم.</span><span>• تحتفظ الإدارة بالنتائج ويُعلن الفائزون في الوقت المناسب.</span></div><button className="team-primary team-start-button" onClick={() => { setError(''); setPhase('intro') }}>ابدأ التحدّي ←</button></section>}

      {phase === 'intro' && (
        <section className="team-panel team-intro">
          <span className="team-label">اختبر معرفتك</span>
          <h2>هل تعرف نهج فعلًا؟</h2>
          <p>أجب عن الأسئلة واكتشف مدى معرفتك بتاريخ الفريق وأقسامه ومبادراته وإنجازاته.</p>
          <label>اسمك الكامل
            <input value={name} onChange={e => setName(e.target.value)} placeholder="اكتب اسمك كما يعرفك الفريق" maxLength={100}/>
          </label>
          <div className="team-rules"><b>قبل البدء</b><span>• اكتبي اسمك كما يعرفك الفريق.</span><span>• لكل إجابة صحيحة 5 نقاط.</span><span>• تحتفظ الإدارة بالنتائج إلى موعد الإعلان.</span></div>
          {error && <Message>{error}</Message>}
          <button className="team-primary" disabled={name.trim().length < 3} onClick={() => { setError(''); setPhase('quiz') }}>ابدأ التحدّي ←</button>
        </section>
      )}

      {phase === 'quiz' && questions[step] && (
        <section className="team-panel">
          <div className="team-question-top"><span>السؤال {step + 1} من {questions.length}</span><b>5 نقاط</b></div>
          <div className="team-progress"><i style={{ width: ((step + 1) / questions.length * 100) + '%' }}/></div>
          <h2 className="team-question">{questions[step].prompt}</h2>
          <div className="team-options">
            {(questions[step].options || []).map((option, index) => (
              <button key={index} type="button" className={Number(answers[questions[step].id]) === index ? 'selected' : ''} onClick={() => setAnswers(current => ({ ...current, [questions[step].id]: index }))}>
                <span>{['أ','ب','ج','د'][index]}</span>{option}
              </button>
            ))}
          </div>
          {error && <Message>{error}</Message>}
          <div className="team-actions">
            <button className="team-secondary" disabled={step === 0} onClick={() => { setError(''); setStep(value => value - 1) }}>السابق</button>
            {step < questions.length - 1
              ? <button className="team-primary" onClick={() => answers[questions[step].id] === undefined ? setError('اختاري إجابة أولًا.') : (setError(''), setStep(value => value + 1))}>السؤال التالي ←</button>
              : <button className="team-primary" disabled={saving} onClick={submit}>{saving ? 'جارٍ اعتماد الإجابات…' : 'اعتماد الإجابات'}</button>}
          </div>
        </section>
      )}

      {phase === 'result' && result && (
        <section className="team-panel team-result">
          <span className="team-label">اكتملت مشاركتك</span>
          <div className="team-result-score">{result.score}<small> / {result.total} نقطة</small></div>
          <h2>أحسنت يا {result.name}!</h2>
          <p>تم حفظ نتيجتك لدى إدارة نهج. شكرًا لمشاركتك في تحدّي الفريق.</p>
          <div className="team-review">
            {result.details.map((item, index) => <article key={index}>
              <b>{index + 1}. {item.prompt}</b>
              <span className={item.is_correct ? 'correct' : 'incorrect'}>{item.is_correct ? 'إجابة صحيحة · +5 نقاط' : 'إجابة غير صحيحة · 0 نقاط'}</span>
              <small>إجابتك: {item.selected}</small>
              {!item.is_correct && <small>الإجابة الصحيحة: {item.correct}</small>}
              {item.explanation && <p>{item.explanation}</p>}
            </article>)}
          </div>
        </section>
      )}

      <div className="team-footnote">نهج يجمعنا… والمعرفة تبدأ من الانتماء.</div>
    </main>
  )
}

export function TeamQuizAdmin() {
  const [session, setSession] = useState(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [questions, setQuestions] = useState([])
  const [leaders, setLeaders] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [editingId, setEditingId] = useState('')
  const [prompt, setPrompt] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [correct, setCorrect] = useState('0')
  const [explanation, setExplanation] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!db) return
    db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = db.auth.onAuthStateChange((_event, current) => setSession(current))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => { if (session) { loadQuestions(); loadLeaders() } }, [session])

  async function invoke(action, payload = {}) {
    const { data, error: callError } = await db.functions.invoke('team-quiz-admin', { body: { action, ...payload } })
    if (callError || data?.error) throw new Error(data?.error || callError.message)
    return data
  }

  async function loadLeaders() {
    try {
      const { data, error: loadError } = await db.functions.invoke('team-quiz-leaderboard', { body: {} })
      if (loadError || data?.error) throw new Error(data?.error || loadError.message)
      setLeaders(data?.leaders || [])
      setSubmissions(data?.submissions || [])
    } catch (e) { setError(e.message) }
  }

  async function loadQuestions() {
    setBusy(true)
    try { const data = await invoke('list'); setQuestions(data.questions || []) }
    catch (e) { setError(e.message) }
    setBusy(false)
  }

  async function login(event) {
    event.preventDefault()
    setError('')
    const { data, error: loginError } = await db.functions.invoke('admin-login', { body: { username, password } })
    if (loginError || !data?.access_token) { setError('تعذر تسجيل الدخول؛ تحققي من بيانات الدخول.'); return }
    const { error: sessionError } = await db.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token })
    if (sessionError) setError('تعذر إنشاء جلسة المسؤول.')
  }

  function resetForm() {
    setEditingId(''); setPrompt(''); setOptions(['', '']); setCorrect('0'); setExplanation('')
  }

  function editQuestion(question) {
    setEditingId(question.id); setPrompt(question.prompt); setOptions(question.options || ['', '', '', ''])
    setCorrect(String(question.correct_option)); setExplanation(question.explanation || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function saveQuestion(event) {
    event.preventDefault()
    setError(''); setMessage('')
    if (!prompt.trim() || ![2, 4].includes(options.length) || options.some(option => !option.trim())) { setError('أكملي نص السؤال وخيارين أو أربعة خيارات.'); return }
    setBusy(true)
    try {
      await invoke(editingId ? 'update' : 'create', {
        id: editingId || undefined, prompt, options, correct_option: Number(correct),
        explanation, position: editingId ? (questions.find(q => q.id === editingId)?.position || questions.length + 1) : questions.length + 1,
        is_active: true
      })
      setMessage(editingId ? 'تم تحديث السؤال.' : 'تمت إضافة السؤال بنجاح.')
      resetForm()
      await loadQuestions()
    } catch (e) { setError(e.message) }
    setBusy(false)
  }

  async function toggleQuestion(question) {
    setError(''); setMessage('')
    try {
      await invoke('update', { ...question, is_active: !question.is_active })
      setMessage(question.is_active ? 'تم إيقاف ظهور السؤال.' : 'تم نشر السؤال.')
      await loadQuestions()
    } catch (e) { setError(e.message) }
  }

  async function deleteQuestion(question) {
    if (!window.confirm('هل تريدين حذف هذا السؤال نهائيًا؟')) return
    try { await invoke('delete', { id: question.id }); setMessage('تم حذف السؤال.'); await loadQuestions() }
    catch (e) { setError(e.message) }
  }

  return (
    <main className="team-quiz-page">
      <section className="team-hero team-admin-hero">
        <span className="team-kicker">NAHJ LEGAL · ADMINISTRATION</span>
        <div className="team-emblem">ن</div>
        <h1>إدارة أسئلة الفريق</h1>
        <p>إضافة الأسئلة وتحديد الإجابات الصحيحة والتحكم في ظهورها.</p>
      </section>
      <div className="team-tabs"><Link to="/team">العودة إلى أسئلة الفريق</Link><span className="active">لوحة الإدارة</span></div>
      {!ready ? <Message>المنصة غير متصلة.</Message> : !session ? (
        <form className="team-panel team-admin-login" onSubmit={login}>
          <h2>دخول مسؤولي نهج</h2>
          <label>اسم المستخدم<input value={username} onChange={e => setUsername(e.target.value)} required/></label>
          <label>كلمة المرور<input type="password" value={password} onChange={e => setPassword(e.target.value)} required/></label>
          {error && <Message>{error}</Message>}
          <button className="team-primary">تسجيل الدخول</button>
        </form>
      ) : (
        <>
          <form className="team-panel team-admin-form" onSubmit={saveQuestion}>
            <div className="team-section-head"><span>QUESTION BUILDER</span><h2>{editingId ? 'تعديل السؤال' : 'إضافة سؤال جديد'}</h2><p>كل سؤال صحيح يساوي خمس نقاط تلقائيًا.</p></div>
            <label>نص السؤال<textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={3} required maxLength={500}/></label>
            <div className="team-admin-options">
              {options.map((option, index) => <label key={index}>الخيار {index + 1}<input value={option} onChange={e => setOptions(current => current.map((value, i) => i === index ? e.target.value : value))} required/></label>)}
            </div>
            <p className="muted">يمكن إضافة سؤال بخيارين أو أربعة خيارات.</p>
            <label>الإجابة الصحيحة<select value={correct} onChange={e => setCorrect(e.target.value)}>{options.map((_, index) => <option key={index} value={index}>الخيار {index + 1}</option>)}</select></label>
            <label>توضيح الإجابة (اختياري)<textarea value={explanation} onChange={e => setExplanation(e.target.value)} rows={2}/></label>
            {error && <Message>{error}</Message>}{message && <Message>{message}</Message>}
            <div className="team-actions"><button className="team-primary" disabled={busy}>{busy ? 'جارٍ الحفظ…' : editingId ? 'حفظ التعديلات' : 'إضافة السؤال'}</button>{editingId && <button type="button" className="team-secondary" onClick={resetForm}>إلغاء التعديل</button>}</div>
          </form>
          <Leaderboard rows={leaders}/>
          <section className="team-panel">
            <div className="team-section-head"><span>ALL SUBMISSIONS</span><h2>جميع المشاركات ({submissions.length})</h2><p>كل المشاركين مرتّبون من أعلى درجة إلى الأقل.</p></div>
            {submissions.length ? (
              <div className="team-submissions-list">
                {submissions.map((row, index) => (
                  <article className="team-admin-question" key={row.id || (row.participant_name + '-' + row.submitted_at)}>
                    <div><span>المشاركة {index + 1}</span><b>{row.participant_name}</b><small>{new Date(row.submitted_at).toLocaleString('ar-SA')}</small></div>
                    <strong>{row.score} / {row.total_questions * 5} نقطة</strong>
                  </article>
                ))}
              </div>
            ) : <Message>لا توجد مشاركات مسجلة حتى الآن.</Message>}
            <button className="team-secondary" type="button" onClick={() => { loadLeaders() }}>تحديث النتائج</button>
          </section>
          <section className="team-panel">
            <div className="team-section-head"><span>QUESTION LIBRARY</span><h2>الأسئلة المحفوظة ({questions.length})</h2><p>يمكنك تعديل السؤال أو إيقافه دون حذف بياناته.</p></div>
            {busy && !questions.length ? <Message>جارٍ التحميل…</Message> : questions.map((question, index) => (
              <article className="team-admin-question" key={question.id}>
                <div><span>السؤال {index + 1} · {question.is_active ? 'منشور' : 'متوقف'}</span><b>{question.prompt}</b><small>الإجابة الصحيحة: {question.options?.[question.correct_option]}</small></div>
                <div className="team-actions"><button className="team-secondary" type="button" onClick={() => editQuestion(question)}>تعديل</button><button className="team-secondary" type="button" onClick={() => toggleQuestion(question)}>{question.is_active ? 'إيقاف' : 'نشر'}</button><button className="team-danger" type="button" onClick={() => deleteQuestion(question)}>حذف</button></div>
              </article>
            ))}
            {!questions.length && <Message>لم تُضف أسئلة بعد. ابدئي بإضافة أول سؤال.</Message>}
            <button className="team-secondary" type="button" onClick={() => db.auth.signOut()}>تسجيل الخروج</button>
          </section>
        </>
      )}
    </main>
  )
}
