import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rateLimit } from "@/lib/security/rate-limit";
import { agentInputSchema, formatZodError } from "@/lib/security/validators";
import type { AgentResponse } from "./types";

export const runGovernmentAgent = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "agent:government", limit: 30, windowMs: 60_000, dailyLimit: 200 }),
  ])
  .inputValidator((data) => {
    const parsed = agentInputSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data }): Promise<AgentResponse> => {
    const { runAgent } = await import("./run-agent.server");
    return runAgent("government-agent", data);
  });
