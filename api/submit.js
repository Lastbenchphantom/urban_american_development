import process from 'node:process';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { cleanText, isEmail, isBangladeshPhone, honeypotTripped, requireConsent, safePath, safeCampaign, LIMITS } from '../src/lib/validation.js';

const MAX_BODY_CHARS = 12000;
const RATE_LIMIT = 6;
const RATE_WINDOW_MINUTES = 60;

function send(res, status, body) {
  res.status(status).setHeader('Cache-Control', 'no-store').json(body);
}

function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers.host;
  try {
    const parsed = new URL(origin);
    if (parsed.host === host) return true;
    const configured = [
      ...(process.env.SITE_URL || '').split(',').map((value) => value.trim()).filter(Boolean),
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    ].filter(Boolean).map((value) => new URL(value).origin);
    return configured.includes(parsed.origin);
  } catch {
    return false;
  }
}

function clientIdentifier(req, email) {
  const ip = req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
  return createHash('sha256').update(`${ip}:${email.toLowerCase()}`).digest('hex');
}

function validBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (JSON.stringify(body).length > MAX_BODY_CHARS) return null;
  return body;
}

async function rateLimit(client, action, identifier) {
  const since = new Date(Date.now() - RATE_WINDOW_MINUTES * 60 * 1000).toISOString();
  const { count, error } = await client
    .from('rate_limit_events')
    .select('id', { count: 'exact', head: true })
    .eq('action', action)
    .eq('identifier_hash', identifier)
    .gte('created_at', since);
  if (error) throw error;
  if ((count || 0) >= RATE_LIMIT) return false;
  const { error: insertError } = await client.from('rate_limit_events').insert({
    action,
    identifier_hash: identifier,
  });
  if (insertError) throw insertError;
  return true;
}

async function getProjectId(client, slug) {
  const normalized = cleanText(slug, LIMITS.slug).toLowerCase();
  if (!normalized) return null;
  const { data, error } = await client
    .from('projects')
    .select('id')
    .eq('slug', normalized)
    .eq('is_published', true)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('The selected project could not be found.');
  return data.id;
}

async function insertChecked(client, table, row) {
  const { error } = await client.from(table).insert(row);
  if (error) throw error;
}

