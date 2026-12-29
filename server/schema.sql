CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  name          text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS favourites (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  car_id  text NOT NULL,
  PRIMARY KEY (user_id, car_id)
);

CREATE TABLE IF NOT EXISTS bookings (
  number     text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  city       text NOT NULL DEFAULT 'Lagos',
  car_id     text NOT NULL,
  blocked    tstzrange NOT NULL,
  status     text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  total      integer NOT NULL,
  details    jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- The database itself refuses two confirmed hires of one car that overlap.
  CONSTRAINT one_hire_per_city_car EXCLUDE USING gist (city WITH =, car_id WITH =, blocked WITH &&) WHERE (status = 'confirmed')
);

-- Databases made when the site only served Lagos: every booking so far is a Lagos one.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT 'Lagos';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'one_hire_per_city_car' AND conrelid = 'bookings'::regclass) THEN
    ALTER TABLE bookings ADD CONSTRAINT one_hire_per_city_car
      EXCLUDE USING gist (city WITH =, car_id WITH =, blocked WITH &&) WHERE (status = 'confirmed');
    ALTER TABLE bookings DROP CONSTRAINT IF EXISTS one_hire_at_a_time;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS bookings_by_user ON bookings (user_id, created_at DESC);

-- Rental companies that joined through the site. The made-up ones are in shared/catalog.ts.
CREATE TABLE IF NOT EXISTS companies (
  id         text PRIMARY KEY,
  user_id    uuid NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
  name       text NOT NULL,
  city       text NOT NULL,
  area       text NOT NULL,
  about      text NOT NULL,
  phone      text NOT NULL,
  status     text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'live', 'paused')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cars (
  id         text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies ON DELETE CASCADE,
  name       text NOT NULL,
  body       text NOT NULL,
  seats      integer NOT NULL,
  day_rate   integer NOT NULL,
  blurb      text NOT NULL,
  features   text[] NOT NULL,
  occasions  text[] NOT NULL,
  hidden     boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cars_by_company ON cars (company_id);

CREATE TABLE IF NOT EXISTS car_photos (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id   text NOT NULL REFERENCES cars ON DELETE CASCADE,
  position integer NOT NULL,
  jpeg     bytea NOT NULL
);
CREATE INDEX IF NOT EXISTS car_photos_by_car ON car_photos (car_id, position);

CREATE INDEX IF NOT EXISTS bookings_by_car ON bookings (car_id);

-- What the site owner checks before customers can see a company or a car.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS cac text NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS legal_name text NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS contact text NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS checks text[] NOT NULL DEFAULT '{}';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS note text NOT NULL DEFAULT '';
ALTER TABLE cars ADD COLUMN IF NOT EXISTS plate text NOT NULL DEFAULT '';
ALTER TABLE cars ADD COLUMN IF NOT EXISTS checked boolean NOT NULL DEFAULT false;
