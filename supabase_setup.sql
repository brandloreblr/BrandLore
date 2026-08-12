-- ============================================================================
-- BrandLore Supabase Schema — RECONCILED VERSION
-- Regenerated 2026-07-04 to match the LIVE production database exactly.
--
-- WHY THIS FILE WAS REWRITTEN:
-- The previous version of this file had drifted significantly from the live
-- database because schema changes were made directly in the Supabase SQL
-- console and never backported here. This version was built by querying
-- information_schema.columns, pg_constraint, pg_indexes, pg_policies,
-- pg_trigger, and pg_proc directly against the live project, so it reflects
-- reality as of the date above — not assumptions.
--
-- This file is NOT idempotent against a fresh database in all cases (some
-- ordering/extension assumptions from the original file are preserved where
-- they still made sense). Review before running against any new environment.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- CORE USER TABLES
-- ============================================================================

-- Users Table (extends auth.users)
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('freelancer', 'business', 'manager', 'influencer')),
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX idx_users_role ON users(role);

-- Profiles Table (freelancers) — significantly expanded from original file
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT,
  bio TEXT,
  skills TEXT[],
  experience_years INTEGER,
  experiences JSONB DEFAULT '[]'::jsonb,           -- NOTE: separate from the `experiences` table below;
                                                     -- confirm which one the app actually reads before
                                                     -- adding new features that touch experience data.
  availability TEXT DEFAULT 'available',
  portfolio_url TEXT,
  linkedin_url TEXT,
  github_url TEXT,
  languages TEXT[] DEFAULT '{}',
  location TEXT,
  avatar_url TEXT,
  CONSTRAINT unique_user_profile UNIQUE(user_id)
);
CREATE INDEX idx_profiles_user_id ON profiles(user_id);
CREATE INDEX idx_profiles_skills ON profiles USING GIN (skills);

-- Brand Profiles Table (not present in original file at all)
CREATE TABLE brand_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  business_name TEXT,
  company_name TEXT,
  description TEXT,
  location TEXT,
  phone TEXT,
  website TEXT,
  industry TEXT,
  contact_email TEXT,
  profile_image TEXT,
  banner_image TEXT,
  logo_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT brand_profiles_user_id_key UNIQUE(user_id)
);

-- Projects Table
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX idx_projects_user_id ON projects(user_id);

-- Experiences Table — real live shape differs from original file
-- (original file had: role, company, duration, description)
CREATE TABLE experiences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT,
  company TEXT,
  start_date DATE,
  end_date DATE,
  is_current BOOLEAN DEFAULT false,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX experiences_user_id_idx ON experiences(user_id);

-- Education Table — real live shape differs from original file
-- (original file had: institution, degree, year)
CREATE TABLE education (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  institution TEXT,
  degree TEXT,
  field TEXT,
  start_year INTEGER,
  end_year INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX education_user_id_idx ON education(user_id);

-- Internships Table — real live shape differs from original file
-- (original file had: company, role, duration)
CREATE TABLE internships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company TEXT,
  role TEXT,
  start_date DATE,
  end_date DATE,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX internships_user_id_idx ON internships(user_id);

-- ============================================================================
-- MANAGER SYSTEM
-- ============================================================================

-- Managers Table — live has NOT NULL email + avatar_url, not in original file
CREATE TABLE managers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT managers_user_id_key UNIQUE(user_id)
);

-- Freelancer Managers Mapping Table
CREATE TABLE freelancer_managers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  manager_id UUID NOT NULL REFERENCES managers(id) ON DELETE CASCADE,
  freelancer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT freelancer_managers_manager_id_freelancer_id_key UNIQUE(manager_id, freelancer_id)
);
CREATE INDEX freelancer_managers_manager_id_idx ON freelancer_managers(manager_id);
CREATE INDEX freelancer_managers_freelancer_id_idx ON freelancer_managers(freelancer_id);

-- Influencer Managers Mapping Table
CREATE TABLE influencer_managers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  manager_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  influencer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT influencer_managers_manager_id_influencer_id_key UNIQUE(manager_id, influencer_id)
);
CREATE INDEX idx_influencer_managers_manager_id ON influencer_managers(manager_id);
CREATE INDEX idx_influencer_managers_influencer_id ON influencer_managers(influencer_id);

