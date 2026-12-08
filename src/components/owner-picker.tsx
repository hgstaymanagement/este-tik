"use client";
import { useState } from "react";

export function OwnerPicker({ contacts, selected }: { contacts: { id: string; full_name: string; phone: string | null }[]; selected: string[] }) {
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="sub" style={{ marginTop: 0 }}>Owners (choose one or more contacts)</legend>
      <input type="search" placeholder="Filter contacts" aria-label="Filter contacts" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="scrollbox">
        {contacts.map((c) => (
          <label className="check" key={c.id} hidden={!!term && !`${c.full_name} ${c.phone ?? ""}`.toLowerCase().includes(term)}>
            <input type="checkbox" name="owners" value={c.id} defaultChecked={selected.includes(c.id)} />
            {c.full_name}{c.phone ? `, ${c.phone}` : ""}
          </label>
        ))}
        {!contacts.length && <p className="empty">Add a contact first, then choose them as an owner.</p>}
      </div>
    </fieldset>
  );
}
