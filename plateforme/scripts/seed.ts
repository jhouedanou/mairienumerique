/* Creates the first admin account, and with --demo sample incidents, alerts and Vrai ou dohi questions.
   Usage: npm run seed            (admin only, from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME)
          npm run seed -- --demo  (admin + sample incidents around the map centre) */
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const { createStaff } = await import("../src/lib/staff");
  const { db, schema, pool } = await import("../src/db");
  const { mapCenter } = await import("../src/lib/incidents");

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Renseignez ADMIN_EMAIL et ADMIN_PASSWORD dans .env.local.");
  try {
    await createStaff({ name: process.env.ADMIN_NAME ?? "Administrateur", email, password, role: "admin" });
    console.log(`Compte administrateur créé : ${email}`);
  } catch (e) {
    console.log(`Administrateur : ${(e as Error).message}`);
  }

  if (process.argv.includes("--demo")) {
    const [lat, lng] = mapCenter();
    const j = () => (Math.random() - 0.5) * 0.012;
    const rows = [
      { category: "inondation", title: "Carrefour du Marché inondé", status: "verifie", confirmations: 6, service: "Voirie" },
      { category: "ordures", title: "Dépôt d’ordures, rue du Commerce", status: "confirme", confirmations: 4, service: "Propreté" },
      { category: "electricite", title: "Câble électrique tombé, rue 9", status: "a_confirmer", confirmations: 2, service: "Électricité" },
      { category: "voirie", title: "Nid-de-poule profond, avenue 7", status: "a_confirmer", confirmations: 1, service: "Voirie" },
      { category: "eclairage", title: "Lampadaire en panne devant l’école", status: "traite", confirmations: 3, service: "Éclairage public" },
    ] as const;
    // Demo neighbours, so the confirmation counts come from real votes.
    const voters: string[] = [];
    for (let k = 1; k <= 6; k++) {
      const phone = `+22500000000${String(k).padStart(2, "0")}`;
      const [u] = await db
        .insert(schema.user)
        .values({ id: `demo-voisin-${k}`, name: `Voisin démo ${k}`, email: `voisin${k}@demo.cestpasdohi.local`, phoneNumber: phone, isAnonymous: true })
        .onConflictDoNothing()
        .returning({ id: schema.user.id });
      voters.push(u?.id ?? `demo-voisin-${k}`);
    }
    const already = (await db.select({ id: schema.incident.id }).from(schema.incident).limit(1)).length > 0;
    for (const r of already ? [] : rows) {
      const [inc] = await db
        .insert(schema.incident)
        .values({ ...r, lat: lat + j(), lng: lng + j(), description: "Incident de démonstration." })
        .returning({ id: schema.incident.id });
      if (r.confirmations) {
        await db.insert(schema.incidentVote).values(voters.slice(0, r.confirmations).map((userId) => ({ incidentId: inc.id, userId, value: "confirme" as const })));
      }
      await db.insert(schema.incidentEvent).values({ incidentId: inc.id, status: "a_confirmer", note: "Incident déclaré (démonstration)." });
    }
    console.log(already ? "Incidents déjà présents, rien d’ajouté." : `${rows.length} incidents de démonstration ajoutés.`);

    // Alerts and Vrai ou dohi, only if none exist yet (the seed can run again safely).
    if ((await db.select({ id: schema.alerte.id }).from(schema.alerte).limit(1)).length === 0) {
      await db.insert(schema.alerte).values([
        { title: "Inondation au carrefour du Marché", message: "Route fermée jusqu’à demain matin. Les agents de la voirie curent les caniveaux.", consigne: "Passez par le boulevard.", zone: "Marché", level: "urgent" },
        { title: "Coupure d’eau mardi de 8 h à 14 h", message: "Travaux sur la conduite principale. L’eau revient dans l’après-midi.", consigne: "Faites des réserves lundi soir.", zone: "Quartier Résidentiel", level: "important" },
        { title: "Campagne de vaccination à l’école du Centre", message: "Samedi de 8 h à 16 h, gratuite, pour les enfants de 0 à 5 ans. Apportez le carnet.", level: "info", closedAt: new Date() },
      ]);
      console.log("3 alertes de démonstration ajoutées.");
    }
    if ((await db.select({ id: schema.rumeur.id }).from(schema.rumeur).limit(1)).length === 0) {
      const now = Date.now();
      const qs = [
        { question: "On dit que le grand marché ferme demain.", status: "dohi", demandes: 12, vues: 1204, answer: "Le marché reste ouvert. Seule l’allée C ferme jeudi, de 6 h à 12 h, pour curer les caniveaux avant la pluie.", proof: "Arrêté municipal n° 2026-114" },
        { question: "La mairie recrute 200 jeunes pour le ramassage des ordures ?", status: "vrai", demandes: 5, vues: 640, answer: "Oui : 200 postes de six mois. Dépôt des dossiers au guichet jusqu’au 30, gratuit. Personne ne doit vous demander d’argent.", proof: "Communiqué de la mairie" },
        { question: "Il faut payer 5 000 F pour avoir sa place au nouveau marché ?", status: "a_verifier", demandes: 4, vues: 0 },
      ] as const;
      for (const [i, q] of qs.entries()) {
        const answered = q.status !== "a_verifier";
        const [r] = await db
          .insert(schema.rumeur)
          .values({
            question: q.question,
            status: q.status,
            demandes: q.demandes,
            vues: q.vues,
            answer: "answer" in q ? q.answer : null,
            answeredAt: answered ? new Date(now - i * 3_600_000) : null,
          })
          .returning({ id: schema.rumeur.id });
        await db.insert(schema.rumeurDemande).values(voters.slice(0, Math.min(q.demandes, voters.length)).map((userId) => ({ rumeurId: r.id, userId })));
        if ("proof" in q) await db.insert(schema.rumeurPreuve).values({ rumeurId: r.id, label: q.proof, url: "https://example.org/preuve-de-demonstration", kind: "lien" });
      }
      console.log(`${qs.length} questions Vrai ou dohi ajoutées.`);
    }
  }
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
