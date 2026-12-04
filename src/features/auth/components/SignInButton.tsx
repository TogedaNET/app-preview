"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import AuthModal from "./AuthModal";

/** "Log in" for signed-out visitors in the shell: the sign-in window until 1.1's pages. */
export function SignInButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Log in</Button>
      {open && <AuthModal onClose={() => setOpen(false)} />}
    </>
  );
}
