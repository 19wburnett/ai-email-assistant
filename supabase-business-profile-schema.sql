-- Update the profiles table to include business profile information
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS business_profile JSONB;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_profiles_onboarding ON profiles(onboarding_completed);

-- Example business_profile JSONB structure:
-- {
--   "businessName": "Acme Consulting",
--   "industry": "Technology", 
--   "businessType": "LLC",
--   "services": ["Web Development", "SEO", "Digital Marketing"],
--   "description": "We help small businesses grow online through custom websites and digital marketing strategies.",
--   "tone": "professional",
--   "contactInfo": {
--     "phone": "(555) 123-4567",
--     "website": "https://acmeconsulting.com",
--     "address": "123 Main St, City, State"
--   },
--   "responsePreferences": {
--     "includeSignature": true,
--     "includeContactInfo": true,
--     "followUpTimeline": "24-48 hours"
--   }
-- }
