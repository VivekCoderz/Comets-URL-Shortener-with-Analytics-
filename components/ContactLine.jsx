import Link from "next/link";
import { contactEmail } from "@/lib/site";

// "Write to us at …" on the legal pages. Uses NEXT_PUBLIC_CONTACT_EMAIL when
// it is set, otherwise points to the /report form.
export default function ContactLine({ topic = "questions" }) {
  const email = contactEmail();
  if (email) {
    return (
      <p>
        For {topic}, write to <a href={`mailto:${email}`}>{email}</a>.
      </p>
    );
  }
  return (
    <p>
      For {topic}, use the <Link href="/report">report form</Link> (choose “Something else”).
    </p>
  );
}
