-- Preserve the patient's original report while allowing a therapist to add a
-- bounded response and a review timestamp under the existing ownership policy.
alter table public.concerns
  add column therapist_response text
    check (therapist_response is null or char_length(therapist_response) <= 2000),
  add column reviewed_at timestamptz;
