import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from './lib'
import { useLanguage, tr } from './i18n'

function useImpactAccess() {
  const [access, setAccess] = useState({ loading: true, allowed: false })
  useEffect(() => {
    if (!db) {
      setAccess({ loading: false, allowed: false })
      return
    }
    let alive = true
    async function check() {
      const { data: sessionData } = await db.auth.getSession()
      const session = sessionData?.session
      if (!session?.user?.id) {
        if (alive) setAccess({ loading: false, allowed: false })
        return
      }
      const { data, error } = await db.rpc('is_active_impact_member')
      if (alive) setAccess({ loading: false, allowed: !error && data === true })
    }
    check()
    const { data: { subscription } } = db.auth.onAuthStateChange(() => check())
    return () => { alive = false; subscription.unsubscribe() }
  }, [])
  return access
}

function ImpactAccessNotice({ loading }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function login(event) {
    event.preventDefault()
    if (submitting || !username.trim() || !password) return
    setSubmitting(true)
    setError('')
    try {
      const { data, error: loginError } = await db.functions.invoke('admin-login', {
        body: { username: username.trim(), password }
      })
      if (loginError || !data?.access_token || !data?.refresh_token) {
        throw new Error('بيانات الدخول غير صحيحة أو أن الحساب غير معتمد.')
      }
      const { error: sessionError } = await db.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token
      })
      if (sessionError) throw new Error('تعذر إنشاء جلسة الدخول. حاولي مرة أخرى.')
    } catch (err) {
      setError(err.message || 'تعذر تسجيل الدخول. حاولي مرة أخرى.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="impact-page">
      <div className="impact-chat-card center">
        <span className="eyebrow">NAHJ · MEMBERS ACCESS</span>
        <h1>{loading ? 'جارٍ التحقق من صلاحية الدخول…' : 'دخول منظومة نهج'}</h1>
        <p>{loading ? 'لحظة من فضلك.' : 'استخدمي اسم المستخدم وكلمة المرور نفسيهما المستخدمين لدخول لوحة الإدارة. الدخول متاح للأعضاء المعتمدين فقط.'}</p>
        {!loading && (
          <form className="form impact-member-login" onSubmit={login}>
            <label>
              اسم المستخدم
              <input value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" required />
            </label>
            <label>
              كلمة المرور
              <input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required />
            </label>
            {error && <div className="impact-error" role="alert">{error}</div>}
            <button className="btn" type="submit" disabled={submitting || !username.trim() || !password}>
              {submitting ? 'جارٍ تسجيل الدخول…' : 'دخول المنظومة ←'}
            </button>
          </form>
        )}
        <p className="muted">تُستخدم بيانات دخول الإدارة نفسها، ولا يلزم إنشاء حساب منفصل.</p>
      </div>
    </main>
  )
}

const portalInfo = {
  meetings: {
    eyebrow: 'قياس جودة اللقاءات',
    title: 'بوابة تقييم اللقاءات',
    subtitle: 'حوّل كل لقاء إلى فرصة قابلة للقياس والتحسين.',
    description: 'قياس وضوح الهدف، جودة التنظيم، تفاعل الحضور، تحقق المخرجات، ومدى ارتباط اللقاء باحتياج المستفيد.',
    starters: ['ما نوع اللقاء وموضوعه؟', 'ما الهدف الذي عُقد اللقاء من أجله؟', 'من الفئة المستهدفة؟']
  },
  partners: {
    eyebrow: 'قياس قيمة الشراكات',
    title: 'بوابة تقييم الشركاء',
    subtitle: 'افهم قيمة الشراكة وأثرها، وليس مجرد عدد الأنشطة.',
    description: 'تحليل مساهمة الشريك، الالتزام، جودة التعاون، النتائج المشتركة، وفرص تطوير العلاقة.',
    starters: ['من هو الشريك وما مجال التعاون؟', 'ما الأهداف المشتركة بين الطرفين؟', 'ما المساهمات التي قدمها كل طرف؟']
  },
  baqaa: {
    eyebrow: 'مساعد الاستدامة · بقاء',
    title: 'مساعد بقاء الذكي',
    subtitle: 'حلّل استدامة أعمال نهج بالاستناد إلى السجلات والمؤشرات الفعلية.',
    description: 'مساعد متخصص في استدامة البرامج والمبادرات والشراكات والمعرفة والمخرجات، يقرأ البيانات المسجلة في بقاء ويكشف الفجوات وفرص التحسين.',
    starters: ['اعرض لي ملخص مؤشرات الاستدامة المسجلة حاليًا.', 'ما السجلات التي تجاوزت موعد المراجعة؟', 'حلّل استدامة البرامج والمبادرات واقترح فرص تحسين مبنية على البيانات.']
  },
  general: {
    eyebrow: 'قياس الأثر العام',
    title: 'بوابة التقييمات العامة',
    subtitle: 'قراءة عامة للرضا وجودة التجربة والتحسين.',
    description: 'تحليل الاستبيانات العامة ومؤشرات الرضا والتجربة والاقتراحات المتاحة في البيانات.',
    starters: ['ما الاستبيانات العامة التي وصلتنا؟', 'ما متوسط الرضا في التقييمات العامة؟', 'ما أبرز فرص التحسين التي تدعمها النتائج؟']
  },
  teams: {
    eyebrow: 'قياس أداء الفرق والأعضاء',
    title: 'بوابة تقييم الفرق والأعضاء',
    subtitle: 'قياس الأداء بروح التطوير والتمكين.',
    description: 'مراجعة وضوح الأدوار، الإنجاز، التعاون، المبادرة، الالتزام، والاحتياج إلى الدعم والتطوير.',
    starters: ['ما اسم الفريق أو المبادرة؟', 'ما الأدوار والمسؤوليات المحددة؟', 'ما أبرز الأعمال المنجزة خلال الفترة؟']
  }
}

const portalCards = [
  { id: 'meetings', number: '01', title: 'تقييم اللقاءات', desc: 'هل حقق اللقاء هدفه؟ وهل أجاب عن احتياج الحضور؟', icon: '◷', tags: ['الأهداف', 'التفاعل', 'المخرجات'] },
  { id: 'partners', number: '02', title: 'تقييم الشركاء', desc: 'قياس جودة التعاون والقيمة المضافة والأثر المشترك.', icon: '◇', tags: ['المساهمة', 'الالتزام', 'الأثر'] },
  { id: 'teams', number: '03', title: 'تقييم الفرق والأعضاء', desc: 'قراءة الأداء والإنجاز والتعاون وفرص التطوير.', icon: '◎', tags: ['الأداء', 'الأدوار', 'التطوير'] },
  { id: 'general', number: '04', title: 'التقييمات العامة', desc: 'تحليل الرضا العام وجودة التجربة وفرص التحسين.', icon: '✧', tags: ['الرضا', 'التجربة', 'التحسين'] }
]

function useAtharSurveyData(enabled) {
  const [data, setData] = useState({ surveys: [], responses: [], questions: [], loading: true, error: '' })
  useEffect(() => {
    if (!enabled || !db) return
    let alive = true
    async function load() {
      setData(current => ({ ...current, loading: true, error: '' }))
      const [surveyResult, responseResult, questionResult] = await Promise.all([
        db.from('impact_surveys').select('id,title,status,category,public_token,attendees_count,evaluation_phase,evaluation_pair_key,created_at').order('created_at', { ascending: false }).limit(250),
        db.from('impact_survey_responses').select('id,survey_id,answers,submitted_at').order('submitted_at', { ascending: false }).limit(2000),
        db.from('impact_survey_questions').select('id,survey_id,question_type,dimension,prompt,options')
      ])
      if (!alive) return
      const error = surveyResult.error || responseResult.error || questionResult.error
      setData({
        surveys: surveyResult.data || [],
        responses: responseResult.data || [],
        questions: questionResult.data || [],
        loading: false,
        error: error ? 'تعذر تحديث بعض البيانات. بقيت اللوحة ظاهرة ويمكن إعادة المحاولة.' : ''
      })
    }
    load()
    return () => { alive = false }
  }, [enabled])
  return data
}

const atharCategoryMeta = {
  meetings: { number: '01', title: 'تقييم اللقاءات والفعاليات', shortTitle: 'اللقاءات والفعاليات', description: 'قياس جودة التجربة، تحقق أهداف اللقاء، تفاعل الحضور، والتنظيم والمخرجات.', dimensions: ['جودة التنظيم', 'وضوح الأهداف', 'تفاعل الحضور', 'تحقق المخرجات'] },
  teams: { number: '02', title: 'تقييم الأعضاء وفريق العمل', shortTitle: 'الأعضاء وفريق العمل', description: 'متابعة الأداء والإنجاز والالتزام والتعاون والمبادرة واحتياجات التطوير.', dimensions: ['الإنجاز', 'الالتزام', 'التعاون', 'المبادرة'] },
  partners: { number: '03', title: 'تقييم الشركاء', shortTitle: 'الشركاء', description: 'قياس قيمة الشراكة وجودة التعاون والالتزام والأهداف والنتائج المشتركة.', dimensions: ['جودة التعاون', 'الالتزام', 'القيمة المضافة', 'الأثر المشترك'] },
  general: { number: '04', title: 'التقييمات العامة', shortTitle: 'التقييمات العامة', description: 'متابعة الاستبيانات العامة التي لا تندرج تحت اللقاءات أو الفرق أو الشراكات.', dimensions: ['الرضا العام', 'جودة التجربة', 'الاقتراحات', 'فرص التحسين'] }
}

function AtharCategoryCard({ item, count, replies }) {
  return (
    <Link className="athar-category-card" to={'/impact/' + item.id}>
      <div className="athar-category-card-top"><span>{item.number} / ATHAR INDICATORS</span><b>{item.id === 'meetings' ? '◷' : item.id === 'teams' ? '◎' : item.id === 'partners' ? '◇' : '✧'}</b></div>
      <h2>{item.title}</h2>
      <p>{item.desc}</p>
      <div className="athar-category-card-stats"><span>{count.toLocaleString('ar-SA')} استبيان</span><span>{replies.toLocaleString('ar-SA')} استجابة</span></div>
      <strong>فتح لوحة المؤشرات <span>←</span></strong>
    </Link>
  )
}

