package hai913i.tp3.parc.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import hai913i.tp3.parc.depot.ParcDepot;

class JournalParcTest {
    @Test
    void motif_local_sans_recopier_le_code_recu() {
        var depot = mock(ParcDepot.class);
        when(depot.parCode("adresse@exemple.fr")).thenReturn(Optional.empty());
        var service = new ServiceParc(depot, 0);
        var logger = (Logger) LoggerFactory.getLogger(ServiceParc.class);
        var journal = new ListAppender<ILoggingEvent>();
        journal.start();
        logger.addAppender(journal);
        try {
            assertThatThrownBy(() -> service.retirer("adresse@exemple.fr"))
                    .isInstanceOf(StationIntrouvable.class)
                    .hasMessageContaining("adresse@exemple.fr");
            assertThat(journal.list).hasSize(1);
            var ligne = journal.list.get(0);
            assertThat(ligne.getMessage()).isEqualTo("parc.mouvement_refuse");
            assertThat(ligne.getLevel()).isEqualTo(Level.ERROR);
            assertThat(ligne.getThrowableProxy()).isNull();
            assertThat(ligne.getKeyValuePairs()).extracting(p -> p.value)
                    .containsExactly("retrait", "station_inconnue");
        } finally {
            logger.detachAppender(journal);
            journal.stop();
        }
    }
}
