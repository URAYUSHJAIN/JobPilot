-- One-off: rows stored before config/companies.json had display names.
UPDATE jobs SET company = CASE company_slug
  WHEN 'tide' THEN 'Tide'
  WHEN 'razorpaysoftwareprivatelimited' THEN 'Razorpay'
  WHEN 'fampay' THEN 'FamPay'
  WHEN 'hevodata' THEN 'Hevo Data'
  WHEN 'galepartners' THEN 'GALE'
  WHEN 'valgenesis' THEN 'ValGenesis'
  WHEN 'weekdayworks' THEN 'Weekday'
  WHEN 'coupa' THEN 'Coupa'
  WHEN 'mindtickle' THEN 'Mindtickle'
  WHEN 'highradius' THEN 'HighRadius'
  WHEN 'groww' THEN 'Groww'
  ELSE company END
WHERE company_slug IN ('tide','razorpaysoftwareprivatelimited','fampay','hevodata','galepartners','valgenesis','weekdayworks','coupa','mindtickle','highradius','groww');
