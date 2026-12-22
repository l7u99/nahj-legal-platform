import { createClient } from "npm:@supabase/supabase-js@2"
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } })
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405)
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { autoRefreshToken: false, persistSession: false } })
    const { data, error } = await admin.from("team_quiz_attempts").select("participant_name,score,total_questions,submitted_at").order("score", { ascending: false }).order("submitted_at", { ascending: true }).limit(3)
    if (error) throw error
    return reply({ leaders: data || [] })
  } catch (error) {
    console.error("team-quiz-leaderboard:", error)
    return reply({ error: "تعذر تحميل لوحة المتصدرين." }, 500)
  }
})