-- ----------------------------------------------------------------------------
-- INTENTIONAL DESIGN DECISION — DO NOT "FIX" THIS WITHOUT PRODUCT SIGN-OFF:
--
-- Every manager, once approved by the founder, is meant to have visibility
-- into ALL freelancers and ALL influencers on the platform — there is no
-- per-manager exclusive ownership model. The trigger below intentionally
-- fans a new freelancer/influencer out to every existing manager row, and
-- (separately, on manager creation, see application-level assignment scripts)
-- new managers are expected to be backfilled against all existing talent too.
--
-- Confirmed with product owner 2026-07-04. If a future scoped/exclusive
-- manager-to-talent model is ever needed, that is a deliberate schema change,
-- not a bug fix.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION auto_assign_to_managers()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role = 'freelancer' THEN
    INSERT INTO public.freelancer_managers (manager_id, freelancer_id)
    SELECT id, NEW.id FROM public.managers
    ON CONFLICT DO NOTHING;

  ELSIF NEW.role = 'influencer' THEN
    INSERT INTO public.influencer_managers (manager_id, influencer_id)
    SELECT id, NEW.id FROM public.managers
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_user_created_assign_to_managers
  AFTER INSERT ON users
  FOR EACH ROW EXECUTE PROCEDURE auto_assign_to_managers();

-- ============================================================================
-- INFLUENCER TABLES
-- ============================================================================

CREATE TABLE influencer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT,
  city TEXT,
  languages TEXT[] DEFAULT '{}',
  niches TEXT[] DEFAULT '{}',
  content_types TEXT[] DEFAULT '{}',
  avg_engagement_rate NUMERIC,
  is_available BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT influencer_profiles_user_id_key UNIQUE(user_id)
);
CREATE INDEX idx_influencer_profiles_user_id ON influencer_profiles(user_id);
CREATE INDEX idx_influencer_profiles_city ON influencer_profiles(city);
CREATE INDEX idx_influencer_profiles_niches ON influencer_profiles USING GIN (niches);

CREATE TABLE influencer_socials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  profile_url TEXT,
  follower_count INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT influencer_socials_influencer_id_platform_key UNIQUE(influencer_id, platform)
);
CREATE INDEX idx_influencer_socials_influencer_id ON influencer_socials(influencer_id);
CREATE INDEX idx_influencer_socials_platform ON influencer_socials(platform);

CREATE TABLE influencer_collaborations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL REFERENCES influencer_profiles(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL,
  work_type TEXT,
  year INTEGER,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX idx_influencer_collabs_influencer_id ON influencer_collaborations(influencer_id);

CREATE TABLE influencer_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  influencer_id UUID NOT NULL REFERENCES influencer_profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'completed', 'cancelled')),
  initial_message TEXT,
  closed_by_manager_id UUID REFERENCES users(id),
  closed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT influencer_enquiries_brand_id_influencer_id_key UNIQUE(brand_id, influencer_id)
);
CREATE INDEX idx_influencer_enquiries_influencer ON influencer_enquiries(influencer_id);
CREATE INDEX idx_influencer_enquiries_brand_id ON influencer_enquiries(brand_id);
CREATE INDEX idx_influencer_enquiries_status ON influencer_enquiries(status);

CREATE OR REPLACE FUNCTION update_influencer_profile_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_influencer_profiles_updated_at
  BEFORE UPDATE ON influencer_profiles
  FOR EACH ROW EXECUTE PROCEDURE update_influencer_profile_updated_at();

CREATE OR REPLACE FUNCTION update_influencer_enquiry_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_influencer_enquiries_updated_at
  BEFORE UPDATE ON influencer_enquiries
  FOR EACH ROW EXECUTE PROCEDURE update_influencer_enquiry_updated_at();

-- ============================================================================
-- MESSAGING (Manager Interception Queue)
-- Real live shape has grown considerably vs. the original file.
-- ============================================================================

