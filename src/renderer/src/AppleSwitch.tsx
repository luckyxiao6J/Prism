export default function AppleSwitch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <button type="button" className="apple-switch-row" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
    <span>{label}</span><span className="apple-switch-track" aria-hidden="true"><span/></span>
  </button>
}
