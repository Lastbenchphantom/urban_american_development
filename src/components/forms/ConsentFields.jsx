export function ConsentFields({ values, onChange, error }) {
  return (
    <div className="space-y-2">
      <label className="flex items-start gap-3 text-sm text-slate-600">
        <input
          type="checkbox"
          name="consent"
          checked={Boolean(values.consent)}
          onChange={onChange}
          className="mt-1 h-4 w-4 rounded border-slate-300 text-navy-900 focus:ring-navy-900"
          required
        />
        <span>
          I agree that Urban American Development Company may use the information
          I provide to respond to this enquiry, in accordance with its privacy notice.
          <span className="text-rose-500"> *</span>
        </span>
      </label>
      {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
      <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="company-website">Leave this field empty</label>
        <input
          id="company-website"
          type="text"
          name="website"
          value={values.website || ""}
          onChange={onChange}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
    </div>
  );
}
