import { redirect } from "next/navigation";

/** The board is the applications page now; old links land on it. */
export default function BoardPage() {
  redirect("/applications");
}
