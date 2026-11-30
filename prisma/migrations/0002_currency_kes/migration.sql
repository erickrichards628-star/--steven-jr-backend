ALTER TABLE "UserPreference" ALTER COLUMN "currency" SET DEFAULT 'KES';

UPDATE "UserPreference"
SET "currency" = 'KES'
WHERE "currency" = 'USD';

UPDATE "StoreSetting"
SET "value" = '"KES"'::jsonb
WHERE "key" = 'currency' AND "value" = '"USD"'::jsonb;
