import React from "react";

interface Props {
  value: string;
  onChange: (v: string) => void;
}

const ContactSearch: React.FC<Props> = ({ value, onChange }) => (
  <div className="mb-4">
    <input
      className="w-full border rounded px-4 py-2 bg-white shadow-sm outline-none focus:ring-2 ring-blue-100"
      placeholder="Buscar contatos..."
      value={value}
      onChange={e => onChange(e.target.value)}
    />
  </div>
);

export default ContactSearch;
