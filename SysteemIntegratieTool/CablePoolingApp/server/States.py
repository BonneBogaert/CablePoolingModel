from enum import Enum


class States(Enum):
    COMPLETED = "COMPLETED"
    SENT = "SENT"
    FAILURE = "FAILURE"
    PENDING = "PENDING"
    ERROR = "ERROR"
    SUCCESS = "SUCCESS"
    STOPPED = "STOPPED"
    RUNNING = "RUNNING"

    def serialize(self):
        return self.name
