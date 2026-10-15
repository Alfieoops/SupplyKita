// A failure worth showing to the user, with a readable message.
export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}

// For updates and deletes: Row-Level Security turns a forbidden write into "0 rows changed"
// rather than an error, so treat an empty result as a refusal.
export function checkChanged<T>(result: { data: T[] | null; error: { message: string } | null }, action: string): T[] {
  const rows = check(result, action);
  if (!rows || rows.length === 0) throw new ApiError(`${action} failed: your account can't make this change right now.`);
  return rows;
}

export function check<T>(result: { data: T; error: { message: string } | null }, action: string): T {
  if (result.error) throw new ApiError(`${action} failed: ${result.error.message}`);
  return result.data;
}
