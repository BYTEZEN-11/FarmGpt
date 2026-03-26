import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

function nameFromUser(
  u: { user_metadata?: Record<string, unknown>; email?: string | null } | null,
) {
  if (!u) return "Farmer";
  const meta = (u.user_metadata ?? {}) as Record<string, string | undefined>;
  const full = meta.full_name || meta.name || meta.display_name;
  if (full && full.trim().length > 0) return String(full).split(" ")[0];
  return "Farmer";
}

export function useFarmer() {
  const [name, setName] = useState("Farmer");
  const [initials, setInitials] = useState("FA");

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      const n = nameFromUser(data.user as never);
      setName(n);
      setInitials(n.slice(0, 2).toUpperCase());
    });
    return () => {
      active = false;
    };
  }, []);

  return { name, initials, greeting: greeting() };
}
