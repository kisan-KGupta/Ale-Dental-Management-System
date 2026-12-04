import { requireAccess } from "@/server/access/access";
import { boundedBody } from "@/server/http/bounded-body";
import { errorResponse } from "@/server/http/errors";
import { inventoryReport } from "@/server/operations/inventory-report";
import { InventoryError, postInventory } from "@/server/operations/inventory";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "settings.manage");
    return Response.json(await inventoryReport(access), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "settings.manage");
    const body = JSON.parse(
      await (await boundedBody(request, 128 * 1024)).text(),
    );
    return Response.json(
      { id: await postInventory(access, body) },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof InventoryError)
      return Response.json({ error: error.message }, { status: 409 });
    return errorResponse(error);
  }
}
