import { Activity } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useSimulator } from '../stores/simulator'
import { statusLabels } from './SimulationLab'

export default function TrafficChart() {
  const counts = useSimulator((s) => s.counts)
  const data = Object.entries(counts).map(([status, count]) => ({
    status: statusLabels[status as keyof typeof counts],
    count,
  }))
  return (
    <section className="panel chart-panel" aria-label="Simulated traffic statistics">
      <div className="panel-head">
        <div className="panel-heading">
          <span className="panel-icon">
            <Activity size={17} />
          </span>
          <div>
            <h2>Packet outcomes</h2>
            <p>Simulation · cumulative since reset</p>
          </div>
        </div>
      </div>
      <div className="chart-body">
        <ResponsiveContainer height={205}>
          <BarChart data={data} margin={{ top: 8, left: -13, bottom: 5, right: 8 }}>
            <CartesianGrid stroke="#253446" strokeDasharray="4 4" vertical={false} />
            <XAxis
              dataKey="status"
              stroke="#8b9bb0"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              stroke="#8b9bb0"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{
                background: '#151e2e',
                border: '1px solid #26374c',
                color: '#e1e8f3',
              }}
              cursor={{ fill: '#1c2a3c' }}
            />
            <Bar dataKey="count" name="Simulated packets" fill="#44c8ec" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
