import type { Metadata } from "next";
import { Screen, TopBar } from "@/components/app/Bars";
import { Icon } from "@/components/Sprite";

export const metadata: Metadata = { title: "Intégrité" };

// Signalis: the HABG's secure reporting platform (launched in May 2023), and its free voice line.
const SIGNALIS = "https://signalis.habg.ci";

export default function Integrite() {
  return (
    <Screen className="screen--ink" labelledBy="h-integrite" header={<TopBar title="Intégrité" tone="ink" back="/moi" />}>
      <div className="lock-big" aria-hidden="true">
        <Icon name="i-lock" />
      </div>
      <h1 className="h-xl screen-h" id="h-integrite" tabIndex={-1}>
        Un cas de corruption ? Signalez-le sans donner votre nom.
      </h1>
      <ul className="assure">
        <li>
          <Icon name="i-check" />
          <span>
            Votre signalement part vers <b>Signalis</b>, la plateforme sécurisée de la HABG.
          </span>
        </li>
        <li>
          <Icon name="i-check" />
          <span>Il ne passe pas par les agents de la mairie.</span>
        </li>
        <li>
          <Icon name="i-check" />
          <span>Votre nom n’est jamais demandé.</span>
        </li>
      </ul>
      <a className="btn btn--paper btn--block" href={SIGNALIS} target="_blank" rel="noopener noreferrer">
        Ouvrir Signalis <Icon name="i-external" />
      </a>
      <a className="btn btn--ghost-light btn--block" href="tel:80080011">
        Ou appelez le 800 800 11, gratuit
      </a>
      <p className="hint hint--light">La mairie affiche son intégrité : ce bouton est visible par tous.</p>
    </Screen>
  );
}
