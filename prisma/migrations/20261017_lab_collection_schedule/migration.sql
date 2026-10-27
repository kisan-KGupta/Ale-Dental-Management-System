DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'LabOrder') THEN
    ALTER TABLE "LabOrder" ADD COLUMN IF NOT EXISTS "plannedCollectionDate" date;
  END IF;
END $$;
