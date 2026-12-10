import { useState } from "react";
import { submitPublicForm } from "../../services/publicSubmissions";
import { ConsentFields } from "./ConsentFields";
import { useFormValidation } from "../../hooks/useFormValidation";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Textarea } from "../ui/Textarea";

const validate = (values) => {
  const errors = {};
  if (!values.name.trim()) errors.name = "Full name is required.";
  if (!values.email.trim()) errors.email = "Email address is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "Please enter a valid email address.";
  }
  if (!values.phone.trim()) errors.phone = "Phone number is required.";
  if (!values.position.trim()) errors.position = "Position applied for is required.";
  if (!values.experience.trim()) errors.experience = "Experience is required.";
  if (!values.message.trim()) errors.message = "Cover letter is required.";
  if (!values.consent) errors.consent = "Please accept the privacy notice.";
  return errors;
};

export function CareerApplicationForm({ job }) {
  const [status, setStatus] = useState(null);
  const defaults = {
    name: "",
    email: "",
    phone: "",
    position: job || "General Interest",
    experience: "",
    message: "",
    consent: false,
    website: "",
  };

  const {
    values,
    errors,
    submitting,
    handleChange,
    handleSubmit,
  } = useFormValidation(defaults, validate, async (values) => {
    setStatus({ type: "info", message: "Submitting..." });
    try {
      const result = await submitPublicForm("career", {
        ...values,
        sourcePage: window.location.pathname,
      });
      setStatus({ type: "success", message: result.message });
    } catch (error) {
      setStatus({ type: "error", message: error.message });
    }
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Input
        id="career-position"
        label="Position applied for"
        name="position"
        value={values.position}
        onChange={handleChange}
        required
        error={errors.position}
        disabled
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Input
          id="ca-name"
          label="Full name"
          name="name"
          value={values.name}
          onChange={handleChange}
          required
          error={errors.name}
        />
        <Input
          id="ca-email"
          label="Email address"
          type="email"
          name="email"
          value={values.email}
          onChange={handleChange}
          required
          error={errors.email}
        />
        <Input
          id="ca-phone"
          label="Phone number"
          name="phone"
          value={values.phone}
          onChange={handleChange}
          required
          error={errors.phone}
        />
        <Input
          id="ca-experience"
          label="Years of experience"
          name="experience"
          value={values.experience}
          onChange={handleChange}
          required
          error={errors.experience}
        />
      </div>
      <p className="text-sm text-slate-600">
        Resume upload is not enabled on this website yet. After submitting your
        details, email your CV to <a className="font-semibold text-navy-900 underline" href="mailto:hrd@urbanbd.com">hrd@urbanbd.com</a>
        and include the position title in the subject.
      </p>
      <Textarea
        id="ca-message"
        label="Cover letter"
        name="message"
        value={values.message}
        onChange={handleChange}
        required
        error={errors.message}
      />
      <p className="text-xs text-slate-500">
        The previous recruitment notice (deadline August 30, 2018) is expired.
        This is a general interest form only; no current vacancy is confirmed.
      </p>
      <ConsentFields values={values} onChange={handleChange} error={errors.consent} />
      <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full">
        {submitting ? "Sending..." : "Submit Application"}
      </Button>
      {status && (
        <div
          className={[
            "rounded-lg p-4 text-sm",
            status.type === "success"
              ? "bg-green-50 text-green-800 border border-green-100"
              : status.type === "error"
                ? "bg-rose-50 text-rose-700 border border-rose-100"
                : "bg-amber-50 text-amber-800 border border-amber-100",
          ].join(" ")}
          role="status"
          aria-live="polite"
        >
          {status.message}
        </div>
      )}
    </form>
  );
}
