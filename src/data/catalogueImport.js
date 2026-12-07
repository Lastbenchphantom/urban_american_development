import { PROJECTS } from "./projects.js";

/**
 * Maps source-confirmed frontend projects into database rows.
 * Does not create units, prices, availability, or news.
 */

const FEATURED_SLUGS = new Set(["park-hill", "rahman-heights", "abser-tower", "azad-nibash"]);

function parseLeadingNumber(value) {
  if (typeof value !== "string") return null;
  const match = value.match(/(\d+)/);
  return match ? Number(match[1]) : null;
}

function cityFor(project) {
  const blob = `${project.location || ""} ${project.description || ""}`;
  if (/cox'?s bazar/i.test(blob)) return "Cox's Bazar";
  if (/chittagong/i.test(blob)) return "Chittagong";
  return null;
}

function verificationNotes(project) {
  const notes = [
    "Imported from the public website catalogue recorded in src/data/projects.js. Source pages were marked sourceConfirmed.",
    "Apartment prices and live availability were not published and were not imported.",
  ];
  if (!project.landArea) notes.push("Land area was not stated.");
  if (!project.storied) notes.push("Storey count was not stated.");
  if (!project.units) notes.push("Apartment count was not stated.");
  if (!project.image) notes.push("No project image was published.");
  if (!project.brochure) notes.push("No brochure URL was published.");
  if (project.slug === "mortuza-garden") {
    notes.push("The official detail page was not accessible when the catalogue was recorded. Specifications remain blank.");
  }
  if (project.category === "handover") {
    notes.push("Listed as a handover project. Not marked completed.");
  }
  return notes.join(" ");
}

export function catalogueProjectRecord(project) {
  const city = cityFor(project);
  return {
    name: project.name,
    slug: project.slug,
    short_description: project.description,
    description: project.description,
    project_type: project.shops ? "mixed_use" : "residential",
    project_status: project.category,
    location: project.location,
    address: project.location,
    city,
    district: city,
    land_area: project.landArea,
    total_floors: parseLeadingNumber(project.storied),
    total_apartments: parseLeadingNumber(project.units),
    map_latitude: null,
    map_longitude: null,
    cover_image_path: project.image,
    featured: FEATURED_SLUGS.has(project.slug),
    is_published: true,
    meta_title: project.name,
    meta_description: project.description,
    facing: project.facing,
    building_height_label: project.storied,
    units_summary: project.units,
    unit_sizes_summary: project.unitSizes,
    shops_summary: project.shops || null,
    shop_sizes_summary: project.shopSizes || null,
    parking_summary: project.parking || null,
    verification_notes: verificationNotes(project),
  };
}

export function catalogueProjects() {
  return PROJECTS.map(catalogueProjectRecord);
}

export function catalogueMedia(project) {
  if (!project.image) return [];
  return [
    {
      slug: project.slug,
      storage_path: project.image,
      alt_text: project.imageAlt || project.name,
      media_type: "image",
      display_order: 0,
    },
  ];
}

export function catalogueDocuments(project) {
  if (!project.brochure) return [];
  return [
    {
      slug: project.slug,
      title: `${project.name} brochure`,
      document_type: "brochure",
      storage_path: project.brochure,
      version: 1,
      is_published: true,
    },
  ];
}

export function catalogueBundle() {
  return {
    projects: catalogueProjects(),
    media: PROJECTS.flatMap(catalogueMedia),
    documents: PROJECTS.flatMap(catalogueDocuments),
  };
}
