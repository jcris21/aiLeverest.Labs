import type { Metadata } from "next";
import MaquetaConHeroSwarm from "@/components/MaquetaConHeroSwarm";

export const metadata: Metadata = {
  title: "Maqueta con el hero del enjambre · labs.aileverest",
  description:
    "Vista previa de la landing completa con el hero interactivo en WebGL en lugar del hero actual.",
};

export default function MaquetaPage() {
  return <MaquetaConHeroSwarm />;
}