export function ImpactHome() {
  const { lang, setLang } = useLanguage()
  const en = lang === 'en'
  const access = useImpactAccess()
  const data = useAtharSurveyData(access.allowed)
  if (!access.allowed) return <ImpactAccessNotice loading={access.loading} />
  const categories = [
    { id: 'meetings', number: '01', title: 'تقييم اللقاءات والفعاليات', desc: 'جودة اللقاء والتنظيم ورضا الحضور وقياس المخرجات.' },
    { id: 'teams', number: '02', title: 'تقييم الأعضاء وفريق العمل', desc: 'الأداء والإنجاز والالتزام والتعاون والتطوير.' },
    { id: 'partners', number: '03', title: 'تقييم الشركاء', desc: 'جودة الشراكات والقيمة المضافة والأثر المشترك.' },
    { id: 'general', number: '04', title: 'التقييمات العامة', desc: 'استبيانات عامة ومؤشرات رضا وتجربة لا ترتبط بمجال محدد.' }
  ]
  return (
    <main className="impact-page athar-dashboard">
      <div className="impact-breadcrumb"><Link to="/">{en ? "Home" : "الرئيسية"}</Link><span>/</span><b>{en ? "Athar · Impact Measurement" : "أثَر · منظومة قياس الأثر"}</b><button className="language-switch" type="button" onClick={()=>setLang(en?"ar":"en")}>{en?"العربية":"English"} ↔</button></div>
      <section className="athar-dashboard-hero">
        <div><span className="eyebrow">NAHJ LEGAL · IMPACT & SUSTAINABILITY</span><h1>{en ? <>The <em>Athar</em> System</> : <>منظومة <em>أثَر</em></>}</h1><p>{en ? "An integrated impact and sustainability system, with dedicated dashboards for each area and indicators tied to the activity and its audience." : "منظومة موحّدة لقياس أثر نهج القانوني، بلوحات مستقلة لكل مجال؛ حتى تكون المؤشرات دقيقة ومرتبطة بطبيعة النشاط والفئة المستهدفة."}</p><div className="athar-dashboard-actions"><Link className="impact-primary" to="/admin/impact/surveys">{en ? "Manage Surveys" : "إدارة الاستبيانات"} <span>←</span></Link><Link className="impact-outline-btn" to="/impact/kpis">{en ? "KPI Program" : "برنامج مؤشرات الأداء KPI"} <span>↗</span></Link><Link className="impact-outline-btn" to="/admin/impact">{en ? "Reports Archive" : "سجل التقارير"} <span>←</span></Link></div></div>
        <div className="athar-dashboard-mark"><span>أثَر</span><small>MEASURE · ANALYZE · IMPROVE</small><i>✧</i></div>
      </section>
      {data.error && <div className="impact-inline-notice" role="status">{data.error}</div>}
      <section className="athar-overview-strip">
        <div><small>{en ? "Total Surveys" : "إجمالي الاستبيانات"}</small><strong>{data.loading ? '—' : data.surveys.length.toLocaleString('ar-SA')}</strong></div>
        <div><small>{en ? "Active Surveys" : "الاستبيانات النشطة"}</small><strong>{data.loading ? '—' : data.surveys.filter(item => item.status === 'published').length.toLocaleString('ar-SA')}</strong></div>
        <div><small>{en ? "Total Responses" : "إجمالي الاستجابات"}</small><strong>{data.loading ? '—' : data.responses.length.toLocaleString('ar-SA')}</strong></div>
      </section>
      <section className="athar-dashboard-section-head"><div><span className="eyebrow">DEDICATED INDICATOR DASHBOARDS</span><h2>{en ? "Indicator Dashboards by Area" : "لوحات المؤشرات حسب المجال"}</h2></div><span className="athar-data-note"><i /> {en ? "Dedicated indicators and analytics for each area" : "لكل مجال مؤشرات وتحليلات مستقلة"}</span></section>
      <section className="athar-category-grid">
        {categories.map(item => <AtharCategoryCard key={item.id} item={item} count={data.surveys.filter(s => s.category === item.id).length} replies={data.responses.filter(r => data.surveys.some(s => s.id === r.survey_id && s.category === item.id)).length} />)}
      </section>
      <section className="athar-baqaa-entry"><div className="athar-baqaa-entry-mark">بقاء <i>✧</i></div><div className="athar-baqaa-entry-copy"><span className="eyebrow">SUSTAINABILITY · WITHIN ATHAR</span><h2>بقاء | لقياس استدامة العمل</h2><p>المسار المخصص لقياس استدامة البرامج والمبادرات والشراكات والمعرفة والمخرجات، ضمن منظومة قياس الأثر والاستدامة.</p></div><Link className="impact-primary" to="/impact/baqaa">استكشف مؤشرات الاستدامة ←</Link></section>
      <section className="athar-next-step"><div><span className="eyebrow">BUILD YOUR MEASUREMENT</span><h2>{en ? "Every response brings impact into focus" : "كل استجابة تضيف قراءة أوضح للأثر"}</h2><p>{en ? "Create a survey, choose its area, and share it with the target audience. Results appear in the matching dashboard." : "أنشئي استبيانًا وحددي المجال، ثم شاركي الرابط مع الفئة المستهدفة. ستظهر نتائجه في لوحة المجال المناسبة."}</p></div><Link className="impact-primary" to="/admin/impact/surveys">{en ? "Create a Survey ←" : "إنشاء استبيان جديد ←"}</Link></section>
    </main>
  )
}


function AtharDashboardReport({ category, meta }) {
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [session, setSession] = useState(null)
  useEffect(() => {
    if (!db) return
    db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = db.auth.onAuthStateChange((_event, current) => setSession(current))
    return () => subscription.unsubscribe()
  }, [])
  async function createReport() {
    if (!session?.access_token || busy) return
    setBusy(true); setError(''); setReport(null)
    try {
      const { data, error: invokeError } = await db.functions.invoke('impact-assistant', {
        body: { portal: category, mode: 'report', messages: [{ role: 'user', content: 'أنشئ تقريرًا تحليليًا من مؤشرات قاعدة البيانات المرتبطة بهذه اللوحة فقط. لا تستخدم أي معلومات من خارج البيانات.' }] }
      })
      if (invokeError || !data?.report) throw new Error(data?.error || invokeError?.message || 'تعذر إنشاء التقرير.')
      setReport(data.report)
    } catch (err) { setError(err.message || 'تعذر إنشاء التقرير.') }
    finally { setBusy(false) }
  }
  return <section className="athar-report-panel">
    <div className="athar-dashboard-section-head"><div><span className="eyebrow">AI · EVIDENCE-BASED REPORT</span><h2>تقرير {meta.shortTitle}</h2></div><button type="button" className="impact-primary" onClick={createReport} disabled={busy || !session?.access_token}>{busy ? 'جارٍ إعداد التقرير…' : 'إنشاء التقرير ✧'}</button></div>
    <p className="athar-report-hint">يُنشأ التقرير من مؤشرات هذه اللوحة وبياناتها المسجلة فقط، ويُظهر البيانات غير المتوفرة بوضوح.</p>
    {error && <div className="impact-inline-notice" role="alert">{error}</div>}
    {report && <article className="athar-print-report" id="athar-print-report">
      <header><span>NAHJ LEGAL · ATHAR</span><h1>{report.title || 'تقرير قياس الأثر'}</h1><p>{meta.title}</p><small>تاريخ الإصدار: {new Date().toLocaleDateString('ar-SA', { timeZone: 'Asia/Riyadh' })}</small></header>
      <section><h2>الملخص التنفيذي</h2><p>{report.executive_summary || 'غير متوفر'}</p></section>
      <section><h2>المؤشرات وقراءة النتائج</h2>{report.indicators?.length ? report.indicators.map((item,index)=><div className="athar-print-indicator" key={index}><b>{item.name}</b><strong>{item.value ?? 'غير متوفر'}</strong><p>{item.interpretation}</p><small>الدليل: {item.evidence || 'غير متوفر'}</small></div>) : <p>لا توجد مؤشرات كافية.</p>}</section>
      <section className="athar-print-columns"><div><h2>نقاط القوة المدعومة</h2><ul>{(report.strengths || []).map((x,i)=><li key={i}>{x}</li>)}</ul></div><div><h2>الفجوات والبيانات الناقصة</h2><ul>{(report.gaps || []).map((x,i)=><li key={i}>{x}</li>)}</ul></div></section>
      <section><h2>نقاط القوة المدعومة بالمؤشرات</h2>{report.strengths?.length ? <ul>{report.strengths.map((x,i)=><li key={i}>{x}</li>)}</ul> : <p>لم تُرصد نقاط قوة يمكن إثباتها من البيانات المتاحة حاليًا.</p>}</section>
      <section><h2>خطة التطوير والتحسين</h2>{report.action_plan?.length ? report.action_plan.map((item,index)=><div className="athar-print-indicator" key={index}><b>{item.step}</b><p>المسؤول: {item.owner || 'يُحدد من الإدارة'} · المدة: {item.timeframe || 'تُحدد لاحقًا'}</p><small>مقياس النجاح: {item.success_measure || 'يُحدد بعد اعتماد المؤشر'} · الدليل: {item.evidence || 'مرتبط بالمؤشر المذكور'}</small></div>) : <p>تُعد خطة التطوير بعد اعتماد مسؤول ومدة ومقياس نجاح لكل إجراء.</p>}</section>
      <section><h2>التوصيات التحسينية</h2>{report.recommendations?.length ? report.recommendations.map((item,index)=><div className="athar-print-indicator" key={index}><b>{item.action}</b><p>{item.rationale}</p><small>الأولوية: {item.priority || 'غير محددة'}</small></div>) : <p>لا توجد توصيات يمكن إسنادها إلى المؤشرات المتاحة.</p>}</section>
      <section><h2>جودة البيانات وحدود التقرير</h2><p>{report.data_quality || 'غير محدد'}</p><ul>{(report.limitations || []).map((x,i)=><li key={i}>{x}</li>)}</ul></section>
      <section><h2>متابعة التحسين</h2><ul>{(report.follow_up || []).map((x,i)=><li key={i}>{x}</li>)}</ul></section>
      <footer>أُعد هذا التقرير آليًا اعتمادًا على البيانات المسجلة في لوحة أثَر المحددة فقط. التوصيات مقترحات للمراجعة وليست قرارات معتمدة.</footer>
      <div className="athar-report-screen-actions"><button type="button" className="impact-primary" onClick={() => window.print()}>طباعة التقرير / حفظ PDF</button></div>
    </article>}
  </section>
}

