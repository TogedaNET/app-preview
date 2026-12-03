import { describe, expect, it } from "vitest";
import { AppApiError } from "~/lib/app-api/errors";
import { TICKETS_CONNECTION_MESSAGE, ticketsErrorMessage } from "./tickets-error";

describe("ticketsErrorMessage", () => {
  it("shows the server's reason for a 400, 403 or 404", () => {
    expect(ticketsErrorMessage(new AppApiError(400, { error: "Ticket sales have ended" }))).toBe("Ticket sales have ended");
    expect(ticketsErrorMessage(new AppApiError(403, { error: "Members only" }))).toBe("Members only");
    expect(ticketsErrorMessage(new AppApiError(404, { error: "No tickets" }))).toBe("No tickets");
  });
  it("blames the connection otherwise", () => {
    expect(ticketsErrorMessage(new AppApiError(404, {}))).toBe(TICKETS_CONNECTION_MESSAGE);
    expect(ticketsErrorMessage(new AppApiError(500, { error: "Boom" }))).toBe(TICKETS_CONNECTION_MESSAGE);
    expect(ticketsErrorMessage(new AppApiError(401, { error: "Signed out" }))).toBe(TICKETS_CONNECTION_MESSAGE);
    expect(ticketsErrorMessage(new TypeError("Failed to fetch"))).toBe(TICKETS_CONNECTION_MESSAGE);
  });
});
