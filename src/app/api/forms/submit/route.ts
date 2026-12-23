import { handleFormSubmit } from "@/lib/forms/submit-form";

export async function POST(request: Request) {
  return handleFormSubmit(request);
}
