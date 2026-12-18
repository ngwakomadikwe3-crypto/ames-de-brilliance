import { redirect } from "next/navigation";

/** The short legal summary said different things from the full pages; there is one set of terms now. */
export default function LegalPage() { redirect("/terms"); }
