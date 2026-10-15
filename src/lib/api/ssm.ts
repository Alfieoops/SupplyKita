import { supabase } from "@/lib/supabase";
import { ApiError, check } from "./errors";

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const DOC_TYPES = ["application/pdf", "image/jpeg", "image/png"];

// Uploads the certificate to the supplier's private folder, then marks the profile Pending.
export async function submitSsm(ssmNumber: string, file: File): Promise<void> {
  if (!DOC_TYPES.includes(file.type)) throw new ApiError("The SSM certificate must be a PDF, JPG or PNG.");
  if (file.size > MAX_DOC_BYTES) throw new ApiError("The SSM certificate must be 5 MB or smaller.");
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new ApiError("You are signed out. Please sign in again.");
  const path = `${data.user.id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
  check(await supabase.storage.from("ssm-docs").upload(path, file, { contentType: file.type }), "Uploading the certificate");
  check(await supabase.rpc("submit_ssm", { p_ssm_number: ssmNumber, p_doc_path: path }), "Submitting for verification");
}

export async function reviewSsm(supplierId: string, approve: boolean, reason?: string): Promise<void> {
  check(await supabase.rpc("review_ssm", { p_supplier_id: supplierId, p_approve: approve, p_reason: reason }), approve ? "Approving the supplier" : "Rejecting the supplier");
}

// Short-lived link so an admin (or the supplier) can open the private document.
export async function getSsmDocUrl(path: string): Promise<string> {
  const data = check(await supabase.storage.from("ssm-docs").createSignedUrl(path, 600), "Opening the document");
  if (!data) throw new ApiError("The document could not be opened.");
  return data.signedUrl;
}