-- Helper function to calculate conversation_id UUID for pairs
CREATE OR REPLACE FUNCTION public.get_conversation_id(u1 UUID, u2 UUID)
RETURNS UUID AS $$
BEGIN
  IF u1 IS NULL OR u2 IS NULL THEN
    RETURN NULL;
  END IF;
  IF u1 < u2 THEN
    RETURN md5('brandlore-convo:' || u1::text || ':' || u2::text)::uuid;
  ELSE
    RETURN md5('brandlore-convo:' || u2::text || ':' || u1::text)::uuid;
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE STRICT;

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID GENERATED ALWAYS AS (public.get_conversation_id(sender_id, receiver_id)) STORED,
  content TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  sender_role TEXT DEFAULT 'freelancer'
    CHECK (sender_role IN ('brand', 'freelancer', 'business')),
  behalf_of_id UUID REFERENCES users(id) ON DELETE SET NULL,
  enquiry_id UUID REFERENCES influencer_enquiries(id) ON DELETE SET NULL,
  message_type TEXT NOT NULL DEFAULT 'chat'
    CHECK (message_type IN ('chat', 'influencer_enquiry')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'forwarded', 'rejected')),
  original_content TEXT,
  admin_note TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_messages_sender_id ON messages(sender_id);
CREATE INDEX idx_messages_receiver_id ON messages(receiver_id);
CREATE INDEX idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX idx_messages_conversation ON messages(sender_id, receiver_id, created_at DESC);
CREATE INDEX idx_messages_convo_created ON messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_status_created ON messages(status, created_at DESC);
CREATE INDEX idx_messages_status ON messages(status) WHERE status = 'pending';
CREATE INDEX idx_messages_behalf_of ON messages(behalf_of_id) WHERE behalf_of_id IS NOT NULL;

-- Returns freelancer/influencer ids managed by a given manager's auth uid.
-- Referenced by RLS policies below; only the signature is confirmed live,
-- body reconstructed to match documented intent — verify against the live
-- function before relying on this exact definition.
CREATE OR REPLACE FUNCTION get_managed_freelancer_ids(mgr_auth_id UUID)
RETURNS UUID[] AS $$
  SELECT COALESCE(array_agg(fm.freelancer_id), ARRAY[]::UUID[])
  FROM freelancer_managers fm
  JOIN managers m ON m.id = fm.manager_id
  WHERE m.user_id = mgr_auth_id;
$$ LANGUAGE sql STABLE;

-- Verifies user membership against the managers table instead of trusting JWT metadata
CREATE OR REPLACE FUNCTION public.is_manager(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.managers WHERE user_id = p_user_id
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ============================================================================
-- CAMPAIGNS
-- ============================================================================

CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  requirements TEXT,
  budget_min NUMERIC,
  budget_max NUMERIC,
  deadline DATE,
  category TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'closed')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX idx_campaigns_brand_id ON campaigns(brand_id);

CREATE TABLE campaign_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  freelancer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cover_letter TEXT,
  status TEXT DEFAULT 'pending'
    CHECK (status IN ('pending', 'reviewing', 'accepted', 'rejected')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT campaign_applications_campaign_id_freelancer_id_key UNIQUE(campaign_id, freelancer_id)
);
CREATE INDEX idx_campaign_applications_freelancer_id ON campaign_applications(freelancer_id);

CREATE OR REPLACE FUNCTION update_campaigns_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER campaigns_updated_at
  BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE PROCEDURE update_campaigns_updated_at();

-- ----------------------------------------------------------------------------
-- LEGACY TABLE — superseded by campaign_applications above.
-- 0 rows live as of 2026-07-04. Kept here only because it still exists in
-- the live database. Before dropping: grep the codebase for
-- `.from("applications")` to confirm nothing still references it, then
-- remove via a dedicated migration (not silently, and not in this file).
-- ----------------------------------------------------------------------------
CREATE TABLE applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  freelancer_id UUID REFERENCES users(id) ON DELETE CASCADE,
  brand_id UUID REFERENCES users(id) ON DELETE CASCADE,
  message TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT unique_application UNIQUE(freelancer_id, brand_id)
);
CREATE INDEX idx_applications_brand_id ON applications(brand_id);

-- ============================================================================
-- DELIVERABLES (Deliverable Review System)
-- ============================================================================

