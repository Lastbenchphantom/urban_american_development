import { createClient } from "@supabase/supabase-js";
import { catalogueProjects } from "../src/data/catalogueImport.js";

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in your shell. Never use a secret key in VITE_* variables.");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const projects = catalogueProjects();
const { data, error } = await supabase
  .from("projects")
  .upsert(projects, { onConflict: "slug" })
  .select("id,slug");

if (error) {
  console.error("Project catalogue import failed:", error.message);
  process.exit(1);
}

console.log(`Imported/updated ${data.length} source-confirmed projects. No apartments, prices, availability or news were seeded.`);
