import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { db, ready } from './lib'

function Message({ children }) { return <div className="team-message">{children}</div> }

function useTeamGroups() {
  const [groups, setGroups] = useState([])
  useEffect(() => {
    if (!ready) return
    db.from('team_quiz_groups').select('id,title,description,status,created_at')
      .eq('status', 'published').order('created_at', { ascending: false })
      .then(({ data }) => setGroups(data || []))
  }, [])
  return groups
}

export function TeamQuiz() {
  const location = useLocation()
  const parts = location.pathname.split('/').filter(Boolean)
  const groupId = parts[1] || ''
  const groups = useTeamGroups()
  const [group, setGroup] = useState(null)
  const [questions, setQuestions] = useState([])
  const [name, setName] = useState('')
  const [answers, setAnswers] = useState({})
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState('loading')
  const [result, setResult] = useState(null)
  const [leaders, setLeaders] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!groupId) { setPhase('groups'); return }
    let cancelled = false
    async function load() {
      const { data, error: groupError } = await db.from('team_quiz_groups')
        .select('id,title,description').eq('id', groupId).eq('status', 'published').maybeSingle()
      if (groupError || !data) { if (!cancelled) { setError('هذه المجموعة غير متاحة حاليًا.'); setPhase('error') }; return }
      const { data: qs, error: qError } = await db.from('team_quiz_questions')
        .select('id,prompt,options,position').eq('group_id', groupId).eq('is_active', true).order('position')
      if (qError || !qs?.length) { if (!cancelled) { setError('لا توجد أسئلة منشورة في هذه المجموعة.'); setPhase('error') }; return }
      if (!cancelled) { setGroup(data); setQuestions(qs); setPhase('landing') }
    }
    load()
    return () => { cancelled = true }
  }, [groupId])

  async function submit() {
    if (saving) return
    if (Object.keys(answers).length !== questions.length) { setError('أجيبي عن جميع الأسئلة قبل اعتماد المشاركة.'); return }
    setSaving(true); setError('')
    const { data, error: submitError } = await db.functions.invoke('team-quiz-submit', {
      body: { group_id: groupId, name, answers: questions.map(q => ({ question_id: q.id, option_index: Number(answers[q.id]) })) }
    })
    if (submitError || !data?.result) { setError(data?.error || submitError?.message || 'تعذر اعتماد المشاركة.'); setSaving(false); return }
    setResult(data.result); setPhase('result'); setSaving(false)
  }

  useEffect(() => {
    if (!groupId || phase !== 'result') return
    db.functions.invoke('team-quiz-leaderboard', { body: { group_id: groupId } })
      .then(({ data }) => setLeaders(data?.leaders || []))
  }, [groupId, phase])

  return (
    <main className="team-quiz-page">
      <section className="team-hero"><span className="team-kicker">NAHJ LEGAL · TEAM EXPERIENCE</span><div className="team-emblem">ن</div><h1>فريق العمل</h1><p>مساحات مستقلة لاختبار المعرفة بروح الفريق.</p><div className="team-hero-meta"><span>5 نقاط لكل إجابة صحيحة</span><span>مشاركة فردية</span></div></section>
      <div className="team-tabs"><Link to="/team">مجموعات التحدّي</Link><Link to="/admin/team">دخول الإدارة ↗</Link><Link to="/competitions">بوابة المسابقات ↗</Link></div>
      {phase === 'groups' && <section className="team-panel team-intro"><span className="team-label">مجموعات التحدّي</span><h2>اختاري المجموعة</h2><p>كل مجموعة لها أسئلتها ومشاركاتها ونتائجها المستقلة.</p>{groups.length ? groups.map(g => <article className="team-admin-question" key={g.id}><div><b>{g.title}</b><small>{g.description}</small></div><Link className="team-primary" to={'/team/' + g.id}>دخول المجموعة ←</Link></article>) : <Message>لا توجد مجموعات منشورة حاليًا.</Message>}</section>}
      {phase === 'loading' && <Message>جارٍ تحميل المجموعة…</Message>}
      {phase === 'error' && <Message>{error}</Message>}
      {phase === 'landing' && <section className="team-panel team-intro"><span className="team-label">مجموعة مستقلة</span><h2>{group?.title}</h2><p>{group?.description || 'اختبري معرفتك وشاركي في التحدّي.'}</p><div className="team-rules"><b>آلية التحدّي</b><span>• لكل إجابة صحيحة 5 نقاط.</span><span>• محاولة واحدة لكل اسم داخل هذه المجموعة.</span><span>• نتائج هذه المجموعة مستقلة عن بقية المجموعات.</span></div><button className="team-primary" onClick={() => setPhase('intro')}>ابدأ التحدّي ←</button></section>}
      {phase === 'intro' && <section className="team-panel team-intro"><span className="team-label">اختبر معرفتك</span><h2>{group?.title}</h2><label>اسمك الكامل<input value={name} onChange={e => setName(e.target.value)} placeholder="اكتب اسمك كما يعرفك الفريق" maxLength={100}/></label>{error && <Message>{error}</Message>}<button className="team-primary" disabled={name.trim().length < 3} onClick={() => { setError(''); setPhase('quiz') }}>ابدأ التحدّي ←</button></section>}
      {phase === 'quiz' && questions[step] && <section className="team-panel"><div className="team-question-top"><span>السؤال {step + 1} من {questions.length}</span><b>5 نقاط</b></div><div className="team-progress"><i style={{ width: ((step + 1) / questions.length * 100) + '%' }}/></div><h2 className="team-question">{questions[step].prompt}</h2><div className="team-options">{(questions[step].options || []).map((option, index) => <button key={index} type="button" className={Number(answers[questions[step].id]) === index ? 'selected' : ''} onClick={() => setAnswers(v => ({ ...v, [questions[step].id]: index }))}><span>{['أ','ب','ج','د'][index]}</span>{option}</button>)}</div>{error && <Message>{error}</Message>}<div className="team-actions"><button className="team-secondary" disabled={step === 0} onClick={() => { setError(''); setStep(v => v - 1) }}>السابق</button>{step < questions.length - 1 ? <button className="team-primary" onClick={() => answers[questions[step].id] === undefined ? setError('اختاري إجابة أولًا.') : (setError(''), setStep(v => v + 1))}>السؤال التالي ←</button> : <button className="team-primary" disabled={saving} onClick={submit}>{saving ? 'جارٍ اعتماد الإجابات…' : 'اعتماد الإجابات'}</button>}</div></section>}
      {phase === 'result' && result && <><section className="team-panel team-result"><span className="team-label">اكتملت مشاركتك</span><div className="team-result-score">{result.score}<small> / {result.total} نقطة</small></div><h2>أحسنت يا {result.name}!</h2><p>تم حفظ نتيجتك ضمن مجموعة {group?.title}.</p><div className="team-review">{result.details.map((item, i) => <article key={i}><b>{i + 1}. {item.prompt}</b><span className={item.is_correct ? 'correct' : 'incorrect'}>{item.is_correct ? 'إجابة صحيحة · +5 نقاط' : 'إجابة غير صحيحة · 0 نقاط'}</span><small>إجابتك: {item.selected}</small>{!item.is_correct && <small>الإجابة الصحيحة: {item.correct}</small>}{item.explanation && <p>{item.explanation}</p>}</article>)}</div></section>{leaders.length > 0 && <section className="team-panel"><h2>مراتب الصدارة</h2>{leaders.map((row, i) => <article className="team-admin-question" key={row.id}><b>{i + 1}. {row.participant_name}</b><strong>{row.score} نقطة</strong></article>)}</section>}</>}
      <div className="team-footnote">نهج يجمعنا… والمعرفة تبدأ من الانتماء.</div>
    </main>
  )
}

