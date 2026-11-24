export class AccessError extends Error {
  constructor(
    public readonly status: 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "AccessError";
  }
}

export interface AccessContext {
  userId: string;
  roleCode: string;
  branchId: string | null;
  isCentral: boolean;
  permissions: ReadonlySet<string>;
}
