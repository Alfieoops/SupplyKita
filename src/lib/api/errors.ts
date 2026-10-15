// A failure worth showing to the user, with a readable message.
export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export function check<T>(result: { data: T; error: { message: string } | null }, action: string): T {
  if (result.error) throw new ApiError(`${action} failed: ${result.error.message}`);
  return result.data;
}
