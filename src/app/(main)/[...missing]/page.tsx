import { notFound } from "next/navigation";

/** Every address no route matches: its 404 renders inside the shell, not bare. */
export default function MissingPage() {
  notFound();
}
