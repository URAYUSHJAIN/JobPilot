# SPEC

## Candidate (config/candidate.json is the source of truth)
- Ayush Jain, B.Tech CSE, ABES Engineering College (AKTU), graduating 2027
- Current: SDE Intern at DistrictD since 2026-06-15 (verify against the uploaded resume)
- Past: Joyful Minds (frontend), Zendari Globals (verify)
- Links: https://urayushjain.tech, https://github.com/URAYUSHJAIN, https://linkedin.com/in/urayushjain
- Contact email for applications: read from env `CONTACT_EMAIL`
- Skills (initial, verify against resume/projects): React, Next.js, JavaScript, TypeScript, Tailwind, Node, Express, Java, Spring Boot, REST, MongoDB, PostgreSQL, MySQL, SQL, Firebase, Docker, AWS, Git, Blockchain, RAG
- Projects: ArogyaPlus, GenShakti, BizPilot, Healthcare Enterprise RAG
- Patents: reported as published; never write "granted" unless verified in the profile

## Targets
Full-time first (SDE-1, SWE I, Backend, Full Stack, Frontend, Graduate/Associate SWE, MTS-1, Product Engineer). Internships second, and only with PPO or full-time conversion. Internships must stay under 30% of daily applications.

## Hard filters (run before any LLM call)
| Rule | Action |
|---|---|
| Title in exclude list (analyst, data scientist, manual QA, support, sales, BD, PM, designer, DevOps-only, cloud support) | reject |
| Mandatory experience > 2 years | reject |
| Full-time CTC confirmed < 15 LPA | reject |
| Salary not disclosed | status `salary_unknown`, verification queue |
| Internship stipend low | never auto-reject; flag for review if PPO |
| Location not Pune / Hyderabad / Bengaluru / Remote / Hybrid | reject unless `other_cities_enabled` |
All thresholds live in `settings` and are editable.

## Match score (LLM, after filters)
Skills 30, experience 20, role 20, projects 15, location 10, employment type 5. Bands: 85+ excellent, 75-84 strong, 65-74 review, below 65 reject (default minimum 75). Output must list matched skills, missing mandatory, missing optional, reasons.

## Job record
company, title, description, location, employment_type, experience_text, compensation, posted_at, deadline, url, ats_provider, source, discovered_at, status.

## Sources (MVP)
Greenhouse and Lever public job board JSON feeds from `config/companies.json`. Ashby later. Naukri/Instahyre/Wellfound/YC: manual links or email alerts only.

## Statuses
discovered, filtered_out, salary_unknown, matched, shortlisted, approval_pending, ready_to_apply, applied, acknowledged, recruiter_contacted, assessment, interview, rejected, offer, withdrawn.

## Resume policy
Master resume is read-only. Tailoring changes at most ~10%: wording, keyword placement, bullet order. Never dates, titles, or invented skills. Every tailored version stores a diff and a reason per change, and each application links to the exact version used.

## Applying
Default is assisted mode: the portal prepares a pack (resume, answers, contact email, job link) and the user approves. Public ATS feeds are read-only, so real submission is via browser automation or manual open. Autonomous mode is out of scope until assisted works.
