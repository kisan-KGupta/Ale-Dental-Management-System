-- Run on the clinic database and, separately, a restored backup for comparison.
-- Aggregate counts only. A patient can be registered at more than one clinic.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '30s';

SELECT count(*) AS total,
       count(*) FILTER (WHERE p.active) AS active,
       count(*) FILTER (WHERE NOT p.active) AS deactivated,
       count(*) FILTER (WHERE p.active AND nullif(trim(p.phone), '') IS NULL) AS active_without_phone,
       count(*) FILTER (WHERE p.active AND NOT EXISTS (
           SELECT FROM "BranchPatient" bp JOIN "Branch" b ON b.id = bp."branchId"
           WHERE bp."patientId" = p.id AND b.active
       )) AS active_without_open_branch
FROM "Patient" p;

SELECT b.code, b.active AS branch_active,
       count(*) FILTER (WHERE p.active) AS active_patients,
       count(*) FILTER (WHERE NOT p.active) AS deactivated_patients,
       max(bp."registeredAt") AS last_registration
FROM "Branch" b
LEFT JOIN "BranchPatient" bp ON bp."branchId" = b.id
LEFT JOIN "Patient" p ON p.id = bp."patientId"
GROUP BY b.code, b.active ORDER BY b.code;

SELECT a.action, count(*) AS events, max(a."createdAt") AS last_event,
       count(*) FILTER (WHERE p.id IS NULL) AS events_without_matching_patient
FROM "AuditEvent" a LEFT JOIN "Patient" p ON p.id = a."subjectId"
WHERE a.subject = 'patient' AND a."createdAt" >= now() - interval '90 days'
GROUP BY a.action ORDER BY a.action;
COMMIT;
