import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rateLimit } from "@/lib/security/rate-limit";
import {
  deleteDiseaseScanSchema,
  diseaseScanInputSchema,
  formatZodError,
} from "@/lib/security/validators";
import {
  deleteScanObject,
  getScanSignedUrl,
  uploadScanImage,
} from "@/lib/storage/scans-storage.server";
import type { JsonValue } from "./agents/types";

export interface DiseaseScanRow {
  id: string;
  crop: string | null;
  diseaseName: string;
  severity: string | null;
  confidence: number | null;
  emergencyLevel: string | null;
  intro: string | null;
  blocks: JsonValue[];
  imageDataUrl: string | null;
  imagePath: string | null;
  createdAt: string;
}

export const listDiseaseScans = createServerFn({ method: "GET" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "scans:list", limit: 30, windowMs: 60_000, dailyLimit: 500 }),
  ])
  .handler(async ({ context }): Promise<DiseaseScanRow[]> => {
    const withPath = await context.supabase
      .from("disease_scans")
      .select(
        "id, crop, disease_name, severity, confidence, emergency_level, intro, blocks, image_path, created_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);

    let data: unknown[] | null = withPath.data;
    const error = withPath.error;
    let usingLegacy = false;
    let legacyBase64ByRow: Map<string, string> | null = null;

    if (
      error &&
      /image_path/i.test(error.message) &&
      /does not exist|column/i.test(error.message)
    ) {
      usingLegacy = true;
      const legacy = await context.supabase
        .from("disease_scans")
        .select(
          "id, crop, disease_name, severity, confidence, emergency_level, intro, blocks, image_data_url, created_at",
        )
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (legacy.error) {
        console.error("[server-fn] DB error:", legacy.error.message);
        throw new Error("An unexpected error occurred. Please try again.");
      }
      data = legacy.data;
      legacyBase64ByRow = new Map(
        (legacy.data ?? []).map((r) => {
          const row = r as { id: string; image_data_url?: string | null };
          return [row.id, row.image_data_url ?? ""];
        }),
      );
    } else if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }

    const rows = (data ?? []) as Array<{
      id: string;
      crop: string | null;
      disease_name: string;
      severity: string | null;
      confidence: number | null;
      emergency_level: string | null;
      intro: string | null;
      blocks: JsonValue[];
      image_path?: string | null;
      created_at: string;
    }>;

    const out: DiseaseScanRow[] = [];
    for (const r of rows) {
      let imageDataUrl: string | null = null;
      if (!usingLegacy && r.image_path) {
        try {
          imageDataUrl = await getScanSignedUrl(r.image_path);
        } catch (e) {
          console.warn("[scans:list] signed url failed", e);
        }
      } else if (usingLegacy && legacyBase64ByRow) {
        imageDataUrl = legacyBase64ByRow.get(r.id) || null;
      }
      out.push({
        id: r.id,
        crop: r.crop,
        diseaseName: r.disease_name,
        severity: r.severity,
        confidence: r.confidence,
        emergencyLevel: r.emergency_level,
        intro: r.intro,
        blocks: r.blocks ?? [],
        imageDataUrl,
        imagePath: usingLegacy ? null : (r.image_path ?? null),
        createdAt: r.created_at,
      });
    }
    return out;
  });

export const saveDiseaseScan = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "scans:save", limit: 20, windowMs: 60_000, dailyLimit: 100 }),
  ])
  .inputValidator((data) => {
    const parsed = diseaseScanInputSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    const scanId = crypto.randomUUID();
    let imagePath: string | null = data.imagePath ?? null;
    let imageDataUrlFallback: string | null = null;

    const raw = (data as { imageBytes?: number[] }).imageBytes;
    const mime = data.imageMimeType ?? "image/jpeg";
    if (raw && Array.isArray(raw) && raw.length > 0) {
      try {
        imagePath = await uploadScanImage({
          userId: context.userId,
          scanId,
          bytes: new Uint8Array(raw),
          mimeType: mime,
        });
      } catch (e) {
        console.error("[scans:save] storage upload failed; will fall back to legacy column", e);
        try {
          const buf = new Uint8Array(raw);
          let bin = "";
          const chunk = 0x8000;
          for (let i = 0; i < buf.length; i += chunk) {
            bin += String.fromCharCode(...buf.subarray(i, i + chunk));
          }
          const b64 = typeof btoa !== "undefined" ? btoa(bin) : Buffer.from(buf).toString("base64");
          imageDataUrlFallback = `data:${mime};base64,${b64}`;
        } catch (e2) {
          console.error("[scans:save] fallback base64 encode failed", e2);
          throw new Error("Could not save the image. Please try again.");
        }
      }
    }

    const modern = await context.supabase
      .from("disease_scans")
      .insert({
        id: scanId,
        user_id: context.userId,
        crop: data.crop ?? null,
        disease_name: data.diseaseName,
        severity: data.severity ?? null,
        confidence: data.confidence ?? null,
        emergency_level: data.emergencyLevel ?? null,
        intro: data.intro ?? null,
        blocks: data.blocks as never,
        image_path: imagePath,
      })
      .select("id")
      .single();

    if (!modern.error) {
      return { id: modern.data.id as string };
    }

    if (
      imagePath &&
      /image_path/i.test(modern.error.message) &&
      /does not exist|column/i.test(modern.error.message)
    ) {
      const legacyInsert = {
        id: scanId,
        user_id: context.userId,
        crop: data.crop ?? null,
        disease_name: data.diseaseName,
        severity: data.severity ?? null,
        confidence: data.confidence ?? null,
        emergency_level: data.emergencyLevel ?? null,
        intro: data.intro ?? null,
        blocks: data.blocks as never,
        ...(imageDataUrlFallback ? { image_data_url: imageDataUrlFallback } : {}),
      };
      const legacy = await context.supabase
        .from("disease_scans")
        .insert(legacyInsert as never)
        .select("id")
        .single();
      if (legacy.error) {
        console.error("[server-fn] DB error:", legacy.error.message);
        throw new Error("An unexpected error occurred. Please try again.");
      }
      if (imagePath) {
        try {
          await deleteScanObject(imagePath);
        } catch {
          
        }
      }
      return { id: legacy.data.id as string };
    }

    console.error("[server-fn] DB error:", modern.error.message);
    if (imagePath) {
      try {
        await deleteScanObject(imagePath);
      } catch {
        
      }
    }
    throw new Error("An unexpected error occurred. Please try again.");
  });

export const deleteDiseaseScan = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "scans:delete", limit: 20, windowMs: 60_000, dailyLimit: 100 }),
  ])
  .inputValidator((data) => {
    const parsed = deleteDiseaseScanSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("disease_scans")
      .select("image_path")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    const { error } = await context.supabase
      .from("disease_scans")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }
    const path = (row as { image_path?: string | null } | null)?.image_path;
    if (path) {
      try {
        await deleteScanObject(path);
      } catch (e) {
        console.warn("[scans:delete] storage cleanup failed", e);
      }
    }
    return { ok: true };
  });
