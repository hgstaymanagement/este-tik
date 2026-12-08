import { ContactForm } from "@/components/contact-form";
import { saveContact } from "../actions";

export default function NewContactPage() {
  return (
    <div className="page">
      <div className="pagehead"><h1>New contact</h1></div>
      <ContactForm action={saveContact.bind(null, null)} />
    </div>
  );
}

export const metadata = { title: "New contact" };
