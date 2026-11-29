package com.eventflow.repository;

import com.eventflow.entity.Event;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EventRepository extends JpaRepository<Event, Long> {

    @Query("""
        SELECT e FROM Event e
        JOIN FETCH e.inventory i
        JOIN FETCH e.organizer o
        ORDER BY e.startTime ASC
    """)
    List<Event> findAllWithInventoryAndOrganizer();

    @Query(
        value = """
            SELECT e FROM Event e
            JOIN FETCH e.inventory i
            JOIN FETCH e.organizer o
        """,
        countQuery = "SELECT count(e) FROM Event e"
    )
    Page<Event> findAllWithInventoryAndOrganizer(Pageable pageable);

    @Query("""
        SELECT e FROM Event e
        JOIN FETCH e.inventory i
        JOIN FETCH e.organizer o
        WHERE e.id = :id
    """)
    Optional<Event> findByIdWithInventoryAndOrganizer(@Param("id") Long id);
}
