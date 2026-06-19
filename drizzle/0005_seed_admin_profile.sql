INSERT INTO "user_profile" ("user_id", "role", "must_change_password")
SELECT "id", 'comercial', false
FROM "user"
ON CONFLICT ("user_id") DO NOTHING;--> statement-breakpoint
UPDATE "user_profile"
SET "role" = 'admin'
WHERE "user_id" = (
  SELECT "id"
  FROM "user"
  WHERE "email" = 'juliankorn@gmail.com'
  LIMIT 1
);
