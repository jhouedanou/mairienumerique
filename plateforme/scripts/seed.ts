/* Accounts and demo data for Koumassi.
   Usage: npm run seed                      admin only (ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME)
          npm run seed -- --demo            + staff, neighbours and Koumassi demo data (only into an empty base)
          npm run seed -- --demo --reset    wipes the demo content first, then seeds again
   Demo staff accounts use DEMO_STAFF_PASSWORD (or ADMIN_PASSWORD) and the addresses listed in STAFF below.
   Every place is a real street or landmark of Koumassi, at fixed coordinates on land. */
import { config } from "dotenv";
config({ path: ".env.local" });

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = Date.now();
const ago = (ms: number) => new Date(now - ms);
/** A day ahead at a given hour, Abidjan time (UTC+0). */
function ahead(days: number, hour: number) {
  const d = new Date(now + days * DAY);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
}
/** Next given weekday (0 = Sunday) at least one day away. */
function nextDay(dow: number, hour: number) {
  const d = new Date(now);
  let add = (dow - d.getUTCDay() + 7) % 7;
  if (add === 0) add = 7;
  return ahead(add, hour);
}

const STAFF = [
  { email: "proprete@demo.cestpasdohi.local", name: "Koné Ibrahim", role: "agent", service: "proprete" },
  { email: "voirie@demo.cestpasdohi.local", name: "Yao Brou", role: "agent", service: "voirie" },
  { email: "eclairage@demo.cestpasdohi.local", name: "Bamba Moussa", role: "agent", service: "eclairage" },
  { email: "assainissement@demo.cestpasdohi.local", name: "Kouadio Serge", role: "agent", service: "assainissement" },
  { email: "communication@demo.cestpasdohi.local", name: "N’Guessan Aya", role: "agent", service: "communication" },
  { email: "maire@demo.cestpasdohi.local", name: "Le maire (démo)", role: "maire" },
  { email: "mediateur@demo.cestpasdohi.local", name: "Diabaté Fatou", role: "mediateur" },
] as const;

const NEIGHBOURS = [
  { prenom: "Awa", quartier: "Remblais" },
  { prenom: "Koffi", quartier: "Remblais" },
  { prenom: "Mariam", quartier: "Sicogi" },
  { prenom: "Yves", quartier: "Prodomo" },
  { prenom: "Adjoua", quartier: "Haoussabougou" },
  { prenom: "Seydou", quartier: "Divo" },
  { prenom: "Esther", quartier: "Campement" },
  { prenom: "Ali", quartier: "Soweto" },
];

