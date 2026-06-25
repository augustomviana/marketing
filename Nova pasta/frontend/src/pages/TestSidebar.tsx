// frontend/src/pages/TestSidebar.tsx
import Sidebar from "@/components/Sidebar";

export default function TestSidebar() {
  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="flex-1 flex items-center justify-center">
        <h1 className="text-2xl">Testando Sidebar Responsivo</h1>
      </main>
    </div>
  );
}