export function TeamQuizAdmin() {
  const [session, setSession] = useState(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [groups, setGroups] = useState([])
  const [activeGroup, setActiveGroup] = useState(null)
  const [questions, setQuestions] = useState([])
  const [leaders, setLeaders] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [editingId, setEditingId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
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
    const { data: { subscription } } = db.auth.onAuthStateChange((_e, current) => setSession(current))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => { if (session) loadGroups() }, [session])
  async function invoke(action, payload = {}) {
    const { data, error: e } = await db.functions.invoke('team-quiz-admin', { body: { action, ...payload } })
    if (e || data?.error) throw new Error(data?.error || e.message)
    return data
  }
  async function loadGroups() {
    try { const d = await invoke('list_groups'); setGroups(d.groups || []) } catch (e) { setError(e.message) }
  }
  async function openGroup(group) {
    setActiveGroup(group); setError(''); setMessage(''); setBusy(true)
    try {
      const d = await invoke('list', { group_id: group.id }); setQuestions(d.questions || [])
      const board = await db.functions.invoke('team-quiz-leaderboard', { body: { group_id: group.id } })
      if (board.error || board.data?.error) throw new Error(board.data?.error || board.error.message)
      setLeaders(board.data?.leaders || []); setSubmissions(board.data?.submissions || [])
    } catch (e) { setError(e.message) }
    setBusy(false)
  }
  async function login(event) {
    event.preventDefault(); setError('')
    const { data, error: e } = await db.functions.invoke('admin-login', { body: { username, password } })
    if (e || !data?.access_token) { setError('تعذر تسجيل الدخول؛ تحققي من بيانات الدخول.'); return }
    const { error: se } = await db.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token })
    if (se) setError('تعذر إنشاء جلسة المسؤول.')
  }
  async function createGroup(event) {
    event.preventDefault(); setError(''); setMessage('')
    try { await invoke('create_group', { title, description }); setTitle(''); setDescription(''); setMessage('تم إنشاء المجموعة كمسودة.'); await loadGroups() }
    catch (e) { setError(e.message) }
  }
  async function changeStatus(group, status) {
    setError(''); setMessage('')
    try { await invoke('set_group_status', { group_id: group.id, status }); setMessage(status === 'published' ? 'تم نشر المجموعة.' : status === 'archived' ? 'تمت أرشفة المجموعة وإخفاؤها.' : 'أعيدت المجموعة كمسودة.'); await loadGroups(); if (activeGroup?.id === group.id) setActiveGroup({ ...group, status }) }
    catch (e) { setError(e.message) }
  }
  function resetForm() { setEditingId(''); setPrompt(''); setOptions(['', '']); setCorrect('0'); setExplanation('') }
  function editQuestion(q) { setEditingId(q.id); setPrompt(q.prompt); setOptions(q.options || ['', '']); setCorrect(String(q.correct_option)); setExplanation(q.explanation || '') }
  async function saveQuestion(event) {
    event.preventDefault(); setError(''); setMessage('')
    if (!activeGroup) return
    if (!prompt.trim() || ![2,4].includes(options.length) || options.some(x => !x.trim()) || Number(correct) >= options.length) { setError('أكملي السؤال والخيارات وحددي الإجابة الصحيحة.'); return }
    setBusy(true)
    try { await invoke(editingId ? 'update' : 'create', { id: editingId || undefined, group_id: activeGroup.id, prompt, options, correct_option: Number(correct), explanation, position: editingId ? (questions.find(q => q.id === editingId)?.position || 1) : questions.length + 1, is_active: true }); setMessage('تم حفظ السؤال.'); resetForm(); await openGroup(activeGroup) }
    catch (e) { setError(e.message) }
    setBusy(false)
  }
  async function toggleQuestion(q) {
    try { await invoke('update', { ...q, group_id: activeGroup.id, is_active: !q.is_active }); await openGroup(activeGroup) }
    catch (e) { setError(e.message) }
  }
  async function deleteQuestion(q) {
    if (!window.confirm('هل تريدين حذف هذا السؤال نهائيًا؟')) return
    try { await invoke('delete', { id: q.id }); await openGroup(activeGroup) } catch (e) { setError(e.message) }
  }

  return <main className="team-quiz-page">
    <section className="team-hero team-admin-hero"><span className="team-kicker">NAHJ LEGAL · ADMINISTRATION</span><div className="team-emblem">ن</div><h1>إدارة مجموعات الفريق</h1><p>كل مجموعة مستقلة بأسئلتها ومشاركيها ونتائجها.</p></section>
    <div className="team-tabs"><Link to="/team">معاينة المجموعات</Link><span className="active">لوحة الإدارة</span></div>
    {!ready ? <Message>المنصة غير متصلة.</Message> : !session ? <form className="team-panel team-admin-login" onSubmit={login}><h2>دخول مسؤولي نهج</h2><label>اسم المستخدم<input value={username} onChange={e => setUsername(e.target.value)} required/></label><label>كلمة المرور<input type="password" value={password} onChange={e => setPassword(e.target.value)} required/></label>{error && <Message>{error}</Message>}<button className="team-primary">تسجيل الدخول</button></form> : <>
      <form className="team-panel team-admin-form" onSubmit={createGroup}><div className="team-section-head"><span>GROUP BUILDER</span><h2>إنشاء مجموعة جديدة</h2><p>تُنشأ كمسودة، ثم أضيفي أسئلتها وانشريها عند الجاهزية.</p></div><label>اسم المجموعة<input value={title} onChange={e => setTitle(e.target.value)} required maxLength={160} placeholder="مثال: تحدي الربع الأول"/></label><label>وصف المجموعة<textarea value={description} onChange={e => setDescription(e.target.value)} rows={2}/></label><button className="team-primary">إنشاء المجموعة</button></form>
      {error && <Message>{error}</Message>}{message && <Message>{message}</Message>}
      <section className="team-panel"><div className="team-section-head"><span>QUESTION GROUPS</span><h2>مجموعات الأسئلة ({groups.length})</h2><p>الأرشفة تخفي المجموعة من المشاركين دون حذف بياناتها، والنشر يعيدها كما كانت.</p></div>{groups.map(g => <article className="team-admin-question" key={g.id}><div><span>{g.status === 'published' ? 'منشورة' : g.status === 'archived' ? 'مؤرشفة' : 'مسودة'}</span><b>{g.title}</b><small>{g.description}</small></div><div className="team-actions"><button className="team-secondary" type="button" onClick={() => openGroup(g)}>إدارة المجموعة</button>{g.status !== 'published' && <button className="team-secondary" type="button" onClick={() => changeStatus(g, 'published')}>نشر</button>}{g.status !== 'archived' && <button className="team-secondary" type="button" onClick={() => changeStatus(g, 'archived')}>أرشفة</button>}{g.status !== 'draft' && <button className="team-secondary" type="button" onClick={() => changeStatus(g, 'draft')}>إعادة كمسودة</button>}</div></article>)}</section>
      {activeGroup && <><section className="team-panel"><div className="team-section-head"><span>GROUP WORKSPACE</span><h2>{activeGroup.title}</h2><p>كل ما يظهر هنا مرتبط بهذه المجموعة فقط.</p></div><div className="team-actions"><b>المشاركات: {submissions.length}</b><b>الأسئلة: {questions.length}</b></div><h3>المتصدرون</h3>{leaders.map((r,i) => <article className="team-admin-question" key={r.id}><b>{i+1}. {r.participant_name}</b><strong>{r.score} نقطة</strong></article>)}<h3>جميع المشاركات</h3>{submissions.map(r => <article className="team-admin-question" key={r.id}><div><b>{r.participant_name}</b><small>{new Date(r.submitted_at).toLocaleString('ar-SA')}</small></div><strong>{r.score} / {r.total_questions * 5}</strong></article>)}{!submissions.length && <Message>لا توجد مشاركات في هذه المجموعة.</Message>}</section>
      <form className="team-panel team-admin-form" onSubmit={saveQuestion}><div className="team-section-head"><span>QUESTION BUILDER</span><h2>{editingId ? 'تعديل السؤال' : 'إضافة سؤال للمجموعة'}</h2></div><label>نص السؤال<textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={3} required maxLength={500}/></label><div className="team-admin-options">{options.map((o,i) => <label key={i}>الخيار {i+1}<input value={o} onChange={e => setOptions(v => v.map((x,j) => j===i ? e.target.value : x))} required/></label>)}</div><label>الإجابة الصحيحة<select value={correct} onChange={e => setCorrect(e.target.value)}>{options.map((_,i) => <option key={i} value={i}>الخيار {i+1}</option>)}</select></label><label>توضيح الإجابة<textarea value={explanation} onChange={e => setExplanation(e.target.value)} rows={2}/></label><div className="team-actions"><button className="team-primary" disabled={busy}>{editingId ? 'حفظ التعديلات' : 'إضافة السؤال'}</button>{editingId && <button className="team-secondary" type="button" onClick={resetForm}>إلغاء</button>}</div></form>
      <section className="team-panel"><h2>أسئلة المجموعة ({questions.length})</h2>{busy && <Message>جارٍ التحميل…</Message>}{questions.map(q => <article className="team-admin-question" key={q.id}><div><span>{q.is_active ? 'منشور' : 'متوقف'}</span><b>{q.prompt}</b><small>الإجابة الصحيحة: {q.options?.[q.correct_option]}</small></div><div className="team-actions"><button className="team-secondary" type="button" onClick={() => editQuestion(q)}>تعديل</button><button className="team-secondary" type="button" onClick={() => toggleQuestion(q)}>{q.is_active ? 'إيقاف' : 'نشر'}</button><button className="team-danger" type="button" onClick={() => deleteQuestion(q)}>حذف</button></div></article>)}</section></>}
      <button className="team-secondary" type="button" onClick={() => db.auth.signOut()}>تسجيل الخروج</button>
    </>}
  </main>
}
