package hai913i.tp3.locations.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import hai913i.tp3.locations.depot.LocationDepot;
import hai913i.tp3.locations.domaine.Location;
import hai913i.tp3.locations.domaine.Tarif;
import hai913i.tp3.locations.parc.MouvementDistant;
import hai913i.tp3.locations.parc.MouvementRefuse;
import hai913i.tp3.locations.parc.ParcDistant;
import hai913i.tp3.locations.parc.ParcIndisponible;
import hai913i.tp3.locations.parc.StationDistante;
import hai913i.tp3.locations.parc.StationInconnue;

/**
 * Les règles de la location.
 *
 * <p>C'est la couche qui porte les décisions du métier :
 * qui a le droit de louer, quel vélo sort, combien coûte un trajet.
 * Elle s'appuie sur trois collaborateurs :
 * le registre des locations,
 * le parc (derrière un port, {@link ParcDistant})
 * et une horloge.</p>
 *
 * <p>Elle ignore qu'il existe un protocole HTTP.
 * Elle rend des objets du métier ou lève une faute du métier.</p>
 */
@Service
public class ServiceLocations {

    private static final Logger log = LoggerFactory.getLogger(ServiceLocations.class);

    private final LocationDepot depot;
    private final ParcDistant parc;
    private final Abonnes abonnes;
    private final Clock horloge;

    ServiceLocations(LocationDepot depot, ParcDistant parc, Abonnes abonnes, Clock horloge) {
        this.depot = depot;
        this.parc = parc;
        this.abonnes = abonnes;
        this.horloge = horloge;
    }

    /** Les stations, telles que le parc les décrit. */
    public List<StationDistante> stations() {
        return parc.stations();
    }

    public List<Location> locations() {
        return depot.toutes();
    }

    public Location location(String reference) {
        return depot.parReference(reference)
                .orElseThrow(() -> new LocationIntrouvable(reference));
    }

    /**
     * Ouvre une location.
     * Vérifie l'abonné, fait retirer un vélo par le parc,
     * et enregistre le départ.
     *
     * <p>Le mot de passe sert à {@link Abonnes#verifier} et s'arrête là.
     * De l'adresse, seul le domaine est conservé.</p>
     *
     * @throws AbonneRefuse l'abonné n'a pas été reconnu
     */
    public Location ouvrir(String codeStation, String courriel, String motDePasse) {
        String etape = "verification_abonne";
        Location ouverte;
        try {
            String domaine = abonnes.verifier(courriel, motDePasse);
            etape = "retrait_parc";
            MouvementDistant mouvement = parc.retirer(codeStation);
            etape = "enregistrement_ouverture";
            ouverte = depot.ouvrir(mouvement.identifiantVelo(), codeStation,
                                   horloge.instant(), domaine);
        } catch (RuntimeException faute) {
            journaliserEchec("ouverture", etape, faute);
            throw faute;
        }
        // Sans transaction englobante, le proxy du dépôt a déjà validé l'écriture.
        log.atInfo().setMessage("location.ouverte")
                .addKeyValue("station.depart", ouverte.codeDepart())
                .log();
        return ouverte;
    }

    /**
     * Clôture une location.
     * Fait déposer le vélo par le parc,
     * puis calcule la durée et le montant.
     *
     * @throws LocationIntrouvable    la référence est inconnue
     * @throws LocationDejaCloturee   le vélo a déjà été rendu
     */
    public Location restituer(String reference, String codeStation) {
        String etape = "recherche_location";
        Location cloturee;
        try {
            Location location = location(reference);
            etape = "verification_etat";
            if (!location.enCours()) {
                throw new LocationDejaCloturee(reference);
            }
            etape = "depot_parc";
            parc.deposer(codeStation, location.identifiantVelo());
            etape = "calcul_tarif";
            Instant fin = horloge.instant();
            int duree = Tarif.dureeMinutes(location.debut(), fin);
            BigDecimal montant = Tarif.montant(duree);
            etape = "enregistrement_cloture";
            cloturee = depot.cloturer(reference, codeStation, fin, duree, montant);
        } catch (RuntimeException faute) {
            journaliserEchec("restitution", etape, faute);
            throw faute;
        }
        log.atInfo().setMessage("location.cloturee")
                .addKeyValue("station.depart", cloturee.codeDepart())
                .addKeyValue("location.duree_minutes", cloturee.dureeMinutes())
                .addKeyValue("location.montant_centimes",
                        cloturee.montant().movePointRight(2).longValueExact())
                .log();
        return cloturee;
    }

    private static void journaliserEchec(String operation, String etape, RuntimeException faute) {
        String categorie = "inattendu";
        if (faute instanceof AbonneRefuse) categorie = "abonne_refuse";
        else if (faute instanceof LocationIntrouvable) categorie = "location_introuvable";
        else if (faute instanceof LocationDejaCloturee) categorie = "location_deja_cloturee";
        else if (faute instanceof StationInconnue) categorie = "station_inconnue";
        else if (faute instanceof MouvementRefuse) categorie = "mouvement_refuse";
        else if (faute instanceof ParcIndisponible) categorie = "parc_indisponible";

        // Les messages et causes peuvent contenir des données reçues : ne pas les recopier.
        log.atError().setMessage("location.echec")
                .addKeyValue("location.operation", operation)
                .addKeyValue("location.etape", etape)
                .addKeyValue("echec.categorie", categorie)
                .log();
    }

    /**
     * Établit le rapport d'exploitation d'une location.
     *
     * <p>Pour cela, il faut une donnée que seul le parc sait calculer,
     * mais la calculer prend du temps.
     * C'est l'opération dont l'exploitation se plaint.</p>
     *
     * @throws LocationIntrouvable la référence est inconnue
     */
    public Rapport rapport(String reference) {
        Location location = location(reference);
        int indice = parc.indiceRotation(location.codeDepart());
        int locationsDepuis = depot.comptePourDepart(location.codeDepart());
        return new Rapport(reference, location.codeDepart(), indice, locationsDepuis);
    }
}
