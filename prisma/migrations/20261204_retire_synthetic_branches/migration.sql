-- Retire only the two original seed fixtures while preserving linked histories.
UPDATE "Branch" SET "active" = false, "publicListed" = false
WHERE (code, name) IN (('B1', 'Synthetic Branch One'), ('B2', 'Synthetic Branch Two'));
