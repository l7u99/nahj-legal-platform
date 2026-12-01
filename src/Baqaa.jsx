import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from './lib'

const categories = [
  { id: 'programs', number: '01', title: 'استدامة البرامج والمبادرات', short: 'البرامج والمبادرات', icon: '↻', desc: 'متابعة استمرار البرامج بعد تنفيذها، وتكرارها وتطويرها في دورات لاحقة.' },
  { id: 'partnerships', number: '02', title: 'استدامة الشراكات', short: 'الشراكات', icon: '◇', desc: 'متابعة الشراكات الفعّالة وتجديدها واستمرار التعاون بين الأطراف.' },
  { id: 'knowledge', number: '03', title: 'استدامة المعرفة والمخرجات', short: 'المعرفة والمخرجات', icon: '▤', desc: 'توثيق المخرجات المعرفية وقياس حفظها وإعادة استخدامها وتطويرها.' }
]
const statuses = [
  { value: 'planned', label: 'مخطط' },
  { value: 'active', label: 'قائم' },
  { value: 'continued', label: 'مستمر' },
  { value: 'renewed', label: 'متجدد' },
  { value: 'paused', label: 'متوقف مؤقتًا' },
  { value: 'completed', label: 'مكتمل' }
]
const emptyForm = { category: 'programs', title: '', description: '', owner_name: '', partner_name: '', status: 'active', start_date: '', review_date: '', evidence_count: '0', reuse_count: '0', notes: '' }

function useBaqaaAccess() {
  const [access, setAccess] = useState({ loading: true, allowed: false })
  useEffect(() => {
    let alive = true
    async function check() {
      if (!db) { if (alive) setAccess({ loading: false, allowed: false }); return }
      const { data: sessionData } = await db.auth.getSession()
      const session = sessionData?.session
      if (!session?.user?.id) { if (alive) setAccess({ loading: false, allowed: false }); return }
      const { data, error } = await db.rpc('is_active_impact_member')
      if (alive) setAccess({ loading: false, allowed: !error && data === true })
    }
    check()
    const { data: { subscription } } = db.auth.onAuthStateChange(() => check())
    return () => { alive = false; subscription.unsubscribe() }
  }, [])
  return access
}

function BaqaaLogin({ loading }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function login(event) {
    event.preventDefault()
    if (busy || !username.trim() || !password) return
    setBusy(true); setError('')
    try {
      const { data, error: loginError } = await db.functions.invoke('admin-login', { body: { username: username.trim(), password } })
      if (loginError || !data?.access_token || !data?.refresh_token) throw new Error('بيانات الدخول غير صحيحة أو أن الحساب غير معتمد.')
      const { error: sessionError } = await db.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token })
      if (sessionError) throw new Error('تعذر إنشاء جلسة الدخول.')
    } catch (err) { setError(err.message || 'تعذر تسجيل الدخول.') }
    finally { setBusy(false) }
  }
  return <main className="baqaa-page"><section className="baqaa-login"><span className="eyebrow">NAHJ LEGAL · MEMBERS ACCESS</span><h1>{loading ? 'جارٍ التحقق من صلاحية الدخول…' : 'دخول منظومة بقاء'}</h1><p>الدخول متاح لأعضاء نهج المعتمدين، باستخدام بيانات دخول المنظومة نفسها.</p>{!loading && <form className="form" onSubmit={login}><label>اسم المستخدم<input value={username} onChange={e=>setUsername(e.target.value)} required autoComplete="username"/></label><label>كلمة المرور<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>{error && <div className="impact-error">{error}</div>}<button className="btn" disabled={busy}>{busy ? 'جارٍ الدخول…' : 'دخول المنظومة ←'}</button></form>}</section></main>
}