CREATE TABLE deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_type TEXT NOT NULL CHECK (deal_type IN ('campaign_application', 'influencer_enquiry')),
  deal_id UUID NOT NULL,
  submitted_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'changes_requested', 'approved')),
  brand_feedback TEXT,
  milestone_id UUID REFERENCES milestones(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_deliverables_deal ON deliverables(deal_type, deal_id);
CREATE INDEX idx_deliverables_submitted_by ON deliverables(submitted_by);
CREATE INDEX idx_deliverables_status ON deliverables(status);
CREATE INDEX idx_deliverables_milestone_id ON deliverables(milestone_id);

CREATE TABLE deliverable_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deliverable_id UUID NOT NULL REFERENCES deliverables(id) ON DELETE CASCADE,
  file_type TEXT CHECK (file_type IN ('video', 'image', 'pdf', 'link', 'other')),
  file_url TEXT NOT NULL,
  file_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_deliverable_files_deliverable_id ON deliverable_files(deliverable_id);

CREATE TABLE milestone_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  milestone_id UUID NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
  deal_type TEXT NOT NULL CHECK (deal_type IN ('campaign_application', 'influencer_enquiry')),
  deal_id UUID NOT NULL,
  file_url TEXT NOT NULL,
  file_name TEXT,
  file_size BIGINT,
  uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_milestone_attachments_milestone_id ON milestone_attachments(milestone_id);
CREATE INDEX idx_milestone_attachments_deal ON milestone_attachments(deal_type, deal_id);


-- ============================================================================
-- NOTIFICATIONS
-- Added for the campaign-invite feature. Confirmed live shape.
-- ============================================================================

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  read BOOLEAN DEFAULT false,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
-- NOTE: no index on user_id yet. Add one before building the notification-bell
-- read UI, since every unread-count / list query will filter on user_id:
--   CREATE INDEX idx_notifications_user_id ON notifications(user_id);

-- ============================================================================
-- auth.users -> public.users bootstrap trigger
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, full_name, role)
  VALUES (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'role'
  );

  IF new.raw_user_meta_data->>'role' = 'freelancer' THEN
    INSERT INTO public.profiles (user_id) VALUES (new.id);
  END IF;

  IF new.raw_user_meta_data->>'role' = 'manager' THEN
    INSERT INTO public.managers (user_id, full_name, email)
    VALUES (new.id, new.raw_user_meta_data->>'full_name', new.email);
  END IF;

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE brand_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE education ENABLE ROW LEVEL SECURITY;
ALTER TABLE internships ENABLE ROW LEVEL SECURITY;
ALTER TABLE managers ENABLE ROW LEVEL SECURITY;
ALTER TABLE freelancer_managers ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_managers ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_socials ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_collaborations ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE deliverable_files ENABLE ROW LEVEL SECURITY;

-- Users
CREATE POLICY "Users can view all users" ON users FOR SELECT USING (true);
CREATE POLICY "users can read all users" ON users FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own user data" ON users FOR UPDATE USING (auth.uid() = id);

-- Profiles
CREATE POLICY "Profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "managers can view all profiles" ON profiles FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role = 'manager'));
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = user_id);

-- Brand profiles
CREATE POLICY "brand_profiles_select_all" ON brand_profiles FOR SELECT USING (true);
CREATE POLICY "brand_profiles_insert_own" ON brand_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "brand_profiles_update_own" ON brand_profiles FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Projects
CREATE POLICY "Projects are viewable by everyone" ON projects FOR SELECT USING (true);
CREATE POLICY "Users can insert own projects" ON projects FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own projects" ON projects FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own projects" ON projects FOR DELETE USING (auth.uid() = user_id);

-- Experiences / Education / Internships
CREATE POLICY "users manage own experiences" ON experiences FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users manage own education" ON education FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users manage own internships" ON internships FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Managers
CREATE POLICY "managers can read own record" ON managers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "allow managers select own" ON managers FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Freelancer / Influencer managers junction tables
-- NOTE: "managers can read their assignments" below is effectively dead —
-- manager_id references managers.id, not a user's auth id, so this qual can
-- never match. Kept for parity with the live database; do not rely on it.
CREATE POLICY "managers can read their assignments" ON freelancer_managers FOR SELECT USING (manager_id = auth.uid());
CREATE POLICY "managers can read own assignments" ON freelancer_managers FOR SELECT TO authenticated
  USING (manager_id IN (SELECT managers.id FROM managers WHERE managers.user_id = auth.uid()));