export function ImpactCategoryDashboard({ category }) {
  const access = useImpactAccess()
  const data = useAtharSurveyData(access.allowed)
  const [selectedSurveyId, setSelectedSurveyId] = useState('')
  const meta = atharCategoryMeta[category]
  if (!access.allowed) return <ImpactAccessNotice loading={access.loading} />
  if (!meta) return <main className="impact-page"><div className="impact-chat-card"><h1>لوحة المؤشرات غير موجودة</h1><Link to="/impact">العودة إلى أثَر</Link></div></main>
  const categorySurveys = data.surveys.filter(item => item.category === category)
  const currentSurvey = categorySurveys
    .filter(item => item.status !== 'closed')
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0] || null
  const selectedSurvey = selectedSurveyId
    ? categorySurveys.find(item => item.id === selectedSurveyId) || currentSurvey
    : currentSurvey
  const surveys = selectedSurvey ? [selectedSurvey] : []
  const viewingArchive = selectedSurvey?.status === 'closed'
  const surveyIds = new Set(surveys.map(item => item.id))
  const responses = data.responses.filter(item => surveyIds.has(item.survey_id))
  const questionIds = new Set(data.questions.filter(item => surveyIds.has(item.survey_id) && item.question_type === 'rating' && !(Array.isArray(item.options) && item.options.includes(10))).map(item => item.id))
  const ratings = responses.flatMap(row => Object.entries(row.answers || {}).filter(([id, value]) => questionIds.has(id) && Number.isFinite(Number(value)) && Number(value) >= 1 && Number(value) <= 5).map(([id, value]) => ({ id, value: Number(value) })))
  const average = ratings.length ? (ratings.reduce((sum, item) => sum + item.value, 0) / ratings.length).toFixed(1) : '0.0'
  const active = surveys.filter(item => item.status === 'published').length
  const attendanceKnown = surveys.filter(item => item.attendees_count !== null && item.attendees_count !== undefined)
  const totalAttendees = attendanceKnown.reduce((sum, item) => sum + Number(item.attendees_count || 0), 0)
  const attendanceKnownIds = new Set(attendanceKnown.map(item => item.id))
  const responsesWithKnownAttendance = responses.filter(item => attendanceKnownIds.has(item.survey_id))
  const responseRate = totalAttendees > 0 ? (responsesWithKnownAttendance.length / totalAttendees * 100).toFixed(1) : null
  const hijriMonthFormatter = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { year: 'numeric', month: 'numeric', timeZone: 'Asia/Riyadh' })
  const hijriLabelFormatter = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { year: 'numeric', month: 'long', timeZone: 'Asia/Riyadh' })
  const getHijriMonth = date => {
    const parts = hijriMonthFormatter.formatToParts(date)
    const year = parts.find(part => part.type === 'year')?.value || ''
    const month = parts.find(part => part.type === 'month')?.value || ''
    return { key: year + '-' + month, label: hijriLabelFormatter.format(date) }
  }
  const responseCountsByHijriMonth = new Map()
  responses.forEach(row => {
    const bucket = getHijriMonth(new Date(row.submitted_at))
    responseCountsByHijriMonth.set(bucket.key, (responseCountsByHijriMonth.get(bucket.key) || 0) + 1)
  })
  const monthly = []
  let monthCursor = new Date()
  for (let index = 0; index < 6; index += 1) {
    const bucket = getHijriMonth(monthCursor)
    monthly.push({ key: bucket.key, label: bucket.label, total: responseCountsByHijriMonth.get(bucket.key) || 0 })
    let previousCursor = new Date(monthCursor.getTime() - 86400000)
    let attempts = 0
    while (getHijriMonth(previousCursor).key === bucket.key && attempts < 32) {
      previousCursor = new Date(previousCursor.getTime() - 86400000)
      attempts += 1
    }
    monthCursor = previousCursor
  }
  const maxMonthly = Math.max(1, ...monthly.map(item => item.total))
  const questionResults = data.questions.filter(q => surveyIds.has(q.survey_id)).map(question => {
    const values = responses.map(row => (row.answers || {})[question.id]).filter(value => value !== undefined && value !== null && value !== '')
    const ratingMax = question.question_type === 'rating' && Array.isArray(question.options) && question.options.includes(10) ? 10 : 5
    const ratings = values.map(Number).filter(value => Number.isFinite(value) && value >= 1 && value <= ratingMax)
    const ratingDistribution = question.question_type === 'rating' ? Array.from({ length: ratingMax }, (_, index) => index + 1).map(value => {
      const count = ratings.filter(answer => answer === value).length
      return { option: String(value), count, percentage: ratings.length ? count / ratings.length * 100 : 0 }
    }) : []
    const promoters = ratingMax === 10 ? ratings.filter(value => value >= 9).length : 0
    const detractors = ratingMax === 10 ? ratings.filter(value => value <= 6).length : 0
    const nps = ratingMax === 10 && ratings.length ? Math.round((promoters - detractors) / ratings.length * 100) : null
    const choices = question.question_type === 'choice' ? (question.options || []).map(option => {
      const count = values.filter(value => value === option).length
      return { option, count, percentage: values.length ? count / values.length * 100 : 0 }
    }) : []
    return { ...question, ratingMax, nps, promoters, detractors, average: ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : 0, count: values.length, ratingsCount: ratings.length, ratingDistribution, choices, textAnswers: question.question_type === 'text' ? values.slice(-8).reverse() : [] }
  })
  return (
    <main className="impact-page athar-dashboard">
      <div className="impact-breadcrumb"><Link to="/impact">أثَر</Link><span>/</span><b>{meta.shortTitle}</b></div>
      <section className="athar-dashboard-hero athar-category-hero"><div><span className="eyebrow">ATHAR · {meta.number} / INDICATORS</span><h1>لوحة مؤشرات <em>{meta.shortTitle}</em></h1><p>{meta.description} تعرض هذه اللوحة بيانات هذا المجال فقط، ولا تخلطها بمؤشرات المجالات الأخرى.</p><div className="athar-dashboard-actions"><Link className="impact-primary" to="/admin/impact/surveys">إدارة استبيانات هذا المجال ←</Link><Link className="impact-outline-btn" to="/impact/kpis">برنامج مؤشرات الأداء KPI ↗</Link><Link className="impact-outline-btn" to="/impact">العودة إلى لوحة أثَر</Link></div></div><div className="athar-dashboard-mark"><span>أثَر</span><small>{meta.number} · NAHJ</small><i>✧</i></div></section>
      {data.error && <div className="impact-inline-notice" role="status">{data.error}</div>}
      <section className="athar-panel athar-survey-scope">
        <div className="athar-panel-heading"><div><span className="eyebrow">SURVEY-SCOPED INDICATORS</span><h2>الاستبيان المعروض</h2></div><span className="athar-count-pill">{viewingArchive ? 'عرض من الأرشيف' : selectedSurvey ? 'الاستبيان الحالي' : 'لا يوجد استبيان نشط'}</span></div>
        <label>اختاري الاستبيان لعرض مؤشراته
          <select value={selectedSurvey?.id || ''} onChange={event => setSelectedSurveyId(event.target.value)}>
            <option value="">الاستبيان الحالي {currentSurvey ? '— ' + currentSurvey.title : '— لا يوجد استبيان نشط'}</option>
            {categorySurveys.filter(item => item.id !== currentSurvey?.id).map(item => <option key={item.id} value={item.id}>{item.status === 'closed' ? 'الأرشيف' : item.status === 'draft' ? 'مسودة' : 'منشور'} — {item.title}</option>)}
          </select>
        </label>
        {viewingArchive && <p className="athar-form-hint">أنتِ تستعرضين نتائج استبيان مؤرشف. بياناته محفوظة ولا تؤثر في مؤشرات الاستبيان الحالي.</p>}
        {!selectedSurvey && <p className="athar-form-hint">لا يوجد استبيان حالي مفتوح أو قيد الإعداد لهذا المجال. اختاري استبيانًا من الأرشيف لمراجعة نتائجه.</p>}
      </section>
      <section className="athar-kpi-grid">
        <article className="athar-kpi"><span>الحضور الفعلي المسجل</span><strong>{data.loading ? '—' : attendanceKnown.length ? totalAttendees.toLocaleString('ar-SA') : '—'}</strong><small>{attendanceKnown.length.toLocaleString('ar-SA')} استبيانًا لديه عدد حضور مدخل</small><i>◉</i></article>
        <article className="athar-kpi"><span>عدد المستجيبين</span><strong>{data.loading ? '—' : responses.length.toLocaleString('ar-SA')}</strong><small>ردود الاستبيانات في هذا المجال</small><i>↗</i></article>
        <article className="athar-kpi"><span>نسبة الاستجابة</span><strong>{data.loading ? '—' : responseRate === null ? '—' : responseRate + '٪'}</strong><small>المستجيبون ÷ الحضور المسجل</small><i>٪</i></article>
        <article className="athar-kpi"><span>الاستبيانات النشطة</span><strong>{data.loading ? '—' : active.toLocaleString('ar-SA')}</strong><small>روابط تستقبل التقييمات</small><i>◉</i></article>
        <article className="athar-kpi"><span>متوسط التقييم</span><strong>{data.loading || !ratings.length ? '—' : average + ' / 5'}</strong><small>{ratings.length ? ratings.length.toLocaleString('ar-SA') + ' إجابة تقييمية' : 'بانتظار أول تقييم'}</small><i>☆</i></article>
        <article className="athar-kpi"><span>عدد الاستبيانات</span><strong>{data.loading ? '—' : surveys.length.toLocaleString('ar-SA')}</strong><small>جميع الحالات</small><i>▤</i></article>
      </section>
      <section className="athar-dashboard-section-head"><div><span className="eyebrow">RESPONSE TREND</span><h2>تطور الاستجابات</h2></div><span className="athar-panel-unit">آخر 6 أشهر · {meta.shortTitle}</span></section>
      <section className="athar-panel"><div className="athar-bar-chart" style={{ direction: 'rtl' }}>{monthly.map(item => <div className="athar-bar-column" key={item.key}><strong>{data.loading ? '—' : item.total}</strong><div className="athar-bar-track"><i style={{ height: data.loading ? '0%' : (item.total / maxMonthly * 100) + '%' }} /></div><small>{item.label}</small></div>)}</div>{!data.loading && responses.length === 0 && <div className="athar-chart-empty">بانتظار أول استجابة لهذا المجال؛ ستظهر حركة التقييم هنا.</div>}</section>
      <section className="athar-dashboard-section-head"><div><span className="eyebrow">INDICATOR BREAKDOWN</span><h2>الإحصائيات التفصيلية للإجابات</h2></div><span className="athar-panel-unit">متوسط التقييم · ومؤشر التوصية من 10</span></section>
      <section className="athar-indicator-list">
        {questionResults.length ? questionResults.map((item, index) => <article className="athar-indicator-row" key={item.id}><div><small>مؤشر {String(index + 1).padStart(2, '0')} · {item.question_type === 'rating' ? 'تقييم رقمي' : item.question_type === 'choice' ? 'اختيار من متعدد' : 'إجابة نصية'}</small><h3>{item.prompt}</h3><span>{item.count.toLocaleString('ar-SA')} إجابة</span></div>{item.question_type === 'rating' ? <><div className="athar-rating-summary"><strong>{item.ratingsCount ? item.average.toFixed(1) : '—'}<small>{item.ratingMax === 10 ? ' / 10 متوسط التوصية' : ' / 5 متوسط التقييم'}</small></strong>{item.ratingMax === 10 && item.nps !== null && <small className="athar-nps-score">مؤشر التوصية NPS: {item.nps > 0 ? '+' : ''}{item.nps}</small>}</div><div className={'athar-rating-distribution ' + (item.ratingMax === 10 ? 'athar-nps-distribution' : '')} aria-label={'توزيع التقييمات من واحد إلى ' + item.ratingMax}>{item.ratingDistribution.map(answer => { const score = Number(answer.option); const colors = item.ratingMax === 10 ? (score <= 6 ? '#d97870' : score <= 8 ? '#d7bd72' : '#52b99a') : ({1:'#d97870',2:'#d99a68',3:'#d7bd72',4:'#91b99a',5:'#52b99a'}[score]); const labels = item.ratingMax === 10 ? (score <= 6 ? 'غير موصي' : score <= 8 ? 'محايد' : 'موصي') : ({1:'ضعيف',2:'مقبول',3:'جيد',4:'جيد جدًا',5:'ممتاز'}[score]); return <div className="athar-rating-result" key={answer.option}><div className="athar-rating-result-ring" style={{ '--rating-color': colors, '--rating-fill': answer.percentage + '%' }}><strong>{answer.option}</strong></div><b>{labels}</b><span>{answer.count.toLocaleString('ar-SA')} · {answer.percentage.toFixed(1)}٪</span></div> })}</div>{item.ratingMax === 10 ? <p className="athar-rating-scale-note">١–٦ غير موصين · ٧–٨ محايدون · ٩–١٠ موصون · مؤشر NPS = نسبة الموصين − نسبة غير الموصين</p> : <p className="athar-rating-scale-note">مقياس التقييم: ١ ضعيف · ٢ مقبول · ٣ جيد · ٤ جيد جدًا · ٥ ممتاز</p>}</> : item.question_type === 'choice' ? <div className="athar-choice-breakdown">{item.choices.map(choice => <div key={choice.option}><span>{choice.option}</span><b>{choice.count.toLocaleString('ar-SA')} · {choice.percentage.toFixed(1)}٪</b><i style={{ width: choice.percentage + '%' }} /></div>)}</div> : <div className="athar-text-responses">{item.textAnswers.length ? item.textAnswers.map((answer, answerIndex) => <p key={answerIndex}>“{answer}”</p>) : <small>لا توجد إجابات نصية بعد.</small>}</div>}</article>) : <><div className="athar-dimension-grid">{meta.dimensions.map((dimension, index) => <article className="athar-dimension-card" key={dimension}><span>مؤشر {String(index + 1).padStart(2, '0')}</span><h3>{dimension}</h3><strong>—</strong><small>بانتظار إعداد التقييمات وورود البيانات</small></article>)}</div><div className="athar-chart-empty">المؤشرات الأساسية جاهزة لهذا المجال. ستظهر نتائج القياس تلقائيًا هنا بعد إضافة الأسئلة واستقبال أول الاستجابات.</div></>}
      </section>
      <section className="athar-dashboard-section-head"><div><span className="eyebrow">VOICE OF BENEFICIARIES</span><h2>آراء وملاحظات المستفيدين</h2></div><span className="athar-panel-unit">الإجابات النصية الواردة في الاستبيانات</span></section>
      <section className="athar-panel athar-feedback-panel">
        {(() => {
          const feedbackQuestions = questionResults.filter(item => item.question_type === 'text')
          const feedbackCount = feedbackQuestions.reduce((sum, item) => sum + item.count, 0)
          return feedbackCount ? <div className="athar-feedback-groups">{feedbackQuestions.filter(item => item.textAnswers.length).map(item => <article className="athar-feedback-group" key={item.id}><div className="athar-feedback-heading"><h3>{item.prompt}</h3><span>{item.count.toLocaleString('ar-SA')} مشاركة</span></div><div className="athar-feedback-list">{item.textAnswers.map((answer, index) => <blockquote className="athar-feedback-quote" key={index}>{answer}</blockquote>)}</div></article>)}</div> : <div className="athar-chart-empty">لا توجد آراء نصية واردة حتى الآن. ستظهر هنا ملاحظات المستفيدين عند إرسالها عبر الاستبيانات.</div>
        })()}
      </section>
      <section className="athar-panel athar-prepost-panel">
        <div className="athar-dashboard-section-head"><div><span className="eyebrow">PRE / POST EVALUATION</span><h2>قياس التغير قبل وبعد</h2></div><Link className="impact-outline-btn" to="/admin/impact/surveys">إعداد تقييم قبلي أو بعدي</Link></div>
        <p className="athar-report-hint">تُقارن النماذج التي تحمل رمز الربط نفسه، وتُطابق الأسئلة المتطابقة نصيًا. لا تُعرض مقارنة عند عدم توفر بيانات قابلة للمقارنة.</p>
        {(() => {
          const paired = surveys.filter(item => item.evaluation_pair_key && item.evaluation_phase !== 'single')
          const keys = [...new Set(paired.map(item => item.evaluation_pair_key))]
          const comparisons = keys.map(key => {
            const pre = paired.find(item => item.evaluation_pair_key === key && item.evaluation_phase === 'pre')
            const post = paired.find(item => item.evaluation_pair_key === key && item.evaluation_phase === 'post')
            if (!pre || !post) return null
            const preQuestions = data.questions.filter(q => q.survey_id === pre.id && q.question_type === 'rating')
            const postQuestions = data.questions.filter(q => q.survey_id === post.id && q.question_type === 'rating')
            const pairs = preQuestions.map(q => ({ pre:q, post:postQuestions.find(p => p.prompt.trim().toLocaleLowerCase() === q.prompt.trim().toLocaleLowerCase()) })).filter(x => x.post)
            const averageFor = (surveyId, questionId) => {
              const vals = responses.filter(r => r.survey_id === surveyId).map(r => Number((r.answers || {})[questionId])).filter(v => Number.isFinite(v) && v >= 1 && v <= 5)
              return vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : null
            }
            const rows = pairs.map(pair => {
              const before = averageFor(pre.id, pair.pre.id)
              const after = averageFor(post.id, pair.post.id)
              return { label:pair.pre.prompt, before, after, delta: before !== null && after !== null ? after-before : null }
            })
            return { key, title:pre.title.replace(/قبلي|قبل/gi,'').trim(), preCount:responses.filter(r=>r.survey_id===pre.id).length, postCount:responses.filter(r=>r.survey_id===post.id).length, rows }
          }).filter(Boolean)
          return comparisons.length ? <div className="athar-prepost-list">{comparisons.map(item=><article className="athar-prepost-card" key={item.key}><div><b>{item.title || 'مقارنة قياس'}</b><small>رمز الربط: {item.key} · قبلي: {item.preCount} · بعدي: {item.postCount}</small></div>{item.rows.length ? item.rows.map((row,i)=><div className="athar-prepost-row" key={i}><span>{row.label}</span><strong>{row.before === null ? '—' : row.before.toFixed(2)} <i>→</i> {row.after === null ? '—' : row.after.toFixed(2)}</strong><em className={row.delta > 0 ? 'positive' : row.delta < 0 ? 'negative' : ''}>{row.delta === null ? 'لا توجد بيانات كافية' : (row.delta > 0 ? '+' : '') + row.delta.toFixed(2) + ' نقطة'}</em></div>) : <p>لم يتم العثور على أسئلة تقييم متطابقة بين النموذجين.</p>}</article>)}</div> : <div className="athar-chart-empty">لا توجد أزواج قبلية وبعدية مكتملة لهذا المجال حتى الآن.</div>
        })()}
      </section>
      <AtharDashboardReport category={category} meta={meta} />
      <section className="athar-next-step"><div><span className="eyebrow">NEXT STEP</span><h2>{surveys.length ? 'طوّري أدوات القياس باستمرار' : 'ابدئي بإنشاء أول استبيان لهذا المجال'}</h2><p>أنشئي استبيانًا مرتبطًا بهذا المجال لتجميع بيانات قابلة للمقارنة وتحليلها.</p></div><Link className="impact-primary" to="/admin/impact/surveys">إدارة الاستبيانات ←</Link></section>
    </main>
  )
}

