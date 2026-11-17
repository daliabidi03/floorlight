"""Publier un stress test, le retirer, le lire en lecture seule (EXT-138, ADR-089).

Seul l'auteur d'un test le publie ou le retire ; chaque geste est audité dans la même transaction.
La lecture ne donne que le résultat figé : ni les réglages ni le lancement.
"""

from uuid import UUID

from sqlalchemy import Engine

from app.services.errors import NotFoundError
from app.services.publication_repository import Publication, PublicationRepository
from app.services.stress_test_repository import StressTestRepository
from floorlight_audit import Author, record_action

PUBLISHED = "STRESS_TEST_PUBLISHED"
WITHDRAWN = "STRESS_TEST_UNPUBLISHED"
TARGET = "STRESS_TEST"


class PublicationNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("PUBLICATION_NOT_FOUND", "Ce stress test n'est pas publié.")


class OwnRunNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("STRESS_RUN_NOT_FOUND", "Ce stress test n'existe pas.")


class PublicationService:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine
        self.runs = StressTestRepository(engine)
        self.repository = PublicationRepository(engine)

    def publish(self, author: Author, run_id: UUID, title: str, note: str) -> Publication:
        # Un test d'un autre compte n'existe pas pour moi (aucune fuite d'existence, IDOR)
        if self.runs.find(run_id, author.user.user_id) is None:
            raise OwnRunNotFoundError
        with self.engine.begin() as connection:
            self.repository.publish(
                connection, run_id, author.user.user_id, title, note, author.now
            )
            record_action(connection, author, PUBLISHED, (TARGET, str(run_id)), {"title": title})
        published = self.repository.find(run_id)
        if published is None:
            raise PublicationNotFoundError
        return published

    def withdraw(self, author: Author, run_id: UUID) -> None:
        with self.engine.begin() as connection:
            if not self.repository.withdraw(connection, run_id, author.user.user_id):
                raise PublicationNotFoundError
            record_action(connection, author, WITHDRAWN, (TARGET, str(run_id)), {})

    def published(self) -> list[Publication]:
        return self.repository.published()

    def published_one(self, run_id: UUID) -> Publication:
        found = self.repository.find(run_id)
        if found is None:
            raise PublicationNotFoundError
        return found

    def mine(self, author_id: UUID) -> set[UUID]:
        return self.repository.published_ids_of(author_id)
