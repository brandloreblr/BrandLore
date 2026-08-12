-- ============================================================================
-- Migration 009: Deliverable Threaded Comments Schema
-- Adds deliverable_comments table with RLS matching deliverables access rules.
-- ============================================================================

CREATE TABLE IF NOT EXISTS deliverable_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deliverable_id UUID NOT NULL REFERENCES deliverables(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deliverable_comments_deliv ON deliverable_comments(deliverable_id);
CREATE INDEX IF NOT EXISTS idx_deliverable_comments_author ON deliverable_comments(author_id);

ALTER TABLE deliverable_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users involved in deliverable deal can view comments" ON deliverable_comments
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM deliverables d
      WHERE d.id = deliverable_comments.deliverable_id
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

CREATE POLICY "Users involved in deliverable deal can post comments" ON deliverable_comments
  FOR INSERT WITH CHECK (
    auth.role() = 'authenticated'
    AND author_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM deliverables d
      WHERE d.id = deliverable_comments.deliverable_id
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
        )
    )
  );
