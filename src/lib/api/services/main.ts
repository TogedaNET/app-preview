import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { OperationQuery } from "../types";

/** Spec tag main-controller. Each function is named after its operationId. */
export const mainService = (client: ApiClient) => ({
  config: (query: OperationQuery<"config">) =>
    unwrap("config", client.GET("/app/config", { params: { query } })),
});