CREATE POLICY "business users can read freelancer_managers" ON freelancer_managers FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role = 'business'));

CREATE POLICY "Manager can see own assignments" ON influencer_managers FOR SELECT USING (auth.uid() = manager_id);
CREATE POLICY "Manager can manage assignments" ON influencer_managers FOR ALL USING (auth.uid() = manager_id);
CREATE POLICY "business users can read influencer_managers" ON influencer_managers FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role = 'business'));

-- Messages
CREATE POLICY "users_select_forwarded_messages" ON messages FOR SELECT TO authenticated
  USING (
    (auth.uid() = sender_id OR auth.uid() = receiver_id)
    AND (status = 'forwarded' OR sender_id = auth.uid())
  );

CREATE POLICY "managers_select_pending_assigned_messages" ON messages FOR SELECT TO authenticated
  USING (
    public.is_manager(auth.uid())
    AND (
      sender_id = ANY(get_managed_freelancer_ids(auth.uid()))
      OR receiver_id = ANY(get_managed_freelancer_ids(auth.uid()))
      OR EXISTS (
        SELECT 1 FROM freelancer_managers fm
        JOIN managers m ON fm.manager_id = m.id
        WHERE m.user_id = auth.uid()
          AND (fm.freelancer_id = messages.sender_id OR fm.freelancer_id = messages.receiver_id)
      )
      OR EXISTS (
        SELECT 1 FROM influencer_managers im
        WHERE im.manager_id = auth.uid()
          AND (im.influencer_id = messages.sender_id OR im.influencer_id = messages.receiver_id)
      )
      OR NOT EXISTS (
        SELECT 1 FROM freelancer_managers fm WHERE fm.freelancer_id = messages.sender_id
      )
    )
  );

CREATE POLICY "messages_insert_own" ON messages FOR INSERT WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "messages_insert_manager_behalf" ON messages FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM freelancer_managers WHERE freelancer_managers.manager_id = auth.uid() AND freelancer_managers.freelancer_id = messages.sender_id)
  OR EXISTS (SELECT 1 FROM influencer_managers WHERE influencer_managers.manager_id = auth.uid() AND influencer_managers.influencer_id = messages.sender_id)
);
CREATE POLICY "Managers can update messages" ON messages FOR UPDATE
  USING (public.is_manager(auth.uid()));

-- Influencer profiles / socials / collaborations
CREATE POLICY "Public can read influencer profiles" ON influencer_profiles FOR SELECT USING (true);
CREATE POLICY "managers can view all influencer profiles" ON influencer_profiles FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.role = 'manager'));
CREATE POLICY "Influencer can insert own profile" ON influencer_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Influencer can update own profile" ON influencer_profiles FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Public can read influencer socials" ON influencer_socials FOR SELECT USING (true);
CREATE POLICY "Influencer can manage own socials" ON influencer_socials FOR ALL USING (influencer_id = auth.uid()) WITH CHECK (influencer_id = auth.uid());

CREATE POLICY "Public can read influencer collaborations" ON influencer_collaborations FOR SELECT USING (true);
CREATE POLICY "Influencer can manage own collaborations" ON influencer_collaborations FOR ALL
  USING (influencer_id IN (SELECT influencer_profiles.id FROM influencer_profiles WHERE influencer_profiles.user_id = auth.uid()));

-- Influencer enquiries
CREATE POLICY "Brand can see own enquiries" ON influencer_enquiries FOR SELECT USING (auth.uid() = brand_id);
CREATE POLICY "Influencer can see own enquiries" ON influencer_enquiries FOR SELECT
  USING (influencer_id IN (SELECT influencer_profiles.id FROM influencer_profiles WHERE influencer_profiles.user_id = auth.uid()));