export function ImpactAssistantHome() {
  const access = useImpactAccess()
  if (!access.allowed) return <ImpactAccessNotice loading={access.loading} />
  const destinations = [
    { id: 'meetings', number: '01', title: 'مساعد اللقاءات والفعاليات', description: 'تحليل جودة اللقاءات وقياس تحقق الأهداف والمخرجات.' },
    { id: 'teams', number: '02', title: 'مساعد الفرق والأعضاء', description: 'قراءة الأداء والإنجاز والتعاون وفرص التطوير.' },
    { id: 'partners', number: '03', title: 'مساعد الشراكات', description: 'تحليل قيمة الشراكة وجودة التعاون والأثر المشترك.' },
    { id: 'general', number: '04', title: 'مساعد التقييمات العامة', description: 'تحليل نتائج الاستبيانات والرضا وفرص التحسين.' },
    { id: 'baqaa', number: '05', title: 'مساعد بقاء للاستدامة', description: 'تحليل استدامة البرامج والشراكات والمعرفة من السجلات الفعلية.' }
  ]
  return (
    <main className="impact-page assistant-home">
      <div className="impact-breadcrumb"><Link to="/">الرئيسية</Link><span>/</span><b>مساعد نهج الذكي</b></div>
      <section className="assistant-home-hero">
        <span className="eyebrow">NAHJ LEGAL · AI ASSISTANT</span>
        <h1>مساعد <em>نهج الذكي</em></h1>
        <p>مساحة مستقلة للوصول السريع إلى المساعد الذكي واختيار مجال التحليل المناسب.</p>
      </section>
      <section className="assistant-home-grid">
        {destinations.map(item => (
          <Link className="assistant-home-card" key={item.id} to={'/impact/assistant/' + item.id}>
            <span>{item.number} / NAHJ AI</span>
            <h2>{item.title}</h2>
            <p>{item.description}</p>
            <strong>ابدأ المحادثة ←</strong>
          </Link>
        ))}
      </section>
      <div className="impact-back"><Link to="/">← العودة إلى الرئيسية</Link></div>
    </main>
  )
}

export function ImpactPortal({ portal: requestedPortal }) {
  const access = useImpactAccess()
  const portal = portalInfo[requestedPortal] ? requestedPortal : 'meetings'
  const info = portalInfo[portal]
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [session, setSession] = useState(null)
  const [report, setReport] = useState(null)
  const [generatingReport, setGeneratingReport] = useState(false)
  const [savingReport, setSavingReport] = useState(false)
  const [savedReportId, setSavedReportId] = useState(null)
  const [reportNotice, setReportNotice] = useState('')
  useEffect(() => {
    if (!db) return
    db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = db.auth.onAuthStateChange((_event, current) => setSession(current))
    return () => subscription.unsubscribe()
  }, [])
  const conversation = useMemo(() => messages.length ? messages : [
    { role: 'assistant', content: `مرحبًا بك في ${info?.title || 'بوابة قياس الأثر'}. سأرافقك خطوة بخطوة لفهم الحالة وقياسها. لنبدأ: ${info?.starters?.[0] || 'ما المجال الذي ترغب في قياس أثره؟'}` }
  ], [messages, info])

  if (!access.allowed) return <ImpactAccessNotice loading={access.loading} />
  if (!info) return <main className="impact-page"><div className="impact-chat-card"><h1>البوابة غير موجودة</h1><Link to="/impact">العودة إلى المنظومة</Link></div></main>

  async function sendMessage(event) {
    event.preventDefault()
    const content = draft.trim()
    if (!session?.access_token) {
      setError('سجّلي دخولك بحساب مسؤول نشط لاستخدام مساعد أثَر.')
      return
    }
    if (!content || busy) return
    const nextMessages = [...messages, { role: 'user', content }]
    setMessages(nextMessages)
    setDraft('')
    setBusy(true)
    setError('')
    try {
      const { data, error: invokeError } = await db.functions.invoke('impact-assistant', {
        body: { portal, messages: nextMessages }
      })
      if (invokeError || !data?.reply) throw new Error(data?.error || invokeError?.message || 'تعذر الحصول على رد المساعد.')
      setMessages([...nextMessages, { role: 'assistant', content: data.reply }])
    } catch (err) {
      setError(err.message || 'تعذر الاتصال بالمساعد. حاول مرة أخرى.')
      setMessages(nextMessages)
    } finally {
      setBusy(false)
    }
  }

  async function generateReport() {
    if (!session?.access_token) {
      setError('سجّلي دخولك بحساب مسؤول نشط لإعداد تقرير الأثر.')
      return
    }
    if (generatingReport || busy || messages.filter(message => message.role === 'user').length < 2 || messages[messages.length - 1]?.role !== 'assistant') return
    setGeneratingReport(true)
    setError('')
    setReportNotice('')
    setReport(null)
    setSavedReportId(null)
    try {
      const { data, error: invokeError } = await db.functions.invoke('impact-assistant', {
        body: { portal, mode: 'report', messages }
      })
      if (invokeError || !data?.report) throw new Error(data?.error || invokeError?.message || 'تعذر إنشاء التقرير.')
      setReport(data.report)
    } catch (err) {
      setError(err.message || 'تعذر إنشاء التقرير.')
    } finally {
      setGeneratingReport(false)
    }
  }

  async function saveReport() {
    if (!session?.user?.id || !report || savingReport) return
    setSavingReport(true)
    setError('')
    setReportNotice('')
    const { data, error: saveError } = await db.from('impact_assessments').insert({
      portal,
      title: String(report.title || info.title).slice(0, 180),
      report,
      created_by: session.user.id,
      status: 'draft'
    }).select('id').single()
    if (saveError) {
      setError('تعذر حفظ التقرير. تأكدي من تطبيق ترحيل قاعدة البيانات وصلاحية المسؤول.')
    } else {
      setSavedReportId(data.id)
      setReportNotice('تم حفظ التقرير في سجلات منظومة نهج.')
    }
    setSavingReport(false)
  }

  function resetConversation() {
    setMessages([])
    setDraft('')
    setError('')
    setReport(null)
    setSavedReportId(null)
    setReportNotice('')
  }

  return (
    <main className="impact-page impact-portal-page">
      <div className="impact-breadcrumb"><Link to="/">الرئيسية</Link><span>/</span><Link to="/impact">منظومة الأثر والاستدامة</Link><span>/</span><b>{info.title}</b></div>
      <section className="impact-portal-heading">
        <span className="eyebrow">{info.eyebrow}</span>
        <h1>{info.title}</h1>
        <p>{info.subtitle}</p>
        <div className="impact-portal-desc">{info.description}</div>
      </section>
      <section className="impact-chat-layout">
        <aside className="impact-guide">
          <div className="guide-icon">✧</div>
          <span className="eyebrow">NAHJ AI GUIDE</span>
          <h2>مساعد نهج الذكي</h2>
          <p>مساعد تفاعلي يطرح سؤالًا واحدًا في كل مرة، ويطلب التوضيح عند الحاجة، ثم يبني معك قراءة أولية للنتائج.</p>
          {!session && <div className="note">استخدام مساعد أثَر وحفظ التقارير متاحان للمسؤولين النشطين فقط. <Link to="/admin">دخول المسؤولين ←</Link></div>}
          <div className="guide-points"><span>✓ أسئلة متدرجة</span><span>✓ تحليل مرتبط بالسياق</span><span>✓ فرص تحسين عملية</span></div>
          <button type="button" className="impact-reset" onClick={resetConversation} disabled={busy || generatingReport}>بدء تقييم جديد ↻</button>
          <small>لا تدخل بيانات شخصية أو معلومات سرية.</small>
        </aside>
        <div className="impact-chat-card">
          <div className="chat-head"><div><span className="chat-status" /><strong>جلسة قياس جديدة</strong><small>المساعد متاح عند الطلب</small></div><span className="chat-ai">AI</span></div>
          <div className="chat-messages">
            {conversation.map((message, index) => <div className={`chat-message ${message.role}`} key={index}><span>{message.role === 'assistant' ? 'نهج' : 'أنت'}</span><p>{message.content}</p></div>)}
            {busy && <div className="chat-message assistant"><span>نهج</span><p className="typing">أراجع إجابتك وأجهز الخطوة التالية…</p></div>}
          </div>
          {error && <div className="impact-error">{error}</div>}
          {session?.access_token ? (
            <form className="chat-compose" onSubmit={sendMessage}>
              <textarea value={draft} onChange={event => setDraft(event.target.value)} placeholder="اكتب إجابتك هنا…" rows="2" maxLength="3000" disabled={busy} />
              <button type="submit" disabled={busy || !draft.trim()}>{busy ? '...' : 'إرسال ←'}</button>
            </form>
          ) : (
            <div className="note impact-auth-required">يلزم تسجيل الدخول بحساب مسؤول نشط قبل بدء جلسة قياس الأثر. <Link to="/admin">تسجيل الدخول ←</Link></div>
          )}
          <div className="chat-foot">تُرسل الرسالة عند الضغط على «إرسال» فقط · راجع المخرجات قبل اعتماد أي قرار</div>
          <div className="impact-report-actions">
            <button type="button" className="impact-outline-btn" onClick={generateReport} disabled={!session?.access_token || generatingReport || busy || messages.filter(message => message.role === 'user').length < 2 || messages[messages.length - 1]?.role !== 'assistant'}>
              {generatingReport ? 'جارٍ إعداد التقرير…' : 'إعداد تقرير الأثر'}
            </button>
            <small>يتاح بعد إجابتين على الأقل واكتمال رد المساعد، ويُنشأ عند الطلب فقط.</small>
          </div>
          {report && <section className="impact-report" id="impact-report">
            <div className="impact-report-head"><span className="eyebrow">NAHJ · IMPACT REPORT</span><h2>{report.title}</h2><p>{report.executive_summary}</p></div>
            <div className="impact-report-section"><h3>سياق التقييم</h3><p>{report.context || 'لم تتوفر تفاصيل كافية.'}</p></div>
            <div className="impact-report-section"><h3>المؤشرات والقراءة</h3>
              {report.indicators?.length ? report.indicators.map((item,index)=><article className="impact-indicator" key={index}><b>{item.name}</b><strong>{item.value ?? 'غير متوفر'}</strong><p>{item.interpretation}</p><small>الدليل: {item.evidence || 'لم يذكر'}</small></article>) : <p>لم تتوفر مؤشرات كافية.</p>}
            </div>
            <div className="impact-report-columns">
              <div className="impact-report-section"><h3>نقاط القوة</h3><ul>{(report.strengths || []).map((item,index)=><li key={index}>{item}</li>)}</ul></div>
              <div className="impact-report-section"><h3>الفجوات</h3><ul>{(report.gaps || []).map((item,index)=><li key={index}>{item}</li>)}</ul></div>
            </div>
            <div className="impact-report-section"><h3>التوصيات</h3>
              {(report.recommendations || []).map((item,index)=><article className="impact-recommendation" key={index}><b>{item.action}</b><span>{item.priority || 'أولوية غير محددة'}</span><p>{item.rationale}</p></article>)}
            </div>
            <div className="impact-report-section"><h3>جودة البيانات وحدود القراءة</h3><p>{report.data_quality || 'غير محدد'}</p><ul>{(report.limitations || []).map((item,index)=><li key={index}>{item}</li>)}</ul></div>
            <div className="impact-report-section"><h3>المتابعة المقترحة</h3><ul>{(report.follow_up || []).map((item,index)=><li key={index}>{item}</li>)}</ul></div>
            <div className="impact-report-disclaimer">هذا تقرير أولي مساعد، ولا يمثل اعتمادًا رسميًا أو تقييمًا نهائيًا. راجع البيانات والمؤشرات قبل اتخاذ القرارات.</div>
            <div className="impact-report-actions">
              {session?.user?.id ? <button type="button" className="impact-primary-btn" onClick={saveReport} disabled={savingReport || !!savedReportId}>{savedReportId ? 'تم حفظ التقرير ✓' : savingReport ? 'جارٍ الحفظ…' : 'حفظ التقرير في سجلات نهج'}</button> : <Link className="impact-outline-btn" to="/admin">دخول المسؤول لحفظ التقرير</Link>}
              <button type="button" className="impact-outline-btn" onClick={() => window.print()}>طباعة / حفظ PDF</button>
              {reportNotice && <small className="impact-success">{reportNotice}</small>}
              {savedReportId && <small>رقم التقرير: {savedReportId}</small>}
            </div>
          </section>}
        </div>
      </section>
      <div className="impact-back"><Link to="/impact">← العودة إلى المنظومة</Link></div>
    </main>
  )
}


