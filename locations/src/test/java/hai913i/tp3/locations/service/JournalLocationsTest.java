package hai913i.tp3.locations.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.slf4j.LoggerFactory;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import hai913i.tp3.locations.depot.LocationDepot;
import hai913i.tp3.locations.domaine.EtatLocation;
import hai913i.tp3.locations.domaine.Location;
import hai913i.tp3.locations.parc.MouvementDistant;
import hai913i.tp3.locations.parc.ParcDistant;
import hai913i.tp3.locations.parc.ParcIndisponible;

class JournalLocationsTest {
    private static final Instant DEBUT = Instant.parse("2026-11-04T09:00:00Z");
    private static final Location OUVERTE = new Location("L-0001", "V-0006", "ST-COMEDIE",
            null, DEBUT, null, 0, null, "exemple.fr", EtatLocation.EN_COURS);
    private static final Location CLOTUREE = new Location("L-0001", "V-0006", "ST-COMEDIE",
            "ST-ARCEAUX", DEBUT, DEBUT, 1, new BigDecimal("1.05"), "exemple.fr", EtatLocation.CLOTUREE);
    private final LocationDepot depot = mock(LocationDepot.class);
    private final ParcDistant parc = mock(ParcDistant.class);
    private final Abonnes abonnes = mock(Abonnes.class);
    private final ServiceLocations service = new ServiceLocations(depot, parc, abonnes,
            Clock.fixed(DEBUT, ZoneOffset.UTC));
    private final Logger logger = (Logger) LoggerFactory.getLogger(ServiceLocations.class);
    private final ListAppender<ILoggingEvent> journal = new ListAppender<>();
    private Level ancienNiveau;

    @BeforeEach
    void preparer() {
        ancienNiveau = logger.getLevel();
        logger.setLevel(Level.INFO);
        journal.start();
        logger.addAppender(journal);
        when(abonnes.verifier(anyString(), anyString())).thenReturn("exemple.fr");
        when(parc.retirer(anyString())).thenReturn(new MouvementDistant("ST-COMEDIE", "V-0006", 6));
        when(depot.parReference("L-0001")).thenReturn(Optional.of(OUVERTE));
    }

    @AfterEach
    void nettoyer() {
        logger.detachAppender(journal);
        journal.stop();
        logger.setLevel(ancienNiveau);
    }

    private Map<String, Object> champs(ILoggingEvent ligne) {
        assertThat(ligne.getThrowableProxy()).isNull();
        return ligne.getKeyValuePairs().stream().collect(Collectors.toMap(p -> p.key, p -> p.value));
    }

    @Test
    void ouverture_unique_apres_retour_du_depot() {
        when(depot.ouvrir(anyString(), anyString(), any(), anyString())).thenAnswer(invocation -> {
            assertThat(journal.list).isEmpty();
            return OUVERTE;
        });
        assertThat(service.ouvrir("ST-COMEDIE", "personne@exemple.fr", "secret-test")).isSameAs(OUVERTE);
        assertThat(journal.list).hasSize(1);
        var ligne = journal.list.get(0);
        assertThat(ligne.getMessage()).isEqualTo("location.ouverte");
        assertThat(ligne.getLevel()).isEqualTo(Level.INFO);
        assertThat(champs(ligne)).containsExactlyEntriesOf(Map.of("station.depart", "ST-COMEDIE"));
    }

    @Test
    void cloture_unique_apres_retour_du_depot_avec_entiers() {
        when(depot.cloturer(anyString(), anyString(), any(), anyInt(), any())).thenAnswer(invocation -> {
            assertThat(journal.list).isEmpty();
            return CLOTUREE;
        });
        assertThat(service.restituer("L-0001", "ST-ARCEAUX")).isSameAs(CLOTUREE);
        assertThat(journal.list).hasSize(1);
        var ligne = journal.list.get(0);
        assertThat(ligne.getMessage()).isEqualTo("location.cloturee");
        assertThat(champs(ligne)).containsExactlyInAnyOrderEntriesOf(Map.of(
                "station.depart", "ST-COMEDIE", "location.duree_minutes", 1,
                "location.montant_centimes", 105L));
    }

    @ParameterizedTest
    @ValueSource(strings = {"verification_abonne", "retrait_parc", "enregistrement_ouverture",
            "recherche_location", "depot_parc", "enregistrement_cloture"})
    void aucun_succes_sur_echec_et_meme_exception(String etape) {
        var faute = new IllegalStateException("ne-pas-journaliser personne@exemple.fr secret-test");
        switch (etape) {
            case "verification_abonne" -> when(abonnes.verifier(anyString(), anyString())).thenThrow(faute);
            case "retrait_parc" -> when(parc.retirer(anyString())).thenThrow(faute);
            case "enregistrement_ouverture" -> when(depot.ouvrir(anyString(), anyString(), any(), anyString())).thenThrow(faute);
            case "recherche_location" -> when(depot.parReference(anyString())).thenThrow(faute);
            case "depot_parc" -> when(parc.deposer(anyString(), anyString())).thenThrow(faute);
            case "enregistrement_cloture" -> when(depot.cloturer(anyString(), anyString(), any(), anyInt(), any())).thenThrow(faute);
            default -> throw new AssertionError(etape);
        }
        boolean ouverture = etape.equals("verification_abonne") || etape.equals("retrait_parc")
                || etape.equals("enregistrement_ouverture");
        assertThatThrownBy(() -> {
            if (ouverture) service.ouvrir("ST-COMEDIE", "personne@exemple.fr", "secret-test");
            else service.restituer("L-0001", "ST-ARCEAUX");
        }).isSameAs(faute);
        assertThat(journal.list).hasSize(1);
        var ligne = journal.list.get(0);
        assertThat(ligne.getLevel()).isEqualTo(Level.ERROR);
        assertThat(ligne.getMessage()).isEqualTo("location.echec");
        assertThat(champs(ligne)).containsExactlyInAnyOrderEntriesOf(Map.of(
                "location.operation", ouverture ? "ouverture" : "restitution",
                "location.etape", etape, "echec.categorie", "inattendu"));
    }

    @Test
    void ne_deduit_pas_une_cause_precise_du_message_distant() {
        var faute = new ParcIndisponible("station hors service ou réseau ? secret-test");
        when(parc.retirer(anyString())).thenThrow(faute);
        assertThatThrownBy(() -> service.ouvrir("ST-PEYROU", "personne@exemple.fr", "secret-test"))
                .isSameAs(faute);
        assertThat(journal.list).hasSize(1);
        assertThat(champs(journal.list.get(0))).containsEntry("echec.categorie", "parc_indisponible");
        verifyNoInteractions(depot);
    }
}
