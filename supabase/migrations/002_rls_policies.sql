-- AR Website Creators — Row-Level Security (RLS) Policies for Supabase PostgreSQL

ALTER TABLE reseller_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE reseller_business_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE reseller_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE reseller_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE mini_websites ENABLE ROW LEVEL SECURITY;
ALTER TABLE website_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE website_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE module_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper functions
CREATE OR REPLACE FUNCTION is_super_admin() RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role_code = 'super_admin'
  );
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION auth_reseller_id() RETURNS UUID AS $$
  SELECT COALESCE(
    (SELECT id FROM reseller_accounts WHERE owner_user_id = auth.uid() LIMIT 1),
    (SELECT reseller_id FROM reseller_team_members WHERE user_id = auth.uid() AND is_active = TRUE LIMIT 1)
  );
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION auth_client_id() RETURNS UUID AS $$
  SELECT id FROM clients WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- Reseller Accounts
CREATE POLICY reseller_select_own ON reseller_accounts
  FOR SELECT USING (is_super_admin() OR id = auth_reseller_id());
CREATE POLICY reseller_update_own ON reseller_accounts
  FOR UPDATE USING (is_super_admin() OR id = auth_reseller_id());

-- Sensitive Business & Tax Documents (strictly private to owner reseller & super admin)
CREATE POLICY biz_details_isolation ON reseller_business_details
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id());
CREATE POLICY docs_isolation ON reseller_documents
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id());

-- Clients: Reseller owns their clients; End Client sees only their own record
CREATE POLICY clients_isolation ON clients
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id() OR id = auth_client_id());

-- Mini Websites & Sections
CREATE POLICY websites_tenant_isolation ON mini_websites
  FOR ALL USING (
    is_super_admin()
    OR reseller_id = auth_reseller_id()
    OR client_id = auth_client_id()
    OR status = 'published'
  );

CREATE POLICY sections_tenant_isolation ON website_sections
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM mini_websites w
      WHERE w.id = website_sections.website_id
        AND (is_super_admin() OR w.reseller_id = auth_reseller_id() OR w.client_id = auth_client_id() OR w.status = 'published')
    )
  );

-- QR Codes & Telemetry
CREATE POLICY qr_codes_isolation ON qr_codes
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id() OR client_id = auth_client_id() OR is_active = TRUE);

CREATE POLICY qr_scans_isolation ON qr_scans
  FOR SELECT USING (is_super_admin() OR reseller_id = auth_reseller_id());

CREATE POLICY module_entries_isolation ON module_entries
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id() OR client_id = auth_client_id());

-- Leads, Orders, Payments, Invoices
CREATE POLICY leads_isolation ON leads
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id() OR client_id = auth_client_id());

CREATE POLICY orders_isolation ON orders
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id());

CREATE POLICY payments_isolation ON payments
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id());

CREATE POLICY invoices_isolation ON invoices
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id() OR client_id = auth_client_id());

CREATE POLICY tickets_isolation ON support_tickets
  FOR ALL USING (is_super_admin() OR reseller_id = auth_reseller_id());

CREATE POLICY notifications_isolation ON notifications
  FOR ALL USING (is_super_admin() OR user_id = auth.uid() OR reseller_id = auth_reseller_id());

CREATE POLICY audit_admin_only ON audit_logs
  FOR SELECT USING (is_super_admin() OR reseller_id = auth_reseller_id());
