import { getSupabase } from "./supabase";

export async function submitPublicForm(payload) {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("The enquiry service is not configured yet. Please contact the office directly.");
  }

  const { data, error } = await supabase.functions.invoke("submit-public-form", {
    body: {
      ...payload,
      sourcePage: typeof window !== "undefined" ? window.location.pathname : "",
      website: payload.website || "",
    },
  });

  if (error) throw new Error(error.message || "Unable to submit your request.");
  if (!data?.ok) throw new Error(data?.error || "Unable to submit your request.");
  return data;
}