async function main() {
  const { createStaff } = await import("../src/lib/staff");
  const { db, schema, pool } = await import("../src/db");
  const { CATEGORIES } = await import("../src/lib/incidents");
  const { PLACES } = await import("../src/lib/koumassi");
  const { sql, eq } = await import("drizzle-orm");
  const s = schema;

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Renseignez ADMIN_EMAIL et ADMIN_PASSWORD dans .env.local.");
  try {
    await createStaff({ name: process.env.ADMIN_NAME ?? "Administrateur", email, password, role: "admin" });
    console.log("Compte administrateur créé.");
  } catch (e) {
    console.log(`Administrateur : ${(e as Error).message}`);
  }
  if (!process.argv.includes("--demo")) return pool.end();

  if (process.argv.includes("--reset")) {
    await db.execute(sql`truncate incident, incident_vote, incident_event, alerte, alerte_update, audio, rumeur, rumeur_demande, rumeur_preuve,
      notification, source, source_follow, points_ledger, reward, redemption, event, event_reminder, info_utile, relance restart identity cascade`);
    await db.execute(sql`delete from "user" where id like 'demo-%'`);
    console.log("Contenu de démonstration effacé.");
  }
  if ((await db.select({ id: s.incident.id }).from(s.incident).limit(1)).length) {
    console.log("La base contient déjà des données : rien d’ajouté. Relancez avec --reset pour repartir de zéro.");
    return pool.end();
  }

  /* ---------------------------------------------------------- people */
  const staffPassword = process.env.DEMO_STAFF_PASSWORD ?? password;
  const staffId: Record<string, string> = {};
  for (const p of STAFF) {
    try {
      const u = await createStaff({ ...p, password: staffPassword, service: "service" in p ? p.service : undefined });
      staffId[p.email] = u.id;
    } catch {
      const [u] = await db.select({ id: s.user.id }).from(s.user).where(eq(s.user.email, p.email));
      staffId[p.email] = u.id;
    }
  }
  console.log(`${STAFF.length} comptes de la mairie (agents, maire, médiateur).`);
  const agent = (svc: string) => staffId[`${svc}@demo.cestpasdohi.local`];

  const voisins: string[] = [];
  for (const [k, n] of NEIGHBOURS.entries()) {
    const id = `demo-voisin-${k + 1}`;
    await db
      .insert(s.user)
      .values({ id, name: n.prenom, prenom: n.prenom, quartier: n.quartier, langue: k % 3 === 0 ? "francais" : "dioula", email: `voisin${k + 1}@demo.cestpasdohi.local`, isAnonymous: true, referralCode: `${n.quartier}-${100 + k * 37}` })
      .onConflictDoNothing();
    voisins.push(id);
  }
  // Koffi joined through Awa's invitation.
  await db.update(s.user).set({ referredBy: voisins[0] }).where(eq(s.user.id, voisins[1]));

  /* ---------------------------------------------------------- sources and useful info */
  const sources = await db
    .insert(s.source)
    .values([
      { slug: "mairie", name: "Mairie", sub: "Alertes et informations", icon: "i-mairie", byDefault: true, position: 0 },
      { slug: "ecole-mondon", name: "Groupe scolaire Mondon", sub: "Rentrée, cantine, réunions", icon: "i-school", position: 1 },
      { slug: "centre-sante", name: "Centre de santé urbain", sub: "Vaccination, gardes", icon: "i-cross", position: 2 },
      { slug: "grand-marche", name: "Grand Marché de Koumassi", sub: "Horaires, travaux", icon: "i-market", position: 3 },
    ])
    .returning({ id: s.source.id, slug: s.source.slug });
  const src = Object.fromEntries(sources.map((x) => [x.slug, x.id]));
  for (const v of voisins.slice(0, 5)) {
    await db.insert(s.sourceFollow).values(["ecole-mondon", "centre-sante", "grand-marche"].map((k) => ({ sourceId: src[k], userId: v })));
  }
  await db.insert(s.infoUtile).values([
    { title: "Pharmacie de garde", text: "Pharmacie de Koumassi, avenue de l’Unité Nationale, ouverte jusqu’à 8 h", icon: "i-cross", tone: "green", position: 0 },
    { title: "Coupure d’eau", text: "Samedi de 9 h à 14 h, Prodomo", icon: "i-drop", tone: "blue", position: 1 },
    { title: "Ramassage des ordures", text: "Mardi et vendredi, avant 7 h", icon: "i-truck", position: 2 },
  ]);

  /* ---------------------------------------------------------- incidents */
  type Inc = {
    category: keyof typeof CATEGORIES;
    title: string;
    address: string;
    quartier: string;
    lat: number;
    lng: number;
    status: "a_confirmer" | "confirme" | "verifie" | "en_cours" | "traite";
    votes: number;
    age: number;
    precision?: string;
    note?: string;
    reporter?: number;
    treatedAfter?: number;
  };
  const M = PLACES.grandMarche;
  const incidents: Inc[] = [
    { category: "rue_inondee", title: "Rue inondée, carrefour du Grand Marché", address: `${M.road}, Remblais`, quartier: "Remblais", lat: M.lat, lng: M.lng, status: "verifie", votes: 7, age: 2 * HOUR, note: "Agent passé à 21 h 05. Route fermée, déviation par l’avenue des Métiers." },
    { category: "caniveau", title: "Caniveau bouché, rue des Lokomas", address: "Rue des Lokomas, Remblais", quartier: "Remblais", lat: 5.3005, lng: -3.9595, status: "confirme", votes: 4, age: 3 * HOUR, precision: "Devant la boutique de pagnes" },
    { category: "lampadaire", title: "Lampadaire en panne, rue de l’Intelligence", address: "Rue de l’Intelligence, Prodomo", quartier: "Prodomo", lat: 5.3005, lng: -3.949, status: "a_confirmer", votes: 2, age: 25 * 60_000, precision: "Près de la boulangerie" },
    { category: "route", title: "Nid-de-poule profond, rue Dioman Etienne", address: "Rue Dioman Etienne, Sicogi", quartier: "Sicogi", lat: 5.2855, lng: -3.9595, status: "a_confirmer", votes: 1, age: HOUR, precision: "Devant la pharmacie. Dangereux pour les motos" },
    { category: "ordures", title: "Dépôt d’ordures, rue Jean Kouassi", address: "Rue Jean Kouassi, Remblais", quartier: "Remblais", lat: 5.293, lng: -3.9595, status: "en_cours", votes: 5, age: 20 * HOUR, reporter: 0, note: "Camion prévu demain à 7 h." },
    { category: "ordures", title: "Dépôt sauvage devant le groupe scolaire Mondon", address: `${PLACES.ecoleMondon.road}, Remblais`, quartier: "Remblais", lat: PLACES.ecoleMondon.lat, lng: PLACES.ecoleMondon.lng, status: "traite", votes: 4, age: 6 * DAY, reporter: 0, treatedAfter: 2 * DAY },
    { category: "lampadaire", title: "Lampadaire en panne, rue Henri Djomand", address: "Rue Henri Djomand, Ancien Koumassi", quartier: "Ancien Koumassi", lat: 5.278, lng: -3.97, status: "traite", votes: 3, age: 9 * DAY, reporter: 0, treatedAfter: 4 * DAY },
    { category: "ordures", title: "Bacs pleins, marché Poulet", address: "Marché Poulet, Prodomo", quartier: "Prodomo", lat: 5.29735, lng: -3.95549, status: "verifie", votes: 6, age: 5 * DAY, note: "Vérifié sur place. En attente du camion." },
    { category: "caniveau", title: "Caniveau bouché, rue des Marais", address: "Rue des Marais, Divo", quartier: "Divo", lat: 5.308, lng: -3.949, status: "confirme", votes: 5, age: 6 * DAY },
    { category: "route", title: "Route abîmée, rue Pode Jean-Pierre", address: "Rue Pode Jean-Pierre, Soweto", quartier: "Soweto", lat: 5.2855, lng: -3.949, status: "en_cours", votes: 3, age: 8 * DAY, note: "Rebouchage prévu cette semaine." },
    { category: "rue_inondee", title: "Rue inondée, avenue Paul Akoto Yao", address: "Avenue Paul Akoto Yao, Haoussabougou", quartier: "Haoussabougou", lat: 5.293, lng: -3.97, status: "confirme", votes: 3, age: 4 * HOUR },
  ];
  for (const [idx, r] of incidents.entries()) {
    const created = ago(r.age);
    const c = CATEGORIES[r.category];
    const treated = r.treatedAfter ? new Date(created.getTime() + r.treatedAfter) : null;
    const validated = ["verifie", "en_cours", "traite"].includes(r.status) ? new Date(created.getTime() + Math.min(r.age / 3, 6 * HOUR)) : null;
    const reporter = voisins[r.reporter ?? (idx + 3) % voisins.length];
    const [row] = await db
      .insert(s.incident)
      .values({
        category: r.category,
        title: r.title,
        description: r.precision ?? null,
        precision: r.precision ?? null,
        address: r.address,
        quartier: r.quartier,
        lat: r.lat,
        lng: r.lng,
        status: r.status,
        service: c.service,
        photoUrl: "/demo/avant.svg",
        photoAfterUrl: treated ? "/demo/apres.svg" : null,
        confirmations: r.votes,
        reporterId: reporter,
        validatedAt: validated,
        treatedAt: treated,
        createdAt: created,
        updatedAt: treated ?? validated ?? created,
      })
      .returning({ id: s.incident.id });
    const voters = voisins.filter((v) => v !== reporter).slice(0, r.votes);
    if (voters.length) await db.insert(s.incidentVote).values(voters.map((userId) => ({ incidentId: row.id, userId, value: "confirme" as const, createdAt: created })));
    const ev: (typeof s.incidentEvent.$inferInsert)[] = [{ incidentId: row.id, actorId: reporter, status: "a_confirmer", note: "Signalement reçu.", createdAt: created }];
    if (r.votes >= 3) ev.push({ incidentId: row.id, status: "confirme", note: "Confirmé par 3 voisins. La mairie envoie un agent vérifier.", createdAt: new Date(created.getTime() + 20 * 60_000) });
    if (validated) ev.push({ incidentId: row.id, actorId: agent(c.service), status: "verifie", note: r.status === "verifie" && r.note ? r.note : `Validé par le service ${c.sub.toLowerCase().replace("service ", "")}.`, createdAt: validated });
    if (r.status === "en_cours" || treated) ev.push({ incidentId: row.id, actorId: agent(c.service), status: "en_cours", note: r.status === "en_cours" && r.note ? r.note : "Équipe envoyée.", createdAt: new Date((validated ?? created).getTime() + HOUR) });
    if (treated) ev.push({ incidentId: row.id, actorId: agent(c.service), status: "traite", note: "Traité. Photo après jointe.", createdAt: treated });
    await db.insert(s.incidentEvent).values(ev);
    if (validated) {
      await db.insert(s.pointsLedger).values({ userId: reporter, delta: 20, reason: "signalement", refId: row.id, label: "Signalement validé", sub: r.title.split(",")[0], quartier: r.quartier, createdAt: validated }).onConflictDoNothing();
    }
  }
  console.log(`${incidents.length} signalements à Koumassi.`);

  /* ---------------------------------------------------------- alerts */
  const [flood] = await db
    .insert(s.alerte)
    .values({
      kind: "alerte",
      title: "Inondation au carrefour du Grand Marché",
      message: "Route fermée jusqu’à demain matin. Passez par l’avenue des Métiers.",
      quartiers: [],
      lat: M.lat,
      lng: M.lng,
      radius: 120,
      todo: [
        { kind: "stop", title: "Route fermée", text: "Entre le carrefour du marché et la pharmacie" },
        { kind: "detour", title: "Déviation", text: "Passez par l’avenue des Métiers" },
      ],
      service: "voirie",
      channels: ["app", "whatsapp"],
      authorId: agent("voirie"),
      whatsappSentAt: ago(110 * 60_000),
      createdAt: ago(2 * HOUR),
    })
    .returning({ id: s.alerte.id });
  await db.insert(s.alerteUpdate).values({ alerteId: flood.id, text: "L’eau baisse. Réouverture demain matin.", authorId: agent("voirie"), createdAt: ago(30 * 60_000) });
  await db.insert(s.alerte).values({
    kind: "info",
    title: "Coupure d’eau samedi de 9 h à 14 h",
    message: "Travaux sur la conduite principale à Prodomo. Faites des réserves vendredi soir.",
    quartiers: ["Prodomo"],
    service: "communication",
    channels: ["app", "whatsapp"],
    authorId: agent("communication"),
    createdAt: ago(DAY),
  });

  /* ---------------------------------------------------------- Vrai ou dohi */
  type Q = { question: string; status: "vrai" | "dohi" | "a_verifier"; answer?: string; took?: number; age: number; vues: number; demandes: number; quartier: string; proofs: { label: string; subtitle: string; kind: string }[] };
  const rumeurs: Q[] = [
    { question: "Le Grand Marché de Koumassi ferme demain.", status: "dohi", answer: "Le marché reste ouvert. Seule l’allée C ferme jeudi, de 6 h à 12 h, pour curer les caniveaux avant la pluie.", took: 2 * HOUR, age: 26 * HOUR, vues: 1240, demandes: 64, quartier: "Remblais",
      proofs: [{ label: "Arrêté municipal n° 2026-114", subtitle: "PDF signé par le maire", kind: "document" }, { label: "Affiche posée au marché", subtitle: "Photo prise au marché", kind: "image" }] },
    { question: "Vaccination gratuite samedi au centre de santé.", status: "vrai", answer: "Oui. Samedi, de 8 h à 14 h, au centre de santé urbain de Koumassi, sans rendez-vous.", took: 40 * 60_000, age: 3 * DAY, vues: 2015, demandes: 41, quartier: "Soweto",
      proofs: [{ label: "Communiqué du centre de santé", subtitle: "Document du district sanitaire", kind: "document" }] },
    { question: "Il n’y aura pas d’eau toute la semaine à Prodomo.", status: "dohi", answer: "Une seule coupure, samedi de 9 h à 14 h, à Prodomo.", took: HOUR, age: 2 * DAY, vues: 980, demandes: 23, quartier: "Prodomo",
      proofs: [{ label: "Avis de travaux", subtitle: "Message du distributeur d’eau", kind: "document" }] },
    { question: "On va casser les boutiques de la rue des Lokomas.", status: "a_verifier", age: 3 * HOUR, vues: 0, demandes: 86, quartier: "Remblais", proofs: [] },
  ];
  for (const [i, q] of rumeurs.entries()) {
    const created = ago(q.age);
    const answered = q.status !== "a_verifier";
    const [r] = await db
      .insert(s.rumeur)
      .values({
        question: q.question,
        quartier: q.quartier,
        status: q.status,
        answer: q.answer ?? null,
        answeredByLabel: answered ? (q.status === "vrai" ? "Service communication, avec le centre de santé" : "Service communication") : null,
        answeredBy: answered ? agent("communication") : null,
        answeredAt: answered ? new Date(created.getTime() + (q.took ?? 0)) : null,
        askedBy: voisins[i],
        demandes: q.demandes,
        vues: q.vues,
        createdAt: created,
      })
      .returning({ id: s.rumeur.id });
    await db.insert(s.rumeurDemande).values(voisins.slice(i, i + 3).map((userId) => ({ rumeurId: r.id, userId })));
    if (q.proofs.length) await db.insert(s.rumeurPreuve).values(q.proofs.map((p) => ({ rumeurId: r.id, label: p.label, subtitle: p.subtitle, kind: p.kind, url: "/demo/preuve.html" })));
  }
  console.log(`${rumeurs.length} questions Vrai ou dohi.`);

  /* ---------------------------------------------------------- agenda and rewards */
  await db.insert(s.event).values([
    { startsAt: nextDay(6, 9), title: "Marché de Noël", place: "Place de la mairie, de 9 h à 18 h", tag: "culture" },
    { startsAt: nextDay(6, 8), title: "Vaccination gratuite", place: "Centre de santé urbain, de 8 h à 14 h", tag: "sante" },
    { startsAt: nextDay(0, 7), title: "Quartier propre", place: "Remblais, départ à 7 h devant le Grand Marché.", tag: "mairie", points: 10, code: "PROPRE" },
    { startsAt: ahead(7, 15), title: "Conseil municipal", place: "Salle des mariages, 15 h. Ouvert au public.", tag: "mairie" },
    { startsAt: ahead(11, 16), title: "Tournoi de football des quartiers", place: "Terrain de Sicogi, 16 h", tag: "sport" },
  ]);
  await db.insert(s.reward).values([
    { slug: "prio-guichet", cost: 50, title: "Retrait prioritaire au guichet", sub: "Passez sans faire la queue", icon: "i-clock", position: 0 },
    { slug: "mention", cost: 100, title: "Mention sur les réseaux", sub: "La mairie salue votre geste", icon: "i-heart", tone: "blue", position: 1 },
    { slug: "invitation", cost: 150, title: "Invitation à un événement", sub: "Concert, match, fête de la commune", icon: "i-gift", tone: "orange", position: 2 },
    { slug: "video", cost: 200, title: "Votre quartier en vidéo", sub: "Un court film tourné par la mairie", icon: "i-play", position: 3 },
  ]);

  /* ---------------------------------------------------------- points of the month (Quartiers du mois) */
  const gestes: [number, number, string, string][] = [
    [0, 15, "parrainage", "Voisin parrainé"],
    [1, 5, "confirmation", "Confirmation utile"],
    [2, 5, "confirmation", "Confirmation utile"],
    [3, 10, "evenement", "Participation"],
    [4, 5, "confirmation", "Confirmation utile"],
    [5, 5, "confirmation", "Confirmation utile"],
    [6, 10, "evenement", "Participation"],
    [7, 5, "confirmation", "Confirmation utile"],
  ];
  for (const [k, delta, reason, label] of gestes) {
    await db.insert(s.pointsLedger).values({ userId: voisins[k], delta, reason, label, refId: `demo-${k}`, quartier: NEIGHBOURS[k].quartier, createdAt: ago((k + 1) * DAY) }).onConflictDoNothing();
  }

  /* ---------------------------------------------------------- messages from the sources */
  const notes: [string, string, string | null][] = [
    ["mairie", "Alerte : inondation au carrefour du Grand Marché. Route fermée.", `/alertes/${flood.id}`],
    ["ecole-mondon", "Réunion des parents d’élèves vendredi à 17 h.", null],
    ["centre-sante", "Vaccination gratuite samedi, de 8 h à 14 h, sans rendez-vous.", "/agenda"],
    ["grand-marche", "L’allée C ferme jeudi de 6 h à 12 h pour le curage des caniveaux.", null],
  ];
  for (const v of voisins.slice(0, 5)) {
    await db.insert(s.notification).values(notes.map(([k, text, href], i) => ({ userId: v, sourceId: src[k], text, href, createdAt: ago((i + 1) * HOUR) })));
  }

  console.log("Données de démonstration de Koumassi ajoutées.");
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
