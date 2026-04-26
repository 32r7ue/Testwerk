import { PageCanvas } from './PageCanvas'

const Block = ({ height, label }: { height: number; label: string }) => (
  <div
    style={{
      height,
      background: '#f0f4f8',
      border: '1px dashed #94a3b8',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
      fontSize: 14,
      color: '#475569',
    }}
  >
    {label}
  </div>
)

// 200 + 400 = 600px → page 1. 600px alone → page 2.
export function PageCanvasStory() {
  return (
    <PageCanvas>
      {[
        <Block key="1" height={200} label="Block 1 — 200px" />,
        <Block key="2" height={400} label="Block 2 — 400px" />,
        <Block key="3" height={600} label="Block 3 — 600px" />,
      ]}
    </PageCanvas>
  )
}
