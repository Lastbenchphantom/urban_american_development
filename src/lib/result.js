export function ok(data, meta = {}) {
  return { data, error: null, ...meta };
}

export function fail(error) {
  const message = typeof error === "string" ? error : error?.message || "Request failed.";
  return { data: null, error: { message } };
}

export function fromSupabase({ data, error, count }) {
  if (error) return fail(error);
  return ok(data, count == null ? {} : { count });
}
