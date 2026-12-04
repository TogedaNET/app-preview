"use client";

import { useBack } from "~/components/layout/BackButton";
import { Button } from "~/components/ui/Button";

/** iOS PageNotFoundView's Go Back: history back after an in-site navigation, else home. */
export function GoBackButton() {
  const back = useBack("/");
  return (
    <Button variant="secondary" onClick={back}>
      Go Back
    </Button>
  );
}
