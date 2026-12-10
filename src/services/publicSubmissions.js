/** Public form submissions are always sent to the same-origin server API. */
export async function submitPublicForm(action, values) {
  const response = await fetch('/api/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...values }),
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // A non-JSON response is reported as a generic request failure below.
  }

  if (!response.ok) {
    throw new Error(payload.message || 'We could not submit your request. Please try again.');
  }
  return payload;
}