CREATE POLICY "Manager can see managed influencer enquiries" ON influencer_enquiries FOR SELECT
  USING (influencer_id IN (SELECT influencer_managers.influencer_id FROM influencer_managers WHERE influencer_managers.manager_id = auth.uid()));
CREATE POLICY "Brand can create enquiry" ON influencer_enquiries FOR INSERT WITH CHECK (auth.uid() = brand_id);
CREATE POLICY "Manager can update enquiry (close deal)" ON influencer_enquiries FOR UPDATE
  USING (influencer_id IN (SELECT influencer_managers.influencer_id FROM influencer_managers WHERE influencer_managers.manager_id = auth.uid()));

-- Campaigns
CREATE POLICY "Campaigns are viewable by all authenticated users" ON campaigns FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Brands can create their own campaigns" ON campaigns FOR INSERT WITH CHECK (auth.uid() = brand_id);
CREATE POLICY "Brands can update their own campaigns" ON campaigns FOR UPDATE USING (auth.uid() = brand_id);
CREATE POLICY "Brands can delete their own campaigns" ON campaigns FOR DELETE USING (auth.uid() = brand_id);

-- Campaign applications
CREATE POLICY "Freelancers see own applications, brands see their campaign app" ON campaign_applications FOR SELECT
  USING (
    auth.uid() = freelancer_id
    OR EXISTS (SELECT 1 FROM campaigns c WHERE c.id = campaign_applications.campaign_id AND c.brand_id = auth.uid())
    OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'manager')
  );
CREATE POLICY "Freelancers can apply to campaigns" ON campaign_applications FOR INSERT WITH CHECK (auth.uid() = freelancer_id);
CREATE POLICY "Brands can update application status" ON campaign_applications FOR UPDATE
  USING (EXISTS (SELECT 1 FROM campaigns c WHERE c.id = campaign_applications.campaign_id AND c.brand_id = auth.uid()));

-- Legacy applications table
CREATE POLICY "Freelancers can view own applications" ON applications FOR SELECT USING (auth.uid() = freelancer_id);
CREATE POLICY "Brands can view applications to them" ON applications FOR SELECT USING (auth.uid() = brand_id);
CREATE POLICY "Freelancers can insert applications" ON applications FOR INSERT WITH CHECK (auth.uid() = freelancer_id);
CREATE POLICY "Freelancers can delete own applications" ON applications FOR DELETE USING (auth.uid() = freelancer_id);
CREATE POLICY "Brands can update application status" ON applications FOR UPDATE USING (auth.uid() = brand_id);

-- Notifications
CREATE POLICY "Users can view own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone authenticated can insert notifications" ON notifications FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Users can update own notifications" ON notifications FOR UPDATE USING (auth.uid() = user_id);

-- Deliverables
CREATE POLICY "Talent can insert own deliverables" ON deliverables
  FOR INSERT WITH CHECK (
    auth.uid() = submitted_by
    AND (
      (deal_type = 'campaign_application' AND EXISTS (
        SELECT 1 FROM campaign_applications ca
        WHERE ca.id = deal_id AND ca.freelancer_id = auth.uid()
      ))
      OR
      (deal_type = 'influencer_enquiry' AND EXISTS (
        SELECT 1 FROM influencer_enquiries ie
        JOIN influencer_profiles ip ON ie.influencer_id = ip.id
        WHERE ie.id = deal_id AND ip.user_id = auth.uid()
      ))
    )
  );

CREATE POLICY "Talent can view own deliverables" ON deliverables
  FOR SELECT USING (auth.uid() = submitted_by);

CREATE POLICY "Brand can view deal deliverables" ON deliverables
  FOR SELECT USING (
    (deal_type = 'campaign_application' AND EXISTS (
      SELECT 1 FROM campaign_applications ca
      JOIN campaigns c ON ca.campaign_id = c.id
      WHERE ca.id = deliverables.deal_id AND c.brand_id = auth.uid()
    ))
    OR
    (deal_type = 'influencer_enquiry' AND EXISTS (
      SELECT 1 FROM influencer_enquiries ie
      WHERE ie.id = deliverables.deal_id AND ie.brand_id = auth.uid()
    ))
  );

