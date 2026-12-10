import { createBrowserRouter } from "react-router-dom";
import { RootLayout } from "../components/layout/RootLayout";
import { HomePage } from "../pages/HomePage";
import { AboutPage } from "../pages/AboutPage";
import { LeadershipPage } from "../pages/LeadershipPage";
import { ProjectsPage } from "../pages/ProjectsPage";
import { ProjectDetailPage } from "../pages/ProjectDetailPage";
import { ApartmentFinderPage } from "../pages/ApartmentFinderPage";
import { LandownerPartnershipPage } from "../pages/LandownerPartnershipPage";
import { HandoverPage } from "../pages/HandoverPage";
import { NewsPage } from "../pages/NewsPage";
import { NewsDetailPage } from "../pages/NewsDetailPage";
import { CSRPage } from "../pages/CSRPage";
import { CareersPage } from "../pages/CareersPage";
import { ContactPage } from "../pages/ContactPage";
import { PrivacyPage } from "../pages/PrivacyPage";
import { TermsPage } from "../pages/TermsPage";
import { SearchPage } from "../pages/SearchPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { AdminLoginPage } from "../admin/pages/AdminLoginPage";
import { AdminLayout } from "../admin/components/AdminLayout";
import { AdminDashboardPage } from "../admin/pages/AdminDashboardPage";
import { AdminSectionPage } from "../admin/pages/AdminSectionPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "about", element: <AboutPage /> },
      { path: "leadership", element: <LeadershipPage /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "projects/:slug", element: <ProjectDetailPage /> },
      { path: "apartments", element: <ApartmentFinderPage /> },
      { path: "landowner-partnership", element: <LandownerPartnershipPage /> },
      { path: "handover", element: <HandoverPage /> },
      { path: "news", element: <NewsPage /> },
      { path: "news/:slug", element: <NewsDetailPage /> },
      { path: "csr", element: <CSRPage /> },
      { path: "careers", element: <CareersPage /> },
      { path: "contact", element: <ContactPage /> },
      { path: "privacy", element: <PrivacyPage /> },
      { path: "terms", element: <TermsPage /> },
      { path: "search", element: <SearchPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  { path: "/admin/login", element: <AdminLoginPage /> },
  {
    path: "/admin",
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: "projects", element: <AdminSectionPage resource="projects" /> },
      { path: "leads", element: <AdminSectionPage resource="leads" /> },
      { path: "units", element: <AdminSectionPage resource="units" /> },
      { path: "news", element: <AdminSectionPage resource="news" /> },
      { path: "staff", element: <AdminSectionPage resource="staff" /> },
      { path: "messages", element: <AdminSectionPage resource="messages" /> },
      { path: "landowners", element: <AdminSectionPage resource="landowners" /> },
      { path: "applications", element: <AdminSectionPage resource="applications" /> },
      { path: "visits", element: <AdminSectionPage resource="visits" /> },
      { path: "brochures", element: <AdminSectionPage resource="brochures" /> },
      { path: "activity", element: <AdminSectionPage resource="activity" /> },
    ],
  },
]);
