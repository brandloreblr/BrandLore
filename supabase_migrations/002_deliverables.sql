-- ============================================================================
-- Migration 002: Deliverables & Deliverable Files (Deliverable Review System)
-- ============================================================================

-- 1. Create deliverables table
CREATE TABLE IF NOT EXISTS deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_type TEXT NOT NULL CHECK (deal_type IN ('campaign_application', 'influencer_enquiry')),
  deal_id UUID NOT NULL,
  submitted_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'changes_requested', 'approved')),
  brand_feedback TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deliverables_deal ON deliverables(deal_type, deal_id);
CREATE INDEX IF NOT EXISTS idx_deliverables_submitted_by ON deliverables(submitted_by);
CREATE INDEX IF NOT EXISTS idx_deliverables_status ON deliverables(status);

-- 2. Create deliverable_files table
CREATE TABLE IF NOT EXISTS deliverable_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deliverable_id UUID NOT NULL REFERENCES deliverables(id) ON DELETE CASCADE,
  file_type TEXT CHECK (file_type IN ('video', 'image', 'pdf', 'link', 'other')),
  file_url TEXT NOT NULL,
  file_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deliverable_files_deliverable_id ON deliverable_files(deliverable_id);

-- 3. Enable Row Level Security
ALTER TABLE deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE deliverable_files ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for deliverables

-- Talent: Can insert deliverables for their own deals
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

-- Talent: Can view deliverables they submitted
CREATE POLICY "Talent can view own deliverables" ON deliverables
  FOR SELECT USING (auth.uid() = submitted_by);

-- Brand: Can view deliverables for their deals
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

-- Brand: Can update status and brand_feedback for deliverables on their deals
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

-- Managers: Read-only visibility matching freelancer_managers / influencer_managers patterns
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

-- 5. RLS Policies for deliverable_files

-- Talent: Can insert files for deliverables they submitted
CREATE POLICY "Talent can insert deliverable files" ON deliverable_files
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM deliverables d
      WHERE d.id = deliverable_files.deliverable_id
        AND d.submitted_by = auth.uid()
    )
  );

-- Talent, Brand, Managers: Can view deliverable files if they have access to parent deliverable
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

-- Talent: Can delete files for deliverables they submitted
CREATE POLICY "Talent can delete own deliverable files" ON deliverable_files
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM deliverables d
      WHERE d.id = deliverable_files.deliverable_id
        AND d.submitted_by = auth.uid()
    )
  );

-- 6. Storage Bucket & RLS Policies for Deliverables

-- Create private deliverables storage bucket (public = false)
INSERT INTO storage.buckets (id, name, public)
VALUES ('deliverables', 'deliverables', false)
ON CONFLICT (id) DO NOTHING;

-- Storage Policy: Talent can upload (insert) files scoped to deliverables/{deliverable_id}/{filename}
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

-- Storage Policy: Talent and matching brand can read (select) deliverables files
CREATE POLICY "Talent and Brand can view deliverable storage objects" ON storage.objects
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
        )
    )
  );

