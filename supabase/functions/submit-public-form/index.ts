import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = /^(https?:\/\/(localhost:5173|127\.0\.0\.1:5173)|https:\/\/(urban-american-development(?:-[a-z0-9-]+)?\.vercel\.app))$/i;
const headersFor = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
function reply(origin: string, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...headersFor(origin), "Content-Type": "application/json" } });
}
function clean(value: unknown, max = 4000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
async function hash(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!allowedOrigin.test(origin)) return new Response("Origin not allowed", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: headersFor(origin) });
  if (req.method !== "POST") return reply(origin, { error: "Method not allowed" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    const secretKey = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !secretKey) throw new Error("Server database credentials are not configured.");
    const supabase = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const payload = await req.json();
    if (clean(payload.website, 200)) return reply(origin, { ok: true });
    const formType = clean(payload.formType, 40);
    if (!["contact", "project_enquiry", "landowner", "handover", "career"].includes(formType)) {
      return reply(origin, { error: "Invalid form type." }, 400);
    }
    if (payload.consent !== true) return reply(origin, { error: "Please provide consent before submitting." }, 400);

    const full_name = clean(payload.name, 120);
    const email = clean(payload.email, 254).toLowerCase();
    const phone = clean(payload.phone, 40);
    const message = clean(payload.message, 4000);
    if (full_name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 5) {
      return reply(origin, { error: "Please provide a valid name, email and phone number." }, 400);
    }
    if (["landowner", "handover", "career"].includes(formType) && !message) {
      return reply(origin, { error: "Please provide a message." }, 400);
    }

    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const ipHash = await hash(ip);
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count, error: countError } = await supabase.from("form_rate_limits")
      .select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
    if (countError) throw countError;
    if ((count ?? 0) >= 5) return reply(origin, { error: "Too many submissions. Please try again later." }, 429);
    const { error: rateError } = await supabase.from("form_rate_limits").insert({ ip_hash: ipHash });
    if (rateError) throw rateError;
    await supabase.from("form_rate_limits").delete().lt("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

    let resumePath: string | null = null;
    if (formType === "career" && payload.resumeBase64) {
      const fileName = clean(payload.resumeFileName, 180);
      const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
      const mimeTypes: Record<string, string> = {
        pdf: "application/pdf",
        doc: "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
      const mimeType = mimeTypes[extension];
      const base64 = clean(payload.resumeBase64, 7_000_000);
      if (!mimeType || !base64 || base64.length > 7_000_000) return reply(origin, { error: "Resume must be a PDF, DOC or DOCX under 5 MB." }, 400);
      const binary = atob(base64);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      if (bytes.byteLength > 5 * 1024 * 1024) return reply(origin, { error: "Resume must be under 5 MB." }, 400);
      resumePath = `${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("career-resumes").upload(resumePath, bytes, { contentType: mimeType, upsert: false });
      if (uploadError) throw uploadError;
    }

    const source = formType === "project_enquiry" ? "project_enquiry" : formType;
    const projectValue = clean(payload.project, 180);
    const projectSlug = clean(payload.projectSlug, 180) || projectValue.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    let projectId: string | null = null;
    let resolvedProjectSlug = projectSlug;
    if (projectSlug) {
      const { data: bySlug } = await supabase.from("projects").select("id,slug").eq("slug", projectSlug).maybeSingle();
      if (bySlug) {
        projectId = bySlug.id;
        resolvedProjectSlug = bySlug.slug;
      } else if (projectValue) {
        const { data: byName } = await supabase.from("projects").select("id,slug").eq("name", projectValue).maybeSingle();
        projectId = byName?.id ?? null;
        resolvedProjectSlug = byName?.slug ?? projectSlug;
      }
    }
    const lead = {
      source, status: "new", full_name, email, phone, project_id: projectId,
      topic: clean(payload.topic || payload.landType || payload.position || payload.property, 180) || null,
      project_slug: resolvedProjectSlug || null,
      source_page: clean(payload.sourcePage, 300) || null,
      land_type: clean(payload.landType, 80) || null,
      land_location: clean(payload.location, 240) || null,
      land_area: clean(payload.area, 100) || null,
      position_applied: clean(payload.position, 180) || null,
      experience: clean(payload.experience, 100) || null,
      message: message || null,
      metadata: { form_type: formType, source_page: clean(payload.sourcePage, 300), resume_path: resumePath },
      lead_type: source, lead_status: "new", preferred_contact_method: "phone", consent: true,
    };
    const { data, error } = await supabase.from("leads").insert(lead).select("id").single();
    if (error) {
      if (resumePath) await supabase.storage.from("career-resumes").remove([resumePath]);
      throw error;
    }
    return reply(origin, { ok: true, id: data.id, resumeUploaded: Boolean(resumePath) });
  } catch (error) {
    console.error("submit-public-form failed", error);
    return reply(origin, { error: "We couldn't submit your request right now. Please try again or contact the office." }, 500);
  }
});
