-- ============================================================================
-- Migration 008: Post-Deal Delivery Workflow Extension
-- Adds milestones, milestone-deliverable links, moderation_flags, and 
-- deliverables storage bucket policies. (Purely additive - no payment logic).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Create milestones table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_type TEXT NOT NULL CHECK (deal_type IN ('campaign_application', 'influencer_enquiry')),
  deal_id UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  order_index INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'approved')),
  due_date DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_milestones_deal ON milestones(deal_type, deal_id);
CREATE INDEX IF NOT EXISTS idx_milestones_status ON milestones(status);

-- ----------------------------------------------------------------------------
-- 2. ALTER deliverables to add optional milestone_id FK
-- ----------------------------------------------------------------------------
ALTER TABLE deliverables
  ADD COLUMN IF NOT EXISTS milestone_id UUID REFERENCES milestones(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_deliverables_milestone_id ON deliverables(milestone_id);

-- ----------------------------------------------------------------------------
-- 3. Create moderation_flags table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS moderation_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deliverable_id UUID REFERENCES deliverables(id) ON DELETE CASCADE,
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
  flagged_text TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('phone_number', 'email', 'external_contact_keyword', 'social_handle')),
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'cleared', 'confirmed_violation')),
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT chk_moderation_flags_target CHECK (
    (deliverable_id IS NOT NULL AND message_id IS NULL) OR
    (deliverable_id IS NULL AND message_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_moderation_flags_deliverable ON moderation_flags(deliverable_id);
CREATE INDEX IF NOT EXISTS idx_moderation_flags_message ON moderation_flags(message_id);
CREATE INDEX IF NOT EXISTS idx_moderation_flags_status ON moderation_flags(status);

-- ----------------------------------------------------------------------------
-- 4. Enable Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE moderation_flags ENABLE ROW LEVEL SECURITY;

-- RLS Policies for milestones
CREATE POLICY "Talent can view deal milestones" ON milestones
  FOR SELECT USING (
    (deal_type = 'campaign_application' AND EXISTS (
      SELECT 1 FROM campaign_applications ca
      WHERE ca.id = milestones.deal_id AND ca.freelancer_id = auth.uid()
    ))
    OR
    (deal_type = 'influencer_enquiry' AND EXISTS (
      SELECT 1 FROM influencer_enquiries ie
      JOIN influencer_profiles ip ON ie.influencer_id = ip.id
      WHERE ie.id = milestones.deal_id AND ip.user_id = auth.uid()
    ))
  );

CREATE POLICY "Brand can view deal milestones" ON milestones
  FOR SELECT USING (
    (deal_type = 'campaign_application' AND EXISTS (
      SELECT 1 FROM campaign_applications ca
      JOIN campaigns c ON ca.campaign_id = c.id
      WHERE ca.id = milestones.deal_id AND c.brand_id = auth.uid()
    ))
    OR
    (deal_type = 'influencer_enquiry' AND EXISTS (
      SELECT 1 FROM influencer_enquiries ie
      WHERE ie.id = milestones.deal_id AND ie.brand_id = auth.uid()
    ))
  );

CREATE POLICY "Brand can manage deal milestones" ON milestones
  FOR ALL USING (
    (deal_type = 'campaign_application' AND EXISTS (
      SELECT 1 FROM campaign_applications ca
      JOIN campaigns c ON ca.campaign_id = c.id
      WHERE ca.id = milestones.deal_id AND c.brand_id = auth.uid()
    ))
    OR
    (deal_type = 'influencer_enquiry' AND EXISTS (
      SELECT 1 FROM influencer_enquiries ie
      WHERE ie.id = milestones.deal_id AND ie.brand_id = auth.uid()
    ))
  );

CREATE POLICY "Managers can view deal milestones" ON milestones
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'manager')
    OR EXISTS (SELECT 1 FROM managers m WHERE m.user_id = auth.uid())
    OR (deal_type = 'campaign_application' AND EXISTS (
      SELECT 1 FROM campaign_applications ca
      JOIN freelancer_managers fm ON fm.freelancer_id = ca.freelancer_id
      JOIN managers m ON fm.manager_id = m.id
      WHERE ca.id = milestones.deal_id AND m.user_id = auth.uid()
    ))
    OR (deal_type = 'influencer_enquiry' AND EXISTS (
      SELECT 1 FROM influencer_enquiries ie
      JOIN influencer_profiles ip ON ie.influencer_id = ip.id
      JOIN influencer_managers im ON im.influencer_id = ip.user_id
      WHERE ie.id = milestones.deal_id AND im.manager_id = auth.uid()
    ))
  );

-- RLS Policies for moderation_flags
CREATE POLICY "Managers can view moderation flags" ON moderation_flags
  FOR SELECT TO authenticated USING (
    public.is_manager(auth.uid())
    OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'manager')
    OR EXISTS (SELECT 1 FROM managers m WHERE m.user_id = auth.uid())
  );

CREATE POLICY "Managers can update moderation flags" ON moderation_flags
  FOR UPDATE USING (
    public.is_manager(auth.uid())
    OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'manager')
    OR EXISTS (SELECT 1 FROM managers m WHERE m.user_id = auth.uid())
  );

CREATE POLICY "Authenticated users and system can insert moderation flags" ON moderation_flags
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- ----------------------------------------------------------------------------
-- 5. Storage Bucket & RLS Policies for deliverables
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('deliverables', 'deliverables', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Talent can upload deliverables storage objects" ON storage.objects;
CREATE POLICY "Talent can upload deliverables storage objects" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'deliverables'
    AND auth.role() = 'authenticated'
    AND EXISTS (
      SELECT 1 FROM public.deliverables d
      WHERE d.id::text = (storage.foldername(name))[1]
        AND d.submitted_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Talent, Brand, and Managers can view deliverable storage objects" ON storage.objects;
CREATE POLICY "Talent, Brand, and Managers can view deliverable storage objects" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'deliverables'
    AND auth.role() = 'authenticated'
    AND EXISTS (
      SELECT 1 FROM public.deliverables d
      WHERE d.id::text = (storage.foldername(name))[1]
        AND (
          d.submitted_by = auth.uid()
          OR (d.deal_type = 'campaign_application' AND EXISTS (
            SELECT 1 FROM public.campaign_applications ca
            JOIN public.campaigns c ON ca.campaign_id = c.id
            WHERE ca.id = d.deal_id AND c.brand_id = auth.uid()
          ))
          OR (d.deal_type = 'influencer_enquiry' AND EXISTS (
            SELECT 1 FROM public.influencer_enquiries ie
            WHERE ie.id = d.deal_id AND ie.brand_id = auth.uid()
          ))
          OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'manager')
          OR EXISTS (SELECT 1 FROM public.managers m WHERE m.user_id = auth.uid())
          OR EXISTS (
            SELECT 1 FROM public.freelancer_managers fm
            JOIN public.managers m ON fm.manager_id = m.id
            WHERE m.user_id = auth.uid() AND fm.freelancer_id = d.submitted_by
          )
          OR EXISTS (
            SELECT 1 FROM public.influencer_managers im
            WHERE im.manager_id = auth.uid() AND im.influencer_id = d.submitted_by
          )
        )
    )
  );
