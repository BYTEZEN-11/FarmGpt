import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rateLimit } from "@/lib/security/rate-limit";
import { deleteAccountSchema, formatZodError } from "@/lib/security/validators";

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "account:delete", limit: 3, windowMs: 60_000, dailyLimit: 5 }),
  ])
  .inputValidator((data) => {
    const parsed = deleteAccountSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userRow, error: userErr } = await supabaseAdmin.auth.admin.getUserById(
      context.userId,
    );
    if (userErr || !userRow?.user?.email) {
      console.error("[server-fn] deleteMyAccount: cannot resolve user", userErr?.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !anonKey) {
      throw new Error("Server is not configured for password verification.");
    }
    const verifyClient = createClient(url, anonKey, { auth: { persistSession: false } });
    const { error: signInErr } = await verifyClient.auth.signInWithPassword({
      email: userRow.user.email,
      password: data.password,
    });
    if (signInErr) {
      throw new Error("Password verification failed. Please try again.");
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(context.userId);
    if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }
    return { ok: true };
  });
