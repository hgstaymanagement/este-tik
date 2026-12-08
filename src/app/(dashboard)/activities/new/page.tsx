import { createClient } from "@/lib/supabase/server";
import { chooseContact } from "../actions";

export default async function RecordCommunicationPage() {
  const sb = await createClient();
  const { data: contacts } = await sb.from("contacts").select("id,full_name").is("archived_at", null).order("full_name").limit(500);
  return (
    <div className="page">
      <div className="pagehead"><h1>Record communication</h1></div>
      <form action={chooseContact} className="tile inline">
        <label>Who did you speak with?
          <select name="contact_id" required defaultValue=""><option value="" disabled>Choose a contact</option>{(contacts ?? []).map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select>
        </label>
        <button className="btn">Continue</button>
      </form>
    </div>
  );
}

export const metadata = { title: "Record communication" };
