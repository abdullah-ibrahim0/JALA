"use client";

import { createClient } from "@/shared/lib/supabase/client";

/** Consultation requests — the one anon-writable table besides the order RPCs. */
export async function submitConsultationRequest(input: {
  name: string;
  phone: string;
  concern: string;
  preferredContact: "whatsapp" | "call";
}): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("consultation_requests").insert({
    name: input.name,
    phone: input.phone,
    concern: input.concern,
    preferred_contact: input.preferredContact,
  });
  if (error) throw new Error(`consultation: ${error.message}`);
}