export function ImpactAdmin() {
  const access = useImpactAccess()
  const [session, setSession] = useState(null)
  const [reports, setReports] = useState([])
  const [selected, setSelected] = useState(null)
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!db) return
    db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = db.auth.onAuthStateChange((_event, current) => setSession(current))
    return () => subscription.unsubscribe()
  }, [])

  async function loadReports() {
    setLoading(true)
    setError('')
    const { data, error: loadError } = await db.from('impact_assessments')
      .select('id,portal,title,report,status,created_at,updated_at')
      .order('created_at', { ascending: false })
      .limit(500)
    if (loadError) {
      setError('تعذر تحميل التقارير. تأكدي من تطبيق ترحيل قاعدة البيانات وأن حسابك مسؤول نشط.')
      setReports([])
    } else {
      setReports(data || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    if (session) loadReports()
  }, [session])

  async function changeStatus(row, status) {
    setError('')
    setNotice('')
    const { error: updateError } = await db.from('impact_assessments')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', row.id)
    if (updateError) {
      setError('تعذر تحديث حالة التقرير.')
      return
    }
    setNotice('تم تحديث حالة التقرير.')
    if (selected?.id === row.id) setSelected({ ...selected, status })
    await loadReports()
  }

  const labels = { meetings: 'تقييم اللقاءات', partners: 'تقييم الشركاء', teams: 'تقييم الفرق والأعضاء', general: 'التقييمات العامة', baqaa: 'منظومة بقاء' }
  const visible = reports.filter(row => filter === 'all' || row.portal === filter)
  const counts = {
    total: reports.length,
    draft: reports.filter(row => row.status === 'draft').length,
    reviewed: reports.filter(row => row.status === 'reviewed').length,
    archived: reports.filter(row => row.status === 'archived').length
  }

  if (!access.allowed) return <ImpactAccessNotice loading={access.loading} />

  if (!session) return (
    <main className="impact-page">
      <div className="impact-chat-card center"><h1>دخول المسؤولين مطلوب</h1><p>سجلات قياس الأثر مخصصة للمسؤولين النشطين فقط.</p><Link className="btn" to="/admin">الانتقال إلى تسجيل الدخول</Link></div>
    </main>
  )

  return (
    <main className="impact-page">
      <div className="impact-breadcrumb"><Link to="/">الرئيسية</Link><span>/</span><Link to="/admin">لوحة الإدارة</Link><span>/</span><b>تقارير قياس الأثر</b></div>
      <section className="impact-portal-heading">
        <span className="eyebrow">NAHJ · IMPACT ADMINISTRATION</span>
        <h1>سجل تقارير الأثر</h1>
        <p>مركز موحّد لحفظ تقارير الأثر والرجوع إليها، ومتابعة مراجعتها وأرشفتها حسب مجال العمل.</p>
      </section>
      <div className="impact-admin-stats">
        <div><strong>{counts.total}</strong><span>إجمالي التقارير</span></div>
        <div><strong>{counts.draft}</strong><span>مسودات</span></div>
        <div><strong>{counts.reviewed}</strong><span>تمت مراجعتها</span></div>
        <div><strong>{counts.archived}</strong><span>مؤرشفة</span></div>
      </div>
      <section className="impact-admin-layout">
        <div className="impact-admin-list">
          <div className="impact-admin-toolbar">
            <select value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="all">كل المجالات</option><option value="meetings">اللقاءات والفعاليات</option><option value="partners">الشركاء</option><option value="teams">الفرق والأعضاء</option><option value="general">التقييمات العامة</option><option value="baqaa">بقاء والاستدامة</option>
            </select>
            <button type="button" className="impact-outline-btn" onClick={loadReports} disabled={loading}>{loading ? 'جارٍ التحديث…' : 'تحديث السجل ↻'}</button>
          </div>
          {error && <div className="impact-error">{error}</div>}
          {notice && <div className="impact-success">{notice}</div>}
          {loading ? <p className="muted">جارٍ تحميل التقارير…</p> : visible.length ? visible.map(row => (
            <button type="button" className={'impact-report-row ' + (selected?.id === row.id ? 'active' : '')} key={row.id} onClick={() => setSelected(row)}>
              <span className="eyebrow">{labels[row.portal] || row.portal}</span>
              <b>{row.title}</b>
              <small>{new Date(row.created_at).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' })}</small>
              <em>{row.status === 'reviewed' ? 'تمت المراجعة' : row.status === 'archived' ? 'مؤرشف' : 'مسودة'}</em>
            </button>
          )) : <p className="muted">لا توجد تقارير محفوظة في هذا السجل حتى الآن.</p>}
        </div>
        <div className="impact-admin-detail">
          {selected ? <>
            <div className="impact-report-head"><span className="eyebrow">{labels[selected.portal] || 'تقرير قياس الأثر'}</span><h2>{selected.title}</h2><p>{selected.report?.executive_summary}</p></div>
            <div className="impact-report-section"><h3>المؤشرات</h3>{(selected.report?.indicators || []).map((item,index)=><article className="impact-indicator" key={index}><b>{item.name}</b><strong>{item.value ?? 'غير متوفر'}</strong><p>{item.interpretation}</p></article>)}</div>
            <div className="impact-report-section"><h3>التوصيات</h3><ul>{(selected.report?.recommendations || []).map((item,index)=><li key={index}><b>{item.action}</b> — {item.rationale}</li>)}</ul></div>
            <div className="impact-report-section"><h3>الفجوات</h3><ul>{(selected.report?.gaps || []).map((item,index)=><li key={index}>{item}</li>)}</ul></div>
            <div className="impact-admin-actions">
              {selected.status !== 'reviewed' && <button type="button" className="impact-primary-btn" onClick={() => changeStatus(selected,'reviewed')}>تحديد كمراجع</button>}
              {selected.status !== 'archived' && <button type="button" className="impact-outline-btn" onClick={() => changeStatus(selected,'archived')}>أرشفة التقرير</button>}
              {selected.status !== 'draft' && <button type="button" className="impact-outline-btn" onClick={() => changeStatus(selected,'draft')}>إعادته لمسودة</button>}
              <button type="button" className="impact-outline-btn" onClick={() => window.print()}>طباعة التقرير</button>
            </div>
          </> : <div className="impact-admin-empty"><span>✧</span><h2>اختار تقريرًا</h2><p>ستظهر تفاصيل التقرير ومؤشراته وتوصياته هنا.</p></div>}
        </div>
      </section>
      <div className="impact-back"><Link to="/admin">← العودة إلى لوحة الإدارة</Link></div>
    </main>
  )
}

const categoryLabels = { meetings: 'اللقاءات والفعاليات', partners: 'الشراكات', teams: 'الفرق والأعضاء', general: 'تقييم عام' }

export function ImpactSurveyAdmin() {
  const access = useImpactAccess()
  const [session, setSession] = useState(null)
  const [surveys, setSurveys] = useState([])
  const [responses, setResponses] = useState([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('meetings')
  const [attendeesCount, setAttendeesCount] = useState('')
  const [evaluationPhase, setEvaluationPhase] = useState('single')
  const [evaluationPairKey, setEvaluationPairKey] = useState('')
  const [questions, setQuestions] = useState([
    { prompt: 'كيف تقيّم جودة التجربة بشكل عام؟', type: 'rating', options: '', dimension: 'operational', required: true },
    { prompt: 'إلى أي مدى توصي ببرامج نهج المقدّمة للمستفيدين؟', type: 'rating10', options: '', dimension: 'development', required: true },
    { prompt: 'ما أكثر جانب أعجبك؟', type: 'text', options: '', dimension: 'knowledge', required: false },
    { prompt: 'ما الذي تقترح تحسينه؟', type: 'text', options: '', dimension: 'development', required: false }
  ])
  const [saving, setSaving] = useState(false)
  const [editingSurveyId, setEditingSurveyId] = useState('')
  const [busyId, setBusyId] = useState('')
  const [attendanceDrafts, setAttendanceDrafts] = useState({})
  const [surveyFilter, setSurveyFilter] = useState('all')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!db) return
    db.auth.getSession().then(({ data }) => setSession(data.session))
  }, [])

  async function loadSurveys() {
    const [surveyResult, responseResult] = await Promise.all([
      db.from('impact_surveys').select('id,title,description,category,status,public_token,attendees_count,evaluation_phase,evaluation_pair_key,created_at').order('created_at', { ascending: false }).limit(200),
      db.from('impact_survey_responses').select('id,survey_id,submitted_at').order('submitted_at', { ascending: false }).limit(3000)
    ])
    if (surveyResult.error || responseResult.error) {
      setError('تعذر تحميل الاستبيانات. تحققي من صلاحية عضوية الفريق ثم أعيدي المحاولة.')
      setSurveys([]); setResponses([]); return
    }
    setSurveys(surveyResult.data || []); setResponses(responseResult.data || [])
  }

  useEffect(() => { if (access.allowed) loadSurveys() }, [access.allowed])

  function updateQuestion(index, key, value) {
    setQuestions(current => current.map((item, i) => i === index ? { ...item, [key]: value } : item))
  }

  function resetSurveyBuilder() {
    setEditingSurveyId('')
    setTitle('')
    setDescription('')
    setCategory('meetings')
    setAttendeesCount('')
    setEvaluationPhase('single')
    setEvaluationPairKey('')
    setQuestions([
      { prompt: 'كيف تقيّم جودة التجربة بشكل عام؟', type: 'rating', options: '', dimension: 'operational', required: true },
      { prompt: 'إلى أي مدى توصي ببرامج نهج المقدّمة للمستفيدين؟', type: 'rating10', options: '', dimension: 'development', required: true },
      { prompt: 'ما أكثر جانب أعجبك؟', type: 'text', options: '', dimension: 'knowledge', required: false },
      { prompt: 'ما الذي تقترح تحسينه؟', type: 'text', options: '', dimension: 'development', required: false }
    ])
  }

  async function startEditSurvey(survey) {
    const responseCount = responses.filter(row => row.survey_id === survey.id).length
    if (survey.status === 'published' || responseCount > 0) {
      setError('لا يمكن تعديل استبيان منشور أو يحتوي على استجابات؛ حفاظًا على سلامة نتائج القياس.')
      return
    }
    setBusyId(survey.id); setError(''); setNotice('')
    const { data, error: questionsError } = await db
      .from('impact_survey_questions')
      .select('id,prompt,question_type,options,is_required,dimension,position')
      .eq('survey_id', survey.id)
      .order('position', { ascending: true })
    if (questionsError) {
      setError('تعذر تحميل أسئلة الاستبيان للتعديل.')
      setBusyId('')
      return
    }
    setEditingSurveyId(survey.id)
    setTitle(survey.title || '')
    setDescription(survey.description || '')
    setCategory(survey.category || 'meetings')
    setAttendeesCount(survey.attendees_count == null ? '' : String(survey.attendees_count))
    setEvaluationPhase(survey.evaluation_phase || 'single')
    setEvaluationPairKey(survey.evaluation_pair_key || '')
    setQuestions((data || []).map(question => ({
      id: question.id,
      prompt: question.prompt || '',
      type: question.question_type === 'rating' && Array.isArray(question.options) && question.options.includes(10) ? 'rating10' : question.question_type || 'rating',
      options: Array.isArray(question.options) ? question.options.join(', ') : '',
      dimension: question.dimension || 'operational',
      required: question.is_required !== false
    })))
    setNotice('أنتِ الآن تعدّلين مسودة الاستبيان. احفظي التغييرات بعد الانتهاء.')
    setBusyId('')
    document.querySelector('.athar-survey-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function createSurvey(event) {
    event.preventDefault()
    if (!session?.user?.id || saving) return
    if (!title.trim() || !questions.length || questions.some(item => !item.prompt.trim())) {
      setError('أكملي عنوان الاستبيان ونصوص جميع الأسئلة.'); return
    }
    if (questions.some(item => item.type === 'choice' && !item.options.split(',').map(v => v.trim()).filter(Boolean).length)) {
      setError('أضيفي خيارات أسئلة الاختيار من متعدد.'); return
    }
    if (evaluationPhase !== 'single' && !evaluationPairKey.trim()) { setError('أدخلي رمزًا موحدًا لربط التقييم القبلي والبعدي.'); return }
    if (category === 'meetings' && (attendeesCount === '' || !Number.isSafeInteger(Number(attendeesCount)) || Number(attendeesCount) < 0)) {
      setError('أدخلي عدد الحضور الفعلي رقمًا صحيحًا، ويمكن أن يكون صفرًا.'); return
    }
    setSaving(true); setError(''); setNotice('')

    const surveyFields = { title: title.trim(), description: description.trim(), category, attendees_count: category === 'meetings' ? Number(attendeesCount) : null, evaluation_phase: evaluationPhase, evaluation_pair_key: evaluationPhase === 'single' ? null : evaluationPairKey.trim() }
    const questionRows = questions.map((item, index) => ({
      survey_id: editingSurveyId || undefined,
      prompt: item.prompt.trim(),
      question_type: item.type === 'rating10' ? 'rating' : item.type,
      options: item.type === 'choice' ? item.options.split(',').map(value => value.trim()).filter(Boolean) : item.type === 'rating10' ? [10] : [],
      is_required: item.required,
      dimension: item.dimension,
      position: index + 1
    }))

    if (editingSurveyId) {
      const { error: updateError } = await db.from('impact_surveys').update({
        ...surveyFields, updated_at: new Date().toISOString()
      }).eq('id', editingSurveyId)
      if (updateError) {
        setError('تعذر تحديث بيانات الاستبيان. لم تُحفظ التعديلات.')
        setSaving(false)
        return
      }
      const { error: deleteError } = await db.from('impact_survey_questions').delete().eq('survey_id', editingSurveyId)
      if (deleteError) {
        setError('تم تحديث بيانات الاستبيان، لكن تعذر تحديث الأسئلة. أعيدي المحاولة أو تحققي من الصلاحيات.')
        setSaving(false)
        await loadSurveys()
        return
      }
      const rowsToInsert = questionRows.map(({ survey_id, ...row }) => ({ ...row, survey_id: editingSurveyId }))
      const { error: insertError } = await db.from('impact_survey_questions').insert(rowsToInsert)
      if (insertError) {
        setError('حُفظت بيانات الاستبيان، لكن تعذرت إعادة حفظ الأسئلة. أعيدي المحاولة.')
        setSaving(false)
        await loadSurveys()
        return
      }
      resetSurveyBuilder()
      setNotice('تم حفظ تعديلات الاستبيان بنجاح.')
      await loadSurveys()
      setSaving(false)
      return
    }

    const { data: survey, error: surveyError } = await db.from('impact_surveys').insert({
      ...surveyFields, created_by: session.user.id, status: 'draft'
    }).select('id').single()
    if (surveyError || !survey) {
      setError('تعذر إنشاء الاستبيان. تحققي من صلاحيات الحساب.')
      setSaving(false)
      return
    }
    const rowsToInsert = questionRows.map(({ survey_id, ...row }) => ({ ...row, survey_id: survey.id }))
    const { error: questionsError } = await db.from('impact_survey_questions').insert(rowsToInsert)
    if (questionsError) {
      setError('تم إنشاء الاستبيان كمسودة، لكن تعذرت إضافة الأسئلة. راجعي صلاحيات قاعدة البيانات.')
    } else {
      resetSurveyBuilder()
      setNotice('تم إنشاء الاستبيان كمسودة. راجعيه ثم انشريه عند الجاهزية.')
      await loadSurveys()
    }
    setSaving(false)
  }

  async function setSurveyStatus(survey, status) {
    setBusyId(survey.id); setError(''); setNotice('')
    if (status === 'published') {
      const { count, error: countError } = await db.from('impact_survey_questions').select('id', { count: 'exact', head: true }).eq('survey_id', survey.id)
      if (countError || !count) { setError('أضيفي سؤالًا واحدًا على الأقل قبل نشر الاستبيان.'); setBusyId(''); return }
    }
    const { error: updateError } = await db.from('impact_surveys').update({ status, updated_at: new Date().toISOString() }).eq('id', survey.id)
    if (updateError) setError('تعذر تحديث حالة الاستبيان.')
    else {
      setNotice(status === 'published' ? 'تم نشر الاستبيان وأصبح رابطه متاحًا.' : status === 'closed' ? 'تم إغلاق الاستبيان وحفظه في الأرشيف. جميع الإجابات والإحصائيات ما زالت محفوظة.' : 'تمت إعادة الاستبيان إلى المسودات.')
      await loadSurveys()
    }
    setBusyId('')
  }

  async function saveAttendance(survey) {
    const raw = attendanceDrafts[survey.id] ?? (survey.attendees_count == null ? '' : String(survey.attendees_count))
    if (raw === '' || !Number.isSafeInteger(Number(raw)) || Number(raw) < 0) {
      setError('أدخلي عدد الحضور رقمًا صحيحًا لا يقل عن صفر.')
      return
    }
    setBusyId(survey.id); setError(''); setNotice('')
    const { error: updateError } = await db.from('impact_surveys')
      .update({ attendees_count: Number(raw), updated_at: new Date().toISOString() })
      .eq('id', survey.id)
    if (updateError) setError('تعذر حفظ عدد الحضور. أعيدي المحاولة.')
    else {
      setNotice('تم حفظ عدد الحضور الفعلي دون تعديل الاستبيان أو استجاباته.')
      await loadSurveys()
    }
    setBusyId('')
  }

  async function copySurveyLink(survey) {
    const url = window.location.origin + (import.meta.env.BASE_URL || '/') + 'rate/' + survey.public_token
    try { await navigator.clipboard.writeText(url); setNotice('تم نسخ رابط التقييم.') }
    catch { setNotice('رابط التقييم: ' + url) }
  }

  const filteredSurveys = surveyFilter === 'all' ? surveys : surveys.filter(survey => survey.category === surveyFilter)

  if (!access.allowed) return <ImpactAccessNotice loading={access.loading} />

  return (
    <main className="impact-page athar-survey-admin">
      <div className="impact-breadcrumb"><Link to="/">الرئيسية</Link><span>/</span><Link to="/impact">أثَر</Link><span>/</span><b>إدارة الاستبيانات</b></div>
      <section className="athar-subpage-heading"><div><span className="eyebrow">ATHAR · SURVEY MANAGEMENT</span><h1>إدارة <em>الاستبيانات</em></h1><p>أنشئي نماذج التقييم، وانشري رابطًا مستقلًا لكل فعالية، وتابعي الردود من لوحة أثَر.</p></div><Link className="impact-outline-btn" to="/impact">العودة إلى لوحة المؤشرات ←</Link></section>
      {error && <div className="impact-error" role="alert">{error}</div>}
      {notice && <div className="impact-inline-notice" role="status">{notice}</div>}
      <section className="athar-survey-layout">
        <form className="athar-panel athar-survey-builder" onSubmit={createSurvey}>
          <div className="athar-panel-heading"><div><span className="eyebrow">{editingSurveyId ? 'EDIT SURVEY' : 'CREATE A FORM'}</span><h2>{editingSurveyId ? 'تعديل الاستبيان' : 'إنشاء استبيان جديد'}</h2></div><span className="athar-step-number">01</span></div>
          <label>عنوان الاستبيان<input value={title} onChange={event => setTitle(event.target.value)} maxLength="180" placeholder="مثال: تقييم لقاء التطوير القانوني" required /></label>
          <label>وصف مختصر<textarea value={description} onChange={event => setDescription(event.target.value)} rows="2" placeholder="وضّحي للمشارك الغرض من التقييم…" /></label>
          <label>نوع القياس<select value={evaluationPhase} onChange={event => setEvaluationPhase(event.target.value)}><option value="single">تقييم واحد</option><option value="pre">تقييم قبلي</option><option value="post">تقييم بعدي</option></select><small className="athar-form-hint">للمقارنة القبلية والبعدية، استخدمي رمز الربط نفسه في النموذجين، وحافظي على تطابق الأسئلة ومقياس التقييم.</small></label>
          {evaluationPhase !== 'single' && <label>رمز ربط القياس القبلي والبعدي<input value={evaluationPairKey} onChange={event => setEvaluationPairKey(event.target.value)} maxLength="80" placeholder="مثال: workshop-leadership-2026" required /></label>}
          <label>مجال التقييم<select value={category} onChange={event => setCategory(event.target.value)}><option value="meetings">اللقاءات والفعاليات</option><option value="partners">الشراكات</option><option value="teams">الفرق والأعضاء</option><option value="general">تقييم عام</option></select></label>
          {category === 'meetings' && <label>عدد الحضور الفعلي في اللقاء<input type="number" min="0" step="1" inputMode="numeric" value={attendeesCount} onChange={event => setAttendeesCount(event.target.value)} placeholder="مثال: 800" required /><small className="athar-form-hint">أدخلي إجمالي الحضور من سجلات اللقاء، وليس عدد من أجابوا الاستبيان.</small></label>}
          <div className="athar-question-builder-head"><h3>أسئلة الاستبيان</h3><button type="button" className="impact-outline-btn" onClick={() => setQuestions(current => [...current, { prompt: '', type: 'rating', options: '', dimension: 'operational', required: true }])}>+ إضافة سؤال</button></div>
          {questions.map((question, index) => <div className="athar-question-editor" key={index}>
            <div className="athar-question-editor-title"><b>السؤال {index + 1}</b>{questions.length > 1 && <button type="button" onClick={() => setQuestions(current => current.filter((_, i) => i !== index))}>حذف</button>}</div>
            <input value={question.prompt} onChange={event => updateQuestion(index, 'prompt', event.target.value)} placeholder="اكتبي السؤال هنا" maxLength="500" required />
            <div className="athar-question-editor-options"><select value={question.type} onChange={event => updateQuestion(index, 'type', event.target.value)}><option value="rating">تقييم من 1 إلى 5</option><option value="rating10">مقياس التوصية من 1 إلى 10</option><option value="choice">اختيار من متعدد</option><option value="text">إجابة نصية</option></select><select value={question.dimension} onChange={event => updateQuestion(index, 'dimension', event.target.value)} aria-label="بُعد الاستدامة"><option value="institutional">المؤسسية</option><option value="operational">التشغيلية</option><option value="knowledge">المعرفية</option><option value="partnerships">الشراكات</option><option value="development">التطويرية</option></select><label className="athar-required-toggle"><input type="checkbox" checked={question.required} onChange={event => updateQuestion(index, 'required', event.target.checked)} /> إلزامي</label></div>
            {question.type === 'choice' && <input value={question.options} onChange={event => updateQuestion(index, 'options', event.target.value)} placeholder="الخيارات مفصولة بفاصلة" required />}
          </div>)}
          <button className="impact-primary-btn athar-create-button" type="submit" disabled={saving}>{saving ? 'جارٍ الحفظ…' : editingSurveyId ? 'حفظ التعديلات' : 'حفظ الاستبيان كمسودة'}</button>
          {editingSurveyId && <button className="impact-outline-btn" type="button" onClick={resetSurveyBuilder} disabled={saving}>إلغاء التعديل</button>}
          <small className="athar-form-hint">يمكن تعديل المسودات التي لم تستقبل استجابات. الاستبيانات المنشورة أو التي تحتوي على ردود تبقى محفوظة لضمان سلامة بيانات الأثر.</small>
        </form>
        <section className="athar-panel athar-survey-list-panel">
          <div className="athar-panel-heading"><div><span className="eyebrow">YOUR SURVEYS</span><h2>الاستبيانات المنشأة</h2></div><span className="athar-count-pill">{filteredSurveys.length} من {surveys.length} استبيان</span></div>
          <div className="athar-survey-filter"><label htmlFor="athar-survey-category-filter">تصفية حسب المجال</label><select id="athar-survey-category-filter" value={surveyFilter} onChange={event => setSurveyFilter(event.target.value)}><option value="all">جميع المجالات</option><option value="meetings">اللقاءات والفعاليات</option><option value="teams">الفرق والأعضاء</option><option value="partners">الشراكات</option><option value="general">التقييمات العامة</option></select></div>
          {filteredSurveys.length ? <div className="athar-survey-list">{filteredSurveys.map(survey => {
            const responseCount = responses.filter(row => row.survey_id === survey.id).length
            const statusLabel = survey.status === 'published' ? 'منشور' : survey.status === 'closed' ? 'مؤرشف' : 'مسودة'
            return <article className="athar-survey-row" key={survey.id}>
              <div className="athar-survey-row-top"><span className={'athar-survey-status ' + survey.status}>{statusLabel}</span><small>{categoryLabels[survey.category] || 'عام'}</small></div>
              <h3>{survey.title}</h3><p>{survey.description || 'لا يوجد وصف مضاف.'}</p>
              {survey.evaluation_phase && survey.evaluation_phase !== 'single' && <small className="athar-survey-status">{survey.evaluation_phase === 'pre' ? 'تقييم قبلي' : 'تقييم بعدي'} · رمز الربط: {survey.evaluation_pair_key || 'غير محدد'}</small>}
              <div className="athar-survey-row-meta"><b>{responseCount.toLocaleString('ar-SA')} مستجيب</b><small>{survey.attendees_count == null ? 'الحضور غير مسجل' : Number(survey.attendees_count).toLocaleString('ar-SA') + ' حضور فعلي'}</small></div>
              {survey.category === 'meetings' && <div className="athar-survey-row-actions"><label>عدد الحضور الفعلي<input type="number" min="0" step="1" inputMode="numeric" value={attendanceDrafts[survey.id] ?? (survey.attendees_count == null ? '' : String(survey.attendees_count))} onChange={event => setAttendanceDrafts(current => ({ ...current, [survey.id]: event.target.value }))} placeholder="أدخلي عدد الحضور" /></label><button className="impact-primary-btn" type="button" disabled={busyId === survey.id} onClick={() => saveAttendance(survey)}>{busyId === survey.id ? 'جارٍ الحفظ…' : 'حفظ عدد الحضور'}</button></div>}
              {survey.attendees_count != null && <small className="athar-form-hint">نسبة الاستجابة: {survey.attendees_count > 0 ? (responseCount / survey.attendees_count * 100).toFixed(1) + '٪' : '—'} · محسوبة من الحضور الفعلي</small>}
              <div className="athar-survey-row-actions">
                {(survey.status === 'draft' || survey.status === 'closed') && responseCount === 0 && <button className="impact-outline-btn" type="button" disabled={busyId === survey.id} onClick={() => startEditSurvey(survey)}>تعديل الاستبيان</button>}
                {survey.status === 'draft' && <button className="impact-primary-btn" type="button" disabled={busyId === survey.id} onClick={() => setSurveyStatus(survey, 'published')}>نشر الاستبيان</button>}
                {survey.status === 'published' && <button className="impact-outline-btn" type="button" disabled={busyId === survey.id} onClick={() => setSurveyStatus(survey, 'closed')}>إغلاق وأرشفة الاستبيان</button>}
                {survey.status === 'closed' && <button className="impact-outline-btn" type="button" disabled={busyId === survey.id} onClick={() => setSurveyStatus(survey, 'published')}>إعادة النشر</button>}
                {survey.status === 'published' && <button className="impact-outline-btn" type="button" onClick={() => copySurveyLink(survey)}>نسخ رابط التقييم</button>}
              </div>
            </article>
          })}</div> : <div className="athar-empty-state"><span>✧</span><h3>لا توجد استبيانات حتى الآن</h3><p>{surveys.length ? 'لا توجد استبيانات ضمن المجال المحدد. اختاري مجالًا آخر أو اعرضي جميع المجالات.' : 'ابدئي بإنشاء أول استبيان من النموذج المقابل، وستظهر جميع الاستبيانات هنا.'}</p></div>}
        </section>
      </section>
    </main>
  )
}

export function ImpactSurveyPublic({ token }) {
  const { lang, setLang } = useLanguage()
  const en = lang === 'en'
  const [survey, setSurvey] = useState(null)
  const [answers, setAnswers] = useState({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  useEffect(() => {
    let alive = true
    async function loadSurvey() {
      setLoading(true); setError('')
      const { data, error: loadError } = await db.rpc('get_public_impact_survey', { p_token: token })
      if (!alive) return
      if (loadError || !data) { setSurvey(null); setError('هذا الرابط غير متاح حاليًا. قد يكون الاستبيان مغلقًا أو انتهت مدته.') }
      else setSurvey(data)
      setLoading(false)
    }
    if (token) loadSurvey()
    else { setError('رابط التقييم غير مكتمل.'); setLoading(false) }
    return () => { alive = false }
  }, [token])

  async function submit(event) {
    event.preventDefault()
    if (!survey || submitting) return
    const missing = survey.questions.find(question => question.is_required && (answers[question.id] === undefined || answers[question.id] === ''))
    if (missing) { setError((en?'Please answer: ':'فضلاً أجيبي عن السؤال: ') + missing.prompt); return }
    setSubmitting(true); setError('')
    const { error: submitError } = await db.rpc('submit_impact_survey', { p_token: token, p_answers: answers })
    if (submitError) setError(en?'Unable to submit. The survey may have just closed; refresh and try again.':'تعذر إرسال التقييم. قد يكون الرابط أُغلق للتو؛ حدّثي الصفحة وحاولي مرة أخرى.')
    else setSubmitted(true)
    setSubmitting(false)
  }

  return (
    <main className="impact-page athar-public-survey" dir={en ? "ltr" : "rtl"}>
      <div className="athar-public-brand"><span>أثَــر</span><small>NAHJ LEGAL · FEEDBACK PORTAL</small><button type="button" className="language-switch" onClick={()=>setLang(en?"ar":"en")}>{en?"العربية":"English"} ↔</button></div>
      {loading ? <section className="athar-public-card center"><div className="athar-loading-mark">✧</div><h1>{en?"Preparing your survey":"جارٍ تجهيز نموذج التقييم"}</h1><p>{en?"Just a moment.":"لحظات ونكون جاهزين."}</p></section> :
        submitted ? <section className="athar-public-card center"><div className="athar-success-mark">✓</div><span className="eyebrow">RESPONSE RECEIVED</span><h1>{en?"Thank you for participating":"شكرًا لمشاركتك"}</h1><p>{en?"Your response has been received and will help us improve the experience and its impact.":"وصل تقييمك بنجاح، ويساعدنا رأيك على تطوير التجربة وتحسين أثرها."}</p></section> :
        survey ? <form className="athar-public-card" onSubmit={submit}>
          <span className="eyebrow">{en ? ({meetings:'Events & Activities',teams:'Teams & Members',partners:'Partners',general:'General Review'})[survey.category] : (categoryLabels[survey.category] || 'تقييم أثَر')}</span><h1>{survey.title}</h1>
          <p className="athar-public-description">{(en && survey.description_en) || survey.description || (en?'Thank you for your time. Your answers help us improve.':'نقدّر وقتك ومشاركتك. تساعدنا إجاباتك على تحسين التجربة.')}</p>
          <div className="athar-public-progress"><span>{survey.questions.length} {en?"questions":"أسئلة"}</span><span>{en?"Estimated time: 2 minutes":"الوقت المتوقع: دقيقتان"}</span></div>
          {survey.questions.map((question, index) => <section className="athar-public-question" key={question.id}>
            <label><b>{index + 1}. {(en && question.prompt_en) || question.prompt}</b>{question.is_required && <em>*</em>}</label>
            {question.question_type === 'rating' && (() => { const scaleMax = Array.isArray(question.options) && question.options.includes(10) ? 10 : 5; return <><div className={'athar-rating-options athar-rating-circles ' + (scaleMax === 10 ? 'athar-nps-scale' : '')} role="radiogroup" aria-label={question.prompt}>{Array.from({ length: scaleMax }, (_, index) => index + 1).map(value => <button key={value} type="button" aria-pressed={Number(answers[question.id]) === value} className={Number(answers[question.id]) === value ? 'selected' : ''} onClick={() => setAnswers(current => ({ ...current, [question.id]: value }))}><span className="athar-rating-circle">{value}</span></button>)}</div>{scaleMax === 10 && <div className="athar-nps-endpoints"><span>{en ? 'Not at all likely to recommend' : 'لا أوصي بها إطلاقًا'}</span><span>{en ? 'Extremely likely to recommend' : 'أوصي بها بشدة'}</span></div>}{scaleMax === 5 && <small className="athar-rating-scale-note">{en ? '1 Poor · 2 Fair · 3 Good · 4 Very good · 5 Excellent' : '١ ضعيف · ٢ مقبول · ٣ جيد · ٤ جيد جدًا · ٥ ممتاز'}</small>}</> })()}
            {question.question_type === 'choice' && <div className="athar-choice-options">{(question.options || []).map(option => <label key={option}><input type="radio" name={question.id} checked={answers[question.id] === option} onChange={() => setAnswers(current => ({ ...current, [question.id]: option }))} />{option}</label>)}</div>}
            {question.question_type === 'text' && <textarea rows="3" maxLength="2000" value={answers[question.id] || ''} onChange={event => setAnswers(current => ({ ...current, [question.id]: event.target.value }))} placeholder={en?"Write your answer here…":"اكتبي إجابتك هنا…"} />}
          </section>)}
          {error && <div className="impact-error" role="alert">{error}</div>}
          <button className="impact-primary-btn athar-submit-response" type="submit" disabled={submitting}>{submitting ? (en ? 'Submitting…' : 'جارٍ إرسال التقييم…') : (en ? 'Submit Review' : 'إرسال التقييم')}</button>
          <small className="athar-privacy-note">{en ? "Your answers are used to improve initiatives and measure their impact. This page does not expose internal system data." : "إجاباتك تُستخدم لتحسين جودة المبادرات وقياس أثرها. لا تتضمن هذه الصفحة وصولًا إلى بيانات المنظومة الداخلية."}</small>
        </form> :
        <section className="athar-public-card center"><div className="athar-loading-mark">!</div><h1>نموذج التقييم غير متاح</h1><p>{error || 'تحققي من الرابط أو تواصلي مع فريق نهج.'}</p></section>}
    </main>
  )
}


const ATHAR_KPI_METRICS = [
  { key:'response_rate', label:'نسبة الاستجابة', unit:'%', description:'عدد الاستجابات ÷ إجمالي الحضور المسجل × 100' },
  { key:'average_rating', label:'متوسط التقييم', unit:'/ 5', description:'متوسط إجابات أسئلة التقييم من 1 إلى 5' },
  { key:'attendance', label:'إجمالي الوصول', unit:'حاضر', description:'مجموع أعداد الحضور التي أدخلها المسؤولون' },
  { key:'active_surveys', label:'الاستبيانات النشطة', unit:'استبيان', description:'عدد روابط الاستبيانات المنشورة حاليًا' },
  { key:'prepost_delta', label:'التغير القبلي/البعدي', unit:'نقطة', description:'متوسط الفرق بين القياس البعدي والقبلي للأسئلة المتطابقة' }
]

export function ImpactKPIDashboard() {
  const access = useImpactAccess()
  const data = useAtharSurveyData(access.allowed)
  const { lang } = useLanguage()
  const en = lang === 'en'
  const [category,setCategory] = useState('meetings')
  const [targets,setTargets] = useState([])
  const [metricKey,setMetricKey] = useState('response_rate')
  const [targetValue,setTargetValue] = useState('')
  const [period,setPeriod] = useState('شهري')
  const [saving,setSaving] = useState(false)
  const [notice,setNotice] = useState('')
  const [error,setError] = useState('')
  const [userId,setUserId] = useState('')
  useEffect(()=>{ if(!db) return; db.auth.getUser().then(({data})=>setUserId(data.user?.id || '')) },[])
  async function loadTargets(){
    const {data,error}=await db.from('impact_kpi_targets').select('*').eq('category',category).eq('active',true)
    if(error){setError(en?'Could not load KPI targets.':'تعذر تحميل مستهدفات المؤشرات.');return}
    setTargets(data||[])
  }
  useEffect(()=>{if(access.allowed)loadTargets()},[access.allowed,category])
  const scoped = data.surveys.filter(s=>s.category===category)
  const scopedIds = new Set(scoped.map(s=>s.id))
  const responses = data.responses.filter(r=>scopedIds.has(r.survey_id))
  const qIds = new Set(data.questions.filter(q=>scopedIds.has(q.survey_id)&&q.question_type==='rating').map(q=>q.id))
  const ratings = responses.flatMap(r=>Object.entries(r.answers||{}).filter(([id,v])=>qIds.has(id)&&Number(v)>=1&&Number(v)<=5).map(([,v])=>Number(v)))
  const attended = scoped.filter(s=>s.attendees_count!=null)
  const attendance = attended.reduce((sum,s)=>sum+Number(s.attendees_count||0),0)
  const knownResponseCount = responses.filter(r=>attended.some(s=>s.id===r.survey_id)).length
  const rate = attendance>0 ? knownResponseCount/attendance*100 : null
  const active = scoped.filter(s=>s.status==='published').length
  const pairs = scoped.filter(s=>s.evaluation_pair_key && s.evaluation_phase!=='single')
  const pairKeys = [...new Set(pairs.map(s=>s.evaluation_pair_key))]
  const deltas = pairKeys.flatMap(key=>{
    const pre=pairs.find(s=>s.evaluation_pair_key===key&&s.evaluation_phase==='pre')
    const post=pairs.find(s=>s.evaluation_pair_key===key&&s.evaluation_phase==='post')
    if(!pre||!post)return []
    const pqs=data.questions.filter(q=>q.survey_id===pre.id&&q.question_type==='rating')
    const oqs=data.questions.filter(q=>q.survey_id===post.id&&q.question_type==='rating')
    return pqs.flatMap(q=>{
      const other=oqs.find(x=>x.prompt.trim().toLowerCase()===q.prompt.trim().toLowerCase())
      if(!other)return []
      const avg=(sid,qid)=>{const a=data.responses.filter(r=>r.survey_id===sid).map(r=>Number((r.answers||{})[qid])).filter(v=>Number.isFinite(v)&&v>=1&&v<=5);return a.length?a.reduce((x,y)=>x+y,0)/a.length:null}
      const before=avg(pre.id,q.id),after=avg(post.id,other.id)
      return before===null||after===null?[]:[after-before]
    })
  })
  const actuals = { response_rate:rate, average_rating:ratings.length?ratings.reduce((a,b)=>a+b,0)/ratings.length:null, attendance, active_surveys:active, prepost_delta:deltas.length?deltas.reduce((a,b)=>a+b,0)/deltas.length:null }
  async function saveTarget(event){
    event.preventDefault()
    if(!userId||targetValue===''||!Number.isFinite(Number(targetValue))||Number(targetValue)<0){setError(en?'Enter a valid non-negative target.':'أدخلي مستهدفًا رقميًا صحيحًا لا يقل عن صفر.');return}
    setSaving(true);setError('');setNotice('')
    const metric=ATHAR_KPI_METRICS.find(m=>m.key===metricKey)
    const {error}=await db.from('impact_kpi_targets').upsert({category,metric_key:metricKey,target_value:Number(targetValue),unit:metric.unit,period_label:period,created_by:userId,updated_at:new Date().toISOString()},{onConflict:'category,metric_key'})
    if(error)setError(en?'Unable to save KPI target.':'تعذر حفظ مستهدف المؤشر.')
    else{setNotice(en?'KPI target saved.':'تم حفظ مستهدف المؤشر.');setTargetValue('');await loadTargets()}
    setSaving(false)
  }
  if(!access.allowed)return <ImpactAccessNotice loading={access.loading}/>
  return <main className="impact-page athar-dashboard" dir={en?'ltr':'rtl'}>
    <div className="impact-breadcrumb"><Link to="/impact">{en?'Impact':'أثَر'}</Link><span>/</span><b>{en?'KPI Program':'برنامج مؤشرات الأداء'}</b></div>
    <section className="athar-dashboard-hero"><div><span className="eyebrow">NAHJ · PERFORMANCE MANAGEMENT</span><h1>{en?'Key Performance':'مؤشرات الأداء'} <em>{en?'Indicators':'الرئيسية'}</em></h1><p>{en?'Track actual performance against targets defined by your team. Actuals are calculated from recorded data; no target is assumed.':'تابعي الأداء الفعلي مقارنة بالمستهدفات التي تحددها الإدارة. تُحسب النتائج من البيانات المسجلة ولا تُفترض مستهدفات من النظام.'}</p><div className="athar-dashboard-actions"><Link className="impact-outline-btn" to="/impact">{en?'Back to Athar':'العودة إلى أثَر'}</Link></div></div><div className="athar-dashboard-mark"><span>KPI</span><small>DEFINE · MEASURE · IMPROVE</small><i>✧</i></div></section>
    <section className="athar-kpi-toolbar"><label>{en?'Measurement area':'مجال القياس'}<select value={category} onChange={e=>setCategory(e.target.value)}><option value="meetings">{en?'Events':'اللقاءات والفعاليات'}</option><option value="teams">{en?'Teams':'الفرق والأعضاء'}</option><option value="partners">{en?'Partners':'الشركاء'}</option><option value="general">{en?'General':'التقييمات العامة'}</option></select></label><span>{en?'Targets are set by administrators.':'المستهدفات تُحدد من الإدارة.'}</span></section>
    {error&&<div className="impact-error">{error}</div>}{notice&&<div className="impact-inline-notice">{notice}</div>}
    <section className="athar-kpi-grid athar-kpi-circular-grid">{ATHAR_KPI_METRICS.map(metric=>{const target=targets.find(t=>t.metric_key===metric.key);const actual=actuals[metric.key];const progress=target&&actual!==null?Math.max(0,Math.min(100,actual/Number(target.target_value||1)*100)):null;const value=actual===null||actual===undefined?'—':(metric.key==='response_rate'?actual.toFixed(1)+'%':metric.key==='average_rating'?actual.toFixed(2)+'/5':actual.toLocaleString('ar-SA'));return <article className="athar-kpi athar-kpi-circular" key={metric.key}><div className="athar-kpi-circle" style={{'--kpi-progress':(progress??0)+'%'}}><div><strong>{value}</strong><small>{progress===null?(en?'Actual':'فعلي'):(Math.round(progress)+'%')}</small></div></div><div className="athar-kpi-circular-copy"><span>{en?({response_rate:'Response Rate',average_rating:'Average Rating',attendance:'Attendance Reach',active_surveys:'Active Surveys',prepost_delta:'Pre/Post Change'})[metric.key]:metric.label}</span><small>{target?(en?'Target: ':'المستهدف: ')+target.target_value+' '+target.unit+' · '+target.period_label:(en?'Target not set':'لم يُحدد مستهدف')}</small><p className="athar-kpi-description">{en?({response_rate:'Responses divided by recorded attendance.',average_rating:'Mean score across 1–5 rating answers.',attendance:'Sum of recorded attendance counts.',active_surveys:'Published surveys currently accepting responses.',prepost_delta:'Mean post-minus-pre score for matched questions.'})[metric.key]:metric.description}</p></div></article>})}</section>
    <section className="athar-panel athar-kpi-editor"><div className="athar-panel-heading"><div><span className="eyebrow">KPI TARGET MANAGEMENT</span><h2>{en?'Set a KPI target':'تحديد مستهدفات المؤشرات'}</h2></div></div><form onSubmit={saveTarget} className="athar-kpi-target-form"><label>{en?'Indicator':'المؤشر'}<select value={metricKey} onChange={e=>setMetricKey(e.target.value)}>{ATHAR_KPI_METRICS.map(m=><option key={m.key} value={m.key}>{en?m.key.replaceAll('_',' '):m.label}</option>)}</select></label><label>{en?'Target value':'القيمة المستهدفة'}<input type="number" min="0" step="0.01" value={targetValue} onChange={e=>setTargetValue(e.target.value)} placeholder="—" required/></label><label>{en?'Period':'الفترة'}<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="شهري">{en?'Monthly':'شهري'}</option><option value="ربع سنوي">{en?'Quarterly':'ربع سنوي'}</option><option value="سنوي">{en?'Annual':'سنوي'}</option></select></label><button className="impact-primary-btn" disabled={saving}>{saving?(en?'Saving…':'جارٍ الحفظ…'):(en?'Save target':'حفظ المستهدف')}</button></form><small className="athar-form-hint">{en?'Targets are stored per category and metric. Progress is shown only when both an actual and a target exist.':'يُحفظ المستهدف لكل مجال ومؤشر. لا تظهر نسبة الإنجاز إلا عند توفر قيمة فعلية ومستهدف.'}</small></section>
  </main>
}
