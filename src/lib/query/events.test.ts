import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { readFresh } from "./client";
import { cartQuoteQuery } from "./events";

let answer: (data: unknown) => void = () => undefined;
vi.mock("~/lib/app-api/events", () => ({
  eventsApi: {
    getTicketCartFees: () => new Promise((resolve) => (answer = (data) => resolve({ ok: true, status: 200, data }))),
  },
}));

describe("cartQuoteQuery", () => {
  it("survives its checkout mounting twice while it prices (React's development mode)", async () => {
    const client = new QueryClient();
    const options = cartQuoteQuery("E1", [{ ticketId: "T1", quantity: 1 }], null);
    // The checkout's reader of the first quote, then the page's first price.
    const reader = new QueryObserver(client, { ...options, enabled: false });
    let stop = reader.subscribe(() => undefined);
    const read = readFresh(client, options);
    // The development-mode unmount and mount again.
    stop();
    stop = reader.subscribe(() => undefined);

    const quote = { fees: { totalPrice: 10 } };
    answer(quote);
    await expect(read).resolves.toBe(quote);
    expect(reader.getCurrentResult().data).toBe(quote);
    stop();
  });
});
