import { useState } from "react";
import { submitPublicForm } from "../../lib/publicForms";
import { useFormValidation } from "../../hooks/useFormValidation";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { Textarea } from "../ui/Textarea";

const TOPICS = [
  { value: "general", label: "General enquiry" },
  { value: "project", label: "Project information" },
  { value: "sales", label: "Sales & booking" },
  { value: "handover", label: "Handover & after-sales" },
  { value: "landowner", label: "Landowner partnership" },
  { value: "career", label: "Career / recruitment" },
  { value: "other", label: "Other" },
];

const validate = (values) => {
  const errors = {};
  if (!values.name.trim()) errors.name = "Full name is required.";
  if (!values.email.trim()) errors.email = "Email address is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "Please enter a valid email address.";
  }
  if (!values.phone.trim()) errors.phone = "Phone number is required.";
  if (!values.consent) errors.consent = "Please confirm that we may use your details to respond.";
  if (!values.topic) errors.topic = "Please select a contact topic.";
  if (!values.message.trim()) errors.message = "Please enter your message.";
  return errors;
};

export function ContactForm({ initialValues = {} }) {
  const [status, setStatus] = useState(null);
  const defaults = {
    name: "",
    email: "",
    phone: "",
    topic: "",
    message: "",
    consent: false,
    website: "",
    ...initialValues,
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
      await submitPublicForm({ formType: "contact", ...values });
      setStatus({ type: "success", message: "Your message has been sent to the Urban American Development team. We will contact you soon." });
    } catch (error) {
      setStatus({ type: "error", message: error.message });
    }
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Input
          id="name"
          label="Full name"
          name="name"
          value={values.name}
          onChange={handleChange}
          required
          error={errors.name}
        />
        <Input
          id="email"
          label="Email address"
          type="email"
          name="email"
          value={values.email}
          onChange={handleChange}
          required
          error={errors.email}
        />
        <Input
          id="phone"
          label="Phone number"
          name="phone"
          value={values.phone}
          onChange={handleChange}
          required
          error={errors.phone}
        />
        <Select
          id="topic"
          label="Contact topic"
          name="topic"
          value={values.topic}
          onChange={handleChange}
          required
          placeholder="Select a topic"
          options={TOPICS}
          error={errors.topic}
        />
      </div>
      <Textarea
        id="message"
        label="Message"
        name="message"
        value={values.message}
        onChange={handleChange}
        required
        error={errors.message}
      />
      <label className="flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" name="consent" checked={values.consent} onChange={handleChange} className="mt-1" />
        <span>I agree that Urban American Development may use my contact details to respond to this request.</span>
      </label>
      {errors.consent && <p className="text-sm text-rose-600">{errors.consent}</p>}
      <input type="text" name="website" value={values.website} onChange={handleChange} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={submitting}
        className="w-full"
      >
        {submitting ? "Sending..." : "Send Message"}
      </Button>
      {status && (
        <div
          className={[
            "rounded-lg p-4 text-sm",
            status.type === "success"
              ? "bg-green-50 text-green-800 border border-green-100"
              : status.type === "error"
                ? "bg-red-50 text-red-800 border border-red-100"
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
