import { createClient } from "npm:@supabase/supabase-js@2"
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } })
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405)
  try {
    const url = Deno.env.get("SUPABASE_URL")!
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\\s+/i, "")
    if (!token) return reply({ error: "يلزم تسجيل دخول المسؤول." }, 401)
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
    const { data: userData, error: userError } = await admin.auth.getUser(token)
    if (userError || !userData.user) return reply({ error: "جلسة المسؤول غير صالحة." }, 401)
    const { data: adminRow } = await admin.from("admin_users").select("user_id").eq("user_id", userData.user.id).eq("active", true).maybeSingle()
    if (!adminRow) return reply({ error: "ليست لديك صلاحية إدارة أسئلة الفريق." }, 403)
    const body = await req.json()
    const action = String(body.action || "")
    if (action === "list") {
      const { data, error } = await admin.from("team_quiz_questions").select("id,prompt,options,correct_option,explanation,position,is_active,created_at").order("position", { ascending: true })
      if (error) throw error
      return reply({ questions: data || [] })
    }
    if (action === "create" || action === "update") {
      const prompt = String(body.prompt || "").trim()
      const options = Array.isArray(body.options) ? body.options.map((x: unknown) => String(x).trim()) : []
      const correctOption = Number(body.correct_option)
      if (prompt.length < 5 || prompt.length > 500 || options.length !== 4 || options.some((x: string) => !x) || !Number.isInteger(correctOption) || correctOption < 0 || correctOption > 3) return reply({ error: "أدخلي السؤال وأربعة خيارات وحددي الإجابة الصحيحة." }, 400)
      const payload = { prompt, options, correct_option: correctOption, explanation: String(body.explanation || "").trim(), position: Number.isInteger(Number(body.position)) ? Number(body.position) : 1, is_active: body.is_active !== false, updated_at: new Date().toISOString() }
      const query = action === "create" ? admin.from("team_quiz_questions").insert(payload) : admin.from("team_quiz_questions").update(payload).eq("id", String(body.id || ""))
      const { data, error } = await query.select("id").single()
      if (error) throw error
      return reply({ question: data, message: action === "create" ? "تمت إضافة السؤال." : "تم تحديث السؤال." })
    }
    if (action === "delete") {
      const id = String(body.id || "")
      if (!id) return reply({ error: "معرّف السؤال غير صالح." }, 400)
      const { error } = await admin.from("team_quiz_questions").delete().eq("id", id)
      if (error) throw error
      return reply({ message: "تم حذف السؤال." })
    }
    return reply({ error: "طلب غير معروف." }, 400)
  } catch (error) {
    console.error("team-quiz-admin:", error)
    return reply({ error: "تعذر تنفيذ العملية. حاولي مرة أخرى." }, 500)
  }
})