CREATE POLICY "Brand can update deal deliverable status and feedback" ON deliverables
  FOR UPDATE USING (
    (deal_type = 'campaign_application' AND EXISTS (
      SELECT 1 FROM campaign_applications ca
      JOIN campaigns c ON ca.campaign_id = c.id
      WHERE ca.id = deliverables.deal_id AND c.brand_id = auth.uid()
    ))
    OR
    (deal_type = 'influencer_enquiry' AND EXISTS (
      SELECT 1 FROM influencer_enquiries ie
      WHERE ie.id = deliverables.deal_id AND ie.brand_id = auth.uid()
    ))
  );

CREATE POLICY "Managers can view all deliverables" ON deliverables
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'manager')
    OR EXISTS (SELECT 1 FROM managers m WHERE m.user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM freelancer_managers fm
      JOIN managers m ON fm.manager_id = m.id
      WHERE m.user_id = auth.uid() AND fm.freelancer_id = deliverables.submitted_by
    )
    OR EXISTS (
      SELECT 1 FROM influencer_managers im
      WHERE im.manager_id = auth.uid() AND im.influencer_id = deliverables.submitted_by
    )
  );

-- Deliverable Files
CREATE POLICY "Talent can insert deliverable files" ON deliverable_files
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM deliverables d
      WHERE d.id = deliverable_files.deliverable_id
        AND d.submitted_by = auth.uid()
    )
  );

CREATE POLICY "Talent, Brand, and Managers can view deliverable files" ON deliverable_files
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM deliverables d
      WHERE d.id = deliverable_files.deliverable_id
        AND (
          d.submitted_by = auth.uid()
          OR (d.deal_type = 'campaign_application' AND EXISTS (
            SELECT 1 FROM campaign_applications ca
            JOIN campaigns c ON ca.campaign_id = c.id
            WHERE ca.id = d.deal_id AND c.brand_id = auth.uid()
          ))
          OR (d.deal_type = 'influencer_enquiry' AND EXISTS (
            SELECT 1 FROM influencer_enquiries ie
            WHERE ie.id = d.deal_id AND ie.brand_id = auth.uid()
          ))
          OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'manager')
          OR EXISTS (SELECT 1 FROM managers m WHERE m.user_id = auth.uid())
          OR EXISTS (
            SELECT 1 FROM freelancer_managers fm
            JOIN managers m ON fm.manager_id = m.id
            WHERE m.user_id = auth.uid() AND fm.freelancer_id = d.submitted_by
          )
          OR EXISTS (
            SELECT 1 FROM influencer_managers im
            WHERE im.manager_id = auth.uid() AND im.influencer_id = d.submitted_by
          )
        )
    )
  );

CREATE POLICY "Talent can delete own deliverable files" ON deliverable_files
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM deliverables d
      WHERE d.id = deliverable_files.deliverable_id
        AND d.submitted_by = auth.uid()
    )
  );

-- ============================================================================
-- STORAGE BUCKETS
-- ============================================================================

INSERT INTO storage.buckets (id, name, public) VALUES ('portfolios', 'portfolios', true) ON CONFLICT DO NOTHING;
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'portfolios');
CREATE POLICY "Authenticated users can upload portfolios" ON storage.objects FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND bucket_id = 'portfolios');

INSERT INTO storage.buckets (id, name, public) VALUES ('projects', 'projects', true) ON CONFLICT DO NOTHING;
CREATE POLICY "Public Access Projects" ON storage.objects FOR SELECT USING (bucket_id = 'projects');
CREATE POLICY "Authenticated users can upload projects" ON storage.objects FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND bucket_id = 'projects');

INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true) ON CONFLICT DO NOTHING;
CREATE POLICY "Public Access Avatars" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Authenticated users can upload avatars" ON storage.objects FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND bucket_id = 'avatars');

INSERT INTO storage.buckets (id, name, public) VALUES ('deliverables', 'deliverables', false) ON CONFLICT (id) DO UPDATE SET public = false;

