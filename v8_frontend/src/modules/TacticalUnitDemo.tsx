import { TacticalUnitButton } from '../components/TacticalUnitButton';

export default function TacticalUnitDemo() {
  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="border-b-2 border-black pb-4">
        <h1 className="text-2xl font-extrabold text-black dark:text-white uppercase tracking-wider">
          Tactical Unit Status Component Demo
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 font-mono">
          Demonstration of the interactive Tactical Unit Status Button with Event Medical Mode and 911 Emergency Override.
        </p>
      </div>

      <TacticalUnitButton
        unitId="SC-042-ALPHA"
        unitName="SECURITY"
        unitType="EVENT_MEDICAL"
      />
    </div>
  );
}
