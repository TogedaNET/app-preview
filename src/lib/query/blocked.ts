// The blocked page's one read, as query options (ticket 1.6).
import { queryOptions } from "@tanstack/react-query";
import { blockedApi } from "~/lib/app-api/blocked";
import { unwrap } from "~/lib/app-api/errors";
import { FLOW_READ } from "./client";
import { blockKeys } from "./keys";

/**
 * The live case. `FLOW_READ` because the page drives its own reads: on mount, when the tab comes
 * back, and on Refresh status — iOS does exactly those three (`BlockedDeviceView.swift:71-77`,
 * `:191`), and a background refetch would restart the screen under the person mid-appeal.
 */
export const blockCaseQuery = () =>
  queryOptions({
    queryKey: blockKeys.case(),
    queryFn: async ({ signal }) => unwrap(await blockedApi.getCase(signal)),
    ...FLOW_READ,
    staleTime: 0,
  });