CREATE POLICY "Deal participants and Managers can upload deliverables storage objects" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'deliverables'
    AND auth.role() = 'authenticated'
    AND (
      EXISTS (
        SELECT 1 FROM public.campaign_applications ca
        WHERE ca.id::text = (storage.foldername(name))[1]
          AND ca.freelancer_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.campaign_applications ca
        JOIN public.campaigns c ON ca.campaign_id = c.id
        WHERE ca.id::text = (storage.foldername(name))[1]
          AND c.brand_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.influencer_enquiries ie
        JOIN public.influencer_profiles ip ON ie.influencer_id = ip.id
        WHERE ie.id::text = (storage.foldername(name))[1]
          AND ip.user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.influencer_enquiries ie
        WHERE ie.id::text = (storage.foldername(name))[1]
          AND ie.brand_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.deliverables d
        WHERE d.id::text = (storage.foldername(name))[1]
          AND d.submitted_by = auth.uid()
      )
      OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'manager')
      OR EXISTS (SELECT 1 FROM public.managers m WHERE m.user_id = auth.uid())
    )
  );

CREATE POLICY "Talent, Brand, and Managers can view deliverable storage object" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'deliverables'
    AND auth.role() = 'authenticated'
    AND (
      EXISTS (
        SELECT 1 FROM public.campaign_applications ca
        WHERE ca.id::text = (storage.foldername(name))[1]
          AND ca.freelancer_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.campaign_applications ca
        JOIN public.campaigns c ON ca.campaign_id = c.id
        WHERE ca.id::text = (storage.foldername(name))[1]
          AND c.brand_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.influencer_enquiries ie
        JOIN public.influencer_profiles ip ON ie.influencer_id = ip.id
        WHERE ie.id::text = (storage.foldername(name))[1]
          AND ip.user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.influencer_enquiries ie
        WHERE ie.id::text = (storage.foldername(name))[1]
          AND ie.brand_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.deliverables d
        WHERE d.id::text = (storage.foldername(name))[1]
          AND d.submitted_by = auth.uid()
      )
      OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'manager')
      OR EXISTS (SELECT 1 FROM public.managers m WHERE m.user_id = auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.freelancer_managers fm
        JOIN public.managers m ON fm.manager_id = m.id
        WHERE m.user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.influencer_managers im
        WHERE im.manager_id = auth.uid()
      )
    )
  );

-- ============================================================================
-- CONVERSATIONS LIST FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION get_conversations(p_user_id UUID)
RETURNS TABLE (
  partner_id UUID,
  last_message TEXT,
  last_message_time TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  WITH unique_convos AS (
    SELECT DISTINCT ON (
      CASE WHEN sender_id = p_user_id THEN receiver_id ELSE sender_id END
    )
      CASE WHEN sender_id = p_user_id THEN receiver_id ELSE sender_id END AS partner_id,
      content AS last_message,
      created_at AS last_message_time
    FROM messages
    WHERE (sender_id = p_user_id OR receiver_id = p_user_id)
      AND (status = 'forwarded' OR sender_id = p_user_id)
    ORDER BY CASE WHEN sender_id = p_user_id THEN receiver_id ELSE sender_id END, created_at DESC
  )
  SELECT * FROM unique_convos
  ORDER BY last_message_time DESC;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function & Trigger to notify manager queue on pending messages
CREATE OR REPLACE FUNCTION public.notify_manager_queue_on_pending_message()
RETURNS TRIGGER AS $$
DECLARE
  v_convo_id TEXT;
  v_payload JSONB;
BEGIN
  IF NEW.status = 'pending' THEN
    v_convo_id := public.get_conversation_id(NEW.sender_id, NEW.receiver_id)::text;

    v_payload := jsonb_build_object(
      'messageId', NEW.id,
      'senderId', NEW.sender_id,
      'senderRole', NEW.sender_role,
      'receiverId', NEW.receiver_id,
      'content', NEW.content,
      'roomName', v_convo_id,
      'createdAt', NEW.created_at
    );

    PERFORM pg_notify('pending_messages_channel', v_payload::text);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_notify_manager_queue_on_pending ON messages;

CREATE TRIGGER trg_notify_manager_queue_on_pending
  AFTER INSERT ON messages
  FOR EACH ROW
  WHEN (NEW.status = 'pending')
  EXECUTE FUNCTION public.notify_manager_queue_on_pending_message();