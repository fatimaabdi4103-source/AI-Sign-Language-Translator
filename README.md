Database – AI Sign Language Translator

Overview

This folder contains the database system for the AI Sign Language Translator project. It manages sign labels, recordings, landmark data, and dataset progress.

Technologies

- Python
- SQLite
- JSON
- Python Standard Library

Database Files

- "db.py" – Main database functions and validation.
- "schema.sql" – Database table definitions.
- "init_db.py" – Initializes the database.
- "test_db.py" – Tests database functions.
- "check_data.py" – Checks recording data.
- "dataset_progress.py" – Tracks dataset collection progress.
- "recording_guide.md" – Recording instructions.
- "database_api_guide.md" – Database API documentation.

Sign Labels

1. none
2. hello
3. thank_you
4. yes
5. no
6. help

Dataset Requirements

- 4 signers (S1–S4).
- 20 approved recordings per sign label for each signer.
- 30 frames per recording.
- 144 landmark values per frame.

Total target: 480 approved recordings.

Important

The database file ("app.db") and recording data are not included in this GitHub upload. They are maintained separately.

Team

Database implementation and documentation – Database Team Member.
