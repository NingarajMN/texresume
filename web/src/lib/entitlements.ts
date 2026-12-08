import { createClient } from "@supabase/supabase-js";
import { geminiConfigured } from "./gemini";

export interface AiAccessResult {
  allowed: boolean;
  plan: "free" | "pass_90d" | "pro";
  creditsRemaining?: number;
  reason?: "paid_required" | "out_of_credits" | "ai_unconfigured";
}

/**
 * Server-side entitlement gate: ensures Gemini AI API calls are strictly
 * reserved for verified paid customers ('pass_90d' or 'pro') with credits > 0.
 * Free users and guests automatically fall back to $0 deterministic heuristics.
 */
export async function authorizePaidAi(req: Request): Promise<AiAccessResult> {
  if (!geminiConfigured()) {
    return { allowed: false, plan: "free", reason: "ai_unconfigured" };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!supabaseUrl || !serviceKey || !token) {
    return { allowed: false, plan: "free", reason: "paid_required" };
  }

  try {
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userRes, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !userRes?.user) {
      return { allowed: false, plan: "free", reason: "paid_required" };
    }

    const { data: profile, error: profErr } = await admin
      .from("profiles")
      .select("plan, plan_expires_at, ai_credits")
      .eq("id", userRes.user.id)
      .single();

    if (profErr || !profile) {
      return { allowed: false, plan: "free", reason: "paid_required" };
    }

    const plan = (profile.plan ?? "free") as "free" | "pass_90d" | "pro";
    const isPaidPlan = plan === "pro" || plan === "pass_90d";
    const notExpired = !profile.plan_expires_at || new Date(profile.plan_expires_at) > new Date();

    if (!isPaidPlan || !notExpired) {
      return { allowed: false, plan: "free", reason: "paid_required" };
    }

    const credits = Number(profile.ai_credits ?? 0);
    if (credits <= 0) {
      return { allowed: false, plan, creditsRemaining: 0, reason: "out_of_credits" };
    }

    // Deduct 1 AI credit atomically (only succeeds if ai_credits still matches > 0)
    const { data: updated } = await admin
      .from("profiles")
      .update({ ai_credits: credits - 1, updated_at: new Date().toISOString() })
      .eq("id", userRes.user.id)
      .gt("ai_credits", 0)
      .select("ai_credits")
      .single();

    if (!updated) {
      return { allowed: false, plan, creditsRemaining: 0, reason: "out_of_credits" };
    }

    return { allowed: true, plan, creditsRemaining: updated.ai_credits };
  } catch (err) {
    console.error("[entitlements] Failed to verify paid AI access", err);
    return { allowed: false, plan: "free", reason: "paid_required" };
  }
}
