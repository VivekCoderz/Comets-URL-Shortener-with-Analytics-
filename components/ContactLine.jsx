import { contactEmail } from "@/lib/site";

// "Write to us at …" on the legal pages. Uses contactEmail() from lib/site.js
// (NEXT_PUBLIC_CONTACT_EMAIL, or the team address when it isn't set).
export default function ContactLine({ topic = "questions" }) {
  const email = contactEmail();
  return (
    <p>
      For {topic}, write to <a href={`mailto:${email}`}>{email}</a>.
    </p>
  );
}
