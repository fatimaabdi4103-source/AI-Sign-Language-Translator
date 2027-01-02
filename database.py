import sqlite3
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "app.db"


def list_signs():
    connection = sqlite3.connect(DB_PATH)
    connection.execute("PRAGMA foreign_keys = ON")

    try:
        cursor = connection.execute(
            "SELECT id, name FROM signs ORDER BY id"
        )
        return cursor.fetchall()
    finally:
        connection.close()
        