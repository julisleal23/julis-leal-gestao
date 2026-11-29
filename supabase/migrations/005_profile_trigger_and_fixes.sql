-- ============================================
-- AUTO-CREATE PROFILE ON SIGN UP
-- ============================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'admin'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- INSERT PROFILE FOR EXISTING USER (if missing)
-- ============================================

INSERT INTO public.profiles (id, full_name, email, role)
SELECT id, COALESCE(raw_user_meta_data->>'full_name', split_part(email, '@', 1)), email, 'admin'
FROM auth.users
WHERE id NOT IN (SELECT id FROM public.profiles)
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- FIX: settings policy for service_role (Google Calendar OAuth)
-- The callback route uses SUPABASE_SERVICE_ROLE_KEY which bypasses RLS,
-- so no additional policy is needed. This is just a safety note.
-- ============================================

-- ============================================
-- FIX: profiles INSERT policy (for the trigger)
-- ============================================

CREATE POLICY "Service can insert profiles" ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);
