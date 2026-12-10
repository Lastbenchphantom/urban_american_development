import { useState } from 'react';
import { useFormValidation } from '../../hooks/useFormValidation';
import { submitPublicForm } from '../../services/publicSubmissions';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import { ConsentFields } from './ConsentFields';

const validate = (values) => {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Full name is required.';
  if (!values.email.trim()) errors.email = 'Email address is required.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter a valid email address.';
  if (!values.phone.trim()) errors.phone = 'Phone number is required.';
  if (!values.consent) errors.consent = 'Please accept the privacy notice.';
  return errors;
};

export function SiteVisitForm({ project, projectSlug }) {
  const [status, setStatus] = useState(null);
  const defaults = {
    name: '', email: '', phone: '', preferredDate: '', preferredTime: '',
    message: '', consent: false, website: '',
  };
  const { values, errors, submitting, handleChange, handleSubmit } =
    useFormValidation(defaults, validate, async (formValues) => {
      setStatus({ type: 'info', message: 'Sending your request...' });
      try {
        const result = await submitPublicForm('site_visit', {
          ...formValues, projectSlug, sourcePage: window.location.pathname,
        });
        setStatus({ type: 'success', message: result.message });
      } catch (error) {
        setStatus({ type: 'error', message: error.message });
      }
    });

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-sm text-slate-600">
        Request a preferred date and time to visit {project}. Our team will contact
        you to confirm; submitting this form does not confirm an appointment.
      </p>
      <Input id="visit-name" label="Full name" name="name" value={values.name} onChange={handleChange} required error={errors.name} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input id="visit-email" label="Email address" type="email" name="email" value={values.email} onChange={handleChange} required error={errors.email} />
        <Input id="visit-phone" label="Phone number" name="phone" value={values.phone} onChange={handleChange} required error={errors.phone} />
        <Input id="visit-date" label="Preferred date" type="date" name="preferredDate" value={values.preferredDate} onChange={handleChange} />
        <Input id="visit-time" label="Preferred time" name="preferredTime" value={values.preferredTime} onChange={handleChange} placeholder="e.g. 11:00 AM" />
      </div>
      <Textarea id="visit-message" label="Additional details (optional)" name="message" value={values.message} onChange={handleChange} />
      <ConsentFields values={values} onChange={handleChange} error={errors.consent} />
      <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full">
        {submitting ? 'Sending...' : 'Request a Site Visit'}
      </Button>
      {status && (
        <div role="status" aria-live="polite" className={[
          'rounded-lg p-4 text-sm',
          status.type === 'success' ? 'bg-green-50 text-green-800 border border-green-100'
            : status.type === 'error' ? 'bg-rose-50 text-rose-700 border border-rose-100'
              : 'bg-amber-50 text-amber-800 border border-amber-100',
        ].join(' ')}>
          {status.message}
        </div>
      )}
    </form>
  );
}
