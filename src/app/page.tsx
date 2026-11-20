import { FamilyProvider } from "@/context/FamilyContext";
import { AppShell } from "@/components/AppShell";

export default function Page() {
  return (
    <FamilyProvider>
      <AppShell />
    </FamilyProvider>
  );
}
