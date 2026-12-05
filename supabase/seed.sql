-- Seed recommended Indonesian meals for Medical AI filtering & Nutrition screen
INSERT INTO public.recommended_meals (name, calories_kcal, protein_g, is_vegetarian, is_spicy, allergens, contraindications)
VALUES
  ('Salad ayam', 320, 28, FALSE, FALSE, '{}', '{}'),
  ('Kentang rebus + dada ayam', 400, 35, FALSE, FALSE, '{}', '{}'),
  ('Ayam panggang + sayur rebus', 390, 34, FALSE, FALSE, '{}', '{}'),
  ('Tahu kukus + sambal tomat', 180, 14, TRUE, TRUE, '{}', '{"maag"}'),
  ('Bubur ayam tanpa sambal', 340, 16, FALSE, FALSE, '{}', '{}'),
  ('Gado-gado bumbu kacang', 420, 18, TRUE, TRUE, '{"kacang"}', '{"maag"}'),
  ('Udang saus padang', 360, 29, FALSE, TRUE, '{"seafood"}', '{"maag"}'),
  ('Oatmeal pisang madu', 290, 10, TRUE, FALSE, '{}', '{}'),
  ('Pepes ikan kembung', 310, 27, FALSE, FALSE, '{"seafood"}', '{}'),
  ('Sup tahu sutra + edamame', 240, 19, TRUE, FALSE, '{}', '{}');
