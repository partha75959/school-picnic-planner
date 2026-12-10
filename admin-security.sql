-- IMPORTANT: Run this after creating your organiser user in Supabase Authentication.
-- Replace organiser@example.com below with the exact organiser email address.
-- This removes the broad authenticated-user policies from the initial database setup.

DROP POLICY IF EXISTS "Organiser can view registrations" ON public.picnic_responses;
DROP POLICY IF EXISTS "Organiser can update registrations" ON public.picnic_responses;
DROP POLICY IF EXISTS "Organiser can delete registrations" ON public.picnic_responses;

CREATE POLICY "Only named organiser can view registrations"
ON public.picnic_responses FOR SELECT TO authenticated
USING ((auth.jwt() ->> 'email') = 'organiser@example.com');

CREATE POLICY "Only named organiser can update registrations"
ON public.picnic_responses FOR UPDATE TO authenticated
USING ((auth.jwt() ->> 'email') = 'organiser@example.com')
WITH CHECK ((auth.jwt() ->> 'email') = 'organiser@example.com');

CREATE POLICY "Only named organiser can delete registrations"
ON public.picnic_responses FOR DELETE TO authenticated
USING ((auth.jwt() ->> 'email') = 'organiser@example.com');

-- The public INSERT policy remains so friends can submit the form.
