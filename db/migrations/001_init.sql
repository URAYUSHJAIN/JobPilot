-- JobPilot schema (SQLite). Kept portable for Supabase/Postgres:
--  * only TEXT / INTEGER / REAL columns, ISO-8601 timestamps stored as TEXT (use timestamptz in Postgres)
--  * JSON stored as TEXT (use jsonb in Postgres)
--  * booleans stored as INTEGER 0/1 (use boolean in Postgres)
-- The append-only triggers on activity_log are SQLite syntax; in Postgres use a BEFORE UPDATE/DELETE trigger or revoke UPDATE/DELETE.

CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  company_key TEXT NOT NULL,
  company_slug TEXT NOT NULL,
  ats_provider TEXT NOT NULL,
  ats_job_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  employment_type TEXT NOT NULL DEFAULT 'unknown',
  experience_text TEXT,
  experience_min_years REAL,
  compensation_text TEXT,
  comp_min_lpa REAL,
  comp_max_lpa REAL,
  posted_at TEXT,
  deadline TEXT,
  url TEXT NOT NULL,
  apply_url TEXT,
  url_hash TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  source TEXT NOT NULL,
  discovered_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  status_reason TEXT,
  ppo_flag INTEGER NOT NULL DEFAULT 0,
  salary_unknown INTEGER NOT NULL DEFAULT 0,
  salary_verified INTEGER NOT NULL DEFAULT 0,
  pay_checked INTEGER NOT NULL DEFAULT 0,
  score INTEGER,
  score_breakdown TEXT,
  matched_skills TEXT,
  missing_mandatory TEXT,
  missing_optional TEXT,
  reasons TEXT,
  recommendation TEXT,
  evaluated_at TEXT,
  eval_error TEXT,
  UNIQUE (company_key, ats_job_id)
);
CREATE INDEX idx_jobs_status ON jobs(status);
CREATE INDEX idx_jobs_url_hash ON jobs(url_hash);
CREATE INDEX idx_jobs_fingerprint ON jobs(fingerprint);
CREATE INDEX idx_jobs_score ON jobs(score);

CREATE TABLE resumes (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  filename TEXT NOT NULL,
  stored_path TEXT NOT NULL,
  mime TEXT,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  is_master INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id),
  company_key TEXT NOT NULL,
  ats_job_id TEXT NOT NULL,
  url_hash TEXT NOT NULL,
  employment_type TEXT,
  status TEXT NOT NULL,
  resume_id TEXT REFERENCES resumes(id),
  contact_email TEXT NOT NULL,
  pack_json TEXT NOT NULL,
  approved_at TEXT,
  opened_at TEXT,
  applied_at TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (job_id),
  UNIQUE (company_key, ats_job_id),
  UNIQUE (url_hash)
);
CREATE INDEX idx_applications_status ON applications(status);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  kind TEXT NOT NULL,
  actor TEXT NOT NULL,
  job_id TEXT,
  application_id TEXT,
  message TEXT NOT NULL,
  data TEXT
);
CREATE INDEX idx_activity_kind ON activity_log(kind);
CREATE INDEX idx_activity_job ON activity_log(job_id);

CREATE TRIGGER activity_log_no_update BEFORE UPDATE ON activity_log
BEGIN SELECT RAISE(ABORT, 'activity_log is append-only'); END;
CREATE TRIGGER activity_log_no_delete BEFORE DELETE ON activity_log
BEGIN SELECT RAISE(ABORT, 'activity_log is append-only'); END;

-- Progress tracking for the discover / evaluate scripts (polled by the portal).
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  progress_current INTEGER NOT NULL DEFAULT 0,
  progress_total INTEGER NOT NULL DEFAULT 0,
  message TEXT,
  error TEXT,
  error_code TEXT,
  pid INTEGER,
  summary TEXT
);
-- Only one running run per kind.
CREATE UNIQUE INDEX one_running_per_kind ON runs(kind) WHERE status = 'running';
