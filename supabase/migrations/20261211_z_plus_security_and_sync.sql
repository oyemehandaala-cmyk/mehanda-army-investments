-- ==============================================================================
-- MEHANDA ARMY INVESTMENTS PRIVATE LIMITED
-- Migration: 20261211_z_plus_security_and_sync.sql
-- Purpose: Z+ Security Hardening & Admin Panel Data Sync Fix
-- ==============================================================================

BEGIN;

ALTER TABLE IF EXISTS public.farm_loan_applications
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS status_updated_at timestamptz;

ALTER TABLE IF EXISTS public.farm_loan_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anon insert farm loan applications" ON public.farm_loan_applications;
DROP POLICY IF EXISTS "Customers insert farm loan applications" ON public.farm_loan_applications;
CREATE POLICY "Customers insert farm loan applications"
ON public.farm_loan_applications
FOR INSERT
TO authenticated
WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Customers view own farm loan applications" ON public.farm_loan_applications;
CREATE POLICY "Customers view own farm loan applications"
ON public.farm_loan_applications
FOR SELECT
TO authenticated
USING (
  user_id = (select auth.uid())
  OR lower(applicant_email) = lower((select auth.jwt()->>'email'))
);

REVOKE ALL ON public.farm_loan_applications FROM anon;
GRANT SELECT, INSERT ON public.farm_loan_applications TO authenticated;
GRANT ALL ON public.farm_loan_applications TO service_role;

DROP POLICY IF EXISTS "Customers upload own student loan documents" ON storage.objects;
CREATE POLICY "Customers upload own student loan documents"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id IN ('student-loan-id-proofs', 'loan-documents')
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);

DO $$
BEGIN
  IF to_regclass('public.submission_status_history') IS NOT NULL THEN
    ALTER TABLE public.submission_status_history
      DROP CONSTRAINT IF EXISTS submission_status_history_form_type_check;
    ALTER TABLE public.submission_status_history
      ADD CONSTRAINT submission_status_history_form_type_check
      CHECK (form_type IN ('contact', 'investment', 'student_loan', 'dairy_loan', 'sheep_loan', 'goat_loan'));
  END IF;
END $$;

COMMIT;
