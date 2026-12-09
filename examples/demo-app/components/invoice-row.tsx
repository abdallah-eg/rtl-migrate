type Row = { name: string; qty: number; total: number };

export function InvoiceRow({ row }: { row: Row }) {
  return (
    <tr className="border-b last:border-b-0">
      <td className="py-2 text-right">{row.name}</td>
      <td className="py-2 text-center">{row.qty}</td>
      <td className="py-2 text-left font-mono" dir="ltr" style={{ marginLeft: 8, textAlign: 'left' }}>
        {row.total.toFixed(2)}
      </td>
    </tr>
  );
}
