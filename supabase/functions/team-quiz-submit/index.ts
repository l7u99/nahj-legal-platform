import { createClient } from "npm:@supabase/supabase-js@2"
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } })
async function participantKey(name: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(name.normalize("NFKC").trim().toLocaleLowerCase("ar")))
  return Array.from(new Uint8Array(signature)).map((b) => b.toString(16).padStart(2, "0")).join("")
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405)
  try {
    const url = Deno.env.get("SUPABASE_URL")!
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
    const body = await req.json()
    const name = String(body.name || "").trim().replace(/\\s+/g, " ")
    const answers = body.answers
    if (name.length < 3 || name.length > 100) return reply({ error: "اكتبي اسمك بشكل صحيح." }, 400)
    if (!Array.isArray(answers)) return reply({ error: "الإجابات غير مكتملة." }, 400)
    const { data: questions, error: questionError } = await admin.from("team_quiz_questions").select("id,prompt,options,correct_option,explanation,position").eq("is_active", true).order("position", { ascending: true })
    if (questionError || !questions?.length) return reply({ error: "لا توجد أسئلة منشورة حاليًا." }, 404)
    if (answers.length !== questions.length) return reply({ error: "أجيبي عن جميع الأسئلة قبل الاعتماد." }, 400)
    const answerMap = new Map<string, number>()
    for (const answer of answers) {
      const questionId = String(answer.question_id || "")
      const optionIndex = Number(answer.option_index)
      if (!questionId || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3 || answerMap.has(questionId)) return reply({ error: "إحدى الإجابات غير صالحة." }, 400)
      answerMap.set(questionId, optionIndex)
    }
    let correctCount = 0
    const details = []
    for (const question of questions) {
      const selected = answerMap.get(question.id)
      if (selected === undefined) return reply({ error: "هناك سؤال لم تتم الإجابة عنه." }, 400)
      const isCorrect = selected === Number(question.correct_option)
      if (isCorrect) correctCount++
      details.push({ prompt: question.prompt, selected: question.options[selected], correct: question.options[Number(question.correct_option)], is_correct: isCorrect, explanation: question.explanation })
    }
    const score = correctCount * 5
    const key = await participantKey(name, serviceKey)
    const { data: attempt, error: insertError } = await admin.from("team_quiz_attempts").insert({ participant_name: name, participant_key: key, score, total_questions: questions.length }).select("id,participant_name,score,total_questions,submitted_at").single()
    if (insertError?.code === "23505") return reply({ error: "تم تسجيل مشاركة بهذا الاسم مسبقًا. تواصلي مع إدارة الفريق إذا احتجتِ إعادة المحاولة." }, 409)
    if (insertError || !attempt) throw insertError || new Error("Could not save attempt")
    return reply({ result: { name: attempt.participant_name, score, total: questions.length * 5, correct_count: correctCount, details } })
  } catch (error) {
    console.error("team-quiz-submit:", error)
    return reply({ error: "تعذر اعتماد إجاباتك. حاولي مرة أخرى." }, 500)
  }
})
