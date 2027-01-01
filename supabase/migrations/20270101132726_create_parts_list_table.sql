/*
# Create parts_list table (single-tenant, no auth)

1. Plain-English summary
CircuitLens currently stores the user's parts list (bill of materials) only in the
browser. This migration adds a database table so the list can be persisted server-side
and survive cleared browser data / device changes. The app has no sign-in, so the list
is intentionally shared: anyone using this project's app reads and writes the same list.

2. New Tables
- `parts_list`
  - `id` (uuid, primary key, auto-generated)
  - `part_key` (text, not null) — stable identifier (lowercased part name), unique per row
  - `name` (text, not null) — display name of the part
  - `category` (text, not null) — Active | Passive | Power | Connector
  - `rating` (text, not null, default '') — rating/spec string shown in the app
  - `quantity` (integer, not null, default 1) — pieces wanted, minimum 1
  - `created_at` (timestamptz, default now())
  - `updated_at` (timestamptz, default now())

3. Security
- Enable Row Level Security on `parts_list`.
- Grant SELECT, INSERT, UPDATE, DELETE to `anon` and `authenticated` (no-auth app).
- Four separate policies (select/insert/update/delete) allowing anon + authenticated
  CRUD with `USING`/`WITH CHECK (true)` — acceptable here because the data is
  intentionally public/shared for this single-tenant app.

4. Notes
- `part_key` has a UNIQUE constraint so the client can upsert per part.
- `updated_at` is maintained by a trigger so edits keep their timestamp.
- Quantity floors are enforced in the app; the DB default is 1.
*/

CREATE TABLE IF NOT EXISTS parts_list (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  part_key text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Passive',
  rating text NOT NULL DEFAULT '',
  quantity integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE parts_list ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON parts_list TO anon, authenticated;

DROP POLICY IF EXISTS "parts_list_select" ON parts_list;
CREATE POLICY "parts_list_select" ON parts_list
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "parts_list_insert" ON parts_list;
CREATE POLICY "parts_list_insert" ON parts_list
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "parts_list_update" ON parts_list;
CREATE POLICY "parts_list_update" ON parts_list
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "parts_list_delete" ON parts_list;
CREATE POLICY "parts_list_delete" ON parts_list
FOR DELETE TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS parts_list_set_updated_at ON parts_list;
CREATE TRIGGER parts_list_set_updated_at
BEFORE UPDATE ON parts_list
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
