import { branches, services } from "@/data/fixtures/public";
import { publicBookingOptions } from "@/server/scheduling/appointment-requests";

export interface BookingPageParams {
  branch?: string;
  service?: string;
  demo?: string;
}

/** Loads active branch/service options and resolves initial query-param selections. */
export async function loadPublicBookingPageData(params: BookingPageParams) {
  const demo = params.demo === "1";
  let catalogue: Awaited<ReturnType<typeof publicBookingOptions>> | undefined;

  if (!demo) {
    catalogue = await publicBookingOptions();
  }

  const branchQuery = params.branch?.trim();
  const branch =
    (catalogue?.branches ?? branches).find(
      (item) =>
        item.id === branchQuery ||
        ("code" in item && item.code === branchQuery) ||
        item.name.toLowerCase() === branchQuery?.toLowerCase(),
    )?.id ?? "";

  const serviceQuery = params.service?.trim();
  const service =
    (catalogue?.services ?? services).find(
      (item) =>
        item.id === serviceQuery ||
        ("code" in item && item.code === serviceQuery),
    )?.id ?? "";

  return { demo, catalogue, branch, service };
}
