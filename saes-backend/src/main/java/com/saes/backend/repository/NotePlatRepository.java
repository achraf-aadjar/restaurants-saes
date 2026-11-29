package com.saes.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.saes.backend.domain.NotePlat;

public interface NotePlatRepository extends JpaRepository<NotePlat, Long> {

    Optional<NotePlat> findByPlatIdAndClientId(Long platId, Long clientId);

    List<NotePlat> findByPlatIdInAndClientId(List<Long> platIds, Long clientId);

    @Query("select n.plat.id as platId, avg(n.note) as moyenne, count(n) as nombre "
            + "from NotePlat n where n.plat.id in :platIds group by n.plat.id")
    List<MoyenneNote> moyennesParPlat(@Param("platIds") List<Long> platIds);

    /** Projection d'agregat : moyenne et nombre de notes d'un plat. */
    interface MoyenneNote {
        Long getPlatId();

        Double getMoyenne();

        Long getNombre();
    }
}
