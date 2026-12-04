import { NextResponse } from "next/server";
import type { SuccessResponse } from "~/lib/app-api/types/common";

export async function POST() {
  const res = NextResponse.json<SuccessResponse>({ success: true });
  res.cookies.delete("togeda_refresh");
  return res;
}