export default function BaqaaHome({ category: selectedCategory = 'all' }) {
  const access = useBaqaaAccess()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter] = useState(selectedCategory)
  const [notice, setNotice] = useState('')

  async function loadRecords() {
    if (!db) return
    setLoading(true); setError('')
    const { data, error: queryError } = await db.from('sustainability_records')
      .select('id,category,title,description,owner_name,partner_name,status,start_date,review_date,evidence_count,reuse_count,notes,created_at')
      .order('created_at', { ascending: false }).limit(2000)
    if (queryError) setError('تعذر تحميل بيانات الاستدامة. تحققي من صلاحية الدخول وحاولي التحديث.')
    setRecords(data || [])
    setLoading(false)
  }

  useEffect(() => {
    if (access.allowed) loadRecords()
  }, [access.allowed])

  useEffect(() => { setFilter(selectedCategory) }, [selectedCategory])

  const stats = useMemo(() => categories.map(item => {
    const rows = records.filter(record => record.category === item.id)
    const ongoing = rows.filter(record => ['active','continued','renewed'].includes(record.status)).length
    const rate = rows.length ? Math.round(ongoing / rows.length * 100) : 0
    return { ...item, total: rows.length, ongoing, rate, evidence: rows.reduce((sum, row) => sum + Number(row.evidence_count || 0), 0), reused: rows.reduce((sum, row) => sum + Number(row.reuse_count || 0), 0) }
  }), [records])
  const visibleRecords = filter === 'all' ? records : records.filter(record => record.category === filter)
  const totalOngoing = records.filter(record => ['active','continued','renewed'].includes(record.status)).length
  const overallRate = records.length ? Math.round(totalOngoing / records.length * 100) : 0

  async function saveRecord(event) {
    event.preventDefault()
    if (saving || !form.title.trim()) return
    setSaving(true); setNotice(''); setError('')
    const { data: sessionData } = await db.auth.getSession()
    const payload = { ...form, start_date: form.start_date || null, review_date: form.review_date || null, title: form.title.trim(), evidence_count: Math.max(0, Number(form.evidence_count) || 0), reuse_count: Math.max(0, Number(form.reuse_count) || 0), created_by: sessionData?.session?.user?.id || null }
    const { error: insertError } = await db.from('sustainability_records').insert(payload)
    if (insertError) setError('تعذر حفظ السجل: ' + insertError.message)
    else { setForm(emptyForm); setShowForm(false); setNotice('تم حفظ السجل وتحديث مؤشرات الاستدامة.'); await loadRecords() }
    setSaving(false)
  }

  async function updateStatus(id, status) {
    const { error: updateError } = await db.from('sustainability_records').update({ status, updated_at: new Date().toISOString() }).eq('id', id)
    if (updateError) setError('تعذر تحديث حالة السجل.')
    else await loadRecords()
  }

  if (!access.allowed) return <BaqaaLogin loading={access.loading} />

  return <main className="baqaa-page">
    <div className="impact-breadcrumb"><Link to="/">الرئيسية</Link><span>/</span><b>بقاء · منظومة استدامة العمل</b><Link className="baqaa-back" to="/impact">الانتقال إلى أثَر ↗</Link></div>
    <section className="baqaa-hero">
      <span className="eyebrow">NAHJ LEGAL · SUSTAINABILITY SYSTEM</span>
      <div className="baqaa-mark">بقاء <i>✧</i></div>
      <h1>منظومة <em>بقاء</em></h1>
      <p>من توثيق الإنجاز إلى متابعة استمراره؛ منظومة رقمية لقياس استدامة برامج نهج وشراكاته ومعرفته ومخرجاته.</p>
      <div className="baqaa-hero-meta"><span>03 مسارات للاستدامة</span><span>مؤشرات مرتبطة بالبيانات المسجلة</span><span>تحديث مباشر للإحصائيات</span></div>
    </section>
    {error && <div className="impact-inline-notice" role="alert">{error}</div>}
    {notice && <div className="baqaa-success" role="status">{notice}</div>}
    <section className="baqaa-assistant-entry"><div className="baqaa-assistant-symbol">✧</div><div><span className="eyebrow">NAHJ AI · BAQAA</span><h2>مساعد بقاء الذكي</h2><p>اسأليه عن مؤشرات الاستدامة، السجلات التي تحتاج متابعة، وفجوات البرامج والشراكات والمعرفة. إجاباته مرتبطة بالبيانات المسجلة في المنظومة.</p></div><Link className="impact-primary" to="/impact/assistant/baqaa">ابدأ المحادثة الذكية ←</Link></section>
    <section className="baqaa-overview">
      <div className="baqaa-overview-main"><small>مؤشر الاستدامة العام</small><strong>{loading ? '—' : overallRate + '%'}</strong><span>نسبة السجلات القائمة أو المستمرة أو المتجددة من إجمالي السجلات</span><div className="baqaa-progress"><i style={{width: overallRate + '%'}}/></div></div>
      <div><small>إجمالي السجلات</small><strong>{loading ? '—' : records.length.toLocaleString('ar-SA')}</strong><span>برنامجًا وشراكة ومخرجًا معرفيًا</span></div>
      <div><small>السجلات المستمرة</small><strong>{loading ? '—' : totalOngoing.toLocaleString('ar-SA')}</strong><span>قائم أو مستمر أو متجدد</span></div>
    </section>
    <div className="baqaa-section-heading"><div><span className="eyebrow">SUSTAINABILITY DIMENSIONS</span><h2>مسارات الاستدامة</h2><p>لكل مسار سجلاته ومؤشراته، وتُجمع نتائجه في المؤشر العام.</p></div><button className="impact-primary" onClick={()=>setShowForm(v=>!v)}>{showForm ? 'إغلاق النموذج' : '+ إضافة سجل استدامة'}</button></div>
    <section className="baqaa-cards">
      {stats.map(item=><button type="button" key={item.id} className={'baqaa-card ' + (filter===item.id?'selected':'')} onClick={()=>setFilter(filter===item.id?'all':item.id)}>
        <div className="baqaa-card-top"><span>{item.number} / BAQAA INDICATORS</span><b>{item.icon}</b></div><h3>{item.title}</h3><p>{item.desc}</p>
        <div className="baqaa-card-stats"><div><strong>{loading?'—':item.total.toLocaleString('ar-SA')}</strong><small>إجمالي السجلات</small></div><div><strong>{loading?'—':item.rate+'%'}</strong><small>معدل الاستدامة</small></div></div>
        <div className="baqaa-card-foot"><span>{loading?'—':item.ongoing+' سجل مستمر'}</span><span>عرض السجلات ←</span></div>
      </button>)}
    </section>
    {showForm && <section className="baqaa-form-panel"><div className="baqaa-section-heading"><div><span className="eyebrow">NEW SUSTAINABILITY RECORD</span><h2>إضافة سجل جديد</h2></div></div><form className="baqaa-form" onSubmit={saveRecord}>
      <label>المسار<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
      <label>اسم البرنامج / الشراكة / المخرج<input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required maxLength={180}/></label>
      <label>وصف مختصر<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
      <label>المسؤول / مالك السجل<input value={form.owner_name} onChange={e=>setForm({...form,owner_name:e.target.value})}/></label>
      <label>اسم الشريك (إن وجد)<input value={form.partner_name} onChange={e=>setForm({...form,partner_name:e.target.value})}/></label>
      <label>الحالة<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{statuses.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
      <label>تاريخ البداية<input type="date" value={form.start_date} onChange={e=>setForm({...form,start_date:e.target.value})}/></label>
      <label>موعد المراجعة القادمة<input type="date" value={form.review_date} onChange={e=>setForm({...form,review_date:e.target.value})}/></label>
      <label>عدد الأدلة / المخرجات الموثقة<input type="number" min="0" value={form.evidence_count} onChange={e=>setForm({...form,evidence_count:e.target.value})}/></label>
      <label>عدد مرات إعادة الاستخدام<input type="number" min="0" value={form.reuse_count} onChange={e=>setForm({...form,reuse_count:e.target.value})}/></label>
      <label className="baqaa-form-wide">ملاحظات وأدلة الاستمرار<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      <div className="baqaa-form-wide"><button className="impact-primary" disabled={saving}>{saving?'جارٍ الحفظ…':'حفظ السجل وتحديث المؤشرات ←'}</button></div>
    </form></section>}
    <section className="baqaa-records"><div className="baqaa-section-heading"><div><span className="eyebrow">LIVE SUSTAINABILITY REGISTER</span><h2>{filter==='all'?'سجل الاستدامة':categories.find(c=>c.id===filter)?.title}</h2><p>تُحتسب المؤشرات من السجلات المحفوظة هنا فقط.</p></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">كل المسارات</option>{categories.map(c=><option key={c.id} value={c.id}>{c.short}</option>)}</select></div>
      {loading ? <div className="baqaa-empty">جارٍ تحميل سجلات الاستدامة…</div> : visibleRecords.length ? <div className="baqaa-table-wrap"><table className="baqaa-table"><thead><tr><th>السجل</th><th>المسار</th><th>الحالة</th><th>الأدلة</th><th>إعادة الاستخدام</th><th>المراجعة القادمة</th></tr></thead><tbody>{visibleRecords.map(record=><tr key={record.id}><td><strong>{record.title}</strong><small>{record.owner_name || 'لم يحدد مسؤول'}{record.partner_name ? ' · '+record.partner_name : ''}</small>{record.description && <small>{record.description}</small>}</td><td>{categories.find(c=>c.id===record.category)?.short}</td><td><select value={record.status} onChange={e=>updateStatus(record.id,e.target.value)}>{statuses.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select></td><td>{Number(record.evidence_count||0).toLocaleString('ar-SA')}</td><td>{Number(record.reuse_count||0).toLocaleString('ar-SA')}</td><td>{record.review_date || '—'}</td></tr>)}</tbody></table></div> : <div className="baqaa-empty"><strong>لا توجد سجلات في هذا المسار بعد</strong><span>أضيفوا البرامج والشراكات والمخرجات لتبدأ المنظومة في احتساب مؤشرات الاستدامة الفعلية.</span><button className="impact-outline-btn" onClick={()=>setShowForm(true)}>إضافة أول سجل</button></div>}
    </section>
    <section className="baqaa-method"><div><span className="eyebrow">HOW BAQAA MEASURES</span><h2>كيف تُحتسب المؤشرات؟</h2><p>لا تعرض المنظومة نسبًا افتراضية؛ بل تحتسبها من السجلات التي يدخلها فريق نهج ويحدّث حالتها وأدلتها.</p></div><div className="baqaa-method-list"><p><b>استدامة البرامج:</b> السجلات القائمة أو المستمرة ÷ إجمالي البرامج المسجلة.</p><p><b>استدامة الشراكات:</b> الشراكات القائمة أو المتجددة ÷ إجمالي الشراكات المسجلة.</p><p><b>استدامة المعرفة:</b> عدد المخرجات الموثقة وإجمالي مرات إعادة استخدامها.</p><p><b>المؤشر العام:</b> السجلات القائمة أو المستمرة أو المتجددة ÷ إجمالي السجلات.</p></div></section>
  </main>
}
