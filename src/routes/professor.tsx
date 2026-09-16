import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/professor")({
  component: ProfessorLayout,
});

function ProfessorLayout() {
  return <Outlet />;
}
