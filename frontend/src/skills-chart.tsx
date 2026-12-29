import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts"

export default function SkillsChart({ data }: { data: { name: string; count: number }[] }) {
  return <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ left: 10, right: 20 }}>
    <CartesianGrid strokeDasharray="3 3" horizontal={false}/><XAxis type="number" allowDecimals={false}/>
    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }}/><Bar dataKey="count" fill="var(--muted)" radius={[0, 5, 5, 0]}/>
  </BarChart></ResponsiveContainer>
}
