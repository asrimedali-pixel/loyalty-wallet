import { notFound } from "next/navigation";

/** Any unknown address shows the translated "page not found" screen. */
export default function CatchAllPage() {
  notFound();
}