async function processSubmission(client, body, req) {
  const action = cleanText(body.action, 40);
  const name = cleanText(body.name, LIMITS.name);
  const email = isEmail(body.email);
  const phone = isBangladeshPhone(body.phone);
  const message = cleanText(body.message, LIMITS.message);
  const consent = requireConsent(body.consent);

  if (!name || !email || !phone || !consent) {
    return { status: 400, message: 'Please check your name, email, phone number, and privacy consent.' };
  }

  const identifier = clientIdentifier(req, email);
  if (!(await rateLimit(client, action, identifier))) {
    return { status: 429, message: 'Too many requests. Please try again later.' };
  }

  const sourcePage = safePath(body.sourcePage) || '/';
  const sourceCampaign = safeCampaign(body.campaign);

  if (action === 'contact') {
    if (!message) return { status: 400, message: 'Please enter a message.' };
    await insertChecked(client, 'contact_messages', {
      full_name: name,
      email,
      phone,
      subject: cleanText(body.topic, LIMITS.subject) || 'General enquiry',
      department: cleanText(body.topic, 80) || 'general',
      message,
      consent: true,
    });
    return { status: 201, message: 'Your message has been received. Our team will contact you.' };
  }

  if (action === 'project_enquiry') {
    const projectId = await getProjectId(client, body.projectSlug);
    await insertChecked(client, 'leads', {
      full_name: name, email, phone, lead_type: 'project_enquiry', project_id: projectId,
      source_page: sourcePage, source_campaign: sourceCampaign, message,
      preferred_contact_method: 'any', consent: true,
    });
    return { status: 201, message: 'Your project enquiry has been received.' };
  }

  if (action === 'landowner') {
    const landLocation = cleanText(body.location, LIMITS.location);
    const landArea = cleanText(body.area, LIMITS.area);
    const landType = cleanText(body.landType, 80);
    if (!message || !landType) return { status: 400, message: 'Please describe your land and select a land type.' };
    await insertChecked(client, 'landowner_proposals', {
      full_name: name, email, phone, land_location: landLocation || null,
      land_area: landArea || null, proposal_details: `Land type: ${landType}. ${message}`, consent: true,
    });
    return { status: 201, message: 'Your landowner enquiry has been received.' };
  }

  if (action === 'handover') {
    if (!message) return { status: 400, message: 'Please describe your request.' };
    await insertChecked(client, 'leads', {
      full_name: name, email, phone, lead_type: 'handover',
      source_page: sourcePage, source_campaign: sourceCampaign,
      message: `Topic: ${cleanText(body.topic, 120)}. Property: ${cleanText(body.property, 160)}. ${message}`,
      preferred_contact_method: 'any', consent: true,
    });
    return { status: 201, message: 'Your customer-service request has been received.' };
  }

  if (action === 'career') {
    const positionTitle = cleanText(body.position, LIMITS.position);
    const coverNote = cleanText(body.message, LIMITS.message);
    const experience = cleanText(body.experience, 80);
    if (!positionTitle || !coverNote) return { status: 400, message: 'Please complete the position and cover letter fields.' };
    const { data: position, error: positionError } = await client
      .from('career_positions').select('id').eq('title', positionTitle).eq('is_active', true).maybeSingle();
    if (positionError) throw positionError;
    await insertChecked(client, 'job_applications', {
      position_id: position?.id || null, full_name: name, email, phone,
      cover_note: `Experience: ${experience}. ${coverNote}`, resume_path: null, consent: true,
    });
    return { status: 201, message: 'Your application details have been received. Please email your CV to hrd@urbanbd.com; file upload is not enabled yet.' };
  }

  if (action === 'site_visit') {
    const projectId = await getProjectId(client, body.projectSlug);
    const preferredDate = cleanText(body.preferredDate, 10);
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(preferredDate)
      ? new Date(preferredDate + 'T00:00:00.000Z')
      : null;
    const validPreferredDate = parsedDate && parsedDate.toISOString().slice(0, 10) === preferredDate
      ? preferredDate
      : null;
    const preferredTime = cleanText(body.preferredTime, 60);
    const { data: lead, error: leadError } = await client.from('leads').insert({
      full_name: name, email, phone, lead_type: 'site_visit', project_id: projectId,
      source_page: sourcePage, message, preferred_contact_method: 'any', consent: true,
    }).select('id').single();
    if (leadError) throw leadError;
    await insertChecked(client, 'site_visit_requests', {
      lead_id: lead.id, project_id: projectId, full_name: name, email, phone,
      preferred_date: validPreferredDate,
      preferred_time: preferredTime || null, additional_message: message || null, consent: true,
    });
    return { status: 201, message: 'Your site visit has been requested. The visit is not confirmed until our team contacts you.' };
  }

  return { status: 400, message: 'Unsupported submission type.' };
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    if (!allowedOrigin(req)) return send(res, 403, { message: 'Origin not allowed.' });
    if (req.headers.origin) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') return send(res, 405, { message: 'Method not allowed.' });
  if (!allowedOrigin(req)) return send(res, 403, { message: 'Origin not allowed.' });
  if (req.headers.origin) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Vary', 'Origin');
  }

  const body = validBody(req.body);
  if (!body) return send(res, 400, { message: 'Invalid or oversized request.' });
  if (honeypotTripped(body)) return send(res, 200, { message: 'Thanks. Your request has been received.' });

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return send(res, 503, { message: 'Online submissions are temporarily unavailable. Please contact info@urbanbd.com.' });

  try {
    const client = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const result = await processSubmission(client, body, req);
    return send(res, result.status, { message: result.message });
  } catch (error) {
    const status = error?.message === 'The selected project could not be found.' ? 400 : 500;
    return send(res, status, { message: status === 400 ? error.message : 'We could not submit your request. Please try again later.' });
  }
}

export { processSubmission };
