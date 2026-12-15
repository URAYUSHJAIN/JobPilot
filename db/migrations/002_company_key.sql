-- company_key is now the lower-cased board slug (stable), not the display name.
-- Board slugs are alphanumeric, so lower() matches the app's normalizeKey().
UPDATE jobs SET company_key = lower(company_slug);
UPDATE applications SET company_key = (SELECT j.company_key FROM jobs j WHERE j.id = applications.job_id);
