import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export type Party = { id: string; name: string; contact: string; openingBalance: number };
export type InventoryEntry = { id: string; partyId: string; branchId: string; date: string; billNo: string; itemDescription: string; quantity: number; purchase: number; payment: number; remarks: string };
export type StockTransfer = { id: string; date: string; itemDescription: string; quantity: number; fromBranchId: string; toBranchId: string; remarks: string };
export type StockUse = { id: string; branchId: string; itemDescription: string; date: string; quantity: number; remarks: string; recordedBy: string };
export type Attendance = { id: string; date: string; branchId: string; staffId: string; status: "PRESENT" | "ABSENT" | "LEAVE"; checkIn: string; checkOut: string; remarks: string };
export type DoctorVerificationStatus = "PENDING" | "VERIFIED" | "UNVERIFIED";
export type Portfolio = {
  description: string;
  services: string;
  photo: string;
  experience?: string;
  verificationStatus?: DoctorVerificationStatus;
  languages?: string;
  availableDays?: string;
  consultationHours?: string;
  showOnWebsite?: boolean;
  featureOnHomepage?: boolean;
};
export type OperationsStore = { parties: Party[]; inventory: InventoryEntry[]; transfers: StockTransfer[]; usage: StockUse[]; attendance: Attendance[]; branchPortfolios: Record<string, Portfolio>; doctorPortfolios: Record<string, Portfolio> };
export class OperationsInputError extends Error { constructor(message: string) { super(message); } }

const file = process.env.ALE_OPERATIONS_PATH || path.join(process.cwd(), "src/data/operations.json");
const empty = (): OperationsStore => ({ parties: [], inventory: [], transfers: [], usage: [], attendance: [], branchPortfolios: {}, doctorPortfolios: {} });
let writeQueue = Promise.resolve();

export async function readOperations(): Promise<OperationsStore> {
  try { return { ...empty(), ...JSON.parse(await fs.readFile(file, "utf8")) } as OperationsStore; }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return empty(); throw error; }
}

export async function changeOperations<T>(change: (current: OperationsStore) => T | Promise<T>): Promise<T> {
  const pending = writeQueue.then(async () => {
    const current = await readOperations();
    const result = await change(current);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(current, null, 2), "utf8");
    await fs.rename(temporary, file);
    return result;
  });
  writeQueue = pending.then(() => undefined, () => undefined);
  return pending;
}
