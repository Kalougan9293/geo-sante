"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ENTREES = [
  { href: "/admin/clients", libelle: "Clients", pret: true },
  { href: "/admin/bilans", libelle: "Bilans", pret: true },
  { href: "/admin/actions", libelle: "Actions", pret: false },
  { href: "/admin/marches", libelle: "Marchés", pret: false },
  { href: "/admin/tarifs", libelle: "Tarifs", pret: true },
  { href: "/admin/reglages", libelle: "Réglages", pret: true },
];

export default function Menu() {
  const chemin = usePathname();
  return (
    <nav aria-label="Administration" style={{ display: "contents" }}>
      {ENTREES.map((e) => (
        <Link key={e.href} href={e.href} className={`lien${chemin.startsWith(e.href) ? " actif" : ""}`}>
          {e.libelle}
          {!e.pret && <span className="bientot">Bientôt</span>}
        </Link>
      ))}
    </nav>
  );
}
