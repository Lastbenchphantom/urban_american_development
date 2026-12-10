import { Container } from "../components/layout/Container";
import { Breadcrumbs } from "../components/layout/Breadcrumbs";
import { SectionHeading } from "../components/ui/SectionHeading";
import { CAREERS as CareersPageData } from "../data/careers";
import { CareerApplicationForm } from "../components/forms/CareerApplicationForm";
import { useCareerPositions } from "../hooks/useCatalogue";
import { LoadingState } from "../components/ui/LoadingState";

export function CareersPage() {
  const { data: positions, loading, error } = useCareerPositions();
  const activePositions = positions || [];
  return (
    <div className="min-h-screen bg-white">
      <Container className="py-20">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Careers", href: "/careers" },
          ]}
        />
        <SectionHeading
          title="Careers"
          subtitle="Build your career with us"
          align="left"
        />
        <p className="text-slate-600 leading-relaxed mb-6 max-w-2xl">
          {CareersPageData.intro}
        </p>

        {loading ? <div className="mb-10"><LoadingState /></div> : error ? (
          <div role="alert" className="mb-10 rounded-xl bg-rose-50 p-5 text-rose-700">Current vacancies could not be loaded: {error.message}</div>
        ) : activePositions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-amber-50 p-6 mb-10">
            <p className="text-sm text-amber-800 mb-2"><strong>No current openings.</strong></p>
            <p className="text-sm text-amber-700 mb-2">{CareersPageData.historicalNote}</p>
            <p className="text-sm text-amber-700">We are not currently recruiting for any verified position. You may still submit a general interest application below.</p>
          </div>
        ) : (
          <div className="mb-10 space-y-5">
            <h2 className="text-xl font-bold text-navy-950">Current openings</h2>
            {activePositions.map((position) => (
              <article key={position.id} className="rounded-xl border border-slate-200 bg-white p-6">
                <h3 className="text-lg font-bold text-navy-950">{position.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{[position.department, position.employment_type?.replaceAll('_', ' '), position.location].filter(Boolean).join(' · ')}</p>
                {position.description && <p className="mt-3 text-sm text-slate-600">{position.description}</p>}
                {position.requirements && <p className="mt-2 text-sm text-slate-600">{position.requirements}</p>}
                <div className="mt-5 border-t border-slate-100 pt-5"><CareerApplicationForm job={position.title} /></div>
              </article>
            ))}
          </div>
        )}

        {activePositions.length === 0 && !loading && !error && <div className="max-w-2xl">
          <h3 className="text-xl font-bold text-navy-900 mb-4">General Interest Application</h3>
          <p className="text-slate-600 mb-6">
            If you'd like to be considered for future opportunities, submit
            your details below. This is a general interest form only — no
            current vacancy is confirmed.
          </p>
          <CareerApplicationForm />
        </div>}

        <div className="mt-12 rounded-xl border border-slate-200 bg-white p-8">
          <h3 className="text-lg font-bold text-navy-900 mb-4">Contact Our HR Team</h3>
          <ul className="space-y-2 text-slate-600">
            <li>
              <span className="font-semibold text-navy-900">Email:</span>{" "}
              <a href="mailto:hrd@urbanbd.com" className="text-navy-700 hover:underline">
                hrd@urbanbd.com
              </a>
            </li>
            <li>
              <span className="font-semibold text-navy-900">Helplines:</span>{" "}
              {CareersPageData.helplines.join(", ")}
            </li>
            <li>
              <span className="font-semibold text-navy-900">Postal:</span>{" "}
              {CareersPageData.postalAddress}
            </li>
          </ul>
        </div>
      </Container>
    </div>
  );
}
